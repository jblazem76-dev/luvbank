import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { plain } from '../lib/backend'
import { Screen, Top, Body, Bar, Btn, Field, ErrorBox, Wordmark } from '../ui/kit'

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

export function SignUp() {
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
        <p className="t-small a-in d4">Nothing counts until the other person says it did.</p>
        <form className="list" onSubmit={e => { e.preventDefault(); submit() }}>
          <Field label="Email" id="em"><input id="em" className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></Field>
          <Field label="Password" id="pw" hint="At least 8 characters."><input id="pw" className="input" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} required minLength={8} /></Field>
          {err && <ErrorBox title="Your account wasn’t created">{err}</ErrorBox>}
          <Btn type="submit" busy={busy}>{busy ? 'Creating…' : 'Create account'}</Btn>
        </form>
        <p className="t-small center">Your entries are encrypted. Only a partner you invite can ever see them.</p>
      </Body>
      <Bar>
        <Btn kind="link" to="/join">My partner invited me · Enter a code</Btn>
        <Btn kind="link" to="/login">I already have an account · Log in</Btn>
      </Bar>
    </Screen>
  )
}

export function LogIn() {
  const { be, reload } = useApp()
  const nav = useNavigate()
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const submit = async () => {
    setBusy(true); setErr(null)
    try { await be.auth.signIn(email.trim(), pw); await reload(); nav('/') } catch (e) { setErr(plain(e)) } finally { setBusy(false) }
  }
  return (
    <Screen>
      <Top back="/signup" />
      <Body>
        <h1 className="t-h1 a-in">Welcome back</h1>
        <form className="list" onSubmit={e => { e.preventDefault(); submit() }}>
          <Field label="Email" id="em"><input id="em" className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
          <Field label="Password" id="pw"><input id="pw" className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required /></Field>
          <Link to="/forgot" style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, textDecoration: 'none' }}>Forgot password?</Link>
          {err && <ErrorBox title="You’re not logged in">{err}</ErrorBox>}
          <Btn type="submit" busy={busy}>{busy ? 'Logging in…' : 'Log in'}</Btn>
        </form>
        {be.mode === 'demo' && <DemoPeople />}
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
      <Top back="/login" />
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

export function JoinCode() {
  const { be, user } = useApp(); const nav = useNavigate()
  const [code, setCode] = useState(localStorage.getItem('lb-join-code') ?? '')
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true); setErr(null)
    const c = code.trim().toUpperCase()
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
        <p className="t-small">It looks like LUV-7Q4K. It works once and lasts 7 days.</p>
        <Field label="Invite code" id="code">
          <input id="code" className="input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="LUV-0000" autoCapitalize="characters"
            style={{ fontSize: 22, letterSpacing: '.12em', fontWeight: 700, textAlign: 'center' }} />
        </Field>
        {err && <ErrorBox title="That code didn’t work">{err}</ErrorBox>}
        <p className="t-small">Joining doesn’t share anything yet. You’ll see exactly what each of you can see before you say yes.</p>
      </Body>
      <Bar>
        <Btn busy={busy} disabled={code.trim().length < 5} onClick={go}>Continue</Btn>
        <Btn kind="link" to={user ? '/start' : '/signup'} >I don’t have a code</Btn>
      </Bar>
    </Screen>
  )
}
