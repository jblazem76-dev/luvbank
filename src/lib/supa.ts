import { createClient } from '@supabase/supabase-js'
import type { Backend } from './backend'

const SHARED = ['deposits','withdrawals','repairs','notifications','couples','game_answers','pauses','nudges','vault_accounts','vault_entries','buddies','goals']

function friendly(m: string) {
  if (/expired|invalid/i.test(m) && /token|otp|code/i.test(m)) return 'That code didn’t match, or it expired. Try again, or send a new one.'
  if (/rate|too many|security purposes/i.test(m)) return 'Too many codes in a short time. Wait a minute, then try again.'
  if (/phone/i.test(m) && /invalid/i.test(m)) return 'That doesn’t look like a mobile number. Check it and try again.'
  return m
}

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
      async user() { const { data } = await sb.auth.getUser(); return data.user ? { id: data.user.id, email: data.user.email || data.user.phone || '' } : null },
      async signUp(email, password) { const { error } = await sb.auth.signUp({ email, password }); if (error) throw new Error(error.message) },
      async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(error.message) },
      async signOut() { await sb.auth.signOut() },
      async sendCode(phone) { const { error } = await sb.auth.signInWithOtp({ phone }); if (error) throw new Error(friendly(error.message)) },
      async verifyCode(phone, token) { const { error } = await sb.auth.verifyOtp({ phone, token, type: 'sms' }); if (error) throw new Error(friendly(error.message)) },
      async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/login/email' }); if (error) throw new Error(error.message) },
    },
    async places(q) {
      const { data, error } = await sb.functions.invoke('wren-places', { body: q })
      if (error) {
        let msg = 'Places didn’t load. Nothing was saved.'
        try { const b = await (error as any).context?.json?.(); if (b?.error) msg = b.error } catch { /* keep the plain message */ }
        if (/not found|404/i.test(String((error as any).message)) && msg.startsWith('Places didn’t')) msg = 'Places aren’t switched on yet.'
        throw new Error(msg)
      }
      return (data?.places ?? []) as any
    },
    async placePhoto(name) {
      const { data, error } = await sb.functions.invoke('wren-places', { body: { photo: name } })
      return error ? null : (data?.uri ?? null)
    },
    subscribe(cb) { listeners.add(cb); return () => { listeners.delete(cb) } },
  }
}
