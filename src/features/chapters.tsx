import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useTable } from '../lib/app'
import { CHAPTERS, ENGAGED_OPENS, STYLES, FIT, prompt, STEPS, READINESS, PROPOSAL_ITEMS, PLAYBOOK, mission, type Chapter, type Style } from '../content/chapters'
import { when } from '../content/copy'
import { Screen, Top, Body, Bar, Btn, Nav, Row, Field, ErrorBox, Icon, Chip, Skeleton, Empty, Choice, Choices, Switch, Character, Avatar, toast, type IconName } from '../ui/kit'

const week = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) }

/** Where someone is: a couple's chapter wins; otherwise the path they chose. */
export function useChapter(): Chapter {
  const { me } = useApp()
  if (me?.couple?.status === 'active') return (me.couple.chapter ?? 'together') as Chapter
  const p = me?.profile?.start_path
  return p === 'dating' ? 'dating' : p === 'single' ? 'single' : 'together'
}

function Seg<T extends string>({ options, value, onChange, label }: { options: T[]; value: T | null | undefined; onChange: (v: T) => void; label: string }) {
  return <div className="list" style={{ gap: 8 }}><p className="legend">{label}</p>
    <div className="seg" role="radiogroup" aria-label={label}>{options.map(o => <button key={o} role="radio" aria-checked={value === o} aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>)}</div></div>
}

/** Dictation where the phone supports it. Many people will say what they'd never type. */
export function Mic({ onText }: { onText: (t: string) => void }) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  const [on, setOn] = useState(false); const r = useRef<any>(null)
  if (!SR) return null
  const go = () => {
    if (on) { r.current?.stop(); return }
    const x = new SR(); x.lang = navigator.language || 'en-US'; x.interimResults = false
    x.onresult = (e: any) => onText(Array.from(e.results).map((a: any) => a[0].transcript).join(' '))
    x.onend = () => setOn(false); x.onerror = () => setOn(false)
    r.current = x; x.start(); setOn(true)
  }
  return <button type="button" className="btn btn-secondary" style={{ width: 'auto', alignSelf: 'flex-start', minHeight: 44, padding: '0 16px' }} aria-pressed={on} onClick={go}>
    <Icon name="mic" size={18} />{on ? 'Listening… tap to stop' : 'Say it instead'}</button>
}
const addTo = (set: (f: (s: string) => string) => void) => (t: string) => set(s => (s ? s + ' ' : '') + t)

function Owl({ label = 'privately', children }: { label?: string; children: React.ReactNode }) {
  const { me } = useApp()
  return <div className="card soft a-in d4" style={{ flexDirection: 'row', alignItems: 'center' }}><Character who={me?.profile?.accountant ?? 'owl'} size={48} />
    <span><span className="t-label" style={{ color: 'var(--accent)', display: 'block' }}>{label}</span><span style={{ fontSize: 14 }}>{children}</span></span></div>
}

/* ───────── chapter map ───────── */
export function ChapterMap() {
  const ch = useChapter(); const { me } = useApp()
  const idx = CHAPTERS.findIndex(c => c.key === ch)
  const ask = me?.couple?.chapter_ask
  return (
    <Screen>
      <Top title="Your chapters" back="/" />
      <Body>
        <p className="t-body sec">LuvBank grows with you. Each chapter opens new tools, the way a bank opens new accounts as your life changes. Nothing is ever taken away.</p>
        {ask && me?.couple?.chapter_ask_by !== me?.profile?.id && <Link to="/chapters/engaged" className="card a-pop" style={{ textDecoration: 'none', color: 'var(--on-brand)', background: 'var(--brand)', borderColor: 'var(--brand)' }}>
          <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>{me?.partner?.name} marked a new chapter</span><span className="t-h2">Say yes to {ask}?</span></Link>}
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {CHAPTERS.map((c, i) => {
            const state = i < idx ? 'done' : i === idx ? 'now' : 'next'
            return (
              <li key={c.key} className="a-in" style={{ display: 'flex', gap: 14, animationDelay: `${i * 70}ms` }}>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 24, flex: 'none' }}>
                  <span className={state === 'now' ? 'a-pulse' : ''} style={{ width: 22, height: 22, borderRadius: 11, boxSizing: 'border-box', background: state === 'done' ? 'var(--accent)' : 'var(--bg)', border: `${state === 'now' ? 3 : 2}px solid ${state === 'next' ? 'var(--line)' : 'var(--accent)'}` }} />
                  {i < CHAPTERS.length - 1 && <span style={{ flex: 1, width: 2, minHeight: 30, background: state === 'done' ? 'var(--accent)' : 'var(--line)' }} />}
                </span>
                <span style={{ flex: 1, paddingBottom: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span className="t-h3" style={{ color: state === 'next' ? 'var(--sec)' : 'var(--text)' }}>{c.name}</span>
                    {state === 'now' ? <Chip tone="brand">You are here</Chip> : state === 'done' ? <Chip>Opened</Chip> : null}</span>
                  <span className="t-small">{c.desc}</span>
                </span>
              </li>)
          })}
        </ol>
        <Owl>Each chapter keeps its own history. What you wrote while single or dating stays yours, even after you pair.</Owl>
      </Body>
      <Bar>
        {ch === 'together' && <Btn to="/chapters/engaged">We got engaged</Btn>}
        {(ch === 'together' || ch === 'engaged') && <Btn kind={ch === 'together' ? 'link' : 'primary'} to="/next-chapter">Thinking about a big step</Btn>}
        {(ch === 'single' || ch === 'dating') && <Btn to="/dating">Go to {ch === 'dating' ? 'dating' : 'my space'}</Btn>}
      </Bar>
    </Screen>
  )
}

/* ───────── talk style ───────── */
export function StyleStep({ onDone, back }: { onDone: () => void; back?: string }) {
  const { me, reload } = useApp(); const { run, busy, error } = useAction()
  const [v, setV] = useState<Style>((me?.profile?.talk_style as Style) ?? 'practical')
  return (
    <Screen>
      <Top back={back} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>How should LuvBank talk to you?</h1>
        <p className="t-body sec">Pick the one that sounds like you. It changes how prompts, notes and the Playbook read. Change it any time.</p>
        <Choices value={v} onChange={setV} options={STYLES} legend="Style" />
        <div className="card soft"><span className="t-h3">Prefer talking to typing?</span><span className="t-small">Where your phone supports it, you can tap “Say it instead” anywhere you write.</span></div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('set_style', { p_style: v }) !== null) { await reload(); onDone() } }}>Continue</Btn></Bar>
    </Screen>
  )
}
export function StyleSettings() { const nav = useNavigate(); return <StyleStep back="/settings" onDone={() => { toast('Saved.'); nav('/settings') }} /> }

/* ───────── dating home ───────── */
const calmScore = (f?: string) => f === 'Calm' ? 5 : f === 'Unsure' ? 3 : f === 'Unsettled' ? 1 : 0
export function DatingHome() {
  const { me } = useApp(); const ch = useChapter()
  const list = useTable<any>('looking_for')
  const dates = useTable<any>('dates', { order: 'created_at', desc: true, limit: 20 })
  const lf = list.rows?.[0]
  const done = (dates.rows ?? []).filter(d => d.feel)
  const calm = done.slice(0, 5).filter(d => d.feel === 'Calm').length
  const name = me?.profile?.name
  return (
    <Screen>
      <Top title={ch === 'dating' ? 'Dating' : 'Your space'} right={<Link to="/journal" className="icon-btn" aria-label="Journal"><Icon name="edit" /></Link>} />
      <Body>
        {done.length > 0 ? (
          <Link to="/dating/peace" className="card a-rise" style={{ textDecoration: 'none', color: 'var(--on-brand)', background: 'var(--brand)', borderColor: 'var(--brand)' }}>
            <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>Your dating peace</span>
            <span className="t-h2">{calm >= Math.ceil(Math.min(5, done.length) / 2) ? 'Mostly calm lately' : 'A bit unsettled lately'}</span>
            <span style={{ fontSize: 14, opacity: .9 }}>{calm} of your last {Math.min(5, done.length)} dates left you feeling calm.</span></Link>
        ) : (
          <div className="card soft a-rise"><span className="t-label">{name ? `Welcome, ${name}` : 'Welcome'}</span>
            <span className="t-h3">This space is only yours</span>
            <span className="t-small">Write what you’re looking for, note how dates feel, and keep a journal. Nothing here is ever shared, even after you pair with someone.</span></div>)}
        <p className="t-label">What you’re looking for</p>
        {list.rows === null && !list.error ? <Skeleton h={80} /> : lf ? (
          <Link to="/dating/list" className="card" style={{ textDecoration: 'none', color: 'var(--text)' }}><span className="t-h3">{lf.my_values || 'Your values'}</span>
            <span className="t-small">{lf.non_negotiables.length} non-negotiable{lf.non_negotiables.length === 1 ? '' : 's'} · pace: {lf.pace}</span><span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: 14 }}>Review my list</span></Link>
        ) : <Row icon="target" title="Write your list" meta="Values, non-negotiables and pace. Two minutes." to="/dating/list" />}
        {ch === 'dating' && <>
          <p className="t-label">Recent</p>
          {dates.rows === null && !dates.error ? <Skeleton h={60} /> : !(dates.rows ?? []).length ? <p className="t-small">Dates you log show here, with how each one felt.</p> :
            dates.rows!.slice(0, 4).map(d => <Row key={d.id} icon="cal" title={`${d.who}`} meta={d.feel ? `${when(d.created_at)} · felt ${d.feel.toLowerCase()}${d.again ? ` · see again: ${d.again.toLowerCase()}` : ''}` : `${when(d.created_at)} · how did it go?`} to={`/dating/${d.id}`} right={<Chip tone={d.feel ? '' : 'brand'}>{d.feel ? 'Notes' : 'Debrief'}</Chip>} />)}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Link to="/dating/safety" className="card" style={{ textDecoration: 'none', color: 'var(--text)' }}><Icon name="shield" color="var(--accent)" /><span className="t-h3">Safety check-in</span><span className="t-small">Before a first date</span></Link>
            <Link to="/dating/where" className="card" style={{ textDecoration: 'none', color: 'var(--text)' }}><Icon name="word" color="var(--accent)" /><span className="t-h3">Where is this going?</span><span className="t-small">A clarity check</span></Link>
          </div></>}
        <Row icon="sun" title="Sunday reset" meta="Two minutes, once a week" to="/reset" />
        <Row icon="book" title="Playbook" meta="Quick reads and this week’s mission" to="/playbook" />
        <Row icon="map" title="Your chapters" meta="What opens next" to="/chapters" />
      </Body>
      <Bar>
        {ch === 'dating' ? <Btn to="/dating/new">Log a date</Btn> : <Btn to="/journal">Write in my journal</Btn>}
        {ch === 'dating' ? <Btn kind="link" to="/dating/official">It’s getting serious · Make it official</Btn> : <Btn kind="link" to="/chapters">Started seeing someone?</Btn>}
      </Bar>
    </Screen>
  )
}

/* ───────── my list ───────── */
export function LookingFor() {
  const nav = useNavigate()
  const t = useTable<any>('looking_for'); const lf = t.rows?.[0]
  const [v, setV] = useState(''); const [nn, setNn] = useState<string[]>(['', '', '']); const [pace, setPace] = useState('Steady'); const [rep, setRep] = useState('')
  useEffect(() => { if (lf) { setV(lf.my_values); setNn([...lf.non_negotiables, '', '', ''].slice(0, Math.max(3, lf.non_negotiables.length + 1))); setPace(lf.pace[0].toUpperCase() + lf.pace.slice(1)); setRep(lf.not_repeating) } }, [lf?.updated_at]) // eslint-disable-line
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <Top title="What I’m looking for" back="/dating" />
      <Body>
        <p className="t-body sec">Write it while you’re calm, so it’s there when you’re not. Only you see this.</p>
        <Field label="Values that matter to me" id="v"><textarea id="v" className="textarea" value={v} onChange={e => setV(e.target.value)} placeholder="Kind to strangers. Curious. Honest even when it’s awkward." /></Field>
        <Mic onText={addTo(setV)} />
        <div className="list" style={{ gap: 8 }}><p className="legend">My non-negotiables</p>
          {nn.map((x, i) => <input key={i} className="input" value={x} aria-label={`Non-negotiable ${i + 1}`} placeholder={['Wants a family someday', 'Doesn’t make me guess where I stand', 'Treats my friends well'][i] ?? 'Another one'}
            onChange={e => { const c = [...nn]; c[i] = e.target.value; if (i === c.length - 1 && e.target.value && c.length < 6) c.push(''); setNn(c) }} />)}</div>
        <Seg label="My pace" options={['Slow', 'Steady', 'Ready']} value={pace} onChange={setPace} />
        <Field label="What I’m not repeating" id="r" hint="Your accountant notices when a date brushes up against this."><textarea id="r" className="textarea" value={rep} onChange={e => setRep(e.target.value)} placeholder="Staying because the beginning felt good." /></Field>
        <p className="t-small">We’ll ask you to look at this again each month.</p>
        {error && <ErrorBox title="Your list didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('save_looking_for', { p: { my_values: v, non_negotiables: nn.map(x => x.trim()).filter(Boolean), pace: pace.toLowerCase(), not_repeating: rep } })) { toast('Saved. Only you can see it.'); nav('/dating') } }}>Save my list</Btn></Bar>
    </Screen>
  )
}

/* ───────── dates ───────── */
export function DateLog() {
  const nav = useNavigate(); const lf = useTable<any>('looking_for').rows?.[0]
  const [who, setWho] = useState(''); const [w, setW] = useState('Tonight'); const [safe, setSafe] = useState(true)
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <Top title="Before your date" back="/dating" />
      <Body>
        <Field label="Who" id="who" hint="A first name or a nickname is plenty. They didn’t sign up for this app."><input id="who" className="input" value={who} maxLength={40} onChange={e => setWho(e.target.value)} /></Field>
        <Seg label="When" options={['Tonight', 'This week', 'Later']} value={w} onChange={setW} />
        {lf && <div className="card soft a-in d3"><p className="t-label">A look at your list first</p>
          <p className="t-body" style={{ fontSize: 15 }}>{lf.non_negotiables[0] ? `${lf.non_negotiables[0]}.` : lf.my_values} Pace: {lf.pace}.</p>
          <p className="t-small">Go in curious. You don’t have to decide anything tonight.</p></div>}
        <Switch checked={safe} onChange={setSafe} label="Set a safety check-in" meta="Pick a friend and a time to check in by." />
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!who.trim()} onClick={async () => { const d = await run('log_date', { p_who: who, p_when: w.toLowerCase() }); if (d) { toast('Saved.'); nav(safe ? `/dating/safety?who=${encodeURIComponent(who)}` : '/dating') } }}>Save</Btn></Bar>
    </Screen>
  )
}

export function DateDebrief() {
  const { id } = useParams(); const nav = useNavigate()
  const t = useTable<any>('dates', { eq: { id } }); const d = t.rows?.[0]
  const [feel, setFeel] = useState<string>(); const [myself, setMyself] = useState<string>(); const [fit, setFit] = useState<string[]>([]); const [again, setAgain] = useState<string>(); const [notes, setNotes] = useState('')
  useEffect(() => { if (d) { setFeel(d.feel ?? undefined); setMyself(d.myself ?? undefined); setFit(d.fit ?? []); setAgain(d.again ?? undefined); setNotes(d.notes ?? '') } }, [d?.id]) // eslint-disable-line
  const { run, busy, error } = useAction()
  if (t.rows === null && !t.error) return <Screen><Top back="/dating" /><Body><Skeleton h={300} /></Body></Screen>
  if (!d) return <Screen><Top back="/dating" /><Body><ErrorBox title="That date isn’t in your notes">Go back to dating.</ErrorBox></Body></Screen>
  return (
    <Screen>
      <Top title={`After ${d.who}`} back="/dating" />
      <Body>
        <p className="t-body sec">A few quick ones while it’s fresh. Private to you.</p>
        <Seg label="How do you feel now?" options={['Calm', 'Unsure', 'Unsettled']} value={feel} onChange={setFeel} />
        <Seg label="Did you feel like yourself?" options={['Yes', 'Mostly', 'Not really']} value={myself} onChange={setMyself} />
        <div className="list" style={{ gap: 8 }}><p className="legend">Did they fit your list?</p>
          <div className="chips">{FIT.map(x => { const on = fit.includes(x); return <button key={x} className={`chip ${on ? 'accent' : ''}`} role="checkbox" aria-checked={on} style={{ minHeight: 44, padding: '0 14px', cursor: 'pointer', border: on ? '1.5px solid var(--accent)' : '1px solid var(--line)' }} onClick={() => setFit(on ? fit.filter(y => y !== x) : [...fit, x])}>{x}</button> })}</div></div>
        <Seg label="See them again?" options={['Yes', 'Maybe', 'No']} value={again} onChange={setAgain} />
        <Field label="Anything else" id="n"><textarea id="n" className="textarea" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
        <Mic onText={addTo(setNotes)} />
        {error && <ErrorBox title="Your notes didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!feel} onClick={async () => { if (await run('debrief_date', { p_id: d.id, p: { feel, myself, fit, again, notes } })) { toast('Saved. Only you can see it.'); nav('/dating/peace') } }}>Save my notes</Btn></Bar>
    </Screen>
  )
}

export function PeaceMonitor() {
  const dates = useTable<any>('dates', { order: 'created_at', desc: true, limit: 30 })
  const done = (dates.rows ?? []).filter(d => d.feel).reverse().slice(-8)
  const unsettled = done.filter(d => d.feel === 'Unsettled')
  const notMe = done.filter(d => d.myself === 'Not really').length
  const rushed = done.filter(d => (d.fit ?? []).includes('Rushed things'))
  return (
    <Screen>
      <Top title="Dating peace" back="/dating" />
      <Body>
        <p className="t-body sec">How dating has felt, date by date. Taller bars are calmer. No averages, no score.</p>
        {dates.rows === null && !dates.error ? <Skeleton h={160} /> : !done.length ? <Empty title="Nothing to show yet">After your next date, the debrief adds a bar here.</Empty> : (
          <div className="card a-in"><div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 110 }} role="img" aria-label={done.map(d => `${d.who}: ${d.feel}`).join(', ')}>
            {done.map(d => <span key={d.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <span className="a-grow" style={{ width: '100%', height: 14 + calmScore(d.feel) * 16, borderRadius: 8, background: calmScore(d.feel) >= 5 ? 'var(--accent)' : 'var(--raised)', border: '1px solid var(--line)' }} />
              <span className="t-small" style={{ fontSize: 11 }}>{new Date(d.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span></span>)}
          </div><p className="t-small">Calm after a date, from your own notes</p></div>)}
        {done.length > 0 && <><p className="t-label">What we noticed</p>
          {rushed.length > 0 && unsettled.some(u => rushed.includes(u)) && <div className="card"><p className="t-body" style={{ fontSize: 14 }}>The dates that felt rushed are the ones that left you unsettled.</p></div>}
          {notMe > 0 && <div className="card"><p className="t-body" style={{ fontSize: 14 }}>{notMe === 1 ? 'Once' : `${notMe} times`}, you didn’t feel like yourself. It’s worth noticing who you were with.</p></div>}
          {!unsettled.length && <div className="card"><p className="t-body" style={{ fontSize: 14 }}>None of your recent dates left you unsettled.</p></div>}
          <Owl>{unsettled.length ? 'Unsettled dates are information, not failure. Want to slow your pace for a couple of weeks?' : 'You seem steady. Your list is doing its job.'}</Owl></>}
      </Body>
      <Bar><Btn to="/dating">Back to dating</Btn><Btn kind="link" to="/journal">Write in my journal</Btn></Bar>
    </Screen>
  )
}

/* ───────── safety check-in ───────── */
export function SafetyCheck() {
  const nav = useNavigate()
  const t = useTable<any>('safety_checkins', { order: 'created_at', desc: true, limit: 1 })
  const active = t.rows?.find(c => c.status === 'active')
  const [contact, setContact] = useState(''); const [place, setPlace] = useState(''); const [time, setTime] = useState(() => { const d = new Date(Date.now() + 3 * 3600e3); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15 % 60); return d.toTimeString().slice(0, 5) })
  const { run, busy, error } = useAction()
  const due = (() => { const [h, m] = time.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); return d })()
  const smsPlan = (_c: string, p: string, d: Date) => `sms:?&body=${encodeURIComponent(`Heads up: I’m on a date at ${p}. If you don’t hear from me by ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}, please check on me.`)}`
  if (active) {
    const d = new Date(active.due_at); const late = d < new Date()
    return (
      <Screen>
        <Top title="Safety check-in" back="/dating" />
        <Body>
          <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
            <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>{late ? 'Past your check-in time' : 'Check-in is on'}</span>
            <span className="t-h2">Check in by {d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
            <span style={{ fontSize: 14, opacity: .9 }}>{active.contact_name} · {active.place}</span></div>
          <div className="card soft"><p className="t-body" style={{ fontSize: 14 }}>Automatic texts to {active.contact_name} switch on once LuvBank’s texting is approved. Until then, make sure {active.contact_name} has your plan.</p>
            <a className="btn btn-secondary" href={smsPlan(active.contact_name, active.place, d)}><Icon name="send" size={18} />Text {active.contact_name} my plan</a></div>
          {error && <ErrorBox>{error}</ErrorBox>}
        </Body>
        <Bar><Btn busy={busy} onClick={async () => { if (await run('end_checkin', { p_id: active.id, p_status: 'ok' })) { toast('Glad you’re OK. The details are deleted.'); nav('/dating') } }}>I’m OK · end the check-in</Btn>
          <Btn kind="link" busy={busy} onClick={async () => { await run('start_checkin', { p_contact: active.contact_name, p_place: active.place, p_due: new Date(d.getTime() + 30 * 60e3).toISOString() }); t.retry() }}>Add 30 minutes</Btn></Bar>
      </Screen>)
  }
  return (
    <Screen>
      <Top title="Safety check-in" back="/dating" />
      <Body>
        <p className="t-body sec">Pick a friend and a time. If you haven’t tapped “I’m OK” by then, your friend gets a text with where you said you’d be.</p>
        <Field label="Your safety contact" id="c" hint="Ask them first. They only ever see the place and time."><input id="c" className="input" value={contact} onChange={e => setContact(e.target.value)} placeholder="Priya" /></Field>
        <Field label="Where" id="p"><input id="p" className="input" value={place} onChange={e => setPlace(e.target.value)} placeholder="Lupe’s, Greenville Ave" /></Field>
        <Field label="Check in by" id="t"><input id="t" type="time" className="input" value={time} onChange={e => setTime(e.target.value)} /></Field>
        <div className="card soft"><p className="t-small" style={{ color: 'var(--text)' }}>Automatic texts start once LuvBank’s texting is approved. Until then, the next step lets you text your plan to your friend yourself.</p></div>
        <p className="t-small">When you end the check-in, the place and your friend’s name are deleted.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!contact.trim() || !place.trim()} onClick={async () => { if (await run('start_checkin', { p_contact: contact, p_place: place, p_due: due.toISOString() })) { t.retry(); location.href = smsPlan(contact, place, due) } }}>Start and text {contact.trim() || 'my friend'}</Btn></Bar>
    </Screen>
  )
}

/* ───────── journal ───────── */
export function Journal() {
  const t = useTable<any>('journal', { order: 'created_at', desc: true, limit: 40 })
  const [off, setOff] = useState(0); const p = prompt(off)
  const [w, setW] = useState(() => { try { return localStorage.getItem('lb-draft:journal') ?? '' } catch { return '' } })
  useEffect(() => { try { w ? localStorage.setItem('lb-draft:journal', w) : localStorage.removeItem('lb-draft:journal') } catch { /* fine */ } }, [w])
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <Top title="Journal" back />
      <Body>
        <div className="card soft a-in"><span className="t-label" style={{ color: 'var(--accent)' }}>Today’s prompt</span><span className="t-h3">{p}</span>
          <button className="btn btn-link" style={{ alignSelf: 'flex-start', width: 'auto', padding: 0, minHeight: 44 }} onClick={() => setOff(off + 1)}>Another prompt</button></div>
        <Field label="Write" id="j" hint="Private. Never shared, even after you pair."><textarea id="j" className="textarea" style={{ minHeight: 140 }} value={w} onChange={e => setW(e.target.value)} /></Field>
        <Mic onText={addTo(setW)} />
        {error && <ErrorBox title="Your entry didn’t save">Your words are still here. {error}</ErrorBox>}
        <p className="t-label" style={{ marginTop: 6 }}>Earlier</p>
        {t.rows === null && !t.error ? <Skeleton h={80} /> : !(t.rows ?? []).length ? <p className="t-small">Your entries show here, newest first.</p> :
          t.rows!.map(e => <div key={e.id} className="card"><span className="t-small">{new Date(e.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}{e.prompt ? ` · ${e.prompt}` : ''}</span><span className="t-body" style={{ fontSize: 15, whiteSpace: 'pre-wrap' }}>{e.body}</span></div>)}
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('add_journal', { p_prompt: p, p_body: w.trim() })) { setW(''); t.retry(); toast('Saved. Only you can see it.') } }}>Save</Btn></Bar>
    </Screen>
  )
}

/* ───────── where is this going ───────── */
export function WhereGoing() {
  const [a, setA] = useState<Record<string, string>>({})
  const qs = [['me', 'Do I know what I want from this?'], ['them', 'Do I know what they want?'], ['excl', 'Have we talked about being exclusive?']]
  const ask = 'I’m really enjoying this, and I’d like to know how you see it. No pressure for a perfect answer.'
  const unsure = Object.values(a).filter(x => x !== 'Yes').length
  return (
    <Screen>
      <Top title="Where is this going?" back="/dating" />
      <Body>
        <p className="t-body sec">For when you’ve been seeing someone a while and you’re not sure where you stand. Not knowing is hard. Asking is allowed.</p>
        {qs.map(([k, q]) => <Seg key={k} label={q} options={['Yes', 'Not yet', 'Not sure']} value={a[k]} onChange={v => setA({ ...a, [k]: v })} />)}
        <div className="card soft a-in d3"><span className="t-label" style={{ color: 'var(--accent)' }}>A way to ask</span><span className="t-body" style={{ fontSize: 15 }}>“{ask}”</span><span className="t-small">Clear, warm, and not an ultimatum.</span></div>
        {Object.keys(a).length === 3 && <Owl>{unsure >= 2 ? 'There’s a lot you don’t know yet. Clarity is a fair thing to want, and a fair thing to ask for.' : 'You know more than you think. If one thing’s open, that’s the one to ask about.'}</Owl>}
      </Body>
      <Bar><a className="btn btn-primary" href={`sms:?&body=${encodeURIComponent(ask)}`}>Text it</a><Btn kind="link" to="/playbook/where">Read the two-minute guide</Btn></Bar>
    </Screen>
  )
}

/* ───────── make it official ───────── */
export function MakeItOfficial() {
  const { me } = useApp(); const dates = useTable<any>('dates', { order: 'created_at', desc: true, limit: 1 })
  const who = dates.rows?.[0]?.who ?? 'them'
  return (
    <Screen>
      <Top back="/dating" />
      <Body>
        <div className="a-pop" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, padding: '10px 0' }}>
          <Avatar name={me?.profile?.name} size={84} /><span className="a-beat" style={{ color: 'var(--accent)' }}><Icon name="hands" size={30} /></span><Avatar name={who} size={84} tone="soft" /></div>
        <h1 className="t-h1 a-in d2">Ready to make it official?</h1>
        <p className="t-body sec">Invite {who} and LuvBank becomes yours together: one shared record, games for two, and the Vault for couples.</p>
        <div className="card a-in d3" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 6 }}>What happens</p>
          {[['They join with a code you send', 'Their choice'], ['You confirm it’s really them', 'Your yes'], ['Your dating notes and journal', 'Stay yours'], ['Your list', 'Stays yours'], ['The shared record', 'Starts fresh']].map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ color: 'var(--accent)' }}>{v}</b></div>)}</div>
        <Owl>Nothing from before carries over. You start this chapter side by side.</Owl>
      </Body>
      <Bar><Btn to="/invite">Send {who} an invite</Btn><Btn kind="link" to="/dating">Not yet</Btn></Bar>
    </Screen>
  )
}

/* ───────── weekly reset ───────── */
export function WeeklyReset() {
  const nav = useNavigate(); const { me } = useApp()
  const t = useTable<any>('weekly_resets', { eq: { week_of: week() } }); const r = t.rows?.[0]
  const [wk, setWk] = useState<string>(); const [en, setEn] = useState<string>(); const [proud, setProud] = useState(''); const [int, setInt] = useState(''); const [share, setShare] = useState(false)
  useEffect(() => { if (r) { setWk(r.week ?? undefined); setEn(r.energy ?? undefined); setProud(r.proud); setInt(r.intention); setShare(r.share_heavy) } }, [r?.created_at]) // eslint-disable-line
  const { run, busy, error } = useAction()
  const partner = me?.couple?.status === 'active' ? me?.partner?.name : null
  return (
    <Screen>
      <Top title="Sunday reset" back />
      <Body>
        <p className="t-body sec">Two minutes. Skip a week and nothing happens.</p>
        <Seg label="Your week" options={['Heavy', 'Okay', 'Good', 'Great']} value={wk} onChange={setWk} />
        <Seg label="Energy and sleep" options={['Low', 'Fine', 'Strong']} value={en} onChange={setEn} />
        <Field label="One thing you’re proud of" id="p"><textarea id="p" className="textarea" style={{ minHeight: 70 }} value={proud} onChange={e => setProud(e.target.value)} /></Field>
        <Field label="One intention for next week" id="i"><textarea id="i" className="textarea" style={{ minHeight: 70 }} value={int} onChange={e => setInt(e.target.value)} /></Field>
        {partner && wk === 'Heavy' && <Switch checked={share} onChange={setShare} label={`Let ${partner} know my week was heavy`} meta={`${partner} sees only “heavy week”, never your words.`} />}
        {error && <ErrorBox title="It didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!wk} onClick={async () => { if (await run('save_reset', { p: { week: wk, energy: en, proud, intention: int, share_heavy: share } })) { toast(wk === 'Heavy' ? 'Saved. Go gently this week.' : 'Saved. See you next Sunday.'); nav(-1) } }}>Done for the week</Btn></Bar>
    </Screen>
  )
}

/* ───────── next chapter ───────── */
export function NextChapter() {
  const t = useTable<any>('next_chapter'); const r = t.rows?.[0]
  const [step, setStep] = useState('Engaged'); const [ans, setAns] = useState<Record<string, string>>({}); const [fear, setFear] = useState('')
  useEffect(() => { if (r) { setStep(r.step); setAns(r.answers ?? {}); setFear(r.fear) } }, [r?.updated_at]) // eslint-disable-line
  const { run, busy, error } = useAction()
  const open = READINESS.filter(q => ans[q.key] && ans[q.key] !== 'Yes')
  const person = ans.person === 'Yes', stepNerves = ans.step && ans.step !== 'Yes'
  return (
    <Screen>
      <Top title="Next chapter" back="/chapters" />
      <Body>
        <p className="t-body sec">Thinking about a big step? Check in with yourself first. Private until you choose to share.</p>
        <div className="list" style={{ gap: 8 }}><p className="legend">The step</p><div className="chips">{STEPS.map(s => <button key={s} className={`chip ${step === s ? 'accent' : ''}`} role="radio" aria-checked={step === s} style={{ minHeight: 44, padding: '0 14px', cursor: 'pointer', border: step === s ? '1.5px solid var(--accent)' : '1px solid var(--line)' }} onClick={() => setStep(s)}>{s}</button>)}</div></div>
        {['Practical', 'Between us', 'Me'].map(g => <div key={g} className="list" style={{ gap: 12 }}><p className="t-label">{g}</p>
          {READINESS.filter(q => q.group === g).map(q => <Seg key={q.key} label={q.q} options={['Yes', 'Not yet', 'Not sure']} value={ans[q.key]} onChange={v => setAns({ ...ans, [q.key]: v })} />)}</div>)}
        <Field label="Name the fear" id="f" hint="Only you see this."><textarea id="f" className="textarea" value={fear} onChange={e => setFear(e.target.value)} placeholder="What if we turn into my parents?" /></Field>
        <Mic onText={addTo(setFear)} />
        {Object.keys(ans).length >= 4 && <Owl>{person && stepNerves ? 'Sure about the person and nervous about the step is very common. That’s usually nerves, not a warning.' : ans.person && ans.person !== 'Yes' ? 'Doubts about the person deserve more time than nerves about a step. Talking it through with someone you trust can help.' : open.length ? `The open ones: ${open.map(q => q.q.toLowerCase()).join('; ')}. Those are the talks to have.` : 'You’ve answered yes across the board. Nerves can still show up, and that’s fine.'}</Owl>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('save_next_chapter', { p: { step, answers: ans, fear } })) toast('Saved. Only you can see it.') }}>Save</Btn>
        {ans.money && ans.money !== 'Yes' && <Btn kind="link" to="/playbook/money">How to start the money talk</Btn>}
        {step === 'Engaged' && <Btn kind="link" to="/proposal">Planning a proposal?</Btn>}</Bar>
    </Screen>
  )
}

/* ───────── proposal planner ───────── */
export function ProposalPlanner() {
  const { me } = useApp(); const t = useTable<any>('proposal_plan'); const r = t.rows?.[0]
  const [done, setDone] = useState<string[]>([]); const [place, setPlace] = useState(''); const [notes, setNotes] = useState('')
  useEffect(() => { if (r) { setDone(r.done); setPlace(r.place); setNotes(r.notes) } }, [r?.updated_at]) // eslint-disable-line
  const { run, busy } = useAction()
  const save = (d = done) => run('save_proposal', { p: { done: d, place, notes } })
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top title="Proposal plan" back="/chapters" right={<Chip>Hidden</Chip>} />
      <Body>
        <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
          <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>Only you can see this</span>
          <span className="t-h2">{partner} never sees this plan</span>
          <span style={{ fontSize: 14, opacity: .9 }}>It doesn’t appear on Home, in the record or in notifications.</span></div>
        <div className="list">{PROPOSAL_ITEMS.map(([k, l]) => { const on = done.includes(k); return <Choice key={k} multi checked={on} title={l} onClick={() => { const d = on ? done.filter(x => x !== k) : [...done, k]; setDone(d); save(d) }} /> })}</div>
        <Field label="The place" id="pl"><input id="pl" className="input" value={place} onChange={e => setPlace(e.target.value)} onBlur={() => save()} placeholder="The overlook where we met" /></Field>
        <Field label="Notes" id="nt"><textarea id="nt" className="textarea" value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => save()} /></Field>
        <Row icon="book" title="Find a ring size without asking" meta="Playbook · two minutes" to="/playbook/ringsize" />
        <p className="t-small">No countdown and no nudges. This moves at your pace.</p>
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await save()) toast('Saved. Only you can see it.') }}>Save</Btn></Bar>
    </Screen>
  )
}

/* ───────── engaged ───────── */
export function EngagedUnlock() {
  const { me, reload } = useApp(); const nav = useNavigate(); const { run, busy, error } = useAction()
  const c = me?.couple; const partner = me?.partner?.name ?? 'your partner'
  const engaged = c?.chapter === 'engaged' || c?.chapter === 'married'
  const asked = c?.chapter_ask === 'engaged'; const iAsked = asked && c?.chapter_ask_by === me?.profile?.id
  if (c?.status !== 'active') return <Screen><Top back="/chapters" /><Body><Empty title="This opens for couples" action={<Btn to="/invite">Invite your partner</Btn>}>Pair with your partner first. Then you can mark a new chapter together.</Empty></Body></Screen>
  return (
    <Screen>
      <Top back="/chapters" />
      <Body>
        <span className="a-pop" style={{ width: 84, height: 84, borderRadius: 42, background: 'var(--brand)', display: 'grid', placeItems: 'center', color: 'var(--on-brand)', flex: 'none' }}><Icon name="ring" size={40} /></span>
        <h1 className="t-h1 a-in d2">{engaged ? 'A new chapter: engaged' : asked && !iAsked ? `${partner} says you got engaged` : 'Did you get engaged?'}</h1>
        <p className="t-body sec">{engaged ? 'You both said yes in the app too. These tools are now open in your Vault.' : iAsked ? `Waiting for ${partner} to say yes in the app too. Then these open for you both.` : 'When you both say yes here, these open in your Vault.'}</p>
        <div className="list">{ENGAGED_OPENS.map(([i, t, d], k) => <div key={t} className="row a-in" style={{ animationDelay: `${200 + k * 70}ms` }}><span className="well"><Icon name={i as IconName} /></span><span className="grow"><span className="t-h3">{t}</span><span className="t-small">{d}</span></span>{engaged && <Chip tone="accent">New</Chip>}</div>)}</div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        {engaged ? <Btn to="/vault">Open the Vault</Btn>
          : asked && !iAsked ? <><Btn busy={busy} onClick={async () => { if (await run('answer_chapter', { p_yes: true })) { await reload(); toast('Congratulations to you both.') } }}>Yes, we’re engaged</Btn><Btn kind="link" busy={busy} onClick={async () => { await run('answer_chapter', { p_yes: false }); await reload(); nav('/chapters') }}>Not yet</Btn></>
          : iAsked ? <Btn kind="secondary" to="/">Back home</Btn>
          : <Btn busy={busy} onClick={async () => { if (await run('ask_chapter', { p_chapter: 'engaged' })) { await reload(); toast(`Sent. It opens once ${partner} says yes.`) } }}>Yes, we got engaged</Btn>}
      </Bar>
    </Screen>
  )
}

/* ───────── playbook ───────── */
export function Playbook() {
  const ch = useChapter(); const m = mission(ch === 'engaged' || ch === 'married' ? 'together' : ch)
  const t = useTable<any>('missions_done', { eq: { week_of: week() } }); const done = t.rows?.[0]?.mission === m
  const { run, busy } = useAction()
  return (
    <Screen>
      <Top title="Playbook" back />
      <Body>
        <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
          <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>This week’s mission</span><span className="t-h2">{m}</span>
          {done ? <span style={{ fontSize: 14 }}>Done. A new one arrives Monday.</span>
            : <button className="btn" style={{ background: 'var(--accent)', color: 'var(--on-accent)', width: 'auto', alignSelf: 'flex-start', padding: '0 20px' }} disabled={busy} onClick={async () => { if (await run('done_mission', { p_mission: m })) { t.retry(); toast('Done. Nicely handled.') } }}>Done</button>}
        </div>
        <p className="t-label">Quick reads · under a minute</p>
        {PLAYBOOK.map(r => <Row key={r.id} className="a-in" icon="book" title={r.title} meta={r.meta} to={`/playbook/${r.id}`} />)}
      </Body>
      {ch !== 'single' && ch !== 'dating' && <Nav active="us" />}
    </Screen>
  )
}
export function PlaybookRead() {
  const { id } = useParams(); const r = PLAYBOOK.find(x => x.id === id)
  if (!r) return <Screen><Top back="/playbook" /><Body><ErrorBox title="That read isn’t here">Go back to the Playbook.</ErrorBox></Body></Screen>
  return (
    <Screen>
      <Top back="/playbook" />
      <Body>
        <p className="t-label">Playbook</p><h1 className="t-h1">{r.title}</h1>
        {r.body.map((b, i) => <div key={i} className="a-in" style={{ display: 'flex', gap: 12, animationDelay: `${i * 80}ms` }}><span className="rk-num" style={{ width: 28, height: 28 }}>{i + 1}</span><p className="t-body" style={{ fontSize: 16 }}>{b}</p></div>)}
        <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Try this</span><span className="t-body" style={{ fontSize: 15 }}>{r.try}</span></div>
      </Body>
      <Bar><Btn to="/playbook">Back to the Playbook</Btn></Bar>
    </Screen>
  )
}
