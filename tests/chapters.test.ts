import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { freshDb, pairedCouple, rpc, as } from './db'

let db: PGlite, alex: string, sam: string
beforeEach(async () => { db = await freshDb(); ({ alex, sam } = await pairedCouple(db)) })

describe('Chapters · private things stay private, even inside a couple', () => {
  it('dating notes, journal, list and the proposal plan are invisible to the partner', async () => {
    await rpc(db, alex, 'log_date', { p_who: 'J.', p_when: 'tonight' })
    await rpc(db, alex, 'add_journal', { p_prompt: '', p_body: 'Private thought' })
    await rpc(db, alex, 'save_looking_for', { p: { my_values: 'Kind', non_negotiables: ['Honest'] } })
    await rpc(db, alex, 'save_proposal', { p: { done: ['ring'], place: 'The overlook' } })
    await rpc(db, alex, 'save_next_chapter', { p: { fear: 'Turning into my parents' } })
    for (const t of ['dates', 'journal', 'looking_for', 'proposal_plan', 'next_chapter']) {
      expect(await as(db, sam, `select * from ${t}`)).toHaveLength(0)
      expect((await as(db, alex, `select * from ${t}`)).length).toBeGreaterThan(0)
    }
  })

  it('the proposal plan never notifies the partner', async () => {
    const before = (await as(db, sam, 'select count(*)::int as n from notifications'))[0].n
    await rpc(db, alex, 'save_proposal', { p: { done: ['ring', 'size'] } })
    expect((await as(db, sam, 'select count(*)::int as n from notifications'))[0].n).toBe(before)
  })

  it('a weekly reset shares only "heavy week", and only when chosen', async () => {
    await rpc(db, alex, 'save_reset', { p: { week: 'Heavy', proud: 'secret', share_heavy: false } })
    expect((await rpc(db, sam, 'partner_week')).heavy).toBe(false)
    await rpc(db, alex, 'save_reset', { p: { share_heavy: true } })
    const w = await rpc(db, sam, 'partner_week')
    expect(w.heavy).toBe(true)
    expect(JSON.stringify(w)).not.toContain('secret')
  })

  it('a couple only becomes engaged when both say yes', async () => {
    await rpc(db, alex, 'ask_chapter', { p_chapter: 'engaged' })
    expect((await rpc(db, alex, 'get_me')).couple.chapter).toBe('together')
    await expect(rpc(db, alex, 'answer_chapter', { p_yes: true })).rejects.toThrow()
    await rpc(db, sam, 'answer_chapter', { p_yes: true })
    expect((await rpc(db, alex, 'get_me')).couple.chapter).toBe('engaged')
  })

  it('ending a safety check-in deletes where and who', async () => {
    const c = await rpc(db, alex, 'start_checkin', { p_contact: 'Priya', p_place: 'Lupe’s', p_due: new Date(Date.now() + 3600e3).toISOString() })
    await rpc(db, alex, 'end_checkin', { p_id: c.id, p_status: 'ok' })
    const r = (await as(db, alex, 'select * from safety_checkins'))[0]
    expect(r.place).toBe(''); expect(r.contact_name).toBe('')
  })
})
