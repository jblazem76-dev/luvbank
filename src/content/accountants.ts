// Starter library: each accountant speaks only to its owner, in the owner's chosen style. The AI accountant (spec §9) builds on this.
export const ACCOUNTANTS = {
  fox:   { name: 'Fox',   style: 'Sharp, witty, gently direct' },
  bear:  { name: 'Bear',  style: 'Steady, protective, warm' },
  otter: { name: 'Otter', style: 'Playful and encouraging' },
  owl:   { name: 'Owl',   style: 'Thoughtful and patient' },
  deer:  { name: 'Deer',  style: 'Gentle and attentive' },
  lion:  { name: 'Lion',  style: 'A kind, confident coach' },
  peach: { name: 'Peach', style: 'Soft and nurturing' },
  pine:  { name: 'Pine',  style: 'Calm and grounded' },
} as const
export type AccountantKey = keyof typeof ACCOUNTANTS

export const SIGNATURE: Record<AccountantKey, string> = {
  fox: '“I’ll point out the clever little things you do. And the ones you skip.”',
  bear: '“I’ll keep watch over the good stuff, so it doesn’t get lost.”',
  otter: '“Let’s make noticing the good stuff the fun part of the day.”',
  owl: '“I’ll keep an eye on the small things. They tend to be the big things.”',
  deer: '“I’ll notice the quiet moments with you.”',
  lion: '“You’ve got this. I’ll tell you when you’re doing it well.”',
  peach: '“I’m here to be soft with you, especially on hard days.”',
  pine: '“Slow and steady. I’ll help you see the long view.”',
}

import type { Style } from './chapters'
export type Tails = Record<Style, string>

/** The person's style shapes every accountant line: same content, different voice. Safety lines never take a tail. */
export function styled(base: string, style: Style | undefined, tails?: Tails): string {
  return tails ? `${base} ${tails[style ?? 'practical']}` : base
}

type Ctx = { partner: string; week: number; partnerTop: string; pendingNamed?: boolean; namedByMe?: boolean; stage?: string; style?: Style }

const TAILS: Record<'week' | 'quiet' | 'named' | 'mine' | 'recovering', (c: Ctx) => Tails> = {
  week: c => ({ practical: `Next: one more bit of ${c.partnerTop} before Sunday.`, reflective: `What did ${c.partner} seem to enjoy most this week?`, encouraging: 'That’s a good week. Keep it going.' }),
  quiet: c => ({ practical: `Today: one thing for ${c.partner}, under five minutes.`, reflective: 'What’s been taking up the room this week?', encouraging: 'A quiet week isn’t a failing one. One small thing restarts it.' }),
  named: () => ({ practical: 'Open it and pick one of the three replies today.', reflective: 'What part of it might be true, even if not all of it?', encouraging: 'Answering is the hard part, and it’s smaller than it feels.' }),
  mine: c => ({ practical: 'Give it a day before you follow up.', reflective: `What would a good answer from ${c.partner} sound like?`, encouraging: 'Saying it was the hard part. It’s done.' }),
  recovering: c => ({ practical: 'Pick the oldest open withdrawal and repair that one first.', reflective: `Which repair would mean the most to ${c.partner} right now?`, encouraging: 'Recovering is a stage, not a sentence. You’re in it together.' }),
}

const LINES: Record<AccountantKey, Record<string, (c: Ctx) => string>> = {
  fox: {
    week: c => c.week ? `${c.week} confirmed this week. ${c.partner} keeps lighting up at ${c.partnerTop}. Noted.` : `Quiet week. One specific sentence to ${c.partner} would change that.`,
    named: c => `${c.partner} named something. You don’t have to agree to answer. You just have to answer.`,
    mine: c => `You said it out loud. Now give ${c.partner} a little room.`,
    recovering: () => 'Repairs beat speeches. Short, specific, owned.',
  },
  bear: {
    week: c => c.week ? `${c.week} good things, both of you agreed. I’ve got them safe.` : `Nothing new this week. That’s alright. Start small with ${c.partner}.`,
    named: c => `Something from ${c.partner} is waiting. Take a breath first. You’re allowed to.`,
    mine: () => 'That was brave. I’m right here.',
    recovering: () => 'Hard stretch. One repair at a time.',
  },
  otter: {
    week: c => c.week ? `${c.week} this week. ${c.partner} loves ${c.partnerTop}, so let’s plan a little more of that.` : `Fresh week. What’s one tiny thing you could do for ${c.partner} today?`,
    named: c => `${c.partner} shared something tricky. Answering kindly counts for a lot.`,
    mine: () => 'You named it. That’s how the good part starts again.',
    recovering: () => 'Little repairs add up faster than you’d think.',
  },
  owl: {
    week: c => c.week ? `You two confirmed ${c.week} things this week. ${c.partner} lights up at ${c.partnerTop}.` : `It’s been quiet. The small things tend to be the big things with ${c.partner}.`,
    named: c => `${c.partner} named something. Read it slowly. You can answer any of three ways.`,
    mine: c => `You named something today. That took courage. Give ${c.partner} a little room to answer.`,
    recovering: () => 'Patterns, not a verdict. A repair sits beside what happened.',
  },
  deer: {
    week: c => c.week ? `${c.week} gentle moments this week. ${c.partner} noticed them too.` : `A quiet week. Even a soft “thank you” to ${c.partner} matters.`,
    named: c => `${c.partner} trusted you with something. Take your time.`,
    mine: () => 'You were honest. That’s a kindness, even when it’s hard.',
    recovering: () => 'Go gently. Repair is slow on purpose.',
  },
  lion: {
    week: c => c.week ? `${c.week} confirmed. That’s you showing up. Keep going.` : `New week, clean slate. Lead with something for ${c.partner}.`,
    named: c => `${c.partner} needs an answer. Own your part, even if it’s small.`,
    mine: () => 'Strong move, saying it. Let them meet you.',
    recovering: () => 'You don’t fix it all at once. You fix the next thing.',
  },
  peach: {
    week: c => c.week ? `${c.week} little kindnesses between you this week. That’s lovely.` : `Be gentle with yourselves. One small thing for ${c.partner} is plenty.`,
    named: c => `Something from ${c.partner} is waiting. It’s okay to feel what you feel first.`,
    mine: () => 'That was a lot to say. Be kind to yourself tonight.',
    recovering: () => 'Hard seasons pass. Stay soft with each other.',
  },
  pine: {
    week: c => c.week ? `${c.week} this week. Over months, this is what holds.` : `Quiet weeks happen. Look at the season, not the day.`,
    named: c => `${c.partner} named something. Slow down. Answer when you’re steady.`,
    mine: () => 'Said and done. Now let it settle.',
    recovering: () => 'Roots grow in the hard months too.',
  },
}

export function accountantLine(who: string, c: Ctx): string {
  const set = LINES[(who in LINES ? who : 'owl') as AccountantKey]
  if (c.pendingNamed) return styled(set.named(c), c.style, TAILS.named(c))
  if (c.namedByMe) return styled(set.mine(c), c.style, TAILS.mine(c))
  if (c.stage === 'Recovering') return styled(set.recovering(c), c.style, TAILS.recovering(c))
  return styled(set.week(c), c.style, (c.week ? TAILS.week : TAILS.quiet)(c))
}
