import { useEffect, useState, type ReactNode } from 'react'
import { useApp } from '../lib/app'
import { plain } from '../lib/backend'
import { keyState, onKeyChange, newRecoveryCode, isRecoveryCode, tidyCode, setUp, restore, openMine, type KeyState } from '../lib/personal'
import { Btn, Field, ErrorBox, Skeleton } from '../ui/kit'

export function usePersonalKey() {
  const { be, me } = useApp(); const uid = me?.profile?.id ?? ''
  const [state, setState] = useState<KeyState | null>(null)
  const [n, setN] = useState(0)
  useEffect(() => onKeyChange(() => setN(x => x + 1)), [])
  useEffect(() => { let live = true; if (uid) keyState(be, uid).then(s => live && setState(s)).catch(() => live && setState('error')); return () => { live = false } }, [be, uid, n])
  return { state, uid, refresh: () => setN(x => x + 1) }
}

/** Your own rows with one text field opened on this phone. A row this phone can't open gets null and `locked`. */
export function useOpened<T extends Record<string, any>>(rows: T[] | null, field: keyof T & string, uid: string, ready = true) {
  const [out, setOut] = useState<(T & { locked?: boolean })[] | null>(null)
  useEffect(() => {
    let live = true
    if (!rows) { setOut(null); return }
    Promise.all(rows.map(async r => { const t = await openMine(uid, String(r[field] ?? '')); return t === null ? { ...r, [field]: '', locked: true } : { ...r, [field]: t } }))
      .then(x => live && setOut(x))
    return () => { live = false }
  }, [rows, field, uid, ready])
  return out
}

/** Shows the children once this phone holds the private key; otherwise sets it up or unlocks it, in place. */
export function KeyGate({ children }: { children: ReactNode }) {
  const k = usePersonalKey()
  if (k.state === null) return <Skeleton h={120} />
  if (k.state === 'ready') return <>{children}</>
  if (k.state === 'error') return <ErrorBox title="Your private pages didn’t load" onRetry={k.refresh}>Nothing is lost. Check your connection and try again.</ErrorBox>
  if (k.state === 'unavailable') return <ErrorBox title="Private pages need a normal window">This browser can’t keep a private key, usually because of private browsing or blocked storage. Open LuvBank in a normal window to write here.</ErrorBox>
  return k.state === 'setup' ? <SetUpKey uid={k.uid} onDone={k.refresh} /> : <RestoreKey uid={k.uid} onDone={k.refresh} />
}

function Words({ code }: { code: string }) {
  return (
    <ol className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px 16px', margin: 0, paddingLeft: 36, fontSize: 17 }} aria-label="Your 12-word recovery code">
      {code.split(' ').map((w, i) => <li key={i} style={{ fontWeight: 600 }}>{w}</li>)}
    </ol>
  )
}

function SetUpKey({ uid, onDone, fresh = false }: { uid: string; onDone: () => void; fresh?: boolean }) {
  const { be } = useApp()
  const [code] = useState(newRecoveryCode)
  const [step, setStep] = useState<'why' | 'words' | 'check'>(fresh ? 'words' : 'why')
  const [a, setA] = useState(''); const [b, setB] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const w = code.split(' ')
  const right = a.trim().toLowerCase() === w[2] && b.trim().toLowerCase() === w[8]
  if (step === 'why') return (
    <div className="card soft a-in" style={{ gap: 10 }}>
      <span className="t-h3">Lock your private pages</span>
      <span>What you write here is locked on this phone before it’s saved. Nobody at LuvBank can read it, and neither can your church or your partner.</span>
      <span>You’ll get 12 words to keep somewhere safe. They’re how you open your pages on a new phone.</span>
      <Btn onClick={() => setStep('words')}>Show my 12 words</Btn>
    </div>
  )
  if (step === 'words') return (
    <div className="a-in" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="t-h3">Your recovery code</span>
      <span>Write these down in order, or print them, and keep them with your important papers. LuvBank can’t show them to you again.</span>
      <Words code={code} />
      <Btn kind="secondary" onClick={() => window.print()}>Print</Btn>
      <Btn onClick={() => setStep('check')}>I’ve kept them</Btn>
    </div>
  )
  return (
    <div className="a-in" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="t-h3">Check two words</span>
      <Field label="Word 3" id="w3"><input id="w3" className="input" autoComplete="off" autoCapitalize="none" value={a} onChange={e => setA(e.target.value)} /></Field>
      <Field label="Word 9" id="w9"><input id="w9" className="input" autoComplete="off" autoCapitalize="none" value={b} onChange={e => setB(e.target.value)} /></Field>
      {err && <ErrorBox title="Your private key wasn’t saved">Nothing was written yet. {err}</ErrorBox>}
      <Btn busy={busy} disabled={!right} onClick={async () => { setBusy(true); setErr(null); try { await setUp(be, uid, code, fresh); onDone() } catch (e) { setErr(plain(e)) } setBusy(false) }}>Lock my pages</Btn>
      <Btn kind="link" onClick={() => setStep('words')}>See the words again</Btn>
    </div>
  )
}

function RestoreKey({ uid, onDone }: { uid: string; onDone: () => void }) {
  const { be } = useApp()
  const [v, setV] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const [lost, setLost] = useState<'no' | 'ask' | 'fresh'>('no')
  if (lost === 'fresh') return <SetUpKey uid={uid} onDone={onDone} fresh />
  if (lost === 'ask') return (
    <div className="card soft a-in" style={{ gap: 10 }}>
      <span className="t-h3">Start fresh?</span>
      <span>Without your 12 words, the pages you wrote before can’t be opened by anyone, including LuvBank. They stay locked.</span>
      <span>Starting fresh gives you a new code for anything you write from now on.</span>
      <Btn onClick={() => setLost('fresh')}>Start fresh</Btn>
      <Btn kind="link" onClick={() => setLost('no')}>I’ll look for my code</Btn>
    </div>
  )
  return (
    <div className="a-in" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="t-h3">Unlock your private pages on this phone</span>
      <span>Type your 12 words in order, with a space between each.</span>
      <Field label="Recovery code" id="rc"><textarea id="rc" className="textarea" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={v} onChange={e => setV(e.target.value)} /></Field>
      {err && <ErrorBox title="Not unlocked">{err}</ErrorBox>}
      <Btn busy={busy} disabled={!isRecoveryCode(v)} onClick={async () => { setBusy(true); setErr(null); try { await restore(be, uid, tidyCode(v)); onDone() } catch (e) { setErr(plain(e)) } setBusy(false) }}>Unlock</Btn>
      <Btn kind="link" onClick={() => setLost('ask')}>I’ve lost my code</Btn>
    </div>
  )
}
