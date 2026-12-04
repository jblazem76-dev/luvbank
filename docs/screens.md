# Love Bank — Screens & Acceptance Criteria

Version 1.1 · 4 December 2026 (S25 rewritten; S26–S37 added for the AI accountant, the Concierge and Plans)
Version 1.0 · 30 August 2026
IDs match the design board (`Love Bank.dc.html`). S26–S37 have no board frames yet.

---

## Onboarding & account

### S1 · Sign-up — board `2a`
The promise before the form.

- [ ] Wordmark in serif; no heart glyph, no emoji app mark
- [ ] Headline states what the product is; subhead states the confirmation rule
- [ ] Email + password fields, then Apple/Google as secondary
- [ ] Legal line states encryption and that entries are visible only to an invited partner
- [ ] Log-in path visible without scrolling

### S2 · Onboarding step 1 — board `1g`
One question, three paths, reassurance up front.

- [ ] Step count denominator is fixed before the first tap ("Step 1 of 7") — the bar can never run backwards
- [ ] Three paths: Together / On my own / Rebuilding after something
- [ ] Reassurance sits directly under the question, not in a footer
- [ ] "You can change this later" is present
- [ ] Continue is disabled until a path is chosen

### S3 · Accountant selection
Last step of onboarding. Exists in `onboarding.html`; needs depth per personality.

- [ ] 8 personalities, each with name, one-line character, and a sample message in their voice
- [ ] Changeable later from Settings
- [ ] Copy states the accountant's messages are private to the user

### S4 · Invite & pairing ceremony — board `2h`
Two frames: invite, then paired.

- [ ] Invite frame shows a code, a share action, and a full table of what the partner will see once paired
- [ ] Table explicitly lists what they will **never** see: private notes, accountant messages
- [ ] Nothing of the user's is visible until the partner accepts
- [ ] Paired frame names the confirmation rule as permanent
- [ ] Onward actions: log first deposit, or look around first
- [ ] Unpair is possible from Settings at any time

---

## The core loop

### S5 · Dashboard — board `1c` (settled)
One score, one pending decision, one ledger.

- [ ] Dark surface `--dark-bg`
- [ ] Score in serif at 40px with stage badge; caption "Patterns, not a verdict"
- [ ] Exactly one pending decision card at a time, amber-labelled "Waiting on you"
- [ ] Pending card shows act, effort, the partner's own words, and both actions
- [ ] Ledger at statement density, mono values, amber for deposits, clay for withdrawals
- [ ] Nibble appears only as a dismissible idle strip — never a permanent fixture
- [ ] Buddy row present as the entry point to S18
- [ ] Accountant line at the bottom, serif italic, labelled "privately"
- [ ] No multiplier explanation anywhere on this screen

### S6 · Dashboard states — board `1d` `1e` `1f`

- [ ] **Loading:** score and pending slot are skeletons; no number rendered until real
- [ ] **Empty:** dashed-border calm state, "All settled — nothing waiting on you"
- [ ] **Error:** score shows em dash, not `0`; each region retries independently; failed confirmation states plainly that nothing was counted

### S7 · Log deposit — board `1i`
The act, not the price.

- [ ] Partner's love language shown as one qualitative line at the top
- [ ] Four acts described in words; **no point values, no multiplier badges**
- [ ] Effort as four human choices: Quick / Planned / Brave / Milestone
- [ ] Free-text note, labelled with who will see it
- [ ] Footer states the partner confirms before anything is counted

### S8 · After logging — board `1j`
The one place a number appears.

- [ ] Value shown once, in a serif circle, animated in
- [ ] Copy explains *why* it lands (love-language match, effort) without arithmetic
- [ ] Pending status card: waiting for partner, they see your words first
- [ ] Actions: back to home, log another

### S9 · Deposit states — board `1k`

- [ ] **Submitting:** button disabled, "don't close this"
- [ ] **Options failed:** user can still write the note and pick a type later
- [ ] **Submit failed:** states nothing was counted, partner not notified, draft preserved

### S10 · Log withdrawal — board `1l`
Clay, not red.

- [ ] Opening line frames naming as the route to repair
- [ ] Four options in words; no point values
- [ ] Free-text in the logger's own words
- [ ] Primary action clay-filled
- [ ] Footer states the subject can acknowledge, add context, or disagree — and that nothing is final until both have spoken

### S11 · Withdrawal reply — board `1m`
**New screen. Did not exist in any prior file.**

- [ ] Shows who named it, when, and their exact words in a clay-tinted quote
- [ ] Three replies of equal visual weight: That's fair / There's more to it / That's not how it went
- [ ] Copy states the user does not have to agree in order to respond
- [ ] "Not now — remind me tonight" is available
- [ ] Footer states the other person can see it was read, and nothing unsent

### S12 · "This didn't land" — board `1n`
Two frames: confirmer, then logger.

- [ ] Confirmer picks from four reasons, may add optional words
- [ ] "Go back and confirm instead" is available
- [ ] Logger's dashboard shows a **needs a conversation** badge, clay-bordered
- [ ] Both sets of words visible to both people
- [ ] Copy states nothing was counted either way, and it stays until one of them closes it
- [ ] Ledger row for the entry reads "unresolved" with an em dash, not a negative number

### S13 · Repair — board `1o`

- [ ] The withdrawal being repaired is quoted at the top
- [ ] Part one: the part you can own (free text)
- [ ] Part two: what you'll do differently (three options incl. "write my own words")
- [ ] Footer states a repair does not erase the withdrawal — it sits beside it

---

## The record

### S14 · Activity history — board `1q`

- [ ] Filters: Everything / Deposits / Withdrawals
- [ ] Grouped by day
- [ ] Unresolved rows carry the needs-a-conversation badge and an em dash
- [ ] Pending rows read "pending" in mono and are visually quieter
- [ ] Repaired withdrawals show "Repaired the same day" in teal
- [ ] End-of-list state is a sentence, not an empty void

### S15 · Score trend — board `2d`

- [ ] Dark surface, six months, mono axis labels
- [ ] The dip is **annotated, not smoothed** — clay bar, clay-bordered explainer naming the cause
- [ ] Accountant line reframes the recovery
- [ ] "What moved it" breakdown with signed mono values
- [ ] Footer states only the two of them can see it

### S16 · Stats — board `2f`

- [ ] Balance of giving shown as two bars, never as a ranking or a winner
- [ ] Copy states uneven months are normal; a run in one direction is the signal
- [ ] Love-language breakdown
- [ ] Repair speed: median time, and count still open
- [ ] Accountant note ties the user's strongest column to the partner's language

### S17 · Profile — board `2g`

- [ ] Own love-language results, editable via retake
- [ ] States that the partner can see this, and why
- [ ] "What you're working on" free text
- [ ] Lifetime counts in mono

### S18 · Settings — board `2b`

- [ ] **Privacy is the first group**, not buried
- [ ] Rows for what the partner can see, buddy access, export everything
- [ ] Accountant shown with a change path
- [ ] Notification toggles including Nibble separately
- [ ] Unpair row in clay, stating both histories stay intact

### S19 · Notifications — board `2c`

- [ ] Grouped by what it asks of you, not by time
- [ ] "Needs you" group first, with an amber pulse dot
- [ ] Accountant notes in their own group, serif italic
- [ ] "Earlier" as quiet rows
- [ ] Mark all read available

---

## Progress & support

### S20 · Goals — board `1r`

- [ ] Buddy-lavender system
- [ ] Exactly one active goal at full weight
- [ ] Next-up and reached goals as quiet rows
- [ ] Copy states the partner sees progress, not the notes

### S21 · Buddy view — board `1s`
**New screen.** Entry point is the dashboard buddy row.

- [ ] States explicitly what the buddy sees (state only) and what they never see
- [ ] Current state and last check-in
- [ ] Buddy's note in serif italic
- [ ] "Change what Jamie can see" available in the same view

### S22 · Stage graduation — board `2e`

- [ ] The one full-bleed celebratory moment in the product
- [ ] Names the **behaviour** that changed, not the number crossed
- [ ] Evidence rows backing the claim
- [ ] Accountant line deflects from the badge to the behaviour
- [ ] Restrained: no confetti, no sound, no emoji

### S23 · Solo dashboard — board `1p`

- [ ] Same dark shell as coupled
- [ ] No pending slot — the weekly intention takes that space
- [ ] Intention with progress and a log action
- [ ] Copy states nobody else sees this

---

## Extended

### S24 · Games — board `2i`
Two frames: library, then private answering.

- [ ] Library states the both-answer-privately rule before any game is opened
- [ ] Ready / waiting-on-you states per game
- [ ] Unbuilt games shown as explicit "Not built yet", not hidden
- [ ] Answering frame states the partner cannot see it until both finish all questions
- [ ] Progress shows both people's completion

### S25 · Concierge home — board `2j`
Replaces the gift list. Starts with the giver, not the catalogue. (spec §10)

- [ ] First visit opens the giver profile (S31); after that, home shows this week's noticing task, upcoming dates, and the shopping helper
- [ ] Disclosure at the top: some suggestions are paid placements, they are marked, and nothing about entries is shared with sellers
- [ ] Suggestions grouped by the reason they are being suggested, naming the source ("You noticed…", "They shared…")
- [ ] At least one thing to do rather than buy
- [ ] Paid placements carry a visible tag
- [ ] Footer states a bought gift never scores more than something you did yourself, and price never affects the score
- [ ] On a date the partner marked as hard, no products and no promotions; presence and comfort suggestions only
- [ ] No ads anywhere on this screen

---

## The accountant (P7)

### S26 · Accountant consent
Before the first AI session. (spec §9.5)

- [ ] States what is sent (your own record, goals and what you type), to whom (the named AI provider), and that it isn't kept or trained on
- [ ] States the partner never sees any of it
- [ ] States plainly the accountant isn't a therapist
- [ ] "Not now" keeps the written notes working
- [ ] Choice is changeable in Settings

### S27 · Accountant session
A conversation, grounded in the record.

- [ ] Written in the person's chosen style; safety copy identical in every style
- [ ] When it uses the ledger, it says the record only holds what the partner confirmed
- [ ] Facts from the record shown as quiet cards the person can tap to see the entries behind them
- [ ] Quick exit and the app lock apply; never appears in a notification preview
- [ ] Every message passes the help-line check before the AI sees it, and every reply before the person sees it
- [ ] Each session deletable; delete states it is gone for good
- [ ] No link to the shopping helper; no products; no ads
- [ ] Failed reply keeps what the person typed and says nothing was sent

### S28 · Options and words to use
When the person asks "what do I do?"

- [ ] Four options, equal visual weight, never ranked: Work on one thing · Ask for counselling · Take some space · End it
- [ ] Each states what it would take
- [ ] Choosing one offers a draft of the conversation, editable, with "This is never sent from the app"
- [ ] No verdict on the relationship or the partner anywhere on the screen
- [ ] If the safety path is active, "End it" opens S29 instead of a script

### S29 · Safety path
The one place the accountant gives direction. (spec §9.4)

- [ ] Opens whenever there are signs of fear, threats or control in the session or record
- [ ] States why there is no script: telling a partner you're leaving is often the most dangerous moment
- [ ] Domestic violence hotline (call and text), 911, and safety planning steps
- [ ] How to leave quietly, including Quick exit and clearing the app
- [ ] Works on every plan and past any free limit
- [ ] Self-harm signs show the 988 card first
- [ ] Reviewed by a domestic violence organisation before launch

### S30 · Commitments
Accountability, privately.

- [ ] Lists what the person said they'd do, with where they said it (reset, plan, session)
- [ ] Follow-ups for actions and non-actions: repairs left open, withdrawals not replied to, a drafted conversation not had
- [ ] Names what they did well alongside what's open
- [ ] No streaks, no counts of misses, no guilt framing
- [ ] States the partner never sees this
- [ ] Each commitment can be marked done, changed or let go, with the consequence stated

---

## The Concierge (P6)

### S31 · Giver profile
Eight questions, one per screen. (spec §10.1)

- [ ] Step count fixed before the first tap ("1 of 8")
- [ ] "There's no wrong answer. This stays with you." directly under each question
- [ ] Skip on every question
- [ ] Ends with a reflection, no score, no label, no type
- [ ] "Make up for something" reflection says a gift can't do the repair, with a link to repair
- [ ] Retake available from Concierge home

### S32 · Receiving profile
Your own answers, shared by choice. (spec §10.2)

- [ ] Share switch off by default; states exactly what the partner will see when on
- [ ] Optional hard days, with copy explaining what changes on those days
- [ ] Free-text answers marked optional
- [ ] Changing or unsharing takes effect at once

### S33 · Noticing task and notebook
One task a week. (spec §10.3)

- [ ] Task written in the person's style; skippable; no streaks or counts
- [ ] First task states noticing means paying attention, not checking up: never their phone, messages, location or spending
- [ ] Notebook entries private, deletable one at a time
- [ ] States the shopping helper can read the notebook, and nobody else can

### S34 · Talking about giving
Ten cards, run on the games engine. (spec §10.4)

- [ ] Each card asks your answer and "What do you think they'll say?"
- [ ] Both answer privately; reveal only after both finish
- [ ] Shows both people's progress
- [ ] Any card can be skipped by either person without the other seeing which

### S35 · Shopping helper
AI, Concierge only. (spec §10.5)

- [ ] Shows the spending limit at the top, with a change path; never suggests above it
- [ ] States what it can see and what it never sees
- [ ] Every suggestion names its reason and its price; sponsored items tagged
- [ ] At least one do-instead-of-buy suggestion per answer
- [ ] Flags repeats of past gifts
- [ ] "Buy" opens the seller's own checkout; the app never purchases
- [ ] "What will fix this" answered with the repair flow, not a product
- [ ] No credit, financing or buy-now-pay-later suggestions
- [ ] Help-line check runs on every message

---

## Plans (P8)

### S36 · Plans
(spec §11)

- [ ] Free and paid side by side, with the never-paid list stated first
- [ ] States one plan covers both partners while paired
- [ ] States paying never reveals what the other person uses or says
- [ ] Free limits shown as numbers, with what happens when reached (the session finishes; safety always works)
- [ ] Sponsor code entry, stating the sponsor sees only a total, never who

### S37 · Free limit reached
- [ ] Appears only between sessions, never mid-session
- [ ] States the safety path and written notes still work
- [ ] Shows when the limit resets, the paid plan, and sponsor code entry
- [ ] No guilt framing, no countdown pressure

---

## Cross-cutting acceptance criteria

Apply to every screen:

- [ ] Every data region has loading, empty and error states; a failed query is never rendered as a healthy zero
- [ ] No tap target below 44px
- [ ] No emoji in the interface
- [ ] Clay for accountability, red only for system failure
- [ ] Any destructive or weighted action states its consequence in the same view as the button
- [ ] Draft text survives a failed submit
- [ ] Nothing pending affects the score
- [ ] Copy never assumes the user's or partner's gender
- [ ] Any AI text passes the help-line check before it is shown
