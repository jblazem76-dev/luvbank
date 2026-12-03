import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(__dirname, '..', 'db')
export const MIGRATIONS = readdirSync(join(root, 'migrations')).sort().map(f => readFileSync(join(root, 'migrations', f), 'utf8'))
export const SHIM = readFileSync(join(root, 'local', 'shim.sql'), 'utf8')

export async function freshDb() {
  const db = new PGlite()
  await db.exec(SHIM)
  for (const m of MIGRATIONS) await db.exec(m)
  return db
}

export async function newUser(db: PGlite, email: string) {
  const r = await db.query<{ id: string }>('insert into auth.users (email) values ($1) returning id', [email])
  return r.rows[0].id
}

/** Run SQL as a signed-in user: role `authenticated`, RLS on. */
export async function as<T = any>(db: PGlite, uid: string, sql: string, params: unknown[] = []) {
  return db.transaction(async tx => {
    await tx.exec(`set local role authenticated; select set_config('request.jwt.claim.sub', '${uid}', true);`)
    const r = await tx.query<T>(sql, params)
    return r.rows
  })
}

export async function rpc<T = any>(db: PGlite, uid: string, fn: string, args: Record<string, unknown> = {}) {
  const keys = Object.keys(args)
  const call = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`
  const rows = await as<{ r: T }>(db, uid, call, keys.map(k => (args[k] !== null && typeof args[k] === 'object' && !Array.isArray(args[k])) ? JSON.stringify(args[k]) : args[k]))
  return rows[0]?.r
}

/** Two people, paired, onboarded. Alex values words most; Sam values quality time most. */
export async function pairedCouple(db: PGlite) {
  const alex = await newUser(db, 'alex@test.dev')
  const sam = await newUser(db, 'sam@test.dev')
  await rpc(db, alex, 'save_onboarding', { p: { name: 'Alex', receive_order: ['words','time','acts','touch','gifts'], onboarded: true } })
  await rpc(db, sam, 'save_onboarding', { p: { name: 'Sam', receive_order: ['time','words','acts','touch','gifts'], onboarded: true } })
  const inv = await rpc(db, alex, 'create_invite')
  await rpc(db, sam, 'join_with_code', { p_code: inv.code })
  await rpc(db, alex, 'accept_join')
  return { alex, sam }
}
