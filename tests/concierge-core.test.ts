import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { match, answer, mmdd, type Item, type Signals } from '../src/concierge/core'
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
    const s: Signals = { ...empty, partner: { shared: true, answers: {}, hard_days: [mmdd(day)] } }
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
    const r = await answer(ctx({ signals: { ...empty, partner: { shared: true, answers: {}, hard_days: [mmdd(day)] } } }), 'what should I get her?')
    expect(r.ideas).toHaveLength(0); expect(r.text).toMatch(/hard day/)
  })
})
