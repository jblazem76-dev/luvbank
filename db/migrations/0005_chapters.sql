-- Chapters (3 Dec 2026): single → dating → together → engaged → married.
-- Everything a person writes while single or dating is theirs alone, forever (Rule 4), even after they pair.

alter table public.profiles drop constraint if exists profiles_start_path_check;
alter table public.profiles add constraint profiles_start_path_check check (start_path in ('single','dating','together','solo','rebuilding'));
alter table public.profiles add column if not exists talk_style text not null default 'practical' check (talk_style in ('practical','reflective','encouraging'));

alter table public.couples add column if not exists chapter text not null default 'together' check (chapter in ('together','engaged','married'));
alter table public.couples add column if not exists chapter_ask text check (chapter_ask in ('engaged','married'));
alter table public.couples add column if not exists chapter_ask_by uuid references public.profiles(id);
alter table public.couples add column if not exists chapter_at timestamptz;

-- ───────── private to one person ─────────
create table if not exists public.looking_for (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  my_values text not null default '', non_negotiables text[] not null default '{}', pace text not null default 'steady',
  not_repeating text not null default '', updated_at timestamptz not null default now());

create table if not exists public.dates (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  who text not null, plan_when text not null default 'tonight', feel text, myself text, fit text[] not null default '{}',
  again text, notes text not null default '', created_at timestamptz not null default now(), debriefed_at timestamptz);

create table if not exists public.journal (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  prompt text not null default '', body text not null, chapter text, created_at timestamptz not null default now());

create table if not exists public.safety_checkins (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  contact_name text not null, place text not null, due_at timestamptz not null,
  status text not null default 'active' check (status in ('active','ok','cancelled','overdue')),
  created_at timestamptz not null default now());

create table if not exists public.weekly_resets (
  owner_id uuid not null references public.profiles(id) on delete cascade, week_of date not null,
  week text, energy text, proud text not null default '', intention text not null default '', share_heavy boolean not null default false,
  created_at timestamptz not null default now(), primary key (owner_id, week_of));

create table if not exists public.next_chapter (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  step text not null default 'engaged', answers jsonb not null default '{}'::jsonb, fear text not null default '', updated_at timestamptz not null default now());

create table if not exists public.proposal_plan (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  done text[] not null default '{}', place text not null default '', notes text not null default '', updated_at timestamptz not null default now());

create table if not exists public.missions_done (
  owner_id uuid not null references public.profiles(id) on delete cascade, week_of date not null, mission text not null,
  done_at timestamptz not null default now(), primary key (owner_id, week_of));

do $$ declare t text; begin
  foreach t in array array['looking_for','dates','journal','safety_checkins','weekly_resets','next_chapter','proposal_plan','missions_done'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists own_%s on public.%I', t, t);
    execute format('create policy own_%s on public.%I for select to authenticated using (owner_id = auth.uid())', t, t);
  end loop;
end $$;

create or replace function public.wk() returns date language sql stable as $$ select date_trunc('week', now())::date $$;

-- ───────── writes ─────────
create or replace function public.set_style(p_style text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin update profiles set talk_style = p_style where id = auth.uid(); return get_me(); end $$;

create or replace function public.save_looking_for(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r looking_for;
begin
  insert into looking_for (owner_id) values (auth.uid()) on conflict do nothing;
  update looking_for set
    my_values = coalesce(p->>'my_values', my_values),
    non_negotiables = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'non_negotiables') x where trim(x) <> ''), case when p ? 'non_negotiables' then '{}' else non_negotiables end),
    pace = coalesce(p->>'pace', pace), not_repeating = coalesce(p->>'not_repeating', not_repeating), updated_at = now()
  where owner_id = auth.uid() returning * into r;
  return to_jsonb(r);
end $$;

create or replace function public.log_date(p_who text, p_when text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r dates;
begin
  if coalesce(trim(p_who),'') = '' then raise exception 'Add a first name or a nickname.'; end if;
  insert into dates (owner_id, who, plan_when) values (auth.uid(), left(trim(p_who), 40), coalesce(p_when,'tonight')) returning * into r;
  return to_jsonb(r);
end $$;

create or replace function public.debrief_date(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r dates;
begin
  update dates set feel = coalesce(p->>'feel', feel), myself = coalesce(p->>'myself', myself),
    fit = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'fit') x), fit),
    again = coalesce(p->>'again', again), notes = coalesce(p->>'notes', notes), debriefed_at = now()
  where id = p_id and owner_id = auth.uid() returning * into r;
  if r.id is null then raise exception 'That date isn’t in your notes.'; end if;
  return to_jsonb(r);
end $$;

create or replace function public.add_journal(p_prompt text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r journal; ch text;
begin
  if coalesce(trim(p_body),'') = '' then raise exception 'Write something first.'; end if;
  select coalesce(c.chapter, pr.start_path) into ch from profiles pr left join couples c on c.id = my_couple_id() and c.status = 'active' where pr.id = auth.uid();
  insert into journal (owner_id, prompt, body, chapter) values (auth.uid(), coalesce(p_prompt,''), p_body, ch) returning * into r;
  return to_jsonb(r);
end $$;

create or replace function public.start_checkin(p_contact text, p_place text, p_due timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r safety_checkins;
begin
  update safety_checkins set status = 'cancelled' where owner_id = auth.uid() and status = 'active';
  insert into safety_checkins (owner_id, contact_name, place, due_at) values (auth.uid(), trim(p_contact), trim(p_place), p_due) returning * into r;
  return to_jsonb(r);
end $$;

-- Ending a check-in deletes its details: only that it ended is kept.
create or replace function public.end_checkin(p_id uuid, p_status text default 'ok') returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update safety_checkins set status = p_status, place = '', contact_name = '' where id = p_id and owner_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.save_reset(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r weekly_resets;
begin
  insert into weekly_resets (owner_id, week_of) values (auth.uid(), wk()) on conflict do nothing;
  update weekly_resets set week = coalesce(p->>'week', week), energy = coalesce(p->>'energy', energy),
    proud = coalesce(p->>'proud', proud), intention = coalesce(p->>'intention', intention),
    share_heavy = coalesce((p->>'share_heavy')::boolean, share_heavy)
  where owner_id = auth.uid() and week_of = wk() returning * into r;
  return to_jsonb(r);
end $$;

-- The partner learns only "heavy week", and only if it was shared.
create or replace function public.partner_week() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('heavy', coalesce(bool_or(share_heavy and week = 'Heavy'), false))
    from weekly_resets where owner_id = partner_id() and week_of = wk()
$$;

create or replace function public.save_next_chapter(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r next_chapter;
begin
  insert into next_chapter (owner_id) values (auth.uid()) on conflict do nothing;
  update next_chapter set step = coalesce(p->>'step', step), answers = coalesce(p->'answers', answers),
    fear = coalesce(p->>'fear', fear), updated_at = now() where owner_id = auth.uid() returning * into r;
  return to_jsonb(r);
end $$;

-- Never notifies anyone, never appears in the shared record.
create or replace function public.save_proposal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r proposal_plan;
begin
  insert into proposal_plan (owner_id) values (auth.uid()) on conflict do nothing;
  update proposal_plan set done = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'done') x), case when p ? 'done' then '{}' else done end),
    place = coalesce(p->>'place', place), notes = coalesce(p->>'notes', notes), updated_at = now()
  where owner_id = auth.uid() returning * into r;
  return to_jsonb(r);
end $$;

create or replace function public.done_mission(p_mission text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into missions_done (owner_id, week_of, mission) values (auth.uid(), wk(), p_mission)
    on conflict (owner_id, week_of) do update set mission = excluded.mission, done_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- A couple's chapter changes only when both say yes.
create or replace function public.ask_chapter(p_chapter text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple();
begin
  if p_chapter not in ('engaged','married') then raise exception 'That isn’t a chapter.'; end if;
  update couples set chapter_ask = p_chapter, chapter_ask_by = auth.uid() where id = c.id;
  perform notify(partner_id(), 'chapter', c.id, name_of(auth.uid()) || ' marked a new chapter', 'Say yes in the app too, and new tools open for you both.', '/chapters');
  return get_me();
end $$;

create or replace function public.answer_chapter(p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple();
begin
  if c.chapter_ask is null or c.chapter_ask_by = auth.uid() then raise exception 'There’s nothing to answer.'; end if;
  if p_yes then
    update couples set chapter = c.chapter_ask, chapter_at = now(), chapter_ask = null, chapter_ask_by = null where id = c.id;
    perform notify(c.chapter_ask_by, 'chapter', c.id, 'A new chapter: ' || c.chapter_ask, 'New tools are open in your Vault.', '/chapters/engaged');
  else
    update couples set chapter_ask = null, chapter_ask_by = null where id = c.id;
  end if;
  return get_me();
end $$;

grant execute on function public.set_style(text), public.save_looking_for(jsonb), public.log_date(text,text), public.debrief_date(uuid,jsonb),
  public.add_journal(text,text), public.start_checkin(text,text,timestamptz), public.end_checkin(uuid,text), public.save_reset(jsonb),
  public.partner_week(), public.save_next_chapter(jsonb), public.save_proposal(jsonb), public.done_mission(text),
  public.ask_chapter(text), public.answer_chapter(boolean) to authenticated;
revoke all on function public.set_style(text), public.save_looking_for(jsonb), public.log_date(text,text), public.debrief_date(uuid,jsonb),
  public.add_journal(text,text), public.start_checkin(text,text,timestamptz), public.end_checkin(uuid,text), public.save_reset(jsonb),
  public.partner_week(), public.save_next_chapter(jsonb), public.save_proposal(jsonb), public.done_mission(text),
  public.ask_chapter(text), public.answer_chapter(boolean) from anon;
