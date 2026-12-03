-- LuvBank schema. Supabase-compatible. Tables only; logic lives in 0002.
-- Clients never write tables directly: every write goes through a function in 0002.

-- ───────────────────────── people & pairing ─────────────────────────
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  name           text not null default '',
  start_path     text check (start_path in ('together','solo','rebuilding')),
  receive_order  text[] not null default '{}',   -- love languages, most important first
  give_order     text[] not null default '{}',
  accountant     text not null default 'owl',
  working_on     text not null default '',
  read_status    boolean not null default true,  -- partner sees "read" (on by default)
  score_display  text not null default 'tap' check (score_display in ('tap','always','stage')),
  notif_preview  text not null default 'names' check (notif_preview in ('names','discreet','full')),
  theme          text not null default 'system' check (theme in ('system','light','dark')),
  onboarded      boolean not null default false,
  created_at     timestamptz not null default now()
);

-- Owner-only details (Rule 4). The partner can never read this table.
create table public.profile_private (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  hopes          text[] not null default '{}',
  partner_name   text not null default '',      -- what they called their partner before pairing
  help_improve   boolean not null default false,
  research       boolean not null default false,
  push_enabled   boolean not null default false,
  notif_prefs    jsonb not null default '{}'::jsonb
);

create table public.couples (
  id           uuid primary key default gen_random_uuid(),
  a_id         uuid not null references public.profiles(id) on delete cascade,
  b_id         uuid references public.profiles(id) on delete set null,
  status       text not null default 'pending' check (status in ('pending','active','unpaired')),
  code         text not null unique,
  created_at   timestamptz not null default now(),
  paired_at    timestamptz,
  unpaired_at  timestamptz,
  pace         jsonb not null default '{}'::jsonb   -- "Going slower" settings, shared by both
);
create index on public.couples (a_id);
create index on public.couples (b_id);

-- ───────────────────────── the core loop ─────────────────────────
create table public.deposits (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples(id) on delete cascade,
  logger_id     uuid not null references public.profiles(id),
  receiver_id   uuid not null references public.profiles(id),
  act           text not null check (act in ('time','words','acts','touch','gifts')),
  effort        text not null check (effort in ('small','planned','big','milestone')),
  words         text not null default '',
  value         integer not null,
  status        text not null default 'pending' check (status in ('pending','confirmed','didnt_land','closed')),
  dl_reason     text check (dl_reason in ('not_care','remember_differently','something_else','in_person')),
  dl_words      text,
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  closed_at     timestamptz
);
create index on public.deposits (couple_id, created_at desc);

create table public.withdrawals (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples(id) on delete cascade,
  logger_id     uuid not null references public.profiles(id),
  subject_id    uuid not null references public.profiles(id),
  kind          text not null check (kind in ('missed_promise','how_said','left_out','other')),
  words         text not null,
  reply_kind    text check (reply_kind in ('fair','more','not_how')),
  reply_words   text,
  replied_at    timestamptz,
  later_at      timestamptz,             -- "I need a little time"
  read_at       timestamptz,
  closed_at     timestamptz,             -- closed by "Thank you" on a repair, or by both
  created_at    timestamptz not null default now()
);
create index on public.withdrawals (couple_id, created_at desc);

create table public.repairs (
  id             uuid primary key default gen_random_uuid(),
  withdrawal_id  uuid not null references public.withdrawals(id),
  couple_id      uuid not null references public.couples(id) on delete cascade,
  logger_id      uuid not null references public.profiles(id),
  own_part       text not null,
  differently    text not null,
  response       text check (response in ('thanks','more_time','talk')),
  responded_at   timestamptz,
  created_at     timestamptz not null default now()
);

-- Private drafts (Rule 4): a failed send never loses words, and nobody else can read them.
create table public.drafts (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  kind        text not null,
  payload     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  unique (owner_id, kind)
);

-- The accountant speaks only to its owner (Rule 4).
create table public.accountant_notes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  topic       text not null,
  body        text not null,
  created_at  timestamptz not null default now()
);

create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  recipient_id  uuid not null references public.profiles(id) on delete cascade,
  kind          text not null,
  ref_id        uuid,
  title         text not null,
  body          text not null default '',
  link          text not null default '/',
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);
create index on public.notifications (recipient_id, created_at desc);

create table public.stage_changes (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  from_stage  text,
  to_stage    text not null,
  behaviour   text not null,
  created_at  timestamptz not null default now()
);

-- ───────────────────────── progress & support ─────────────────────────
create table public.goals (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  created_by  uuid not null references public.profiles(id),
  title       text not null,
  why         text not null default '',
  agreed_by   uuid[] not null default '{}',
  status      text not null default 'proposed' check (status in ('proposed','active','done','dropped')),
  progress    integer not null default 0,
  created_at  timestamptz not null default now()
);

create table public.buddies (
  couple_id     uuid primary key references public.couples(id) on delete cascade,
  name          text not null,
  requested_by  uuid not null references public.profiles(id),
  consented     uuid[] not null default '{}',
  status        text not null default 'asked' check (status in ('asked','active','declined','cancelled')),
  created_at    timestamptz not null default now()
);
create table public.buddy_notes (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  body        text not null,
  created_at  timestamptz not null default now()
);

-- ───────────────────────── solo ─────────────────────────
create table public.solo_intentions (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  week_of     date not null,
  intention   text not null,
  times_done  integer not null default 0,
  target      integer not null default 3,
  unique (owner_id, week_of)
);
create table public.solo_logs (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  kind        text not null,
  words       text not null default '',
  created_at  timestamptz not null default now()
);

-- ───────────────────────── games & rituals ─────────────────────────
create table public.game_sessions (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  game        text not null,
  period      text not null default '',     -- e.g. '2026-12' for State of Us
  started_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now(),
  unique (couple_id, game, period)
);
-- Private answers (Rule 4): readable by the partner only after both have finished.
create table public.game_answers (
  session_id  uuid not null references public.game_sessions(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  answers     jsonb not null default '{}'::jsonb,
  finished    boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (session_id, user_id)
);

-- ───────────────────────── care ─────────────────────────
create table public.pauses (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples(id) on delete cascade,
  from_id      uuid not null references public.profiles(id),
  kind         text not null default 'timeout' check (kind in ('timeout','space')),
  minutes      integer not null default 20,
  note         text not null default '',
  status       text not null default 'asked' check (status in ('asked','active','ended','lapsed')),
  accepted_at  timestamptz,
  resume_at    timestamptz,
  created_at   timestamptz not null default now()
);
create table public.life_events (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  author_id   uuid not null references public.profiles(id),
  kind        text not null check (kind in ('celebrate','loss','change')),
  title       text not null,
  body        text not null default '',
  going_slower boolean not null default false,
  created_at  timestamptz not null default now()
);
create table public.nudges (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  from_id     uuid not null references public.profiles(id),
  card        text not null,
  words       text not null default '',
  seen_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- ───────────────────────── LuvVault ─────────────────────────
create table public.vault_accounts (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid references public.couples(id) on delete cascade,
  owner_id    uuid references public.profiles(id) on delete cascade,  -- personal accounts
  addon       text not null,
  scope       text not null check (scope in ('personal','joint')),
  status      text not null default 'active' check (status in ('active','asked','closed')),
  consented   uuid[] not null default '{}',
  settings    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create table public.vault_entries (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.vault_accounts(id) on delete cascade,
  author_id   uuid not null references public.profiles(id),
  kind        text not null,
  body        jsonb not null default '{}'::jsonb,
  shared      boolean not null default false,  -- in a joint account, false means a private draft
  created_at  timestamptz not null default now()
);

-- ───────────────────────── gifts ─────────────────────────
create table public.gift_commitments (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  idea        text not null,
  created_at  timestamptz not null default now()
);
