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
    expect(first.text).toMatch(/flowers keeps coming up/)
    const second = await answer(ctx({ signals: s }), 'more ideas', undefined, [{ role: 'wren', body: first.text }])
    expect(second.text).not.toMatch(/keeps coming up/)
    expect((await answer(ctx(), 'birthday ideas')).text).not.toMatch(/keeps coming up/)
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
