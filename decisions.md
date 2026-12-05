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
7. Supabase project `ycmtytcfyjftsdhgibqd` is live; Vercel builds with the URL and publishable key (Config type, Production).
8. Code lives at github.com/jblazem76-dev/luvbank; every push to main deploys to luvbank.vercel.app.
9. Gift ideas: paid placements are designed but have no supplier. The screen ships with "something you do" ideas only; sponsored cards appear once a supplier contract exists, always marked.
10. Bid Spotter noticing week (BidWeek board): not built yet. The sealed guess-and-reveal is.
11. Preview mode logs a harmless storage error on the very first load in a fresh browser; the app recovers.

## Calls made while building (3 Dec 2026)

- **The Specific Ask** goes out as a nudge (`Ask · …`). One open ask each, so asks never pile up. Doing it is logged as a normal deposit and needs the other's confirmation.
- **Caught You** notes can arrive later as a surprise (24 to 72 hours). The recipient can't read them before then; the read policy enforces it at the query layer. They never count.
- **Withdrawing a pending deposit** closes it. Nothing is deleted (Rule 3).
- **36 Questions** uses original questions written for LuvBank, in the same three-set shape. Progress is kept on the device only; nothing said is saved.
- **Vault sealed answers** (Devotional, Advent, Money, Parenting check-ins) reuse the game engine, so Rule 4 holds the same way: neither sees the other's answer until both have answered.
- **Joint Vault add-ons** open only on the second yes. Declining a request closes it; nothing opens.
- **Date Night** shares only the title and time, and offers a calendar file rather than reading either calendar.
- **Preview bar** sits in a thin strip at the top so it never covers a button.
- **Phone-first sign-in** (3 Dec 2026): Supabase phone auth through Twilio Verify, on Joey's main Twilio account for now (a LuvBank subaccount exists for later). Verify sends from Twilio's own registered senders, so no number or A2P registration is needed for codes. Email sign-in stays as a backup. Confirmed working on a real phone.
- **Text alerts** wait on A2P 10DLC registration under whichever entity owns LuvBank (not yet decided).
- **Pairing security** (3 Dec 2026, migration 0004): invite codes are LUV-XXXX-XXXX (31 unambiguous characters), expire after 7 days, and guessing is capped at 10 tries an hour per person (checking a code counts). Joining is a request: the inviter sees only the joiner's first name and confirms "Is this Sam?" before anything is shared. "That's not my partner" removes them and retires the code. Tested in `tests/pairing.test.ts`.
- **No gender field.** Every feature is the same for everyone, so looking at someone's app reveals nothing about them, and there is no list of women (or anyone) to leak. If demographics are ever needed for research, they're collected in an anonymous survey kept apart from accounts.
- **Chapters** (3 Dec 2026, migration 0005): single, dating, together, engaged, married. Single and dating are a personal start path; a couple's chapter changes only when both say yes. Dating notes, the list, the journal, Next Chapter answers and the proposal plan are owner-only tables, so a partner can never read them (tested in `tests/chapters.test.ts`). The weekly reset shares only "heavy week", and only when chosen. Engaged and married Vault add-ons stay locked until the couple reaches that chapter.
- **Safety check-in texts** need the A2P approval. Until then the app says so plainly and opens Messages so the person can text their plan to their friend themselves. Ending a check-in deletes the place and the friend's name.
- **Voice input** uses the phone's built-in dictation where it exists; the button doesn't appear where it doesn't.

## Round 2 fixes (4 Dec 2026)
- **Starting again** is its own path (`again`): personal, with the dating tools. "Rebuilding us" stays a couple path.
- **Paths can change** (`set_path`) for single, dating, starting again and on my own, while unpaired. Couples change chapters together.
- **Safety check-in says one honest thing:** LuvBank does not contact the friend. The person texts their plan, the new time, and "I'm OK" from their own phone. Times that have passed are refused (server and client).
- **App lock** is device-only: a 6-digit code, salted SHA-256 in localStorage, never sent. Locks on open and after 1 minute away; 5 wrong tries signs out. A neutral app name or icon and the notification sender name are not possible yet, and the app says so.
- **Personal paths default to discreet notifications.**
- **Debrief checks the person's own non-negotiables** (`dates.list_check`). Patterns are named only after two debriefs. One function (`peace()`) feeds the home card and the peace screen.
- **Dates can be logged after the fact** (`dates.on_date`).
- **Playbook reads are tagged by chapter**; singles never see couple reads.

## Round 3 fixes (synthetic test round 3)

- **App lock is memory-only.** Unlocking no longer survives a reload or a new tab. Quick exit locks the app, so Back from the notes screen asks for the code. Without a code set, Back keeps showing the notes screen until the app is closed and reopened.
- **Dates:** backdated dates read correctly whatever form the database returns the day in. "This week" and "Later" dates show as Planned and don't ask for a debrief yet. A date planned ahead and debriefed later is charted on the debrief day.
- **Make it official** only suggests someone you debriefed, didn't say no to, and whose date didn't cross your list. Otherwise it names nobody.
- **Single and dating users** no longer see partner wording in notification settings, the Safety screen, sign-up or the accountant sample. Games, gift ideas and the Vault say they open once you pair.
- **Sizes:** labels, chips and nav text are 13px; Quick exit is 44px tall; chart dates are 13px.
- Known and left: the preview database logs two "ErrnoError" lines on start. They come from the in-browser database and don't affect the live app.

## Round 4 fixes (synthetic test round 4)

- **A pending invite is not a couple.** `set_path` only blocks people in an active couple. On a personal path, the invite screen makes no code until you ask for one, and any invite can be taken back (`cancel_invite`). Migration 0007.
- **App lock can't be skipped by signing out.** The lock is tied to the account and stays on the phone after sign-out, so a texted sign-in code (which arrives on the same phone) doesn't get past it. A forgotten code takes 24 hours to reset. Wrong tries are counted on the phone, so reloading doesn't reset them. Turning the lock off asks for the code. The keypad takes typed digits.
- **Export** downloads everything you wrote (list, dates, journal, resets) after a warning that the file isn't locked. The shared record is only included while paired.
- **Delete:** single dates and journal entries can be deleted, and so can the account. A paired account has to unpair first, because the shared record is half the partner's.
- **Back** on a screen opened by a direct link goes Home instead of a blank page.
- **Larger text:** type sizes are in rem, so they follow the phone's text size. Segmented choices wrap instead of running off the screen.
- **Single people:** their own Playbook reads and missions, no partner wording in the sign-up tagline, accountant lines, giving step or chapters, and couple-only screens say they open once you pair.
- Not yet done: quiet hours can't be changed (safety check-ins are exempt and now say so); drafts are kept in the browser's storage (sealed with the phone's own key since 5 Dec 2026).

## Round 5 fixes (synthetic test round 5)

- **One app lock per account.** Locks are stored per account, so a second account on the same phone can't replace or remove the first one's.
- **A reset someone else asked for is cancelled** the next time the owner unlocks with their code, and they're told when it was asked for.
- **Repeated wrong codes slow down.** Every five wrong tries signs out. After the first round, each round adds a wait: 15 minutes, then 30, doubling up to a day.
- **The preview saves each change straight away.** The in-browser database wrote to storage a moment later, so a reload right after deleting the account or marking a mission done could lose the change. This never affected the live backend.
- Couple-only pages (history, cards, repair, profile and the rest) say they're for couples when someone on a personal path opens them by address.
- Rows no longer shrink and overlap at large text sizes.
- Clay is back to accountability only: the 911 card, Delete my account and the "never sees" lists no longer use it.

## Round 6 fixes (synthetic test round 6)

- **The owner hears about attempts on the lock.** A correct unlock says how many wrong codes were tried since last time, and whether someone asked for a reset. A reset that finishes leaves a note in App lock settings saying when it was asked for. Changing the code asks for the current one.
- **Known limit:** the lock lives in this phone's browser storage. On the live app, a private tab or cleared site data, plus a texted sign-in code to the same phone, would skip it. The fix is to keep the lock's hash on the server with the account. That needs Joey's decision, because it makes the lock follow the account to every device.
- Help lines (911, 988) are on the lock screen and on an overdue check-in.
- Single users can't open dating or couple screens by address (life events, next chapter, log a date, make it official); each one points to "Change where you are" or says it's for couples.
- Dating home splits planned dates into "Coming up" so past dates stay visible. Make it official always asks who, including "Someone else".
- The lock keypad fits at 200% zoom, and on short screens the whole page scrolls instead of only the middle.

## App lock: where it lives (decided 3 December 2026)

- **Web app, now:** the lock stays on the phone (browser storage), per account.
- **App store version:** keep the code in the phone's secure storage (iOS Keychain / Android Keystore), add Face ID or fingerprint unlock, and have the server record that the account has a lock. A fresh install then still asks for the code, or for the 24-hour reset. Also blank the screen in the app switcher, and offer alternate home-screen icons on iOS.
- Likely route to the stores: package the existing web app with Capacitor rather than rebuild it.

## Round 7 fixes (synthetic test round 7)

- **Logging out forgets the unlock.** Signing back in always asks for the app lock code. (The unlock was remembered in memory through a log out, so the texted sign-in code got straight in.)
- **One count of wrong codes everywhere.** Wrong codes in App lock settings (changing the code, turning it off) and on the new Delete account check count toward the same five as the lock screen.
- **Delete my account asks for the app lock code** when one is set.
- **A finished reset stays on show for a week** in Settings and App lock, so the owner sees it rather than only whoever finished it. Known limit: the owner isn't told outside the app. That needs a text or email alert, which waits on A2P registration and an email sender.
- Narrow screens (200% zoom) give rows their full width and wrap button pairs, so names no longer stack one letter per line.
- Choice groups move with the arrow keys. Planned dates can start a safety check-in. Single users don't see the couple home flash before their own space.

## Round 8 fixes (synthetic test round 8)

- **Help when words suggest someone is at risk.** The journal, Sunday reset, date notes and naming-a-withdrawal screens now show the 988 or domestic violence hotline card, plus 911, under words like "I want to die" or "I'm scared of him". The check runs only on the phone (`src/lib/crisis.ts`). Nothing is sent, logged or changed, and nothing is blocked. The /safety/resources screen existed but nothing ever opened it.
- **The preview really saves at once now.** PGlite's `syncToFs()` returns early when relaxed durability is on, so the earlier flush did nothing. The preview now flushes the file system directly. Four quick-reload runs lost no journal entries.
- **A check-in's date name belongs to that check-in.** It's stored against the check-in, carried over by "Add 30 minutes" and cleared when it ends. The active check-in shows who it's with, and the form says the text will name them.
- **Lock:** easy codes (a run, a repeat, repeated pairs) are refused. Export asks for the code, like Delete. The lock screen says when the code was set after a reset, so the owner knows why their old code fails.
- Single users no longer see "Ready to pair with someone?" in Settings. Choice lists move with arrow keys and are one tab stop. Hotline buttons name their hotline for screen readers.

## Round 9 fixes (synthetic test round 9)

- **The help check catches more.** It now covers indirect wording ("thinking about ending it", "I wish I wasn't around", "what's the point of any of this") and danger phrases ("he pushed me", "he wouldn't let me leave", "I don't feel safe going home", "he said he'd hurt me"). Tests pin both what it catches and the everyday phrases it must ignore ("this week is killing me", "he pushed me to try the oysters", "I don't want to be here again, the place was too loud").
- The help card is announced when it appears, names the hotline in visible text, and stays on screen after saving date notes. A journal entry with those words shows the card again when you come back. Make it official never suggests someone whose notes suggest you weren't safe with them.
- A safety check-in started from the home card can name who you're meeting. The home card shows it.
- Lock: keypad shapes (147258, 159753 …) are refused too. The reset note shows when the reset finished and clears once the owner changes the code. The keypad's erase key says "Erase", not "Delete". The unpaired history export goes through the same code check and warning as Settings.
- The accountant picker and the path picker are single tab stops that move with arrow keys.

## Round 10 fixes (synthetic test round 10)

- **Dating peace notices an unsafe date.** A date whose notes suggest you weren't safe (or were in a very dark place) is never counted as calm. The home card and Dating peace say so, show the help card, and the accountant talks about safety, not pace.
- **The help check catches more and misfires less.** Added: "sleep and not wake up", "pills saved up", "no way out", "tired of being alive", "better off without me", "nobody would miss me", "I'm a burden", "want it all to stop". It no longer fires on "disappear into a good book" or "ending it with the book club". The non-negotiable fields are checked too. Every phrase testers reported is now a test case.
- **Honest about its limits:** a word check is a safety net, not a guarantee. For the store version, every private screen should carry a quiet "Help lines" link that doesn't depend on wording.
- **Lock:** a reset that left the lock off now shows a warning on the dating home until a new code is set. Easy codes include arithmetic runs (135791, 246802), repeated groups (777999) and more keypad shapes. The app locks after five minutes untouched in the foreground, and blurs while in the background. Notices sit in a centered card that covers no button.
- "More help lines" from a self-harm card opens Safety with 988 first. "On my own" is now "In a relationship, using it alone". The style setting no longer claims to change notes; whether to build per-style writing is Joey's call.

## The accountant, the Concierge and plans (decided 4 December 2026)

Full detail in `docs/spec.md` §9–11 and `docs/screens.md` S25–S37.

- **The accountant becomes an AI that gives guidance, not advice.** It goes over the person's own record, asks counsellor-style questions, lays out options without ranking them, drafts words to use, and holds the person accountable for what they said they'd do and what they've let slide. It never gives a verdict, never diagnoses, and never reports on the user. Signs of danger switch it to the safety path, with no breakup script.
- **The privacy promise is a selling point, so it must be literally true:** a provider whose business terms exclude training, a zero-retention agreement, context built server-side under the asker's own token, sessions encrypted and deletable, no ads on or from accountant sessions, and pooled learning only from people who opt in to research.
- **Order:** guided flows first as the skeleton, AI on top. The flows define what the AI may do.
- **Writing styles:** all three (Short and practical, Reflective, Encouraging) apply to every accountant line. Safety copy is the same in all three.
- **The Concierge starts with the giver.** A private giver profile (how they feel about giving, timing, spending, why they give, repeats, how they handle letdown), a receiving profile shared by choice with optional hard days, weekly noticing tasks instead of "ask what they want", and talking-about-giving cards run as a private-answer game.
- **The shopping helper** is an AI that lives only on the Concierge, under the same privacy promise. It keeps to the user's spending limit, gives typical ranges when asked what's a good amount, never asks about income, never suggests credit, never treats a gift as a repair, labels sponsored items, and never buys anything itself.
- **Plans:** free with monthly limits, a paid plan covering both partners, and sponsor codes for churches and organisations. Safety, privacy controls, the core loop and the disguised icon are never paid. Limits and prices wait for real cost-per-session numbers.
- **Writing styles built (4 December 2026).** The home accountant line and the accountant notes in Dating peace, Where is this going and Next chapter now follow the person's style: the personality's line, then a step (Short and practical), a question (Reflective) or a warm line (Encouraging). Safety lines take no tail, so they read the same in every style. Tests in `tests/styles.test.ts`.

## The Concierge, built (4 December 2026)

- **One engine, many apps.** `src/concierge/core/` knows nothing about couples or gifts and imports nothing from the app (a test checks this), so it can become its own package. An app supplies a pack: questions, reflections, noticing tasks, acts, occasions, ranges, helper copy. LuvBank's is `src/concierge/packs/gifts.ts`.
- **Rules first, then ranking** (`match.ts`, all tested): a shared hard day returns no products; nothing above the ceiling; nothing turned down or matching a dislike; ranked by what the person noticed and what the partner shared; paid placement never adds to the score; always something to do instead of buy; repeats are flagged and pushed down.
- **Wren's helper runs the policy before any provider:** the help-line check, no monitoring a partner, a gift is not a repair, no credit or paying later, never above the ceiling. Until an AI provider is chosen, Wren answers with rules inside the app and only recommends real catalog items. A provider plugs in behind the same checks (`HelperProvider`).
- **Database** (`0008_concierge.sql`): giver profile, receiving profile (shared only by its owner's switch; hard days reach the partner as month and day only, never the note), days, notebook, given history, plans, outcomes, chats, feedback, saved. Catalog of local partners with a verification status; sellers see monthly totals for their own items, never who or why. Export and account deletion include everything. Seven query-layer tests.
- **Reminders** never name the person, the day or a gift: "Something's coming up in 12 days."
- **Local first.** Shops apply from Settings, appear only once approved (in the preview, a button approves them). Affiliate feeds come second, through the same catalog.
- **Wren** is the Concierge's own character, separate from the accountant. A dashed placeholder stands in until the art is drawn.
- The talking-about-giving cards run on the games engine as two five-card decks (answer, guess theirs, reveal).
- Preview fix: JS arrays sent to jsonb parameters now go in as JSON (they were being sent as Postgres arrays).

## Concierge round 11 fixes (synthetic test round 11, six testers)

- **Lost saves in the preview.** Two tabs each held their own copy of the preview database and overwrote each other. The preview now opens in one tab only and says so in any other. The app also started two copies of itself at start-up in development; it now shares one. The live app on Supabase never had this problem.
- **Wren understands what people ask.** Product words ("plants", "orchid") narrow the ideas to what local partners actually list. "Help him, not buy", "costs nothing" and "free" get things to do only. "Money is tight" drops the "most people spend" figure and puts free ideas first. "Stop buying the same thing" gets advice on the habit and ideas outside it. "She didn't like my gift" gets the giving cards, not products. The repeat note is said once, says where it comes from, and comes from the giver's own answer ("What do you find yourself giving most?", a new question) or their history, which they can now see and edit in settings.
- **Dislikes read correctly.** "She'd rather we do something together", written as a dislike, no longer hides every together idea: only the part before "rather/but/prefer" counts as a dislike. Notes match the seller's tags, never title words ("garden bed" no longer promotes "Garden brunch").
- **Ceilings everywhere.** The fast door's choices come from the saved ceiling for that kind of day and never go above it; the ideas page caps at it; item pages say which ceilings an item fits. "Too much to spend" rules out anything at that price or above. Ceiling fields refuse anything but whole dollars, and only say "saved" once the database confirms it.
- **Anniversaries.** The pairing date is no longer offered as the anniversary. Days can be marked Birthday, Anniversary, Holiday or Other, and each uses the matching ceiling.
- **Fair to shops.** Equal ideas take turns by day instead of the cheapest always winning, and "Show more ideas" reveals more. Listings have a link (falling back to the shop's website), can be edited and deleted, and refuse a price that isn't a number. Counts are once per person per item per month, through a private log no one can read. Featuring is off until there's a price to show first. Business owners can skip the couples setup ("I run a local business" on sign-up).
- **The receiving side keeps its promise.** Sharing is a switch at the top that takes effect at once. With sharing on, the giver sees the shared answers in full ("What Sam shared"), and Wren uses "what makes a gift miss" and "a gift that meant a lot". Hard days: the giver's phone learns only whether today is a hard day, never the list of dates.
- **Plans save themselves** as you go, including changes made while a save is running. One plan per day on the home screen. "How did it go?" appears once the day has come. After "It missed", the next step is the giving cards, not logging a deposit.
- **Accessibility.** Sheets take focus, keep it and give it back. Wren's replies are read out. Focus moves to each new question. Chip rows are single radio groups with arrow keys. Titles wrap instead of hiding behind Quick exit at large text. Toasts sit at the bottom, clear of Quick exit. The help card stays for the rest of the visit once it appears. "Paid placement" wraps instead of being cut off.

## Concierge round 12 fixes (synthetic test round 12, six testers)

- Wren reads "not flowers", "anything but", "no more" as a rule-out, never a search. It names the person's own word back to them.
- When something exists but was ruled out by a note or by what the partner shared, Wren says why. It never claims the thing isn't there.
- Monitoring ("who is she texting", "where is she"), buying points and money worries each get their own reply before any ideas.
- Wren rotates: ideas shown in the last few replies drop down so the same three don't repeat. The "close to what you usually give" note shows once per chat.
- Chat cards show the shop's name and what an act costs. Acts carry an honest cost ("The cost of groceries", "Little or nothing"); "Free" is gone.
- A hard-day reply is shown for that moment only and never stored in the giver's chat.
- The plan's Done waits for the save, and leaving mid-edit saves on the way out. The picker only offers what fits the money left.
- Tight or unsure spenders start from the lower ceilings.
- Shops: links must start with http:// or https:// (checked in the database, migration 0010), price capped, and each listing shows its own shown and visit counts.
- "What your partner can see" now lists the Concierge lines: receiving answers only if shared, hard days only as "today is a hard day".
- Accessibility: sheets keep focus while open, rows don't overlap at 200% text, toasts never block taps, focus lands on the heading after a route change, and Edit/Delete buttons name their listing.

## Concierge round 13 fixes (synthetic test round 13, six testers)

- Wren refuses every phrasing of checking up we saw ("whos she been texting", "see where he goes"), without catching "where we went on our first date".
- A fight ("she's mad at me", "we had a fight") is always the repair reply, never a shopping list.
- Every money worry we heard ("I feel cheap", "money's tight", "can't afford a nice gift", "worried about money", "friends spend more") gets the kind reply and only things that cost little or nothing.
- Wren says out loud what it left out ("I've left flowers out, like you asked"), catches small typos ("jewlery"), and never treats "not sure" as a rule-out.
- What the partner said misses now steers Wren even when no shop sells it ("I've left candle out, because Sam said …").
- Asking for something nobody sells ("kayak", "orchids" from a note) gets a plain "nothing with … yet".
- Off-topic questions get a one-line redirect. A hard week leads with being there. Instalments are refused like credit.
- Asking about the plan keeps to the money left in it.
- What you said you usually give beats old gift history. Shop ideas you were just shown drop further so others get a turn.
- Every act states a cost; "Free" is gone everywhere. A $0 ceiling reads "Ideas that cost little or nothing".
- On a hard day nothing in the chat is stored, the question included, and every reply stays on screen for that visit.
- Plans: a rename alone now saves. "How did it go?" only lists days that have come. Taking an item out moves focus to the next one.
- Giving cards: a card either person skipped is hidden from both at reveal, so the "nobody sees which" promise holds.
- Shops: Edit opens in place with a heading and focus, Escape cancels, focus follows every action, counts are labelled as people per month, the listing kind can be chosen, a bare domain gets https:// added, switches are named per listing, and price errors say the real limit.
- Clay is no longer used for form errors or delete buttons. It stays on the over-ceiling line, which is the accountability case.
- Accessibility: sheets have a visible Close and open on the sheet itself, Notebook delete confirm focuses Keep, ceilings save with Enter and say "Not saved yet", Ask focuses the message box after consent, /privacy/partner works.
- Open question for Joey: should a hard day be shareable on its own, without sharing receiving answers? Today it rides on the one sharing switch.

## Hard days shared on their own (Joey, 4 Dec 2026)

- Joey decided yes: a person can let their partner know "today is a hard day" without sharing any receiving answers.
- Two switches on "How you like to receive", both off by default: "Share these answers" and "Let [partner] know when today is a hard day".
- Migration 0011 adds `share_hard_days`. Anyone already sharing keeps hard days on, so nobody's partner silently stops being told.
- The giver still only ever learns "today", never the dates, the reason or the note.

## Concierge round 14 fixes (four testers)

- Checking up, newer wordings: cheating, lying, "whose number", "where she was last night", "what time did they get home", "can you check if". "Where does she like to go for brunch" is no longer refused. "I cheated" goes to repair, not refusal.
- Silence after a fight ("not talking to me", "silent treatment") is a repair. More money and credit wordings ("can't really afford", "bills", "til payday", "pay it off monthly").
- "Anything free" gets only things that cost little or nothing. "Something different" steps aside everything already shown in the chat.
- Rule-outs: "don't want", "skip the", "keep showing me", typos, and things nobody sells, said back in the person's own word ("mugs").
- The plan answer names what's in the plan, the total against the ceiling, says plainly when it's over, and never re-suggests what's already in it. Falls back to the last plan touched when none matches the day.
- "Smells strong" covers perfume, cologne, candles and similar. Hard-day replies vary.
- Privacy: the partner's shared words are never stored in the giver's chat. A marker is stored and the words show only while still shared; stopping sharing or deleting removes them from the giver's screen too.
- Giving cards: skipping a card also skips guessing it. The intro no longer promises "nobody sees which", because if the other person answered every card the count gives it away. It now says a skipped card "isn't shown at the reveal".
- Plans: typed-but-not-added "Something of your own" is kept on Done; the picker always shows every thing to do; "$0" reads "Costs little or nothing so far"; undated plans don't claim "the day has passed". Days list by when they next come round. Reminder wording matches everywhere ("two weeks ahead").
- Shops: focus lands where you'd expect after add, edit, delete, keep and approval; the delete confirm is announced and focuses "Keep it"; the web address error waits until you leave the box and Apply stays reachable; listing kind uses arrow keys.
- Toasts announce through an always-present live region. "Not saved yet" is announced. Ideas page drops the price line on a hard day. "Delete everything" says it includes receiving answers and hard days.
- Not changed: anyone already sharing answers had hard days switched on by migration 0011 (decided earlier, so no partner silently stopped being told). Simone would rather it started off.

## Married and engaged at setup (4 Dec 2026)
- "Where are you right now?" now has **We're a couple**. The next screen asks **Together, Engaged or Married**, and defines each. Together means a couple, dating or committed, who are not engaged or married.
- A paired couple can now mark **Married** from Your chapters (from Together or Engaged). Before this, nothing in the app could reach the Married chapter.
- A chapter still changes only when both say yes. If the person who invites picked Engaged or Married, their partner is asked to say yes as soon as they pair. Chapters never go backwards. Migration 0012.
- **Change where you are** (Settings) now offers the same couple choices for anyone not yet paired: We're a couple (then Together, Engaged or Married) and Rebuilding us. Migration 0013 lets `set_path` accept them. Anyone already paired still changes chapter together, from Your chapters.

## Concierge open to everyone, for testing (4 Dec 2026)
- `src/lib/flags.ts` → `CONCIERGE_FOR_EVERYONE = true`. Every account can open the Concierge, from the LuvVault. Single, dating and starting-again accounts get a LuvVault row on their space, a Vault showing only the Concierge, and this note on the Concierge: "The Concierge is made for couples. It won’t be available to single people when LuvBank opens to the public."
- **Before launch:** set it to `false`. The Concierge and the Vault go back to couples-only, and the notes disappear.

## Quick exit returns to the same screen (4 Dec 2026)
- Quick exit remembers the screen it was pressed on, for this tab only. "Edit" on the notes screen goes back there, through the app lock if one is set. Back still shows the notes screen. Signing out forgets it.

## Finding guides (5 Dec 2026)
- For personal things, Wren helps you find it instead of picking it. Seven guides: clothes, jewelry, scent, home, experiences, books and music, hobbies and gear (`src/concierge/packs/guides.ts`).
- Each guide: what it's for and the season, how they should feel (mood), clues from their life (colors, patterns, textures, motifs, what they feel good in, and per-guide clues like metal or smells), more of what they love or something new, sizes and fit, and **would it mean more if you went to get it yourself**. It ends in a brief to show a shop or search with, plus what's still to notice.
- Asking Wren for one of these ("help me find a new dress") opens the guide. Mentioning one in passing doesn't.
- **First time is thorough, then quicker.** What you noticed saves to the notebook as "Their taste" and "Sizes and fit" (migration 0014). Once Wren knows at least half a guide's clues, it offers a 5-step quick version.
- **Telling them what you noticed:** for couples, the brief offers to log a deposit ("I chose this because I've been paying attention to what you love"). It counts only once the partner confirms.
- Food is one color clue among several; what they wear and keep around them counts for more. Copy never assumes gender.

## Real places in Ask Wren (5 Dec 2026)
- "Where should I take my partner to eat?", a cuisine, coffee, dessert, bars, spas, parks or museums: Wren builds a search and the app shows up to five real places from Google Maps, with price level, rating, open now, a map link and the website.
- The kind of place comes from the question. If the question is general and the notebook says what food they love, Wren uses that and says so. The ceiling becomes a price level ($ to $$$$).
- Wren asks once for a town or zip code (migration 0015, owner-only, deleted with Concierge data). Google gets only the kind of place and that area, never a name, a note or anything about the partner. The consent screen says so.
- Google's data is shown, not stored: the chat keeps the search, and the places load again when the chat is opened. Labelled "From Google Maps".
- The Google key lives only in the `wren-places` Supabase function (`supabase/functions/wren-places`), with a limit of 12 searches a minute per person. The preview shows labelled sample places instead.

## Receipts and Their usuals (5 Dec 2026)
- **Their usuals** (Concierge): what your partner orders, built from receipts of meals you shared. Repeats and "loved it" feed Wren like notebook notes, so place searches and ideas follow what they actually order.
- **Three ways in:** scan a paper receipt (read on the phone with on-device OCR; the photo is never uploaded or kept), type or paste it, or open a partner venue's "Save to LuvBank" QR code (`/r/<id>`) with the dishes already filled in.
- **Kept:** dish names, whose they were (theirs, mine, shared), whether they loved it, and the place if you want it. **Never kept:** prices, totals, tips, card digits, times, servers, addresses, the photo. The parser drops them before anything is shown, and the database strips anything price-like again.
- **Only meals you were part of.** No email or bank import: reading a partner's receipts would be checking up on them. No nutrition, calories or counts of what anyone ate.
- **Venues:** make receipt codes by hand on their Local partners page, or from their register with a venue key through the `pos-receipt` function (only a hash of the key is stored). Codes expire after 30 days and can be saved once. Venues see totals (made, saved), never who saved one or what they chose.
- The reading engine and English data are served from LuvBank (`public/ocr`), so no outside site sees that a receipt is being read. Migration 0016.

## Church partners: promises in writing (5 Dec 2026)

Joey approved these after round 16 testing (long-time members and a church trustee). They go into the agreement a church signs, and they show on the admin "What LuvBank promises" screen.

- **Data.** The church owns its records. Members own their own LuvBank. Nothing is sold, no advertiser sees anything, and nothing is used to train outside AI models. Data is handled by Supabase (stored in the US), Vercel and Stripe.
- **If LuvBank closes or is sold:** 90 days' notice, a full export, and any buyer must keep these promises.
- **Price terms:** the yearly price is set before signing and locked for the first year. After that it can rise at most 5% a year, with 90 days' notice. There is a nonprofit rate for verified 501(c)(3)s. Cancel any time, and unused full months are refunded.
- **Staff can't read members' entries.** A support case needs the member's yes and is logged. This must be made true in the build before any church signs. Today the service role and anyone with dashboard access can read entry text. Options: encrypt entry text with a key held outside the database, or encrypt it end to end on the device. Either way, put staff access behind an audited, member-approved path. Drafts held in the browser also need encrypting (see above).

## Encryption: both layers (5 Dec 2026)

Joey chose both layers for added protection. The full plan is in `docs/encryption.md`. Layer 1 encrypts every text column with a key kept outside the database. Layer 2 seals private text on the phone, so LuvBank can't read it. Stage 1 is built: drafts kept on the phone are sealed with that phone's own key, which is forgotten on log out. Next comes stage 2 (journal, notebook, accountant messages, game answers, teen reflections), with a personal key and a printed recovery code. Then stage 3, the shared record, with a couple key exchanged when the partners pair.
