// Demo mode: the real schema and rules, running in the browser on PGlite.
// Same migrations as Supabase, same row-level security. Used until the live project is connected.
import { PGlite } from '@electric-sql/pglite'
import type { Backend, User, TableOpts } from './backend'
import { toast } from '../ui/kit'
import shim from '../../db/local/shim.sql?raw'
import m1 from '../../db/migrations/0001_schema.sql?raw'
import m2 from '../../db/migrations/0002_logic.sql?raw'
import m3 from '../../db/migrations/0003_realtime.sql?raw'
import m4 from '../../db/migrations/0004_pairing_security.sql?raw'
import m5 from '../../db/migrations/0005_chapters.sql?raw'
import m6 from '../../db/migrations/0006_paths.sql?raw'
import m7 from '../../db/migrations/0007_privacy_controls.sql?raw'

const VERSION = 'v5'
const STORE = `idb://luvbank-demo-${VERSION}`
const KEY_USER = 'lb-demo-user'
export const PEOPLE = [
  { email: 'alex@demo.luvbank.io', name: 'Alex' },
  { email: 'sam@demo.luvbank.io', name: 'Sam' },
  { email: 'maya@demo.luvbank.io', name: 'Maya' },
]
const PASSWORD = 'together'

function lit(v: unknown): unknown {
  if (Array.isArray(v)) return `{${v.map(x => `"${String(x).replace(/"/g, '\\"')}"`).join(',')}}`
  if (v !== null && typeof v === 'object') return JSON.stringify(v)
  return v
}

async function boot(): Promise<PGlite> {
  let db: PGlite
  let ready
  try {
    db = await PGlite.create(STORE, { relaxedDurability: true })
    ready = await db.query(`select to_regclass('public.demo_meta') is not null as ok`)
  } catch {
    // The saved preview couldn't be reopened (often after the browser was closed mid-write).
    // Start a fresh one in memory, and say so instead of failing silently.
    db = await PGlite.create()
    ready = await db.query(`select to_regclass('public.demo_meta') is not null as ok`)
    setTimeout(() => toast('Your saved preview couldn’t be reopened, so this is a fresh preview. Nothing live was affected.'), 1200)
  }
  if (!(ready.rows[0] as any).ok) {
    await db.exec(shim); await db.exec(m1); await db.exec(m2); await db.exec(m3); await db.exec(m4); await db.exec(m5); await db.exec(m6); await db.exec(m7)
    await db.exec(`create table public.demo_meta (k text primary key, v text); insert into demo_meta values ('version','${VERSION}');`)
    await seed(db)
  }
  return db
}

async function asUser<T>(db: PGlite, uid: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async tx => {
    await tx.exec(`set local role authenticated; select set_config('request.jwt.claim.sub', '${uid ?? ''}', true);`)
    const r = await tx.query<T>(sql, params.map(lit))
    return r.rows
  })
}

async function call(db: PGlite, uid: string | null, fn: string, args: Record<string, unknown> = {}) {
  const keys = Object.keys(args).filter(k => args[k] !== undefined)
  if (!/^[a-z_]+$/.test(fn)) throw new Error('Unknown action')
  const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`
  const rows = await asUser<{ r: any }>(db, uid, sql, keys.map(k => args[k]))
  return rows[0]?.r ?? null
}

export async function createDemo(): Promise<Backend> {
  let db = await boot()
  const listeners = new Set<() => void>()
  const fire = () => setTimeout(() => listeners.forEach(l => l()), 0)
  const uid = () => localStorage.getItem(KEY_USER)

  const findUser = async (email: string) =>
    (await db.query<{ id: string; email: string; raw_user_meta_data: any }>('select * from auth.users where lower(email) = lower($1)', [email])).rows[0]

  const backend: Backend = {
    mode: 'demo',
    async rpc(fn, args = {}) {
      await new Promise(r => setTimeout(r, 120)) // feel like a network
      const r = await call(db, uid(), fn, args)
      if (!/^(get_|game_state|game_list|peek_|export_)/.test(fn)) {
        // relaxedDurability writes to IndexedDB later; flush now so a reload straight after can't lose the change.
        // PGlite's own syncToFs() returns early when relaxedDurability is on, so call the file system's flush directly.
        try { await (db as any).fs?.syncToFs?.(false) } catch { /* in-memory fallback: nothing to flush */ }
        if (fn !== 'create_invite') fire()   // create_invite is read on screen; firing would refetch it in a loop
      }
      return r
    },
    async table(name: string, o: TableOpts = {}) {
      if (!/^[a-z_]+$/.test(name)) throw new Error('Unknown table')
      const eq = Object.entries(o.eq ?? {})
      const where = eq.length ? ' where ' + eq.map(([k], i) => `${k} = $${i + 1}`).join(' and ') : ''
      const order = o.order ? ` order by ${o.order.replace(/[^a-z_]/g, '')} ${o.desc ? 'desc' : 'asc'}` : ''
      const limit = o.limit ? ` limit ${Number(o.limit)}` : ''
      return asUser(db, uid(), `select * from public.${name}${where}${order}${limit}`, eq.map(([, v]) => v))
    },
    auth: {
      async user(): Promise<User | null> {
        const id = uid(); if (!id) return null
        const u = (await db.query<{ id: string; email: string }>('select id, email from auth.users where id = $1', [id])).rows[0]
        return u ?? null
      },
      async signUp(email, password) {
        if (await findUser(email)) throw new Error('There’s already an account with that email. Log in instead.')
        if (password.length < 8) throw new Error('Use at least 8 characters for your password.')
        const r = await db.query<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
          [email.trim(), JSON.stringify({ demo_password: password })])
        localStorage.setItem(KEY_USER, r.rows[0].id); fire()
      },
      async signIn(email, password) {
        const u = await findUser(email)
        if (!u || u.raw_user_meta_data?.demo_password !== password) throw new Error('That email and password don’t match.')
        localStorage.setItem(KEY_USER, u.id); fire()
      },
      async signOut() { localStorage.removeItem(KEY_USER); fire() },
      async resetPassword() { /* demo: nothing to send */ },
      // Preview: no text is sent. The code is always 123456.
      async sendCode(phone) { if (!/^\+\d{8,15}$/.test(phone)) throw new Error('That doesn’t look like a mobile number. Check it and try again.') },
      async verifyCode(phone, code) {
        if (code !== '123456') throw new Error('That code didn’t match, or it expired. In the preview, the code is 123456.')
        const key = `${phone}@phone.preview`
        const u = await findUser(key)
        const id = u ? u.id : (await db.query<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values ($1, '{}') returning id`, [key])).rows[0].id
        localStorage.setItem(KEY_USER, id); fire()
      },
    },
    subscribe(cb) { listeners.add(cb); return () => { listeners.delete(cb) } },
    demo: {
      people: PEOPLE,
      async simulateJoin(code: string) {
        const email = `partner-${Date.now()}@demo.luvbank.io`
        const r = await db.query<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [email, JSON.stringify({ demo_password: PASSWORD })])
        const pid = r.rows[0].id
        await call(db, pid, 'ensure_profile', { p_name: '' })
        await call(db, pid, 'join_with_code', { p_code: code })
        await call(db, pid, 'save_onboarding', { p: { receive_order: ['time','words','touch','acts','gifts'], give_order: ['words','time','touch','acts','gifts'], onboarded: true } })
        fire()
      },
      async switchTo(email) { const u = await findUser(email); if (u) { localStorage.setItem(KEY_USER, u.id); fire() } },
      async reset() {
        localStorage.removeItem(KEY_USER)
        await db.close()
        indexedDB.deleteDatabase(`/pglite/luvbank-demo-${VERSION}`)
        db = await boot(); fire()
      },
    },
  }
  return backend
}

/* ───────── sample history for Alex and Sam ───────── */
async function seed(db: PGlite) {
  const mk = async (email: string) => (await db.query<{ id: string }>(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [email, JSON.stringify({ demo_password: PASSWORD })])).rows[0].id
  const alex = await mk(PEOPLE[0].email)
  const sam = await mk(PEOPLE[1].email)
  const A = (fn: string, a?: Record<string, unknown>) => call(db, alex, fn, a)
  const S = (fn: string, a?: Record<string, unknown>) => call(db, sam, fn, a)

  await A('save_onboarding', { p: { name: 'Alex', start_path: 'together', partner_name: 'Sam', receive_order: ['words','time','acts','touch','gifts'],
    give_order: ['acts','time','words','touch','gifts'], hopes: ['Noticing the small things more'], accountant: 'owl', onboarded: true } })
  await S('save_onboarding', { p: { name: 'Sam', start_path: 'together', receive_order: ['time','words','touch','acts','gifts'],
    give_order: ['words','touch','time','acts','gifts'], hopes: ['Feeling appreciated'], accountant: 'fox', onboarded: true } })
  await A('update_profile', { p: { working_on: 'Saying the specific thing out loud, not just thinking it.' } })
  await S('update_profile', { p: { working_on: 'Asking for time instead of going quiet.' } })
  const inv = await A('create_invite')
  await S('join_with_code', { p_code: inv.code })
  await A('accept_join')

  // six weeks of noticing each other
  const ideas: [string, 'alex' | 'sam', string, string, string][] = [
    ['40', 'sam', 'words', 'small', 'Told you how proud I was of the presentation.'],
    ['38', 'alex', 'time', 'planned', 'Saturday hike, phones in the car.'],
    ['36', 'sam', 'acts', 'small', 'Did the dishes so you could rest.'],
    ['34', 'alex', 'acts', 'small', 'Filled your tank before your early start.'],
    ['31', 'sam', 'words', 'small', 'A note in your bag on a hard week.'],
    ['29', 'alex', 'time', 'big', 'Cooked your favorite and we ate on the floor like our first apartment.'],
    ['27', 'sam', 'touch', 'small', 'Long hug at the door when you got home.'],
    ['24', 'alex', 'words', 'small', 'Said thank you for handling the landlord.'],
    ['22', 'sam', 'words', 'planned', 'Wrote down three things I love about how you parent.'],
    ['20', 'alex', 'time', 'small', 'Walk after dinner, just us.'],
    ['17', 'sam', 'acts', 'planned', 'Sorted the car service so you didn’t have to think about it.'],
    ['15', 'alex', 'time', 'planned', 'Sunday walk, even though it rained.'],
    ['13', 'sam', 'words', 'small', 'Told you that you were right about the move.'],
    ['11', 'alex', 'gifts', 'small', 'Your favorite pastry from the place by the station.'],
    ['9', 'sam', 'time', 'small', 'Sat with you while you finished the report.'],
    ['8', 'alex', 'time', 'planned', 'Sunday walk, the long loop.'],
    ['6', 'sam', 'words', 'small', 'Said I noticed how patient you were with Mum.'],
    ['4', 'alex', 'acts', 'small', 'Picked up the dry cleaning on my way.'],
    ['3', 'sam', 'touch', 'small', 'Held your hand through the whole film.'],
    ['2', 'alex', 'time', 'small', 'Breakfast together before work.'],
  ]
  for (const [ago, who, act, effort, words] of ideas) {
    const d = await (who === 'alex' ? A : S)('log_deposit', { p_act: act, p_effort: effort, p_words: words })
    await (who === 'alex' ? S : A)('confirm_deposit', { p_id: d.id })
    await backdate(db, 'deposits', d.id, +ago, +ago - 0.2)
  }
  // one that didn't land, talked through and closed
  const dl = await A('log_deposit', { p_act: 'gifts', p_effort: 'small', p_words: 'Picked up flowers on the way home.' })
  await S('didnt_land', { p_id: dl.id, p_reason: 'something_else', p_words: 'It was the day of the argument. Flowers felt like skipping the talk.' })
  await A('close_deposit', { p_id: dl.id })
  await backdate(db, 'deposits', dl.id, 26, 25.8)

  // something named, replied to, repaired, thanked
  const w1 = await S('log_withdrawal', { p_kind: 'left_out', p_words: 'You booked the trip with your brother before we talked about it.' })
  await A('reply_withdrawal', { p_id: w1.id, p_kind: 'more', p_words: 'He needed an answer that night. I should have called you first anyway.' })
  const r1 = await A('log_repair', { p_withdrawal: w1.id, p_own: 'I decided for both of us. That wasn’t fair to you.', p_differently: 'Check with you before I say yes to plans' })
  await S('respond_repair', { p_id: r1.id, p_response: 'thanks' })
  await backdateNamed(db, w1.id, r1.id, 19)

  // today: what's waiting
  const w2 = await S('log_withdrawal', { p_kind: 'missed_promise', p_words: 'You said you’d call at lunch and I waited.' })
  await backdateNamed(db, w2.id, null, 0.4)
  const pend = await S('log_deposit', { p_act: 'acts', p_effort: 'small', p_words: 'Picked up your prescription on the way home so you didn’t have to.' })
  await backdate(db, 'deposits', pend.id, 0.2, null)
  const mine = await A('log_deposit', { p_act: 'time', p_effort: 'planned', p_words: 'Coffee on the porch, phone away. I wanted the morning to be ours.' })
  await backdate(db, 'deposits', mine.id, 0.1, null)

  // goals, buddy, games, vault
  const g = await A('propose_goal', { p_title: 'Sunday walks, every week', p_why: 'It’s where we actually talk.' })
  await S('agree_goal', { p_id: g.id })
  await A('update_goal', { p_id: g.id, p_progress: 60 })
  await S('propose_goal', { p_title: 'A weekend away before spring', p_why: 'Just us, somewhere new.' })
  await A('ask_buddy', { p_name: 'Jamie' })
  const st = await S('game_open', { p_game: 'state_of_us', p_period: new Date().toISOString().slice(0, 7) })
  await S('game_save', { p_session: st.session.id, p_answers: { well: 'Sunday walks. We kept them even when it rained.', hard: '', more: 'Long dinners, no phones.' }, p_finished: true })
  const v = await A('vault_open', { p_addon: 'verse', p_scope: 'personal' })
  await A('vault_add', { p_account: v.id, p_kind: 'saved', p_body: { ref: 'Colossians 3:14', text: 'Above all these things, walk in love, which is the bond of perfection.' } })
  const pr = await A('vault_open', { p_addon: 'pray', p_scope: 'joint' })
  await S('vault_open', { p_addon: 'pray', p_scope: 'joint' })
  await S('vault_add', { p_account: pr.id, p_kind: 'request', p_body: { text: 'For Mum’s appointment on Thursday.' } })
  await db.query(`insert into buddy_notes (couple_id, body, created_at) select id, 'Proud of you two. Sunday walks are the best idea.', now() - interval '3 days' from couples limit 1`)
  await A('add_accountant_note', { p_topic: 'pattern', p_body: 'You two confirmed six things this week. Sam lights up at quality time.' })
  await S('add_accountant_note', { p_topic: 'pattern', p_body: 'You named something today. That took courage. Give Alex a little room to answer.' })
  await db.query(`update notifications set created_at = created_at - interval '1 hour', read_at = now() where created_at < now() - interval '1 minute'`)
  await db.exec(`delete from stage_changes;
    insert into stage_changes (couple_id, from_stage, to_stage, behaviour, created_at)
      select id, null, 'Growing', 'You’re building the habit of noticing each other.', now() - interval '41 days' from couples;
    select refresh_stage(id) from couples;`)

  // Maya: dating, with her own private space
  const maya = await mk(PEOPLE[2].email)
  const M = (fn: string, a?: Record<string, unknown>) => call(db, maya, fn, a)
  await M('save_onboarding', { p: { name: 'Maya', start_path: 'dating', receive_order: ['words','time','acts','touch','gifts'], accountant: 'owl', onboarded: true } })
  await M('set_style', { p_style: 'reflective' })
  await M('save_looking_for', { p: { my_values: 'Kind, curious, ready for something real', non_negotiables: ['Wants a family someday', 'Doesn’t make me guess where I stand', 'Treats my friends well'], pace: 'steady', not_repeating: 'Staying because the beginning felt good.' } })
  const ds: [string, number, string, string, string[], string, string][] = [
    ['R.', 30, 'Unsettled', 'Not really', ['Rushed things', 'Talked over me'], 'No', 'Said yes the same day he asked. Felt rushed.'],
    ['D.', 22, 'Unsure', 'Mostly', ['Curious'], 'Maybe', ''],
    ['J.', 12, 'Calm', 'Yes', ['Kind', 'Curious', 'Asked about me'], 'Yes', 'Easy to talk to.'],
    ['J.', 5, 'Calm', 'Yes', ['Kind', 'Respected my pace', 'Made me laugh'], 'Yes', 'Walked me to my car without making it a thing.'],
  ]
  for (const [who, ago, feel, myself, fit, again, notes] of ds) {
    const d = await M('log_date', { p_who: who, p_when: 'tonight' })
    await M('debrief_date', { p_id: d.id, p: { feel, myself, fit, again, notes } })
    await db.query(`update dates set created_at = now() - make_interval(days => $2::int) where id = $1`, [d.id, ago])
  }
  await M('add_journal', { p_prompt: 'What did you like about who you were today?', p_body: 'I asked for what I wanted instead of going along with the plan.' })
}

async function backdate(db: PGlite, table: string, id: string, daysAgo: number, respondedDaysAgo: number | null) {
  await db.exec('set session_replication_role = replica')
  await db.query(`update ${table} set created_at = now() - make_interval(secs => $2::float8 * 86400),
    responded_at = case when $3::float8 is null then responded_at else now() - make_interval(secs => $3::float8 * 86400) end where id = $1`,
    [id, daysAgo, respondedDaysAgo])
  await db.query(`update notifications set created_at = now() - make_interval(secs => $2::float8 * 86400), read_at = now() where ref_id = $1`, [id, daysAgo])
  await db.exec('set session_replication_role = origin')
}

async function backdateNamed(db: PGlite, wid: string, rid: string | null, daysAgo: number) {
  await db.exec('set session_replication_role = replica')
  await db.query(`update withdrawals set created_at = now() - make_interval(secs => $2::float8 * 86400),
     replied_at = case when replied_at is null then null else now() - make_interval(secs => ($2::float8 - 0.1) * 86400) end,
     read_at = case when read_at is null then null else now() - make_interval(secs => ($2::float8 - 0.1) * 86400) end,
     closed_at = case when closed_at is null then null else now() - make_interval(secs => ($2::float8 - 0.3) * 86400) end where id = $1`, [wid, daysAgo])
  if (rid) await db.query(`update repairs set created_at = now() - make_interval(secs => ($2::float8 - 0.2) * 86400),
     responded_at = now() - make_interval(secs => ($2::float8 - 0.3) * 86400) where id = $1`, [rid, daysAgo])
  await db.exec('set session_replication_role = origin')
}
