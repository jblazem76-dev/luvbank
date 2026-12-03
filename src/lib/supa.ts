import { createClient } from '@supabase/supabase-js'
import type { Backend } from './backend'

const SHARED = ['deposits','withdrawals','repairs','notifications','couples','game_answers','pauses','nudges','vault_accounts','vault_entries','buddies','goals']

export function createLive(url: string, key: string): Backend {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  const listeners = new Set<() => void>()
  let timer: any
  const fire = () => { clearTimeout(timer); timer = setTimeout(() => listeners.forEach(l => l()), 150) }
  const ch = sb.channel('luvbank-shared')
  for (const t of SHARED) ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, fire)
  ch.subscribe()
  sb.auth.onAuthStateChange(() => fire())

  return {
    mode: 'live',
    async rpc(fn, args = {}) {
      const { data, error } = await sb.rpc(fn, args)
      if (error) throw new Error(error.message)
      if (!/^(get_|game_state|game_list|peek_|create_invite)/.test(fn)) fire()
      return data as any
    },
    async table(name, o = {}) {
      let q: any = sb.from(name).select('*')
      for (const [k, v] of Object.entries(o.eq ?? {})) q = q.eq(k, v)
      if (o.order) q = q.order(o.order, { ascending: !o.desc })
      if (o.limit) q = q.limit(o.limit)
      const { data, error } = await q
      if (error) throw new Error(error.message)
      return data
    },
    auth: {
      async user() { const { data } = await sb.auth.getUser(); return data.user ? { id: data.user.id, email: data.user.email ?? '' } : null },
      async signUp(email, password) { const { error } = await sb.auth.signUp({ email, password }); if (error) throw new Error(error.message) },
      async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(error.message) },
      async signOut() { await sb.auth.signOut() },
      async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/login' }); if (error) throw new Error(error.message) },
    },
    subscribe(cb) { listeners.add(cb); return () => { listeners.delete(cb) } },
  }
}
