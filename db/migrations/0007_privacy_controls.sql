-- 0007 · Privacy controls from synthetic test round 4.
-- Jordan: opening the invite screen made the app treat a single person as paired.
-- Marcus and Simone: no way to delete a date, a journal entry or the account, and the export missed private notes.

-- 1 · A pending invite is not a couple. Only an active couple blocks changing your path.
create or replace function public.set_path(p_path text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_path not in ('single','dating','again','solo') then raise exception 'That isn’t a path you can switch to here.'; end if;
  if exists (select 1 from couples where (a_id = auth.uid() or b_id = auth.uid()) and status = 'active') then
    raise exception 'You’re paired, so your chapter is something you change together.';
  end if;
  update profiles set start_path = p_path where id = auth.uid();
  return jsonb_build_object('start_path', p_path);
end $$;

-- 2 · Take back an invite nobody has used yet.
create or replace function public.cancel_invite() returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from couples where a_id = auth.uid() and b_id is null and status = 'pending';
  get diagnostics n = row_count;
  return jsonb_build_object('cancelled', n > 0);
end $$;

-- 3 · Delete one date or one journal entry. Gone for good.
create or replace function public.delete_date(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from dates where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That date isn’t in your notes.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.delete_journal(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from journal where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That entry isn’t in your journal.'; end if;
  return jsonb_build_object('deleted', true);
end $$;

-- 4 · Everything that is only yours, for Export. Shared entries come from get_record, and only while paired.
create or replace function public.export_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'looking_for',   (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id'), '[]') from looking_for x where owner_id = auth.uid()),
    'dates',         (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from dates x where owner_id = auth.uid()),
    'journal',       (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by created_at), '[]') from journal x where owner_id = auth.uid()),
    'weekly_resets', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by week_of), '[]') from weekly_resets x where owner_id = auth.uid()),
    'next_chapter',  (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id'), '[]') from next_chapter x where owner_id = auth.uid()),
    'proposal_plan', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id'), '[]') from proposal_plan x where owner_id = auth.uid()),
    'missions_done', (select coalesce(jsonb_agg(to_jsonb(x) - 'owner_id' order by week_of), '[]') from missions_done x where owner_id = auth.uid())
  )
$$;

-- 5 · Delete my account. Private notes always go. A shared record with a partner (now or before)
-- is half theirs, so an account with one is closed by unpairing first, then by writing to us.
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
  begin
    delete from auth.users where id = me;   -- cascades to the profile and everything owned by it
  exception when foreign_key_violation then
    raise exception 'Your private notes are deleted. A record you shared with a past partner is still theirs too, so contact support to close the account.';
  end;
  return jsonb_build_object('deleted', true);
end $$;

grant execute on function public.set_path(text), public.cancel_invite(), public.delete_date(uuid), public.delete_journal(uuid), public.export_mine(), public.delete_my_account() to authenticated;
revoke all on function public.set_path(text), public.cancel_invite(), public.delete_date(uuid), public.delete_journal(uuid), public.export_mine(), public.delete_my_account() from anon;
