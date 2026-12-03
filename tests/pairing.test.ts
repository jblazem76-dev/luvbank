import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { freshDb, rpc, as, newUser } from './db'

let db: PGlite
let alex: string, sam: string, stranger: string
beforeEach(async () => {
  db = await freshDb()
  alex = await newUser(db, 'alex@test.dev'); sam = await newUser(db, 'sam@test.dev'); stranger = await newUser(db, 'x@test.dev')
  await rpc(db, alex, 'save_onboarding', { p: { name: 'Alex', partner_name: 'Sam', onboarded: true } })
  await rpc(db, sam, 'save_onboarding', { p: { name: 'Sam', onboarded: true } })
  await rpc(db, stranger, 'save_onboarding', { p: { name: 'Stranger', onboarded: true } })
})

describe('Pairing security · nobody gets into a couple by guessing', () => {
  it('invite codes are long and random, not four digits', async () => {
    const inv = await rpc(db, alex, 'create_invite')
    expect(inv.code).toMatch(/^LUV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/)
  })

  it('joining is only a request: nothing is shared until the inviter confirms', async () => {
    const inv = await rpc(db, alex, 'create_invite')
    await rpc(db, sam, 'join_with_code', { p_code: inv.code })
    const me = await rpc(db, sam, 'get_me')
    expect(me.couple.status).toBe('requested')
    expect(me.partner).toBeNull()
    const seen = await as(db, sam, 'select id from profiles where id = $1', [alex])
    expect(seen).toHaveLength(0)
    await expect(rpc(db, sam, 'log_deposit', { p_act: 'time', p_effort: 'small', p_words: 'hi' })).rejects.toThrow()
    expect((await rpc(db, alex, 'pending_join')).name).toBe('Sam')
  })

  it('"That’s not my partner" removes them and retires the code', async () => {
    const inv = await rpc(db, alex, 'create_invite')
    await rpc(db, stranger, 'join_with_code', { p_code: inv.code })
    const after = await rpc(db, alex, 'decline_join')
    expect(after.couple.status).toBe('pending')
    expect(after.couple.b_id).toBeNull()
    expect(after.couple.code).not.toBe(inv.code)
    await expect(rpc(db, sam, 'join_with_code', { p_code: inv.code })).rejects.toThrow(/didn’t match/)
  })

  it('confirming pairs them', async () => {
    const inv = await rpc(db, alex, 'create_invite')
    await rpc(db, sam, 'join_with_code', { p_code: inv.code })
    const me = await rpc(db, alex, 'accept_join')
    expect(me.couple.status).toBe('active')
    expect(me.partner.name).toBe('Sam')
  })

  it('expired codes do not work', async () => {
    const inv = await rpc(db, alex, 'create_invite')
    await db.query(`update couples set expires_at = now() - interval '1 minute' where code = $1`, [inv.code])
    await expect(rpc(db, sam, 'join_with_code', { p_code: inv.code })).rejects.toThrow(/expired/)
  })

  it('guessing is capped at 10 tries an hour, and peeking counts as a try', async () => {
    for (let i = 0; i < 10; i++) await rpc(db, stranger, 'peek_invite', { p_code: `LUV-AAAA-AA${String(i).padStart(2, '2')}` })
    await expect(rpc(db, stranger, 'peek_invite', { p_code: 'LUV-AAAA-AAAA' })).rejects.toThrow(/Too many tries/)
  })

  it('the person waiting to join never sees the inviter’s code again or their record', async () => {
    const inv = await rpc(db, alex, 'create_invite')
    await rpc(db, sam, 'join_with_code', { p_code: inv.code })
    const r = await rpc(db, sam, 'create_invite')
    expect(r.code).toBeUndefined()
  })
})
