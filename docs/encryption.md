# Encryption plan: two layers

Approved 5 Dec 2026. The promise to churches and members: **LuvBank staff can't read members' entries.** This plan makes that literally true, with two layers that stack.

## What each layer stops

| Threat | Layer 1: key outside the database | Layer 2: sealed on the phone |
|---|---|---|
| A database dump, a stolen backup, an export left in a bucket | Stopped | Stopped |
| Someone browsing tables in the Supabase dashboard | Stopped | Stopped |
| A mistake in a row-level security rule | Stopped | Stopped |
| Someone with full SQL or server access | Not stopped | Stopped |
| A legal demand for content | We can be made to decrypt | We can't. We don't hold the key |

Layer 1 is quick and protects everything. Layer 2 is what makes the staff promise true, so it covers everything private.

## Layer 1: every text column, encrypted with a key outside the database

- Text columns (entry words, replies, repairs, notes, journal, concierge notes) are stored encrypted with AES-GCM. The key lives in Supabase Vault for the first version, then moves to Azure Key Vault behind an edge function, so the database never holds it.
- Security-definer RPCs encrypt on write. The app reads several tables directly today (`be.table(...)`), so each encrypted table also needs a read function that decrypts only for the person allowed to see the row. Tables are moved over one at a time, alongside the matching Layer 2 stage, so no table is worked on twice.
- Who can use the SQL editor or the service key: Joey, plus one named engineer. Every use is logged. This is the honest limit of Layer 1, and it's why Layer 2 exists.
- Migration: new columns hold the encrypted text, a backfill fills them, then the plain columns are dropped. Joey runs it.

## Layer 2: sealed on the phone

Keys never leave a device in readable form. WebCrypto keys are created as non-extractable and kept in IndexedDB.

**Stage 1 (built):** unsent drafts and journal drafts on the phone are sealed with this phone's key, and the key is forgotten on log out. Before this, drafts sat in browser storage as plain text. Code: `src/lib/seal.ts`, `src/lib/drafts.ts`, tests in `tests/seal.test.ts`.

**Stage 2 (journal and notebook built, migration 0017):** a personal key is made on the phone and a copy is stored locked with a 12-word recovery code (PBKDF2-SHA256, 600,000 rounds, then AES-GCM). The first time someone opens the journal or notebook, they lock their pages and check two of the words. On a new phone, they type the 12 words. If they've lost them, they can start fresh, and older pages stay locked and show as locked. The export opens sealed text on the phone. Still to move over: accountant messages, game answers, and teen reflections once that track is built. Code: `src/lib/personal.ts`, `src/features/privatekey.tsx`, tests in `tests/personal.test.ts`.

**Stage 2, the full scope: things only one person ever reads.** These are the rule 4 items:

- the journal
- the notebook (concierge notes)
- accountant messages
- unsent replies
- answers to games that are still in progress
- teen reflections

Each person gets a personal key, wrapped with:

- each of their devices' keys
- a recovery code they print or save when they set up (a 24-word phrase, used to wrap the key with PBKDF2 or Argon2)

The server stores only wrapped keys and sealed text.

**Stage 3: the shared record.** The two partners share a couple key. When they pair, the inviting phone makes the key and wraps it for the partner's public key (ECDH P-256), so it passes through the server unreadable. Each entry's words, reply words and repair words are sealed with the couple key. The server keeps what it needs to apply the rules, all in plain form:

- the entry type, its act and effort
- the value
- the status (pending, confirmed, and so on)
- who logged it and who it's about
- the times

So rule 1 (nothing counts until confirmed), rule 2 (a reply path) and rule 3 (repairs never erase) are still enforced in the database. They never needed the words.

**Stage 4: groups.** Totals are already counts with no content, so nothing changes.

## What moves onto the phone

- **Crisis checks:** already on the phone (`src/lib/crisis.ts`, `riskIn`). They keep working on sealed text because they run before sealing and after opening.
- **Wren:** rule-based suggestions run on the phone. When Wren needs the server (places), the person chooses what to send for that one request, and nothing is kept.
- **Search across private text** runs on the phone over opened text. There is no server-side search of private words.
- **Push notifications** never carry words. They already say only "LuvBank".

## Recovery, said plainly at set-up

- New phone: unlock it from your other phone, or from your partner's phone (for the couple key), or with your recovery code.
- If you lose every phone and your recovery code, the private parts can't be recovered by anyone, including LuvBank. The shared record's amounts, statuses and dates are still there.

## Support access

Staff never see sealed text. To show something for a support case, the member opens it on their own phone and shares that one item for a set time. Every share is logged and the member can see the log.
