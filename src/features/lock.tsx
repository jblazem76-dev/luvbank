// App lock for shared phones: a 6-digit code kept only on this device.
// Stored as a salted SHA-256 hash in localStorage, tied to the account that set it, never sent anywhere.
// Signing out does not remove it, so signing back in with a texted code (which arrives on this same phone)
// doesn't get anyone past it. A forgotten code takes 24 hours to reset.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { signOutClean } from '../lib/backend'
import { Screen, Top, Body, Bar, Btn, Chip, ErrorBox, Icon, toast } from '../ui/kit'

const KEY = 'lb-lock'
const AWAY_MS = 60_000
const MAX_TRIES = 5
const RESET_MS = 24 * 3600e3

type Stored = { uid?: string; salt: string; hash: string; tries?: number; resetAt?: number }
const read = (): Stored | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }
const write = (s: Stored) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* fine */ } }
/** Is a lock set on this phone (for this account, when one is given)? */
export const lockOn = (uid?: string) => { const s = read(); return !!s && (!uid || !s.uid || s.uid === uid) }

async function digest(salt: string, pin: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}
async function save(pin: string, uid?: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('')
  write({ uid, salt, hash: await digest(salt, pin), tries: 0 })
}
async function check(pin: string) { const s = read(); return !!s && (await digest(s.salt, pin)) === s.hash }

// Unlocked only in memory: a reload, a new tab or Back after Quick exit all ask again.
let unlocked = false
export function relock() { unlocked = false; window.dispatchEvent(new Event('lb:lock')) }
export function clearLock() { unlocked = false; try { localStorage.removeItem(KEY) } catch { /* fine */ } }
const markExited = () => { try { sessionStorage.setItem('lb-exited', '1') } catch { /* fine */ } }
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
      <div aria-label={label} role="status" style={{ display: 'flex', gap: 12 }}>
        {Array.from({ length: 6 }).map((_, i) => <span key={i} style={{ width: 14, height: 14, borderRadius: 7, border: '2px solid var(--accent)', background: i < value.length ? 'var(--accent)' : 'transparent' }} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 72px)', gap: 12 }}>
        {keys.map((k, i) => k === '' ? <span key={i} /> :
          <button key={i} type="button" className="btn btn-secondary" style={{ width: 72, height: 60, minHeight: 60, padding: 0, fontSize: k === 'del' ? '0.875rem' : '1.375rem', fontWeight: 650 }}
            aria-label={k === 'del' ? 'Delete' : k}
            onClick={() => onChange(k === 'del' ? value.slice(0, -1) : value.length < 6 ? value + k : value)}>{k === 'del' ? 'Delete' : k}</button>)}
      </div>
    </div>
  )
}

const hours = (ms: number) => Math.max(1, Math.ceil(ms / 3600e3))

/** Wraps the signed-in app. Shows the lock screen when a code is set and the app is locked. */
export function LockGate({ children }: { children: ReactNode }) {
  const { user, be, reload } = useApp(); const loc = useLocation()
  const uid = (user as any)?.id as string | undefined
  const [locked, setLocked] = useState(() => lockOn(uid) && !unlocked)
  const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [forgot, setForgot] = useState(false); const [, tick] = useState(0)
  const away = useRef(0)
  useEffect(() => { if (uid && lockOn(uid) && !unlocked) setLocked(true) }, [uid])
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') away.current = Date.now()
      else if (lockOn() && away.current && Date.now() - away.current > AWAY_MS) { unlocked = false; setLocked(true) }
    }
    const lock = () => { if (lockOn()) setLocked(true) }
    document.addEventListener('visibilitychange', vis); window.addEventListener('lb:lock', lock)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('lb:lock', lock) }
  }, [])
  const showing = !!user && locked && lockOn(uid) && loc.pathname !== '/leave'
  useEffect(() => { if (showing) document.documentElement.dataset.locked = '1'; else delete document.documentElement.dataset.locked }, [showing])
  useEffect(() => {
    if (pin.length < 6) return
    (async () => {
      const s = read()
      if (await check(pin)) { unlocked = true; if (s) write({ ...s, tries: 0 }); try { sessionStorage.removeItem('lb-exited') } catch { /* fine */ } setLocked(false); setErr(''); setPin(''); return }
      // Wrong tries are counted on the phone, so reloading doesn't reset them.
      const n = (s?.tries ?? 0) + 1; if (s) write({ ...s, tries: n }); setPin('')
      if (n >= MAX_TRIES) { if (s) write({ ...s, tries: 0 }); await signOutClean(be); await reload(); location.assign('/login'); return }
      setErr(`That code didn’t match. ${MAX_TRIES - n} ${MAX_TRIES - n === 1 ? 'try' : 'tries'} left before you’re signed out.`)
    })()
  }, [pin]) // eslint-disable-line
  if (!showing) return <>{children}</>
  const s = read(); const resetAt = s?.resetAt
  const ready = !!resetAt && Date.now() >= resetAt
  if (forgot) return (
    <div className="screen">
      <div className="top"><span style={{ flex: 1 }} /><ExitLink /></div>
      <Body style={{ paddingTop: 30, gap: 18 }}>
        <h1 className="t-h1">Forgot your code?</h1>
        <p className="t-body sec">To keep your space safe from someone else holding this phone, a forgotten code takes 24 hours to reset. Your notes stay locked until then. Nothing is deleted.</p>
        <p className="t-small">Signing out won’t skip this. The code stays on this phone until it’s reset.</p>
      </Body>
      <Bar>
        <Btn onClick={() => { if (s) write({ ...s, resetAt: Date.now() + RESET_MS }); setForgot(false); tick(x => x + 1); toast('Reset requested. Come back in 24 hours.') }}>Start the 24-hour reset</Btn>
        <Btn kind="link" onClick={() => setForgot(false)}>I remember it</Btn>
      </Bar>
    </div>)
  return (
    <div className="screen">
      <div className="top"><span style={{ flex: 1 }} /><ExitLink /></div>
      <Body style={{ alignItems: 'center', textAlign: 'center', paddingTop: 30, gap: 22 }}>
        <span className="well" style={{ width: 64, height: 64, borderRadius: 20 }}><Icon name="lock" size={30} /></span>
        <h1 className="t-h1">Enter your code</h1>
        <Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />
        {err && <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p>}
        {ready ? <button className="btn btn-link" style={{ width: 'auto' }} onClick={() => { clearLock(); setLocked(false); location.assign('/settings/lock') }}>Your reset is ready. Set a new code</button>
          : resetAt ? <p className="t-small">Reset requested. You can set a new code in about {hours(resetAt - Date.now())} {hours(resetAt - Date.now()) === 1 ? 'hour' : 'hours'}.</p>
          : <button className="btn btn-link" style={{ width: 'auto' }} onClick={() => setForgot(true)}>Forgot your code?</button>}
      </Body>
    </div>
  )
}

/** Settings: turn the lock on, change it, or turn it off (which asks for the code). */
export function LockSettings() {
  const nav = useNavigate(); const { user } = useApp(); const uid = (user as any)?.id as string | undefined
  const [on, setOn] = useState(lockOn(uid))
  const [step, setStep] = useState<'idle' | 'new' | 'confirm' | 'off'>('idle'); const [first, setFirst] = useState(''); const [pin, setPin] = useState(''); const [err, setErr] = useState('')
  useEffect(() => {
    if (pin.length < 6) return
    if (step === 'off') { check(pin).then(ok => { setPin(''); if (ok) { clearLock(); setOn(false); setStep('idle'); setErr(''); toast('App lock is off.') } else setErr('That code didn’t match.') }); return }
    if (step === 'new') { setFirst(pin); setPin(''); setStep('confirm'); return }
    if (step === 'confirm') {
      if (pin !== first) { setErr('Those didn’t match. Start again.'); setPin(''); setFirst(''); setStep('new'); return }
      save(pin, uid).then(() => { unlocked = true; setOn(true); setStep('idle'); setPin(''); toast('App lock is on.') })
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
          {err && <ErrorBox>{err}</ErrorBox>}
        </> : <>
          <h2 className="t-h1">{step === 'new' ? 'Choose a 6-digit code' : step === 'off' ? 'Enter your code to turn it off' : 'Enter it again'}</h2>
          <Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />
          {err && <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p>}
        </>}
      </Body>
      <Bar>
        {step === 'idle' ? (on
          ? <><Btn kind="secondary" onClick={() => { setErr(''); setStep('new') }}>Change the code</Btn><Btn kind="link" onClick={() => { setErr(''); setStep('off') }}>Turn app lock off</Btn></>
          : <Btn onClick={() => { setErr(''); setStep('new') }}>Turn on app lock</Btn>)
          : <Btn kind="link" onClick={() => { setStep('idle'); setPin(''); setFirst(''); setErr('') }}>Cancel</Btn>}
        {step === 'idle' && <Btn kind="link" onClick={() => nav('/settings')}>Back to Settings</Btn>}
      </Bar>
    </Screen>
  )
}
