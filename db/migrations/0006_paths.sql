-- 0006 · Paths you can change, "starting again", and dates logged after the fact.
-- From synthetic test round 2: Marcus (divorced, one kid) had no honest starting point,
-- and nobody on a personal path could change it after onboarding.

-- 1 · "again" = starting again after a divorce or a breakup. A personal path, with the dating tools.
alter table public.profiles drop constraint if exists profiles_start_path_check;
alter table public.profiles add constraint profiles_start_path_check
  check (start_path in ('single','dating','together','solo','rebuilding','again'));

-- 2 · Change your path. Only the personal paths, and only while you are not in a couple:
-- once you are paired, the chapter is something you both agree to (ask_chapter / answer_chapter).
create or replace function public.set_path(p_path text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_path not in ('single','dating','again','solo') then raise exception 'That isn’t a path you can switch to here.'; end if;
  if my_couple_id() is not null then raise exception 'You’re paired, so your chapter is something you change together.'; end if;
  update profiles set start_path = p_path where id = auth.uid();
  return jsonb_build_object('start_path', p_path);
end $$;

-- 3 · A date can be logged after it happened.
alter table public.dates add column if not exists on_date date;

drop function if exists public.log_date(text, text);
create or replace function public.log_date(p_who text, p_when text, p_on date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r dates;
begin
  if coalesce(trim(p_who),'') = '' then raise exception 'Add a first name or a nickname.'; end if;
  if p_on is not null and p_on > current_date then raise exception 'That date hasn’t happened yet. Pick today or earlier.'; end if;
  insert into dates (owner_id, who, plan_when, on_date)
    values (auth.uid(), left(trim(p_who), 40), case when p_on is not null then 'past' else coalesce(p_when,'tonight') end, p_on)
    returning * into r;
  return to_jsonb(r);
end $$;

-- 4 · The debrief checks the person's own list: { "<non-negotiable>": "met" | "crossed" | "unsure" }.
-- Also fixes clearing every fit chip (an empty array used to keep the old ones).
alter table public.dates add column if not exists list_check jsonb not null default '{}';

create or replace function public.debrief_date(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r dates;
begin
  update dates set feel = coalesce(p->>'feel', feel), myself = coalesce(p->>'myself', myself),
    fit = case when p ? 'fit' then coalesce((select array_agg(x) from jsonb_array_elements_text(p->'fit') x), '{}') else fit end,
    list_check = case when jsonb_typeof(p->'list_check') = 'object' then p->'list_check' else list_check end,
    again = coalesce(p->>'again', again), notes = coalesce(p->>'notes', notes), debriefed_at = now()
  where id = p_id and owner_id = auth.uid() returning * into r;
  if r.id is null then raise exception 'That date isn’t in your notes.'; end if;
  return to_jsonb(r);
end $$;

-- 5 · A check-in time that has already passed is refused.
create or replace function public.start_checkin(p_contact text, p_place text, p_due timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r safety_checkins;
begin
  if coalesce(trim(p_contact),'') = '' then raise exception 'Add the friend who should hear from you.'; end if;
  if p_due <= now() then raise exception 'That time has already passed. Pick a time later today.'; end if;
  update safety_checkins set status = 'cancelled' where owner_id = auth.uid() and status = 'active';
  insert into safety_checkins (owner_id, contact_name, place, due_at) values (auth.uid(), trim(p_contact), trim(coalesce(p_place,'')), p_due) returning * into r;
  return to_jsonb(r);
end $$;

grant execute on function public.set_path(text), public.log_date(text,text,date), public.start_checkin(text,text,timestamptz) to authenticated;
revoke all on function public.set_path(text), public.log_date(text,text,date), public.start_checkin(text,text,timestamptz) from anon;
