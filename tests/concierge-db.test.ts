import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { freshDb, newUser, pairedCouple, rpc, as } from './db'

let db: PGlite
beforeEach(async () => { db = await freshDb() })

async function shop(name = 'Clayworks') {
  const owner = await newUser(db, `${name}-${Math.random()}@shop.dev`)
  await rpc(db, owner, 'ensure_profile', { p_name: name })
  const s = await rpc(db, owner, 'concierge_apply_seller', { p_name: name, p_kind: 'shop', p_area: 'East Dallas', p_url: 'https://example.com' })
  await db.query(`update concierge_sellers set status = 'approved' where id = $1`, [s.id])
  const it = await rpc(db, owner, 'concierge_seller_item', { p_id: null, p: { title: 'Pour-over set', price_cents: 6400, category: 'kitchen', tags: ['coffee'] } })
  return { owner, seller: s, item: it }
}

describe('Concierge · Rule 4 at the query layer', () => {
  it('the giver profile, notebook, plans and chats are invisible to the partner', async () => {
    const { alex, sam } = await pairedCouple(db)
    await rpc(db, alex, 'concierge_save_intake', { p_answers: { why: 'avoid_wrong' }, p_done: true })
    await rpc(db, alex, 'concierge_add_note', { p_body: 'Puts the blue scarf back every time', p_tag: 'likes' })
    await rpc(db, alex, 'concierge_save_plan', { p_id: null, p_title: 'Birthday', p_moment: null, p_items: [] })
    await rpc(db, alex, 'concierge_chat_add', { p_role: 'me', p_body: 'What should I get Sam?', p_ideas: [] })
    for (const t of ['concierge_profile', 'concierge_notes', 'concierge_plans', 'concierge_chats'])
      expect((await as(db, sam, `select count(*)::int n from ${t}`))[0].n).toBe(0)
  })

  it('the receiving profile reaches the partner only while shared, and hard days only as dates', async () => {
    const { alex, sam } = await pairedCouple(db)
    await rpc(db, sam, 'concierge_save_receiving', { p_answers: { surprise: 'Depends' }, p_shared: false })
    const today = new Date().toISOString().slice(0, 10)
    await rpc(db, sam, 'concierge_add_hard_day', { p_day: today.replace(/^\d{4}/, '2020'), p_note: 'The day Mum died' })
    await rpc(db, sam, 'concierge_add_hard_day', { p_day: '2020-01-01' === today ? '2020-06-01' : '2020-01-01', p_note: 'Another' })
    expect((await rpc(db, alex, 'concierge_partner')).shared).toBe(false)
    expect((await as(db, alex, 'select count(*)::int n from concierge_receiving'))[0].n).toBe(0)
    expect((await as(db, alex, 'select count(*)::int n from concierge_hard_days'))[0].n).toBe(0)
    await rpc(db, sam, 'concierge_save_receiving', { p_answers: null, p_shared: true })
    const p = await rpc(db, alex, 'concierge_partner')
    expect(p.shared).toBe(true)
    expect(p.answers.surprise).toBe('Depends')
    expect(p.hard_today).toBe(false) // answers shared, hard days not: the giver learns nothing about hard days
    await rpc(db, sam, 'concierge_share_hard_days', { p_on: true })
    const q = await rpc(db, alex, 'concierge_partner')
    expect(q.hard_today).toBe(true)
    expect(q.hard_days).toBeUndefined()
    expect(JSON.stringify(q)).not.toContain('Mum')
  })

  it('hard days can be shared on their own, without any receiving answers', async () => {
    const { alex, sam } = await pairedCouple(db)
    await rpc(db, sam, 'concierge_save_receiving', { p_answers: { surprise: 'Depends', missed: 'Candles' }, p_shared: false })
    await rpc(db, sam, 'concierge_add_hard_day', { p_day: new Date().toISOString().slice(0, 10).replace(/^\d{4}/, '2019'), p_note: 'Dad' })
    expect((await rpc(db, alex, 'concierge_partner')).hard_today).toBe(false)
    await rpc(db, sam, 'concierge_share_hard_days', { p_on: true })
    const p = await rpc(db, alex, 'concierge_partner')
    expect(p).toEqual({ shared: false, hard_today: true })
    await rpc(db, sam, 'concierge_share_hard_days', { p_on: false })
    expect((await rpc(db, alex, 'concierge_partner')).hard_today).toBe(false)
  })

  it('a seller sees totals for its own items, never who or why, and nobody can write to the catalog directly', async () => {
    const { alex } = await pairedCouple(db)
    const { owner, item } = await shop()
    const other = await shop('Other shop')
    await rpc(db, alex, 'concierge_seen', { p_items: [item.id] })
    await rpc(db, alex, 'concierge_visit', { p_item: item.id })
    await rpc(db, alex, 'concierge_feedback_add', { p_item: item.id, p_reason: 'given' })
    const d = await rpc(db, owner, 'concierge_seller_dashboard')
    expect(d.month).toEqual({ shown: 1, visits: 1 })
    expect(JSON.stringify(d)).not.toContain(alex)
    await rpc(db, alex, 'concierge_seen', { p_items: [item.id] }); await rpc(db, alex, 'concierge_visit', { p_item: item.id })
    expect((await rpc(db, owner, 'concierge_seller_dashboard')).month).toEqual({ shown: 1, visits: 1 })
    await expect(as(db, owner, 'select count(*)::int n from concierge_count_log')).rejects.toThrow(/permission/)
    expect((await as(db, owner, 'select count(*)::int n from concierge_feedback'))[0].n).toBe(0)
    expect((await as(db, other.owner, 'select count(*)::int n from concierge_stats'))[0].n).toBe(0)
    await expect(as(db, alex, `update concierge_items set price_cents = 1`)).rejects.toThrow()
    await expect(rpc(db, alex, 'concierge_seller_item', { p_id: item.id, p: { sponsored: true } })).rejects.toThrow()
  })

  it('a pending shop is not in the catalog until approved', async () => {
    const { alex } = await pairedCouple(db)
    const o = await newUser(db, 'new@shop.dev'); await rpc(db, o, 'ensure_profile', { p_name: 'New' })
    await rpc(db, o, 'concierge_apply_seller', { p_name: 'New shop', p_kind: 'shop', p_area: '', p_url: '' })
    await rpc(db, o, 'concierge_seller_item', { p_id: null, p: { title: 'Thing', price_cents: 100, category: 'gift' } })
    expect((await as(db, alex, `select count(*)::int n from concierge_items`))[0].n).toBe(0)
    expect((await as(db, o, `select count(*)::int n from concierge_items`))[0].n).toBe(1)
  })

  it('reminders are discreet: no name, no day, no product, and only once', async () => {
    const { alex } = await pairedCouple(db)
    await rpc(db, alex, 'concierge_save_intake', { p_answers: {}, p_remind: 14 })
    const soon = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
    await rpc(db, alex, 'concierge_add_moment', { p_kind: 'birthday', p_label: 'Sam’s birthday', p_on: soon })
    expect((await rpc(db, alex, 'concierge_tick')).sent).toBe(1)
    expect((await rpc(db, alex, 'concierge_tick')).sent).toBe(0)
    const n = await as(db, alex, `select title, body from notifications where kind = 'concierge'`)
    expect(n).toHaveLength(1)
    expect(n[0].title).toMatch(/^Something’s coming up in 10 days\.$/)
    expect(n[0].title + n[0].body).not.toMatch(/Sam|birthday/i)
  })

  it('export carries the whole Concierge, and delete removes it all', async () => {
    const { alex, sam } = await pairedCouple(db)
    await rpc(db, alex, 'concierge_save_intake', { p_answers: { feel: 'enjoy' }, p_done: true })
    await rpc(db, alex, 'concierge_add_note', { p_body: 'Running low on the good tea', p_tag: 'running_low' })
    await rpc(db, sam, 'concierge_add_note', { p_body: 'not Alex’s', p_tag: 'likes' })
    const x = await rpc(db, alex, 'export_mine')
    expect(x.concierge.notebook).toHaveLength(1)
    expect(x.concierge.giver_profile.answers.feel).toBe('enjoy')
    await rpc(db, alex, 'concierge_delete_all')
    expect((await as(db, alex, 'select count(*)::int n from concierge_notes'))[0].n).toBe(0)
    expect((await as(db, sam, 'select count(*)::int n from concierge_notes'))[0].n).toBe(1)
  })

  it('after the day, what was given goes into the giver’s own history', async () => {
    const { alex } = await pairedCouple(db)
    const p = await rpc(db, alex, 'concierge_save_plan', { p_id: null, p_title: 'Birthday', p_moment: null, p_items: [] })
    await rpc(db, alex, 'concierge_outcome', { p_plan: p.id, p_label: 'Birthday', p_landed: 'landed', p_note: 'quiet smile', p_given: [{ category: 'kitchen', label: 'Pour-over set' }] })
    expect((await as(db, alex, `select category from concierge_given`))[0].category).toBe('kitchen')
    expect((await as(db, alex, `select done from concierge_plans`))[0].done).toBe(true)
  })
})

describe('Concierge · round 12', () => {
  it('listing links must be web addresses, and visits only hand back web addresses', async () => {
    const { owner, item } = await shop()
    for (const bad of ['javascript:alert(1)', 'not a link', 'stemsandroots.example/x'])
      await expect(rpc(db, owner, 'concierge_seller_item', { p_id: item.id, p: { url: bad } })).rejects.toThrow(/https/)
    await rpc(db, owner, 'concierge_seller_item', { p_id: item.id, p: { url: 'https://shop.example/pour' } })
    expect((await rpc(db, owner, 'concierge_visit', { p_item: item.id })).url).toBe('https://shop.example/pour')
    await expect(rpc(db, owner, 'concierge_seller_item', { p_id: item.id, p: { price_cents: 20000000 } })).rejects.toThrow()
  })
  it('the dashboard has numbers for each listing, still never who', async () => {
    const { alex } = await pairedCouple(db)
    const { owner, item } = await shop()
    await rpc(db, alex, 'concierge_seen', { p_items: [item.id] })
    const d = await rpc(db, owner, 'concierge_seller_dashboard')
    expect(d.items[0].shown).toBe(1); expect(JSON.stringify(d)).not.toContain(alex)
  })
})

describe('Receipts and Their usuals', () => {
  it('a meal keeps dish names and who had them; prices never stay, and only the owner can read it', async () => {
    const { alex, sam } = await pairedCouple(db)
    await rpc(db, alex, 'concierge_meal_save', { p_place: 'Willow & Rye', p_items: [{ name: 'Brisket plate 18.50', who: 'them', loved: true }, { name: 'Peach cobbler', who: 'shared' }, { name: 'x', who: 'me' }] })
    const m = await as(db, alex, 'select place, items from concierge_meals')
    expect(m).toHaveLength(1)
    expect(m[0].items.map((i: any) => i.name)).toEqual(['Brisket plate', 'Peach cobbler'])
    expect(JSON.stringify(m[0].items)).not.toMatch(/18|\$/)
    expect((await as(db, sam, 'select count(*)::int n from concierge_meals'))[0].n).toBe(0)
  })

  it('a venue receipt code shows dishes only, can be saved once, and the venue sees counts, not people', async () => {
    const { owner, seller } = await shop('Rusty Fork')
    const { alex, sam } = await pairedCouple(db)
    const r = await rpc(db, owner, 'concierge_receipt_create', { p_seller: seller.id, p_items: [{ name: 'Fish tacos' }, { name: 'Lime pie' }] })
    const opened = await rpc(db, alex, 'concierge_receipt_open', { p_id: r.id })
    expect(opened.place).toBe('Rusty Fork'); expect(opened.items.map((i: any) => i.name)).toEqual(['Fish tacos', 'Lime pie'])
    await rpc(db, alex, 'concierge_meal_save', { p_place: opened.place, p_items: [{ name: 'Fish tacos', who: 'them', loved: true }], p_receipt: r.id })
    await expect(rpc(db, sam, 'concierge_receipt_open', { p_id: r.id })).rejects.toThrow(/already saved/)
    const counts = await rpc(db, owner, 'concierge_receipt_counts', { p_seller: seller.id })
    expect(counts).toEqual({ made: 1, saved: 1 })
    await expect(as(db, owner, 'select count(*)::int n from concierge_receipts')).rejects.toThrow(/permission/)
    await expect(rpc(db, alex, 'concierge_receipt_create', { p_seller: seller.id, p_items: [{ name: 'Free pie' }] })).rejects.toThrow()
  })

  it('a register key makes receipt codes; only its hash is stored, and the app itself cannot call the register route', async () => {
    const { owner, seller } = await shop('Rusty Fork')
    const { key } = await rpc(db, owner, 'concierge_pos_key_new', { p_seller: seller.id })
    expect(key).toMatch(/^lbpos_[0-9a-f]{64}$/)
    const row = (await db.query<any>('select pos_key_hash from concierge_sellers where id = $1', [seller.id])).rows[0]
    expect(row.pos_key_hash).not.toContain(key)
    const r = (await db.query<any>(`select public.concierge_receipt_from_pos($1, $2::jsonb) r`, [key, JSON.stringify([{ name: 'Brisket' }])])).rows[0].r
    expect(r.place).toBe('Rusty Fork')
    await expect(db.query(`select public.concierge_receipt_from_pos('lbpos_wrong', '[{"name":"x y"}]'::jsonb)`)).rejects.toThrow()
    await expect(rpc(db, owner, 'concierge_receipt_from_pos', { p_key: key, p_items: [{ name: 'Brisket' }] })).rejects.toThrow()
  })

  it('deleting Concierge data deletes meals', async () => {
    const { alex } = await pairedCouple(db)
    await rpc(db, alex, 'concierge_meal_save', { p_place: '', p_items: [{ name: 'Ramen', who: 'them' }] })
    await rpc(db, alex, 'concierge_delete_all')
    expect((await as(db, alex, 'select count(*)::int n from concierge_meals'))[0].n).toBe(0)
  })
})
