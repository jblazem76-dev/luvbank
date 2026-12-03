-- Pairing security (3 Dec 2026).
-- 1. Invite codes are long and random (LUV-XXXX-XXXX from 31 unambiguous characters, ~850 billion combinations), not 4 digits.
-- 2. Codes expire after 7 days.
-- 3. Guessing is rate limited: 10 code attempts per person per hour.
-- 4. Joining is a request. Nothing is shared until the inviter confirms it is the right person.

alter table public.couples drop constraint if exists couples_status_check;
alter table public.couples add constraint couples_status_check check (status in ('pending','requested','active','unpaired'));
alter table public.couples add column if not exists expires_at timestamptz not null default now() + interval '7 days';
alter table public.couples add column if not exists requested_at timestamptz;

create table if not exists public.code_attempts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists code_attempts_user_at on public.code_attempts (user_id, at desc);
alter table public.code_attempts enable row level security;
revoke all on public.code_attempts from anon, authenticated;

create or replace function public.code_gen() returns text language plpgsql volatile as $$
declare a text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; s text := ''; i int;
begin
  for i in 1..8 loop s := s || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
  return 'LUV-' || substr(s, 1, 4) || '-' || substr(s, 5, 4);
end $$;

create or replace function public.code_attempt() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from code_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many tries. Wait an hour, then check the code with your partner.';
  end if;
  insert into code_attempts (user_id) values (auth.uid());
  delete from code_attempts where at < now() - interval '1 day';
end $$;

create or replace function public.my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from couples
   where (a_id = auth.uid() or b_id = auth.uid()) and status in ('pending','requested','active')
   order by created_at desc limit 1
$$;

create or replace function public.create_invite() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples; tries int := 0;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  select * into c from couples where id = my_couple_id();
  if c.id is not null and c.a_id = auth.uid() and c.status = 'pending' and c.expires_at < now() then
    -- an expired code is replaced, never revived
    loop
      begin
        update couples set code = code_gen(), expires_at = now() + interval '7 days' where id = c.id returning * into c;
        exit;
      exception when unique_violation then tries := tries + 1; if tries > 20 then raise; end if;
      end;
    end loop;
  end if;
  if c.id is not null and c.a_id <> auth.uid() then return jsonb_build_object('status', c.status); end if;
  if c.id is not null then return jsonb_build_object('code', c.code, 'status', c.status, 'expires_at', c.expires_at); end if;
  loop
    begin
      insert into couples (a_id, code) values (auth.uid(), code_gen()) returning * into c;
      exit;
    exception when unique_violation then tries := tries + 1; if tries > 20 then raise; end if;
    end;
  end loop;
  return jsonb_build_object('code', c.code, 'status', c.status, 'expires_at', c.expires_at);
end $$;

-- Checking a code counts as an attempt, so it can't be used to look up names.
drop function if exists public.peek_invite(text);
create or replace function public.peek_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  perform code_attempt();
  select jsonb_build_object('inviter', (select name from profiles where id = c.a_id), 'ok', true) into r
    from couples c where upper(code) = upper(trim(p_code)) and status = 'pending' and expires_at > now() and c.a_id <> auth.uid();
  return r;
end $$;

create or replace function public.join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  perform code_attempt();
  select * into c from couples where upper(code) = upper(trim(p_code)) and status = 'pending' for update;
  if c.id is null then raise exception 'That code didn’t match an open invite. Check it with your partner.'; end if;
  if c.expires_at < now() then raise exception 'That code has expired. Ask your partner to send a new one.'; end if;
  if c.a_id = auth.uid() then raise exception 'That’s your own invite code.'; end if;
  update couples set status = 'unpaired', unpaired_at = now() where a_id = auth.uid() and status = 'pending';
  update couples set b_id = auth.uid(), status = 'requested', requested_at = now() where id = c.id;
  update profiles set name = (select partner_name from profile_private where user_id = c.a_id)
   where id = auth.uid() and coalesce(name,'') = '';
  perform notify(c.a_id, 'join_request', c.id, 'Someone used your invite code', 'Check it’s your partner before anything is shared.', '/invite/confirm');
  return get_me();
end $$;

-- What the inviter sees about the person asking to join: their name, and nothing else.
create or replace function public.pending_join() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', p.name, 'at', c.requested_at)
    from couples c join profiles p on p.id = c.b_id
   where c.a_id = auth.uid() and c.status = 'requested'
$$;

create or replace function public.accept_join() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  select * into c from couples where a_id = auth.uid() and status = 'requested' for update;
  if c.id is null then raise exception 'There’s no one waiting to join.'; end if;
  update couples set status = 'active', paired_at = now() where id = c.id;
  perform notify(c.b_id, 'paired', c.id, name_of(auth.uid()) || ' confirmed it’s you', 'You share one record now.', '/');
  perform refresh_stage(c.id);
  return get_me();
end $$;

-- "That's not my partner": the person is removed, and the old code stops working for good.
create or replace function public.decline_join() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples; who uuid;
begin
  select * into c from couples where a_id = auth.uid() and status = 'requested' for update;
  if c.id is null then raise exception 'There’s no one waiting to join.'; end if;
  who := c.b_id;
  update couples set b_id = null, status = 'pending', requested_at = null, code = code_gen(), expires_at = now() + interval '7 days' where id = c.id;
  perform notify(who, 'join_declined', c.id, 'That invite didn’t go through', 'If you think this is a mistake, check with the person who invited you.', '/');
  return get_me();
end $$;

-- The joiner can withdraw while waiting.
create or replace function public.cancel_join() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  select * into c from couples where b_id = auth.uid() and status = 'requested' for update;
  if c.id is null then return get_me(); end if;
  update couples set b_id = null, status = 'pending', requested_at = null where id = c.id;
  return get_me();
end $$;

revoke all on function public.code_attempt() from public, anon, authenticated;
revoke all on function public.code_gen() from public, anon, authenticated;
grant execute on function public.peek_invite(text), public.join_with_code(text), public.pending_join(),
  public.accept_join(), public.decline_join(), public.cancel_join(), public.create_invite(), public.my_couple_id() to authenticated;
revoke all on function public.peek_invite(text), public.join_with_code(text), public.pending_join(),
  public.accept_join(), public.decline_join(), public.cancel_join() from anon;
