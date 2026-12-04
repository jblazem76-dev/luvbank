-- 0011 · Hard days can be shared on their own.
-- Joey, from round 13 (Simone): someone grieving may want their partner to know "today is a hard day"
-- without sharing anything about how they like to receive. Two switches now, both off by default.

alter table public.concierge_receiving add column if not exists share_hard_days boolean not null default false;
-- Anyone already sharing kept hard days on with it, so they keep that.
update public.concierge_receiving set share_hard_days = true where shared and not share_hard_days;

create or replace function public.concierge_share_hard_days(p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r concierge_receiving;
begin
  insert into concierge_receiving (owner_id, share_hard_days) values (auth.uid(), coalesce(p_on, false))
  on conflict (owner_id) do update set share_hard_days = coalesce(p_on, false), updated_at = now()
  returning * into r;
  return to_jsonb(r);
end $$;
grant execute on function public.concierge_share_hard_days(boolean) to authenticated;

-- The giver learns answers only if they are shared, and "today is a hard day" only if that is shared. Never dates or notes.
create or replace function public.concierge_partner() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pid uuid := partner_id(); r concierge_receiving; today boolean;
begin
  if pid is null then return null; end if;
  select * into r from concierge_receiving where owner_id = pid;
  if r.owner_id is null then return jsonb_build_object('shared', false); end if;
  today := r.share_hard_days and exists (select 1 from concierge_hard_days where owner_id = pid and to_char(day, 'MM-DD') = to_char(current_date, 'MM-DD'));
  if not r.shared then return jsonb_build_object('shared', false, 'hard_today', today); end if;
  return jsonb_build_object('shared', true, 'answers', r.answers, 'hard_today', today);
end $$;
