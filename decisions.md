# LuvBank — build decisions

Recorded before code, as `instructions.md` asks. Newest decisions at the bottom of each section.

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | React 19 + TypeScript + Vite, installable PWA | Fastest path to something both partners can use on their phones; matches the earlier build. A React Native shell can wrap the same logic later. |
| Data | Postgres via Supabase (auth, row-level security, realtime) | Two-person real-time state, server-enforced privacy, push via edge functions. |
| Privacy | Row-level security on every table + `security definer` functions for every write | Rule 4 is enforced at the query layer. The client never writes tables directly. |
| Demo / tests | PGlite (Postgres compiled to WebAssembly) running the **same** migrations | The app runs fully in the browser before the Supabase project exists, and the four-rule tests run on real Postgres. One schema, one set of rules. |
| Hosting | Vercel (static PWA) | Already used for the earlier build. |

## The old repo (`westinmediagroup-rgb/lovebank`)

Read, not reused wholesale. It contradicts the spec in ways that can't be patched:

- `functions/auto-confirm-deposits` confirms deposits after 24h. **Breaks Rule 1.** Not carried over.
- `deposit_streak` and streak bonuses. Spec forbids streak language. Not carried over.
- Nibble "drains" tokens. Spec makes Nibble a dismissible idle strip. Not carried over.
- Kept as reference: push subscription approach (`sw.js`, `push.js`), the base-value idea for scoring.

## Visual system

`spec.md §2` names Cormorant Garamond / Jost / DM Mono. The approved brand brief and the Claude Design canvas (Dec 2026) moved to **Bricolage Grotesque**, deep dusk violet, lavender, cream, clay. The canvas is newer and approved, so tokens come from the canvas. Rules kept from the spec: clay `#B85C38`-family for accountability, red only for system failure, no emoji, 44px tap targets, 13px minimum text.

## Rules as code

| Rule | Where it lives | Test |
|---|---|---|
| 1. Nothing counts until the other confirms | `couple_score()` reads only `status='confirmed'` deposits and replied withdrawals; only the receiver can call `confirm_deposit`; no timers anywhere | `tests/rules.test.ts` |
| 2. Subject of a withdrawal always gets a reply path | `reply_withdrawal` accepts `fair` / `more` / `not_how` from the subject, at any time, with equal weight | same |
| 3. A repair does not erase a withdrawal | No delete grants; triggers block deletes and edits to named words; repairs reference, never replace | same |
| 4. Private stays private | RLS: drafts, accountant notes, hopes, unfinished game answers readable only by their owner | same |

## Numbers that needed setting (flagged, not final)

`spec.md §4` gives the shape, not coefficients. Placeholders, in one place (`db/migrations/0002_logic.sql`, `score_config`):

- Opening balance 500. Deposit base 12, effort ×1.0 / 1.33 / 1.67 / 2.5, love-language match ×1.5 (quality time, planned, match = +24, as on the canvas).
- Withdrawal weight: missed promise 20, how it was said 18, left out 16, something else 14. Counted only after the subject replies "That's fair" or "There's more to it".
- Repair recovers 80% the same day, 50% after. Counted unresolved items older than 14 days weigh 25% more.
- Stages from the last 28 days: Recovering / Growing / Steady / Thriving.

## Still open (flagged per instructions.md)

1. Nibble animation states and notification voice
2. Accountant message library: a starter set ships (`src/content/accountants.ts`); the full ~40 × 8 needs writing
3. Hardware permission and GDPR consent screens
4. Admin and moderation tooling
5. Exact scoring coefficients (above)
6. Icon set: line icons drawn inline for now
7. Supabase project not yet created (cost confirmation declined on 3 Dec 2026). App runs in demo mode until it is.
8. New GitHub repo: this session can't create one; code is ready to push.
