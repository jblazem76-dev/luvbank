-- 0009 · Concierge fixes from synthetic test round 11.
-- Tasha: the giver's phone was sent every hard-day date in advance. Now it learns only whether today is one.
-- Rosa: counts could be inflated by repeat calls, listings couldn't be edited or deleted, and had no link.

-- 1 · Today only. The partner's phone never holds the list of hard days.
create or replace function public.concierge_partner() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pid uuid := partner_id(); r concierge_receiving;
begin
  if pid is null then return null; end if;
  select * into r from concierge_receiving where owner_id = pid;
  if r.owner_id is null or not r.shared then return jsonb_build_object('shared', false); end if;
  return jsonb_build_object('shared', true, 'answers', r.answers,
    'hard_today', exists (select 1 from concierge_hard_days where owner_id = pid and to_char(day, 'MM-DD') = to_char(current_date, 'MM-DD')));
end $$;

-- 2 · Counts: once per person, per item, per month. The log is private (no policy lets anyone read it),
-- so a seller still sees only totals.
create table if not exists public.concierge_count_log (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.concierge_items(id) on delete cascade,
  month text not null, kind text not null check (kind in ('shown','visit')),
  primary key (owner_id, item_id, month, kind));
alter table public.concierge_count_log enable row level security;
revoke all on public.concierge_count_log from anon, authenticated;

create or replace function public.concierge_seen(p_items uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i uuid; m text := to_char(now(), 'YYYY-MM');
begin
  if auth.uid() is null then return jsonb_build_object('ok', false); end if;
  foreach i in array coalesce(p_items, '{}') loop
    if exists (select 1 from concierge_items where id = i) then
      insert into concierge_count_log values (auth.uid(), i, m, 'shown') on conflict do nothing;
      if found then
        insert into concierge_stats (item_id, month, shown) values (i, m, 1)
        on conflict (item_id, month) do update set shown = concierge_stats.shown + 1;
      end if;
    end if;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

-- A visit with no listing link falls back to the shop's own website.
create or replace function public.concierge_visit(p_item uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u text; m text := to_char(now(), 'YYYY-MM');
begin
  if auth.uid() is not null and exists (select 1 from concierge_items where id = p_item) then
    insert into concierge_count_log values (auth.uid(), p_item, m, 'visit') on conflict do nothing;
    if found then
      insert into concierge_stats (item_id, month, visits) values (p_item, m, 1)
      on conflict (item_id, month) do update set visits = concierge_stats.visits + 1;
    end if;
  end if;
  select coalesce(nullif(i.url,''), s.url) into u from concierge_items i join concierge_sellers s on s.id = i.seller_id where i.id = p_item;
  return jsonb_build_object('url', u);
end $$;

-- 3 · Listings: everything editable by the shop's own people, and deletable. Price must be a real amount.
create or replace function public.concierge_seller_item(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s uuid; it concierge_items; cents int;
begin
  select seller_id into s from concierge_seller_members where user_id = auth.uid() limit 1;
  if s is null then raise exception 'Only a shop’s own people can change its listings.'; end if;
  cents := nullif(p->>'price_cents','')::int;
  if cents is not null and cents <= 0 then raise exception 'Add a price in dollars, like 45.'; end if;
  if p_id is null then
    if coalesce(trim(p->>'title'),'') = '' then raise exception 'Give the listing a name.'; end if;
    if cents is null then raise exception 'Add a price in dollars, like 45.'; end if;
    insert into concierge_items (seller_id, title, blurb, price_cents, category, tags, kind, miles, url)
    values (s, trim(p->>'title'), coalesce(p->>'blurb',''), cents, coalesce(nullif(p->>'category',''),'gift'),
            coalesce((select array_agg(lower(trim(x))) from jsonb_array_elements_text(p->'tags') x where trim(x) <> ''), '{}'),
            coalesce(nullif(p->>'kind',''),'product'), nullif(p->>'miles','')::numeric, coalesce(p->>'url',''))
    returning * into it;
  else
    update concierge_items set
      title = coalesce(nullif(trim(p->>'title'),''), title), blurb = coalesce(p->>'blurb', blurb),
      price_cents = coalesce(cents, price_cents), active = coalesce((p->>'active')::boolean, active),
      sponsored = coalesce((p->>'sponsored')::boolean, sponsored), url = coalesce(p->>'url', url),
      category = coalesce(nullif(p->>'category',''), category), kind = coalesce(nullif(p->>'kind',''), kind),
      tags = case when p ? 'tags' then coalesce((select array_agg(lower(trim(x))) from jsonb_array_elements_text(p->'tags') x where trim(x) <> ''), '{}') else tags end
    where id = p_id and seller_id = s returning * into it;
    if it.id is null then raise exception 'That listing isn’t yours.'; end if;
  end if;
  return to_jsonb(it);
end $$;

create or replace function public.concierge_seller_delete_item(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_items i using concierge_seller_members m where i.id = p_id and m.seller_id = i.seller_id and m.user_id = auth.uid();
  if not found then raise exception 'That listing isn’t yours.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

grant execute on function public.concierge_seller_delete_item(uuid) to authenticated;
revoke all on function public.concierge_seller_delete_item(uuid) from anon;

-- 4 · Concierge deletion also clears the count log for this person.
create or replace function public.concierge_delete_all() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from concierge_profile where owner_id = me; delete from concierge_receiving where owner_id = me; delete from concierge_hard_days where owner_id = me;
  delete from concierge_moments where owner_id = me; delete from concierge_notes where owner_id = me; delete from concierge_given where owner_id = me;
  delete from concierge_plans where owner_id = me; delete from concierge_outcomes where owner_id = me; delete from concierge_chats where owner_id = me;
  delete from concierge_feedback where owner_id = me; delete from concierge_saved where owner_id = me; delete from concierge_reminded where owner_id = me;
  delete from concierge_count_log where owner_id = me;
  return jsonb_build_object('deleted', true);
end $$;

-- 5 · Forget one remembered gift.
create or replace function public.concierge_forget_given(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from concierge_given where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That isn’t in your history.'; end if;
  return jsonb_build_object('deleted', true);
end $$;
grant execute on function public.concierge_forget_given(uuid) to authenticated;
revoke all on function public.concierge_forget_given(uuid) from anon;
