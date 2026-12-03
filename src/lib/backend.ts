export type User = { id: string; email: string }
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
  }
  /** Fires when shared data may have changed (the partner acted, or this device did). */
  subscribe(cb: () => void): () => void
  /** Demo only: act as one of the two sample people. */
  demo?: { switchTo(email: string): Promise<void>; reset(): Promise<void>; simulateJoin(code: string): Promise<void>; people: { email: string; name: string }[] }
}

let current: Backend | null = null
export async function backend(): Promise<Backend> {
  if (current) return current
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
  const forceDemo = new URLSearchParams(location.search).has('demo') || localStorage.getItem('lb-mode') === 'demo'
  if (url && key && !forceDemo) current = (await import('./supa')).createLive(url, key)
  else current = await (await import('./demo')).createDemo()
  return current
}

/** Turn database errors into one plain sentence. */
export function plain(e: unknown): string {
  const m = (e as any)?.message ?? String(e)
  if (/fetch|network|Failed to fetch/i.test(m)) return 'You’re offline or the connection dropped.'
  return m.replace(/^error:\s*/i, '').split('\n')[0]
}
