export type User = { id: string; email: string }
/** A real place from Google, for Ask Wren. Shown, never stored. */
export type Place = { id: string; name: string; address: string; kind: string; price: number | null; rating: number | null; ratings: number | null; open: boolean | null; maps: string; web: string; sample?: boolean; photo?: { name: string; by: string } | null }
export type PlacesQuery = { query: string; area: string; maxPrice?: number; openNow?: boolean }
export type TableOpts = { eq?: Record<string, unknown>; order?: string; desc?: boolean; limit?: number }

export interface Backend {
  mode: 'demo' | 'live'
  rpc<T = any>(fn: string, args?: Record<string, unknown>): Promise<T>
  table<T = any>(name: string, opts?: TableOpts): Promise<T[]>
  auth: {
    user(): Promise<User | null>
    signUp(email: string, password: string): Promise<void>
    signIn(email: string, password: string): Promise<void>
    signOut(): Promise<void>
    resetPassword(email: string): Promise<void>
    /** Text a one-time code to a number in E.164 form (+15551234567). */
    sendCode(phone: string): Promise<void>
    /** Check the code; signs in, or creates the account on first use. */
    verifyCode(phone: string, code: string): Promise<void>
  }
  /** Real places near an area, through the wren-places server function. */
  places(q: PlacesQuery): Promise<Place[]>
  /** A short-lived image address for one Google photo of a place, or null. Each call is billed, so ask once per place. */
  placePhoto(name: string): Promise<string | null>
  /** Fires when shared data may have changed (the partner acted, or this device did). */
  subscribe(cb: () => void): () => void
  /** Demo only: act as one of the two sample people. */
  demo?: { switchTo(email: string): Promise<void>; reset(): Promise<void>; simulateJoin(code: string): Promise<void>; approveShops(): Promise<void>; people: { email: string; name: string }[] }
}

// One backend per page. Kept as a promise so two callers at start-up share it instead of opening two.
let current: Promise<Backend> | null = null
export function backend(): Promise<Backend> {
  if (current) return current
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
  const forceDemo = new URLSearchParams(location.search).has('demo') || localStorage.getItem('lb-mode') === 'demo'
  current = (url && key && !forceDemo) ? import('./supa').then(m => m.createLive(url, key)) : import('./demo').then(m => m.createDemo())
  current.catch(() => { current = null })
  return current
}

/** Normalise what someone typed into E.164. US numbers can be typed without +1. Returns null if it can't be a phone number. */
export function toE164(raw: string): string | null {
  const t = raw.trim(); const d = t.replace(/\D/g, '')
  if (t.startsWith('+')) return d.length >= 8 && d.length <= 15 ? '+' + d : null
  if (d.length === 10) return '+1' + d
  if (d.length === 11 && d.startsWith('1')) return '+' + d
  return null
}
export function prettyPhone(e: string): string {
  const m = e.match(/^\+1(\d{3})(\d{3})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e
}

/** Turn database errors into one plain sentence. */
export function plain(e: unknown): string {
  const m = (e as any)?.message ?? String(e)
  if (/fetch|network|Failed to fetch/i.test(m)) return 'You’re offline or the connection dropped.'
  return m.replace(/^error:\s*/i, '').split('\n')[0]
}

/** Log out and wipe anything personal left on this device: unsent drafts, pending phone, join code. */
export async function signOutClean(be: Backend) {
  await be.auth.signOut()
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('lb-draft:') || k === 'lb-join-code' || k === 'lb-q36') localStorage.removeItem(k)
    sessionStorage.removeItem('lb-phone'); sessionStorage.removeItem('lb-where'); sessionStorage.removeItem('lb-exited'); sessionStorage.removeItem('lb-exit-from'); sessionStorage.removeItem('lb-code-sent')
  } catch { /* storage blocked: nothing to clear */ }
  // Forget this phone's sealing key too, so nothing sealed on it can be opened again.
  try { await (await import('./seal')).forgetDeviceKey() } catch { /* nothing kept */ }
}
