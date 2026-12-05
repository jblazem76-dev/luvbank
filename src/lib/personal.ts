/**
 * A personal key for the things only you read: the journal and the notebook (Layer 2, stage 2).
 *
 * Made on the phone. This phone keeps it as a non-extractable key. LuvBank keeps one copy, locked
 * with your 12-word recovery code (PBKDF2-SHA256 → AES-GCM), so a new phone can unlock it and
 * nobody at LuvBank can. Lose every phone and the code, and the private pages stay locked for good.
 */
import { generateMnemonic, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english'
import type { Backend } from './backend'
import { getKey, putKey, dropKey, sealWith, openWith, isSealed } from './seal'

export const ITERS = 600_000
export type KeyState = 'ready' | 'setup' | 'restore' | 'unavailable' | 'error'

const slot = (uid: string) => `personal:${uid}`
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export function newRecoveryCode(): string { return generateMnemonic(wordlist, 128) }
export function tidyCode(raw: string): string { return raw.toLowerCase().replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).join(' ') }
export function isRecoveryCode(raw: string): boolean { return validateMnemonic(tidyCode(raw), wordlist) }

async function codeKey(code: string, salt: Uint8Array<ArrayBuffer>, iters: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(tidyCode(code)), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iters }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
const asKey = (raw: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])

/** Make a new personal key and lock a copy with the code. Returns what LuvBank stores, and the key for this phone. */
export async function lockNew(code: string, iters = ITERS) {
  const raw = crypto.getRandomValues(new Uint8Array(32))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const wrapped = await sealWith(await codeKey(code, salt, iters), b64(raw))
  return { stored: { wrapped, salt: b64(salt), iters }, key: await asKey(raw) }
}

/** Unlock the stored copy with the code. Throws if the code is wrong. */
export async function unlock(code: string, stored: { wrapped: string; salt: string; iters: number }): Promise<CryptoKey> {
  const raw = await openWith(await codeKey(code, unb64(stored.salt), stored.iters), stored.wrapped)
  return asKey(unb64(raw))
}

let cache: { uid: string; key: CryptoKey } | null = null
const listeners = new Set<() => void>()
/** Tell every screen when this phone gains or loses the key, so they all update together. */
export function onKeyChange(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } }
const changed = () => listeners.forEach(f => f())
export async function personalKey(uid: string): Promise<CryptoKey | null> {
  if (cache?.uid === uid) return cache.key
  const k = await getKey(slot(uid)); if (k) cache = { uid, key: k }
  return k
}

export async function keyState(be: Backend, uid: string): Promise<KeyState> {
  if (typeof indexedDB === 'undefined' || !globalThis.crypto?.subtle) return 'unavailable'
  if (await personalKey(uid)) return 'ready'
  return (await be.rpc('my_key')) ? 'restore' : 'setup'
}

/** First time: make the key, store the locked copy, keep the key on this phone. */
export async function setUp(be: Backend, uid: string, code: string, fresh = false) {
  const { stored, key } = await lockNew(code)
  await be.rpc('set_my_key', { p_wrapped: stored.wrapped, p_salt: stored.salt, p_iters: stored.iters, p_fresh: fresh })
  await putKey(slot(uid), key); cache = { uid, key }; changed()
}

/** New phone: unlock with the recovery code. */
export async function restore(be: Backend, uid: string, code: string) {
  const stored = await be.rpc('my_key'); if (!stored) throw new Error('There’s no private key to unlock yet.')
  let key: CryptoKey
  try { key = await unlock(code, stored) } catch { throw new Error('That code doesn’t match. Check each word and try again.') }
  await putKey(slot(uid), key); cache = { uid, key }; changed()
}

export async function forgetPersonal(uid: string) { cache = null; await dropKey(slot(uid)); changed() }

export async function sealMine(uid: string, text: string): Promise<string> {
  const k = await personalKey(uid); if (!k) throw new Error('Your private pages are locked on this phone. Unlock them first.')
  return sealWith(k, text)
}

/** Open your own text. Plain (older) text comes back as it is. Text this phone can't open comes back as null. */
export async function openMine(uid: string, text: string): Promise<string | null> {
  if (!isSealed(text)) return text
  const k = await personalKey(uid); if (!k) return null
  try { return await openWith(k, text) } catch { return null }
}
