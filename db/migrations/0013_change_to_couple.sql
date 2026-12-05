-- 0013 · "Change where you are" can move someone not yet paired to a couple chapter (4 Dec 2026).
-- Before this, Settings only offered Single, Dating, Starting again and On my own,
-- so someone who started single had no way to say they're now together, engaged or married.
create or replace function public.set_path(p_path text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_path not in ('single','dating','again','solo','together','engaged','married','rebuilding') then
    raise exception 'That isn’t a path you can switch to here.';
  end if;
  if exists (select 1 from couples where (a_id = auth.uid() or b_id = auth.uid()) and status = 'active') then
    raise exception 'You’re paired, so your chapter is something you change together.';
  end if;
  update profiles set start_path = p_path where id = auth.uid();
  return jsonb_build_object('start_path', p_path);
end $$;
