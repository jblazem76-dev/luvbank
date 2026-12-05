import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { freshDb, newUser, pairedCouple, rpc, as } from './db'

let db: PGlite
beforeEach(async () => { db = await freshDb() })

async function single(path = 'single') {
  const u = await newUser(db, `${path}-${Math.random()}@test.dev`)
  await rpc(db, u, 'save_onboarding', { p: { name: 'Marcus', start_path: path } })
  return u
}

describe('Paths · starting again, and changing your path', () => {
  it('"starting again" is a valid path', async () => {
    const u = await single('again')
    expect((await as(db, u, 'select start_path from profiles where id = auth.uid()'))[0].start_path).toBe('again')
  })

  it('a person on a personal path can switch between single, dating, starting again and on my own', async () => {
    const u = await single('single')
    for (const p of ['dating', 'again', 'solo', 'single']) {
      await rpc(db, u, 'set_path', { p_path: p })
      expect((await as(db, u, 'select start_path from profiles where id = auth.uid()'))[0].start_path).toBe(p)
    }
  })

  it('someone not yet paired can move to a couple chapter; anyone paired is refused', async () => {
    const u = await single('single')
    for (const p of ['together', 'engaged', 'married', 'rebuilding']) {
      await rpc(db, u, 'set_path', { p_path: p })
      expect((await as(db, u, 'select start_path from profiles where id = auth.uid()'))[0].start_path).toBe(p)
    }
    await expect(rpc(db, u, 'set_path', { p_path: 'nonsense' })).rejects.toThrow()
    const { alex } = await pairedCouple(db)
    await expect(rpc(db, alex, 'set_path', { p_path: 'single' })).rejects.toThrow()
  })

  it('a date can be logged after it happened, but not in the future', async () => {
    const u = await single('again')
    const d = await rpc(db, u, 'log_date', { p_who: 'R.', p_when: 'tonight', p_on: '2026-11-20' })
    expect(d.on_date).toBe('2026-11-20')
    expect(d.plan_when).toBe('past')
    await expect(rpc(db, u, 'log_date', { p_who: 'R.', p_when: 'tonight', p_on: '2099-01-01' })).rejects.toThrow()
  })

  it('a check-in time that already passed is refused', async () => {
    const u = await single('dating')
    await expect(rpc(db, u, 'start_checkin', { p_contact: 'Priya', p_place: 'Cafe', p_due: new Date(Date.now() - 60_000).toISOString() })).rejects.toThrow()
    const ok = await rpc(db, u, 'start_checkin', { p_contact: 'Priya', p_place: 'Cafe', p_due: new Date(Date.now() + 3_600_000).toISOString() })
    expect(ok.status).toBe('active')
  })
})

describe('Debrief · checks the person’s own list', () => {
  it('stores met / crossed per non-negotiable, and lets every fit chip be cleared', async () => {
    const u = await newUser(db, 'sim@test.dev')
    await rpc(db, u, 'save_onboarding', { p: { name: 'Simone', start_path: 'dating' } })
    const d = await rpc(db, u, 'log_date', { p_who: 'K.', p_when: 'tonight' })
    await rpc(db, u, 'debrief_date', { p_id: d.id, p: { feel: 'Unsettled', fit: ['Kind'], list_check: { 'Respects my pace': 'crossed' } } })
    let r = (await as(db, u, 'select fit, list_check from dates where id = $1', [d.id]))[0]
    expect(r.list_check['Respects my pace']).toBe('crossed')
    await rpc(db, u, 'debrief_date', { p_id: d.id, p: { fit: [] } })
    r = (await as(db, u, 'select fit, list_check from dates where id = $1', [d.id]))[0]
    expect(r.fit).toEqual([])
    expect(r.list_check['Respects my pace']).toBe('crossed')
  })
})
