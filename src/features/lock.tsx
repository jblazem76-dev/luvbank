// App lock for shared phones: a 6-digit code kept only on this device.
// Stored as a salted SHA-256 hash in localStorage, never sent anywhere.
// Locks on open and after a minute in the background; five wrong tries signs out.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { signOutClean } from '../lib/backend'
import { Screen, Top, Body, Bar, Btn, Chip, ErrorBox, Icon, toast } from '../ui/kit'

const KEY = 'lb-lock'
const AWAY_MS = 60_000
const MAX_TRIES = 5

type Stored = { salt: string; hash: string }
const read = (): Stored | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }
export const lockOn = () => !!read()

async function digest(salt: string, pin: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}
async function save(pin: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await digest(salt, pin) }))
}
async function check(pin: string) { const s = read(); return !!s && (await digest(s.salt, pin)) === s.hash }
// Unlocked only in memory: a reload, a new tab or Back after Quick exit all ask again.
let unlocked = false
export function relock() { unlocked = false; window.dispatchEvent(new Event('lb:lock')) }
export function clearLock() { unlocked = false; try { localStorage.removeItem(KEY) } catch { /* fine */ } }

function Pad({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <div aria-label={label} role="status" style={{ display: 'flex', gap: 12 }}>
        {Array.from({ length: 6 }).map((_, i) => <span key={i} style={{ width: 14, height: 14, borderRadius: 7, border: '2px solid var(--accent)', background: i < value.length ? 'var(--accent)' : 'transparent' }} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 72px)', gap: 12 }}>
        {keys.map((k, i) => k === '' ? <span key={i} /> :
          <button key={i} type="button" className="btn btn-secondary" style={{ width: 72, height: 60, minHeight: 60, padding: 0, fontSize: k === 'del' ? 14 : 22, fontWeight: 650 }}
            aria-label={k === 'del' ? 'Delete' : k}
            onClick={() => onChange(k === 'del' ? value.slice(0, -1) : value.length < 6 ? value + k : value)}>{k === 'del' ? 'Delete' : k}</button>)}
      </div>
    </div>
  )
}

/** Wraps the signed-in app. Shows the lock screen when a code is set and the app is locked. */
export function LockGate({ children }: { children: ReactNode }) {
  const { user, be, reload } = useApp(); const loc = useLocation()
  const [locked, setLocked] = useState(() => lockOn() && !unlocked)
  const [pin, setPin] = useState(''); const [tries, setTries] = useState(0); const [err, setErr] = useState('')
  const away = useRef(0)
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') away.current = Date.now()
      else if (lockOn() && away.current && Date.now() - away.current > AWAY_MS) { unlocked = false; setLocked(true) }
    }
    const lock = () => { if (lockOn()) setLocked(true) }
    document.addEventListener('visibilitychange', vis); window.addEventListener('lb:lock', lock)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('lb:lock', lock) }
  }, [])
  useEffect(() => {
    if (pin.length < 6) return
    (async () => {
      if (await check(pin)) { unlocked = true; try { sessionStorage.removeItem('lb-exited') } catch { /* fine */ } setLocked(false); setTries(0); setErr(''); setPin(''); return }
      const n = tries + 1; setTries(n); setPin('')
      if (n >= MAX_TRIES) { clearLock(); await signOutClean(be); await reload(); setLocked(false); location.assign('/login'); return }
      setErr(`That code didn’t match. ${MAX_TRIES - n} ${MAX_TRIES - n === 1 ? 'try' : 'tries'} left before you’re signed out.`)
    })()
  }, [pin]) // eslint-disable-line
  // The Quick exit screen never shows the lock: it has to look like nothing.
  if (!user || !locked || loc.pathname === '/leave') return <>{children}</>
  return (
    <div className="screen">
      <Body style={{ alignItems: 'center', textAlign: 'center', paddingTop: 70, gap: 22 }}>
        <span className="well" style={{ width: 64, height: 64, borderRadius: 20 }}><Icon name="lock" size={30} /></span>
        <h1 className="t-h1">Enter your code</h1>
        <Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />
        {err && <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p>}
        <button className="btn btn-link" style={{ width: 'auto' }} onClick={async () => { clearLock(); await signOutClean(be); await reload(); setLocked(false); location.assign('/login') }}>Forgot it? Sign out and sign back in</button>
      </Body>
    </div>
  )
}

/** Settings: turn the lock on or off. */
export function LockSettings() {
  const nav = useNavigate()
  const [on, setOn] = useState(lockOn())
  const [step, setStep] = useState<'idle' | 'new' | 'confirm'>('idle'); const [first, setFirst] = useState(''); const [pin, setPin] = useState(''); const [err, setErr] = useState('')
  useEffect(() => {
    if (pin.length < 6) return
    if (step === 'new') { setFirst(pin); setPin(''); setStep('confirm'); return }
    if (step === 'confirm') {
      if (pin !== first) { setErr('Those didn’t match. Start again.'); setPin(''); setFirst(''); setStep('new'); return }
      save(pin).then(() => { unlocked = true; setOn(true); setStep('idle'); setPin(''); toast('App lock is on.') })
    }
  }, [pin]) // eslint-disable-line
  return (
    <Screen>
      <Top back="/settings" title="App lock" />
      <Body style={step !== 'idle' ? { alignItems: 'center', textAlign: 'center', gap: 20 } : undefined}>
        {step === 'idle' ? <>
          <p className="t-body sec">For a shared phone. LuvBank asks for a 6-digit code when you open it, and again after a minute away.</p>
          <div className="card soft" style={{ gap: 6 }}>
            <span className="t-small" style={{ color: 'var(--text)' }}>The code stays on this phone. LuvBank can’t see it or reset it. Five wrong tries signs you out, and your data stays safe on your account.</span>
            <span className="t-small" style={{ color: 'var(--text)' }}>Quick exit locks the app too, so Back asks for your code. Not yet possible: a neutral app name or icon on your home screen. Notifications can be set to Discreet in Settings.</span>
          </div>
          <div className="row"><span className="grow"><span className="t-h3">App lock</span><span className="t-small">{on ? 'Asks for your code on this phone' : 'Not set on this phone'}</span></span><Chip tone={on ? 'accent' : ''}>{on ? 'On' : 'Off'}</Chip></div>
          {err && <ErrorBox>{err}</ErrorBox>}
        </> : <>
          <h1 className="t-h1">{step === 'new' ? 'Choose a 6-digit code' : 'Enter it again'}</h1>
          <Pad value={pin} onChange={setPin} label={`${pin.length} of 6 digits entered`} />
          {err && <p className="t-small" role="alert" style={{ color: 'var(--text)' }}>{err}</p>}
        </>}
      </Body>
      <Bar>
        {step === 'idle' ? (on
          ? <><Btn kind="secondary" onClick={() => { setErr(''); setStep('new') }}>Change the code</Btn><Btn kind="link" onClick={() => { clearLock(); setOn(false); toast('App lock is off.') }}>Turn app lock off</Btn></>
          : <Btn onClick={() => { setErr(''); setStep('new') }}>Turn on app lock</Btn>)
          : <Btn kind="link" onClick={() => { setStep('idle'); setPin(''); setFirst('') }}>Cancel</Btn>}
        {step === 'idle' && <Btn kind="link" onClick={() => nav('/settings')}>Back to Settings</Btn>}
      </Bar>
    </Screen>
  )
}
