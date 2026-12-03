-- LuvBank logic: helpers, privacy policies (Rule 4), guards (Rule 3), scoring (Rule 1),
-- and every write the app can make. Clients get SELECT through RLS and EXECUTE on functions.

-- ═════════════════════════ helpers ═════════════════════════
create or replace function public.my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from couples
   where (a_id = auth.uid() or b_id = auth.uid()) and status in ('pending','active')
   order by created_at desc limit 1
$$;

create or replace function public.last_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from couples where a_id = auth.uid() or b_id = auth.uid() order by created_at desc limit 1
$$;

create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from couples c where c.id = cid and (c.a_id = auth.uid() or c.b_id = auth.uid()))
$$;

create or replace function public.partner_id() returns uuid
language sql stable security definer set search_path = public as $$
  select case when a_id = auth.uid() then b_id else a_id end
    from couples where id = my_couple_id() and status = 'active'
$$;

create or replace function public.require_couple() returns couples
language plpgsql stable security definer set search_path = public as $$
declare c couples;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  select * into c from couples where id = my_couple_id() and status = 'active';
  if c.id is null then raise exception 'You’re not paired yet.'; end if;
  return c;
end $$;

create or replace function public.space_pause(cid uuid) returns pauses
language sql stable security definer set search_path = public as $$
  select * from pauses where couple_id = cid and kind = 'space' and status = 'active' order by created_at desc limit 1
$$;

create or replace function public.session_revealed(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from game_answers where session_id = sid and finished) >= 2
$$;

create or replace function public.notify(p_to uuid, p_kind text, p_ref uuid, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = public as $$
  insert into notifications (recipient_id, kind, ref_id, title, body, link)
  select p_to, p_kind, p_ref, p_title, coalesce(p_body,''), coalesce(p_link,'/') where p_to is not null
$$;

create or replace function public.name_of(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(name,''), 'Your partner') from profiles where id = uid
$$;

create or replace function public.code_gen() returns text language sql volatile as $$
  select 'LUV-' || lpad((floor(random()*10000))::int::text, 4, '0')
$$;

-- ═════════════════════════ Rule 4: who can read what ═════════════════════════
do $$ declare t text; begin
  foreach t in array array['profiles','profile_private','couples','deposits','withdrawals','repairs','drafts',
    'accountant_notes','notifications','stage_changes','goals','buddies','buddy_notes','solo_intentions','solo_logs',
    'game_sessions','game_answers','pauses','life_events','nudges','vault_accounts','vault_entries','gift_commitments']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy read_profiles on profiles for select to authenticated
  using (id = auth.uid() or id = partner_id());
create policy own_private on profile_private for select to authenticated using (user_id = auth.uid());
create policy read_couple on couples for select to authenticated using (a_id = auth.uid() or b_id = auth.uid());
create policy read_deposits on deposits for select to authenticated using (is_member(couple_id));
create policy read_withdrawals on withdrawals for select to authenticated using (is_member(couple_id));
create policy read_repairs on repairs for select to authenticated using (is_member(couple_id));
create policy own_drafts on drafts for select to authenticated using (owner_id = auth.uid());
create policy own_notes on accountant_notes for select to authenticated using (owner_id = auth.uid());
create policy own_notifs on notifications for select to authenticated using (recipient_id = auth.uid());
create policy read_stage on stage_changes for select to authenticated using (is_member(couple_id));
create policy read_goals on goals for select to authenticated using (is_member(couple_id));
create policy read_buddy on buddies for select to authenticated using (is_member(couple_id));
create policy read_buddy_notes on buddy_notes for select to authenticated using (is_member(couple_id));
create policy own_intent on solo_intentions for select to authenticated using (owner_id = auth.uid());
create policy own_solo on solo_logs for select to authenticated using (owner_id = auth.uid());
create policy read_sessions on game_sessions for select to authenticated using (is_member(couple_id));
create policy read_answers on game_answers for select to authenticated
  using (user_id = auth.uid()
         or (session_revealed(session_id)
             and exists (select 1 from game_sessions s where s.id = session_id and is_member(s.couple_id))));
create policy read_pauses on pauses for select to authenticated using (is_member(couple_id));
create policy read_life on life_events for select to authenticated using (is_member(couple_id));
create policy read_nudges on nudges for select to authenticated using (is_member(couple_id) and (from_id = auth.uid() or created_at <= now()));
create policy read_vault on vault_accounts for select to authenticated
  using ((scope = 'personal' and owner_id = auth.uid()) or (scope = 'joint' and is_member(couple_id)));
create policy read_vault_entries on vault_entries for select to authenticated
  using (author_id = auth.uid()
         or exists (select 1 from vault_accounts a where a.id = account_id and a.scope = 'joint'
                    and a.status = 'active' and is_member(a.couple_id) and shared));
create policy own_gifts on gift_commitments for select to authenticated using (owner_id = auth.uid());

-- ═════════════════════════ Rule 3: nothing named is erased ═════════════════════════
create or replace function public.guard_no_delete() returns trigger language plpgsql as $$
begin raise exception 'Entries in your record are never deleted.'; end $$;

create or replace function public.guard_withdrawal_words() returns trigger language plpgsql as $$
begin
  if new.words is distinct from old.words or new.kind is distinct from old.kind or new.logger_id is distinct from old.logger_id
     or new.subject_id is distinct from old.subject_id or new.created_at is distinct from old.created_at then
    raise exception 'What was named stays as it was said.';
  end if;
  return new;
end $$;
create or replace function public.guard_repair_words() returns trigger language plpgsql as $$
begin
  if new.own_part is distinct from old.own_part or new.differently is distinct from old.differently
     or new.withdrawal_id is distinct from old.withdrawal_id then
    raise exception 'A repair stays as it was sent.';
  end if;
  return new;
end $$;
create or replace function public.guard_deposit_words() returns trigger language plpgsql as $$
begin
  if new.words is distinct from old.words or new.act is distinct from old.act or new.effort is distinct from old.effort
     or new.value is distinct from old.value or new.logger_id is distinct from old.logger_id then
    raise exception 'A deposit stays as it was sent.';
  end if;
  return new;
end $$;

create trigger no_delete_deposits before delete on deposits for each row execute function guard_no_delete();
create trigger no_delete_withdrawals before delete on withdrawals for each row execute function guard_no_delete();
create trigger no_delete_repairs before delete on repairs for each row execute function guard_no_delete();
create trigger keep_words_deposits before update on deposits for each row execute function guard_deposit_words();
create trigger keep_words_withdrawals before update on withdrawals for each row execute function guard_withdrawal_words();
create trigger keep_words_repairs before update on repairs for each row execute function guard_repair_words();

-- ═════════════════════════ Rule 1: scoring ═════════════════════════
create table public.score_config (key text primary key, val numeric not null);
alter table score_config enable row level security;
create policy read_config on score_config for select to authenticated using (true);
grant select on score_config to authenticated;
insert into score_config values
  ('opening',500),('deposit_base',12),('match',1.5),
  ('effort_small',1),('effort_planned',1.33),('effort_big',1.67),('effort_milestone',2.5),
  ('w_missed_promise',20),('w_how_said',18),('w_left_out',16),('w_other',14),
  ('repair_same_day',0.8),('gentle_named',0.5),('gentle_support',1.25),('repair_later',0.5),('unresolved_days',14),('unresolved_extra',0.25);

create or replace function public.cfg(k text) returns numeric language sql stable security definer set search_path = public as $$
  select val from score_config where key = k
$$;

create or replace function public.in_gentle_week(p_user uuid, p_at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from life_events where author_id = p_user and kind in ('loss','change')
                  and created_at <= p_at and created_at > p_at - interval '7 days')
$$;

create or replace function public.deposit_value(p_act text, p_effort text, p_receiver uuid) returns integer
language sql stable security definer set search_path = public as $$
  select round(cfg('deposit_base') * cfg('effort_' || p_effort)
         * case when (select receive_order[1] from profiles where id = p_receiver) = p_act then cfg('match') else 1 end
         * case when in_gentle_week(p_receiver, now()) then cfg('gentle_support') else 1 end)::int
$$;

-- Only confirmed deposits and replied-to withdrawals count. Pending never moves the score.
create or replace function public.couple_score(cid uuid, p_at timestamptz default now()) returns integer
language sql stable security definer set search_path = public as $$
  with d as (
    select coalesce(sum(value),0) v from deposits
     where couple_id = cid and status = 'confirmed' and responded_at <= p_at
  ), w as (
    select w.id, cfg('w_' || w.kind) * case when in_gentle_week(w.subject_id, w.created_at) then cfg('gentle_named') else 1 end as weight,
           w.created_at, w.replied_at,
           (select min(r.created_at) from repairs r where r.withdrawal_id = w.id and r.created_at <= p_at) as repaired_at
      from withdrawals w
     where w.couple_id = cid and w.reply_kind in ('fair','more') and w.replied_at <= p_at
  )
  select (cfg('opening') + (select v from d)
    - coalesce((select sum(
        weight * (case when repaired_at is null and replied_at < p_at - (cfg('unresolved_days') || ' days')::interval
                       then 1 + cfg('unresolved_extra') else 1 end)
        - case when repaired_at is null then 0
               when repaired_at <= created_at + interval '24 hours' then weight * cfg('repair_same_day')
               else weight * cfg('repair_later') end) from w), 0))::int
$$;

create or replace function public.stage_of(cid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare d int; wc int; u int; weeks_ok int;
begin
  select count(*) into d from deposits where couple_id = cid and status = 'confirmed' and responded_at > now() - interval '28 days';
  select count(*) into wc from withdrawals where couple_id = cid and reply_kind in ('fair','more') and created_at > now() - interval '28 days';
  select count(*) into u from withdrawals w where couple_id = cid and reply_kind in ('fair','more') and closed_at is null
     and not exists (select 1 from repairs r where r.withdrawal_id = w.id) and created_at > now() - interval '60 days';
  select count(*) into weeks_ok from generate_series(0,3) g
   where (select count(*) from deposits where couple_id = cid and status = 'confirmed'
          and responded_at > now() - ((g+1) * interval '7 days') and responded_at <= now() - (g * interval '7 days')) >= 2;
  if u >= 2 or (wc >= 3 and wc * 2 > d) then return 'Recovering';
  elsif d >= 16 and u = 0 and weeks_ok = 4 then return 'Thriving';
  elsif d >= 8 and u <= 1 then return 'Steady';
  else return 'Growing'; end if;
end $$;

create or replace function public.refresh_stage(cid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur text := stage_of(cid); prev text;
begin
  select to_stage into prev from stage_changes where couple_id = cid order by created_at desc limit 1;
  if prev is distinct from cur then
    insert into stage_changes (couple_id, from_stage, to_stage, behaviour) values (cid, prev, cur,
      case cur
        when 'Thriving' then 'You confirmed something for each other at least twice a week, four weeks running, with nothing left hanging.'
        when 'Steady' then 'Eight or more moments confirmed in four weeks, and almost nothing left unrepaired.'
        when 'Recovering' then 'A few things named recently are still waiting on a repair. That’s what this stage is for.'
        else 'You’re building the habit of noticing each other.' end);
  end if;
end $$;

-- ═════════════════════════ account & pairing ═════════════════════════
create or replace function public.ensure_profile(p_name text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  insert into profiles (id, name) values (auth.uid(), coalesce(p_name,'')) on conflict (id) do nothing;
  insert into profile_private (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  return get_me();
end $$;

create or replace function public.get_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c couples; pid uuid;
begin
  if auth.uid() is null then return null; end if;
  select * into c from couples where id = my_couple_id();
  pid := partner_id();
  return jsonb_build_object(
    'profile', (select to_jsonb(p) from profiles p where id = auth.uid()),
    'private', (select to_jsonb(x) from profile_private x where user_id = auth.uid()),
    'couple', to_jsonb(c),
    'partner', (select jsonb_build_object('id',id,'name',name,'receive_order',receive_order,'give_order',give_order,
                 'working_on',working_on,'read_status',read_status) from profiles where id = pid),
    'unread', (select count(*) from notifications where recipient_id = auth.uid() and read_at is null)
  );
end $$;

create or replace function public.save_onboarding(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform ensure_profile(coalesce(p->>'name',''));
  update profiles set
    name          = coalesce(p->>'name', name),
    start_path    = coalesce(p->>'start_path', start_path),
    receive_order = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'receive_order') x), receive_order),
    give_order    = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'give_order') x), give_order),
    accountant    = coalesce(p->>'accountant', accountant),
    read_status   = coalesce((p->>'read_status')::boolean, read_status),
    onboarded     = coalesce((p->>'onboarded')::boolean, onboarded)
  where id = auth.uid();
  update profile_private set
    hopes        = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'hopes') x), hopes),
    partner_name = coalesce(p->>'partner_name', partner_name),
    help_improve = coalesce((p->>'help_improve')::boolean, help_improve),
    research     = coalesce((p->>'research')::boolean, research)
  where user_id = auth.uid();
  return get_me();
end $$;

create or replace function public.update_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update profiles set
    name          = coalesce(p->>'name', name),
    receive_order = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'receive_order') x), receive_order),
    give_order    = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'give_order') x), give_order),
    accountant    = coalesce(p->>'accountant', accountant),
    working_on    = coalesce(p->>'working_on', working_on),
    read_status   = coalesce((p->>'read_status')::boolean, read_status),
    score_display = coalesce(p->>'score_display', score_display),
    notif_preview = coalesce(p->>'notif_preview', notif_preview),
    theme         = coalesce(p->>'theme', theme),
    start_path    = coalesce(p->>'start_path', start_path)
  where id = auth.uid();
  update profile_private set
    hopes        = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'hopes') x), hopes),
    help_improve = coalesce((p->>'help_improve')::boolean, help_improve),
    research     = coalesce((p->>'research')::boolean, research),
    push_enabled = coalesce((p->>'push_enabled')::boolean, push_enabled),
    notif_prefs  = coalesce(p->'notif_prefs', notif_prefs)
  where user_id = auth.uid();
  return get_me();
end $$;

create or replace function public.create_invite() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples; tries int := 0;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  select * into c from couples where id = my_couple_id();
  if c.id is not null then return jsonb_build_object('code', c.code, 'status', c.status); end if;
  loop
    begin
      insert into couples (a_id, code) values (auth.uid(), code_gen()) returning * into c;
      exit;
    exception when unique_violation then tries := tries + 1; if tries > 20 then raise; end if;
    end;
  end loop;
  return jsonb_build_object('code', c.code, 'status', c.status);
end $$;

create or replace function public.join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  select * into c from couples where upper(code) = upper(trim(p_code)) and status = 'pending' for update;
  if c.id is null then raise exception 'That code didn’t match an open invite. Check it with your partner.'; end if;
  if c.a_id = auth.uid() then raise exception 'That’s your own invite code.'; end if;
  -- leave any pending invite of my own
  update couples set status = 'unpaired', unpaired_at = now() where a_id = auth.uid() and status = 'pending';
  update couples set b_id = auth.uid(), status = 'active', paired_at = now() where id = c.id;
  -- the name the inviter used for them, until they set their own
  update profiles set name = (select partner_name from profile_private where user_id = c.a_id)
   where id = auth.uid() and coalesce(name,'') = '';
  perform notify(c.a_id, 'paired', c.id, name_of(auth.uid()) || ' joined you', 'You share one record now.', '/');
  perform refresh_stage(c.id);
  return get_me();
end $$;

create or replace function public.peek_invite(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('inviter', (select name from profiles where id = c.a_id), 'ok', true)
    from couples c where upper(code) = upper(trim(p_code)) and status = 'pending' and c.a_id <> auth.uid()
$$;

create or replace function public.unpair(p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); other uuid := partner_id();
begin
  update couples set status = 'unpaired', unpaired_at = now() where id = c.id;
  perform notify(other, 'unpaired', c.id, name_of(auth.uid()) || ' ended the pairing',
    coalesce(nullif(p_note,''), 'Both of your histories are kept. Nothing was deleted.'), '/');
  return get_me();
end $$;

-- ═════════════════════════ core loop ═════════════════════════
create or replace function public.log_deposit(p_act text, p_effort text, p_words text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); other uuid := partner_id(); d deposits;
begin
  if (space_pause(c.id)).id is not null then raise exception 'You’re taking space right now. Nothing new can be logged until the pause ends.'; end if;
  insert into deposits (couple_id, logger_id, receiver_id, act, effort, words, value)
  values (c.id, auth.uid(), other, p_act, p_effort, coalesce(p_words,''), deposit_value(p_act, p_effort, other))
  returning * into d;
  delete from drafts where owner_id = auth.uid() and kind = 'deposit';
  perform notify(other, 'deposit', d.id, name_of(auth.uid()) || ' logged something for you',
    'It counts once you confirm it.', '/confirm/' || d.id);
  return to_jsonb(d);
end $$;

create or replace function public.confirm_deposit(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d deposits;
begin
  select * into d from deposits where id = p_id for update;
  if d.id is null or not is_member(d.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if d.receiver_id <> auth.uid() then raise exception 'Only the person it was for can confirm it.'; end if;
  if d.status <> 'pending' then raise exception 'This one has already been answered.'; end if;
  update deposits set status = 'confirmed', responded_at = now() where id = p_id returning * into d;
  perform notify(d.logger_id, 'confirmed', d.id, name_of(auth.uid()) || ' confirmed it', 'It’s in your record now.', '/history/deposit/' || d.id);
  perform refresh_stage(d.couple_id);
  return to_jsonb(d);
end $$;

create or replace function public.didnt_land(p_id uuid, p_reason text, p_words text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d deposits;
begin
  select * into d from deposits where id = p_id for update;
  if d.id is null or not is_member(d.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if d.receiver_id <> auth.uid() then raise exception 'Only the person it was for can answer it.'; end if;
  if d.status <> 'pending' then raise exception 'This one has already been answered.'; end if;
  update deposits set status = 'didnt_land', dl_reason = p_reason, dl_words = nullif(p_words,''), responded_at = now()
   where id = p_id returning * into d;
  perform notify(d.logger_id, 'didnt_land', d.id, name_of(auth.uid()) || ' said it didn’t land',
    'Nothing was counted. It stays open until one of you closes it.', '/history/deposit/' || d.id);
  return to_jsonb(d);
end $$;

create or replace function public.close_deposit(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d deposits;
begin
  select * into d from deposits where id = p_id for update;
  if d.id is null or not is_member(d.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if d.status <> 'didnt_land' then raise exception 'Only an open conversation can be closed.'; end if;
  update deposits set status = 'closed', closed_at = now() where id = p_id returning * into d;
  return to_jsonb(d);
end $$;

create or replace function public.log_withdrawal(p_kind text, p_words text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); other uuid := partner_id(); w withdrawals;
begin
  if coalesce(trim(p_words),'') = '' then raise exception 'Say what happened in your own words.'; end if;
  if (space_pause(c.id)).id is not null then raise exception 'You’re taking space right now. Nothing new can be named until the pause ends.'; end if;
  insert into withdrawals (couple_id, logger_id, subject_id, kind, words)
  values (c.id, auth.uid(), other, p_kind, p_words) returning * into w;
  delete from drafts where owner_id = auth.uid() and kind = 'withdrawal';
  perform notify(other, 'withdrawal', w.id, name_of(auth.uid()) || ' named something',
    'You don’t have to agree in order to respond.', '/reply/' || w.id);
  return to_jsonb(w);
end $$;

create or replace function public.mark_withdrawal_read(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w withdrawals;
begin
  select * into w from withdrawals where id = p_id;
  if w.id is null or w.subject_id <> auth.uid() then raise exception 'That entry isn’t yours to open.'; end if;
  if w.read_at is null then
    update withdrawals set read_at = now() where id = p_id returning * into w;
    if (select read_status from profiles where id = auth.uid()) then
      perform notify(w.logger_id, 'read', w.id, name_of(auth.uid()) || ' read what you named', '', '/history/withdrawal/' || w.id);
    end if;
  end if;
  return to_jsonb(w);
end $$;

-- Rule 2: the subject can always answer, with three replies of equal weight.
create or replace function public.reply_withdrawal(p_id uuid, p_kind text, p_words text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare w withdrawals;
begin
  select * into w from withdrawals where id = p_id for update;
  if w.id is null or not is_member(w.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if w.subject_id <> auth.uid() then raise exception 'Only the person it was about can reply.'; end if;
  if w.reply_kind is not null then raise exception 'You’ve already replied to this one.'; end if;
  if p_kind not in ('fair','more','not_how') then raise exception 'Choose one of the three replies.'; end if;
  update withdrawals set reply_kind = p_kind, reply_words = nullif(p_words,''), replied_at = now(),
         read_at = coalesce(read_at, now())
   where id = p_id returning * into w;
  perform notify(w.logger_id, 'reply', w.id, name_of(auth.uid()) || ' replied',
    case p_kind when 'fair' then 'They said that’s fair.' when 'more' then 'They added what else was going on.'
                else 'They remember it differently. It’s held for a conversation.' end,
    '/history/withdrawal/' || w.id);
  perform refresh_stage(w.couple_id);
  return to_jsonb(w);
end $$;

create or replace function public.reply_later(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w withdrawals;
begin
  select * into w from withdrawals where id = p_id for update;
  if w.id is null or w.subject_id <> auth.uid() then raise exception 'That entry isn’t yours to answer.'; end if;
  update withdrawals set later_at = now(), read_at = coalesce(read_at, now()) where id = p_id returning * into w;
  perform notify(w.logger_id, 'later', w.id, name_of(auth.uid()) || ' needs a little time', '', '/history/withdrawal/' || w.id);
  return to_jsonb(w);
end $$;

create or replace function public.log_repair(p_withdrawal uuid, p_own text, p_differently text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w withdrawals; r repairs;
begin
  select * into w from withdrawals where id = p_withdrawal;
  if w.id is null or not is_member(w.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if w.subject_id <> auth.uid() then raise exception 'A repair comes from the person it was about.'; end if;
  if coalesce(trim(p_own),'') = '' then raise exception 'Write the part you can own.'; end if;
  insert into repairs (withdrawal_id, couple_id, logger_id, own_part, differently)
  values (w.id, w.couple_id, auth.uid(), p_own, coalesce(p_differently,'')) returning * into r;
  delete from drafts where owner_id = auth.uid() and kind = 'repair:' || w.id;
  perform notify(w.logger_id, 'repair', r.id, name_of(auth.uid()) || ' made a repair',
    'It sits beside what you named.', '/repair-received/' || r.id);
  perform refresh_stage(w.couple_id);
  return to_jsonb(r);
end $$;

create or replace function public.respond_repair(p_id uuid, p_response text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r repairs; w withdrawals;
begin
  select * into r from repairs where id = p_id for update;
  select * into w from withdrawals where id = r.withdrawal_id;
  if r.id is null or not is_member(r.couple_id) then raise exception 'That repair isn’t in your record.'; end if;
  if w.logger_id <> auth.uid() then raise exception 'Only the person who named it can answer the repair.'; end if;
  update repairs set response = p_response, responded_at = now() where id = p_id returning * into r;
  if p_response = 'thanks' then update withdrawals set closed_at = now() where id = w.id; end if;
  perform notify(r.logger_id, 'repair_response', r.id,
    case p_response when 'thanks' then name_of(auth.uid()) || ' said thank you'
                    when 'talk' then name_of(auth.uid()) || ' would like to talk'
                    else name_of(auth.uid()) || ' needs more time' end, '', '/history/withdrawal/' || w.id);
  perform refresh_stage(r.couple_id);
  return to_jsonb(r);
end $$;

create or replace function public.close_withdrawal(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w withdrawals;
begin
  select * into w from withdrawals where id = p_id for update;
  if w.id is null or not is_member(w.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if w.logger_id <> auth.uid() then raise exception 'The person who named it closes it.'; end if;
  update withdrawals set closed_at = now() where id = p_id returning * into w;
  return to_jsonb(w);
end $$;

-- drafts (Rule 4: only ever readable by their owner)
create or replace function public.save_draft(p_kind text, p_payload jsonb) returns void
language sql security definer set search_path = public as $$
  insert into drafts (owner_id, kind, payload, updated_at) values (auth.uid(), p_kind, p_payload, now())
  on conflict (owner_id, kind) do update set payload = excluded.payload, updated_at = now()
$$;
create or replace function public.clear_draft(p_kind text) returns void
language sql security definer set search_path = public as $$
  delete from drafts where owner_id = auth.uid() and kind = p_kind
$$;

create or replace function public.add_accountant_note(p_topic text, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into accountant_notes (owner_id, topic, body) values (auth.uid(), p_topic, p_body)
$$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now()
   where recipient_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids))
$$;

-- ═════════════════════════ reads ═════════════════════════
create or replace function public.ledger(cid uuid, p_limit int default 200) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'at') desc), '[]'::jsonb) from (
    select jsonb_build_object('type','deposit','id',id,'at',created_at,'by',logger_id,'for',receiver_id,
      'act',act,'effort',effort,'words',words,'status',status,
      'value', case when status = 'confirmed' then value end, 'dl_reason', dl_reason, 'dl_words', dl_words,
      'responded_at', responded_at) x
      from deposits where couple_id = cid
    union all
    select jsonb_build_object('type','withdrawal','id',w.id,'at',w.created_at,'by',w.logger_id,'for',w.subject_id,
      'kind',w.kind,'words',w.words,'reply_kind',w.reply_kind,'reply_words',w.reply_words,'replied_at',w.replied_at,
      'later_at',w.later_at,'read_at',w.read_at,'closed_at',w.closed_at,
      'weight', case when w.reply_kind in ('fair','more') then cfg('w_' || w.kind) end,
      'repairs',(select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at),'[]'::jsonb) from repairs r where r.withdrawal_id = w.id)) x
      from withdrawals w where couple_id = cid
  ) s limit p_limit
$$;

create or replace function public.get_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); cid uuid := my_couple_id(); c couples; other uuid := partner_id(); decisions jsonb;
begin
  select * into c from couples where id = cid;
  if c.status is distinct from 'active' then
    return jsonb_build_object('me', get_me(), 'paired', false);
  end if;
  select coalesce(jsonb_agg(x order by (x->>'at')), '[]'::jsonb) into decisions from (
    select jsonb_build_object('type','withdrawal','id',id,'at',created_at,'words',words,'kind',kind,'later_at',later_at) x
      from withdrawals where couple_id = cid and subject_id = me and reply_kind is null
    union all
    select jsonb_build_object('type','repair','id',r.id,'at',r.created_at,'own_part',r.own_part,'words',w.words) x
      from repairs r join withdrawals w on w.id = r.withdrawal_id
     where r.couple_id = cid and w.logger_id = me and r.response is null
    union all
    select jsonb_build_object('type','deposit','id',id,'at',created_at,'act',act,'effort',effort,'words',words) x
      from deposits where couple_id = cid and receiver_id = me and status = 'pending'
  ) s;
  return jsonb_build_object(
    'me', get_me(), 'paired', true,
    'score', couple_score(cid, coalesce((space_pause(cid)).accepted_at, now())), 'stage', stage_of(cid),
    'space', to_jsonb(space_pause(cid)),
    'pace', c.pace,
    'gentle', in_gentle_week(me, now()) or in_gentle_week(other, now()),
    'week_delta', couple_score(cid) - couple_score(cid, now() - interval '7 days'),
    'decisions', decisions,
    'waiting', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'words',words,'at',created_at,'act',act) order by created_at desc),'[]'::jsonb)
                  from deposits where couple_id = cid and logger_id = me and status = 'pending'),
    'open_named', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'words',words,'at',created_at,'reply_kind',reply_kind,
                     'read_at', case when (select read_status from profiles where id = other) then read_at end,
                     'later_at',later_at) order by created_at desc),'[]'::jsonb)
                  from withdrawals where couple_id = cid and logger_id = me and closed_at is null
                   and (reply_kind is null or reply_kind = 'not_how')),
    'week_confirmed', (select count(*) from deposits where couple_id = cid and status = 'confirmed' and responded_at > now() - interval '7 days'),
    'week_by_act', (select coalesce(jsonb_object_agg(act, n),'{}'::jsonb) from (select act, count(*) n from deposits
                     where couple_id = cid and status = 'confirmed' and receiver_id = other and responded_at > now() - interval '7 days' group by act) z),
    'buddy', (select to_jsonb(b) from buddies b where couple_id = cid),
    'pause', (select to_jsonb(p) from pauses p where couple_id = cid and (status = 'asked' and created_at > now() - interval '24 hours'
               or (status = 'active' and kind = 'timeout' and resume_at > now())) order by created_at desc limit 1),
    'nudge', (select to_jsonb(n) from nudges n where couple_id = cid and from_id = other and seen_at is null and created_at <= now() order by created_at desc limit 1),
    'graduation', (select to_jsonb(s) from stage_changes s where couple_id = cid and created_at > now() - interval '3 days'
                    and from_stage is not null order by created_at desc limit 1)
  );
end $$;

create or replace function public.get_record() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cid uuid := coalesce(my_couple_id(), last_couple_id()); c couples;
begin
  select * into c from couples where id = cid;
  if c.id is null then return jsonb_build_object('items','[]'::jsonb); end if;
  return jsonb_build_object('items', ledger(cid), 'score', couple_score(cid), 'stage', stage_of(cid),
    'paired_at', c.paired_at,
    'trend', (select jsonb_agg(jsonb_build_object('week', w, 'score', couple_score(cid, w))) from
               generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') w),
    'stages', (select coalesce(jsonb_agg(to_jsonb(s) order by created_at),'[]'::jsonb) from stage_changes s where couple_id = cid),
    'totals', jsonb_build_object(
      'deposits', (select count(*) from deposits where couple_id = cid and status = 'confirmed'),
      'mine', (select count(*) from deposits where couple_id = cid and status = 'confirmed' and logger_id = auth.uid()),
      'repairs', (select count(*) from repairs where couple_id = cid),
      'weeks', greatest(1, (extract(epoch from now() - coalesce(c.paired_at, c.created_at)) / 604800)::int),
      'by_act', (select coalesce(jsonb_object_agg(act, n),'{}'::jsonb) from
                  (select act, count(*) n from deposits where couple_id = cid and status = 'confirmed' group by act) z)));
end $$;

-- ═════════════════════════ goals, buddy ═════════════════════════
create or replace function public.propose_goal(p_title text, p_why text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); g goals;
begin
  insert into goals (couple_id, created_by, title, why, agreed_by) values (c.id, auth.uid(), p_title, coalesce(p_why,''), array[auth.uid()])
  returning * into g;
  perform notify(partner_id(), 'goal', g.id, name_of(auth.uid()) || ' suggested a goal', p_title, '/goals');
  return to_jsonb(g);
end $$;

create or replace function public.agree_goal(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g goals;
begin
  select * into g from goals where id = p_id for update;
  if g.id is null or not is_member(g.couple_id) then raise exception 'That goal isn’t yours.'; end if;
  update goals set agreed_by = array(select distinct unnest(agreed_by || auth.uid())),
    status = case when cardinality(array(select distinct unnest(agreed_by || auth.uid()))) >= 2 then 'active' else status end
   where id = p_id returning * into g;
  return to_jsonb(g);
end $$;

create or replace function public.update_goal(p_id uuid, p_progress int, p_status text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g goals;
begin
  select * into g from goals where id = p_id;
  if g.id is null or not is_member(g.couple_id) then raise exception 'That goal isn’t yours.'; end if;
  update goals set progress = greatest(0, least(100, coalesce(p_progress, progress))), status = coalesce(p_status, status)
   where id = p_id returning * into g;
  return to_jsonb(g);
end $$;

create or replace function public.ask_buddy(p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); b buddies;
begin
  insert into buddies (couple_id, name, requested_by, consented, status) values (c.id, p_name, auth.uid(), array[auth.uid()], 'asked')
  on conflict (couple_id) do update set name = excluded.name, requested_by = excluded.requested_by,
     consented = excluded.consented, status = 'asked', created_at = now()
  returning * into b;
  perform notify(partner_id(), 'buddy', c.id, name_of(auth.uid()) || ' asked about a buddy',
    p_name || ' would see your stage only. Nothing is added unless you say yes.', '/buddy/ask');
  return to_jsonb(b);
end $$;

create or replace function public.answer_buddy(p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); b buddies;
begin
  select * into b from buddies where couple_id = c.id for update;
  if b.couple_id is null then raise exception 'There’s no buddy request.'; end if;
  if p_yes then
    update buddies set consented = array(select distinct unnest(consented || auth.uid())), status = 'active'
     where couple_id = c.id returning * into b;
  else
    update buddies set status = 'declined' where couple_id = c.id returning * into b;
  end if;
  perform notify(b.requested_by, 'buddy', c.id,
    case when p_yes then name_of(auth.uid()) || ' said yes to ' || b.name else 'Not right now' end, '', '/buddy');
  return to_jsonb(b);
end $$;

create or replace function public.cancel_buddy() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); b buddies;
begin
  update buddies set status = 'cancelled' where couple_id = c.id returning * into b;
  return to_jsonb(b);
end $$;

-- ═════════════════════════ solo ═════════════════════════
create or replace function public.set_intention(p_text text, p_target int default 3) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i solo_intentions;
begin
  insert into solo_intentions (owner_id, week_of, intention, target) values (auth.uid(), date_trunc('week', now())::date, p_text, p_target)
  on conflict (owner_id, week_of) do update set intention = excluded.intention, target = excluded.target
  returning * into i;
  return to_jsonb(i);
end $$;

create or replace function public.solo_log(p_kind text, p_words text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l solo_logs;
begin
  insert into solo_logs (owner_id, kind, words) values (auth.uid(), p_kind, coalesce(p_words,'')) returning * into l;
  update solo_intentions set times_done = times_done + 1 where owner_id = auth.uid() and week_of = date_trunc('week', now())::date;
  return to_jsonb(l);
end $$;

-- ═════════════════════════ games ═════════════════════════
create or replace function public.game_open(p_game text, p_period text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); s game_sessions;
begin
  insert into game_sessions (couple_id, game, period, started_by) values (c.id, p_game, coalesce(p_period,''), auth.uid())
  on conflict (couple_id, game, period) do nothing;
  select * into s from game_sessions where couple_id = c.id and game = p_game and period = coalesce(p_period,'');
  return game_state(s.id);
end $$;

-- Rule 4: the partner's answers come back only once both have finished.
create or replace function public.game_state(p_session uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s game_sessions; revealed boolean;
begin
  select * into s from game_sessions where id = p_session;
  if s.id is null or not is_member(s.couple_id) then raise exception 'That game isn’t yours.'; end if;
  revealed := session_revealed(s.id);
  return jsonb_build_object('session', to_jsonb(s),
    'mine', (select to_jsonb(a) from game_answers a where session_id = s.id and user_id = auth.uid()),
    'partner_finished', exists (select 1 from game_answers where session_id = s.id and user_id <> auth.uid() and finished),
    'partner', case when revealed then (select to_jsonb(a) from game_answers a where session_id = s.id and user_id <> auth.uid()) end,
    'revealed', revealed);
end $$;

create or replace function public.game_save(p_session uuid, p_answers jsonb, p_finished boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s game_sessions; was_revealed boolean;
begin
  select * into s from game_sessions where id = p_session;
  if s.id is null or not is_member(s.couple_id) then raise exception 'That game isn’t yours.'; end if;
  was_revealed := session_revealed(s.id);
  insert into game_answers (session_id, user_id, answers, finished, updated_at)
  values (s.id, auth.uid(), coalesce(p_answers,'{}'::jsonb), coalesce(p_finished,false), now())
  on conflict (session_id, user_id) do update set
    answers = case when game_answers.finished then game_answers.answers else excluded.answers end,
    finished = game_answers.finished or excluded.finished, updated_at = now();
  if p_finished and not was_revealed then
    perform notify(partner_id(), 'game', s.id,
      case when session_revealed(s.id) then 'You’ve both finished. Your reveal is ready.'
           else name_of(auth.uid()) || ' finished their answers' end, '', '/games/' || s.game || '?s=' || s.id);
  end if;
  return game_state(s.id);
end $$;

create or replace function public.game_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'game',s.game,'period',s.period,'created_at',s.created_at,
    'me_finished', exists(select 1 from game_answers a where a.session_id = s.id and a.user_id = auth.uid() and a.finished),
    'partner_finished', exists(select 1 from game_answers a where a.session_id = s.id and a.user_id <> auth.uid() and a.finished)
  ) order by s.created_at desc), '[]'::jsonb)
  from game_sessions s where s.couple_id = my_couple_id()
$$;

-- ═════════════════════════ care ═════════════════════════
create or replace function public.request_pause(p_kind text, p_minutes int, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); p pauses;
begin
  if p_kind = 'timeout' then
    insert into pauses (couple_id, from_id, kind, minutes, note, status, accepted_at, resume_at)
    values (c.id, auth.uid(), 'timeout', p_minutes, coalesce(p_note,''), 'active', now(), now() + make_interval(mins => p_minutes)) returning * into p;
    perform notify(partner_id(), 'pause', p.id, name_of(auth.uid()) || ' asked for a pause',
      'We’re okay. Back in about ' || p_minutes || ' minutes.', '/pause/' || p.id);
  else
    insert into pauses (couple_id, from_id, kind, minutes, note, status)
    values (c.id, auth.uid(), 'space', 0, coalesce(p_note,''), 'asked') returning * into p;
    perform notify(partner_id(), 'pause', p.id, name_of(auth.uid()) || ' asked to take some space', 'Nothing changes unless you accept.', '/pause/' || p.id);
  end if;
  return to_jsonb(p);
end $$;

create or replace function public.accept_pause(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p pauses;
begin
  select * into p from pauses where id = p_id for update;
  if p.id is null or not is_member(p.couple_id) or p.from_id = auth.uid() then raise exception 'That request isn’t yours to answer.'; end if;
  if p.status <> 'asked' or p.created_at < now() - interval '24 hours' then
    update pauses set status = 'lapsed' where id = p_id and status = 'asked';
    raise exception 'That request has lapsed. Nothing changed.';
  end if;
  update pauses set status = 'active', accepted_at = now() where id = p_id returning * into p;
  perform notify(p.from_id, 'pause', p.id, name_of(auth.uid()) || ' accepted', 'You’re taking space together. Either of you can end it.', '/');
  return to_jsonb(p);
end $$;

create or replace function public.end_pause(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p pauses;
begin
  update pauses set status = 'ended' where id = p_id and is_member(couple_id) returning * into p;
  if p.kind = 'space' then perform notify(partner_id(), 'pause', p.id, 'The pause has ended', 'Your record is open again.', '/'); end if;
  return to_jsonb(p);
end $$;

create or replace function public.set_pace(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple();
begin
  update couples set pace = coalesce(p, '{}'::jsonb) where id = c.id returning * into c;
  perform notify(partner_id(), 'pace', c.id, name_of(auth.uid()) || ' set a gentler pace', 'You can see and change it in Settings.', '/going-slower');
  return to_jsonb(c);
end $$;

-- "Positive notice": the person who received it names it, so it counts at once (they are the confirmer).
create or replace function public.log_notice(p_act text, p_words text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); other uuid := partner_id(); d deposits;
begin
  if (space_pause(c.id)).id is not null then raise exception 'You’re taking space right now.'; end if;
  insert into deposits (couple_id, logger_id, receiver_id, act, effort, words, value, status, responded_at)
  values (c.id, other, auth.uid(), p_act, 'small', coalesce(p_words,''), deposit_value(p_act, 'small', auth.uid()), 'confirmed', now())
  returning * into d;
  perform notify(other, 'notice', d.id, name_of(auth.uid()) || ' noticed something you did', coalesce(p_words,''), '/history/deposit/' || d.id);
  perform refresh_stage(c.id);
  return to_jsonb(d);
end $$;

-- An old pending deposit can be taken back. Nothing was counted; it's closed, not erased.
create or replace function public.withdraw_deposit(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d deposits;
begin
  select * into d from deposits where id = p_id for update;
  if d.id is null or d.logger_id <> auth.uid() or d.status <> 'pending' then raise exception 'Only your own waiting entries can be taken back.'; end if;
  update deposits set status = 'closed', closed_at = now() where id = p_id returning * into d;
  return to_jsonb(d);
end $$;

create or replace function public.log_life_event(p_kind text, p_title text, p_body text, p_slower boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); e life_events;
begin
  insert into life_events (couple_id, author_id, kind, title, body, going_slower)
  values (c.id, auth.uid(), p_kind, p_title, coalesce(p_body,''), coalesce(p_slower,false)) returning * into e;
  perform notify(partner_id(), 'life', e.id, name_of(auth.uid()) || ' shared something', p_title, '/life');
  return to_jsonb(e);
end $$;

create or replace function public.send_nudge(p_card text, p_words text, p_delay_hours int default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple(); n nudges;
begin
  insert into nudges (couple_id, from_id, card, words, created_at)
  values (c.id, auth.uid(), p_card, coalesce(p_words,''), now() + make_interval(hours => greatest(0, coalesce(p_delay_hours,0)))) returning * into n;
  if coalesce(p_delay_hours,0) = 0 then
    perform notify(partner_id(), 'nudge', n.id, name_of(auth.uid()) || ' sent you something', split_part(p_card, ' · ', 1), '/nudge/' || n.id);
  end if;
  return to_jsonb(n);
end $$;

create or replace function public.see_nudge(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update nudges set seen_at = now() where id = p_id and is_member(couple_id) and from_id <> auth.uid()
$$;

-- ═════════════════════════ LuvVault ═════════════════════════
create or replace function public.vault_open(p_addon text, p_scope text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a vault_accounts; cid uuid := my_couple_id();
begin
  if p_scope = 'personal' then
    select * into a from vault_accounts where owner_id = auth.uid() and addon = p_addon and scope = 'personal' and status <> 'closed';
    if a.id is null then
      insert into vault_accounts (owner_id, couple_id, addon, scope, status) values (auth.uid(), cid, p_addon, 'personal', 'active') returning * into a;
    end if;
  else
    perform require_couple();
    select * into a from vault_accounts where couple_id = cid and addon = p_addon and scope = 'joint' and status <> 'closed';
    if a.id is null then
      insert into vault_accounts (couple_id, addon, scope, status, consented) values (cid, p_addon, 'joint', 'asked', array[auth.uid()]) returning * into a;
      perform notify(partner_id(), 'vault', a.id, name_of(auth.uid()) || ' wants to open a joint account',
        'It opens only if you say yes too.', '/vault/' || p_addon);
    elsif a.status = 'asked' and not auth.uid() = any(a.consented) then
      update vault_accounts set consented = consented || auth.uid(), status = 'active' where id = a.id returning * into a;
      perform notify(partner_id(), 'vault', a.id, name_of(auth.uid()) || ' said yes', 'Your joint account is open.', '/vault/' || p_addon);
    end if;
  end if;
  return to_jsonb(a);
end $$;

create or replace function public.vault_close(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a vault_accounts;
begin
  update vault_accounts set status = 'closed'
   where id = p_id and ((scope = 'personal' and owner_id = auth.uid()) or (scope = 'joint' and is_member(couple_id)))
  returning * into a;
  return to_jsonb(a);
end $$;

create or replace function public.vault_add(p_account uuid, p_kind text, p_body jsonb, p_shared boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a vault_accounts; e vault_entries;
begin
  select * into a from vault_accounts where id = p_account;
  if a.id is null or not ((a.scope = 'personal' and a.owner_id = auth.uid()) or (a.scope = 'joint' and is_member(a.couple_id) and a.status = 'active'))
    then raise exception 'That account isn’t open.'; end if;
  insert into vault_entries (account_id, author_id, kind, body, shared) values (a.id, auth.uid(), p_kind, coalesce(p_body,'{}'::jsonb),
    case when a.scope = 'personal' then false else coalesce(p_shared, true) end) returning * into e;
  if a.scope = 'joint' and e.shared then
    perform notify(partner_id(), 'vault_entry', e.id, name_of(auth.uid()) || ' added something to your shared Vault', '', '/vault/' || a.addon);
  end if;
  return to_jsonb(e);
end $$;

create or replace function public.commit_gift(p_idea text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g gift_commitments;
begin
  insert into gift_commitments (owner_id, idea) values (auth.uid(), p_idea) returning * into g;
  return to_jsonb(g);
end $$;


-- "Needs a conversation": after talking, the receiver can still choose to count it (their confirmation), or either can let it go.
create or replace function public.resolve_conversation(p_id uuid, p_count boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d deposits;
begin
  select * into d from deposits where id = p_id for update;
  if d.id is null or not is_member(d.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  if d.status <> 'didnt_land' then raise exception 'This one is already settled.'; end if;
  if p_count then
    if d.receiver_id <> auth.uid() then raise exception 'Only the person it was for can count it.'; end if;
    update deposits set status = 'confirmed', responded_at = now() where id = p_id returning * into d;
    perform notify(d.logger_id, 'confirmed', d.id, name_of(auth.uid()) || ' counted it after you talked', '', '/history/deposit/' || d.id);
    perform refresh_stage(d.couple_id);
  else
    update deposits set status = 'closed', closed_at = now() where id = p_id returning * into d;
  end if;
  return to_jsonb(d);
end $$;

create or replace function public.ask_to_talk(p_withdrawal uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w withdrawals;
begin
  select * into w from withdrawals where id = p_withdrawal;
  if w.id is null or not is_member(w.couple_id) then raise exception 'That entry isn’t in your record.'; end if;
  perform notify(partner_id(), 'talk', w.id, name_of(auth.uid()) || ' would like to talk about it', 'In person, when you’re both ready.', '/history/withdrawal/' || w.id);
end $$;

-- ═════════════════════════ execute grants ═════════════════════════
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
-- internal helpers stay callable inside policies but are not part of the app's API
revoke execute on function public.notify(uuid,text,uuid,text,text,text) from authenticated;
revoke execute on function public.refresh_stage(uuid) from authenticated;
revoke execute on function public.guard_no_delete() from authenticated;
revoke execute on function public.guard_withdrawal_words() from authenticated;
revoke execute on function public.guard_repair_words() from authenticated;
revoke execute on function public.guard_deposit_words() from authenticated;
-- scoring internals take a couple id, so they stay private to the functions above
revoke execute on function public.couple_score(uuid, timestamptz) from authenticated;
revoke execute on function public.stage_of(uuid) from authenticated;
revoke execute on function public.ledger(uuid, int) from authenticated;
revoke execute on function public.deposit_value(text, text, uuid) from authenticated;
revoke execute on function public.require_couple() from authenticated;
revoke execute on function public.space_pause(uuid) from authenticated;
revoke execute on function public.in_gentle_week(uuid, timestamptz) from authenticated;
