# LUVBANK

A couples app where nothing counts until the other person confirms it. Installable web app (PWA): React, TypeScript, Vite, Supabase.

## Run it

```bash
npm install
npm run dev          # preview mode: sample couple Alex and Sam, password "together"
npx vitest run       # tests for the four rules, against the real migrations
npm run build
```

To use the live database, copy `.env.example` to `.env.local` and fill in the publishable key.

## Where things are

- `db/migrations/`: the whole backend. Tables, privacy policies, scoring and every write as a database function. Apply 0001, 0002, 0003 in order on a fresh Supabase project.
- `db/local/shim.sql`: stand-ins for Supabase's auth schema, used only by preview mode and tests.
- `src/features/`: screens, one file per area (loop, home, record, games, vault, care, profile, solo, gifts).
- `src/content/`: all product copy.
- `src/ui/`: tokens (`theme.css`) and shared components (`kit.tsx`).
- `decisions.md`: stack choice, placeholder numbers, open items and calls made while building.

## The four rules (tested in `tests/rules.test.ts`)

1. Nothing counts until the other person confirms it.
2. The subject of a withdrawal always gets a reply path.
3. A repair does not erase a withdrawal.
4. Private stays private, enforced in the database, not the UI.
