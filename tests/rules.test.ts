import { describe, it, expect, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { freshDb, pairedCouple, rpc, as, newUser } from './db'

let db: PGlite, alex: string, sam: string
beforeEach(async () => {
  db = await freshDb()
  ;({ alex, sam } = await pairedCouple(db))
}, 60_000)

const score = async (uid: string) => (await rpc(db, uid, 'get_home')).score as number

describe('Rule 1 · Nothing counts until the other person confirms it', () => {
  it('a pending deposit never moves the score', async () => {
    const before = await score(alex)
    await rpc(db, alex, 'log_deposit', { p_act: 'time', p_effort: 'planned', p_words: 'Coffee on the porch' })
    expect(await score(alex)).toBe(before)
    expect(await score(sam)).toBe(before)
  })

  it('it counts once the receiver confirms, and the value matches the canvas (+24)', async () => {
    const before = await score(alex)
    const d = await rpc(db, alex, 'log_deposit', { p_act: 'time', p_effort: 'planned', p_words: 'Coffee on the porch' })
    expect(d.value).toBe(24)
    await rpc(db, sam, 'confirm_deposit', { p_id: d.id })
    expect(await score(alex)).toBe(before + 24)
  })

  it('the logger cannot confirm their own deposit', async () => {
    const d = await rpc(db, alex, 'log_deposit', { p_act: 'words', p_effort: 'small', p_words: 'x' })
    await expect(rpc(db, alex, 'confirm_deposit', { p_id: d.id })).rejects.toThrow(/Only the person it was for/)
  })

  it('"This didn’t land" counts nothing', async () => {
    const before = await score(alex)
    const d = await rpc(db, alex, 'log_deposit', { p_act: 'words', p_effort: 'big', p_words: 'x' })
    await rpc(db, sam, 'didnt_land', { p_id: d.id, p_reason: 'not_care', p_words: '' })
    expect(await score(alex)).toBe(before)
  })

  it('a withdrawal does not count until the subject replies', async () => {
    const before = await score(alex)
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'missed_promise', p_words: 'You said you’d call' })
    expect(await score(alex)).toBe(before)
    await rpc(db, alex, 'reply_withdrawal', { p_id: w.id, p_kind: 'fair', p_words: '' })
    expect(await score(alex)).toBe(before - 20)
  })

  it('no client can write the tables directly (no path around confirmation)', async () => {
    const d = await rpc(db, alex, 'log_deposit', { p_act: 'words', p_effort: 'small', p_words: 'x' })
    await expect(as(db, alex, `update deposits set status = 'confirmed' where id = $1`, [d.id])).rejects.toThrow()
    await expect(as(db, alex, `insert into deposits (couple_id, logger_id, receiver_id, act, effort, value, status)
      select couple_id, logger_id, receiver_id, act, effort, 999, 'confirmed' from deposits where id = $1`, [d.id])).rejects.toThrow()
  })

  it('there is no timer: a deposit left alone stays pending', async () => {
    const d = await rpc(db, alex, 'log_deposit', { p_act: 'words', p_effort: 'small', p_words: 'x' })
    await db.exec(`update deposits set created_at = now() - interval '90 days'`)
    await rpc(db, alex, 'get_home')
    const rows = await as(db, alex, 'select status from deposits where id = $1', [d.id])
    expect(rows[0].status).toBe('pending')
  })
})

describe('Rule 2 · The subject of a withdrawal always gets a reply path', () => {
  for (const kind of ['fair', 'more', 'not_how']) {
    it(`the subject can reply "${kind}"`, async () => {
      const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'how_said', p_words: 'It stung' })
      const r = await rpc(db, alex, 'reply_withdrawal', { p_id: w.id, p_kind: kind, p_words: 'context' })
      expect(r.reply_kind).toBe(kind)
    })
  }

  it('the subject can still reply after asking for time', async () => {
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'other', p_words: 'x' })
    await rpc(db, alex, 'reply_later', { p_id: w.id })
    const r = await rpc(db, alex, 'reply_withdrawal', { p_id: w.id, p_kind: 'not_how', p_words: '' })
    expect(r.reply_kind).toBe('not_how')
  })

  it('the withdrawal reaches the subject as a decision on their Home', async () => {
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'left_out', p_words: 'x' })
    const home = await rpc(db, alex, 'get_home')
    expect(home.decisions.some((d: any) => d.id === w.id && d.type === 'withdrawal')).toBe(true)
  })

  it('only the subject can reply; the logger cannot answer for them', async () => {
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'left_out', p_words: 'x' })
    await expect(rpc(db, sam, 'reply_withdrawal', { p_id: w.id, p_kind: 'fair' })).rejects.toThrow()
  })

  it('"That’s not how it went" is held, not counted', async () => {
    const before = await score(alex)
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'missed_promise', p_words: 'x' })
    await rpc(db, alex, 'reply_withdrawal', { p_id: w.id, p_kind: 'not_how', p_words: '' })
    expect(await score(alex)).toBe(before)
  })
})

describe('Rule 3 · A repair does not erase a withdrawal', () => {
  it('after a repair both stay in the record, visible to both', async () => {
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'missed_promise', p_words: 'You said you’d call' })
    await rpc(db, alex, 'reply_withdrawal', { p_id: w.id, p_kind: 'fair' })
    const r = await rpc(db, alex, 'log_repair', { p_withdrawal: w.id, p_own: 'That’s on me', p_differently: 'Calendar' })
    await rpc(db, sam, 'respond_repair', { p_id: r.id, p_response: 'thanks' })
    for (const uid of [alex, sam]) {
      const items = (await rpc(db, uid, 'get_record')).items
      const item = items.find((i: any) => i.id === w.id)
      expect(item.words).toBe('You said you’d call')
      expect(item.repairs).toHaveLength(1)
    }
  })

  it('a repair recovers most, not all, of the weight', async () => {
    const before = await score(alex)
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'missed_promise', p_words: 'x' })
    await rpc(db, alex, 'reply_withdrawal', { p_id: w.id, p_kind: 'fair' })
    await rpc(db, alex, 'log_repair', { p_withdrawal: w.id, p_own: 'mine', p_differently: '' })
    expect(await score(alex)).toBe(before - 4) // 20 weight, 80% back same day
  })

  it('nothing can be deleted or reworded, even by the database owner', async () => {
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'other', p_words: 'original' })
    await expect(db.query('delete from withdrawals where id = $1', [w.id])).rejects.toThrow(/never deleted/)
    await expect(db.query(`update withdrawals set words = 'softer' where id = $1`, [w.id])).rejects.toThrow(/stays as it was said/)
  })
})

describe('Rule 4 · Private stays private (enforced in the database)', () => {
  it('drafts are invisible to the partner', async () => {
    await rpc(db, sam, 'save_draft', { p_kind: 'withdrawal', p_payload: { words: 'not ready to send' } })
    expect(await as(db, alex, 'select * from drafts')).toHaveLength(0)
    expect(await as(db, sam, 'select * from drafts')).toHaveLength(1)
  })

  it('accountant notes are invisible to the partner', async () => {
    await rpc(db, sam, 'add_accountant_note', { p_topic: 'pattern', p_body: 'You named two things this week.' })
    expect(await as(db, alex, 'select * from accountant_notes')).toHaveLength(0)
  })

  it('hopes and private settings are invisible to the partner', async () => {
    await rpc(db, sam, 'update_profile', { p: { hopes: ['Rebuilding trust after something hard'] } })
    expect(await as(db, alex, 'select * from profile_private where user_id = $1', [sam])).toHaveLength(0)
  })

  it('game answers stay hidden until both have finished', async () => {
    const st = await rpc(db, alex, 'game_open', { p_game: 'state_of_us', p_period: '2026-12' })
    const sid = st.session.id
    await rpc(db, alex, 'game_save', { p_session: sid, p_answers: { well: 'Sunday walks' }, p_finished: true })
    expect(await as(db, sam, 'select * from game_answers where user_id = $1', [alex])).toHaveLength(0)
    expect((await rpc(db, sam, 'game_state', { p_session: sid })).partner).toBeNull()
    await rpc(db, sam, 'game_save', { p_session: sid, p_answers: { well: 'Long dinners' }, p_finished: true })
    expect(await as(db, sam, 'select * from game_answers where user_id = $1', [alex])).toHaveLength(1)
    expect((await rpc(db, sam, 'game_state', { p_session: sid })).partner.answers.well).toBe('Sunday walks')
  })

  it('an outsider sees nothing of the couple', async () => {
    const eve = await newUser(db, 'eve@test.dev')
    await rpc(db, eve, 'ensure_profile', { p_name: 'Eve' })
    await rpc(db, alex, 'log_deposit', { p_act: 'words', p_effort: 'small', p_words: 'x' })
    for (const t of ['deposits', 'withdrawals', 'couples', 'notifications'])
      expect(await as(db, eve, `select * from ${t}`)).toHaveLength(0)
    expect(await as(db, eve, 'select * from profiles where id <> $1', [eve])).toHaveLength(0)
  })

  it('a personal LuvVault account is invisible to the partner', async () => {
    const a = await rpc(db, sam, 'vault_open', { p_addon: 'verse', p_scope: 'personal' })
    await rpc(db, sam, 'vault_add', { p_account: a.id, p_kind: 'note', p_body: { text: 'mine' } })
    expect(await as(db, alex, 'select * from vault_accounts')).toHaveLength(0)
    expect(await as(db, alex, 'select * from vault_entries')).toHaveLength(0)
  })

  it('a joint account opens only when both say yes', async () => {
    const a = await rpc(db, alex, 'vault_open', { p_addon: 'pray', p_scope: 'joint' })
    expect(a.status).toBe('asked')
    await expect(rpc(db, alex, 'vault_add', { p_account: a.id, p_kind: 'request', p_body: {} })).rejects.toThrow()
    const b = await rpc(db, sam, 'vault_open', { p_addon: 'pray', p_scope: 'joint' })
    expect(b.status).toBe('active')
  })

  it('read status is shared only when the reader allows it', async () => {
    await rpc(db, alex, 'update_profile', { p: { read_status: false } })
    const w = await rpc(db, sam, 'log_withdrawal', { p_kind: 'other', p_words: 'x' })
    await rpc(db, alex, 'mark_withdrawal_read', { p_id: w.id })
    const home = await rpc(db, sam, 'get_home')
    expect(home.open_named[0].read_at).toBeNull()
  })
})
