-- 0010 · Concierge fixes from synthetic test round 12.
-- Rosa: links weren't checked (plain text or a script link could be saved), she could only see totals for the whole shop,
-- and there was no upper limit on price.

-- 1 · Links must be web addresses. Anything else is refused, for listings and for the shop's own site.
create or replace function public.concierge_clean_url(u text) returns text
language plpgsql immutable as $$
begin
  u := trim(coalesce(u, ''));
  if u = '' then return ''; end if;
  if u !~* '^https?://[^\s/$.?#][^\s]*$' then raise exception 'Use a full web address that starts with https://'; end if;
  return u;
end $$;

create or replace function public.concierge_apply_seller(p_name text, p_kind text, p_area text, p_url text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s concierge_sellers;
begin
  if coalesce(trim(p_name),'') = '' then raise exception 'Add your business name.'; end if;
  if exists (select 1 from concierge_seller_members where user_id = auth.uid()) then raise exception 'You already have a shop with us.'; end if;
  insert into concierge_sellers (name, kind, area, url) values (trim(p_name), coalesce(p_kind,'shop'), coalesce(p_area,''), concierge_clean_url(p_url)) returning * into s;
  insert into concierge_seller_members values (s.id, auth.uid());
  return to_jsonb(s);
end $$;

create or replace function public.concierge_seller_item(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s uuid; it concierge_items; cents int;
begin
  select seller_id into s from concierge_seller_members where user_id = auth.uid() limit 1;
  if s is null then raise exception 'Only a shop’s own people can change its listings.'; end if;
  cents := nullif(p->>'price_cents','')::int;
  if cents is not null and (cents <= 0 or cents > 10000000) then raise exception 'Add a price in dollars, like 45.'; end if;
  if p_id is null then
    if coalesce(trim(p->>'title'),'') = '' then raise exception 'Give the listing a name.'; end if;
    if cents is null then raise exception 'Add a price in dollars, like 45.'; end if;
    insert into concierge_items (seller_id, title, blurb, price_cents, category, tags, kind, miles, url)
    values (s, trim(p->>'title'), coalesce(p->>'blurb',''), cents, coalesce(nullif(p->>'category',''),'gift'),
            coalesce((select array_agg(lower(trim(x))) from jsonb_array_elements_text(p->'tags') x where trim(x) <> ''), '{}'),
            coalesce(nullif(p->>'kind',''),'product'), nullif(p->>'miles','')::numeric, concierge_clean_url(p->>'url'))
    returning * into it;
  else
    update concierge_items set
      title = coalesce(nullif(trim(p->>'title'),''), title), blurb = coalesce(p->>'blurb', blurb),
      price_cents = coalesce(cents, price_cents), active = coalesce((p->>'active')::boolean, active),
      sponsored = coalesce((p->>'sponsored')::boolean, sponsored),
      url = case when p ? 'url' then concierge_clean_url(p->>'url') else url end,
      category = coalesce(nullif(p->>'category',''), category), kind = coalesce(nullif(p->>'kind',''), kind),
      tags = case when p ? 'tags' then coalesce((select array_agg(lower(trim(x))) from jsonb_array_elements_text(p->'tags') x where trim(x) <> ''), '{}') else tags end
    where id = p_id and seller_id = s returning * into it;
    if it.id is null then raise exception 'That listing isn’t yours.'; end if;
  end if;
  return to_jsonb(it);
end $$;

-- 2 · Numbers for each listing this month, as well as the shop's totals. Still counts only, never who or why.
create or replace function public.concierge_seller_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s concierge_sellers; m text := to_char(now(), 'YYYY-MM');
begin
  select x.* into s from concierge_sellers x join concierge_seller_members mm on mm.seller_id = x.id where mm.user_id = auth.uid() limit 1;
  if s.id is null then return null; end if;
  return jsonb_build_object('seller', to_jsonb(s),
    'items', (select coalesce(jsonb_agg(to_jsonb(i) || jsonb_build_object('shown', coalesce(st.shown,0), 'visits', coalesce(st.visits,0)) order by i.created_at), '[]'::jsonb)
              from concierge_items i left join concierge_stats st on st.item_id = i.id and st.month = m where i.seller_id = s.id),
    'month', (select jsonb_build_object('shown', coalesce(sum(shown),0), 'visits', coalesce(sum(visits),0))
              from concierge_stats st join concierge_items i on i.id = st.item_id where i.seller_id = s.id and st.month = m));
end $$;

-- 3 · A visit only ever hands back a web address.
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
  return jsonb_build_object('url', case when u ~* '^https?://' then u else null end);
end $$;
