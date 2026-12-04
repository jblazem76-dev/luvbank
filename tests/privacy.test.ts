import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { freshDb, newUser, pairedCouple, rpc, as } from './db'

let db: PGlite
beforeEach(async () => { db = await freshDb() })

async function single(path = 'single') {
  const u = await newUser(db, `${path}-${Math.random()}@test.dev`)
  await rpc(db, u, 'save_onboarding', { p: { name: 'Jordan', start_path: path } })
  return u
}

describe('Privacy controls · round 4', () => {
  it('opening an invite does not lock your path, and the invite can be taken back', async () => {
    const u = await single('single')
    await rpc(db, u, 'create_invite', {})
    await rpc(db, u, 'set_path', { p_path: 'dating' })
    expect((await as(db, u, 'select start_path from profiles where id = auth.uid()'))[0].start_path).toBe('dating')
    expect((await rpc(db, u, 'cancel_invite', {})).cancelled).toBe(true)
    expect((await as(db, u, 'select count(*)::int n from couples where a_id = auth.uid()'))[0].n).toBe(0)
  })

  it('a date and a journal entry can be deleted, only by their owner', async () => {
    const u = await single('dating'); const other = await single('dating')
    const d = await rpc(db, u, 'log_date', { p_who: 'Theo', p_when: 'tonight' })
    await expect(rpc(db, other, 'delete_date', { p_id: d.id })).rejects.toThrow()
    await rpc(db, u, 'delete_date', { p_id: d.id })
    expect((await as(db, u, 'select count(*)::int n from dates'))[0].n).toBe(0)
    await rpc(db, u, 'add_journal', { p_prompt: 'p', p_body: 'private words' })
    const j = (await as(db, u, 'select id from journal'))[0]
    await rpc(db, u, 'delete_journal', { p_id: j.id })
    expect((await as(db, u, 'select count(*)::int n from journal'))[0].n).toBe(0)
  })

  it('export includes your own dates and journal, and nobody else’s', async () => {
    const u = await single('dating'); const other = await single('dating')
    await rpc(db, u, 'log_date', { p_who: 'Theo', p_when: 'tonight' })
    await rpc(db, other, 'log_date', { p_who: 'Someone else', p_when: 'tonight' })
    await rpc(db, u, 'add_journal', { p_prompt: 'p', p_body: 'mine' })
    const x = await rpc(db, u, 'export_mine', {})
    expect(x.dates.map((d: any) => d.who)).toEqual(['Theo'])
    expect(x.journal[0].body).toBe('mine')
  })

  it('an unpaired person can delete their account; a paired one is told to unpair first', async () => {
    const u = await single('dating')
    await rpc(db, u, 'log_date', { p_who: 'Theo', p_when: 'tonight' })
    await rpc(db, u, 'delete_my_account', {})
    expect((await db.query(`select count(*)::int n from public.profiles where id = '${u}'`)).rows[0]).toEqual({ n: 0 })
    const { alex } = await pairedCouple(db)
    await expect(rpc(db, alex, 'delete_my_account', {})).rejects.toThrow(/Unpair first/)
  })
})
