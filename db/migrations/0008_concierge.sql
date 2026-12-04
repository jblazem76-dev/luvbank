-- 0008 · The Concierge (spec §10) on the shared Concierge engine.
-- Rule 4 holds here too: the giver profile, notebook, plans, outcomes, feedback and chats belong to one person.
-- The receiving profile is shared with the partner only while its owner has sharing on, and hard days only ever as dates.
-- Local sellers see totals for their own items and nothing about who was shown them or why.

-- ───────── one person's own ─────────
create table if not exists public.concierge_profile (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  ceilings jsonb not null default '{"everyday":40,"birthday":150,"big":300}'::jsonb,
  remind_days int not null default 14 check (remind_days between 1 and 60),
  intake_done boolean not null default false,
  ai_consent boolean not null default false,
  updated_at timestamptz not null default now());

create table if not exists public.concierge_receiving (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  shared boolean not null default false,
  updated_at timestamptz not null default now());

create table if not exists public.concierge_hard_days (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  day date not null, note text not null default '', created_at timestamptz not null default now());

create table if not exists public.concierge_moments (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'other' check (kind in ('birthday','anniversary','holiday','other')),
  label text not null, on_date date not null, created_at timestamptz not null default now());

create table if not exists public.concierge_notes (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 600),
  tag text not null default 'likes' check (tag in ('likes','dislikes','needs','running_low','wishes','stress')),
  created_at timestamptz not null default now());

create table if not exists public.concierge_given (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  category text not null, label text not null, given_on date not null default current_date);

create table if not exists public.concierge_plans (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, moment_id uuid references public.concierge_moments(id) on delete set null,
  items jsonb not null default '[]'::jsonb, done boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table if not exists public.concierge_outcomes (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid references public.concierge_plans(id) on delete set null, label text not null,
  landed text not null check (landed in ('landed','mixed','missed','unsure')), note text not null default '',
  created_at timestamptz not null default now());

create table if not exists public.concierge_chats (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('me','wren')), body text not null, ideas jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now());

create table if not exists public.concierge_reminded (
  owner_id uuid not null references public.profiles(id) on delete cascade, moment_id uuid not null references public.concierge_moments(id) on delete cascade,
  year int not null, primary key (owner_id, moment_id, year));

-- ───────── the catalog (local partners first) ─────────
create table if not exists public.concierge_sellers (
  id uuid primary key default gen_random_uuid(), name text not null, kind text not null default 'shop', area text not null default '',
  url text not null default '', status text not null default 'pending' check (status in ('pending','approved','paused')),
  created_at timestamptz not null default now());

create table if not exists public.concierge_seller_members (
  seller_id uuid not null references public.concierge_sellers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, primary key (seller_id, user_id));

create table if not exists public.concierge_items (
  id uuid primary key default gen_random_uuid(), seller_id uuid not null references public.concierge_sellers(id) on delete cascade,
  title text not null, blurb text not null default '', price_cents int not null check (price_cents >= 0),
  category text not null, tags text[] not null default '{}',
  kind text not null default 'product' check (kind in ('product','service','experience')),
  miles numeric(5,1), sponsored boolean not null default false, url text not null default '', active boolean not null default true,
  created_at timestamptz not null default now());

-- Totals only. No user, no reason, no time finer than a month.
create table if not exists public.concierge_stats (
  item_id uuid not null references public.concierge_items(id) on delete cascade, month text not null,
  shown int not null default 0, visits int not null default 0, primary key (item_id, month));

create table if not exists public.concierge_feedback (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.concierge_items(id) on delete cascade,
  reason text not null check (reason in ('style','price','given','have','other')), created_at timestamptz not null default now());

create table if not exists public.concierge_saved (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.concierge_items(id) on delete cascade, created_at timestamptz not null default now(),
  primary key (owner_id, item_id));

do $$ declare t text; begin
  foreach t in array array['concierge_profile','concierge_receiving','concierge_hard_days','concierge_moments','concierge_notes','concierge_given',
                           'concierge_plans','concierge_outcomes','concierge_chats','concierge_reminded','concierge_feedback','concierge_saved'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists own_%s on public.%I', t, t);
    execute format('create policy own_%s on public.%I for select to authenticated using (owner_id = auth.uid())', t, t);
  end loop;
end $$;

alter table public.concierge_sellers enable row level security;
alter table public.concierge_seller_members enable row level security;
alter table public.concierge_items enable row level security;
alter table public.concierge_stats enable row level security;
revoke all on public.concierge_sellers, public.concierge_seller_members, public.concierge_items, public.concierge_stats from anon, authenticated;
grant select on public.concierge_sellers, public.concierge_seller_members, public.concierge_items, public.concierge_stats to authenticated;

create or replace function public.is_seller_member(p_seller uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from concierge_seller_members where seller_id = p_seller and user_id = auth.uid())
$$;
drop policy if exists sellers_read on public.concierge_sellers;
create policy sellers_read on public.concierge_sellers for select to authenticated using (status = 'approved' or is_seller_member(id));
drop policy if exists members_read on public.concierge_seller_members;
create policy members_read on public.concierge_seller_members for select to authenticated using (user_id = auth.uid());
drop policy if exists items_read on public.concierge_items;
create policy items_read on public.concierge_items for select to authenticated using (
  is_seller_member(seller_id) or (active and exists (select 1 from concierge_sellers s where s.id = seller_id and s.status = 'approved')));
drop policy if exists stats_read on public.concierge_stats;
create policy stats_read on public.concierge_stats for select to authenticated using (
  exists (select 1 from concierge_items i where i.id = item_id and is_seller_member(i.seller_id)));

-- ═════════════════════════ the giver ═════════════════════════
create or replace function public.concierge_save_intake(p_answers jsonb, p_ceilings jsonb default null, p_remind int default null, p_done boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r concierge_profile;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  insert into concierge_profile (owner_id) values (auth.uid()) on conflict (owner_id) do nothing;
  update concierge_profile set
    answers = case when p_answers is null then answers else answers || p_answers end,
    ceilings = coalesce(p_ceilings, ceilings),
    remind_days = coalesce(p_remind, remind_days),
    intake_done = coalesce(p_done, intake_done), updated_at = now()
  where owner_id = auth.uid() returning * into r;
  return to_jsonb(r);
end $$;

create or replace function public.concierge_retake() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update concierge_profile set answers = '{}'::jsonb, intake_done = false, updated_at = now() where owner_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.concierge_consent(p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into concierge_profile (owner_id, ai_consent) values (auth.uid(), p_on)
  on conflict (owner_id) do update set ai_consent = excluded.ai_consent, updated_at = now();
  return jsonb_build_object('ai_consent', p_on);
end $$;

create or replace function public.concierge_add_moment(p_kind text, p_label text, p_on date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m concierge_moments;
begin
  if coalesce(trim(p_label),'') = '' then raise exception 'Give the day a name.'; end if;
  insert into concierge_moments (owner_id, kind, label, on_date) values (auth.uid(), coalesce(p_kind,'other'), trim(p_label), p_on) returning * into m;
  return to_jsonb(m);
end $$;

create or replace function public.concierge_delete_moment(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_moments where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That day isn’t in your list.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.concierge_add_note(p_body text, p_tag text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n concierge_notes;
begin
  if coalesce(trim(p_body),'') = '' then raise exception 'Write what you noticed first.'; end if;
  insert into concierge_notes (owner_id, body, tag) values (auth.uid(), trim(p_body), coalesce(p_tag,'likes')) returning * into n;
  return to_jsonb(n);
end $$;

create or replace function public.concierge_delete_note(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_notes where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That note isn’t in your notebook.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.concierge_feedback_add(p_item uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into concierge_feedback (owner_id, item_id, reason) values (auth.uid(), p_item, p_reason);
  delete from concierge_saved where owner_id = auth.uid() and item_id = p_item;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.concierge_save_item(p_item uuid, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_on then insert into concierge_saved (owner_id, item_id) values (auth.uid(), p_item) on conflict do nothing;
  else delete from concierge_saved where owner_id = auth.uid() and item_id = p_item; end if;
  return jsonb_build_object('saved', p_on);
end $$;

create or replace function public.concierge_save_plan(p_id uuid, p_title text, p_moment uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p concierge_plans;
begin
  if p_id is null then
    insert into concierge_plans (owner_id, title, moment_id, items) values (auth.uid(), coalesce(nullif(trim(p_title),''),'A plan'), p_moment, coalesce(p_items,'[]'::jsonb)) returning * into p;
  else
    update concierge_plans set title = coalesce(nullif(trim(p_title),''), title), moment_id = coalesce(p_moment, moment_id),
      items = coalesce(p_items, items), updated_at = now() where id = p_id and owner_id = auth.uid() returning * into p;
    if p.id is null then raise exception 'That plan isn’t yours.'; end if;
  end if;
  return to_jsonb(p);
end $$;

create or replace function public.concierge_delete_plan(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_plans where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That plan isn’t yours.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

-- After the day. What was given goes into the giver's own history, so repeats can be noticed next time.
create or replace function public.concierge_outcome(p_plan uuid, p_label text, p_landed text, p_note text, p_given jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o concierge_outcomes; g jsonb;
begin
  insert into concierge_outcomes (owner_id, plan_id, label, landed, note) values (auth.uid(), p_plan, coalesce(nullif(trim(p_label),''),'A day'), p_landed, coalesce(p_note,'')) returning * into o;
  for g in select * from jsonb_array_elements(coalesce(p_given,'[]'::jsonb)) loop
    insert into concierge_given (owner_id, category, label) values (auth.uid(), g->>'category', g->>'label');
  end loop;
  if p_plan is not null then update concierge_plans set done = true, updated_at = now() where id = p_plan and owner_id = auth.uid(); end if;
  return to_jsonb(o);
end $$;

create or replace function public.concierge_mark_given(p_category text, p_label text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into concierge_given (owner_id, category, label) values (auth.uid(), p_category, p_label);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.concierge_chat_add(p_role text, p_body text, p_ideas jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c concierge_chats;
begin
  insert into concierge_chats (owner_id, role, body, ideas) values (auth.uid(), p_role, p_body, coalesce(p_ideas,'[]'::jsonb)) returning * into c;
  return to_jsonb(c);
end $$;

create or replace function public.concierge_chat_clear() returns jsonb
language plpgsql security definer set search_path = public as $$
begin delete from concierge_chats where owner_id = auth.uid(); return jsonb_build_object('deleted', true); end $$;

-- Everything in the Concierge, for good. The catalog and other people's data are untouched.
create or replace function public.concierge_delete_all() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from concierge_profile where owner_id = me; delete from concierge_receiving where owner_id = me; delete from concierge_hard_days where owner_id = me;
  delete from concierge_moments where owner_id = me; delete from concierge_notes where owner_id = me; delete from concierge_given where owner_id = me;
  delete from concierge_plans where owner_id = me; delete from concierge_outcomes where owner_id = me; delete from concierge_chats where owner_id = me;
  delete from concierge_feedback where owner_id = me; delete from concierge_saved where owner_id = me; delete from concierge_reminded where owner_id = me;
  return jsonb_build_object('deleted', true);
end $$;

-- ═════════════════════════ the receiver ═════════════════════════
create or replace function public.concierge_save_receiving(p_answers jsonb, p_shared boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r concierge_receiving;
begin
  insert into concierge_receiving (owner_id, answers, shared) values (auth.uid(), coalesce(p_answers,'{}'::jsonb), coalesce(p_shared,false))
  on conflict (owner_id) do update set answers = coalesce(p_answers, concierge_receiving.answers), shared = coalesce(p_shared, concierge_receiving.shared), updated_at = now()
  returning * into r;
  return to_jsonb(r);
end $$;

create or replace function public.concierge_add_hard_day(p_day date, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h concierge_hard_days;
begin
  insert into concierge_hard_days (owner_id, day, note) values (auth.uid(), p_day, coalesce(p_note,'')) returning * into h;
  return to_jsonb(h);
end $$;

create or replace function public.concierge_delete_hard_day(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_hard_days where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That day isn’t in your list.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

-- What the giver may see of the partner: nothing unless the partner shares, and then hard days as month and day only, never the note.
create or replace function public.concierge_partner() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pid uuid := partner_id(); r concierge_receiving;
begin
  if pid is null then return null; end if;
  select * into r from concierge_receiving where owner_id = pid;
  if r.owner_id is null or not r.shared then return jsonb_build_object('shared', false); end if;
  return jsonb_build_object('shared', true, 'answers', r.answers,
    'hard_days', (select coalesce(jsonb_agg(to_char(day, 'MM-DD') order by day), '[]'::jsonb) from concierge_hard_days where owner_id = pid));
end $$;

create or replace function public.concierge_invite_partner() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple();
begin
  perform notify(partner_id(), 'concierge', null, name_of(auth.uid()) || ' would like to know how you like to receive',
    'Answer privately. Nothing is shared unless you turn sharing on.', '/concierge/receive');
  return jsonb_build_object('sent', true);
end $$;

-- ═════════════════════════ reminders ═════════════════════════
-- A reminder never names the person, the day or a product. Someone else may see the screen.
create or replace function public.concierge_tick() returns jsonb
language plpgsql security definer set search_path = public as $$
declare p concierge_profile; m record; n int := 0; nxt date; days int;
begin
  select * into p from concierge_profile where owner_id = auth.uid();
  if p.owner_id is null then return jsonb_build_object('sent', 0); end if;
  for m in select * from concierge_moments where owner_id = auth.uid() loop
    nxt := (m.on_date + make_interval(years => (extract(year from current_date) - extract(year from m.on_date))::int))::date;
    if nxt < current_date then nxt := (m.on_date + make_interval(years => (extract(year from current_date) - extract(year from m.on_date))::int + 1))::date; end if;
    days := nxt - current_date;
    if days <= p.remind_days and not exists (select 1 from concierge_reminded where owner_id = auth.uid() and moment_id = m.id and year = extract(year from nxt)::int) then
      insert into concierge_reminded values (auth.uid(), m.id, extract(year from nxt)::int);
      perform notify(auth.uid(), 'concierge', null, 'Something’s coming up in ' || days || case when days = 1 then ' day.' else ' days.' end, '', '/concierge');
      n := n + 1;
    end if;
  end loop;
  return jsonb_build_object('sent', n);
end $$;

-- ═════════════════════════ catalog and totals ═════════════════════════
create or replace function public.concierge_seen(p_items uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  insert into concierge_stats (item_id, month, shown)
  select i, to_char(now(), 'YYYY-MM'), 1 from unnest(coalesce(p_items,'{}')) i where exists (select 1 from concierge_items where id = i)
  on conflict (item_id, month) do update set shown = concierge_stats.shown + 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.concierge_visit(p_item uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  insert into concierge_stats (item_id, month, visits) values (p_item, to_char(now(), 'YYYY-MM'), 1)
  on conflict (item_id, month) do update set visits = concierge_stats.visits + 1;
  select url into u from concierge_items where id = p_item;
  return jsonb_build_object('url', u);
end $$;

-- ═════════════════════════ local partners ═════════════════════════
create or replace function public.concierge_apply_seller(p_name text, p_kind text, p_area text, p_url text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s concierge_sellers;
begin
  if coalesce(trim(p_name),'') = '' then raise exception 'Add your business name.'; end if;
  if exists (select 1 from concierge_seller_members where user_id = auth.uid()) then raise exception 'You already have a shop with us.'; end if;
  insert into concierge_sellers (name, kind, area, url) values (trim(p_name), coalesce(p_kind,'shop'), coalesce(p_area,''), coalesce(p_url,'')) returning * into s;
  insert into concierge_seller_members values (s.id, auth.uid());
  return to_jsonb(s);
end $$;

create or replace function public.concierge_seller_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s concierge_sellers;
begin
  select x.* into s from concierge_sellers x join concierge_seller_members m on m.seller_id = x.id where m.user_id = auth.uid() limit 1;
  if s.id is null then return null; end if;
  return jsonb_build_object('seller', to_jsonb(s),
    'items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.created_at), '[]'::jsonb) from concierge_items i where i.seller_id = s.id),
    'month', (select jsonb_build_object('shown', coalesce(sum(shown),0), 'visits', coalesce(sum(visits),0))
              from concierge_stats st join concierge_items i on i.id = st.item_id where i.seller_id = s.id and st.month = to_char(now(), 'YYYY-MM')));
end $$;

create or replace function public.concierge_seller_item(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s uuid; it concierge_items;
begin
  select seller_id into s from concierge_seller_members where user_id = auth.uid() limit 1;
  if s is null then raise exception 'Only a shop’s own people can change its listings.'; end if;
  if coalesce(trim(p->>'title'),'') = '' and p_id is null then raise exception 'Give the listing a name.'; end if;
  if p_id is null then
    insert into concierge_items (seller_id, title, blurb, price_cents, category, tags, kind, miles, url)
    values (s, trim(p->>'title'), coalesce(p->>'blurb',''), greatest(0, coalesce((p->>'price_cents')::int, 0)), coalesce(p->>'category','gift'),
            coalesce((select array_agg(x) from jsonb_array_elements_text(p->'tags') x), '{}'), coalesce(p->>'kind','product'), nullif(p->>'miles','')::numeric, coalesce(p->>'url',''))
    returning * into it;
  else
    update concierge_items set
      title = coalesce(nullif(trim(p->>'title'),''), title), blurb = coalesce(p->>'blurb', blurb),
      price_cents = coalesce((p->>'price_cents')::int, price_cents), active = coalesce((p->>'active')::boolean, active),
      sponsored = coalesce((p->>'sponsored')::boolean, sponsored), url = coalesce(p->>'url', url)
    where id = p_id and seller_id = s returning * into it;
    if it.id is null then raise exception 'That listing isn’t yours.'; end if;
  end if;
  return to_jsonb(it);
end $$;

-- ═════════════════════════ export and account deletion include the Concierge ═════════════════════════
create or replace function public.export_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'looking_for',   (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id'), '[]') from looking_for x where owner_id = auth.uid()),
    'dates',         (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from dates x where owner_id = auth.uid()),
    'journal',       (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from journal x where owner_id = auth.uid()),
    'weekly_resets', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by week_of), '[]') from weekly_resets x where owner_id = auth.uid()),
    'next_chapter',  (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id'), '[]') from next_chapter x where owner_id = auth.uid()),
    'proposal_plan', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id'), '[]') from proposal_plan x where owner_id = auth.uid()),
    'missions_done', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by week_of), '[]') from missions_done x where owner_id = auth.uid()),
    'concierge', jsonb_build_object(
      'giver_profile', (select to_jsonb(x) - 'owner_id' from concierge_profile x where owner_id = auth.uid()),
      'receiving_profile', (select to_jsonb(x) - 'owner_id' from concierge_receiving x where owner_id = auth.uid()),
      'hard_days', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by day), '[]') from concierge_hard_days x where owner_id = auth.uid()),
      'days', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by on_date), '[]') from concierge_moments x where owner_id = auth.uid()),
      'notebook', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from concierge_notes x where owner_id = auth.uid()),
      'given', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by given_on), '[]') from concierge_given x where owner_id = auth.uid()),
      'plans', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from concierge_plans x where owner_id = auth.uid()),
      'outcomes', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from concierge_outcomes x where owner_id = auth.uid()),
      'chats', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from concierge_chats x where owner_id = auth.uid()))
  )
$$;

create or replace function public.delete_my_account() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Please sign in again.'; end if;
  if exists (select 1 from couples where (a_id = me or b_id = me) and status in ('active','requested')) then
    raise exception 'Unpair first. Your shared record is half theirs, so it isn’t deleted from here.';
  end if;
  delete from couples where a_id = me and b_id is null and status = 'pending';
  delete from dates where owner_id = me; delete from journal where owner_id = me; delete from looking_for where owner_id = me;
  delete from safety_checkins where owner_id = me; delete from weekly_resets where owner_id = me; delete from next_chapter where owner_id = me;
  delete from proposal_plan where owner_id = me; delete from missions_done where owner_id = me; delete from drafts where owner_id = me;
  delete from accountant_notes where owner_id = me;
  perform concierge_delete_all();
  delete from concierge_seller_members where user_id = me;
  begin
    delete from auth.users where id = me;
  exception when foreign_key_violation then
    raise exception 'Your private notes are deleted. A record you shared with a past partner is still theirs too, so contact support to close the account.';
  end;
  return jsonb_build_object('deleted', true);
end $$;

do $$ declare f text; begin
  foreach f in array array[
    'concierge_save_intake(jsonb,jsonb,int,boolean)','concierge_retake()','concierge_consent(boolean)','concierge_add_moment(text,text,date)','concierge_delete_moment(uuid)',
    'concierge_add_note(text,text)','concierge_delete_note(uuid)','concierge_feedback_add(uuid,text)','concierge_save_item(uuid,boolean)',
    'concierge_save_plan(uuid,text,uuid,jsonb)','concierge_delete_plan(uuid)','concierge_outcome(uuid,text,text,text,jsonb)','concierge_mark_given(text,text)',
    'concierge_chat_add(text,text,jsonb)','concierge_chat_clear()','concierge_delete_all()','concierge_save_receiving(jsonb,boolean)',
    'concierge_add_hard_day(date,text)','concierge_delete_hard_day(uuid)','concierge_partner()','concierge_invite_partner()','concierge_tick()',
    'concierge_seen(uuid[])','concierge_visit(uuid)','concierge_apply_seller(text,text,text,text)','concierge_seller_dashboard()','concierge_seller_item(uuid,jsonb)',
    'export_mine()','delete_my_account()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
