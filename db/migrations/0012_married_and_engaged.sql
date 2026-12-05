-- 0012 · Married and engaged couples can say so (4 Dec 2026).
-- "Where are you right now?" had no Married or Engaged choice, and a couple could only ever
-- move to Engaged. Married couples had no way to reach the Married chapter at all.

-- 1 · Engaged and Married are choices when setting up.
alter table public.profiles drop constraint if exists profiles_start_path_check;
alter table public.profiles add constraint profiles_start_path_check
  check (start_path in ('single','dating','together','engaged','married','solo','rebuilding','again'));

-- 2 · Either chapter can be asked for; never backwards, never the one you're already in.
create or replace function public.ask_chapter(p_chapter text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple();
begin
  if p_chapter not in ('engaged','married') then raise exception 'That isn’t a chapter.'; end if;
  if c.chapter = p_chapter or c.chapter = 'married' then raise exception 'You’re already in that chapter.'; end if;
  update couples set chapter_ask = p_chapter, chapter_ask_by = auth.uid() where id = c.id;
  perform notify(partner_id(), 'chapter', c.id, name_of(auth.uid()) || ' marked a new chapter', 'Say yes in the app too, and new tools open for you both.', '/chapters/' || p_chapter);
  return get_me();
end $$;

create or replace function public.answer_chapter(p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples := require_couple();
begin
  if c.chapter_ask is null or c.chapter_ask_by = auth.uid() then raise exception 'There’s nothing to answer.'; end if;
  if p_yes then
    update couples set chapter = c.chapter_ask, chapter_at = now(), chapter_ask = null, chapter_ask_by = null where id = c.id;
    perform notify(c.chapter_ask_by, 'chapter', c.id, 'A new chapter: ' || c.chapter_ask, 'New tools are open in your Vault.', '/chapters/' || c.chapter_ask);
  else
    update couples set chapter_ask = null, chapter_ask_by = null where id = c.id;
  end if;
  return get_me();
end $$;

-- 3 · When the person who invited picked Engaged or Married, their partner is asked to say yes
--     once they're paired. A chapter still only changes when both say yes.
create or replace function public.accept_join() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c couples; sp text;
begin
  select * into c from couples where a_id = auth.uid() and status = 'requested' for update;
  if c.id is null then raise exception 'There’s no one waiting to join.'; end if;
  update couples set status = 'active', paired_at = now() where id = c.id;
  perform notify(c.b_id, 'paired', c.id, name_of(auth.uid()) || ' confirmed it’s you', 'You share one record now.', '/');
  select start_path into sp from profiles where id = c.a_id;
  if sp in ('engaged','married') then
    update couples set chapter_ask = sp, chapter_ask_by = c.a_id where id = c.id;
    perform notify(c.b_id, 'chapter', c.id, name_of(c.a_id) || ' marked a new chapter', 'Say yes in the app too, and new tools open for you both.', '/chapters/' || sp);
  end if;
  perform refresh_stage(c.id);
  return get_me();
end $$;
