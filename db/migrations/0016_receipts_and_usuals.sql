-- 0016 · Receipts and "Their usuals" (5 Dec 2026).
-- People turn receipts from meals they shared into taste notes: what their partner orders and loves.
-- Kept: dish names and who had them. Never kept: prices, totals, tips, card digits, times, the photo.
-- Venues can print a "Save to LuvBank" QR code on receipts, by hand or from their register. A venue
-- never learns who saved a receipt, only how many were saved.

-- 1 · Meals: owner-only, like every Concierge note.
create table if not exists public.concierge_meals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  place text not null default '' check (length(place) <= 80),
  items jsonb not null default '[]'::jsonb,   -- [{name, who: 'them'|'me'|'shared', loved: bool}]
  from_venue boolean not null default false,
  created_at timestamptz not null default now());
alter table public.concierge_meals enable row level security;
drop policy if exists meals_own on public.concierge_meals;
create policy meals_own on public.concierge_meals for select to authenticated using (owner_id = auth.uid());
grant select on public.concierge_meals to authenticated;

-- Clean the item list: names only, short, at most 40 items. Anything that looks like money is stripped.
create or replace function public.clean_meal_items(p jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'name', left(trim(regexp_replace(i->>'name', '[$£€]?\s*\d+[.,]\d{2}\y', '', 'g')), 80),
      'who', case when i->>'who' in ('them','me','shared') then i->>'who' else 'shared' end,
      'loved', coalesce((i->>'loved')::boolean, false))), '[]'::jsonb)
  from (select i from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) i
        where length(trim(coalesce(i->>'name', ''))) between 2 and 80 limit 40) x
$$;

-- 2 · Venue receipts: what a QR code on a receipt points to. Dish names only. Expire after 30 days.
create table if not exists public.concierge_receipts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.concierge_sellers(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,   -- [{name}]
  claimed_by uuid references public.profiles(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days');
alter table public.concierge_receipts enable row level security;   -- no direct reads; only through the functions below

create or replace function public.concierge_meal_save(p_place text, p_items jsonb, p_receipt uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb := clean_meal_items(p_items); r concierge_receipts; m uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  if jsonb_array_length(it) = 0 then raise exception 'Add at least one dish.'; end if;
  if p_receipt is not null then
    select * into r from concierge_receipts where id = p_receipt for update;
    if r.id is null or r.expires_at < now() then raise exception 'That receipt code has expired.'; end if;
    if r.claimed_by is not null and r.claimed_by <> auth.uid() then raise exception 'That receipt was already saved by someone else.'; end if;
    update concierge_receipts set claimed_by = auth.uid(), claimed_at = coalesce(claimed_at, now()) where id = r.id;
  end if;
  insert into concierge_meals (owner_id, place, items, from_venue) values (auth.uid(), left(trim(coalesce(p_place, '')), 80), it, p_receipt is not null)
  returning id into m;
  return jsonb_build_object('id', m, 'items', it);
end $$;

create or replace function public.concierge_meal_delete(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_meals where id = p_id and owner_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;


-- A venue (or its register, through the pos-receipt server function) makes a receipt code.
create or replace function public.concierge_receipt_create(p_seller uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; rid uuid;
begin
  if not is_seller_member(p_seller) then raise exception 'Only someone at this business can make receipt codes.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', x->>'name')), '[]'::jsonb) into it from jsonb_array_elements(clean_meal_items(p_items)) x;
  if jsonb_array_length(it) = 0 then raise exception 'Add at least one dish.'; end if;
  insert into concierge_receipts (seller_id, items) values (p_seller, it) returning id into rid;
  return jsonb_build_object('id', rid);
end $$;

-- Opening a receipt link: shows the venue name and dishes, nothing else. Once someone saves it, only they can open it.
create or replace function public.concierge_receipt_open(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r concierge_receipts; s concierge_sellers;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  select * into r from concierge_receipts where id = p_id;
  if r.id is null or r.expires_at < now() then raise exception 'That receipt code has expired or isn’t a LuvBank code.'; end if;
  if r.claimed_by is not null and r.claimed_by <> auth.uid() then raise exception 'That receipt was already saved by someone else.'; end if;
  select * into s from concierge_sellers where id = r.seller_id;
  return jsonb_build_object('id', r.id, 'place', coalesce(s.name, ''), 'items', r.items, 'saved', r.claimed_by is not null);
end $$;

-- What a venue sees: counts only.
create or replace function public.concierge_receipt_counts(p_seller uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_seller_member(p_seller) then raise exception 'Only someone at this business can see this.'; end if;
  return (select jsonb_build_object('made', count(*), 'saved', count(claimed_by))
          from concierge_receipts where seller_id = p_seller and created_at > now() - interval '30 days');
end $$;

-- 3 · Register key: lets a venue's point-of-sale system make receipt codes through the pos-receipt function.
-- Only a hash is stored; the key is shown once, when it's made.
alter table public.concierge_sellers add column if not exists pos_key_hash text;
create or replace function public.concierge_pos_key_new(p_seller uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text := 'lbpos_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if not is_seller_member(p_seller) then raise exception 'Only someone at this business can do this.'; end if;
  update concierge_sellers set pos_key_hash = encode(sha256(convert_to(k, 'UTF8')), 'hex') where id = p_seller;
  return jsonb_build_object('key', k);
end $$;

-- Called only by the pos-receipt server function (service role), never by the app.
create or replace function public.concierge_receipt_from_pos(p_key text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s concierge_sellers; it jsonb; rid uuid;
begin
  select * into s from concierge_sellers where pos_key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') and status <> 'paused';
  if s.id is null then raise exception 'That register key isn’t valid.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', x->>'name')), '[]'::jsonb) into it from jsonb_array_elements(clean_meal_items(p_items)) x;
  if jsonb_array_length(it) = 0 then raise exception 'No dishes on that receipt.'; end if;
  insert into concierge_receipts (seller_id, items) values (s.id, it) returning id into rid;
  return jsonb_build_object('id', rid, 'place', s.name);
end $$;

revoke all on function public.concierge_receipt_from_pos(text, jsonb) from public, anon, authenticated;
grant execute on function public.concierge_receipt_from_pos(text, jsonb) to service_role;
grant execute on function public.concierge_meal_save(text, jsonb, uuid), public.concierge_meal_delete(uuid),
  public.concierge_receipt_create(uuid, jsonb), public.concierge_receipt_open(uuid), public.concierge_receipt_counts(uuid),
  public.concierge_pos_key_new(uuid) to authenticated;

-- 4 · Deleting your Concierge data deletes your meals too.
create or replace function public.concierge_delete_all() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from concierge_profile where owner_id = me; delete from concierge_receiving where owner_id = me; delete from concierge_hard_days where owner_id = me;
  delete from concierge_moments where owner_id = me; delete from concierge_notes where owner_id = me; delete from concierge_given where owner_id = me;
  delete from concierge_plans where owner_id = me; delete from concierge_outcomes where owner_id = me; delete from concierge_chats where owner_id = me;
  delete from concierge_feedback where owner_id = me; delete from concierge_saved where owner_id = me; delete from concierge_reminded where owner_id = me;
  delete from concierge_count_log where owner_id = me; delete from concierge_meals where owner_id = me;
  update concierge_receipts set claimed_by = null where claimed_by = me;
  return jsonb_build_object('deleted', true);
end $$;
