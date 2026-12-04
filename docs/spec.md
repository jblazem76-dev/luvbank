# Love Bank — Product Specification

Version 1.1 · 4 December 2026 (adds §9 the AI accountant, §10 the Concierge, §11 Plans; updates §5–7)
Version 1.0 · 30 August 2026
Source of truth for the Love Bank app. Supersedes `love-bank-audit.html`, which is stale by 24 items.

---

## 1. What this product is

Love Bank is a private, two-person record of how partners actually show up for each other. Each person logs what they did (a **deposit**) or what hurt (a **withdrawal**). Nothing enters the record until the *other* person confirms it. A **couple score** summarises the pattern over time; an AI **accountant** offers private guidance grounded in the person's own record and goals (§9).

It is not a social network, a gamified habit tracker, or a scoring system that ranks partners against each other.

### The four rules that must never break

1. **Nothing counts until the other person says it did.** No auto-confirm, no timeout-confirm, no inferred confirmation.
2. **The subject of a withdrawal always gets a reply path.** Being named is not the end of the exchange.
3. **A repair sits beside the withdrawal, it does not erase it.** Both remain visible to both people.
4. **Private stays private.** Draft entries, unsent replies, accountant messages and quiz answers are never visible to the partner, the buddy, or any supplier.

If a feature request violates one of these, it is the request that is wrong.

---

## 2. Visual system — Direction 1

Decided 30 August 2026 after comparing four candidate systems found across the existing files. Four systems were in use; this is the one carried forward. All other token sets are retired.

### Colour

| Token | Value | Use |
|---|---|---|
| `--cream` | `#faf6ef` | Default page ground |
| `--white` | `#ffffff` | Card fill on cream |
| `--ink` | `#1c1a17` | Primary text, primary button fill |
| `--ink-3` | `#48454f` | Secondary body text |
| `--muted` | `#6e6660` | Meta, labels, captions |
| `--line` | `#e8e2d8` | Hairlines, card borders, inactive fills |
| `--amber` | `#d4821e` | Interactive accent, deposits, "waiting on you" |
| `--amber-l` | `#f0a84a` | Amber on dark surfaces |
| `--amber-p` | `#fdf3e3` | Amber tint fill |
| `--teal` | `#1a7a60` | Positive state, resolved, "Thriving" |
| `--teal-p` | `#e4f3ee` | Teal tint fill |
| `--clay` | `#b85c38` | Withdrawals, "needs a conversation" |
| `--clay-p` | `#fdf1ec` | Clay tint fill |
| `--clay-border` | `#e8bfad` | Clay-bordered cards |
| `--red` | `#d94f4f` | System error only — never emotional content |
| `--red-p` | `#fdeaea` | Error tint fill |
| `--buddy` | `#7c6fac` | Buddy and goals surfaces |
| `--buddy-p` | `#f0eeff` | Buddy tint fill |
| `--buddy-border` | `#c4b8e8` | Buddy-bordered cards |
| `--dark-bg` | `#0f0f0d` | Dashboard, score trend, graduation |
| `--dark-card` | `#1a1a18` | Card on dark |
| `--dark-border` | `#2c2c2a` | Hairline on dark |
| `--dark-text` | `#e8e6df` | Text on dark |
| `--dark-muted` | `#888780` | Meta on dark |

**Clay is not red.** Withdrawals are accountability, not alarm. `--red` is reserved for genuine system failure.

### Type

| Role | Family | Applied to |
|---|---|---|
| Serif | **Cormorant Garamond** | Scores, screen titles, emotional headlines, accountant quotes (italic) |
| Sans | **Jost** | All UI, body copy, labels, buttons |
| Mono | **DM Mono** | Point values, counts, codes, timestamps |

Playfair Display and DM Sans appear in existing files. Both are retired. Minimum body size 13px; minimum tap target 44px.

### Geometry

Card radius 14px · input radius 8px · pill/button radius 100px · large surface radius 20–22px · hairlines 0.5px.

---

## 3. Core loop

```
Log deposit → partner confirms → counted, score moves
            → partner says "didn't land" → held, needs a conversation, nothing counted

Log withdrawal → subject replies (accept / add context / dispute)
              → repair opened → repair sent → sits beside the withdrawal
```

### Deposit
The logger picks **what they did** (described in words, never priced), **how much it took** (Quick / Planned / Brave / Milestone), and writes a note in their own words that the partner will see. Point values and multipliers are never shown before the choice — the number appears once, after logging, as a consequence.

### Confirmation
The partner sees the act, the effort, and the note. Two equal actions: **Confirm** and **This didn't land**. No third "dismiss" path, no timer.

### "This didn't land"
The confirmer picks a reason from four (it happened but didn't feel like care / I remember it differently / something else was going on / I'd rather talk in person) and may add words. The logger's dashboard then shows the entry in a **needs a conversation** state — clay-bordered, still visible, nothing counted, closable only by one of them.

### Withdrawal
The logger names what happened and writes it in their own words. The subject is notified and gets three equal-weight replies: **That's fair** (opens repair), **There's more to it** (both versions stay attached), **That's not how it went** (held for conversation, not counted).

### Repair
Two parts: the part you can own, and what you'll do differently. Sent to the other person. Never erases the withdrawal.

---

## 4. Score & stages

The score summarises pattern, not worth. Copy must always frame it as such: "Your score reflects patterns, not a verdict."

**Inputs:** confirmed deposits weighted by love-language match and effort; withdrawals; repair speed (a same-day repair recovers most of a withdrawal); items left unresolved decay.

**Stages:** Growing → Steady → Recovering → Thriving. Stage change is earned by sustained behaviour, not by crossing a number — the graduation screen must name the behaviour that changed.

**Rules:**
- The score is never shown as a number until it is real. Loading shows a skeleton; failure shows an em dash and a retry, never `0`.
- Pending entries never move the score.
- A bought gift never scores more than something the person did themselves.
- The price of a gift never affects the score. A gift is a deposit only when the partner confirms it, like anything else.

---

## 5. Privacy model

| Data | Partner sees | Buddy sees | Supplier sees | Sponsor sees |
|---|---|---|---|---|
| Confirmed entries | Yes | No | No | No |
| Your note on a confirmed entry | Yes | No | No | No |
| Shared couple score | Yes | No | No | No |
| Current stage | Yes | Yes (state only) | No | No |
| Draft / unsent entries | No | No | No | No |
| Your accountant's messages and AI sessions | No | No | No | No |
| Your commitments and follow-ups | No | No | No | No |
| Quiz and profile answers | Profile only | No | No | No |
| Private game answers | Only after both finish | No | No | No |
| Giver profile and noticing notebook | No | No | No | No |
| Receiving profile | Only if you share it | No | No | No |
| Shopping helper chats | No | No | No | No |
| An order you place | No | No | Their own order only | No |
| Plan status | That the plan covers you both | No | No | Total codes redeemed, never who |

Buddy access is state only — thriving / drifting / recovering. Unpairing keeps both histories intact.

**AI services.** Text sent to the AI provider for the accountant or the shopping helper is covered by §9's privacy promise: no training, no retention, one person's data only. This is enforced where the context is built (server-side, under the asker's own token), not in the prompt.

---

## 6. Feature phases

Everything is in scope, phased. Each phase is shippable.

**P0 — Account & pairing.** Sign-up, login, onboarding (7 steps, fixed denominator), accountant selection, invite, pairing ceremony, consent screen.

**P1 — The core loop.** Log deposit, confirmation, after-log state, log withdrawal, withdrawal reply, "this didn't land" both halves, repair. Dashboard with score, one pending decision, ledger.

**P2 — The record.** Activity history with filters, score trend with annotated dips, stats, profile, settings, notification inbox.

**P3 — Progress & support.** Goals, buddy view and buddy consent controls, stage graduation.

**P4 — Solo mode.** Solo dashboard, weekly intention, solo scoring.

**P5 — Games.** Library, private pre-game answer flow, joint reveal. Two games exist; Love Language Challenge and Bucket List are unbuilt. Talking about giving (§10.4) runs on this engine.

**P6 — Concierge.** Giver profile, receiving profile, noticing tasks and notebook, talking-about-giving cards, shopping helper, hard days, explicit paid-placement marking, do-instead-of-buy option. (§10)

**P7 — The accountant.** Three writing styles across every accountant line; the AI accountant with guidance, options and words to use, accountability follow-ups and the safety path; fallback written notes for when the AI is unavailable; Nibble animation states and notification voice. (§9)

**P8 — Plans.** Free limits, the paid plan for two, sponsor codes, store billing. (§11)

---

## 7. Known gaps

Not designed anywhere as of this version:

1. Nibble animation spec — sneak, freeze, sulk states
2. Nibble notification design — his own lock-screen voice
3. Fallback accountant notes for when the AI is unavailable — in three styles, per personality
4. Hardware permission and GDPR consent screens
5. Push notification opt-in moment
6. Admin and moderation tooling
7. Singles-mode games
8. Love Language Challenge and Relationship Bucket List (stubs only)
9. AI provider choice — confirm no-training and zero-retention terms in writing before signing (§9)
10. Free limits and prices — set after measuring cost per AI session in testing (§11)
11. Outside review of the safety path by a domestic-violence organisation, and of the accountant's guidance and the giving cards by a licensed counsellor, before launch
12. Size of the noticing task library — enough for a year without repeats

Two proposed token additions, used in the designs and not yet in `tokens.css`: the **needs-a-conversation** badge (clay-p fill, clay text) and a neutral pending dot at `--muted`.

---

## 8. Copy voice

Plain, warm, unsentimental. Short sentences. Second person.

**Do:** "Nothing is counted until you say so." · "Patterns, not a verdict." · "Two people can both be telling the truth about the same week."

**Don't:** exclamation marks, streak language, "you're crushing it", emoji in interface, guilt framing, any copy that implies one partner is behind the other.

Every destructive or emotionally weighted action states its consequence in the same view as the button.

Copy never assumes the user's gender or their partner's.

### Writing styles

Each person picks how LuvBank talks to them. Every accountant line, written or AI, follows it. The content and every consequence stay the same; only the voice changes. Safety copy is identical in all three.

| Style | Shape | Example |
|---|---|---|
| Short and practical | One line, one thing to do | "Pick one thing for the weekend. Book it by Thursday." |
| Reflective | A question to think about, with room to write | "What would a good weekend look like for them, not for you?" |
| Encouraging | Warm and steady, then the step | "You're showing up. That counts. One plan for the weekend would carry it further." |

---

## 9. The accountant: guidance, not advice

Decided 4 December 2026. People already take relationship questions to general chatbots. The accountant should answer them better, because it knows this person's record, their goals and what they said they would do, and it learns more about them every day. It learns about that one person, never about everyone.

### 9.1 The line

- **Advice decides for the person.** "You should leave him." The accountant never does this.
- **Guidance helps the person decide.** What their record and goals show, the options and what each one takes, and the words to use if they choose one.

### 9.2 What it does

1. **Goes over the record with them.** Deposits against withdrawals over time, repairs made and repairs left open, which non-negotiables were crossed and how often. Facts from the record, with no verdict.
2. **Asks the questions a good counsellor would.** What would need to change? Have you told them plainly? What did they do afterwards? Is this new, or a pattern?
3. **Lays out the options, never ranked.** Work on one thing, with a 30-day plan. Ask for counselling. Take some space. End it. Each states what it would take.
4. **Words to use.** For whichever option the person chooses, it drafts the conversation in their style. They edit it. The app never sends it.
5. **Holds them accountable.** It remembers what they committed to, in weekly resets, plans and its own sessions, and follows up on actions and non-actions: repairs left open, withdrawals never replied to, check-ins skipped, a hard conversation drafted and never had. It names what they did well too. It never scolds.
6. **Afterwards.** If someone chooses to end it, it links to the breakup flow.

### 9.3 What it never does

- Hand down a verdict on the relationship or on the partner.
- Diagnose anyone, the partner included.
- Report on the user to anyone. Accountability stays between the person and their accountant.
- Treat the score as proof. Nothing counts until the partner confirms it, so a partner who won't own their withdrawals has a cleaner record than reality. Whenever it uses the ledger it says this, and it gives weight to the journal and crossed lines as well.
- Write a script for telling a partner they're leaving when there are any signs of danger.
- Open the shopping helper or talk about products.

### 9.4 Safety comes first

- The help-line check runs on every message before the AI sees it, and on every reply before the person sees it.
- **Self-harm signs:** the 988 card appears, the accountant stays with them, and no other guidance is given in that reply.
- **Signs of danger from a partner** (fear, threats, control) anywhere in the session or the record: the safety path. No script for telling the partner, because that moment is often the most dangerous. Instead: safety planning, the domestic violence hotline, and how to leave quietly. This is the one place the accountant gives direction.
- The safety path works on every plan, even when free sessions are used up.
- Once per session, in plain words, it says it isn't a therapist, and points to finding a counsellor when the pattern calls for it.

### 9.5 The privacy promise

This is a selling point, so it has to be literally true.

1. **No training.** The provider's business terms exclude training on what we send, with a zero-retention agreement on top. Confirm the current terms in writing before signing; record them in `decisions.md`.
2. **One person only.** The accountant's context is built server-side under the asker's own token, so the same row-level rules apply. It never reads the partner's private rows, drafts or sessions. Tested at the query layer.
3. **The person owns it.** Sessions are encrypted at rest, included in Export, deletable one at a time, and removed on account deletion.
4. **Ads never touch it.** Nothing said to the accountant selects an ad, and no ad appears on an accountant screen.
5. **Learning stays personal.** It learns about this person from their own record. Any pooled learning comes only from people who switch on "Help with research", with identifying details removed.
6. **Consent first.** Before the first session the person sees what is sent, to whom, and that it isn't kept or trained on.

---

## 10. The Concierge

Decided 4 December 2026. The Concierge helps someone give in a way that serves the relationship, not their own guess at what will make their partner happy. It covers products and services: a gift, an experience, a night off, help at home.

Many people give the same kind of thing again and again without noticing what their partner actually needs. So the Concierge starts with the giver, not the catalogue. It is built to feel personal, and it is never a shop window.

### 10.1 The giver profile

Asked on the first visit. One question per screen. Skip is always available. Directly under each question: "There's no wrong answer. This stays with you."

1. **How do you feel about giving gifts?** I enjoy it · It stresses me out · I'd rather do something than buy something · I don't think about it much
2. **Honestly, how good are you at it?** It usually lands · Hit and miss · I mostly guess · I don't know, I've never asked
3. **When do you usually buy?** Well ahead · The week of · The day before · After the day has passed
4. **How do you spend?** I tend to overspend · I'm careful · I'm never sure what's right · Money is tight, so I worry about it
5. **When you choose a gift, what are you mostly trying to do?** Show I was listening · Make them happy · Avoid getting it wrong · Make up for something
6. **Do you find yourself giving the same kinds of things?** Often · Sometimes · Rarely · I'm not sure
7. **Which do you enjoy more?** Giving · Receiving · Both · Neither, honestly
8. **When a gift or a day doesn't land, what do you usually do?** Talk about it · Go quiet · Try harder next time · Act like it was fine

Afterwards, a short reflection. No score, no label, no type. It shapes what the Concierge does:

| Answer | What the Concierge says or does |
|---|---|
| Make up for something | "A gift can say sorry. It can't do the repair for you." Links to the repair flow. |
| The day before, or after the day | Reminders two weeks before each date the person adds. |
| Giving the same things often | Flags a suggestion that's close to something given before. |
| Money is tight / never sure | "Small and specific usually lands better than big and general." Suggests a modest limit. |
| Avoid getting it wrong / I mostly guess | Leads with noticing tasks (§10.3) before products. |
| Act like it was fine / Go quiet | Suggests the talking-about-giving cards (§10.4). |

Retake any time from the Concierge.

### 10.2 The receiving profile

Each person can say how they like to receive. The giver sees it only if the receiver chooses to share it.

- Surprise me, or ask me first?
- Something to keep, something to use, or something to do together?
- Big once in a while, or small and often?
- A gift that meant a lot to you, and why (optional words)
- What makes a gift miss for you (optional words)
- **Hard days** (optional): dates that are difficult, such as the anniversary of a loss. On those days the Concierge suggests presence and comfort rather than products, and shows no promotions.

### 10.3 Notice, don't ask

Instead of "ask them what they want", one noticing task a week. Written in the person's style, skippable, no streaks, no counts.

- Notice one thing they reach for twice this week.
- Notice what they mention running out of.
- Notice what they talk about with their whole face.
- Notice what they pick up in a shop and put back.
- Notice what wears them out on a weekday.
- Notice how they unwind when nobody needs anything from them.

What they notice goes in a private notebook, and the shopping helper draws on it.

On the first task, stated plainly: "Noticing means paying attention, not checking up. Never their phone, their messages, their location or their spending." No task asks for those, and the shopping helper refuses requests that would.

### 10.4 Talking about giving

Conversation cards for two, run as a game on the P5 engine: each answers privately, then they reveal together. Each card also asks "What do you think they'll say?", so the reveal shows how well each has been noticing.

1. What's the best thing anyone ever gave you, and why did it matter?
2. How did your family do birthdays?
3. What does feeling remembered look like to you?
4. Is there something you've wanted for a long time and never said?
5. Do you actually like surprises?
6. When a gift or a day lets you down, what do you need from me?
7. How do you handle disappointment: talk it out, take space, or move on?
8. From what you've seen, how do I handle it?
9. How do you handle grief, and what helps on the hard days?
10. What's one thing I do that feels like a gift, even though it isn't one?

### 10.5 The shopping helper

An AI helper that lives only on the Concierge. The privacy promise in §9.5 applies in full.

**It can see:** the giver profile, the noticing notebook, the spending limit, upcoming dates, and whatever the partner chose to share (receiving profile, love language, liked items, wishlist).

**It never sees:** accountant sessions, the journal, drafts, private notes, or the partner's unshared answers. The accountant can't see shopping chats either.

**Rules:**

1. It can't be opened from an accountant session, and the accountant can't hand off to it.
2. The spending limit is set by the user, per occasion or per month. It never suggests anything above it.
3. Asked what's a good amount, it gives a typical range for the occasion and asks what feels comfortable. It never asks about income, and never suggests that spending more shows more love.
4. It never suggests credit, financing or buy-now-pay-later.
5. A gift isn't a repair. Asked "what will fix this", it says so kindly and offers the repair flow or the accountant.
6. It flags repeats: "You've given flowers the last three times. Want to try something different?"
7. It always offers at least one thing to do rather than buy.
8. Sponsored items are labelled, and payment never moves an item up the list.
9. It never buys anything. Every purchase is the person's own tap, on the seller's own checkout. The seller sees only their own order.
10. The help-line check runs on every message.
11. On a day marked hard, it suggests presence, not products.

---

## 11. Plans

Decided 4 December 2026. Free, paid, and sponsored.

### Never paid

Charging for these would break the product's promise, so they are free on every plan:

- The core loop: confirmations, the three replies, repairs
- Safety: help cards, safety check-ins, Quick exit, the app lock, the Safety page and help lines
- The disguised app icon, which is a safety feature
- Privacy controls: export, delete, unpair, and the breakup flow
- The accountant's safety path, even when free sessions are used up

### Free

- Everything above
- The accountant's written notes, plus a set number of AI sessions a month
- The dating and single chapters
- A selection of games
- The shopping helper, with a monthly limit
- May show ads, never on private screens (accountant, journal, Concierge profile and notebook, safety)

### Paid

One plan covers both partners while paired.

- Unlimited AI accountant, with memory of the whole history rather than recent months
- Accountability follow-ups
- Deeper record: trends over time and a yearly review
- All games, including talking about giving
- The engaged chapter's planning tools
- The shopping helper without limits, with occasion reminders
- No ads

### Sponsored

A church or organisation buys codes that give its members the paid plan for a set period. The sponsor sees only the total number of codes redeemed, and only once at least ten have been. It never sees who redeemed one, or anything about use.

### Billing rules

- When one partner pays, it never reveals what the other uses or says.
- After unpairing, both keep the paid plan to the end of the period.
- Reaching a free limit never ends a session part-way and never blocks the safety path.
- Limits and prices are set after measuring the cost per AI session in testing.
