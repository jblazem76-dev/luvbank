import { describe, it, expect, beforeAll } from 'vitest'
import { newRecoveryCode, isRecoveryCode, tidyCode, lockNew, unlock } from '../src/lib/personal'
import { sealWith, openWith } from '../src/lib/seal'
import { freshDb, newUser, rpc, as } from './db'

describe('personal key and recovery code', () => {
  it('makes a 12-word code that checks out, however it is typed', () => {
    const c = newRecoveryCode()
    expect(c.split(' ')).toHaveLength(12)
    expect(isRecoveryCode('  ' + c.toUpperCase().replace(/ /g, ',  ') + '\n')).toBe(true)
    expect(tidyCode(c.toUpperCase())).toBe(c)
    expect(isRecoveryCode(c.split(' ').reverse().join(' '))).toBe(false)
  })
  it('a new phone opens old pages with the code, and the wrong code opens nothing', async () => {
    const code = newRecoveryCode()
    const { stored, key } = await lockNew(code)
    const page = await sealWith(key, 'What I didn’t say at dinner.')
    expect(JSON.stringify(stored)).not.toContain(code.split(' ')[0] + ' ')
    const again = await unlock(code, stored)
    expect(await openWith(again, page)).toBe('What I didn’t say at dinner.')
    await expect(unlock(newRecoveryCode(), stored)).rejects.toBeTruthy()
  })
})

describe('the stored copy of the key', () => {
  let db: Awaited<ReturnType<typeof freshDb>>; let a: string; let b: string
  beforeAll(async () => { db = await freshDb(); a = await newUser(db, 'a@test.dev'); b = await newUser(db, 'b@test.dev'); await rpc(db, a, 'ensure_profile', { p_name: 'A' }); await rpc(db, b, 'ensure_profile', { p_name: 'B' }) })
  it('starts empty, then holds only what the phone sent', async () => {
    expect(await rpc(db, a, 'my_key')).toBeNull()
    await rpc(db, a, 'set_my_key', { p_wrapped: 's1:abc.def', p_salt: 'c2FsdA==', p_iters: 600000 })
    expect((await rpc(db, a, 'my_key')).wrapped).toBe('s1:abc.def')
  })
  it('is never anyone else’s to read', async () => {
    expect(await rpc(db, b, 'my_key')).toBeNull()
    await expect(as(db, b, 'select * from personal_keys')).rejects.toBeTruthy()
  })
  it('isn’t replaced by accident, only by starting fresh', async () => {
    await expect(rpc(db, a, 'set_my_key', { p_wrapped: 's1:new.key', p_salt: 'eA==', p_iters: 600000 })).rejects.toThrow(/already has a private key/)
    await rpc(db, a, 'set_my_key', { p_wrapped: 's1:new.key', p_salt: 'eA==', p_iters: 600000, p_fresh: true })
    expect((await rpc(db, a, 'my_key')).wrapped).toBe('s1:new.key')
  })
  it('refuses a weak or unsealed copy', async () => {
    await expect(rpc(db, b, 'set_my_key', { p_wrapped: 'plain words', p_salt: 'eA==', p_iters: 600000 })).rejects.toBeTruthy()
    await expect(rpc(db, b, 'set_my_key', { p_wrapped: 's1:a.b', p_salt: 'eA==', p_iters: 1000 })).rejects.toBeTruthy()
  })
  it('stores journal and notebook text sealed, as sent', async () => {
    await rpc(db, a, 'add_journal', { p_prompt: '', p_body: 's1:iv.ciphertext' })
    const rows = await as(db, a, 'select body from journal')
    expect(rows[0].body).toBe('s1:iv.ciphertext')
  })
})
