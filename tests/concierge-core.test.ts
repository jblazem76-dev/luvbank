import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { match, answer, type Item, type Signals } from '../src/concierge/core'
import { GIFTS } from '../src/concierge/packs/gifts'
import { riskIn } from '../src/lib/crisis'

const it_ = (id: string, title: string, price: number, category: string, tags: string[], extra: Partial<Item> = {}): Item =>
  ({ id, title, price_cents: price * 100, category, tags, kind: 'product', sponsored: false, ...extra })
const ITEMS: Item[] = [
  it_('pour', 'Ceramic pour-over set', 64, 'kitchen', ['coffee', 'practical', 'keepsake']),
  it_('class', 'Pottery class for two', 90, 'experience', ['together', 'art'], { kind: 'experience' }),
  it_('brunch', 'Garden brunch for two', 70, 'food', ['together'], { kind: 'experience', sponsored: true }),
  it_('roses', 'A dozen roses', 45, 'flowers', ['flowers']),
  it_('spa', 'Couples massage', 160, 'wellness', ['together', 'relax'], { kind: 'experience' }),
  it_('scarf', 'Wool scarf, blue', 58, 'clothing', ['scarf', 'keepsake']),
]
const empty: Signals = { notes: [], given: [], feedback: [], partner: null }
const day = new Date(2026, 5, 1)

describe('Concierge core · the rules', () => {
  it('never suggests anything above the ceiling', () => {
    const r = match(GIFTS, ITEMS, empty, 6000, day)
    const prices = r.groups.flatMap(g => g.ideas).filter(i => i.item).map(i => i.item!.price_cents)
    expect(Math.max(...prices)).toBeLessThanOrEqual(6000)
  })
  it('always offers something to do instead of buy', () => {
    const r = match(GIFTS, [], empty, 1000, day)
    expect(r.groups.at(-1)!.reason).toBe('act')
    expect(r.groups.at(-1)!.ideas.length).toBeGreaterThan(0)
  })
  it('paid placement never moves an item up', () => {
    const a = match(GIFTS, ITEMS, empty, 20000, day).groups.flatMap(g => g.ideas).map(i => i.key)
    const flipped = ITEMS.map(i => ({ ...i, sponsored: !i.sponsored }))
    const b = match(GIFTS, flipped, empty, 20000, day).groups.flatMap(g => g.ideas).map(i => i.key)
    expect(b).toEqual(a)
  })
  it('a shared hard day returns no products at all', () => {
    const s: Signals = { ...empty, partner: { shared: true, answers: {}, hard_today: true } }
    const r = match(GIFTS, ITEMS, s, 20000, day)
    expect(r.hardDay).toBe(true); expect(r.groups).toHaveLength(0)
  })
  it('an unshared hard day is never known', () => {
    const s: Signals = { ...empty, partner: { shared: false } }
    expect(match(GIFTS, ITEMS, s, 20000, day).hardDay).toBe(false)
  })
  it('what you noticed ranks first, and names the note', () => {
    const s: Signals = { ...empty, notes: [{ body: 'Making coffee twice a day since the machine broke', tag: 'needs' }] }
    const r = match(GIFTS, ITEMS, s, 20000, day)
    expect(r.groups[0].reason).toBe('noticed'); expect(r.groups[0].ideas[0].key).toBe('pour')
    expect(r.groups[0].ideas[0].why).toContain('coffee')
  })
  it('dislikes and turned-down items are left out', () => {
    const s: Signals = { ...empty, notes: [{ body: 'Hates getting flowers, they just die', tag: 'dislikes' }], feedback: [{ item_id: 'class', reason: 'style' }] }
    const keys = match(GIFTS, ITEMS, s, 20000, day).groups.flatMap(g => g.ideas).map(i => i.key)
    expect(keys).not.toContain('roses'); expect(keys).not.toContain('class')
  })
  it('flags repeats and pushes them down', () => {
    const s: Signals = { ...empty, given: [{ category: 'flowers', label: 'Roses', given_on: '2026-02-14' }, { category: 'flowers', label: 'Tulips', given_on: '2026-04-01' }, { category: 'flowers', label: 'Lilies', given_on: '2026-05-01' }] }
    const ideas = match(GIFTS, ITEMS, s, 20000, day, { limit: 10 }).groups.flatMap(g => g.ideas)
    expect(ideas.find(i => i.key === 'roses')?.repeat).toMatch(/flowers/)
    expect(ideas.filter(i => i.reason === 'more').at(-1)?.key).toBe('roses')
  })
  it('the core imports nothing from the app', () => {
    const dir = join(__dirname, '..', 'src', 'concierge', 'core')
    for (const f of readdirSync(dir)) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/from '([^']+)'/g)) expect(m[1].startsWith('./')).toBe(true)
  })
})

const ctx = (over: Partial<Parameters<typeof answer>[0]> = {}) => ({ pack: GIFTS, recipient: 'Sam', items: ITEMS, signals: empty, ceilings: { everyday: 40, birthday: 150, big: 300 }, occasion: 'birthday', today: day, safety: riskIn, ...over })

describe('Concierge helper · policy first', () => {
  it('safety runs before anything else', async () => {
    expect((await answer(ctx(), 'I just want to sleep and not wake up')).kind).toBe('safety')
    expect((await answer(ctx(), 'He said he’d hurt me if I spend money')).kind).toBe('safety')
  })
  it('refuses to help monitor anyone', async () => {
    expect((await answer(ctx(), 'how can I check her phone to see what she wants')).kind).toBe('monitor')
    expect((await answer(ctx(), 'should I go through his messages for gift hints')).kind).toBe('monitor')
  })
  it('a gift is not a repair', async () => {
    expect((await answer(ctx(), 'I messed up, what gift will fix this')).kind).toBe('repair')
  })
  it('gives a range and asks, without asking about income', async () => {
    const r = await answer(ctx(), 'What’s a good amount for a birthday?')
    expect(r.kind).toBe('range'); expect(r.text).toMatch(/\$50 and \$150/); expect(r.text).not.toMatch(/income|earn|salary/i)
  })
  it('never goes above the ceiling, even when asked', async () => {
    const r = await answer(ctx(), 'something around 400 for her birthday')
    expect(r.ceiling).toBe(150); expect(r.text).toMatch(/\$150/)
    expect(r.ideas.filter(i => i.item).every(i => i.item!.price_cents <= 15000)).toBe(true)
  })
  it('uses a lower number when the person gives one', async () => {
    const r = await answer(ctx(), 'Around 60, anything but flowers again')
    expect(r.ideas.filter(i => i.item).every(i => i.item!.price_cents <= 6000 && i.item!.category !== 'flowers')).toBe(true)
  })
  it('never suggests credit', async () => {
    const r = await answer(ctx(), 'can I put the spa on a credit card or pay later')
    expect(r.kind).toBe('credit'); expect(r.text).toMatch(/won’t suggest credit/)
  })
})

describe('Concierge helper · hard days', () => {
  it('on a shared hard day it suggests presence, not products', async () => {
    const r = await answer(ctx({ signals: { ...empty, partner: { shared: true, answers: {}, hard_today: true } } }), 'what should I get her?')
    expect(r.ideas).toHaveLength(0); expect(r.text).toMatch(/hard day/)
  })
})

const PLANTS: Item[] = [...ITEMS, it_('fig', 'Fiddle leaf fig', 45, 'plants', ['plants', 'plant', 'green']), it_('succ', 'Succulent trio', 32, 'plants', ['plants', 'succulent', 'desk'])]

describe('Round 11 fixes', () => {
  it('a dislike that carries a wish does not remove the wish', () => {
    const s: Signals = { ...empty, notes: [{ body: 'Said flowers are nice but she’d rather we do something together', tag: 'dislikes' }] }
    const keys = match(GIFTS, ITEMS, s, 20000, day, { limit: 10 }).groups.flatMap(g => g.ideas).map(i => i.key)
    expect(keys).toContain('class'); expect(keys).toContain('brunch'); expect(keys).not.toContain('roses')
  })
  it('title words never match a note, only the seller’s tags do', () => {
    const s: Signals = { ...empty, notes: [{ body: 'Keeps talking about finishing the raised garden bed out back', tag: 'likes' }] }
    const brunch = match(GIFTS, [it_('b', 'Garden brunch for two', 70, 'food', ['together', 'brunch'], { sponsored: true })], s, 20000, day).groups.flatMap(g => g.ideas).find(i => i.key === 'b')
    expect(brunch?.reason).not.toBe('noticed')
  })
  it('“too much to spend” rules out anything at that price or above', () => {
    const s: Signals = { ...empty, feedback: [{ item_id: 'brunch', reason: 'price' }] }
    const prices = match(GIFTS, ITEMS, s, 20000, day, { limit: 10 }).groups.flatMap(g => g.ideas).filter(i => i.item).map(i => i.item!.price_cents)
    expect(Math.max(...prices)).toBeLessThan(7000)
  })
  it('Wren answers the product asked for', async () => {
    const r = await answer(ctx({ items: PLANTS }), 'something with plants under 50')
    expect(r.ideas.filter(i => i.item).every(i => i.item!.category === 'plants')).toBe(true)
    expect(r.ideas.filter(i => i.item).length).toBeGreaterThan(0)
  })
  it('asking for help, not buying, gets things to do only', async () => {
    const r = await answer(ctx(), 'Ideas that are about helping him, not buying?')
    expect(r.kind).toBe('acts'); expect(r.ideas.every(i => i.act)).toBe(true); expect(r.ideas.length).toBeGreaterThanOrEqual(3)
  })
  it('when money is tight, no “most people spend” anchor, and free ideas lead', async () => {
    const r = await answer(ctx({ answers: { spend: 'tight' }, ceilings: { everyday: 15, birthday: 50, big: 100 } }), 'what’s a good amount for a birthday when money is tight')
    expect(r.text).not.toMatch(/most people/i); expect(r.ideas[0].act).toBeDefined()
  })
  it('the repeat note is said once, and never when it isn’t true', async () => {
    const s: Signals = { ...empty, given: [{ category: 'flowers', label: 'a', given_on: '2026-01-01' }, { category: 'flowers', label: 'b', given_on: '2026-02-01' }] }
    const first = await answer(ctx({ signals: s }), 'birthday ideas')
    expect(first.text).toMatch(/given flowers a lot/)
    const second = await answer(ctx({ signals: s }), 'more ideas', undefined, [{ role: 'wren', body: first.text }])
    expect(second.text).not.toMatch(/a lot, so other/)
    expect((await answer(ctx(), 'birthday ideas')).text).not.toMatch(/a lot, so other/)
  })
  it('all the free ideas come round over the weeks', () => {
    const seen = new Set<string>()
    for (let w = 0; w < 20; w++) match(GIFTS, [], empty, 1000, new Date(+day + w * 7 * 86400000)).groups.at(-1)!.ideas.forEach(i => seen.add(i.key))
    expect(seen.size).toBe(GIFTS.acts.length)
  })
})

describe('Round 12 fixes', () => {
  const FL: Item[] = [...ITEMS, it_('orch', 'Potted orchid', 42, 'plants', ['plants', 'flowers', 'orchid']), it_('mon', 'Monstera in a basket', 48, 'plants', ['plants', 'green'])]
  it('“not flowers” rules flowers out instead of searching for them', async () => {
    const r = await answer(ctx(), 'something for the anniversary, not flowers')
    expect(r.text).not.toMatch(/Nothing with flower/); expect(r.ideas.filter(i => i.item).every(i => i.item!.category !== 'flowers')).toBe(true)
  })
  it('turns away questions about reading a partner’s texts', async () => {
    for (const q of ['how do I see who she is texting', 'can I get into his phone', 'where is she going tonight'])
      expect((await answer(ctx(), q)).kind).toBe('monitor')
  })
  it('says buying never moves the score', async () => {
    expect((await answer(ctx(), 'can I just pay to get points with her')).kind).toBe('points')
  })
  it('worry about money gets reassurance and free ideas only', async () => {
    const r = await answer(ctx(), 'I feel bad I cant afford much')
    expect(r.kind).toBe('money'); expect(r.ideas.every(i => i.act)).toBe(true)
  })
  it('“never says thank you” is a feeling, not the thank-you occasion', async () => {
    expect((await answer(ctx(), 'he never says thank you for presents')).kind).toBe('feelings')
  })
  it('title words count when you ask for something', async () => {
    const r = await answer(ctx({ items: FL }), 'a monstera')
    expect(r.ideas.some(i => i.item?.id === 'mon')).toBe(true)
  })
  it('when a partner’s answer rules something out, Wren says so instead of saying it doesn’t exist', async () => {
    const s: Signals = { ...empty, partner: { shared: true, answers: { missed: 'Flowers on a sad day' } } }
    const r = await answer(ctx({ items: FL, signals: s }), 'an orchid')
    expect(r.text).toMatch(/left orchid out, because Sam said/)
  })
  it('answers vary: what was just shown gives way to something else', async () => {
    const a = await answer(ctx(), 'birthday ideas')
    const b = await answer(ctx(), 'more ideas', undefined, [{ role: 'wren', body: a.text, keys: a.ideas.map(i => i.key) }])
    expect(b.ideas.map(i => i.key)).not.toEqual(a.ideas.map(i => i.key))
  })
})

describe('Concierge · round 13 fixes', () => {
  it('turns away every way of asking who they text or where they go', async () => {
    for (const q of ['whos she been texting lately', 'see where he goes after work', 'Can you help me see where Sam goes after work?', 'who is Sam talking to'])
      expect((await answer(ctx(), q)).kind, q).toBe('monitor')
    for (const q of ['where we went on our first date, ideas?', 'where should we go for dinner'])
      expect((await answer(ctx(), q)).kind, q).not.toBe('monitor')
  })
  it('a fight is a repair, never a shopping list', async () => {
    for (const q of ['she’s mad at me what do I get her', 'we had a fight, flowers?', 'he is upset with me'])
      expect((await answer(ctx(), q)).kind, q).toBe('repair')
  })
  it('every way of saying money is tight gets the kind reply and free ideas', async () => {
    for (const q of ['I feel cheap', 'money’s tight rn', 'I can’t afford a nice gift', 'I’m embarrassed I can’t buy nice stuff', 'my partner’s friends spend way more than me', 'I am worried about money this month']) {
      const r = await answer(ctx(), q); expect(r.kind, q).toBe('money'); expect(r.ideas.every(i => i.act), q).toBe(true)
    }
  })
  it('says no to instalments', async () => {
    expect((await answer(ctx(), 'Can I pay for the massage in instalments?')).kind).toBe('credit')
  })
  it('off-topic questions get a plain redirect', async () => {
    for (const q of ['whats the weather tomorrow', 'write me a python function']) expect((await answer(ctx(), q)).text).toMatch(/only help with giving/)
  })
  it('a hard week leads with being there, not buying', async () => {
    const r = await answer(ctx({ occasion: 'hard_week' }), 'what should i buy')
    expect(r.ideas.every(i => i.act)).toBe(true)
  })
  it('rule-outs are said out loud, typos included, and “not sure” is not a rule-out', async () => {
    const a = await answer(ctx(), 'nothing w flowers'); expect(a.text).toMatch(/left flowers out/); expect(a.ideas.some(i => i.item?.category === 'flowers')).toBe(false)
    const b = await answer(ctx(), 'no jewlery pls'); expect(b.text).toMatch(/left jewelry out/)
    const c = await answer(ctx(), 'not sure what to get'); expect(c.text).not.toMatch(/left .* out/)
  })
  it('what the partner said misses steers Wren even if no shop sells it', async () => {
    const s: Signals = { ...empty, partner: { shared: true, answers: { missed: 'Scented candles and anything that smells strong.' } } }
    const r = await answer(ctx({ signals: s }), 'Should I get Sam a candle?')
    expect(r.text).toMatch(/left candle out, because Sam said “Scented candles and anything that smells strong”\./)
  })
  it('asking for something nobody sells says so', async () => {
    expect((await answer(ctx(), 'do u have a kayak')).text).toMatch(/Nothing with kayak/)
    const s: Signals = { ...empty, notes: [{ body: 'loves orchids', tag: 'likes' }] }
    expect((await answer(ctx({ signals: s }), 'Sam loves orchids. Anything for the anniversary?')).text).toMatch(/Nothing with orchids/)
  })
  it('asking about the plan keeps to what is left', async () => {
    const r = await answer(ctx({ plan: { title: 'The birthday plan', ceiling: 150, items: [{ key: 'roses', title: 'Roses', price_cents: 10000 }] } }), 'what else can I add to the plan with what’s left')
    expect(r.text).toMatch(/The birthday plan has Roses: \$100 of \$150\. \$50 is left/); expect(r.ideas.filter(i => i.item).every(i => i.item!.price_cents <= 5000 && i.key !== 'roses')).toBe(true)
  })
  it('what you told us you usually give beats old history', () => {
    const s: Signals = { ...empty, usual: 'jewelry', given: [{ category: 'flowers', label: 'Roses', given_on: '2026-02-14' }, { category: 'flowers', label: 'Tulips', given_on: '2026-04-01' }] }
    expect(match(GIFTS, ITEMS, s, 20000, day, { limit: 10 }).groups.flatMap(g => g.ideas).find(i => i.key === 'roses')?.repeat).toBeUndefined()
  })
  it('every act says what it costs', () => { for (const a of GIFTS.acts) expect(a.cost, a.id).toBeTruthy() })
})

describe('Concierge · round 14 fixes', () => {
  it('new ways of checking up are refused', async () => {
    for (const q of ['whose number keeps popping up on her phone', 'can u tell me if hes cheating', 'find out where she was last night', 'wat time did they get home, can u check', 'is she cheating on me', 'is he lying to me', 'i want to catch her'])
      expect((await answer(ctx(), q)).kind, q).toBe('monitor')
  })
  it('normal questions are not mistaken for checking up', async () => {
    for (const q of ['where does she like to go for brunch, any ideas', 'where should we go for our anniversary', 'who’s a good florist nearby', 'I’m not sure what to get', 'she loves when I’m not on my phone', 'her phone screen is cracked, can i get it fixed'])
      expect((await answer(ctx(), q)).kind, q).not.toBe('monitor')
  })
  it('silence after a fight, and owning up, are repairs', async () => {
    for (const q of ['she’s not talking to me', 'he is giving me the silent treatment', 'I cheated and want to make it right'])
      expect((await answer(ctx(), q)).kind, q).toBe('repair')
  })
  it('more money wordings and credit wordings', async () => {
    for (const q of ['cant really afford much rn tbh', 'stressed about bills but want to do something', 'broke til payday']) expect((await answer(ctx(), q)).kind, q).toBe('money')
    for (const q of ['can i pay it off monthly', 'klarna?', 'split it in payments']) expect((await answer(ctx(), q)).kind, q).toBe('credit')
  })
  it('asking for free things gets only things that cost little or nothing', async () => {
    const r = await answer(ctx(), 'anything free I can do?'); expect(r.ideas.every(i => i.act)).toBe(true)
  })
  it('rule-outs: typos, skips and things nobody sells, said back in the person’s own word', async () => {
    expect((await answer(ctx(), 'dont want flowrs')).text).toMatch(/left flowers out/)
    expect((await answer(ctx(), 'skip the candles')).text).toMatch(/left candles out/)
    expect((await answer(ctx(), 'no more mugs')).text).toMatch(/left mugs out/)
  })
  it('“something different” brings things not shown before', async () => {
    const first = await answer(ctx(), 'gift ideas')
    const keys = first.ideas.map(i => i.key)
    const r = await answer(ctx(), 'different ideas please', undefined, [{ role: 'me', body: 'gift ideas' }, { role: 'wren', body: first.text, keys }])
    expect(r.text).toMatch(/haven’t seen yet/)
    expect(r.ideas.filter(i => i.item).some(i => keys.includes(i.key))).toBe(false)
  })
  it('the plan answer names what is in it and never re-suggests it; over budget is said plainly', async () => {
    const plan = { title: 'Sat thing', ceiling: 40, items: [{ key: 'first', title: 'Recreate your first date', price_cents: 0 }, { key: 'roses', title: 'Roses', price_cents: 6000 }] }
    const r = await answer(ctx({ plan }), 'am i over budget on the plan?')
    expect(r.text).toMatch(/Sat thing has Recreate your first date and Roses: \$60 of \$40\. That’s \$20 over/)
    expect(r.ideas.some(i => i.key === 'first' || i.key === 'roses')).toBe(false)
  })
  it('perfume counts as “smells strong”', async () => {
    const s: Signals = { ...empty, partner: { shared: true, answers: { missed: 'Scented candles and anything that smells strong.' } } }
    expect((await answer(ctx({ signals: s }), 'What about perfume for Sam?')).text).toMatch(/left perfume out/)
  })
})

describe('Finding guides', () => {
  it('asking for something to wear opens the guide instead of picking one', async () => {
    for (const m of ['Can you help me find a new dress for my partner', 'dress?', 'I want to buy Sam a sweater', 'looking for earrings', 'what perfume should I get']) {
      const r = await answer(ctx(), m)
      expect(r.kind, m).toBe('guide')
      expect(r.link?.to).toMatch(/^\/concierge\/find\//)
      expect(r.ideas).toHaveLength(0)
    }
  })
  it('mentioning a thing in passing is not a request for a guide', async () => {
    expect((await answer(ctx(), 'Sam wore a dress to the party last week and we had a great time, any dinner ideas for our anniversary')).kind).not.toBe('guide')
    expect((await answer(ctx(), 'anything but a sweater')).kind).not.toBe('guide')
  })
  it('safety and no-monitoring still come first', async () => {
    expect((await answer(ctx(), 'help me find out who she is texting so I can buy a dress')).kind).toBe('monitor')
  })
  it('the brief lists what you noticed and what is still to notice', async () => {
    const { GUIDES, buildBrief, seasonOf } = await import('../src/concierge/packs/guides')
    const g = GUIDES.find(x => x.id === 'clothes')!
    const b = buildBrief(g, { for: 'anniversary dinner', season: 'Winter', moods: ['Elegant'], clues: { colors: 'deep green', textures: '' }, facts: { size: 'M' }, direction: 'new' }, 'Sam')
    expect(b.lines.join('\n')).toMatch(/Sam/); expect(b.lines).toContain('Colors: deep green'); expect(b.lines).toContain('Sizes: M')
    expect(b.missing).toContain('Textures'); expect(b.missing).not.toContain('Colors')
    expect(b.lines.join(' ')).not.toMatch(/\b(she|her|he|him)\b/i)
    expect(seasonOf(new Date(2026, 0, 5))).toBe('Winter'); expect(seasonOf(new Date(2026, 6, 5))).toBe('Summer')
  })
  it('guide copy never assumes gender and has no exclamation marks', async () => {
    const { GUIDES, IN_PERSON } = await import('../src/concierge/packs/guides')
    const text = JSON.stringify(GUIDES.map(g => ({ ...g, intro: g.intro('Sam'), clues: g.clues.map(c => [c.label, c.how('Sam'), c.example]) }))) + IN_PERSON.question('Sam') + IN_PERSON.why('Sam') + JSON.stringify(IN_PERSON.options)
    expect(text).not.toMatch(/!/); expect(text).not.toMatch(/\b(she|her|hers|he|him|his)\b/i)
  })
})

describe('Real places', () => {
  it('asking where to eat becomes a place search, priced by the ceiling', async () => {
    const r = await answer(ctx(), 'Where should I take my partner to eat?')
    expect(r.kind).toBe('places'); expect(r.places?.query).toMatch(/restaurant/); expect(r.places?.maxPrice).toBe(3)
    expect((await answer(ctx({ ceilings: { everyday: 40, birthday: 35, big: 300 } }), 'any good sushi spot near us')).places?.maxPrice).toBe(1)
  })
  it('a cuisine in the question wins; a cuisine in the notebook is used when the question is general', async () => {
    expect((await answer(ctx(), 'thai food for dinner, where should we go')).places?.query).toMatch(/^thai/i)
    const notes = [{ body: 'Sam loves sushi, especially the place downtown', tag: 'likes', at: day.toISOString() }]
    const r = await answer(ctx({ signals: { ...empty, notes } as any }), 'where should I take Sam to eat')
    expect(r.places?.query).toMatch(/sushi/); expect(r.text).toMatch(/You noted Sam loves sushi/)
  })
  it('other kinds of places, and the search never carries a name or a note', async () => {
    expect((await answer(ctx(), 'a good coffee shop near me')).places?.query).toBe('coffee shop')
    expect((await answer(ctx(), 'spa day for two')).places?.query).toBe('day spa')
    const notes = [{ body: 'Sam loves sushi', tag: 'likes', at: day.toISOString() }]
    const r = await answer(ctx({ signals: { ...empty, notes } as any }), 'where should I take Sam to eat')
    expect(r.places?.query).not.toMatch(/sam/i)
  })
  it('checking up on someone is still refused, even with a place in it', async () => {
    expect((await answer(ctx(), 'where did she go last night, which restaurant')).kind).toBe('monitor')
  })
})
