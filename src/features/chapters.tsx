import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useTable } from '../lib/app'
import { CONCIERGE_FOR_EVERYONE } from '../lib/flags'
import { CHAPTERS, ENGAGED_OPENS, MARRIED_OPENS, STYLES, FIT, prompt, STEPS, READINESS, PROPOSAL_ITEMS, PLAYBOOK, readsFor, mission, PATHS, isPersonal, type Chapter, type Style } from '../content/chapters'
import { QuickExitButton, CrisisCard } from './care'
import { riskIn, type Risk } from '../lib/crisis'
import { styled, type Tails } from '../content/accountants'
import { lockOn, resetNote } from './lock'
import { useSealedDraft } from '../lib/drafts'
import { KeyGate, usePersonalKey, useOpened } from './privatekey'
import { sealMine } from '../lib/personal'
import { Screen, Top, Body, Bar, Btn, Nav, Row, Field, ErrorBox, Icon, Chip, Skeleton, Empty, Choice, Choices, Switch, Character, Avatar, Steps, toast, type IconName } from '../ui/kit'

const week = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) }
export const weekOf = week

/** Where someone is: a couple's chapter wins; otherwise the path they chose. */
export function useChapter(): Chapter {
  const { me } = useApp()
  if (me?.couple?.status === 'active') return (me.couple.chapter ?? 'together') as Chapter
  const p = me?.profile?.start_path
  return p === 'dating' || p === 'again' ? 'dating' : p === 'single' ? 'single' : p === 'engaged' || p === 'married' ? p : 'together'
}

/** Quick exit and Settings, for the header of every private screen. */
export function PrivateTop({ title, back, settings = false }: { title?: string; back?: string | true; settings?: boolean }) {
  return <Top title={title} back={back} right={<span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><QuickExitButton />
    {settings && <Link to="/settings" className="icon-btn" aria-label="Settings and log out"><Icon name="gear" /></Link>}</span>} />
}

/** One reading of "dating peace", shared by the home card and the peace screen. Newest first. */
export const dlabel = (d: any) => { if (planned(d)) return d.plan_when === 'tonight' ? 'Tonight' : `Planned · ${d.plan_when}`; const x = dayOf(d)
  const days = Math.round((new Date(new Date().toDateString()).getTime() - new Date(x.toDateString()).getTime()) / 864e5)
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? x.toLocaleDateString([], { weekday: 'long' }) : x.toLocaleDateString([], { day: 'numeric', month: 'short' }) }
/** The day a date happened. on_date may arrive as 'YYYY-MM-DD', a full timestamp or a Date, depending on the driver.
 *  A date planned for later and debriefed afterwards counts from the debrief. */
export const dayOf = (d: any) => {
  const o = d.on_date
  if (o) { const s = o instanceof Date ? o.toISOString().slice(0, 10) : String(o).slice(0, 10); const x = new Date(s + 'T12:00:00'); if (!Number.isNaN(x.getTime())) return x }
  if (d.debriefed_at && d.plan_when && d.plan_when !== 'tonight') return new Date(d.debriefed_at)
  return new Date(d.created_at)
}
const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()
const planned = (d: any) => !d.feel && (d.plan_when === 'this week' || d.plan_when === 'later' || (d.plan_when === 'tonight' && isToday(d.created_at)))
export function peace(rows: any[] | null | undefined) {
  const done = (rows ?? []).filter(d => d.feel).sort((a, b) => dayOf(b).getTime() - dayOf(a).getTime())
  const recent = done.slice(0, 5); const n = recent.length
  // A date whose notes suggest you weren't safe is never counted as calm, whatever was tapped.
  const unsafe = done.slice(0, 8).filter(d => riskIn(d.notes))
  const risk: Risk = (unsafe.find(d => riskIn(d.notes) === 'harm') ? 'harm' : unsafe.length ? 'self' : null)
  const calm = recent.filter(d => d.feel === 'Calm' && !riskIn(d.notes)).length
  const crossed = done.slice(0, 8).flatMap(d => Object.entries(d.list_check ?? {}).filter(([, v]) => v === 'crossed').map(([k]) => ({ who: d.who, item: k, id: d.id })))
  const headline = n === 0 ? null : unsafe.length ? (risk === 'harm' ? `Your date with ${unsafe[0].who} didn’t sound safe` : 'Something you wrote sounded heavy') : crossed.length ? `Something on your list was crossed` : n === 1 ? `First debrief: ${recent[0].feel.toLowerCase()}` : calm >= Math.ceil(n / 2) ? 'Mostly calm lately' : 'A bit unsettled lately'
  const calmLine = n === 1 ? 'One date so far. Patterns show after two.' : `${calm} of your last ${n} dates left you feeling calm.`
  const line = n === 0 ? '' : unsafe.length ? 'Help is there if you want it. Tap for help lines.' : crossed.length ? `“${crossed[0].item}” was crossed with ${crossed[0].who}.` : calmLine
  return { done, recent, n, calm, crossed, headline, line, pattern: done.length >= 2, unsafe, risk }
}

function Seg<T extends string>({ options, value, onChange, label }: { options: T[]; value: T | null | undefined; onChange: (v: T) => void; label: string }) {
  return <div className="list" style={{ gap: 8 }}><p className="legend" aria-hidden="true">{label}</p>
    <div className="seg" role="radiogroup" aria-label={label} onKeyDown={e => {
      const i = options.indexOf(value as T), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
      if (!d) return; e.preventDefault(); const n = options[(Math.max(i, 0) + d + options.length) % options.length]; onChange(n)
      ;(e.currentTarget.querySelectorAll('button')[options.indexOf(n)] as HTMLButtonElement)?.focus()
    }}>{options.map(o => <button key={o} role="radio" aria-checked={value === o} tabIndex={value === o || (!value && o === options[0]) ? 0 : -1} onClick={() => onChange(o)}>{o}</button>)}</div></div>
}

/** Dictation where the phone supports it. Many people will say what they'd never type. */
export function Mic({ onText }: { onText: (t: string) => void }) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  const [on, setOn] = useState(false); const r = useRef<any>(null)
  useEffect(() => { const stop = () => r.current?.stop(); window.addEventListener('lb:mic-stop', stop); return () => { window.removeEventListener('lb:mic-stop', stop); stop() } }, [])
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

function Owl({ label = 'privately', children, tails }: { label?: string; children: React.ReactNode; tails?: Tails }) {
  const { me } = useApp()
  if (tails && typeof children === 'string') children = styled(children, me?.profile?.talk_style as Style | undefined, tails)
  return <div className="card soft a-in d4" style={{ flexDirection: 'row', alignItems: 'center' }}><Character who={me?.profile?.accountant ?? 'owl'} size={48} />
    <span><span className="t-label" style={{ color: 'var(--accent)', display: 'block' }}>{label}</span><span style={{ fontSize: '0.875rem' }}>{children}</span></span></div>
}

/** Couple tools (games, the Vault, gift ideas) on a personal path: say so plainly instead of talking to a partner who isn't there. */
export function ForCouples({ children }: { children: React.ReactNode }) {
  const { me } = useApp()
  if (me?.couple?.status === 'active' || !isPersonal(me?.profile?.start_path)) return <>{children}</>
  return <Screen><PrivateTop back="/dating" /><Body><Empty title="This part is for couples" action={<Btn to="/dating">Back to my space</Btn>}>It’s made for two people, so it opens once you pair with someone. Everything in your space stays yours.</Empty></Body></Screen>
}

/** Dating tools for someone on the Single path: point to changing path instead. */
export function ForDating({ children }: { children: React.ReactNode }) {
  const ch = useChapter()
  if (ch !== 'single') return <>{children}</>
  return <Screen><PrivateTop back="/dating" /><Body><Empty title="This is for dating" action={<Btn to="/settings/path">Change where you are</Btn>}>Date notes and check-ins open when you set where you are to Dating. Everything you’ve written stays.</Empty></Body></Screen>
}

/* ───────── chapter map ───────── */
export function ChapterMap() {
  const ch = useChapter(); const { me } = useApp()
  const idx = CHAPTERS.findIndex(c => c.key === ch)
  const ask = me?.couple?.chapter_ask
  const free = isPersonal(me?.profile?.start_path) && me?.couple?.status !== 'active'
  return (
    <Screen>
      {isPersonal(me?.profile?.start_path) && me?.couple?.status !== 'active' ? <PrivateTop title="Your chapters" back="/dating" /> : <Top title="Your chapters" back="/" />}
      <Body>
        <p className="t-body sec">{isPersonal(me?.profile?.start_path) && me?.couple?.status !== 'active' ? 'Not a ladder. Stay where you are as long as you like, or move any direction. Each chapter just opens different tools.' : 'LuvBank grows with you. Each chapter opens new tools, the way a bank opens new accounts as your life changes. Nothing is ever taken away.'}</p>
        {ask && me?.couple?.chapter_ask_by !== me?.profile?.id && <Link to={`/chapters/${ask}`} className="card a-pop" style={{ textDecoration: 'none', color: 'var(--on-brand)', background: 'var(--brand)', borderColor: 'var(--brand)' }}>
          <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>{me?.partner?.name} marked a new chapter</span><span className="t-h2">Say yes to {ask}?</span></Link>}
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {CHAPTERS.map((c, i) => {
            const state = free ? (i === idx ? 'now' : 'next') : i < idx ? 'done' : i === idx ? 'now' : 'next'
            return (
              <li key={c.key} className="a-in" style={{ display: 'flex', gap: 14, animationDelay: `${i * 70}ms` }}>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 24, flex: 'none' }}>
                  <span className={state === 'now' ? 'a-pulse' : ''} style={{ width: 22, height: 22, borderRadius: 11, boxSizing: 'border-box', background: state === 'done' ? 'var(--accent)' : 'var(--bg)', border: `${state === 'now' ? 3 : 2}px solid ${state === 'next' ? 'var(--line)' : 'var(--accent)'}` }} />
                  {!free && i < CHAPTERS.length - 1 && <span style={{ flex: 1, width: 2, minHeight: 30, background: state === 'done' ? 'var(--accent)' : 'var(--line)' }} />}
                </span>
                <span style={{ flex: 1, paddingBottom: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}><span className="t-h3" style={{ color: state === 'next' ? 'var(--sec)' : 'var(--text)' }}>{c.name}</span>
                    {state === 'now' ? <Chip tone="brand">You are here</Chip> : state === 'done' ? <Chip>Opened</Chip> : null}</span>
                  <span className="t-small">{c.desc}</span>
                </span>
              </li>)
          })}
        </ol>
        {me?.couple?.status !== 'active' && <Row icon="map" title={`Where you are: ${PATHS.find(x => x.value === me?.profile?.start_path)?.title ?? CHAPTERS.find(x => x.key === me?.profile?.start_path)?.name ?? 'Not set'}`} meta="Change it any time. Nothing you wrote is lost." to="/settings/path" />}
        <Owl>Each chapter keeps its own history. What you wrote while single or dating stays yours.</Owl>
      </Body>
      <Bar>
        {ch === 'together' && <Btn to="/chapters/engaged">We got engaged</Btn>}
        {(ch === 'together' || ch === 'engaged') && <Btn kind={ch === 'together' ? 'secondary' : 'primary'} to="/chapters/married">We got married</Btn>}
        {(ch === 'together' || ch === 'engaged') && <Btn kind="link" to="/next-chapter">Thinking about a big step</Btn>}
        {(ch === 'single' || ch === 'dating') && <Btn to="/dating">Go to {ch === 'dating' ? 'dating' : 'my space'}</Btn>}
      </Bar>
    </Screen>
  )
}

/* ───────── change where you are ───────── */
export function PathPick() {
  const { me, reload } = useApp(); const nav = useNavigate(); const { run, busy, error } = useAction()
  const cur = me?.profile?.start_path ?? null
  const COUPLE = ['together', 'engaged', 'married']
  const [v, setV] = useState<string | null>(cur && COUPLE.includes(cur) ? 'couple' : cur)
  const [kind, setKind] = useState<string | null>(cur && COUPLE.includes(cur) ? cur : null)
  const paired = me?.couple?.status === 'active'
  if (paired) return <Screen><Top back title="Where you are" /><Body><Empty title="You’re paired" action={<Btn to="/chapters">Your chapters</Btn>}>As a couple, a new chapter is something you both say yes to.</Empty></Body></Screen>
  const pick = v === 'couple' ? kind : v
  return (
    <Screen>
      <PrivateTop back="/settings" title="Where you are" />
      <Body>
        <p className="t-body sec">Life moves. Change this whenever it does. Everything you wrote stays exactly as it is.</p>
        <Choices value={v} onChange={setV} legend="Where you are now" options={[
          ...PATHS.slice(0, 3),
          { value: 'couple', title: 'We’re a couple', meta: 'We’ll both be on LuvBank and share one record. Then say whether you’re dating, engaged or married.' },
          PATHS[3],
          { value: 'rebuilding', title: 'Rebuilding us', meta: 'We’re a couple going slower after something hard, with more room for repair.' },
        ]} />
        {v === 'couple' && <Choices value={kind} onChange={setKind} legend="What kind of couple are you?" options={[
          { value: 'together', title: 'Together', meta: 'Dating or committed, and not engaged or married.' },
          { value: 'engaged', title: 'Engaged', meta: 'Everything in Together, plus premarital talks, the money talk, vows in private and wedding planning.' },
          { value: 'married', title: 'Married', meta: 'Everything in Engaged, plus anniversary rituals.' },
        ]} />}
        {(v === 'couple' || v === 'rebuilding') && <p className="t-small">The shared record opens once your partner joins. You can invite them from Home.</p>}
        <p className="t-small">Only you see which one you picked.</p>
        {error && <ErrorBox title="That didn’t change">{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!pick || pick === cur} onClick={async () => {
        if (await run('set_path', { p_path: pick })) { await reload(); toast('Updated. Everything you wrote is still here.'); nav(isPersonal(pick) ? '/dating' : pick === 'solo' ? '/solo' : '/') }
      }}>Save</Btn></Bar>
    </Screen>
  )
}

/* ───────── talk style ───────── */
export function StyleStep({ onDone, back, cta = 'Continue', step, quick, title }: { onDone: () => void; back?: string; cta?: string; step?: [number, number]; quick?: boolean; title?: string }) {
  const { me, reload } = useApp(); const { run, busy, error } = useAction()
  const [v, setV] = useState<Style>((me?.profile?.talk_style as Style) ?? 'practical')
  return (
    <Screen>
      {quick && isPersonal(me?.profile?.start_path) ? <PrivateTop back={back} title={title} /> : <Top back={back} title={title} />}
      {step && <Steps step={step[0]} of={step[1]} />}
      <Body>
        {title ? <h2 className="t-h1 a-in d1" style={{ marginTop: 12 }}>How should LuvBank talk to you?</h2> : <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>How should LuvBank talk to you?</h1>}
        <p className="t-body sec">Pick the one that sounds like you. Your accountant writes to you this way, and it helps us suggest one who fits. Change it any time.</p>
        <Choices value={v} onChange={setV} options={STYLES} legend="Style" />
        <div className="card soft"><span className="t-h3">Prefer talking to typing?</span><span className="t-small">Where your phone supports it, you can tap “Say it instead” anywhere you write.</span></div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('set_style', { p_style: v }) !== null) { await reload(); onDone() } }}>{cta}</Btn></Bar>
    </Screen>
  )
}
export function StyleSettings() { const nav = useNavigate(); return <StyleStep back="/settings" quick title="How LuvBank talks to you" cta="Save" onDone={() => { toast('Saved.'); nav('/settings') }} /> }

/* ───────── dating home ───────── */
const calmScore = (f?: string) => f === 'Calm' ? 5 : f === 'Unsure' ? 3 : f === 'Unsettled' ? 1 : 0
const clock = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
export function DatingHome() {
  const { me } = useApp(); const ch = useChapter()
  const list = useTable<any>('looking_for')
  const dates = useTable<any>('dates', { order: 'created_at', desc: true, limit: 20 })
  const check = useTable<any>('safety_checkins', { order: 'created_at', desc: true, limit: 1 }).rows?.find(c => c.status === 'active')
  const lf = list.rows?.[0]
  const pc = peace(dates.rows)
  const all_ = [...(dates.rows ?? [])].sort((a, b) => dayOf(b).getTime() - dayOf(a).getTime())
  const upcoming = all_.filter(planned); const recent = all_.filter(d => !planned(d))
  const [all, setAll] = useState(false)
  const name = me?.profile?.name
  const again = me?.profile?.start_path === 'again'
  const resetDone = !!useTable<any>('weekly_resets', { eq: { week_of: week() } }).rows?.length
  return (
    <Screen>
      <PrivateTop title={ch === 'dating' ? 'Dating' : 'Your space'} settings />
      <Body>
        {resetNote() && !lockOn() && <Link to="/settings/lock" className="card soft" role="alert" style={{ textDecoration: 'none', color: 'var(--text)' }}><span className="t-h3">Your app lock was reset and is off</span><span className="t-small" style={{ color: 'var(--text)' }}>A reset finished on {new Date(resetNote()!).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. If that wasn’t you, set a new code now.</span><span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.875rem' }}>Set a new code</span></Link>}
        {check && <Link to="/dating/safety" className="card a-pop" style={{ textDecoration: 'none', color: 'var(--on-brand)', background: 'var(--brand)', borderColor: 'var(--brand)', flexDirection: 'row', alignItems: 'center' }}>
          <Icon name="shield" /><span style={{ flex: 1 }}><span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8, display: 'block' }}>Check-in is on</span>
            <span className="t-h3" aria-live="polite">{new Date(check.due_at) < new Date() ? 'Past your time. Tap to check in.' : `Check in with ${check.contact_name} by ${clock(new Date(check.due_at))}`}</span>
            {(() => { try { const w = JSON.parse(localStorage.getItem('lb-checkin-who') ?? '{}')[check.id]; return w ? <span style={{ display: 'block', fontSize: '0.875rem', opacity: .9 }}>Date with {w}</span> : null } catch { return null } })()}</span></Link>}
        {pc.headline ? (
          <Link to="/dating/peace" className="card a-rise" style={{ textDecoration: 'none', color: 'var(--on-brand)', background: 'var(--brand)', borderColor: 'var(--brand)' }}>
            <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>Your dating peace</span>
            <span className="t-h2">{pc.headline}</span>
            <span style={{ fontSize: '0.875rem', opacity: .9 }}>{pc.line}</span></Link>
        ) : (
          <div className="card soft a-rise"><span className="t-label">{name ? `Welcome, ${name}` : 'Welcome'}</span>
            <span className="t-h3">This space is only yours</span>
            <span className="t-small">{again ? 'Starting again takes the time it takes. Write what you want now, note how dates feel, and keep a journal. ' : ch === 'dating' ? 'Write what you’re looking for, note how dates feel, and keep a journal. ' : 'Write what matters to you, keep a journal, and check in with yourself on Sundays. '}Nothing here is ever shared.</span></div>)}
        <h2 className="t-label">{ch === 'dating' ? 'What you’re looking for' : 'What matters to you'}</h2>
        {list.rows === null && !list.error ? <Skeleton h={80} /> : lf ? (
          <Link to="/dating/list" className="card" style={{ textDecoration: 'none', color: 'var(--text)' }}><span className="t-h3">{lf.my_values || 'Your values'}</span>
            <span className="t-small">{ch === 'dating' ? `${lf.non_negotiables.length} non-negotiable${lf.non_negotiables.length === 1 ? '' : 's'} · pace: ${lf.pace}` : (lf.non_negotiables.length ? `${lf.non_negotiables.length} thing${lf.non_negotiables.length === 1 ? '' : 's'} you won’t settle for` : 'Add what you won’t settle for')}</span><span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.875rem' }}>Review my list</span></Link>
        ) : <Row icon="target" title="Write your list" meta={ch === 'dating' ? 'Values, non-negotiables and pace. Two minutes.' : 'What matters to you. Two minutes.'} to="/dating/list" />}
        {ch === 'dating' && <>
          {upcoming.length > 0 && <><h2 className="t-label">Coming up</h2>
            {upcoming.map(d => <Row key={d.id} icon="cal" title={d.who} meta={`${d.plan_when === 'tonight' ? 'Tonight' : d.plan_when === 'this week' ? 'This week' : 'Later'} · debrief after it happens`} to={`/dating/${d.id}`} />)}</>}
          <h2 className="t-label">Recent</h2>
          {dates.rows === null && !dates.error ? <Skeleton h={60} /> : !recent.length ? <p className="t-small">Dates you’ve been on show here, with how each one felt.</p> :
            (all ? recent : recent.slice(0, 4)).map(d => <Row key={d.id} icon="cal" title={`${d.who}`} meta={d.feel ? `${dlabel(d)} · felt ${d.feel.toLowerCase()}${d.again ? ` · see again: ${d.again.toLowerCase()}` : ''}` : planned(d) ? `${dlabel(d)} · debrief after it happens` : `${dlabel(d)} · how did it go?`} to={`/dating/${d.id}`} right={<Chip tone={d.feel || planned(d) ? '' : 'brand'}>{d.feel ? 'Notes' : planned(d) ? 'Planned' : 'Debrief'}</Chip>} />)}
          {recent.length > 4 && <button className="btn btn-link" style={{ width: 'auto', alignSelf: 'flex-start', minHeight: 44, padding: 0 }} aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${recent.length} dates`}</button>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Link to="/dating/safety" className="card" style={{ textDecoration: 'none', color: 'var(--text)' }}><Icon name="shield" color="var(--accent)" /><span className="t-h3">Safety check-in</span><span className="t-small">Before a first date</span></Link>
            <Link to="/dating/where" className="card" style={{ textDecoration: 'none', color: 'var(--text)' }}><Icon name="word" color="var(--accent)" /><span className="t-h3">Where is this going?</span><span className="t-small">A clarity check</span></Link>
          </div></>}
        {ch === 'dating' && <Row icon="word" title="Journal" meta="Private. Never shared." to="/journal" />}
        <Row icon="sun" title="Sunday reset" meta={resetDone ? 'Done this week' : 'Two minutes, once a week'} to="/reset" />
        <Row icon="book" title="Playbook" meta="Quick reads and this week’s mission" to="/playbook" />
        <Row icon="map" title="Your chapters" meta="Where you are, and what opens next" to="/chapters" />
        {CONCIERGE_FOR_EVERYONE && <Row icon="star" title="LuvVault" meta="The Concierge is here while we test" to="/vault" right={<Chip>Testing</Chip>} />}
        <Row icon="gear" title="Settings" meta="Privacy, app lock, log out" to="/settings" />
      </Body>
      <Bar>
        {ch === 'dating' ? <Btn to="/dating/new">Log a date</Btn> : <Btn to="/journal">Write in my journal</Btn>}
        {ch === 'dating' ? <Btn kind="link" to="/dating/official">It’s getting serious · Make it official</Btn> : <Btn kind="link" to="/settings/path">Change where you are</Btn>}
      </Bar>
    </Screen>
  )
}

/* ───────── my list ───────── */
export function LookingFor() {
  const nav = useNavigate(); const ch = useChapter(); const single = ch === 'single'
  const t = useTable<any>('looking_for'); const lf = t.rows?.[0]
  const [v, setV] = useState(''); const [nn, setNn] = useState<string[]>(['', '', '']); const [pace, setPace] = useState('Steady'); const [rep, setRep] = useState('')
  useEffect(() => { if (lf) { setV(lf.my_values); setNn([...lf.non_negotiables, '', '', ''].slice(0, Math.max(3, lf.non_negotiables.length + 1))); setPace(lf.pace[0].toUpperCase() + lf.pace.slice(1)); setRep(lf.not_repeating) } }, [lf?.updated_at]) // eslint-disable-line
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <PrivateTop title={single ? 'What matters to me' : 'What I’m looking for'} back="/dating" />
      <Body>
        <p className="t-body sec">Write it while you’re calm, so it’s there when you’re not. Only you see this.</p>
        <Field label="Values that matter to me" id="v"><textarea id="v" className="textarea" autoComplete="off" autoCorrect="off" value={v} onChange={e => setV(e.target.value)} placeholder="Kind to strangers. Curious. Honest even when it’s awkward." /></Field>
        <Mic onText={addTo(setV)} />
        <div className="list" style={{ gap: 8 }}><p className="legend">{single ? 'What I won’t settle for' : 'My non-negotiables'}</p>
          {nn.map((x, i) => <input key={i} className="input" autoComplete="off" autoCorrect="off" value={x} aria-label={`Non-negotiable ${i + 1}`} placeholder={(single ? ['People that don’t keep their word', 'Never having time for the things I love', 'Being talked down to'] : ['Honest about what they want', 'Doesn’t make me guess where I stand', 'Treats my friends well'])[i] ?? 'Another one'}
            onChange={e => { const c = [...nn]; c[i] = e.target.value; if (i === c.length - 1 && e.target.value && c.length < 6) c.push(''); setNn(c) }} />)}</div>
        {!single && <Seg label="My pace" options={['Slow', 'Steady', 'Ready']} value={pace} onChange={setPace} />}
        <Field label={single ? 'A habit I’m leaving behind' : 'What I’m not repeating'} id="r" hint={single ? 'Only you see this.' : 'Only you see this. Your date debriefs can check against it.'}><textarea id="r" className="textarea" autoComplete="off" autoCorrect="off" value={rep} onChange={e => setRep(e.target.value)} placeholder={single ? 'Saying yes to everything and running on empty.' : 'Staying because the beginning felt good.'} /></Field>
        <CrisisCard risk={riskIn(v) ?? riskIn(rep) ?? nn.map(riskIn).find(Boolean) ?? null} />
        <p className="t-small">We’ll ask you to look at this again each month.</p>
        {error && <ErrorBox title="Your list didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('save_looking_for', { p: { my_values: v, non_negotiables: nn.map(x => x.trim()).filter(Boolean), pace: pace.toLowerCase(), not_repeating: rep } })) { toast('Saved. Only you can see it.'); nav('/dating') } }}>Save my list</Btn></Bar>
    </Screen>
  )
}

/* ───────── dates ───────── */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function DateLog() {
  const nav = useNavigate(); const lf = useTable<any>('looking_for').rows?.[0]
  const [who, setWho] = useState(''); const [w, setW] = useState('Tonight'); const [on, setOn] = useState(today()); const [safe, setSafeRaw] = useState(true); const [touched, setTouched] = useState(false)
  const setSafe = (v: boolean) => { setTouched(true); setSafeRaw(v) }
  useEffect(() => { if (!touched) setSafeRaw(w === 'Tonight') }, [w]) // eslint-disable-line
  const past = w === 'Already happened'
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <PrivateTop title={past ? 'Log a date' : 'Before your date'} back="/dating" />
      <Body>
        <Field label="Who" id="who" hint="A first name or a nickname is plenty. They didn’t sign up for this app."><input id="who" className="input" autoComplete="off" autoCorrect="off" value={who} maxLength={40} onChange={e => setWho(e.target.value)} /></Field>
        <Seg label="When" options={['Tonight', 'This week', 'Later', 'Already happened']} value={w} onChange={setW} />
        {past && <Field label="Which day" id="on" hint={on > today() ? <span role="alert">That day hasn’t happened yet. Pick today or earlier.</span> : undefined}><input id="on" type="date" className="input" autoComplete="off" autoCorrect="off" value={on} max={today()} aria-invalid={on > today()} onChange={e => setOn(e.target.value)} /></Field>}
        {!past && lf && <div className="card soft a-in d3"><p className="t-label">A look at your list first</p>
          <p className="t-body" style={{ fontSize: '0.9375rem' }}>{lf.non_negotiables[0] ? `${lf.non_negotiables[0]}.` : lf.my_values} Pace: {lf.pace}.</p>
          <p className="t-small">{w === 'Tonight' ? 'Go in curious. You don’t have to decide anything tonight.' : 'Go in curious. You don’t have to decide anything on the night.'}</p></div>}
        {!past && <Switch checked={safe} onChange={setSafe} label="Set a safety check-in" meta={w === 'Tonight' ? 'Pick a friend and a time, and text them your plan.' : 'You can also set it on the day, from Dating.'} />}
        {error && <ErrorBox title="It didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!who.trim() || (past && (!on || on > today()))} onClick={async () => {
        const d = await run('log_date', past ? { p_who: who, p_when: 'past', p_on: on } : { p_who: who, p_when: w.toLowerCase() })
        if (d) { toast('Saved.'); nav(past ? `/dating/${(d as any).id}` : safe ? `/dating/safety?who=${encodeURIComponent(who)}` : '/dating') }
      }}>{past ? 'Save and write how it went' : 'Save'}</Btn></Bar>
    </Screen>
  )
}

export function DateDebrief() {
  const { id } = useParams(); const nav = useNavigate()
  const t = useTable<any>('dates', { eq: { id } }); const d = t.rows?.[0]
  const nn: string[] = useTable<any>('looking_for').rows?.[0]?.non_negotiables ?? []
  const [feel, setFeel] = useState<string>(); const [myself, setMyself] = useState<string>(); const [fit, setFit] = useState<string[]>([]); const [again, setAgain] = useState<string>(); const [notes, setNotes] = useState('')
  const [check, setCheck] = useState<Record<string, string>>({}); const [confirmDel, setConfirmDel] = useState(false)
  useEffect(() => { if (d) { setFeel(d.feel ?? undefined); setMyself(d.myself ?? undefined); setFit(d.fit ?? []); setAgain(d.again ?? undefined); setNotes(d.notes ?? ''); setCheck(d.list_check ?? {}) } }, [d?.id]) // eslint-disable-line
  const { run, busy, error } = useAction()
  const LBL: Record<string, string> = { met: 'Met it', crossed: 'Crossed it', unsure: 'Not sure' }
  const del = useAction()
  if (t.rows === null && !t.error) return <Screen><Top back="/dating" /><Body><Skeleton h={300} /></Body></Screen>
  if (!d) return <Screen><Top back="/dating" /><Body><ErrorBox title="That date isn’t in your notes">Go back to dating.</ErrorBox></Body></Screen>
  return (
    <Screen>
      <PrivateTop title={planned(d) ? `Your date with ${d.who}` : `After ${d.who}`} back="/dating" />
      <Body>
        {planned(d) && <div className="card soft"><p className="t-small" style={{ color: 'var(--text)' }}>{d.plan_when === 'tonight' ? 'This date is tonight.' : `This date is planned for ${d.plan_when}.`} Come back after it happens, or write now if it already did.</p>
          <Link to={`/dating/safety?who=${encodeURIComponent(d.who)}`} style={{ color: 'var(--accent)', fontWeight: 600, minHeight: 44, display: 'flex', alignItems: 'center' }}>Set a safety check-in for this date</Link></div>}
        <p className="t-body sec">{d.feel ? 'Your notes on this date. Change anything. Private to you.' : 'A few quick ones while it’s fresh. Private to you.'}</p>
        <Seg label="How do you feel now?" options={['Calm', 'Unsure', 'Unsettled']} value={feel} onChange={setFeel} />
        <Seg label="Did you feel like yourself?" options={['Yes', 'Mostly', 'Not really']} value={myself} onChange={setMyself} />
        {nn.length > 0 ? <div className="list" style={{ gap: 14 }}><p className="t-label">Your non-negotiables</p>
          {nn.map(x => <Seg key={x} label={x} options={['Met it', 'Crossed it', 'Not sure']} value={LBL[check[x]]} onChange={v => setCheck({ ...check, [x]: v === 'Met it' ? 'met' : v === 'Crossed it' ? 'crossed' : 'unsure' })} />)}</div>
          : <Row icon="target" title="Add your non-negotiables" meta="Then each debrief checks this date against them." to="/dating/list" />}
        <div className="list" style={{ gap: 8 }}><p className="legend" id="fit-l">Anything else you noticed?</p>
          <div className="chips" role="group" aria-labelledby="fit-l">{FIT.map(x => { const on = fit.includes(x); return <button key={x} className="chip" role="checkbox" aria-checked={on} style={{ textTransform: 'none', minHeight: 44, padding: '0 14px', cursor: 'pointer', border: on ? '1.5px solid var(--accent)' : '1px solid var(--line)' }} onClick={() => setFit(on ? fit.filter(y => y !== x) : [...fit, x])}>{x}</button> })}</div></div>
        <Seg label="See them again?" options={['Yes', 'Maybe', 'No']} value={again} onChange={setAgain} />
        <Field label="Anything else" id="n"><textarea id="n" className="textarea" autoComplete="off" autoCorrect="off" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
        <Mic onText={addTo(setNotes)} />
        <CrisisCard risk={riskIn(notes)} />
        {error && <ErrorBox title="Your notes didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!feel} onClick={async () => { if (await run('debrief_date', { p_id: d.id, p: { feel, myself, fit, again, notes, list_check: check } })) { toast('Saved. Only you can see it.'); if (!riskIn(notes)) nav('/dating/peace') } }}>Save my notes</Btn>
        <Btn kind="link" busy={del.busy} onClick={async () => { if (!confirmDel) { setConfirmDel(true); return } if (await del.run('delete_date', { p_id: d.id })) { toast('Deleted for good.'); nav('/dating') } }}>{confirmDel ? `Tap again to delete ${d.who} for good` : 'Delete this date'}</Btn></Bar>
    </Screen>
  )
}

export function PeaceMonitor() {
  const dates = useTable<any>('dates', { order: 'created_at', desc: true, limit: 30 })
  const pc = peace(dates.rows)
  const done = pc.done.slice(0, 8).reverse()
  const unsettled = done.filter(d => d.feel === 'Unsettled')
  const notMe = done.filter(d => d.myself === 'Not really').length
  const rushed = done.filter(d => (d.fit ?? []).includes('Rushed things'))
  const ini = (w: string) => (w.trim()[0] ?? '?').toUpperCase()
  return (
    <Screen>
      <PrivateTop title="Dating peace" back="/dating" />
      <Body>
        <p className="t-body sec">How dating has felt, date by date. Taller bars are calmer. No averages, no score.</p>
        {dates.rows === null && !dates.error ? <Skeleton h={160} /> : !done.length ? <Empty title="Nothing to show yet">After your next date, the debrief adds a bar here.</Empty> : (
          <div className="card a-in"><div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 128 }} role="img" aria-label={done.map(d => `${d.who}, ${dlabel(d)}: ${d.feel}`).join('. ')}>
            {done.map(d => <span key={d.id} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span className="a-grow" style={{ width: '100%', height: 14 + calmScore(d.feel) * 16, borderRadius: 8, background: calmScore(d.feel) >= 5 ? 'var(--accent)' : 'var(--raised)', border: '1px solid var(--line)' }} />
              <span style={{ fontSize: '0.8125rem', fontWeight: 700 }}>{ini(d.who)}</span>
              <span className="t-small" style={{ fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>{dayOf(d).toLocaleDateString([], { month: 'numeric', day: 'numeric' })}</span></span>)}
          </div><p className="t-small">{pc.n ? (pc.n === 1 ? 'One date so far. Patterns show after two.' : `${pc.calm} of your last ${pc.n} dates left you feeling calm.`) : 'Calm after a date, from your own notes'}</p></div>)}
        <CrisisCard risk={pc.risk} />
        {pc.crossed.length > 0 && <div className="card a-in" style={{ borderColor: 'var(--accent)' }}><span className="t-label" style={{ color: 'var(--accent)' }}>From your list</span>
          {pc.crossed.slice(0, 3).map(c => <Link key={c.id + c.item} to={`/dating/${c.id}`} style={{ color: 'var(--text)', fontSize: '0.875rem', minHeight: 44, display: 'flex', alignItems: 'center' }}>With {c.who}, “{c.item}” was crossed.</Link>)}
          <span className="t-small">{pc.crossed.length === 1 ? 'You wrote that one down for a reason. It counts more than how the date felt.' : 'You wrote these down for a reason. They count more than how a date felt.'}</span></div>}
        {done.length > 0 && <><p className="t-label">What we noticed</p>
          {!pc.pattern ? <div className="card"><p className="t-body" style={{ fontSize: '0.875rem' }}>One date isn’t a pattern. After your next debrief, this starts to show what’s repeating.</p></div> : <>
            {rushed.length > 0 && unsettled.some(u => rushed.includes(u)) && <div className="card"><p className="t-body" style={{ fontSize: '0.875rem' }}>The dates that felt rushed are the ones that left you unsettled.</p></div>}
            {notMe > 0 && <div className="card"><p className="t-body" style={{ fontSize: '0.875rem' }}>{notMe === 1 ? 'Once' : `${notMe} times`}, you didn’t feel like yourself. It’s worth noticing who you were with.</p></div>}
            {!unsettled.length && <div className="card"><p className="t-body" style={{ fontSize: '0.875rem' }}>None of your recent dates left you unsettled.</p></div>}</>}
          {pc.risk ? <Owl>{pc.risk === 'harm' ? 'You deserve to feel safe. That matters more than any list or any pace. If it helps, tell someone you trust what happened.' : 'That sounded heavy. You don’t have to carry it alone, and you don’t have to decide anything about dating today.'}</Owl>
            : pc.crossed.length ? <Owl tails={{ practical: 'Before your next date with them, reread it.', reflective: 'What made you write those down in the first place?', encouraging: 'Holding to it is how you look after yourself.' }}>Trust the list you wrote when you were calm.</Owl>
            : unsettled.length ? <Owl tails={{ practical: 'Try one date a week for the next two weeks.', reflective: 'What do the unsettled ones have in common?', encouraging: 'Noticing it now is a good sign.' }}>Unsettled dates are information, not failure. Want to slow your pace for a couple of weeks?</Owl>
            : pc.pattern ? <Owl tails={{ practical: 'Keep debriefing within a day.', reflective: 'What’s helping you stay steady?', encouraging: 'This is what looking after yourself looks like.' }}>You seem steady. Your list is doing its job.</Owl>
            : <Owl tails={{ practical: 'Write the next debrief the same night.', reflective: 'What do you want to notice next time?', encouraging: 'You’ve started. That’s the hardest part.' }}>Good start. Keep debriefing while it’s fresh.</Owl>}</>}
      </Body>
      <Bar><Btn to="/dating">Back to dating</Btn><Btn kind="link" to="/journal">Write in my journal</Btn></Bar>
    </Screen>
  )
}

/* ───────── safety check-in ───────── */
// Honest for now: LuvBank never contacts the friend. The person texts their plan from their own phone.
const sms = (body: string) => `sms:?&body=${encodeURIComponent(body)}`
export function SafetyCheck() {
  const t = useTable<any>('safety_checkins', { order: 'created_at', desc: true, limit: 1 })
  const active = t.rows?.find(c => c.status === 'active')
  const [contact, setContact] = useState(''); const [place, setPlace] = useState(''); const [time, setTime] = useState(() => { if (new Date().getHours() < 17) return '22:00'; const d = new Date(Date.now() + 3 * 3600e3); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15 % 60); return d.toTimeString().slice(0, 5) })
  const [ended, setEnded] = useState<string | null>(null); const [moved, setMoved] = useState<Date | null>(null)
  const { run, busy, error } = useAction()
  const pick = (() => {
    const [h, m] = time.split(':').map(Number); if (Number.isNaN(h)) return null
    const d = new Date(); d.setHours(h, m, 0, 0); let tomorrow = false
    if (d <= new Date()) { d.setDate(d.getDate() + 1); tomorrow = true }
    return { d, tomorrow, passed: tomorrow && d.getTime() - Date.now() > 12 * 3600e3 }
  })()
  // The date's name belongs to one check-in: given by the link that started it, stored against that check-in, cleared when it ends.
  const qWho = new URLSearchParams(useLocation().search).get('who')
  const whoFor = (id?: string) => { try { return id ? JSON.parse(localStorage.getItem('lb-checkin-who') ?? '{}')[id] ?? null : null } catch { return null } }
  const setWhoFor = (id: string, v: string | null) => { try { const m = JSON.parse(localStorage.getItem('lb-checkin-who') ?? '{}'); if (v) m[id] = v; else delete m[id]; localStorage.setItem('lb-checkin-who', JSON.stringify(m)) } catch { /* fine */ } }
  const [typedWho, setTypedWho] = useState('')
  const who = active ? whoFor(active.id) : (qWho ?? (typedWho.trim() || null))
  const plan = (p: string, d: Date) => `Heads up: I’m on a date${who ? ` with ${who}` : ''} at ${p}. I’ll text you by ${clock(d)}. If you don’t hear from me, please check on me.`
  const [, tick] = useState(0); useEffect(() => { const i = setInterval(() => tick(x => x + 1), 30_000); return () => clearInterval(i) }, [])
  if (ended) return (
    <Screen>
      <PrivateTop title="Safety check-in" back="/dating" />
      <Body>
        <span className="well a-pop" style={{ width: 64, height: 64, borderRadius: 20 }}><Icon name="shield" size={30} /></span>
        <h2 className="t-h1 a-in d2">Glad you’re OK</h2>
        <p className="t-body sec">The place and {ended}’s name are deleted. {ended} is still waiting to hear from you, so let them know.</p>
      </Body>
      <Bar><a className="btn btn-primary" href={sms('I’m OK. Thanks for being my check-in.')}><Icon name="send" size={18} />Text {ended} I’m OK</a><Btn kind="link" to="/dating">Done</Btn></Bar>
    </Screen>)
  if (active) {
    const d = new Date(active.due_at); const late = d < new Date()
    return (
      <Screen>
        <PrivateTop title="Safety check-in" back="/dating" />
        <Body>
          {qWho && qWho !== who && <div className="card soft" role="note"><p className="t-small" style={{ color: 'var(--text)' }}>You already have a check-in on{who ? ` for your date with ${who}` : ''}. End it first to start one for {qWho}.</p></div>}
          <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
            <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>{late ? 'Past your check-in time' : 'Check-in is on'}</span>
            <span className="t-h2">Check in with {active.contact_name} by {clock(d)}</span>
            <span style={{ fontSize: '0.875rem', opacity: .9 }}>{active.place}{who ? ` · with ${who}` : ''}</span></div>
          {late && <div className="card a-pop" role="alert"><span className="t-h3">Your time has passed</span><span className="t-small" style={{ color: 'var(--text)' }}>If you’re OK, end the check-in and text {active.contact_name}. If you need longer, add 30 minutes and text the new time.</span>
            <span className="t-small" style={{ color: 'var(--text)' }}>Not safe? <a href="tel:911" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, minWidth: 44, padding: '0 6px', lineHeight: '44px' }}>Call 911</a></span></div>}
          <div className="card soft"><p className="t-body" style={{ fontSize: '0.875rem' }}>LuvBank doesn’t contact {active.contact_name}. {active.contact_name} knows your plan from your text, so remember to text them when you’re done.</p>
            {!late && <a className="btn btn-secondary" href={sms(plan(active.place, d))}><Icon name="send" size={18} />Text {active.contact_name} my plan again</a>}</div>
          {moved && <div className="card a-pop"><span className="t-h3">New time: {clock(moved)}</span><span className="t-small" role="alert">{active.contact_name} still has the old time.</span>
            <a className="btn btn-primary" href={sms(`Running a bit later. I’ll text you by ${clock(moved)} instead.`)}><Icon name="send" size={18} />Text {active.contact_name} the new time</a></div>}
          {error && <ErrorBox>{error}</ErrorBox>}
        </Body>
        <Bar><Btn busy={busy} onClick={async () => { const n = active.contact_name; if (await run('end_checkin', { p_id: active.id, p_status: 'ok' })) { setWhoFor(active.id, null); t.retry(); setEnded(n) } }}>I’m OK · end the check-in</Btn>
          <Btn kind="link" busy={busy} onClick={async () => { const nd = new Date(Math.max(d.getTime(), Date.now()) + 30 * 60e3); const w = whoFor(active.id); const r: any = await run('start_checkin', { p_contact: active.contact_name, p_place: active.place, p_due: nd.toISOString() }); if (r) { if (r.id && w) setWhoFor(r.id, w); setWhoFor(active.id, null); setMoved(nd); t.retry() } }}>Add 30 minutes</Btn></Bar>
      </Screen>)
  }
  return (
    <Screen>
      <PrivateTop title="Safety check-in" back="/dating" />
      <Body>
        <p className="t-body sec">Pick a friend and a time, then text them your plan from your phone. If you go quiet past that time, they know to check on you.</p>
        <div className="card soft"><p className="t-small" style={{ color: 'var(--text)' }}>LuvBank doesn’t text your friend. You send the plan yourself in the next step, so your friend always has it.</p></div>
        <Field label="Your safety contact" id="c" hint="Ask them first. They only see what you text them."><input id="c" className="input" autoComplete="off" autoCorrect="off" value={contact} onChange={e => setContact(e.target.value)} placeholder="Priya" /></Field>
        {qWho ? <p className="t-small">Your text will say you’re meeting {qWho}.</p>
          : <Field label="Who you’re meeting (optional)" id="wm" hint="A first name is enough. It goes in your text, so your friend knows who you’re with."><input id="wm" className="input" autoComplete="off" autoCorrect="off" value={typedWho} maxLength={40} onChange={e => setTypedWho(e.target.value)} /></Field>}
        <Field label="Where" id="p"><input id="p" className="input" autoComplete="off" autoCorrect="off" value={place} onChange={e => setPlace(e.target.value)} placeholder="Lupe’s, Greenville Ave" /></Field>
        <Field label="Check in by" id="t" hint={pick && !pick.passed ? `${pick.tomorrow ? 'Tomorrow' : 'Today'} at ${clock(pick.d)}` : undefined}><input id="t" type="time" aria-invalid={!!pick?.passed} className="input" autoComplete="off" autoCorrect="off" value={time} onChange={e => setTime(e.target.value)} /></Field>
        {pick?.passed && <div className="card soft" role="alert"><p className="t-h3">That’s more than 12 hours away</p><p className="t-small" style={{ color: 'var(--text)' }}>Pick a time in the next 12 hours. After midnight is fine. For a date tomorrow, set the check-in on the day.</p></div>}
        <p className="t-small">When you end the check-in, the place and your friend’s name are deleted.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!contact.trim() || !place.trim() || !pick || pick.passed} onClick={async () => { if (pick) { const r: any = await run('start_checkin', { p_contact: contact, p_place: place, p_due: pick.d.toISOString() }); if (r) { if (r.id && who) setWhoFor(r.id, who); t.retry(); location.href = sms(plan(place, pick.d)) } } }}>Start and text {contact.trim() || 'my friend'}</Btn></Bar>
    </Screen>
  )
}

/* ───────── journal ───────── */
export function Journal() {
  const t = useTable<any>('journal', { order: 'created_at', desc: true, limit: 40 })
  const k = usePersonalKey(); const rows = useOpened(t.rows, 'body', k.uid, k.state === 'ready')
  const [off, setOff] = useState(0); const p = prompt(off); const [delId, setDelId] = useState<string | null>(null); const [kept, setKept] = useState<Risk>(null)
  const [w, setW] = useSealedDraft('journal')
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <PrivateTop title="Journal" back />
      <Body>
        <KeyGate>
        <div className="card soft a-in"><span className="t-label" style={{ color: 'var(--accent)' }}>Today’s prompt</span><span className="t-h3">{p}</span>
          <button className="btn btn-link" style={{ alignSelf: 'flex-start', width: 'auto', padding: 0, minHeight: 44 }} onClick={() => setOff(off + 1)}>Another prompt</button></div>
        <Field label="Write" id="j" hint="Private. Never shared."><textarea id="j" className="textarea" autoComplete="off" autoCorrect="off" style={{ minHeight: 140 }} value={w} onChange={e => setW(e.target.value)} /></Field>
        <Mic onText={addTo(setW)} />
        <CrisisCard risk={riskIn(w) ?? kept} />
        {error && <ErrorBox title="Your entry didn’t save">Your words are still here. {error}</ErrorBox>}
        {!riskIn(w) && !kept && <CrisisCard risk={(rows ?? []).slice(0, 5).map(e => riskIn(e.body)).find(Boolean) ?? null} />}
        <p className="t-label" style={{ marginTop: 6 }}>Earlier</p>
        {rows === null && !t.error ? <Skeleton h={80} /> : !(rows ?? []).length ? <p className="t-small">Your entries show here, newest first.</p> :
          rows!.map(e => <div key={e.id} className="card"><span className="t-small">{new Date(e.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}{e.prompt ? ` · ${e.prompt}` : ''}</span><span className="t-body" style={{ fontSize: '0.9375rem', whiteSpace: 'pre-wrap' }}>{e.locked ? 'Locked with an earlier recovery code.' : e.body}</span>
            <button className="btn btn-link" aria-label={delId === e.id ? 'Tap again to delete this entry for good' : `Delete the entry from ${new Date(e.created_at).toLocaleDateString([], { month: 'long', day: 'numeric' })} that starts “${String(e.body).slice(0, 30)}”`} style={{ width: 'auto', alignSelf: 'flex-start', minHeight: 44, padding: 0 }} onClick={async () => { if (delId !== e.id) { setDelId(e.id); return } if (await run('delete_journal', { p_id: e.id })) { setDelId(null); t.retry(); toast('Deleted for good.') } }}>{delId === e.id ? 'Tap again to delete for good' : 'Delete'}</button></div>)}
        </KeyGate>
      </Body>
      {k.state === 'ready' && <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('add_journal', { p_prompt: p, p_body: await sealMine(k.uid, w.trim()) })) { setKept(riskIn(w)); setW(''); t.retry(); toast('Saved. Only you can see it.') } }}>Save</Btn></Bar>}
    </Screen>
  )
}

/* ───────── where is this going ───────── */
export function WhereGoing() {
  // Kept for the session, so reading the guide and coming back doesn't lose the answers.
  const [a, setARaw] = useState<Record<string, string>>(() => { try { return JSON.parse(sessionStorage.getItem('lb-where') ?? '{}') } catch { return {} } })
  const setA = (x: Record<string, string>) => { setARaw(x); try { sessionStorage.setItem('lb-where', JSON.stringify(x)) } catch { /* fine */ } }
  const qs = [['me', 'Do I know what I want from this?'], ['them', 'Do I know what they want?'], ['excl', 'Have we talked about being exclusive?']]
  const ask = 'I’m really enjoying this, and I’d like to know how you see it. No pressure for a perfect answer.'
  const unsure = Object.values(a).filter(x => x !== 'Yes').length
  return (
    <Screen>
      <PrivateTop title="Where is this going?" back="/dating" />
      <Body>
        <p className="t-body sec">For when you’ve been seeing someone a while and you’re not sure where you stand. Not knowing is hard. Asking is allowed.</p>
        {qs.map(([k, q]) => <Seg key={k} label={q} options={['Yes', 'Not yet', 'Not sure']} value={a[k]} onChange={v => setA({ ...a, [k]: v })} />)}
        <div className="card soft a-in d3"><span className="t-label" style={{ color: 'var(--accent)' }}>A way to ask</span><span className="t-body" style={{ fontSize: '0.9375rem' }}>“{ask}”</span><span className="t-small">Clear, warm, and not an ultimatum.</span></div>
        {Object.keys(a).length === 3 && <Owl tails={{ practical: 'Pick the one you most need to know and ask it this week.', reflective: 'Which answer would change what you do next?', encouraging: 'Asking is allowed, and you can do it kindly.' }}>{unsure >= 2 ? 'There’s a lot you don’t know yet. Clarity is a fair thing to want, and a fair thing to ask for.' : 'You know more than you think. If one thing’s open, that’s the one to ask about.'}</Owl>}
      </Body>
      <Bar><a className="btn btn-primary" href={`sms:?&body=${encodeURIComponent(ask)}`}>Text it</a><Link className="btn btn-link" to="/playbook/where" state={{ from: '/dating/where' }}>Read the two-minute guide</Link></Bar>
    </Screen>
  )
}

/* ───────── make it official ───────── */
export function MakeItOfficial() {
  const { me } = useApp(); const dates = useTable<any>('dates', { order: 'created_at', desc: true, limit: 30 })
  // Only suggest someone you said you'd see again, and whose date didn't cross your list.
  // Never suggest someone you said no to, who crossed your list, or whose notes suggest you weren't safe with them.
  const unsafe = new Set((dates.rows ?? []).filter((d: any) => riskIn(d.notes) === 'harm').map((d: any) => d.who))
  const ok = (d: any) => !!d.feel && d.again !== 'No' && !Object.values(d.list_check ?? {}).includes('crossed') && !unsafe.has(d.who)
  const names = [...new Set([...(dates.rows ?? [])].filter(ok).sort((a, b) => (b.again === 'Yes' ? 1 : 0) - (a.again === 'Yes' ? 1 : 0) || dayOf(b).getTime() - dayOf(a).getTime()).map(d => d.who as string))]
  const [chosen, setChosen] = useState<string | null>(null)
  const pickName = chosen && chosen !== 'Someone else' ? chosen : null; const best = pickName ? { who: pickName } : null
  const who = best?.who ?? 'them'
  return (
    <Screen>
      <PrivateTop back="/dating" />
      <Body>
        <div className="a-pop" aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, padding: '10px 0' }}>
          <Avatar name={me?.profile?.name} size={84} />{best && <><span className="a-beat" style={{ color: 'var(--accent)' }}><Icon name="hands" size={30} /></span><Avatar name={who} size={84} tone="soft" /></>}</div>
        {best && <p className="t-small center">You and {who}</p>}
        <h1 className="t-h1 a-in d2">Ready to make it official?</h1>
        {names.length > 0 && <div className="list" style={{ gap: 8 }}><p className="legend" id="who-l">Who with?</p><div className="chips" role="radiogroup" aria-labelledby="who-l" onKeyDown={e => {
          const opts = [...names.slice(0, 6), 'Someone else']; const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
          if (!d) return; e.preventDefault(); const j = (Math.max(opts.indexOf(chosen ?? ''), 0) + d + opts.length) % opts.length; setChosen(opts[j]); (e.currentTarget.querySelectorAll('[role="radio"]')[j] as HTMLElement)?.focus()
        }}>{[...names.slice(0, 6), 'Someone else'].map(n => <button key={n} className="chip" role="radio" aria-checked={chosen === n} tabIndex={(chosen ?? names[0]) === n ? 0 : -1} style={{ textTransform: 'none', minHeight: 44, padding: '0 14px', cursor: 'pointer', border: chosen === n ? '1.5px solid var(--accent)' : '1px solid var(--line)' }} onClick={() => setChosen(n)}>{n}</button>)}</div></div>}
        <p className="t-body sec">Invite {best ? who : 'the person you’re seeing'} and LuvBank becomes yours together: one shared record, games for two, and the Vault for couples.</p>
        <div className="card a-in d3" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 6 }}>What happens</p>
          {[['They join with a code you send', 'Their choice'], ['You confirm it’s really them', 'Your yes'], ['Your dating notes and journal', 'Stay yours'], ['Your list', 'Stays yours'], ['The shared record', 'Starts fresh']].map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ color: 'var(--accent)' }}>{v}</b></div>)}</div>
        <Owl>Nothing from before carries over. You start this chapter side by side.</Owl>
      </Body>
      <Bar><Btn to="/invite" disabled={names.length > 0 && !chosen}>{best ? `Send ${who} an invite` : names.length > 0 && !chosen ? 'Pick who first' : 'Send an invite'}</Btn><Btn kind="link" to="/dating">Not yet</Btn></Bar>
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
  const home = isPersonal(me?.profile?.start_path) && !partner ? '/dating' : '/'
  return (
    <Screen>
      {home === '/dating' ? <PrivateTop title="Sunday reset" back={home} /> : <Top title="Sunday reset" back={home} />}
      <Body>
        <p className="t-body sec">{r ? 'Done this week. Change anything you like.' : 'Two minutes. Skip a week and nothing happens.'}</p>
        <Seg label="Your week" options={['Heavy', 'Okay', 'Good', 'Great']} value={wk} onChange={setWk} />
        <Seg label="Energy and sleep" options={['Low', 'Fine', 'Strong']} value={en} onChange={setEn} />
        <Field label="One thing you’re proud of" id="p"><textarea id="p" className="textarea" autoComplete="off" autoCorrect="off" style={{ minHeight: 70 }} value={proud} onChange={e => setProud(e.target.value)} /></Field>
        <Field label="One intention for next week" id="i"><textarea id="i" className="textarea" autoComplete="off" autoCorrect="off" style={{ minHeight: 70 }} value={int} onChange={e => setInt(e.target.value)} /></Field>
        <CrisisCard risk={riskIn(`${proud} ${int}`)} />
        {partner && wk === 'Heavy' && <Switch checked={share} onChange={setShare} label={`Let ${partner} know my week was heavy`} meta={`${partner} sees only “heavy week”, never your words.`} />}
        {error && <ErrorBox title="It didn’t save">Your words are still here. {error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!wk} onClick={async () => { if (await run('save_reset', { p: { week: wk, energy: en, proud, intention: int, share_heavy: share } })) { toast(wk === 'Heavy' ? 'Saved. Go gently this week.' : 'Saved. See you next Sunday.'); nav(home) } }}>{r ? 'Save changes' : 'Done for the week'}</Btn></Bar>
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
        <Field label="Name the fear" id="f" hint="Only you see this."><textarea id="f" className="textarea" autoComplete="off" autoCorrect="off" value={fear} onChange={e => setFear(e.target.value)} placeholder="What if we turn into my parents?" /></Field>
        <Mic onText={addTo(setFear)} />
        {Object.keys(ans).length >= 4 && <Owl tails={{ practical: 'Pick one open question and talk it through this week.', reflective: 'What would make you feel ready, not just sure?', encouraging: 'Thinking it through like this is already a good sign.' }}>{person && stepNerves ? 'Sure about the person and nervous about the step is very common. That’s usually nerves, not a warning.' : ans.person && ans.person !== 'Yes' ? 'Doubts about the person deserve more time than nerves about a step. Talking it through with someone you trust can help.' : open.length ? `The open ones: ${open.map(q => q.q.toLowerCase()).join('; ')}. Those are the talks to have.` : 'You’ve answered yes across the board. Nerves can still show up, and that’s fine.'}</Owl>}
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
          <span style={{ fontSize: '0.875rem', opacity: .9 }}>It doesn’t appear on Home, in the record or in notifications.</span></div>
        <div className="list">{PROPOSAL_ITEMS.map(([k, l]) => { const on = done.includes(k); return <Choice key={k} multi checked={on} title={l} onClick={() => { const d = on ? done.filter(x => x !== k) : [...done, k]; setDone(d); save(d) }} /> })}</div>
        <Field label="The place" id="pl"><input id="pl" className="input" autoComplete="off" autoCorrect="off" value={place} onChange={e => setPlace(e.target.value)} onBlur={() => save()} placeholder="The overlook where we met" /></Field>
        <Field label="Notes" id="nt"><textarea id="nt" className="textarea" autoComplete="off" autoCorrect="off" value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => save()} /></Field>
        <Row icon="book" title="Find a ring size without asking" meta="Playbook · two minutes" to="/playbook/ringsize" />
        <p className="t-small">No countdown and no nudges. This moves at your pace.</p>
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await save()) toast('Saved. Only you can see it.') }}>Save</Btn></Bar>
    </Screen>
  )
}

/* ───────── engaged / married ───────── */
const RANKS = { together: 0, engaged: 1, married: 2 } as const
export function EngagedUnlock() { return <ChapterUnlock which="engaged" /> }
export function MarriedUnlock() { return <ChapterUnlock which="married" /> }
function ChapterUnlock({ which }: { which: 'engaged' | 'married' }) {
  const { me, reload } = useApp(); const nav = useNavigate(); const { run, busy, error } = useAction()
  const c = me?.couple; const partner = me?.partner?.name ?? 'your partner'
  const there = RANKS[(c?.chapter ?? 'together') as keyof typeof RANKS] >= RANKS[which]
  const asked = c?.chapter_ask === which; const iAsked = asked && c?.chapter_ask_by === me?.profile?.id
  const opens = which === 'engaged' ? ENGAGED_OPENS : MARRIED_OPENS
  const word = which === 'engaged' ? 'engaged' : 'married'
  if (c?.status !== 'active') return <Screen><Top back="/chapters" /><Body><Empty title="This opens for couples" action={<Btn to="/invite">Invite your partner</Btn>}>Pair with your partner first. Then you can mark a new chapter together.</Empty></Body></Screen>
  return (
    <Screen>
      <Top back="/chapters" />
      <Body>
        <span className="a-pop" style={{ width: 84, height: 84, borderRadius: 42, background: 'var(--brand)', display: 'grid', placeItems: 'center', color: 'var(--on-brand)', flex: 'none' }}><Icon name={which === 'engaged' ? 'ring' : 'star'} size={40} /></span>
        <h1 className="t-h1 a-in d2">{there ? `A new chapter: ${word}` : asked && !iAsked ? `${partner} says you’re ${word}` : which === 'engaged' ? 'Did you get engaged?' : 'Are you married?'}</h1>
        <p className="t-body sec">{there ? 'You both said yes in the app too. These tools are now open in your Vault.' : iAsked ? `Waiting for ${partner} to say yes in the app too. Then these open for you both.` : 'When you both say yes here, these open in your Vault.'}</p>
        <div className="list">{opens.map(([i, t, d], k) => <div key={t} className="row a-in" style={{ animationDelay: `${200 + k * 70}ms` }}><span className="well"><Icon name={i as IconName} /></span><span className="grow"><span className="t-h3">{t}</span><span className="t-small">{d}</span></span>{there && <Chip tone="accent">New</Chip>}</div>)}</div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        {there ? <Btn to="/vault">Open the Vault</Btn>
          : asked && !iAsked ? <><Btn busy={busy} onClick={async () => { if (await run('answer_chapter', { p_yes: true })) { await reload(); toast('Congratulations to you both.') } }}>Yes, we’re {word}</Btn><Btn kind="link" busy={busy} onClick={async () => { await run('answer_chapter', { p_yes: false }); await reload(); nav('/chapters') }}>Not yet</Btn></>
          : iAsked ? <Btn kind="secondary" to="/">Back home</Btn>
          : <Btn busy={busy} onClick={async () => { if (await run('ask_chapter', { p_chapter: which })) { await reload(); toast(`Sent. It opens once ${partner} says yes.`) } }}>{which === 'engaged' ? 'Yes, we got engaged' : 'Yes, we’re married'}</Btn>}
      </Bar>
    </Screen>
  )
}

/* ───────── playbook ───────── */
export function Playbook() {
  const { me } = useApp(); const ch = useChapter(); const m = mission(ch === 'engaged' || ch === 'married' ? 'together' : ch)
  const personal = ch === 'single' || ch === 'dating'
  const reads = readsFor(ch, me?.profile?.start_path)
  const t = useTable<any>('missions_done', { eq: { week_of: week() } }); const [justDone, setJustDone] = useState(false); const done = justDone || t.rows?.[0]?.mission === m
  const { run, busy } = useAction()
  return (
    <Screen>
      {personal ? <PrivateTop title="Playbook" back="/dating" /> : <Top title="Playbook" back="/" />}
      <Body>
        <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
          <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>This week’s mission</span><span className="t-h2">{m}</span>
          {done ? <span style={{ fontSize: '0.875rem' }}>Done. A new one arrives Monday.</span>
            : <button className="btn" style={{ background: 'var(--on-brand)', color: 'var(--brand)', width: 'auto', alignSelf: 'flex-start', padding: '0 20px' }} disabled={busy} onClick={async () => { if (await run('done_mission', { p_mission: m })) { setJustDone(true); t.retry(); toast('Done. Nicely handled.') } }}>Done</button>}
        </div>
        <p className="t-label">Quick reads · under a minute</p>
        {reads.map(r => <Row key={r.id} className="a-in" icon="book" title={r.title} meta={r.meta} to={`/playbook/${r.id}`} />)}
      </Body>
      {!personal && <Nav active="us" />}
    </Screen>
  )
}
export function PlaybookRead() {
  const { id } = useParams(); const r = PLAYBOOK.find(x => x.id === id)
  const from = (useLocation().state as any)?.from ?? '/playbook'
  const { me } = useApp(); const priv = isPersonal(me?.profile?.start_path) && me?.couple?.status !== 'active'
  if (!r) return <Screen>{priv ? <PrivateTop back="/playbook" /> : <Top back="/playbook" />}<Body><Empty title="That read isn’t here" action={<Btn to="/playbook">Back to the Playbook</Btn>}>It may have moved. The Playbook has the current reads.</Empty></Body></Screen>
  return (
    <Screen>
      {priv ? <PrivateTop back={from} /> : <Top back={from} />}
      <Body>
        <p className="t-label">Playbook</p><h1 className="t-h1">{r.title}</h1>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>{r.body.map((b, i) => <li key={i} className="a-in" style={{ display: 'flex', gap: 12, animationDelay: `${i * 80}ms` }}><span className="rk-num" aria-hidden="true" style={{ width: 28, height: 28 }}>{i + 1}</span><p className="t-body" style={{ fontSize: '1rem' }}>{b}</p></li>)}</ol>
        <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Try this</span><span className="t-body" style={{ fontSize: '0.9375rem' }}>{r.try}</span></div>
      </Body>
      <Bar><Btn to={from}>{from === '/playbook' ? 'Back to the Playbook' : 'Back'}</Btn></Bar>
    </Screen>
  )
}
