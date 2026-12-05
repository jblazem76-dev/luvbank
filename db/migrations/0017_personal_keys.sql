-- Encryption, Layer 2 stage 2: a personal key for the things only one person reads (journal, notebook).
-- The key is made on the phone. LuvBank keeps only a copy locked with the person's 12-word recovery code,
-- so nobody here can open it. Sealed text arrives as "s1:..." and is stored as it comes.

create table if not exists public.personal_keys (
  owner_id    uuid primary key references public.profiles(id) on delete cascade,
  wrapped     text not null check (wrapped like 's1:%'),
  salt        text not null,
  iters       integer not null check (iters >= 310000),
  created_at  timestamptz not null default now(),
  replaced_at timestamptz
);
alter table public.personal_keys enable row level security;
-- No direct reads or writes: only the two functions below, and only for your own key.

create or replace function public.my_key() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('wrapped', wrapped, 'salt', salt, 'iters', iters, 'created_at', created_at)
                   from personal_keys where owner_id = auth.uid()), 'null'::jsonb)
$$;

-- p_fresh = true replaces a key the person has lost. Anything sealed with the old key stays locked for good.
create or replace function public.set_my_key(p_wrapped text, p_salt text, p_iters integer, p_fresh boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from personal_keys where owner_id = auth.uid()) then
    if not p_fresh then raise exception 'This account already has a private key. Use your recovery code on this phone.'; end if;
    update personal_keys set wrapped = p_wrapped, salt = p_salt, iters = p_iters, replaced_at = now() where owner_id = auth.uid();
  else
    insert into personal_keys (owner_id, wrapped, salt, iters) values (auth.uid(), p_wrapped, p_salt, p_iters);
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.my_key(), public.set_my_key(text, text, integer, boolean) from public, anon;
grant execute on function public.my_key(), public.set_my_key(text, text, integer, boolean) to authenticated;
