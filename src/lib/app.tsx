import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { backend, plain, type Backend, type User } from './backend'

export type Profile = { id: string; name: string; start_path: string | null; receive_order: string[]; give_order: string[]; accountant: string;
  working_on: string; read_status: boolean; score_display: 'tap' | 'always' | 'stage'; notif_preview: string; theme: 'system' | 'light' | 'dark'; onboarded: boolean; created_at: string; talk_style?: 'practical' | 'reflective' | 'encouraging' }
export type Me = { profile: Profile | null; private: any; couple: any; partner: { id: string; name: string; receive_order: string[]; give_order: string[]; working_on: string; read_status: boolean } | null; unread: number }

type Ctx = { be: Backend; user: User | null; me: Me | null; ready: boolean; tick: number; reload: () => Promise<void> }
const AppCtx = createContext<Ctx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [be, setBe] = useState<Backend | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [ready, setReady] = useState(false)
  const [tick, setTick] = useState(0)
  const [bootError, setBootError] = useState<string | null>(null)

  const reload = useCallback(async (b?: Backend) => {
    const x = b ?? be; if (!x) return
    const u = await x.auth.user(); setUser(u)
    if (u) { let m = await x.rpc<Me>('get_me'); if (!m?.profile) m = await x.rpc<Me>('ensure_profile', { p_name: '' }); setMe(m) } else setMe(null)
    setTick(t => t + 1)
  }, [be])

  useEffect(() => {
    let off = () => {}
    backend().then(async b => {
      setBe(b); await reload(b); setReady(true)
      off = b.subscribe(() => { reload(b) })
    }).catch(e => setBootError(plain(e)))
    return () => off()
  }, []) // eslint-disable-line

  // theme: the person's choice, else the phone's
  const pref = me?.profile?.theme ?? 'system'
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const apply = () => document.documentElement.dataset.theme = pref === 'system' ? (mq.matches ? 'light' : 'dark') : pref
    apply(); mq.addEventListener('change', apply); return () => mq.removeEventListener('change', apply)
  }, [pref])

  if (bootError) return <div className="app"><div className="screen" style={{ padding: 24, justifyContent: 'center' }}><div className="alert"><b>LuvBank couldn’t start</b><span>{bootError}</span></div></div></div>
  if (!be) return <div className="app"><div className="screen" /></div>
  return <AppCtx.Provider value={{ be, user, me, ready, tick, reload: () => reload() }}>{children}</AppCtx.Provider>
}

export function useApp() { const c = useContext(AppCtx); if (!c) throw new Error('no app'); return c }

/** Load a read. Each region retries on its own; a failure never renders as zero. */
export function useData<T = any>(fn: string, args: Record<string, unknown> = {}, opts: { skip?: boolean } = {}) {
  const { be, tick } = useApp()
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const key = fn + JSON.stringify(args)
  const live = useRef(true)
  const load = useCallback(async () => {
    if (opts.skip) return
    setError(null)
    try { const r = await be.rpc<T>(fn, args); if (live.current) { setData(r); setLoading(false) } }
    catch (e) { if (live.current) { setError(plain(e)); setLoading(false) } }
  }, [key, opts.skip]) // eslint-disable-line
  useEffect(() => { live.current = true; load(); return () => { live.current = false } }, [load, tick])
  return { data, error, loading: loading && !data, retry: () => { setLoading(true); load() } }
}

export function useTable<T = any>(name: string, o: Parameters<Backend['table']>[1] = {}) {
  const { be, tick } = useApp()
  const [rows, setRows] = useState<T[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const key = name + JSON.stringify(o)
  const load = useCallback(() => be.table<T>(name, o).then(r => { setRows(r); setError(null) }, e => setError(plain(e))), [key]) // eslint-disable-line
  useEffect(() => { load() }, [load, tick])
  return { rows, error, retry: load }
}

/** Run a write; keeps the person's words on failure (callers keep their own state). */
export function useAction() {
  const { be } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async <T = any,>(fn: string, args: Record<string, unknown> = {}): Promise<T | null> => {
    setBusy(true); setError(null)
    window.dispatchEvent(new Event('lb:mic-stop')) // a save always ends dictation
    try { return await be.rpc<T>(fn, args) } catch (e) { setError(plain(e)); return null } finally { setBusy(false) }
  }, [be])
  return { run, busy, error, setError }
}
