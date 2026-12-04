import type { IconName } from '../ui/kit'

export type Addon = {
  key: string; name: string; icon: IconName; scope: 'personal' | 'joint'; cat: 'Faith' | 'Words' | 'Together' | 'Family and distance' | 'Seasons' | 'Calm' | 'Hard seasons' | 'Engaged' | 'Married'
  short: string; desc: string; quick?: string; sees?: [string, string][]; careOnly?: boolean; chapter?: 'engaged' | 'married'
}

export const VAULT: Record<string, Addon> = {
  verse: { key: 'verse', name: 'Daily Verse', icon: 'book', scope: 'personal', cat: 'Faith', short: 'One verse each morning',
    desc: 'Chosen around how you two love each other: patience, kindness, forgiveness.' },
  pray: { key: 'pray', name: 'Pray Together', icon: 'hands' as IconName, scope: 'joint', cat: 'Faith', short: 'A shared prayer list', quick: 'Add a prayer request',
    desc: 'Add a request whenever it’s on your heart. When your partner prays for it, you’ll see a quiet note that says so.',
    sees: [['Requests you add', 'Yes'], ['“Prayed for this” notes', 'Yes'], ['Requests you keep private', 'Never'], ['Your drafts', 'Never'], ['Points or score', 'Never counted']] },
  devo: { key: 'devo', name: 'Couples Devotional', icon: 'church', scope: 'joint', cat: 'Faith', short: 'Read side by side, talk about one question',
    desc: 'Seven days. One short reading and one question a day. Answers stay sealed until you’ve both answered.',
    sees: [['Your answers', 'After you both answer'], ['Your drafts', 'Never']] },
  faith_voice: { key: 'faith_voice', name: 'Faith voice for your accountant', icon: 'star', scope: 'personal', cat: 'Faith', short: 'Scripture in your accountant’s notes',
    desc: 'Your accountant can add a short verse to their notes now and then. Only you see it.' },
  quote: { key: 'quote', name: 'Daily Quote', icon: 'quote', scope: 'personal', cat: 'Words', short: 'One line to carry through the day',
    desc: 'A line about love from books and poems, checked and credited.' },
  gratitude: { key: 'gratitude', name: 'Gratitude Journal', icon: 'leaf', scope: 'personal', cat: 'Words', short: 'A private note on what you noticed', quick: 'Write a gratitude note',
    desc: 'Private to you unless you choose to send it. Notes here never count toward your score.' },
  money: { key: 'money', name: 'Money Talks', icon: 'coin', scope: 'joint', cat: 'Together', short: 'A shared goal and a gentle money game',
    desc: 'One goal for both of you, and one money question a week. LuvBank never connects to your bank.',
    sees: [['The shared goal', 'Yes'], ['Who added what', 'Never tracked'], ['Your answers', 'After you both answer']] },
  date: { key: 'date', name: 'Date Night', icon: 'cal', scope: 'joint', cat: 'Together', short: 'Ideas, planning and a little surprise', quick: 'Plan a date night',
    desc: 'Pick an idea, choose a time, and add it to both calendars. Only the time and the title are shared.',
    sees: [['Plans you make', 'Yes'], ['Ideas you skip', 'Never']] },
  songs: { key: 'songs', name: 'Our Songs', icon: 'spark', scope: 'joint', cat: 'Together', short: 'A playlist that’s yours',
    desc: 'Add a song and the moment it belongs to.', sees: [['Songs you add', 'Yes']] },
  celebrate: { key: 'celebrate', name: 'Celebrations', icon: 'star', scope: 'joint', cat: 'Together', short: 'Anniversaries and milestones',
    desc: 'Keep the dates that matter, and a gentle reminder before each one.', sees: [['Dates you add', 'Yes']] },
  parent: { key: 'parent', name: 'Parenting Partners', icon: 'baby', scope: 'joint', cat: 'Family and distance', short: 'Bedtime, check-ins and kid moments',
    desc: 'There are no tallies here. Taking bedtime can become a deposit, and your partner confirms it like any other.',
    sees: [['Kid moments', 'Yes'], ['Check-in answers', 'After you both answer']] },
  distance: { key: 'distance', name: 'Long Distance', icon: 'plane', scope: 'joint', cat: 'Family and distance', short: 'Two time zones, one record',
    desc: 'See each other’s time, send a soft “thinking of you”, and plan something together, apart.', sees: [['Your time zone', 'Yes'], ['Taps you send', 'Yes']] },
  advent: { key: 'advent', name: 'Advent Together', icon: 'sun', scope: 'joint', cat: 'Seasons', short: 'Dec 1 to 24 · one small moment a day',
    desc: 'One small prompt a day. Your sentences appear to each other once you’ve both written.', sees: [['Your sentences', 'After you both write']] },
  calm: { key: 'calm', name: 'Calm', icon: 'pause', scope: 'personal', cat: 'Calm', short: 'Breathe before a hard talk',
    desc: 'Breathe in for four, out for six. Stay as long as you need.' },
  premarital: { key: 'premarital', name: 'Premarital conversations', icon: 'word', scope: 'joint', cat: 'Engaged', chapter: 'engaged', short: 'Twelve talks to have before the day',
    desc: 'One question at a time. You each answer privately, then read each other’s answers together.', sees: [['Your answers', 'After you both answer'], ['Your drafts', 'Never']] },
  vows: { key: 'vows', name: 'Vows, in private', icon: 'book', scope: 'personal', cat: 'Engaged', chapter: 'engaged', short: 'Write yours alone',
    desc: 'Drafts only you can see. Nothing is shared unless you choose to read them together.' },
  wedding: { key: 'wedding', name: 'Wedding without the stress', icon: 'cal', scope: 'joint', cat: 'Engaged', chapter: 'engaged', short: 'One shared list, nobody keeping score',
    desc: 'Add what needs doing. Who did what is never counted.', sees: [['Things you add', 'Yes']] },
  boundaries: { key: 'boundaries', name: 'Family and boundaries', icon: 'people', scope: 'joint', cat: 'Engaged', chapter: 'engaged', short: 'What you say yes to, and how you say no together',
    desc: 'A question a week about families, holidays and expectations. Answers open when you’ve both answered.', sees: [['Your answers', 'After you both answer']] },
  anniversary: { key: 'anniversary', name: 'Anniversary rituals', icon: 'star', scope: 'joint', cat: 'Married', chapter: 'married', short: 'A yearly look back, together',
    desc: 'Your year in the record, the moments you both confirmed, and one question for the year ahead.' },
  grief: { key: 'grief', name: 'Grief and loss', icon: 'heart', scope: 'personal', cat: 'Hard seasons', short: 'Made with grief counsellors', careOnly: true,
    desc: 'Being built with trained care partners. Until then, real help is one tap away.' },
  recovery: { key: 'recovery', name: 'Recovery support', icon: 'shield', scope: 'personal', cat: 'Hard seasons', short: 'Made with recovery specialists', careOnly: true,
    desc: 'Being built with trained care partners. Until then, real help is one tap away.' },
}
export const VAULT_CATS = ['Engaged', 'Faith', 'Words', 'Together', 'Family and distance', 'Seasons', 'Calm', 'Hard seasons', 'Married'] as const

// World English Bible: public domain.
export const VERSES: [string, string][] = [
  ['Love is patient and is kind. Love doesn’t envy.', '1 Corinthians 13:4'],
  ['With all lowliness and humility, with patience, bearing with one another in love.', 'Ephesians 4:2'],
  ['Bearing with one another, and forgiving each other, if any man has a complaint against any; even as Christ forgave you, so you also do.', 'Colossians 3:13'],
  ['Above all these things, walk in love, which is the bond of perfection.', 'Colossians 3:14'],
  ['Bear one another’s burdens, and so fulfill the law of Christ.', 'Galatians 6:2'],
  ['Two are better than one, because they have a good reward for their labor.', 'Ecclesiastes 4:9'],
  ['A gentle answer turns away wrath, but a harsh word stirs up anger.', 'Proverbs 15:1'],
  ['And be kind to one another, tender hearted, forgiving each other, just as God also in Christ forgave you.', 'Ephesians 4:32'],
  ['And above all things be earnest in your love among yourselves, for love covers a multitude of sins.', '1 Peter 4:8'],
  ['Many waters can’t quench love, neither can floods drown it.', 'Song of Songs 8:7'],
  ['A friend loves at all times; and a brother is born for adversity.', 'Proverbs 17:17'],
  ['We love him, because he first loved us.', '1 John 4:19'],
]

// Public-domain works, checked and credited.
export const QUOTES: [string, string][] = [
  ['They do not love that do not show their love.', 'William Shakespeare · The Two Gentlemen of Verona'],
  ['The course of true love never did run smooth.', 'William Shakespeare · A Midsummer Night’s Dream'],
  ['Love is not love which alters when it alteration finds.', 'William Shakespeare · Sonnet 116'],
  ['There is no charm equal to tenderness of heart.', 'Jane Austen · Emma'],
  ['Whatever our souls are made of, his and mine are the same.', 'Emily Brontë · Wuthering Heights'],
  ['Grow old along with me! The best is yet to be.', 'Robert Browning · Rabbi Ben Ezra'],
  ['How do I love thee? Let me count the ways.', 'Elizabeth Barrett Browning · Sonnet 43'],
  ['We loved with a love that was more than love.', 'Edgar Allan Poe · Annabel Lee'],
]

export const DEVOTIONAL = [
  { title: 'Starting where you are', ref: 'Ecclesiastes 4:9', text: VERSES[5][0], thought: 'You don’t have to be further along than you are. Two people choosing each other today is enough to start.', q: 'What’s one thing that’s working between us right now?' },
  { title: 'Patience', ref: '1 Corinthians 13:4', text: VERSES[0][0], thought: 'Patience isn’t waiting quietly. It’s staying kind while you wait.', q: 'Where could I be more patient with you this week?' },
  { title: 'Carrying each other', ref: 'Galatians 6:2', text: VERSES[4][0], thought: 'Some weeks one of you carries more. Noticing that, and offering to take a little, is a quiet kind of love.', q: 'What’s one thing you’re carrying this week that I could help with?' },
  { title: 'Gentle answers', ref: 'Proverbs 15:1', text: VERSES[6][0], thought: 'How we answer often matters more than what we say.', q: 'When we disagree, what helps you feel heard?' },
  { title: 'Forgiving well', ref: 'Colossians 3:13', text: VERSES[2][0], thought: 'Forgiving isn’t pretending it didn’t happen. It’s choosing not to keep score.', q: 'Is there something small we could both let go of?' },
  { title: 'Kindness', ref: 'Ephesians 4:32', text: VERSES[7][0], thought: 'Tender-hearted is a choice we make many times a day.', q: 'What’s a kindness from me you still remember?' },
  { title: 'Bound together', ref: 'Colossians 3:14', text: VERSES[3][0], thought: 'Love is what holds the rest together.', q: 'What do you hope we’re like a year from now?' },
]

export const ADVENT = [
  'Write one sentence about your favourite winter memory together.', 'Name a smell that means “home” to you.', 'What’s a small tradition you’d like to start?',
  'Which song should be on our winter playlist?', 'Describe a perfect slow morning together.', 'What’s one thing you’re grateful I did this year?',
  'Where would you go if we could leave tomorrow?', 'What did you love about the holidays as a kid?', 'Name a meal you want us to cook together.',
  'What’s something you’d like more of next year?', 'Write a sentence about the first time you saw me.', 'What’s one way I could make December easier for you?',
  'Which friend should we thank this month?', 'Describe a gift that cost nothing but meant a lot.', 'What’s a moment this year you felt proud of us?',
  'Name a walk you’d like to take together.', 'What made you laugh this week?', 'What would make next week gentler?',
  'Write one thing you admire about how I love people.', 'What’s a wish you have for our family?', 'Choose a film for us to watch tonight.',
  'What do you want to remember about this year?', 'Write a sentence that starts “Tomorrow I hope…”.', 'Write one sentence you want me to keep.',
]

export const MONEY_QS = ['What’s one thing you’d love to spend on that feels like “us”?', 'What’s a money habit from your family you want to keep?',
  'What would make talking about money easier for you?', 'What’s a small luxury that’s worth it to you?']
export const PARENT_QS = ['What’s one moment with the kids this week you want to remember?', 'Where did you feel most supported this week?',
  'What’s one thing we could make easier next week?', 'What did the kids teach you this week?']

export const DATE_IDEAS: [string, string][] = [
  ['Cook something neither of you has made', 'At home · 2 hours'], ['Make an “our songs” playlist', 'At home · 1 hour'],
  ['Sunrise walk and coffee', 'Outside · early'], ['Recreate your first date', 'Anywhere · as long as you like'],
  ['Phones-off dinner, one question each', 'At home · 1 hour'], ['Visit somewhere neither of you has been', 'Out · half a day'],
]

export function dayIndex(seed = 0) { return Math.floor((Date.now() / 86400000) + seed) }

export const PREMARITAL = ['How did money work in the house you grew up in?', 'What does a good Sunday look like for you, ten years from now?', 'Kids: if, when, and how many?',
  'How will we handle holidays between our families?', 'What does faith look like in our home?', 'How do you want us to make big decisions?', 'What do you need when you’re stressed?',
  'How will we split the work of the house, including the noticing?', 'What would make you feel alone in this marriage?', 'Where do you want to live, and could that change?',
  'How should we argue so we still feel like a team?', 'What do you hope people say about our marriage?']
export const BOUNDARY_QS = ['What’s one thing about my family you’d like us to handle differently?', 'Who should hear about our disagreements, if anyone?',
  'How much time with each family feels right over the holidays?', 'How do we say no to family, together?']
