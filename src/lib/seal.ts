/**
 * Sealing: encryption on this device (Layer 2, stage 1).
 *
 * A key is made on this phone and kept in IndexedDB as a non-extractable WebCrypto key, so page code
 * can use it but can't read it out, and it never leaves the device. Text sealed with it is stored
 * as "s1:<iv>.<ciphertext>" (AES-GCM 256). Nothing here is ever sent to LuvBank.
 *
 * Stage 1 seals unsent drafts kept on the phone. Later stages wrap a shared couple key with this
 * device's key for the shared record (see docs/encryption.md).
 */

const PREFIX = 's1:'
const DB = 'lb-keys', STORE = 'keys', DEVICE = 'device'

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export function isSealed(s: string | null | undefined): boolean { return !!s && s.startsWith(PREFIX) }

export async function newKey(extractable = false): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, extractable, ['encrypt', 'decrypt'])
}

export async function sealWith(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)))
  return PREFIX + b64(iv) + '.' + b64(ct)
}

/** Opens sealed text. Plain (older, unsealed) text is returned as it is. Throws if the key is wrong or the text was changed. */
export async function openWith(key: CryptoKey, sealed: string): Promise<string> {
  if (!isSealed(sealed)) return sealed
  const [iv, ct] = sealed.slice(PREFIX.length).split('.')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct))
  return new TextDecoder().decode(pt)
}

/* ───────── this device's key ───────── */

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return idb().then(db => new Promise<T>((res, rej) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => { res(r.result); db.close() }; r.onerror = () => { rej(r.error); db.close() }
  }))
}

/** Read, keep or remove a key on this phone by name. Keys are kept as non-extractable WebCrypto keys. */
export async function getKey(name: string): Promise<CryptoKey | null> {
  if (typeof indexedDB === 'undefined') return null
  try { return (await tx<CryptoKey | undefined>('readonly', s => s.get(name))) ?? null } catch { return null }
}
export async function putKey(name: string, k: CryptoKey): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false
  try { await tx('readwrite', s => s.put(k, name)); return true } catch { return false }
}
export async function dropKey(name: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try { await tx('readwrite', s => s.delete(name)) } catch { /* nothing kept */ }
}

let memo: Promise<CryptoKey | null> | null = null
/** This phone's key, made the first time. Null when the browser can't keep one (private mode, blocked storage). */
export function deviceKey(): Promise<CryptoKey | null> {
  if (memo) return memo
  memo = (async () => {
    if (typeof indexedDB === 'undefined' || !globalThis.crypto?.subtle) return null
    const have = await tx<CryptoKey | undefined>('readonly', s => s.get(DEVICE))
    if (have) return have
    const k = await newKey(false)
    await tx('readwrite', s => s.put(k, DEVICE))
    return k
  })().catch(() => null)
  return memo
}

/** Forget this phone's key. Anything sealed with it can no longer be opened. Used on log out. */
export async function forgetDeviceKey(): Promise<void> {
  memo = null
  try { await tx('readwrite', s => s.delete(DEVICE)) } catch { /* nothing kept */ }
}

/* ───────── drafts kept on this phone ───────── */

const mem = new Map<string, string>()
const slot = (k: string) => `lb-draft:${k}`

/** Save a draft, sealed. If the phone can't keep a key, the draft lives only until the page closes. */
export async function saveDraft(k: string, text: string): Promise<void> {
  if (!text) { clearDraft(k); return }
  const key = await deviceKey()
  if (!key) { mem.set(k, text); return }
  try { localStorage.setItem(slot(k), await sealWith(key, text)) } catch { mem.set(k, text) }
}

export async function loadDraft(k: string): Promise<string> {
  if (mem.has(k)) return mem.get(k)!
  let raw: string | null = null
  try { raw = localStorage.getItem(slot(k)) } catch { return '' }
  if (!raw) return ''
  const key = await deviceKey()
  if (!isSealed(raw)) { if (key) void saveDraft(k, raw); return raw }  // older plain draft: seal it now
  if (!key) return ''
  try { return await openWith(key, raw) } catch { return '' }        // key was forgotten: the draft can't be read by anyone
}

export function clearDraft(k: string): void {
  mem.delete(k)
  try { localStorage.removeItem(slot(k)) } catch { /* fine */ }
}
