-- Supabase realtime: both phones update the moment the other acts.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.deposits, public.withdrawals, public.repairs,
      public.notifications, public.couples, public.game_answers, public.pauses, public.nudges,
      public.vault_accounts, public.vault_entries, public.buddies, public.goals;
  end if;
end $$;
