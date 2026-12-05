import { findGuide } from './guides'
// LuvBank's pack for the Concierge engine: gifts, dates and help for a partner (spec §10).
import type { Answers, Pack, Reflection } from '../core'

const q = (id: string, prompt: string, opts: [string, string][]) => ({ id, prompt, options: opts.map(([value, label]) => ({ value, label })) })

export const GIFTS: Pack = {
  key: 'luvbank-gifts',
  words: { client: 'giver', recipient: 'partner', helper: 'Wren' },
  // Easy first, personal last: trust is built before the questions that need it.
  questions: [
    q('feel', 'How do you feel about giving gifts?', [['enjoy', 'I enjoy it'], ['stress', 'It stresses me out'], ['do', 'I’d rather do something than buy something'], ['none', 'I don’t think about it much']]),
    q('good', 'Honestly, how good are you at it?', [['lands', 'It usually lands'], ['mixed', 'Hit and miss'], ['guess', 'I mostly guess'], ['unknown', 'I don’t know. I’ve never asked']]),
    q('when', 'When do you usually buy?', [['ahead', 'Well ahead'], ['week', 'The week of'], ['day_before', 'The day before'], ['after', 'After the day has passed']]),
    q('repeat', 'Do you find yourself giving the same kinds of things?', [['often', 'Often'], ['sometimes', 'Sometimes'], ['rarely', 'Rarely'], ['unsure', 'I’m not sure']]),
    q('usual', 'What do you find yourself giving most?', [['flowers', 'Flowers'], ['jewelry', 'Jewelry'], ['food', 'Dinner out'], ['giftcard', 'Gift cards'], ['handmade', 'Cards, notes or cooking'], ['varies', 'Something different each time']]),
    q('spend', 'How do you spend?', [['over', 'I tend to overspend'], ['careful', 'I’m careful'], ['unsure', 'I’m never sure what’s right'], ['tight', 'Money is tight, so I worry about it']]),
    q('enjoy', 'Which do you enjoy more?', [['giving', 'Giving'], ['receiving', 'Receiving'], ['both', 'Both'], ['neither', 'Neither, honestly']]),
    q('why', 'When you choose a gift, what are you mostly trying to do?', [['listening', 'Show I was listening'], ['happy', 'Make them happy'], ['avoid_wrong', 'Avoid getting it wrong'], ['make_up', 'Make up for something']]),
    q('letdown', 'When a gift or a day doesn’t land, what do you usually do?', [['talk', 'Talk about it'], ['quiet', 'Go quiet'], ['harder', 'Try harder next time'], ['fine', 'Act like it was fine']]),
  ],
  receiving: {
    questions: [
      q('surprise', 'Surprise me, or ask me first?', [['surprise', 'Surprise me'], ['ask', 'Ask me first'], ['depends', 'Depends']]),
      q('kind', 'Something to keep, to use, or to do together?', [['keep', 'Keep'], ['use', 'Use'], ['together', 'Together']]),
      q('size', 'Big now and then, or small and often?', [['big', 'Big now and then'], ['small', 'Small and often'], ['either', 'Either']]),
    ],
    text: [
      { id: 'meant', prompt: 'A gift that meant a lot to you, and why', placeholder: 'The mixtape you made the summer we met.' },
      { id: 'missed', prompt: 'What makes a gift miss for you', placeholder: 'Perfume I’d never wear. It felt like a guess.' },
    ],
  },
  occasions: [
    { value: 'birthday', label: 'Birthday', ceilingKey: 'birthday', range: [50, 150], words: /\bbirthday|bday\b/i },
    { value: 'anniversary', label: 'Anniversary', ceilingKey: 'big', range: [75, 300], words: /\banniversary\b/i },
    { value: 'just_because', label: 'Just because', ceilingKey: 'everyday', range: [10, 40], words: /\bjust because|no reason\b/i },
    { value: 'thank_you', label: 'Saying thank you', ceilingKey: 'everyday', range: [10, 40], words: /\b(?:saying thank(?:s| you)|to say thank(?:s| you)|thank[- ]you (?:gift|present))\b/i },
    { value: 'hard_week', label: 'A hard week for them', ceilingKey: 'everyday', range: [10, 40], words: /\bhard week|rough week|tough week|stressed\b/i },
    { value: 'holiday', label: 'A holiday', ceilingKey: 'birthday', range: [30, 120], words: /\bchristmas|holiday|valentine|mother’?s day|father’?s day\b/i },
    { value: 'making_up', label: 'Making up for something', ceilingKey: 'everyday', redirect: 'repair' },
  ],
  defaultCeilings: { everyday: 40, birthday: 150, big: 300 },
  tightCeilings: { everyday: 15, birthday: 50, big: 100 },

  reflect(a: Answers, r: string): Reflection[] {
    const out: Reflection[] = []
    if (a.why === 'make_up') out.push({ text: 'A gift can say sorry. It can’t do the repair for you.', link: { to: '/playbook/apologise', label: 'Apologize in three sentences' } })
    if (a.spend === 'tight' || a.spend === 'unsure') out.push({ text: 'Small and specific usually lands better than big and general. Many of the best ideas here cost nothing, so they come first.' })
    if (a.spend === 'over') out.push({ text: 'You tend to overspend. Your ceiling is a promise to yourself, and I’ll keep to it.' })
    if (a.feel === 'stress') out.push({ text: 'Giving stresses you out. We’ll keep it simple: a couple of ideas at a time, with time to spare.' })
    if (a.why === 'avoid_wrong') out.push({ text: 'You mostly try not to get it wrong. Guessing is tiring. Noticing makes it easier, so we’ll start there.' })
    else if (a.good === 'guess' || a.good === 'unknown') out.push({ text: `You said you ${a.good === 'guess' ? 'mostly guess' : 'don’t know how your gifts land'}. Noticing makes it easier, so we’ll start there.` })
    if (a.when === 'day_before' || a.when === 'after') out.push({ text: `You usually buy ${a.when === 'after' ? 'after the day' : 'the day before'}. I’ll remind you early, so nothing is bought in a rush.` })
    const usual = GIFTS.questions.find(x => x.id === 'usual')!.options.find(o => o.value === a.usual)
    const habitual = usual && !['varies', 'handmade'].includes(a.usual)
    if (a.repeat === 'often' || habitual) out.push({ text: `${habitual ? `You usually give ${usual.label.toLowerCase()}.` : 'You often give the same kinds of things.'} I’ll put other ideas first, and say so when one is close to what you usually give.` })
    if (a.letdown === 'quiet' || a.letdown === 'fine') out.push({ text: `When something doesn’t land, you tend to ${a.letdown === 'quiet' ? 'go quiet' : 'act like it was fine'}. The giving cards are a gentle way to talk about it with ${r}.`, link: { to: '/games/giving', label: 'Talking about giving' } })
    if (a.enjoy === 'receiving' || a.enjoy === 'neither') out.push({ text: 'Giving isn’t your favorite part, and that’s common. Small, regular things work better than big efforts for most people.' })
    if (!out.length) out.push({ text: `You’ve got a good base. What you notice about ${r} will sharpen it.` })
    return out.slice(0, 3)
  },
  settingsFrom(a: Answers) {
    return {
      remindDays: a.when === 'day_before' || a.when === 'after' || a.when === 'week' ? 14 : 7,
      ceilings: a.spend === 'tight' || a.spend === 'unsure' ? GIFTS.tightCeilings : GIFTS.defaultCeilings,
    }
  },

  tasks: [
    'Notice one thing {r} reaches for twice this week.',
    'Notice what {r} mentions running out of.',
    'Notice what {r} talks about with their whole face.',
    'Notice what {r} picks up in a shop and puts back.',
    'Notice what wears {r} out on a weekday.',
    'Notice how {r} unwinds when nobody needs anything from them.',
    'Notice what {r} complains about, kindly. Some of it is a wish.',
    'Notice a place {r} says they’ve always meant to go.',
    'Notice what {r} saves for later, then never gets to.',
    'Notice what {r} does first when they get home.',
    'Notice a small thing that is broken, worn or missing in {r}’s day.',
    'Notice what {r} asks other people about. It’s often what they care about.',
    'Notice what made {r} laugh this week.',
    'Notice what {r} would do with a free Saturday.',
    'Notice what {r} buys for other people, and never for themselves.',
    'Notice when {r} seems most like themselves.',
  ],
  taskTails: {
    practical: 'Write it down when you see it.',
    reflective: 'What do you think it tells you about them?',
    encouraging: 'Small things like this are how people feel known.',
  },
  noticeBoundary: 'Noticing means paying attention, not checking up. Never their phone, their messages, their location or their spending.',
  noteTags: [
    { value: 'likes', label: 'Likes' }, { value: 'dislikes', label: 'Dislikes' }, { value: 'needs', label: 'Needs' },
    { value: 'running_low', label: 'Running low' }, { value: 'wishes', label: 'Wishes' }, { value: 'stress', label: 'Stress' },
    { value: 'taste', label: 'Their taste' }, { value: 'fit', label: 'Sizes and fit' },
  ],
  findGuide,
  acts: [
    { id: 'chores', title: 'Take the Saturday chores so they can sleep in', why: 'Log it after, and they confirm it like anything else.', fits: ['acts', 'stress'], cost: 'Your time' },
    { id: 'coffee', title: 'Make their coffee or tea every morning for a week', why: 'Small and often adds up.', fits: ['acts', 'time'], cost: 'Little or nothing' },
    { id: 'evening', title: 'Plan an evening at home, phones away', why: 'Your full attention is the gift.', fits: ['time'], cost: 'Nothing' },
    { id: 'letter', title: 'Write down three things you’ve noticed and love about them', why: 'Specific beats general.', fits: ['words'], cost: 'Nothing' },
    { id: 'errand', title: 'Take one errand off their list this week', why: 'Ask which one would help most.', fits: ['acts', 'stress'], cost: 'Your time' },
    { id: 'walk', title: 'A walk to somewhere they like, your idea, your planning', why: 'The planning is part of the gift.', fits: ['time', 'touch'], cost: 'Nothing' },
    { id: 'fix', title: 'Fix the small thing that’s been bothering them', why: 'It says “I noticed.”', fits: ['acts'], cost: 'Little or nothing' },
    { id: 'hug', title: 'A long hug when they get home, before anything else', why: 'Ten seconds is longer than it sounds.', fits: ['touch'], cost: 'Nothing' },
    { id: 'dinner', title: 'Cook their favorite dinner, and clear up after', why: 'The clearing up is the gift.', fits: ['acts', 'time'], cost: 'The cost of groceries' },
    { id: 'playlist', title: 'Make a playlist of songs that remind you of them', why: 'Tell them why one of the songs is there.', fits: ['words'], cost: 'Nothing' },
    { id: 'redo', title: 'Recreate your first date, as close as you can', why: 'The remembering is the gift.', fits: ['time'], cost: 'Little or nothing' },
    { id: 'help', title: 'Ask what’s been weighing on them, then handle one piece of it', why: 'Listening first is half of it.', fits: ['acts', 'stress', 'words'], cost: 'Your time' },
  ],
  hardDay: [
    { title: 'Clear your evening', meta: 'Be home, phone away' },
    { title: 'Take one thing off their plate', meta: 'Dinner, an errand, the dishes' },
    { title: 'Let them know you’re thinking of them', meta: 'You don’t need the right words, or to know why. Short is fine.' },
    { title: 'Ask what would help', meta: 'Company, space, or a distraction' },
  ],
  genericTags: ['together', 'practical', 'keepsake', 'home', 'comfort', 'class', 'experience', 'gift', 'service', 'food', 'warm', 'cozy', 'stress', 'relax'],
  usualCategory: { flowers: 'flowers', jewelry: 'jewelry', food: 'food', giftcard: 'giftcard' },
  stopwords: ['said', 'they', 'them', 'their', 'there', 'this', 'that', 'with', 'when', 'what', 'from', 'have', 'been', 'just', 'like', 'every', 'time', 'twice', 'again', 'since', 'week', 'today', 'always', 'never', 'really', 'about', 'thing', 'things', 'much', 'more', 'some', 'would', 'could', 'should', 'only', 'back', 'still', 'their', 'herself', 'himself', 'themselves', 'mention', 'mentioned', 'talk', 'talking', 'twice', 'keep', 'keeps', 'finish', 'finishing', 'make', 'making', 'made', 'nice', 'want', 'wants', 'need', 'needs', 'love', 'loves', 'rather', 'prefer', 'something', 'would', 'they', 'theyd', 'shed', 'hed', 'were', 'went', 'over', 'into', 'onto', 'than', 'then', 'very', 'little', 'bit', 'good', 'great', 'place', 'east', 'west', 'north', 'south', 'side', 'work', 'home', 'house', 'room', 'back', 'front', 'raised', 'outside', 'inside'],
  categoryWords: {
    flowers: ['flowers', 'flower', 'bouquet', 'roses'], plants: ['plants', 'plant'], kitchen: ['kitchen things', 'kitchen'], coffee: ['coffee'], tea: ['tea'],
    experience: ['experiences', 'class', 'classes'], food: ['meals', 'food', 'brunch', 'dinner'], books: ['books', 'book'], wellness: ['spa things', 'spa', 'massage'],
    clothing: ['clothes', 'clothing', 'scarf'], service: ['help at home', 'service', 'cleaning', 'babysitting'], music: ['music', 'records', 'vinyl'], jewelry: ['jewelry', 'jewellery'], chocolate: ['chocolate', 'chocolates', 'sweets'],
  },
  helper: {
    safety: 'That sounds like more than a gift question. You don’t have to handle it alone. The help lines below are free and private.',
    monitor: 'Noticing means paying attention, not checking up. I won’t help with their phone, messages, location or spending. I can help you notice what they enjoy.',
    repair: 'A gift can say sorry. It can’t do the repair for you. Start with the repair, in your own words. A small thing afterwards can help, once you’ve talked.',
    credit: 'I won’t suggest credit or paying later. Here are ideas within what you’ve set.',
    overCeiling: (_asked, ceiling) => `That’s above the $${ceiling} you set for this, so I’ll stay at $${ceiling}. You can change it in Concierge settings.`,
    range: (lo, hi, occ, ceiling) => `For ${/^[aeiou]/.test(occ) ? 'an' : 'a'} ${occ}, most people land somewhere between $${lo} and $${hi}. Specific beats expensive. Your ceiling is $${ceiling}. What feels comfortable to you?`,
    ideas: (c, rep) => `${rep ? `You’ve given ${rep} a lot, so other ideas come first. ` : ''}${c > 0 ? `Ideas up to $${c}` : 'Ideas that cost little or nothing'}, from what you’ve noticed and what’s near you:`,
    none: c => `Nothing from local partners fits under $${c} yet. Here’s something to do instead. Something you do yourself often means more anyway.`,
    hardDay: (r, n = 0) => [
      `${r} shared that today is a hard day. Today isn’t a day for shopping. Clear your evening, take one thing off their plate, or let them know you’re thinking of them. You don’t need to know why.`,
      `It’s still a hard day for ${r}. Small and steady helps most: a meal they don’t have to make, a quiet hour, a message that asks nothing back.`,
      `On a hard day like this, the useful question is what ${r} needs, not what to get. If you’re not sure, ask: “Do you want company or space today?”`,
    ][n % 3],
    acts: r => `Here are things you can do for ${r} that cost little or nothing. Pick one you can actually do this week:`,
    tightRange: (occ, c) => `There’s no right amount for ${/^[aeiou]/.test(occ) ? 'an' : 'a'} ${occ}. Small and specific usually lands better than big and general, and the things you do yourself often mean the most. Your ceiling is $${c}. Here are a few that cost little or nothing:`,
    habit: (rep, r) => `${rep ? `If you often give ${rep}, ` : 'If it’s always the same thing, '}it’s usually because the day sneaks up and you grab what’s easy. Two things help: your reminders now come early, and this week’s noticing task gives you something real to go on. Here are ideas that aren’t ${rep ?? 'the usual'}, for ${r}:`,
    feelings: 'That sounds like it stung. Gifts that miss are worth talking about, not just fixing with the next one. The giving cards are a gentle way to hear what lands for each of you.',
    noMatch: (w, c) => `Nothing with ${w} from local partners fits under $${c} yet.`,
    leftOut: (w, r, why) => `I’ve left ${w} out, because ${why}. Here are other ideas for ${r}:`,
    points: 'Nothing you buy changes your score, and nothing ever will. A deposit counts when your partner confirms it, and what it cost never matters. If you want the score to move, do something they’ll feel, then log it.',
    money: 'Not being able to spend much doesn’t say anything about how much you care. The things people remember are usually small and specific, and most of these cost little or nothing:',
    zero: 'You’ve set this to $0, so here are things that cost little or nothing:',
    ruledOut: w => `I’ve left ${w} out, like you asked.`,
    different: 'Here are some you haven’t seen yet.',
    planSoFar: (t, items, total, c) => `${items.length ? `${t} has ${items.length === 1 ? items[0] : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]}: $${total} of $${c}.` : `${t} is empty so far.`} ${total > c ? `That’s $${total - c} over. Taking something out is the simplest fix.` : total === c ? 'That’s your ceiling, so here are things that cost little or nothing:' : `$${c - total} is left. Here’s what fits that isn’t in the plan yet:`}`,
    offTopic: r => `I only help with giving: gifts, plans and things to do for ${r}, within your ceiling. Ask me about one of those.`,
    planLeft: (left, total) => left > 0 ? `You have $${total} in the plan already, so $${left} is left. Here’s what fits:` : `The plan is already at your ceiling, so here are things that cost little or nothing:`,
    places: (r, label, noted) => `${noted ? `You noted ${r} loves ${noted}, so I looked for that. ` : ''}Here are real ${label} near you, within your ceiling. Read the reviews, then pick the one that fits ${r}’s kind of night.`,
    hardWeek: r => `When ${r} is having a hard week, being there usually matters more than anything you buy. Start with one of these:`,
    matched: (w, c) => `Here’s what local partners have with ${w}, up to $${c}:`,
    hello: r => `Ask me about a gift, a plan or a budget for ${r}. I keep to your ceiling and I’ll always offer something to do instead of buy.`,
  },
}

/** The giving cards (spec §10.4), run on the games engine as two decks. */
export const GIVING_CARDS = [
  'What’s the best thing anyone ever gave you, and why did it matter?',
  'How did your family do birthdays?',
  'What does feeling remembered look like to you?',
  'Is there something you’ve wanted for a long time and never said?',
  'Do you actually like surprises?',
  'When a gift or a day lets you down, what do you need from me?',
  'How do you handle disappointment: talk it out, take space, or move on?',
  'From what you’ve seen, how do I handle it?',
  'How do you handle grief, and what helps on the hard days?',
  'What’s one thing I do that feels like a gift, even though it isn’t one?',
]
