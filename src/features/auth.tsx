import { REVIEW_LINKS } from '../lib/flags'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { plain, prettyPhone, toE164 } from '../lib/backend'
import { Screen, Top, Body, Bar, Btn, Field, ErrorBox, Wordmark, toast } from '../ui/kit'

function Pattern() {
  // Kit-of-parts pattern from the brand, drawn in tokens so it works in both themes
  const cells = Array.from({ length: 24 })
  return (
    <div aria-hidden="true" style={{ height: 190, overflow: 'hidden', flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0 }}>
      {cells.map((_, i) => {
        const k = (i * 7) % 5
        const bg = ['var(--brand)', 'var(--raised)', 'var(--accent)', 'var(--surface)', 'var(--brand-deep)'][k]
        const r = ['0 0 100% 0', '100% 0 0 0', '50%', '0', '0 100% 0 0'][(i * 3) % 5]
        return <div key={i} className="a-pop" style={{ animationDelay: `${(i % 6) * 40 + Math.floor(i / 6) * 60}ms`, background: bg, borderRadius: r, aspectRatio: '1' }} />
      })}
    </div>
  )
}

export function SignUpEmail() {
  const { be, reload } = useApp()
  const nav = useNavigate()
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const submit = async () => {
    setBusy(true); setErr(null)
    try { await be.auth.signUp(email.trim(), pw); await reload(); nav(localStorage.getItem('lb-join-code') ? '/join/welcome' : '/start') }
    catch (e) { setErr(plain(e)) } finally { setBusy(false) }
  }
  return (
    <Screen>
      <Pattern />
      <Body>
        <div className="a-in d2" style={{ marginTop: 6 }}><Wordmark h={20} /></div>
        <h1 className="t-h1 a-in d3">A private record of how you show up</h1>
        <p className="t-small a-in d4">For couples, for dating, and for life on your own. Your private notes stay yours, and anything you share only counts once the other person agrees.</p>
        <form className="list" onSubmit={e => { e.preventDefault(); submit() }}>
          <Field label="Email" id="em"><input id="em" className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></Field>
          <Field label="Password" id="pw" hint="At least 8 characters."><input id="pw" className="input" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} required minLength={8} /></Field>
          {err && <ErrorBox title="Your account wasn’t created">{err}</ErrorBox>}
          <Btn type="submit" busy={busy}>{busy ? 'Creating…' : 'Create account'}</Btn>
        </form>
        <p className="t-small center">Your entries are encrypted. Your private notes are never shared, and shared entries only go to someone you pair with.</p>
      </Body>
      <Bar>
        <Btn kind="link" to="/signup">Use my phone number instead</Btn>
        <Btn kind="link" to="/login/email">I already have an account · Log in</Btn>
      </Bar>
    </Screen>
  )
}

export function LogInEmail() {
  const { be, reload } = useApp()
  const nav = useNavigate()
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const submit = async () => {
    setBusy(true); setErr(null)
    try { await be.auth.signIn(email.trim(), pw); await reload(); nav(await landing(be), { replace: true }) } catch (e) { setErr(plain(e)) } finally { setBusy(false) }
  }
  return (
    <Screen>
      <Top back="/login" />
      <Body>
        <h1 className="t-h1 a-in">Log in with email</h1>
        <form className="list" onSubmit={e => { e.preventDefault(); submit() }}>
          <Field label="Email" id="em"><input id="em" className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
          <Field label="Password" id="pw"><input id="pw" className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required /></Field>
          <Link to="/forgot" style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, textDecoration: 'none' }}>Forgot password?</Link>
          {err && <ErrorBox title="You’re not logged in">{err}</ErrorBox>}
          <Btn type="submit" busy={busy}>{busy ? 'Logging in…' : 'Log in'}</Btn>
        </form>
        <Link to="/signup" style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, textDecoration: 'none' }}>New here? Sign up</Link>
      </Body>
    </Screen>
  )
}

function DemoPeople() {
  const { be, reload } = useApp(); const nav = useNavigate()
  return (
    <div className="card soft a-in d4">
      <p className="t-label">Try it as the sample couple</p>
      <p className="t-small">This preview runs on its own private test database in your browser.</p>
      <div className="btn-row">
        {be.demo!.people.map(p => <Btn key={p.email} kind="secondary" onClick={async () => { await be.demo!.switchTo(p.email); await reload(); nav('/') }}>Be {p.name}</Btn>)}
      </div>
    </div>
  )
}

export function Forgot() {
  const { be } = useApp()
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  return (
    <Screen>
      <Top back="/login/email" />
      <Body>
        <h1 className="t-h1 a-in">Reset your password</h1>
        <p className="t-body sec">We’ll email you a link. It works once, for one hour.</p>
        <Field label="Email" id="em"><input id="em" className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <p className="t-small">Your record stays exactly as it is. Nothing is lost when you reset.</p>
        {err && <ErrorBox title="The link wasn’t sent">{err}</ErrorBox>}
        {sent && <div className="card soft a-in"><b>Check your email</b><span className="t-small">If there’s an account for {email}, the link is on its way.</span></div>}
      </Body>
      <Bar><Btn busy={busy} disabled={!email} onClick={async () => { setBusy(true); setErr(null); try { await be.auth.resetPassword(email); setSent(true) } catch (e) { setErr(plain(e)) } finally { setBusy(false) } }}>Send the link</Btn></Bar>
    </Screen>
  )
}

/** Accept the code however it's typed: lower case, spaces, missing dashes, with or without LUV. */
export function normCode(raw: string) {
  let a = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (a.startsWith('LUV')) a = a.slice(3)
  return a.length === 8 ? `LUV-${a.slice(0, 4)}-${a.slice(4)}` : raw.trim().toUpperCase()
}

export function JoinCode() {
  const { be, user } = useApp(); const nav = useNavigate()
  const [code, setCode] = useState(localStorage.getItem('lb-join-code') ?? '')
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true); setErr(null)
    const c = normCode(code)
    localStorage.setItem('lb-join-code', c)
    if (!user) { nav('/signup'); setBusy(false); return }
    try {
      const p = await be.rpc('peek_invite', { p_code: c })
      if (!p) throw new Error('That code didn’t match an open invite. Check it with your partner.')
      nav('/join/welcome')
    } catch (e) { setErr(plain(e)) } finally { setBusy(false) }
  }
  return (
    <Screen>
      <Top back title="Join your partner" />
      <Body>
        <h1 className="t-h1 a-in">Enter the code your partner sent</h1>
        <p className="t-small">It looks like LUV-7Q4K-M2XD. It works once and lasts 7 days.</p>
        <Field label="Invite code" id="code">
          <input id="code" className="input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="LUV-0000-0000" autoCapitalize="characters"
            style={{ fontSize: '1.375rem', letterSpacing: '.12em', fontWeight: 700, textAlign: 'center' }} />
        </Field>
        {err && <ErrorBox title="That code didn’t work">{err}</ErrorBox>}
        <p className="t-small">Joining doesn’t share anything yet. You’ll see exactly what each of you can see before you say yes.</p>
      </Body>
      <Bar>
        <Btn busy={busy} disabled={normCode(code).length < 13} onClick={go}>Continue</Btn>
        <Btn kind="link" to={user ? '/start' : '/signup'} >I don’t have a code</Btn>
      </Bar>
    </Screen>
  )
}


/* ───────── phone first: number, then a 6-digit code ───────── */
function PhoneEntry({ returning }: { returning?: boolean }) {
  const { be } = useApp(); const nav = useNavigate()
  const [raw, setRaw] = useState(sessionStorage.getItem('lb-phone') ? prettyPhone(sessionStorage.getItem('lb-phone')!) : '')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const phone = toE164(raw)
  const send = async () => {
    if (!phone) { setErr('That doesn’t look like a mobile number. US numbers can skip the +1; others start with +.'); return }
    setBusy(true); setErr(null)
    try { await be.auth.sendCode(phone); sessionStorage.setItem('lb-phone', phone); sessionStorage.setItem('lb-code-sent', String(Date.now())); nav('/code') }
    catch (e) { setErr(plain(e)) } finally { setBusy(false) }
  }
  return (
    <form className="list" onSubmit={e => { e.preventDefault(); send() }}>
      <Field label="Your mobile number" id="ph" hint={returning ? undefined : 'Only you see your number.'}>
        <input id="ph" className="input" type="tel" inputMode="tel" autoComplete="tel" value={raw} onChange={e => setRaw(e.target.value)} placeholder="(555) 123-4567" required style={{ fontSize: '1.25rem', letterSpacing: '.02em' }} />
      </Field>
      {err && <ErrorBox title="The code wasn’t sent">{err}</ErrorBox>}
      <Btn type="submit" busy={busy} disabled={!raw.trim()}>{busy ? 'Sending…' : 'Text me a code'}</Btn>
      <p className="t-small">We’ll text a 6-digit code to sign you in. Message and data rates may apply. We only text you for sign-in unless you turn on text alerts.</p>
      {be.mode === 'demo' && <p className="t-small">Preview: no text is sent. The code is 123456.</p>}
    </form>
  )
}

export function SignUp() {
  const [deleted] = useState(() => { try { return sessionStorage.getItem('lb-deleted') === '1' } catch { return false } })
  useEffect(() => () => { try { sessionStorage.removeItem('lb-deleted') } catch { /* fine */ } }, [])
  return (
    <Screen>
      <Pattern />
      <Body>
        <div className="a-in d2" style={{ marginTop: 6 }}><Wordmark h={20} /></div>
        {deleted && <div className="card soft" role="alert"><p className="t-small" style={{ color: 'var(--text)' }}>Your account and your notes are deleted.</p></div>}
        <h1 className="t-h1 a-in d3">A private record of how you show up</h1>
        <p className="t-small a-in d4">For couples, for dating, and for life on your own. Your private notes stay yours, and anything you share only counts once the other person agrees.</p>
        <PhoneEntry />
      </Body>
      <Bar>
        <Btn kind="link" to="/join">Someone invited me · Enter a code</Btn>
        <button className="btn btn-link" onClick={() => { try { sessionStorage.setItem('lb-business', '1') } catch { /* fine */ } toast('Got it. Sign up with your phone or email, and you’ll go straight to listing your shop.'); window.scrollTo(0, 0) }}>I run a local business</button>
        <Btn kind="link" to="/signup/email">Use email instead</Btn>
        <Btn kind="link" to="/login">I already have an account · Log in</Btn>
        {REVIEW_LINKS && <a className="btn btn-link" href="/faith/">Preview: LuvBank for churches</a>}
      </Bar>
    </Screen>
  )
}

export function LogIn() {
  const { be } = useApp()
  const [reason] = useState(() => { try { return sessionStorage.getItem('lb-signout-reason') } catch { return null } })
  useEffect(() => () => { try { sessionStorage.removeItem('lb-signout-reason') } catch { /* fine */ } }, [])
  return (
    <Screen>
      <Top back="/signup" />
      <Body>
        <h1 className="t-h1 a-in">Welcome back</h1>
        {reason === 'lock' && <div className="card soft" role="alert"><p className="t-small" style={{ color: 'var(--text)' }}>You were signed out after five wrong app lock codes. Sign in, then enter your code.</p></div>}
        <PhoneEntry returning />
        {be.mode === 'demo' && <DemoPeople />}
      </Body>
      <Bar><Btn kind="link" to="/login/email">Log in with email instead</Btn><Btn kind="link" to="/signup">New here? Sign up</Btn></Bar>
    </Screen>
  )
}

// Where a person lands after signing in. Someone already set up always goes to their home page.
// An invite code left on the phone only matters for someone not yet paired; a stale one is cleared.
async function landing(be: any): Promise<string> {
  let code: string | null = null; try { code = localStorage.getItem('lb-join-code') } catch { /* fine */ }
  try { sessionStorage.removeItem('lb-exited') } catch { /* fine */ }
  try { const p = sessionStorage.getItem('lb-after-login'); if (p && /^\/r\/[\w-]+$/.test(p)) { sessionStorage.removeItem('lb-after-login'); return p } } catch { /* fine */ }
  if (!code) return '/'
  const m = await be.rpc('get_me').catch(() => null)
  if (m?.couple?.status === 'active') { try { localStorage.removeItem('lb-join-code') } catch { /* fine */ } return '/' }
  return '/join/welcome'
}

export function PhoneCode() {
  const { be, reload } = useApp(); const nav = useNavigate()
  const phone = sessionStorage.getItem('lb-phone')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const [wait, setWait] = useState(30)
  const tried = useRef('')
  useEffect(() => {
    const t = setInterval(() => setWait(Math.max(0, 30 - Math.floor((Date.now() - Number(sessionStorage.getItem('lb-code-sent') ?? 0)) / 1000))), 500)
    return () => clearInterval(t)
  }, [])
  const check = async (c = code) => {
    if (!phone || c.length !== 6 || tried.current === c) return
    tried.current = c; setBusy(true); setErr(null)
    try {
      await be.auth.verifyCode(phone, c)
      sessionStorage.removeItem('lb-code-sent')
      await reload(); nav(await landing(be), { replace: true })
    } catch (e) { setErr(plain(e)) } finally { setBusy(false) }
  }
  const resend = async () => {
    if (!phone) return
    setErr(null); tried.current = ''
    try { await be.auth.sendCode(phone); sessionStorage.setItem('lb-code-sent', String(Date.now())); setWait(30) } catch (e) { setErr(plain(e)) }
  }
  if (!phone) return <Screen><Top back="/signup" /><Body><ErrorBox title="We don’t have a number yet">Go back and enter your mobile number.</ErrorBox></Body></Screen>
  return (
    <Screen>
      <Top back="/signup" />
      <Body>
        <h1 className="t-h1 a-in">Enter the code</h1>
        <p className="t-body sec">We texted a 6-digit code to {prettyPhone(phone)}.</p>
        <Field label="Code" id="otp">
          <input id="otp" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} autoFocus
            onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCode(v); if (v.length === 6) check(v) }}
            style={{ fontSize: '1.75rem', letterSpacing: '.4em', fontWeight: 700, textAlign: 'center' }} />
        </Field>
        {err && <ErrorBox title="You’re not signed in yet">{err}</ErrorBox>}
        <Btn kind="link" disabled={wait > 0} onClick={resend}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</Btn>
        <Btn kind="link" to="/signup">Wrong number? Change it</Btn>
        {be.mode === 'demo' && <p className="t-small">Preview: the code is 123456.</p>}
      </Body>
      <Bar><Btn busy={busy} disabled={code.length !== 6} onClick={() => { tried.current = ''; check() }}>Continue</Btn></Bar>
    </Screen>
  )
}
