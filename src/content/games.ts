import { GIVING_CARDS } from '../concierge/packs/gifts'
// Game definitions. Questions written for LuvBank (original content).
// {p} is replaced with the partner's name.
export type Step =
  | { id: string; kind: 'one'; prompt: string; sub?: string; options: string[]; guessOf?: string; label: string }
  | { id: string; kind: 'many'; prompt: string; sub?: string; options: string[]; max: number; guessOf?: string; label: string }
  | { id: string; kind: 'text'; prompt: string; sub?: string; placeholder?: string; optional?: boolean; label: string; why?: string; guessOf?: string }
  | { id: string; kind: 'odds'; prompt: string; options: [string, string]; label: string }
  | { id: string; kind: 'list'; prompt: string; sub?: string; label: string }

export type Sealed = {
  key: string; mode: 'sealed'; name: string; tagline: string; intro: { title: string; body: string; bullets: string[]; time: string }
  steps: Step[]; bridge?: string; after?: 'goodtime_card' | 'pause_card' | 'repair_kit' | 'goal' | 'bucket'; accountant?: string
}
export type Special = { key: string; mode: 'special'; name: string; tagline: string }
export type Game = Sealed | Special

const BIDS = ['“Look at this” · sending a link or photo', 'Telling you about my day', 'A touch in passing', 'Sitting close', 'A kind word or compliment', 'Asking for a hand', 'Bringing you something small', 'A sigh or a look']
const WHEN = ['Morning', 'Midday', 'After work, once I’ve settled', 'Evening, after things quiet down', 'Weekends']
const WHERE = ['On a walk', 'Over coffee or a meal', 'On the sofa, side by side', 'In the car', 'In writing first, then in person']
const OPEN = ['“Can we take a walk later?”', '“I love you, and I want to talk something through.”', '“Is now a good time, or later tonight?”', '“Something’s on my mind. No rush.”']
const SOFTEN = ['“I’m on your side.”', '“You’re right about that part.”', '“I’m sorry. Let me try again.”', '“Let’s sit down together.”', 'A short break, then back', 'Reaching for my hand', 'A hug, if I’m open to it', '“Let me handle that for now.”', 'A small peace offering, like tea or a snack', 'A gentle joke or inside reference']
const FLOOD = ['Some space alone', 'A quiet walk', 'A hand on my back, if I reach for it', 'Hearing “we’re okay” before the pause', 'A glass of water, or one task off my plate', 'A small comfort thing']
const CONFLICT = ['To talk it out right away', 'Some time before I can talk', 'To go quiet and think', 'To be heard, before any fixing']

export const GAMES: Record<string, Game> = {
  state_of_us: { key: 'state_of_us', mode: 'sealed', name: 'State of Us', tagline: 'Three questions about this month, answered privately, read together.',
    intro: { title: 'This month, between us', body: 'Three questions, answered privately. You read them together once you’ve both finished.', bullets: [], time: 'About 5 minutes.' },
    steps: [
      { id: 'well', kind: 'text', prompt: 'What went well between us this month?', label: 'What went well' },
      { id: 'hard', kind: 'text', prompt: 'What felt hard?', optional: true, sub: 'You can skip this one.', label: 'What felt hard' },
      { id: 'more', kind: 'text', prompt: 'One thing I’d love more of', label: 'What you each want more of' },
    ], after: 'goal' },
  bid: { key: 'bid', mode: 'sealed', name: 'Bid Spotter', tagline: 'Turning toward each other’s small bids',
    intro: { title: 'How do you reach for each other?', body: 'A bid is a small reach for connection: a look, a link, a story about your day. This game helps you notice them.',
      bullets: ['Say how you most often reach for {p}.', 'Guess how {p} most often reaches for you.', 'When you’ve both finished, see each other’s answers side by side.'], time: 'About 5 minutes.' },
    steps: [
      { id: 'self', kind: 'one', prompt: 'How do you most often reach for {p}?', options: BIDS, label: 'reaches for you with' },
      { id: 'guess', kind: 'one', prompt: 'How do you think {p} most often reaches for you?', options: BIDS, guessOf: 'self', label: 'reaches for you with' },
    ], bridge: 'When you’re in the middle of something, a small turn toward {p}’s bid says “I noticed.”' },
  rewrite: { key: 'rewrite', mode: 'special', name: 'Rewrite Room', tagline: 'Complaining without criticizing' },
  good_time: { key: 'good_time', mode: 'sealed', name: 'Good Time to Talk', tagline: 'Starting hard conversations gently',
    intro: { title: 'When is a good time to talk?', body: 'Three questions about how you each like hard conversations to start. Then you build one card together.',
      bullets: ['Answer for yourself: when, where, how to open.', 'Guess {p}’s answers.', 'See both side by side, then save one card together.'], time: 'About 5 minutes.' },
    steps: [
      { id: 'when', kind: 'one', prompt: 'When are you most open to a hard conversation?', options: WHEN, label: 'When' },
      { id: 'where', kind: 'one', prompt: 'Where do hard conversations go best for you?', options: WHERE, label: 'Where' },
      { id: 'open', kind: 'one', prompt: 'How would you like it opened?', options: OPEN, label: 'How to open' },
      { id: 'g_when', kind: 'one', prompt: 'When do you think {p} is most open?', options: WHEN, guessOf: 'when', label: 'When' },
      { id: 'g_where', kind: 'one', prompt: 'Where do you think it goes best for {p}?', options: WHERE, guessOf: 'where', label: 'Where' },
      { id: 'g_open', kind: 'one', prompt: 'How would {p} like it opened?', options: OPEN, guessOf: 'open', label: 'How to open' },
    ], after: 'goodtime_card', bridge: 'Starting the way {p} likes already says “I want to talk, kindly.”' },
  say_back: { key: 'say_back', mode: 'special', name: 'Say It Back', tagline: 'Reflecting before responding' },
  pause_plan: { key: 'pause_plan', mode: 'sealed', name: 'Our Pause Plan', tagline: 'Pausing when flooded, and your conflict styles',
    intro: { title: 'A plan for when it gets too hot', body: 'When an argument floods you, a short pause helps. You each say what helps you, then agree on a signal and how to come back.',
      bullets: ['Say what helps you when you’re flooded.', 'See each other’s answers.', 'Agree on a signal, how long, and who restarts.'], time: 'About 5 minutes.' },
    steps: [
      { id: 'helps', kind: 'many', max: 2, prompt: 'When you’re flooded, what helps?', sub: 'Pick up to two.', options: FLOOD, label: 'needs' },
      { id: 'not', kind: 'text', prompt: 'And what doesn’t help?', optional: true, label: 'What doesn’t help' },
      { id: 'style', kind: 'one', prompt: 'When you disagree, what do you usually need first?', options: CONFLICT, label: 'needs first' },
      { id: 'g_style', kind: 'one', prompt: 'And what do you think {p} needs first?', options: CONFLICT, guessOf: 'style', label: 'needs first' },
    ], after: 'pause_card', accountant: 'pine', bridge: 'A pause with a clear “we’ll come back” gives you both what you need.' },
  repair_kit: { key: 'repair_kit', mode: 'sealed', name: 'Repair Kit', tagline: 'Making and accepting repairs',
    intro: { title: 'What helps you soften?', body: 'In the middle of a disagreement, small things can turn it around. Find out which ones work for each of you, then keep them in a shared kit.',
      bullets: ['Pick what helps you soften.', 'Guess what helps {p}.', 'See both, then save your kit together.'], time: 'About 5 minutes.' },
    steps: [
      { id: 'self', kind: 'many', max: 3, prompt: 'In the middle of a disagreement, what helps you soften?', sub: 'Pick up to three.', options: SOFTEN, label: 'What helps' },
      { id: 'guess', kind: 'many', max: 3, prompt: 'What do you think helps {p} soften?', sub: 'Pick up to three.', options: SOFTEN, guessOf: 'self', label: 'What helps' },
    ], after: 'repair_kit' },
  ask: { key: 'ask', mode: 'special', name: 'The Specific Ask', tagline: 'Saying exactly what you need' },
  weather: { key: 'weather', mode: 'special', name: 'Weather Report', tagline: 'Checking in regularly' },
  caught: { key: 'caught', mode: 'special', name: 'Caught You', tagline: 'Saying appreciation out loud' },
  map: { key: 'map', mode: 'sealed', name: 'Update My Map', tagline: 'Staying curious, plus How Well Do You Know Me',
    intro: { title: 'How well do you know me?', body: 'Five quick questions. Answer for yourself, then guess {p}. There’s no score at the end, just what’s new to each of you.',
      bullets: ['Answer five questions about you.', 'Guess {p}’s answers.', 'See the “same page” and the “new to me”.'], time: 'About 6 minutes.' },
    steps: [
      { id: 'weekend', kind: 'one', prompt: 'Your ideal weekend?', options: ['Out and about, plans every day', 'A slow morning, then something new', 'Home, with nothing planned', 'A mix, decided on the day'], label: 'Ideal weekend' },
      { id: 'morning', kind: 'one', prompt: 'Mornings are best when…', options: ['Quiet, coffee first', 'Moving, straight out the door', 'Slow, with company', 'Whatever, I’m not a morning person'], label: 'Mornings' },
      { id: 'home', kind: 'one', prompt: 'What does “home” mean to you?', options: ['A place', 'The people in it', 'Quiet and rest', 'Somewhere I can be myself'], label: 'What “home” means' },
      { id: 'decide', kind: 'one', prompt: 'Big decisions: how do you like to make them?', options: ['Talk it through right away', 'Sleep on it, then talk', 'Research first', 'Go with my gut'], label: 'Big decisions' },
      { id: 'recharge', kind: 'one', prompt: 'After a hard day, you recharge by…', options: ['Time alone', 'Time with you', 'Doing something active', 'Something comforting on the sofa'], label: 'Recharging' },
      { id: 'g_weekend', kind: 'one', prompt: 'What’s {p}’s ideal weekend?', options: ['Out and about, plans every day', 'A slow morning, then something new', 'Home, with nothing planned', 'A mix, decided on the day'], guessOf: 'weekend', label: 'Ideal weekend' },
      { id: 'g_morning', kind: 'one', prompt: 'For {p}, mornings are best when…', options: ['Quiet, coffee first', 'Moving, straight out the door', 'Slow, with company', 'Whatever, I’m not a morning person'], guessOf: 'morning', label: 'Mornings' },
      { id: 'g_home', kind: 'one', prompt: 'What does “home” mean to {p}?', options: ['A place', 'The people in it', 'Quiet and rest', 'Somewhere I can be myself'], guessOf: 'home', label: 'What “home” means' },
      { id: 'g_decide', kind: 'one', prompt: 'How does {p} like to make big decisions?', options: ['Talk it through right away', 'Sleep on it, then talk', 'Research first', 'Go with my gut'], guessOf: 'decide', label: 'Big decisions' },
      { id: 'g_recharge', kind: 'one', prompt: 'After a hard day, {p} recharges by…', options: ['Time alone', 'Time with you', 'Doing something active', 'Something comforting on the sofa'], guessOf: 'recharge', label: 'Recharging' },
    ], bridge: 'The “new to me” ones are the good part. Ask {p} about one this week.' },
  future: { key: 'future', mode: 'sealed', name: 'Future Vision', tagline: 'Six big topics, side by side',
    intro: { title: 'Where are we heading?', body: 'Six big topics. Write privately, then read each other’s side by side. Skip any topic; skipping is never shown to {p} as a gap.',
      bullets: ['Marriage & commitment', 'Children & family (optional)', 'Where we live & how', 'Travel & adventure', 'Money & how we handle it', 'Closeness & intimacy (optional)'], time: 'About 5 minutes a topic.' },
    steps: [
      { id: 'commit', kind: 'text', optional: true, prompt: 'What does commitment look like for us, five years from now?', label: 'Marriage & commitment' },
      { id: 'family', kind: 'text', optional: true, prompt: 'How do you picture family in our future?', label: 'Children & family' },
      { id: 'live', kind: 'text', optional: true, prompt: 'Where, and how, would you love us to live?', label: 'Where we live & how' },
      { id: 'travel', kind: 'text', optional: true, prompt: 'What adventure do you hope we take?', label: 'Travel & adventure' },
      { id: 'money', kind: 'text', optional: true, prompt: 'How do you want us to handle money, say five years from now?', label: 'Money & how we handle it',
        why: 'Money often carries more feeling than it looks like. Knowing how each of you thinks about it early makes the hard talks easier.' },
      { id: 'close', kind: 'text', optional: true, prompt: 'What would help us feel closer over the years?', label: 'Closeness & intimacy' },
    ], after: 'goal' },
  odds: { key: 'odds', mode: 'sealed', name: 'Odds', tagline: 'Five money questions',
    intro: { title: 'Five questions about money', body: 'Answer each one for yourself, then guess what {p} said, and how sure you are.',
      bullets: ['Your answers are sealed until {p} has finished.', 'Say how sure you are: 50% is a coin flip, 95% is very sure.', 'They open together. No points, no winner.'], time: 'About four minutes.' },
    steps: [
      { id: 'big', kind: 'odds', prompt: 'A big purchase: talk first, or just tell each other after?', options: ['Talk first', 'Tell after'], label: 'Big purchases' },
      { id: 'bills', kind: 'odds', prompt: 'Shared bills: split exactly, or pool it and stop counting?', options: ['Split exactly', 'Pool it'], label: 'Shared bills' },
      { id: 'save', kind: 'odds', prompt: 'A surprise bonus: save it, or enjoy it?', options: ['Save it', 'Enjoy it'], label: 'A surprise bonus' },
      { id: 'gifts', kind: 'odds', prompt: 'Birthday gifts: a set budget, or no limit?', options: ['A set budget', 'No limit'], label: 'Gifts' },
      { id: 'talk', kind: 'odds', prompt: 'Money talks: a regular check-in, or as things come up?', options: ['Regular check-in', 'As things come up'], label: 'Money talks' },
    ], accountant: 'fox' },
  q36: { key: 'q36', mode: 'special', name: '36 Questions', tagline: 'Getting closer, one evening at a time' },
  bucket: { key: 'bucket', mode: 'sealed', name: 'Bucket List', tagline: 'Big things to do together',
    intro: { title: 'Your bucket list', body: 'Write the big things you’d love to do together. {p} is writing theirs. You’ll see where they overlap.', bullets: [], time: 'As long as you like.' },
    steps: [{ id: 'list', kind: 'list', prompt: 'Big things you’d love to do together', sub: 'One per line.', label: 'Your list' }], after: 'bucket' },
  llc: { key: 'llc', mode: 'special', name: 'Love Language Challenge', tagline: 'A week of each other’s language' },
}

const deck = (key: string, name: string, cards: string[], first: number): Sealed => ({
  key, mode: 'sealed', name, tagline: 'Five cards on gifts, letdowns and hard days. Answer, guess theirs, then reveal.',
  intro: { title: name, body: 'Five cards about giving and receiving. For each one, you answer for yourself and guess what {p} will say. You read them together once you’ve both finished.',
    bullets: ['Answer for yourself.', 'Guess what {p} will say.', 'Skip any card, no reason needed. A card either of you skips isn’t shown at the reveal.'], time: 'About 10 minutes.' },
  steps: cards.flatMap((c, i) => [
    { id: `c${first + i}`, kind: 'text' as const, prompt: c, optional: true, label: c },
    { id: `g${first + i}`, kind: 'text' as const, prompt: 'What do you think {p} will say?', sub: `To: “${c}”`, optional: true, label: c, guessOf: `c${first + i}` },
  ]),
  bridge: 'What you guessed wrong is the useful part. It’s what to notice next.',
})
export const GIVING_GAMES = { giving: deck('giving', 'Talking about giving', GIVING_CARDS.slice(0, 5), 1), giving_2: deck('giving_2', 'Talking about giving, part two', GIVING_CARDS.slice(5), 6) }
Object.assign(GAMES, GIVING_GAMES)
export const LIBRARY = ['bid', 'rewrite', 'good_time', 'say_back', 'pause_plan', 'repair_kit', 'ask', 'weather', 'caught', 'map']
export const MORE = ['giving', 'giving_2', 'future', 'odds', 'q36', 'bucket', 'llc']

export const SAY_BACK: Record<1 | 2 | 3, string[]> = {
  1: ['The best part of your week so far', 'Something small that made you smile', 'A place you’d love to go back to', 'What you’re looking forward to'],
  2: ['Something you’ve been carrying lately', 'A time this month you felt really seen', 'Something you wish I asked about more', 'A worry you haven’t said out loud'],
  3: ['Something from your childhood that still shapes you', 'A moment you felt far from me, and why', 'What you need most from me this year', 'A fear about our future'],
}
export const SAY_BACK_CARE = ['Stay here with me a few more minutes', 'Say something kind about what I shared', 'Hold my hand for a bit', 'Take one thing off my plate tonight', 'Make me a cup of something warm']

export const Q36: string[][] = [
  ['If you could have dinner with anyone, who would it be?', 'What would make today feel like a great day?', 'What’s a song you never skip?', 'When did you last laugh until it hurt?',
   'What’s your favorite way to spend a rainy afternoon?', 'If you could master one skill overnight, what would it be?', 'What’s a small luxury you love?', 'What did you want to be when you were ten?',
   'What’s the best meal you’ve ever had?', 'Which season feels most like you?', 'What’s something you’re weirdly good at?', 'What’s a memory from this year you want to keep?'],
  ['What’s a small habit of mine you secretly like?', 'When do you feel most like yourself with me?', 'What’s something you’re proud of that you rarely mention?', 'What’s a kindness from a stranger you still remember?',
   'What does a perfect ordinary Tuesday look like for us?', 'What’s something you’ve changed your mind about?', 'Who taught you the most about love?', 'What’s a dream you haven’t told many people?',
   'What makes you feel cared for on a hard day?', 'What’s a tradition you’d love us to start?', 'When did you first feel at home with me?', 'What do you hope people say about us?'],
  ['What’s something you’ve never quite said to me?', 'What do you most want me to understand about you?', 'When have you felt most alone, and what helped?', 'What’s a fear you carry about getting older?',
   'What would you like to forgive yourself for?', 'What part of your past still asks for attention?', 'How do you know when I’m really listening?', 'What do you need more of from me, honestly?',
   'What’s a moment you were proud of me?', 'What do you want our next five years to feel like?', 'What’s one thing you’d change about how we argue?', 'What do you love about us that you’d never want to lose?'],
]

export const REWRITE: { topic: string; who: string; line: string; example: string }[] = [
  { topic: 'Phones', who: 'Lee', line: '“You’re always on your phone. You clearly don’t care about talking to me.”', example: 'I miss talking with you at night. Could we put phones away after dinner?' },
  { topic: 'Chores', who: 'Dana', line: '“I do everything around here. You never lift a finger.”', example: 'I’m stretched thin this week. Could you take the dishes on Tuesday and Thursday?' },
  { topic: 'Plans', who: 'Lee', line: '“You made plans again without asking me. Typical.”', example: 'I felt left out of Saturday’s plan. Can we decide weekends together?' },
  { topic: 'Lateness', who: 'Dana', line: '“You’re late every single time. You don’t respect my time.”', example: 'I felt anxious waiting. Could you text me if you’re running late?' },
  { topic: 'Listening', who: 'Lee', line: '“You never listen. Why do I even bother?”', example: 'I’d love your full attention for a few minutes. Is now a good time?' },
]

export const WEATHER = [['Clear', 'sun'], ['Partly cloudy', 'sun'], ['Foggy', 'pause'], ['Rainy', 'leaf'], ['Stormy', 'spark']] as const
export const WEATHER_REPLIES = ['Want to talk tonight?', 'I’ll handle dinner.', 'Thinking of you.']

export const LLC_TRIES: Record<string, string[]> = {
  time: ['A walk after work, just you two', 'Phones down at dinner, stay a little longer', 'Coffee before work, no rush', 'Ask about their day and really listen', 'Cook something together', 'Ten minutes on the sofa, no screens', 'Plan a small outing for the weekend'],
  words: ['Say one specific thing you appreciate', 'Leave a note where they’ll find it', 'Text them something you admire', 'Tell them you’re proud of them, and why', 'Thank them for something they did this week', 'Say “I love you” at an unexpected moment', 'Write down three things you love about them'],
  acts: ['Take one chore off their list', 'Make their coffee or tea', 'Fill the car or charge their phone', 'Handle dinner tonight', 'Fix the small thing they mentioned', 'Pack their bag or lunch', 'Run an errand for them'],
  touch: ['A long hug when they get home', 'Hold hands on a walk', 'Sit close on the sofa', 'A hand on their back in passing', 'A shoulder rub after a long day', 'Fall asleep close', 'A kiss goodbye that lasts a second longer'],
  gifts: ['Bring home their favorite snack', 'Pick a flower on your walk', 'Print a photo of you two', 'A small “thought of you” from the shop', 'Make them a playlist', 'Wrap something tiny for no reason', 'Write a card'],
}
