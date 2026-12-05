// Finding guides: for personal things, Wren helps you find it rather than picking it for you.
// Learn their taste from their life, decide the mood and the moment, get the facts quietly,
// then go and get it, in person when that makes it mean more.

export type Clue = { key: string; label: string; how: (r: string) => string; example: string }
export type Guide = {
  id: string; name: string; thing: string
  words: RegExp
  intro: (r: string) => string
  moods: string[]
  clues: Clue[]
  facts: { key: string; label: string; how: string }[]
  newIdeas: string
  shop: string[]
}

const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'] as const
export const seasonOf = (d: Date) => SEASONS[Math.floor(((d.getMonth() + 10) % 12) / 3)]
export { SEASONS }

/** Clues every guide can use: what they choose when nobody is asking. */
const color: Clue = { key: 'colors', label: 'Colors', example: 'Deep green and rust. Their mugs, their phone case, the jacket they live in.',
  how: r => `Look at what ${r} picks for themselves: the mug they always grab, their phone case, the throw on the couch, the clothes they wear when nobody’s dressing up. Food counts as a hint too, the way they plate it or the color of what they keep reordering, but what they wear and keep around them says more.` }
const pattern: Clue = { key: 'patterns', label: 'Patterns', example: 'Plain colors, maybe a thin stripe. Never big florals.',
  how: r => `Solids, stripes, florals, checks, animal print? Notice what ${r} owns more than one of, and what they pass over in a shop.` }
const texture: Clue = { key: 'textures', label: 'Textures', example: 'Soft knit, washed linen. Nothing scratchy at the neck.',
  how: r => `Watch what ${r} touches twice: soft knit, crisp cotton, satin, wool, worn-in denim. Notice what they take off early because it itches or pulls.` }
const motifs: Clue = { key: 'motifs', label: 'Animals and motifs', example: 'Birds, especially small ones. Moons.',
  how: r => `Animals, plants, shapes or symbols that keep showing up around ${r}: on mugs, prints, keychains, what they photograph.` }
const compliments: Clue = { key: 'compliments', label: 'What they feel good in', example: 'The black wrap dress. People always say something.',
  how: r => `What does ${r} wear when they get compliments, and what do they reach for on a hard day? Those are two different answers, and both are useful.` }

export const GUIDES: Guide[] = [
  { id: 'clothes', name: 'Clothes', thing: 'something to wear',
    words: /\b(dress(?:es)?|outfit|clothes|clothing|shirt|blouse|sweater|cardigan|hoodie|jacket|coat|jeans|pants|skirt|scarf|pajamas|pjs|robe|shoes|boots|sneakers|lingerie)\b/i,
    intro: r => `I can help you find it, not just pick one. Clothes land when they fit ${r}’s taste, the moment and how they want to feel. Let’s work that out first. It takes a few minutes, and what you notice stays in your notebook for next time.`,
    moods: ['Relaxed', 'Bold', 'Elegant', 'Cozy', 'Put-together', 'Playful', 'Comfortable all day'],
    clues: [color, pattern, texture, compliments, motifs],
    facts: [
      { key: 'size', label: 'Sizes', how: 'Check the tags on what already fits well. Note the brand too, because sizes vary a lot between brands.' },
      { key: 'fit', label: 'How they like it to fit', how: 'Loose or close? Long or short? Anything they always say no to, like short sleeves or tight waists?' },
    ],
    newIdeas: 'If they love one thing, like black dresses, you don’t have to copy it. Try a new cut or fabric in the same color, or a deep shade next to it, like oxblood, forest green or navy.',
    shop: ['Show a stylist at a local shop your brief. They’re good at this, and it’s their job.', 'Ask for a gift receipt, and say on the card that swapping it is fine.'] },
  { id: 'jewelry', name: 'Jewelry', thing: 'a piece of jewelry',
    words: /\b(jewelry|jewellery|necklace|earrings?|bracelet|pendant|anklet)\b/i,
    intro: r => `Let’s find the right piece instead of guessing. Jewelry is worn close and often, so it has to feel like ${r}. A few things to notice first.`,
    moods: ['Everyday', 'Statement', 'Delicate', 'Meaningful', 'Classic'],
    clues: [
      { key: 'metal', label: 'Metal', example: 'Gold, small. They never wear silver.',
        how: r => `Gold, silver, rose gold, mixed? Look at what ${r} already wears every day, not what sits in the box.` },
      { key: 'scale', label: 'Size and weight', example: 'Tiny studs, thin chains.',
        how: r => `Tiny and close to the skin, or bold and noticeable? Notice what ${r} keeps on all day.` },
      motifs, color,
    ],
    facts: [
      { key: 'ears', label: 'Ears and skin', how: 'Pierced or not? Any metal that bothers their skin?' },
      { key: 'length', label: 'Lengths and sizes', how: 'Necklace length they wear most, wrist size if you can borrow a bracelet that fits.' },
    ],
    newIdeas: 'If they wear the same piece every day, something that sits beside it, not instead of it, usually works best.',
    shop: ['A local jeweler can match a metal or size if you bring a piece they already wear, or a photo of it.', 'Ask about resizing and returns before you buy.'] },
  { id: 'scent', name: 'Scent', thing: 'a scent',
    words: /\b(perfume|cologne|fragrance|scent|body wash|lotion)\b/i,
    intro: r => `Scent is personal, so let’s find it together rather than guess. Smells ${r} already loves are the best clues.`,
    moods: ['Fresh', 'Warm', 'Soft', 'Bold', 'Clean'],
    clues: [
      { key: 'notes', label: 'Smells they love', example: 'Fig, cedar, coffee. Hates anything too sweet.',
        how: r => `What does ${r} stop to smell? Candles, soap, coffee, rain, a garden, the kitchen. Notice what they reorder: shampoo, lotion, hand soap.` },
      { key: 'current', label: 'What they wear now', example: 'An almost empty bottle on the dresser.',
        how: () => 'Is there a bottle running low? The name on it is the best clue you’ll get. A note in your notebook is enough.' },
      { key: 'strength', label: 'Strength', example: 'Light. Gets headaches from strong scent.',
        how: r => `Does ${r} like scent you only notice up close, or one that fills a room?` },
    ],
    facts: [],
    newIdeas: 'Can’t be sure? A sample set or a discovery kit lets them choose, and you still did the noticing.',
    shop: ['In a shop, ask to smell it on a card and wait ten minutes. Scent changes on skin.', 'Describe what they love and what they don’t. A good counter will narrow it down for you.'] },
  { id: 'home', name: 'Home', thing: 'something for home',
    words: /\b(home decor|decor|blanket|throw blanket|pillow|cushion|vase|lamp|rug|art print|wall art|plant pot|bedding|sheets|towels)\b/i,
    intro: r => `Home things work when they fit what’s already there. Let’s look at ${r}’s space with fresh eyes first.`,
    moods: ['Calm', 'Warm', 'Bright', 'Cozy', 'Simple'],
    clues: [color, texture, pattern, motifs,
      { key: 'spot', label: 'Their favorite spot', example: 'The corner chair by the window, mornings.',
        how: r => `Where does ${r} actually spend time at home? A gift for that spot gets used.` }],
    facts: [{ key: 'space', label: 'Space and sizes', how: 'Bed size, the width of the shelf, how much light the spot gets.' }],
    newIdeas: 'Something that finishes a corner they already love beats something that starts a new one.',
    shop: ['Take a photo of the spot with you. It helps more than a description.'] },
  { id: 'experience', name: 'Experiences', thing: 'an experience',
    words: /\b(tickets?|concert|a show|the theater|theatre|a class|workshop|getaway|weekend away|a trip|experience gift|something to do together)\b/i,
    intro: r => `An experience lands when it fits how ${r} likes to spend time, not just what sounds fun. Let’s work out the kind of day they’d love first.`,
    moods: ['Calm', 'Adventurous', 'Romantic', 'Social', 'Creative', 'Restful'],
    clues: [
      { key: 'energy', label: 'Energy', example: 'Slow mornings, early nights. Loves a quiet table.',
        how: r => `After a long week, does ${r} want to go out or stay close to home? Busy places or quiet ones?` },
      { key: 'wish', label: 'Things they’ve mentioned', example: 'Said twice they’d like to try pottery.',
        how: r => `Listen for “I’ve always wanted to…” and “we should go to…”. ${r} has probably told you already.` },
      { key: 'with', label: 'Who with', example: 'Just us. Big groups wear them out.',
        how: r => `Just the two of you, friends, family? Notice who ${r} comes home happy from seeing.` },
      { key: 'time', label: 'Best time', example: 'Saturday afternoons. Never a work night.',
        how: () => 'Which days and times are actually free and not tiring? A great plan on a bad night still lands badly.' },
    ],
    facts: [{ key: 'limits', label: 'Practical limits', how: 'Anything to plan around: food they avoid, travel time, how late is too late, childcare.' }],
    newIdeas: 'More of a favorite (their band, their restaurant) is safe and lovely. Something new works best close to what they already enjoy.',
    shop: ['Book it yourself, and handle the details: tickets, travel, timing. Taking the planning off them is part of the gift.', 'Give it in a way they can hold: a note, the tickets, a card with the date.'] },
  { id: 'books', name: 'Books and music', thing: 'a book or some music',
    words: /\b(books?|novel|a read|vinyl|records?|album|playlist|audiobook)\b/i,
    intro: r => `Books and music are taste in its purest form, so let’s look at what ${r} already returns to before choosing.`,
    moods: ['Comforting', 'Thought-provoking', 'Fun', 'Moving', 'Escapist'],
    clues: [
      { key: 'favorites', label: 'What they return to', example: 'Rereads mysteries every winter. Plays old soul on Sundays.',
        how: r => `What does ${r} reread, replay or recommend to everyone? Look at the worn spines and the songs they hum.` },
      { key: 'format', label: 'How they read or listen', example: 'Paperbacks in the bath. Records on weekends.',
        how: r => `Paper, e-reader, audiobooks, vinyl, streaming? Give it in the way ${r} actually uses.` },
      { key: 'already', label: 'What they already have', example: 'Owns every book by that author but the newest.',
        how: () => 'A quick look at the shelf or their saved albums stops a repeat.' },
    ],
    facts: [],
    newIdeas: 'The next book by an author they love is safe. Something new works best when one detail links it to a favorite.',
    shop: ['An independent bookshop or record store will help if you describe what they love and what they’ve already got.', 'Write a line inside the cover about why you chose it.'] },
  { id: 'hobby', name: 'Hobbies and gear', thing: 'something for their hobby',
    words: /\b(gear|equipment|tools?|kit for|for (?:their|her|his) hobby|art supplies|camera|golf|fishing|gardening|knitting|yarn|running shoes|cooking (?:gear|tools)|hiking)\b/i,
    intro: r => `Hobby gear is easy to get wrong, because ${r} knows more about it than any shop does. Let’s find out what they actually want first.`,
    moods: ['Practical', 'A treat', 'An upgrade', 'Something to start with'],
    clues: [
      { key: 'level', label: 'How into it they are', example: 'Paints every weekend. Fussy about brushes.',
        how: r => `Just starting, or does ${r} have strong opinions about brands? The more into it they are, the riskier guessing gets.` },
      { key: 'wornout', label: 'What’s worn out', example: 'Their gloves have a hole in the thumb.',
        how: r => `Notice what ${r} complains about, patches up or keeps meaning to replace.` },
      { key: 'wishlist', label: 'What they’ve looked at', example: 'Paused on the same lens twice in the shop.',
        how: r => `What does ${r} stop and look at in a shop or mention to friends who share the hobby?` },
    ],
    facts: [{ key: 'specs', label: 'Sizes and specs', how: 'Sizes, models, what fits what they already own. A photo of the old one helps.' }],
    newIdeas: 'Replacing a worn-out favorite is almost always right. Something new is safer as a lesson, a class or time to do it.',
    shop: ['Specialist shops are the best place for this. Tell them what they already use.', 'A gift receipt matters most here.'] }
]

const WANT = /\b(get|buy|find|gift|present|new|looking for|shop(?:ping)? for|pick(?: out)?|choose|give|help me (?:find|pick|choose|get)|what kind of|which)\b/i
const AFTER = /\b(should i (?:get|buy|give|choose)|to (?:get|buy|give)|for (?:my|our|her|him|them)|as a gift|would (?:they|she|he) like)\b/i
/** A guide fits when they're asking to get one of these things, not just mentioning it:
 *  a short message, an asking word close before the thing, or an asking phrase close after it. */
export const findGuide = (msg: string) => {
  const g = GUIDES.find(x => x.words.test(msg)); if (!g) return undefined
  if (msg.trim().split(/\s+/).length <= 4) return g
  const near = (a: RegExp, b: RegExp) => new RegExp(`${a.source}\\W+(?:[\\w'’]+\\W+){0,5}?${b.source}`, 'i').test(msg)
  return near(WANT, g.words) || near(g.words, AFTER) ? g : undefined
}

/** In person or online. Asked in every guide, because going to get it can be part of the gift. */
export const IN_PERSON = {
  question: (r: string) => `Would it mean more to ${r} if you went to get it yourself?`,
  why: (r: string) => `Going in person shows effort ${r} can feel: you touched the fabric, asked questions, had it wrapped. Online is fine when time is short. Either way, say how you found it on the card.`,
  options: [
    { value: 'person', title: 'I’ll go in person', meta: 'Bring your brief. Ask the shop to help and to wrap it.' },
    { value: 'online', title: 'Online this time', meta: 'Order early, and write on the card how you chose it.' },
    { value: 'unsure', title: 'Not sure', meta: 'If they light up at effort more than at things, go in person.' },
  ],
}

export type GuideAnswers = {
  for?: string; season?: string; moods?: string[]; clues?: Record<string, string>; facts?: Record<string, string>
  direction?: 'more' | 'new'; how?: string
}

/** The brief: what to look for, written so you can show it to a shop or use it to search. */
export function buildBrief(g: Guide, a: GuideAnswers, recipient: string): { lines: string[]; missing: string[] } {
  const lines: string[] = [`Looking for ${g.thing} for ${recipient}.`]
  if (a.for) lines.push(`For: ${a.for}${a.season ? `, ${a.season.toLowerCase()}` : ''}.`)
  else if (a.season) lines.push(`Season: ${a.season.toLowerCase()}.`)
  if (a.moods?.length) lines.push(`How it should feel: ${a.moods.map(m => m.toLowerCase()).join(' and ')}.`)
  const missing: string[] = []
  for (const c of g.clues) { const v = a.clues?.[c.key]?.trim(); if (v) lines.push(`${c.label}: ${v}`); else missing.push(c.label) }
  if (a.direction) lines.push(a.direction === 'more' ? 'More of what they already love.' : 'Something a little new, close to what they love.')
  for (const f of g.facts) { const v = a.facts?.[f.key]?.trim(); if (v) lines.push(`${f.label}: ${v}`) }
  return { lines, missing }
}
