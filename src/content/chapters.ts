// Chapters: what each one is, and what it opens.
export type Chapter = 'single' | 'dating' | 'together' | 'engaged' | 'married'
export const CHAPTERS: { key: Chapter; name: string; desc: string }[] = [
  { key: 'single', name: 'Single', desc: 'Know what you want. Weekly check-ins, a journal, and the Playbook.' },
  { key: 'dating', name: 'Dating', desc: 'Date notes, the peace check, and safety check-ins. All private.' },
  { key: 'together', name: 'Together', desc: 'A couple, dating or committed, both on LuvBank. The shared record opens: deposits, repairs, games, the Vault for two.' },
  { key: 'engaged', name: 'Engaged', desc: 'Next Chapter tools, the money talk, vows in private, premarital talks.' },
  { key: 'married', name: 'Married', desc: 'Anniversary rituals, the year in review, family planning add-ons.' },
]
export const MARRIED_OPENS: [string, string, string][] = [
  ['star', 'Anniversary rituals', 'Your year in the record, the moments you both confirmed, and one question for the year ahead.'],
  ['word', 'Everything from engaged stays open', 'Money Talks, family and boundaries, and the rest, for as long as you want them.'],
]
export const ENGAGED_OPENS: [string, string, string][] = [
  ['word', 'Premarital conversations', 'Twelve talks to have before the day, private then revealed.'],
  ['coin', 'Money Talks', 'Accounts, debts and goals, talked through at your pace.'],
  ['book', 'Vows, in private', 'Write yours alone. Read them together when you choose.'],
  ['cal', 'Wedding without the stress', 'One shared list, nobody keeping score.'],
  ['people', 'Family and boundaries', 'What we’ll say yes to, and how we say no together.'],
]

export type Style = 'practical' | 'reflective' | 'encouraging'
export const STYLES: { value: Style; title: string; meta: string }[] = [
  { value: 'practical', title: 'Short and practical', meta: 'Short, with one thing to do. “Quiet week. Today: one thing for them, under five minutes.”' },
  { value: 'reflective', title: 'Reflective', meta: 'A question to think about. “What’s been taking up the room this week?”' },
  { value: 'encouraging', title: 'Encouraging', meta: 'Warm and steady. “A quiet week isn’t a failing one. One small thing restarts it.”' },
]

export const FIT = ['Kind', 'Curious', 'Clear about intentions', 'Asked about me', 'Rushed things', 'Talked over me', 'Made me laugh', 'Respected my pace']
export const JOURNAL_PROMPTS = ['What did you like about who you were today?', 'What are you hoping for that you haven’t said out loud?',
  'Where did you bend a rule you set for yourself?', 'What felt easy this week?', 'Who made you feel more like yourself lately?',
  'What would you tell a friend in your shoes?', 'What are you ready for, and what aren’t you ready for yet?']
export const prompt = (offset = 0) => JOURNAL_PROMPTS[(Math.floor(Date.now() / 864e5) + offset) % JOURNAL_PROMPTS.length]

export const STEPS = ['Moving in', 'Engaged', 'Married', 'Kids', 'A move', 'Career change']
export const READINESS: { group: string; q: string; key: string }[] = [
  { group: 'Practical', key: 'money', q: 'We’ve talked about money honestly' },
  { group: 'Practical', key: 'home', q: 'We know where we’d live, and when' },
  { group: 'Between us', key: 'values', q: 'We agree on kids, faith and family' },
  { group: 'Between us', key: 'conflict', q: 'We can disagree and still feel like a team' },
  { group: 'Me', key: 'person', q: 'I’m sure about the person' },
  { group: 'Me', key: 'step', q: 'I feel ready for the step itself' },
]
export const PROPOSAL_ITEMS: [string, string][] = [
  ['budget', 'Ring budget set'], ['size', 'Ring size, quietly found'], ['family', 'Talked to family first'],
  ['place', 'The place chosen'], ['backup', 'A backup if the weather turns'], ['photo', 'Photographer, or a friend with a good camera'], ['after', 'Plans for right after'],
]

/** `for`: which chapters a read is shown in. Personal paths (single, dating, starting again) never see couple reads. */
export type Read = { id: string; title: string; meta: string; body: string[]; try: string; for: Chapter[] }
const COUPLE: Chapter[] = ['together', 'engaged', 'married']
export const PLAYBOOK: Read[] = [
  { id: 'apologise', for: COUPLE, title: 'Apologize in three sentences', meta: 'What happened, what you own, what changes',
    body: ['Say what happened, plainly. “I snapped at you when you asked about dinner.”', 'Own your part without a “but”. “That wasn’t fair to you.”', 'Say what you’ll do differently. “Next time I’ll tell you I need ten minutes.”'],
    try: 'Use it for something small this week, so it’s familiar when it matters.' },
  { id: 'upset', for: COUPLE, title: 'When they’re upset and you don’t know why', meta: 'Ask, then listen to the end',
    body: ['Don’t guess, and don’t fix yet. Ask: “Do you want me to listen, or help?”', 'Let them finish. Then say back what you heard in one sentence.', 'Ask: “Is there more?” There usually is.'],
    try: 'Next time, wait until they’ve finished before you say anything about a solution.' },
  { id: 'where', for: ['dating'], title: 'Ask where this is going, without an ultimatum', meta: 'Clear and warm',
    body: ['Pick a calm moment, not right after a hard one.', 'Lead with what you like: “I’m really enjoying this.”', 'Then ask: “How do you see it?” and let them answer without rushing.'],
    try: 'Write the first sentence in your journal before you say it.' },
  { id: 'money', for: COUPLE, title: 'Start the money talk', meta: 'Before it starts you',
    body: ['Begin with how money felt growing up, not with numbers.', 'Share one worry and one hope each.', 'Pick one small thing to decide together, like a monthly date budget.'],
    try: 'Open Money Talks in the Vault and answer this week’s question.' },
  { id: 'load', for: COUPLE, title: 'Share the mental load', meta: 'Who notices what needs doing, not just who does it',
    body: ['List the things one person always remembers: birthdays, appointments, groceries running low.', 'Hand over whole jobs, including the noticing, not just the tasks.', 'Check in after two weeks, without keeping score.'],
    try: 'Take one whole job off your partner’s list this week, start to finish.' },
  { id: 'self', for: ['dating', ...COUPLE], title: 'Am I losing myself in this?', meta: 'Keeping your friends, your plans, your voice',
    body: ['Notice what you’ve stopped doing since this started. Friends, hobbies, quiet time.', 'Keep one plan a week that’s only yours.', 'Say what you want out loud, even when it’s small.'],
    try: 'Put one plan with a friend on the calendar this week.' },
  { id: 'cold', for: ['together', 'engaged'], title: 'Cold feet, or a real signal?', meta: 'Nerves about the step, or doubts about the person',
    body: ['Nerves are usually about the step: “Can I do this?”', 'Signals are usually about the person: “Can I trust them?”', 'If it’s the person, talk to someone you trust, or a counselor, before you decide.'],
    try: 'Write both lists in Next chapter. Which one is longer?' },
  { id: 'ringsize', for: ['together', 'engaged'], title: 'Find a ring size without asking', meta: 'Two minutes',
    body: ['Borrow a ring they wear on that finger and trace the inside on paper.', 'Ask a close friend or family member who can keep a secret.', 'Most jewelers resize for free, so close is good enough.'],
    try: 'Tick it off in your proposal plan.' },
]

PLAYBOOK.splice(2, 0,
  { id: 'know', for: ['dating'], title: 'Know what you want before the first date', meta: 'Three lines, written calm',
    body: ['Write one thing you want, one thing you won’t accept, and the pace that feels right.', 'Keep each one short enough to remember at the table.', 'Read them before you go. Not to judge the person, just to stay yourself.'],
    try: 'Open your list and check it still sounds like you.' },
  { id: 'again', for: ['single', 'dating'], title: 'Dating again after a divorce or a breakup', meta: 'Your pace, not the calendar’s',
    body: ['There’s no right amount of time. Ready is when you’re curious about someone, not running from something.', 'Notice if you’re looking for the opposite of your ex. That’s still being led by them.', 'If you have kids, you decide when anyone meets them. Months is normal. “Not yet” is a full answer.'],
    try: 'Write one thing you want to do differently this time.' },
)

// Single, and not dating right now: reads about your own life, not about a partner.
PLAYBOOK.push(
  { id: 'company', for: ['single'], title: 'Good company with yourself', meta: 'A night that’s only yours, on purpose',
    body: ['Pick one evening this week and plan it the way you’d plan it for someone you like.', 'Do one thing you’d usually wait to do with someone else: the film, the restaurant, the walk.', 'Notice what you enjoyed. That’s worth knowing about yourself.'],
    try: 'Write one line in your journal about how it felt.' },
  { id: 'friends', for: ['single'], title: 'Keep a friendship from drifting', meta: 'One message is enough to start',
    body: ['Think of a friend you’ve meant to call for a while.', 'Send something specific: “I walked past that café and thought of you.”', 'Suggest one plan with a day attached, not “we should catch up”.'],
    try: 'Send that message today.' },
  { id: 'want', for: ['single'], title: 'Know what you want, whenever you’re ready', meta: 'Three lines, written calm',
    body: ['Write one thing you want in your life this year, with or without anyone.', 'Write one thing you won’t settle for, in friends, work or love.', 'Read it on a Sunday. Change it whenever it stops sounding like you.'],
    try: 'Open your list and write the first line.' },
)

export const MISSIONS: Record<string, string[]> = {
  together: ['Plan Saturday morning. Book it by Thursday.', 'Ask one question about their day, and listen to the end.', 'Take one whole job off their list.', 'Say one specific thing you appreciate, out loud.'],
  dating: ['Say “Let me check my week” before saying yes to a plan.', 'Reread your list before your next date.', 'Keep one plan this week that’s only yours.'],
  single: ['Write down one thing you want this year.', 'Spend an evening doing something you love, alone.', 'Tell a friend one thing you want this year, out loud.'],
}
export const readsFor = (ch: Chapter, path?: string | null) => PLAYBOOK.filter(r => r.for.includes(ch) && (r.id !== 'again' || path === 'again'))
export const mission = (chapter: string) => { const l = MISSIONS[chapter] ?? MISSIONS.together; return l[Math.floor(Date.now() / (7 * 864e5)) % l.length] }

/** Onboarding goals, by where someone is. Couples keep the original list. */
export const HOPES_SINGLE = ['Knowing what I want', 'Feeling like myself', 'Building habits I’m proud of', 'Making time for my friends', 'Being kinder to myself', 'Just curious']
export const HOPES_PERSONAL = ['Knowing what I want', 'Knowing where I stand', 'Noticing patterns in who I choose', 'Dating at my own pace', 'Feeling like myself', 'Just curious']
export const HOPES_AGAIN = ['Starting over at my own pace', 'Not repeating what went wrong', 'Fitting dating around my kids', 'Knowing what I want now', 'Feeling like myself again', 'Just curious']
/** Personal paths: no partner in the app, and none assumed in the copy. */
export const PERSONAL = ['single', 'dating', 'again']
export const isPersonal = (p?: string | null) => !!p && PERSONAL.includes(p)
export const PATHS: { value: string; title: string; meta: string }[] = [
  { value: 'single', title: 'Single', meta: 'Getting clear on what I want before anyone else.' },
  { value: 'dating', title: 'Dating', meta: 'Seeing someone, or a few people. Nothing official yet.' },
  { value: 'again', title: 'Starting again', meta: 'After a divorce or a breakup. Dating tools, at my pace.' },
  { value: 'solo', title: 'In a relationship, using it alone', meta: 'My partner isn’t on LuvBank, or isn’t here yet.' },
]
