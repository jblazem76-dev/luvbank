-- 0015 · Real places for Ask Wren (5 Dec 2026).
-- Wren asks once for a town or zip code, to search real places near it. It's kept only for the person
-- who typed it (concierge_profile is owner-only), never shown to their partner, and deleted with the rest
-- of their Concierge data. It's sent to Google only with a place search, never with a name or a note.
alter table public.concierge_profile add column if not exists area text not null default '' check (length(area) <= 80);

create or replace function public.concierge_set_area(p_area text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a text := left(trim(coalesce(p_area, '')), 80);
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  insert into concierge_profile (owner_id, area) values (auth.uid(), a)
  on conflict (owner_id) do update set area = excluded.area, updated_at = now();
  return jsonb_build_object('area', a);
end $$;
grant execute on function public.concierge_set_area(text) to authenticated;
revoke all on function public.concierge_set_area(text) from anon;
