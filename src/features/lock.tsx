// App lock for shared phones: a 6-digit code kept only on this device.
// Stored as a salted SHA-256 hash in localStorage, one per account, never sent anywhere.
// Signing out does not remove it, and another account on the same phone can't replace it,
// so signing in again with a texted code (which arrives on this same phone) doesn't get anyone past it.
// A forgotten code takes 24 hours to reset, and the owner's next unlock cancels a reset they didn't ask for.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { signOutClean } from '../lib/backend'
import { Screen, Top, Body, Bar, Btn, Chip, ErrorBox, Icon, toast } from '../ui/kit'

const KEY = 'lb-lock'
const AWAY_MS = 60_000
const MAX_TRIES = 5
const RESET_MS = 24 * 3600e3
const IDLE_MS = 5 * 60_000

type Stored = { salt: string; hash: string; tries?: number; strikes?: number; waitUntil?: number; resetAt?: number; resetAskedAt?: number; missed?: number }
let current: string | undefined   // the signed-in account, set by LockGate
const all = (): Record<string, Stored> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && !v.hash ? v : {} } catch { return {} } }
const read = (uid = current): Stored | null => (uid ? all()[uid] : null) ?? null
const write = (s: Stored, uid = current) => { if (!uid) return; try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [uid]: s })) } catch { /* fine */ } }
const remove = (uid = current) => { if (!uid) return; const a = all(); delete a[uid]; try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* fine */ } }
/** Is a lock set on this phone for this account? */
export const lockOn = (uid = current) => !!read(uid)

async function digest(salt: string, pin: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}
async function save(pin: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('')
  write({ salt, hash: await digest(salt, pin), tries: 0 })
}
async function check(pin: string) { const s = read(); return !!s && (await digest(s.salt, pin)) === s.hash }
/** A wrong code anywhere (lock screen or settings) counts toward the same five. Returns true when it's time to sign out. */
function miss(): boolean {
  const s = read(); if (!s) return false
  const n = (s.tries ?? 0) + 1, missed = (s.missed ?? 0) + 1
  if (n >= MAX_TRIES) { const strikes = (s.strikes ?? 0) + 1; write({ ...s, missed, tries: 0, strikes, waitUntil: strikes > 1 ? Date.now() + Math.min(24 * 60, 15 * 2 ** (strikes - 2)) * 60e3 : undefined }); return true }
  write({ ...s, tries: n, missed }); return false
}
const RESET_NOTE = (uid?: string) => `lb-lock-reset:${uid}`
/** Codes a guesser tries first: one digit repeated, runs up or down, pairs repeated, and a few favourites. */
const steady = (p: string) => { const d = [...p].map(Number); const step = (d[1] - d[0] + 10) % 10; return d.every((x, i) => i === 0 || (x - d[i - 1] + 10) % 10 === step) }
export const weak = (p: string) => steady(p) || /^(\d)\1\1(\d)\2\2$/.test(p) || /^(\d)(\d)\1(\d)\1(\d)$/.test(p) || /^(\d\d)(\d\d)(\d\d)$/.test(p) && [p.slice(0, 2), p.slice(2, 4), p.slice(4)].map(Number).every((x, i, a) => i === 0 || x - a[i - 1] === a[1] - a[0]) || /^(\d)\1{5}$/.test(p) || '0123456789012'.includes(p) || '9876543210987'.includes(p) || /^(\d\d)\1\1$/.test(p) || /^(\d\d\d)\1$/.test(p) || ['123123', '112233', '121212', '696969', '520520', '147258', '258369', '369258', '159753', '357159', '951357', '753951', '147852', '258963', '369852', '246810', '135790', '102030', '010203', '147369', '963852', '741852', '852963', '112358', '090807'].includes(p)
/** A finished reset stays on show for a week, so the owner sees it, not just whoever finished it. */
export function resetNote(uid = current): number | null {
  try { const v = Number(localStorage.getItem(RESET_NOTE(uid))); if (!v) return null; if (Date.now() - v > 7 * 864e5 + RESET_MS) { localStorage.removeItem(RESET_NOTE(uid)); return null } return v } catch { return null }
}
/** Asks for the app lock code before something that can't be undone. Shows nothing when no lock is set. */
export function ConfirmCode({ onOk, children }: { onOk: () => void; children?: ReactNode }) {
  const { be, reload } = useApp(); const [pin, setPin] = useState(''); const [err, setErr] = useState('')
  useEffect(() => {
    if (pin.length < 6) return
    check(pin).then(async ok => {
      setPin(''); if (ok) { onOk(); return }
      if (miss()) { try { sessionStorage.setItem('lb-signout-reason', 'lock') } catch { /* fine */ } await signOutClean(be); await reload(); location.assign('/login'); return }
      const left = MAX_TRIES - (read()?.tries ?? 0); setErr(`That code didn’t match. ${left} ${left === 1 ? 'try' : 'tries'} left before you’re signed out.`)
    })
  }, [pin]) // eslint-disable-line
  return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>{children}<Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />{err && <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p>}</div>
}

// Unlocked only in memory: a reload, a new tab or Back after Quick exit all ask again.
let unlocked = false
export function relock() { unlocked = false; window.dispatchEvent(new Event('lb:lock')) }
/** Removes this account's lock (when it's turned off, reset, or the account is deleted). */
export function clearLock(uid = current) { unlocked = false; remove(uid) }
const markExited = () => { try { sessionStorage.setItem('lb-exited', '1'); if (location.pathname !== '/leave') sessionStorage.setItem('lb-exit-from', location.pathname + location.search) } catch { /* fine */ } }
function ExitLink({ lock }: { lock?: boolean }) {
  return <Link to="/leave" onClick={() => { markExited(); if (lock) relock() }} className="btn btn-secondary" style={{ width: 'auto', minHeight: 44, padding: '0 14px', fontSize: '0.875rem' }} replace><Icon name="exit" size={16} />Quick exit</Link>
}

function Pad({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']
  const v = useRef(value); v.current = value
  // A keyboard works too: digits and Backspace.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key) && v.current.length < 6) onChange(v.current + e.key)
      else if (e.key === 'Backspace') onChange(v.current.slice(0, -1))
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onChange])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <span className="sr-only" role="status" aria-live="polite">{label}</span>
      <div aria-hidden="true" style={{ display: 'flex', gap: 12 }}>
        {Array.from({ length: 6 }).map((_, i) => <span key={i} style={{ width: 14, height: 14, borderRadius: 7, border: '2px solid var(--accent)', background: i < value.length ? 'var(--accent)' : 'transparent' }} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(52px, 72px))', gap: 10, width: '100%', maxWidth: 236, justifyContent: 'center' }}>
        {keys.map((k, i) => k === '' ? <span key={i} /> :
          <button key={i} type="button" className="btn btn-secondary" style={{ width: '100%', height: 60, minHeight: 60, padding: 0, fontSize: k === 'del' ? '0.875rem' : '1.375rem', fontWeight: 650 }}
            aria-label={k === 'del' ? 'Erase last digit' : k}
            onClick={() => onChange(k === 'del' ? value.slice(0, -1) : value.length < 6 ? value + k : value)}>{k === 'del' ? 'Erase' : k}</button>)}
      </div>
    </div>
  )
}

const hours = (ms: number) => Math.max(1, Math.ceil(ms / 3600e3))

/** Wraps the signed-in app. Shows the lock screen when a code is set and the app is locked. */
export function LockGate({ children }: { children: ReactNode }) {
  const { user, be, reload } = useApp(); const loc = useLocation()
  const uid = (user as any)?.id as string | undefined
  current = uid
  const [locked, setLocked] = useState(() => lockOn(uid) && !unlocked)
  const [notice, setNotice] = useState<string | null>(null)
  const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [forgot, setForgot] = useState(false); const [, tick] = useState(0)
  const away = useRef(0)
  // A different account, or none (logged out), forgets the unlock: signing back in always asks for the code.
  const prev = useRef(uid)
  useEffect(() => { if (prev.current !== uid) { unlocked = false; prev.current = uid } if (uid && lockOn(uid) && !unlocked) setLocked(true) }, [uid])
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') away.current = Date.now()
      else if (lockOn() && away.current && Date.now() - away.current > AWAY_MS) { unlocked = false; setLocked(true) }
    }
    const lock = () => { if (lockOn()) setLocked(true) }
    // Hidden in the app switcher: nothing readable while the app is in the background.
    const hide = () => { if (document.visibilityState === 'hidden') document.documentElement.dataset.away = '1'; else delete document.documentElement.dataset.away }
    // Left open and untouched for five minutes: lock as if put away.
    let idle = window.setTimeout(() => {}, 0)
    const poke = () => { window.clearTimeout(idle); idle = window.setTimeout(() => { if (lockOn()) { unlocked = false; setLocked(true) } }, IDLE_MS) }
    poke()
    document.addEventListener('visibilitychange', vis); document.addEventListener('visibilitychange', hide); window.addEventListener('lb:lock', lock)
    for (const e of ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const) window.addEventListener(e, poke, { passive: true, capture: true })
    return () => {
      document.removeEventListener('visibilitychange', vis); document.removeEventListener('visibilitychange', hide); window.removeEventListener('lb:lock', lock); window.clearTimeout(idle)
      for (const e of ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const) window.removeEventListener(e, poke, { capture: true })
    }
  }, [])
  const showing = !!user && locked && lockOn(uid) && loc.pathname !== '/leave'
  useEffect(() => { if (showing) document.documentElement.dataset.locked = '1'; else delete document.documentElement.dataset.locked }, [showing])
  useEffect(() => {
    if (pin.length < 6) return
    (async () => {
      const s = read()
      if (s?.waitUntil && Date.now() < s.waitUntil) { setPin(''); return }
      if (await check(pin)) {
        unlocked = true
        // Someone else asked to reset the code? The owner's unlock cancels it, and they're told.
        const lines: string[] = []
        if (s?.missed) lines.push(`${s.missed} wrong ${s.missed === 1 ? 'code was' : 'codes were'} tried since you last opened LuvBank.`)
        if (s?.resetAt) lines.push(`Someone asked to reset your code on ${new Date(s.resetAskedAt ?? s.resetAt - RESET_MS).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. It’s canceled.`)
        if (lines.length) setNotice(`${lines.join(' ')} If that wasn’t you, keep your phone close.`)
        if (s) write({ salt: s.salt, hash: s.hash, tries: 0 })
        try { sessionStorage.removeItem('lb-exited') } catch { /* fine */ }
        setLocked(false); setErr(''); setPin(''); return
      }
      // Wrong tries are counted on the phone, so reloading doesn't reset them.
      // Every five wrong tries signs out, and each round after the first adds a longer wait.
      setPin('')
      if (miss()) { try { sessionStorage.setItem('lb-signout-reason', 'lock') } catch { /* fine */ } await signOutClean(be); await reload(); location.assign('/login'); return }
      const left = MAX_TRIES - (read()?.tries ?? 0)
      setErr(`That code didn’t match. ${left} ${left === 1 ? 'try' : 'tries'} left before you’re signed out.`)
    })()
  }, [pin]) // eslint-disable-line
  if (!showing) return <>{children}{notice && <div style={{ position: 'absolute', inset: 0, zIndex: 70, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
    <div className="card" role="alertdialog" aria-modal="true" aria-label="About your app lock" style={{ maxWidth: 340, gap: 12 }}><p className="t-body">{notice}</p><button className="btn btn-primary" autoFocus onClick={() => setNotice(null)}>OK</button></div></div>}</>
  const s = read(); const resetAt = s?.resetAt
  const wait = s?.waitUntil && Date.now() < s.waitUntil ? Math.ceil((s.waitUntil - Date.now()) / 60e3) : 0
  const left = MAX_TRIES - (s?.tries ?? 0)
  const ready = !!resetAt && Date.now() >= resetAt
  if (forgot) return (
    <div className="screen">
      <div className="top"><span style={{ flex: 1 }} /><ExitLink /></div>
      <Body style={{ paddingTop: 30, gap: 18 }}>
        <h1 className="t-h1">Forgot your code?</h1>
        <p className="t-body sec">To keep your space safe from someone else holding this phone, a forgotten code takes 24 hours to reset. Your notes stay locked until then. Nothing is deleted.</p>
        <p className="t-small">In danger? <a href="tel:911" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, minWidth: 44, padding: '0 6px', lineHeight: '44px' }}>Call 911</a> · <a href="tel:988" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, padding: '0 6px', lineHeight: '44px' }}>Call or text 988</a></p>
        <p className="t-small">Signing out won’t skip this. The code stays on this phone until it’s reset. If you unlock with your code before then, the reset is canceled, and you’re told it was asked for.</p>
      </Body>
      <Bar>
        <Btn onClick={() => { if (s) write({ ...s, resetAt: Date.now() + RESET_MS, resetAskedAt: Date.now() }); setForgot(false); tick(x => x + 1); /* the lock screen says it */ }}>Start the 24-hour reset</Btn>
        <Btn kind="link" onClick={() => setForgot(false)}>I remember it</Btn>
      </Bar>
    </div>)
  return (
    <div className="screen">
      <div className="top"><span style={{ flex: 1 }} /><ExitLink /></div>
      <Body style={{ alignItems: 'center', textAlign: 'center', paddingTop: 30, gap: 22 }}>
        <span className="well" style={{ width: 64, height: 64, borderRadius: 20 }}><Icon name="lock" size={30} /></span>
        <h1 className="t-h1">Enter your code</h1>
        {resetNote() && <p className="t-small" role="note">This code was set after a reset finished on {new Date(resetNote()!).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. If you didn’t do that, your old code won’t work. Use Forgot your code to start a new reset.</p>}
        {wait ? <p className="t-body" role="alert">Too many wrong codes. Try again in {wait} {wait === 1 ? 'minute' : 'minutes'}.</p> : <Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />}
        {err ? <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p> : !wait && left < MAX_TRIES && <p className="t-small">{left} {left === 1 ? 'try' : 'tries'} left before you’re signed out.</p>}
        {ready ? <button className="btn btn-link" style={{ width: 'auto' }} onClick={() => { const at = Date.now(); clearLock(); try { localStorage.setItem(RESET_NOTE(current), String(at)) } catch { /* fine */ } setLocked(false); location.assign('/settings/lock') }}>Your reset is ready. Set a new code</button>
          : resetAt ? <p className="t-small">Reset requested. You can set a new code in about {hours(resetAt - Date.now())} {hours(resetAt - Date.now()) === 1 ? 'hour' : 'hours'}.</p>
          : <button className="btn btn-link" style={{ width: 'auto' }} onClick={() => setForgot(true)}>Forgot your code?</button>}
        <p className="t-small">In danger? <a href="tel:911" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, minWidth: 44, padding: '0 6px', lineHeight: '44px' }}>Call 911</a> · <a href="tel:988" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, padding: '0 6px', lineHeight: '44px' }}>Call 988</a> · <a href="sms:988" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, padding: '0 6px', lineHeight: '44px' }}>Text 988</a></p>
      </Body>
    </div>
  )
}

/** Settings: turn the lock on, change it, or turn it off (which asks for the code). */
export function LockSettings() {
  const nav = useNavigate(); const { user } = useApp(); const uid = (user as any)?.id as string | undefined
  const [on, setOn] = useState(lockOn(uid))
  const [step, setStep] = useState<'idle' | 'old' | 'new' | 'confirm' | 'off'>('idle');
  const note = resetNote(uid); const { be, reload } = useApp()
  const wrong = async () => { if (miss()) { try { sessionStorage.setItem('lb-signout-reason', 'lock') } catch { /* fine */ } await signOutClean(be); await reload(); location.assign('/login'); return } const left = MAX_TRIES - (read()?.tries ?? 0); setErr(`That code didn’t match. ${left} ${left === 1 ? 'try' : 'tries'} left before you’re signed out.`) }
  const [first, setFirst] = useState(''); const [pin, setPin] = useState(''); const [err, setErr] = useState('')
  useEffect(() => {
    if (pin.length < 6) return
    if (step === 'old') { check(pin).then(ok => { setPin(''); if (ok) { setErr(''); setStep('new') } else wrong() }); return }
    if (step === 'off') { check(pin).then(ok => { setPin(''); if (ok) { clearLock(); setOn(false); setStep('idle'); setErr(''); toast('App lock is off.') } else wrong() }); return }
    if (step === 'new') { if (weak(pin)) { setErr('That one is easy to guess: a run, a repeat or a shape on the keypad. Try six digits with no pattern.'); setPin(''); return } setErr(''); setFirst(pin); setPin(''); setStep('confirm'); return }
    if (step === 'confirm') {
      if (pin !== first) { setErr('Those didn’t match. Start again.'); setPin(''); setFirst(''); setStep('new'); return }
      // Changing the code yourself (after entering the old one) clears an old reset note; setting the first code after a reset keeps it.
      const own = on; save(pin).then(() => { if (own) try { localStorage.removeItem(RESET_NOTE(uid)) } catch { /* fine */ } unlocked = true; setOn(true); setStep('idle'); setPin(''); toast(own ? 'Your new code is set.' : 'App lock is on.') })
    }
  }, [pin]) // eslint-disable-line
  return (
    <Screen>
      <Top back="/settings" title="App lock" right={<ExitLink lock />} />
      <Body style={step !== 'idle' ? { alignItems: 'center', textAlign: 'center', gap: 20 } : undefined}>
        {step === 'idle' ? <>
          <p className="t-body sec">For a shared phone. LuvBank asks for a 6-digit code when you open it, and again after a minute away.</p>
          <div className="card soft" style={{ gap: 6 }}>
            <span className="t-small" style={{ color: 'var(--text)' }}>The code stays on this phone. LuvBank can’t see it. Signing out doesn’t remove it, and a forgotten code takes 24 hours to reset, so nobody else holding your phone can get past it.</span>
            <span className="t-small" style={{ color: 'var(--text)' }}>Quick exit locks the app too, so Back asks for your code. Not yet possible: a neutral app name or icon on your home screen. Notifications can be set to Discreet in Settings.</span>
          </div>
          <div className="row"><span className="grow"><span className="t-h3">App lock</span><span className="t-small">{on ? 'Asks for your code on this phone' : 'Not set on this phone'}</span></span><Chip tone={on ? 'accent' : ''}>{on ? 'On' : 'Off'}</Chip></div>
          {note && <div className="card soft" role="alert"><p className="t-h3">Your code was reset</p><p className="t-small" style={{ color: 'var(--text)' }}>A reset finished on {new Date(note).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} , {on ? 'and a new code was set' : 'and app lock is off'}. If that wasn’t you, someone else may have your phone. This note stays here for a week.</p></div>}
          {err && <ErrorBox>{err}</ErrorBox>}
        </> : <>
          <h2 className="t-h1">{step === 'new' ? 'Choose a 6-digit code' : step === 'off' ? 'Enter your code to turn it off' : step === 'old' ? 'Enter your current code' : 'Enter it again'}</h2>
          <Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />
          {err && <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p>}
        </>}
      </Body>
      <Bar>
        {step === 'idle' ? (on
          ? <><Btn kind="secondary" onClick={() => { setErr(''); setStep('old') }}>Change the code</Btn><Btn kind="link" onClick={() => { setErr(''); setStep('off') }}>Turn app lock off</Btn></>
          : <Btn onClick={() => { setErr(''); setStep('new') }}>Turn on app lock</Btn>)
          : <Btn kind="link" onClick={() => { setStep('idle'); setPin(''); setFirst(''); setErr('') }}>Cancel</Btn>}
        {step === 'idle' && <Btn kind="link" onClick={() => nav('/settings')}>Back to Settings</Btn>}
      </Bar>
    </Screen>
  )
}
