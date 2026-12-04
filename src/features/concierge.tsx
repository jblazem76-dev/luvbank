import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp, useAction, useData, useTable } from '../lib/app'
import { riskIn } from '../lib/crisis'
import { answer, match, taskFor, dollars, isHardDay, repeatOf, type Answers, type Ceilings, type Idea, type Item, type Signals, type Style } from '../concierge/core'
import { GIFTS } from '../concierge/packs/gifts'
import { PrivateTop } from './chapters'
import { CrisisCard } from './care'
import { Screen, Body, Bar, Btn, Row, Field, ErrorBox, Icon, Chip, Skeleton, Empty, Choices, Switch, Steps, Sheet, toast } from '../ui/kit'

const PACK = GIFTS
const N_Q = PACK.questions.length
const STEPS = N_Q + 2 // eight questions, then ceilings, then days

/* ───────── Wren: the Concierge's own character. The art is still to be drawn; this mark stands in. ───────── */
export function Wren({ size = 56, label = true }: { size?: number; label?: boolean }) {
  return <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', border: '2px dashed var(--accent)', display: 'grid', placeItems: 'center', flex: 'none',
      color: 'var(--accent)', fontWeight: 700, fontSize: Math.max(11, Math.round(size / 5)), letterSpacing: '.06em' }}>WREN</span>
    {label && <span className="t-small">Wren, your Concierge</span>}
  </span>
}

/* ───────── shared helpers ───────── */
function Seg({ label, options, value, onChange }: { label: string; options: { value: string; label: string }[]; value?: string; onChange: (v: string) => void }) {
  return <div className="list" style={{ gap: 8 }}><p className="legend" aria-hidden="true">{label}</p>
    <div className="seg" role="radiogroup" aria-label={label} onKeyDown={e => {
      const i = options.findIndex(o => o.value === value), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
      if (!d) return; e.preventDefault(); const n = options[(Math.max(i, 0) + d + options.length) % options.length]; onChange(n.value)
      ;(e.currentTarget.querySelectorAll('button')[options.indexOf(n)] as HTMLButtonElement)?.focus()
    }}>{options.map((o, k) => <button key={o.value} role="radio" aria-checked={value === o.value} tabIndex={value === o.value || (!value && k === 0) ? 0 : -1} onClick={() => onChange(o.value)}>{o.label}</button>)}</div></div>
}
const Note = ({ children }: { children: ReactNode }) => <p className="t-small" style={{ color: 'var(--text)', opacity: .85 }}>{children}</p>
const Tag = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) =>
  <button type="button" className="chip" role="radio" aria-checked={on} onClick={onClick} style={{ minHeight: 44, border: 0, padding: '0 14px', cursor: 'pointer' }}>{children}</button>
const tagLabel = (v: string) => PACK.noteTags.find(t => t.value === v)?.label ?? v
const ago = (iso: string) => { const d = Math.floor((Date.now() - +new Date(iso)) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : d < 14 ? 'last week' : `${Math.floor(d / 7)} weeks ago` }
const isPreview = (be: { mode: string }) => be.mode === 'demo'
/** Dates come back as strings from Supabase and as Date objects from the preview database. */
const ymd = (d: unknown) => typeof d === 'string' ? d.slice(0, 10) : d instanceof Date ? d.toISOString().slice(0, 10) : ''

/** Everything the Concierge needs about this person, in one place. Each region keeps its own error. */
function useConcierge() {
  const { me } = useApp()
  const prof = useTable<any>('concierge_profile')
  const notes = useTable<any>('concierge_notes', { order: 'created_at', desc: true })
  const given = useTable<any>('concierge_given', { order: 'given_on', desc: true })
  const feedback = useTable<any>('concierge_feedback')
  const saved = useTable<any>('concierge_saved')
  const momentsT = useTable<any>('concierge_moments', { order: 'on_date' })
  const moments = { ...momentsT, rows: momentsT.rows ? momentsT.rows.map(m => ({ ...m, on_date: ymd(m.on_date) })) : null }
  const plans = useTable<any>('concierge_plans', { order: 'created_at', desc: true })
  const itemsT = useTable<any>('concierge_items')
  const sellers = useTable<any>('concierge_sellers')
  const partner = useData<any>('concierge_partner')
  const p = prof.rows?.[0] ?? null
  const sellerName = useMemo(() => Object.fromEntries((sellers.rows ?? []).map(s => [s.id, s.name])), [sellers.rows])
  const items: Item[] = useMemo(() => (itemsT.rows ?? []).filter(i => i.active).map(i => ({ ...i, tags: i.tags ?? [], miles: i.miles == null ? null : Number(i.miles), seller: sellerName[i.seller_id] })), [itemsT.rows, sellerName])
  const signals: Signals = { notes: notes.rows ?? [], given: given.rows ?? [], feedback: feedback.rows ?? [], partner: partner.data ?? null, language: me?.partner?.receive_order?.[0] }
  const ceilings: Ceilings = p?.ceilings ?? PACK.defaultCeilings
  const loading = prof.rows === null || itemsT.rows === null
  const error = prof.error || itemsT.error
  return { me, p, prof, notes, given, feedback, saved, moments, plans, items, signals, ceilings, partner, loading, error,
    retry: () => { prof.retry(); itemsT.retry(); sellers.retry(); notes.retry() }, recipient: me?.partner?.name ?? 'your partner' }
}

function nextDate(on: string) {
  const t = new Date(); t.setHours(0, 0, 0, 0)
  const d = new Date(on + 'T00:00:00'); d.setFullYear(t.getFullYear()); if (d < t) d.setFullYear(t.getFullYear() + 1)
  return { date: d, days: Math.round((+d - +t) / 86400000) }
}
const ceilingKeyFor = (kind?: string) => kind === 'birthday' ? 'birthday' : kind === 'anniversary' ? 'big' : kind === 'holiday' ? 'birthday' : 'everyday'

function IdeaCard({ idea, onOpen }: { idea: Idea; onOpen?: () => void }) {
  const it = idea.item
  if (!it) return (
    <div className="card" style={{ flexDirection: 'row', gap: 12 }}><span className="well" style={{ background: 'var(--lang-acts)', color: 'var(--on-lang)' }}><Icon name="hand" /></span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="t-h3">{idea.act!.title}</span><span className="t-small" style={{ color: 'var(--text)' }}>{idea.why}</span></span></div>)
  return (
    <Link to={`/concierge/item/${it.id}`} onClick={onOpen} className="card" style={{ flexDirection: 'row', gap: 12, textDecoration: 'none', color: 'var(--text)' }}>
      <span className="well" style={{ background: it.kind === 'product' ? 'var(--lang-gifts)' : 'var(--lang-time)', color: 'var(--on-lang)' }}><Icon name={it.kind === 'product' ? 'gift' : it.kind === 'service' ? 'hand' : 'heart'} /></span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="t-h3">{it.title}</span>{it.sponsored && <Chip>Paid placement</Chip>}</span>
        <span className="t-small">{dollars(it.price_cents)}{it.seller ? ` · ${it.seller}` : ''}{it.miles ? ` · ${it.miles} mi` : ''}</span>
        <span className="t-small" style={{ color: 'var(--text)' }}>{idea.why}</span>
        {idea.repeat && <span className="t-small" style={{ color: 'var(--clay)' }}>{idea.repeat}</span>}
      </span>
      <Icon name="chev" size={18} color="var(--sec)" />
    </Link>)
}

/* ═════════════════════════ 1 · Home, or the welcome on a first visit ═════════════════════════ */
export function ConciergeHome() {
  const c = useConcierge(); const { be, me } = useApp(); const { run } = useAction()
  const style = (me?.profile?.talk_style ?? 'practical') as Style
  const ticked = useRef(false); const seen = useRef(false)
  const today = new Date()
  const upcoming = (c.moments.rows ?? []).map(m => ({ ...m, ...nextDate(m.on_date) })).sort((a, b) => a.days - b.days)
  const next = upcoming[0]
  const ceiling = next ? c.ceilings[ceilingKeyFor(next.kind)] : c.ceilings.birthday
  const result = useMemo(() => match(PACK, c.items, c.signals, (ceiling ?? 150) * 100, today), [c.items, c.signals, ceiling]) // eslint-disable-line
  useEffect(() => { if (c.p && !ticked.current) { ticked.current = true; run('concierge_tick') } }, [c.p]) // eslint-disable-line
  useEffect(() => {
    const ids = result.groups.flatMap(g => g.ideas).map(i => i.item?.id).filter(Boolean)
    if (ids.length && !seen.current && c.p) { seen.current = true; be.rpc('concierge_seen', { p_items: ids }).catch(() => {}) }
  }, [result, c.p]) // eslint-disable-line
  if (c.loading && !c.error) return <Screen><PrivateTop title="Concierge" back /><Body><Skeleton h={90} /><Skeleton h={60} /><Skeleton h={120} /></Body></Screen>
  if (!c.p) return <Welcome recipient={c.recipient} error={c.error} retry={c.retry} />
  const task = taskFor(PACK.tasks, today, c.recipient)
  const due = (c.plans.rows ?? []).filter(pl => !pl.done)
  const hard = isHardDay(c.signals, today)
  return (
    <Screen>
      <PrivateTop title="Concierge" back settings={false} />
      <Body tight>
        {c.error && <ErrorBox onRetry={c.retry}>Ideas didn’t load. Your notebook and plans are safe.</ErrorBox>}
        {hard ? <HardDay recipient={c.recipient} /> : <>
          <Link to="/concierge/notebook" className="card soft" style={{ flexDirection: 'row', alignItems: 'center', textDecoration: 'none', color: 'var(--text)' }}>
            <span className="well"><Icon name="eye" /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1 }}><span className="t-label" style={{ color: 'var(--accent)' }}>This week</span>
              <span className="t-h3">{task}</span><span className="t-small">{PACK.taskTails[style]} · Notebook · {(c.notes.rows ?? []).length} noticed</span></span>
          </Link>
          {!c.p.intake_done && <Row icon="spark" title="Finish getting to know you" meta="About 3 minutes. Ideas get better." to="/concierge/start" />}
          <p className="t-label" style={{ marginTop: 6 }}>Coming up</p>
          {upcoming.slice(0, 2).map(m => <Row key={m.id} icon="cal" title={m.label} meta={`${m.days === 0 ? 'Today' : `In ${m.days} ${m.days === 1 ? 'day' : 'days'}`} · up to $${c.ceilings[ceilingKeyFor(m.kind)]}`} to={`/concierge/plan?moment=${m.id}`} right={<Chip tone="accent">Plan it</Chip>} />)}
          {!upcoming.length && <Row icon="plus" title="Add the days that matter" meta="Birthdays, your anniversary, a just-because" to="/concierge/days" />}
          {due.slice(0, 2).map(pl => <Row key={pl.id} icon="map" title={pl.title} meta={`${(pl.items ?? []).length} in the plan`} to={`/concierge/plan/${pl.id}`} />)}
          {result.groups.map(g => <div key={g.reason} className="list">
            <p className="t-label" style={{ marginTop: 6 }}>{g.reason === 'shared' ? `Because ${c.recipient} shared` : g.title}</p>
            {g.ideas.map(i => <IdeaCard key={i.key} idea={i} />)}</div>)}
          {!c.items.length && !c.error && <Empty title="No local partners here yet">We’re still signing up shops near you. Things to do work today.</Empty>}
          <p className="t-small center">A bought gift never scores more than something you did yourself. Price never moves your score.</p>
          <div className="list" style={{ marginTop: 4 }}>
            <Row icon="book" title="Your notebook" meta="What you’ve noticed" to="/concierge/notebook" />
            <Row icon="cal" title="Days and reminders" meta={`${upcoming.length} ${upcoming.length === 1 ? 'day' : 'days'} · reminders ${c.p.remind_days} days ahead`} to="/concierge/days" />
            <Row icon="check" title="How did it go?" meta="After a day, tell Wren what landed" to="/concierge/after" />
            <Row icon="people" title="Talking about giving" meta="Ten cards for two. Answer first, then reveal." to="/games/giving" />
            <Row icon="gear" title="Concierge settings" meta="What Wren can see, ceilings, your data" to="/concierge/settings" />
          </div>
        </>}
      </Body>
      <Bar><Btn to="/concierge/ask"><Icon name="spark" size={20} />Ask Wren</Btn></Bar>
    </Screen>
  )
}

function HardDay({ recipient }: { recipient: string }) {
  return <>
    <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Today is a hard day for {recipient}</span>
      <span className="t-body" style={{ fontSize: '0.9375rem' }}>No shopping today. Being there matters more than anything you could buy.</span></div>
    <p className="t-label">Ways to be there</p>
    <div className="list">{PACK.hardDay.map(h => <Row key={h.title} title={h.title} meta={h.meta} />)}</div>
    <Note>{recipient} shared this as “a hard day”. You don’t see why unless they tell you.</Note>
  </>
}

function Welcome({ recipient, error, retry }: { recipient: string; error?: string | null; retry: () => void }) {
  return (
    <Screen>
      <PrivateTop title="Concierge" back />
      <Body>
        <Wren size={64} />
        <h1 className="t-h1">I’m Wren. Let’s get good at giving to {recipient}.</h1>
        <p className="t-body sec">Not just gifts. Things to do, places to go, help when they need it. It starts with you: how you give, when, and why.</p>
        {error && <ErrorBox onRetry={retry}>Something didn’t load. You can still start.</ErrorBox>}
        <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Privately</span>
          <span className="t-body" style={{ fontSize: '0.875rem' }}>Your answers stay with you. {recipient} never sees them.</span>
          <span className="t-body" style={{ fontSize: '0.875rem' }}>Nothing you buy changes your score.</span>
          <span className="t-body" style={{ fontSize: '0.875rem' }}>Some suggestions are paid placements. They’re always marked.</span></div>
        <div className="list">
          <Row icon="spark" title="Get to know how I give" meta={`${N_Q} questions, about 3 minutes`} to="/concierge/start" />
          <Row icon="clock" title="I need something soon" meta="Tell me the day and a budget. Ideas right away." to="/concierge/soon" />
        </div>
        <Link className="btn btn-link" to="/concierge/sees">What Wren can see</Link>
      </Body>
    </Screen>
  )
}

/* ═════════════════════════ 2–4 · Getting to know you ═════════════════════════ */
export function ConciergeIntake() {
  const c = useConcierge(); const nav = useNavigate(); const [sp, setSp] = useSearchParams(); const { run, busy, error } = useAction()
  const step = Math.min(Math.max(Number(sp.get('step') ?? 1), 1), STEPS)
  const [a, setA] = useState<Answers>({}); const [ceil, setCeil] = useState<Ceilings | null>(null)
  useEffect(() => { if (c.p?.answers) setA(x => ({ ...c.p.answers, ...x })) }, [c.p?.updated_at]) // eslint-disable-line
  const go = (n: number) => setSp({ step: String(n) }, { replace: false })
  const save = async (extra: Partial<Parameters<typeof run>[1]> = {}) => run('concierge_save_intake', { p_answers: a, p_ceilings: null, p_remind: null, p_done: null, ...extra })
  if (step <= N_Q) {
    const q = PACK.questions[step - 1]
    return (
      <Screen>
        <PrivateTop title="Getting to know you" back={step === 1 ? '/concierge' : true} />
        <Steps step={step} of={STEPS} />
        <Body>
          <h1 className="t-h1" style={{ marginTop: 8 }} id="q">{q.prompt}</h1>
          <Note>There’s no wrong answer. This stays with you.</Note>
          <Choices legend={q.prompt} options={q.options.map(o => ({ value: o.value, title: o.label }))} value={a[q.id] ?? null} onChange={v => setA({ ...a, [q.id]: v })} />
          {error && <ErrorBox>{error} Your answers are still here.</ErrorBox>}
        </Body>
        <Bar>
          <Btn disabled={!a[q.id]} busy={busy} onClick={async () => { if (await save()) go(step + 1) }}>Continue</Btn>
          <Btn kind="link" onClick={async () => { const x = { ...a }; delete x[q.id]; setA(x); if (await run('concierge_save_intake', { p_answers: x })) go(step + 1) }}>Skip this one</Btn>
        </Bar>
      </Screen>)
  }
  if (step === N_Q + 1) {
    const base = ceil ?? c.p?.ceilings ?? PACK.settingsFrom(a).ceilings ?? PACK.defaultCeilings
    const opts = (vals: number[]) => vals.map((v, i) => ({ value: String(v), label: i === 0 ? `Up to $${v}` : `$${vals[i - 1]}–${v}` }))
    const groups: [string, string, number[]][] = [['everyday', 'Everyday, just because', [15, 40, 75]], ['birthday', 'Birthdays', [50, 150, 250]], ['big', 'Anniversaries and big days', [100, 300, 500]]]
    return (
      <Screen>
        <PrivateTop title="Getting to know you" back />
        <Steps step={step} of={STEPS} />
        <Body>
          <h1 className="t-h1" style={{ marginTop: 8 }}>What feels comfortable to spend?</h1>
          <Note>We never ask about income. This is a ceiling. Wren never suggests anything above it.</Note>
          {groups.map(([k, label, vals]) => <Seg key={k} label={label} options={opts(vals)} value={String(vals.find(v => v >= (base[k] ?? 0)) ?? vals.at(-1))} onChange={v => setCeil({ ...base, [k]: Number(v) })} />)}
          <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Not sure?</span><span className="t-body" style={{ fontSize: '0.875rem' }}>Ask Wren what’s typical for an occasion. It gives a range, then asks what feels right to you.</span></div>
          <p className="t-small">Change it any time in Concierge settings.</p>
          {error && <ErrorBox>{error}</ErrorBox>}
        </Body>
        <Bar><Btn busy={busy} onClick={async () => { const s = PACK.settingsFrom(a); if (await save({ p_ceilings: base, p_remind: c.p?.remind_days && c.p.remind_days !== 14 ? null : s.remindDays })) go(step + 1) }}>Continue</Btn></Bar>
      </Screen>)
  }
  return <Days intake outerError={error} onDone={async () => { if (await run('concierge_save_intake', { p_answers: a, p_done: true })) nav('/concierge/ready') }} />
}

/* ───────── days and reminders (also step 10) ───────── */
export function Days({ intake, onDone, outerError }: { intake?: boolean; onDone?: () => void; outerError?: string | null }) {
  const c = useConcierge(); const { me } = useApp(); const { run, busy, error } = useAction()
  const [adding, setAdding] = useState(false); const [label, setLabel] = useState(''); const [kind, setKind] = useState('birthday'); const [on, setOn] = useState('')
  const r = c.recipient
  const remind = String(c.p?.remind_days ?? 14)
  const pairedOn = me?.couple?.paired_at ? ymd(String(me.couple.paired_at)) : undefined
  const has = (k: string) => (c.moments.rows ?? []).some(m => m.kind === k)
  const add = async (k: string, l: string, d: string, fromForm = false) => { if (await run('concierge_add_moment', { p_kind: k, p_label: l, p_on: d })) { c.moments.retry(); if (fromForm) { setAdding(false); setLabel(''); setOn('') } toast('Added.') } }
  return (
    <Screen>
      <PrivateTop title={intake ? 'Getting to know you' : 'Days and reminders'} back />
      {intake && <Steps step={STEPS} of={STEPS} />}
      <Body>
        <h1 className="t-h1" style={{ marginTop: 8 }}>Which days matter?</h1>
        <p className="t-body sec">{c.p?.answers?.when === 'day_before' || c.p?.answers?.when === 'after' ? 'You said you usually buy late. I’ll remind you two weeks ahead instead.' : 'I’ll remind you ahead of each one, so nothing is bought in a rush.'}</p>
        <div className="list">
          {(c.moments.rows ?? []).map(m => { const n = nextDate(m.on_date); return <Row key={m.id} icon="cal" title={m.label} meta={`${n.date.toLocaleDateString([], { day: 'numeric', month: 'long' })} · in ${n.days} ${n.days === 1 ? 'day' : 'days'}`}
            right={<button className="btn btn-link" style={{ minHeight: 44 }} aria-label={`Remove ${m.label}`} onClick={async () => { if (await run('concierge_delete_moment', { p_id: m.id })) c.moments.retry() }}>Remove</button>} /> })}
          {!has('anniversary') && pairedOn && <Row icon="cal" title="Your anniversary" meta={`${new Date(pairedOn + 'T00:00:00').toLocaleDateString([], { day: 'numeric', month: 'long' })} · from when you paired`} onClick={() => add('anniversary', 'Your anniversary', pairedOn)} right={<Chip tone="accent">Add</Chip>} />}
          {!has('birthday') && !adding && <Row icon="cal" title={`${r}’s birthday`} meta="Add the date" onClick={() => { setAdding(true); setKind('birthday'); setLabel(`${r}’s birthday`) }} />}
          {!adding && <Row icon="plus" title="Add another day" meta="A holiday, a milestone, a just-because" onClick={() => { setAdding(true); setKind('other'); setLabel('') }} />}
        </div>
        {adding && <div className="card">
          <Field label="What’s the day?" id="ml"><input id="ml" className="input" value={label} onChange={e => setLabel(e.target.value)} placeholder="The day we met" /></Field>
          <Field label="Date" id="md"><input id="md" className="input" type="date" value={on} onChange={e => setOn(e.target.value)} /></Field>
          <div className="btn-row"><Btn kind="secondary" onClick={() => setAdding(false)}>Cancel</Btn><Btn disabled={!label.trim() || !on} busy={busy} onClick={() => add(kind, label, on, true)}>Add</Btn></div>
        </div>}
        <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Hard days</span><span className="t-body" style={{ fontSize: '0.875rem' }}>{r} can mark days that are hard for them. On those days Wren suggests being there, not buying something.</span></div>
        <Seg label="Remind me" options={[{ value: '7', label: '1 week' }, { value: '14', label: '2 weeks' }, { value: '30', label: '1 month' }]} value={remind}
          onChange={async v => { if (await run('concierge_save_intake', { p_answers: null, p_remind: Number(v) })) c.prof.retry() }} />
        <Note>Reminders say only “Something’s coming up”. They never name {r}, the day or a gift, because someone else may see your screen.</Note>
        {(error || outerError) && <ErrorBox>{error || outerError}</ErrorBox>}
      </Body>
      {intake ? <Bar><Btn busy={busy} onClick={onDone}>Continue</Btn></Bar> : <Bar><Btn to="/concierge">Done</Btn></Bar>}
    </Screen>
  )
}

/* ═════════════════════════ 5 · Reflection ═════════════════════════ */
export function ConciergeReady() {
  const c = useConcierge(); const { me } = useApp()
  const style = (me?.profile?.talk_style ?? 'practical') as Style
  if (c.loading) return <Screen><PrivateTop title="Concierge" /><Body><Skeleton h={200} /></Body></Screen>
  const refl = PACK.reflect(c.p?.answers ?? {}, c.recipient)
  const paired = me?.couple?.status === 'active'
  return (
    <Screen>
      <PrivateTop title="Concierge" />
      <Body>
        <p className="t-label" style={{ marginTop: 8 }}>What you told me</p>
        {refl.map(r => <div key={r.text} className="card"><span className="t-body">{r.text}</span>{r.link && <Link to={r.link.to} style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}>{r.link.label}</Link>}</div>)}
        <p className="t-label">This week</p>
        <div className="card soft" style={{ flexDirection: 'row', alignItems: 'center' }}><span className="well"><Icon name="eye" /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}><span className="t-h3">{taskFor(PACK.tasks, new Date(), c.recipient)}</span><span className="t-small">{PACK.taskTails[style]} Only you can read your notebook.</span></span></div>
        <p className="t-small">No score, no type, no label. Retake any time from Concierge settings.</p>
      </Body>
      <Bar><Btn to={paired ? '/concierge/invite' : '/concierge'}>Continue</Btn></Bar>
    </Screen>
  )
}

/* ═════════════════════════ 6 · Ask the partner (optional) ═════════════════════════ */
export function ConciergeInvite() {
  const { me } = useApp(); const nav = useNavigate(); const { run, busy, error } = useAction()
  const r = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <PrivateTop title="Concierge" />
      <Body>
        <h1 className="t-h1" style={{ marginTop: 8 }}>Want {r} to tell you how they like to receive?</h1>
        <p className="t-body sec">It’s optional. {r} answers privately and chooses what to share with you.</p>
        <div className="card"><span className="t-label">{r} will be asked</span>
          {[...PACK.receiving.questions.map(q => q.prompt), ...PACK.receiving.text.map(t => `${t.prompt} (optional)`), 'Days that are hard for them (optional)'].map(x => <span key={x} className="t-body" style={{ fontSize: '0.875rem' }}>{x}</span>)}</div>
        <Note>Nothing is shared with you unless {r} turns sharing on. You’ll never see an answer they kept back.</Note>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        <Btn busy={busy} onClick={async () => { if (await run('concierge_invite_partner')) { toast(`Sent. ${r} answers in their own time.`); nav('/concierge') } }}>Ask {r}</Btn>
        <Btn kind="secondary" to="/concierge">Not now. I’d rather work it out myself</Btn>
      </Bar>
    </Screen>
  )
}

/* ═════════════════════════ 7 · The receiver’s own side ═════════════════════════ */
export function ConciergeReceive() {
  const { me } = useApp(); const { run, busy, error } = useAction(); const nav = useNavigate()
  const rec = useTable<any>('concierge_receiving'); const hardT = useTable<any>('concierge_hard_days', { order: 'day' })
  const hard = { ...hardT, rows: hardT.rows ? hardT.rows.map(h => ({ ...h, day: ymd(h.day) })) : null }
  const giver = me?.partner?.name ?? 'your partner'
  const [a, setA] = useState<Answers>({}); const [shared, setShared] = useState(false); const [loaded, setLoaded] = useState(false)
  const [addHard, setAddHard] = useState(false); const [hd, setHd] = useState(''); const [hn, setHn] = useState('')
  useEffect(() => { const r = rec.rows?.[0]; if (rec.rows && !loaded) { setLoaded(true); if (r) { setA(r.answers ?? {}); setShared(r.shared) } } }, [rec.rows]) // eslint-disable-line
  return (
    <Screen>
      <PrivateTop title="How you like to receive" back />
      <Body>
        <p className="t-body sec" style={{ marginTop: 6 }}>{giver} is getting better at giving. Answer what you like. Share only what you want them to see.</p>
        {rec.error && <ErrorBox onRetry={rec.retry}>Your answers didn’t load.</ErrorBox>}
        {PACK.receiving.questions.map(q => <Seg key={q.id} label={q.prompt} options={q.options} value={a[q.id]} onChange={v => setA({ ...a, [q.id]: v })} />)}
        {PACK.receiving.text.map(t => <Field key={t.id} id={`r-${t.id}`} label={<>{t.prompt} <span className="sec" style={{ fontWeight: 400 }}>(optional)</span></>}>
          <textarea id={`r-${t.id}`} className="textarea" style={{ minHeight: 72 }} autoComplete="off" value={a[t.id] ?? ''} onChange={e => setA({ ...a, [t.id]: e.target.value })} placeholder={t.placeholder} /></Field>)}
        <div className="card soft"><span className="t-h3">Hard days</span>
          <span className="t-small">The anniversary of a loss, a tough season. On these days {giver} sees ideas for being there, not things to buy. {giver} only sees “a hard day”, never why.</span>
          {(hard.rows ?? []).map(h => <div key={h.id} className="kv" style={{ alignItems: 'center' }}><span>{new Date(h.day + 'T00:00:00').toLocaleDateString([], { day: 'numeric', month: 'long' })}{h.note ? <span className="t-small"> · {h.note}</span> : null}</span>
            <button className="btn btn-link" style={{ minHeight: 44 }} aria-label="Remove this hard day" onClick={async () => { if (await run('concierge_delete_hard_day', { p_id: h.id })) hard.retry() }}>Remove</button></div>)}
          {addHard ? <>
            <Field label="Date" id="hd"><input id="hd" type="date" className="input" value={hd} onChange={e => setHd(e.target.value)} /></Field>
            <Field label="A note for you (never shared)" id="hn"><input id="hn" className="input" autoComplete="off" value={hn} onChange={e => setHn(e.target.value)} /></Field>
            <div className="btn-row"><Btn kind="secondary" onClick={() => setAddHard(false)}>Cancel</Btn><Btn disabled={!hd} busy={busy} onClick={async () => { if (await run('concierge_add_hard_day', { p_day: hd, p_note: hn })) { hard.retry(); setAddHard(false); setHd(''); setHn('') } }}>Add</Btn></div>
          </> : <Btn kind="secondary" style={{ alignSelf: 'flex-start', width: 'auto', minHeight: 44 }} onClick={() => setAddHard(true)}>Add a hard day</Btn>}
        </div>
        <Switch checked={shared} onChange={setShared} label={`Share my answers with ${giver}`} meta={shared ? `On. ${giver} sees your answers above and that a day is hard, never your notes.` : `Off. ${giver} sees nothing until you turn this on.`} />
        {error && <ErrorBox>{error} Your answers are still here.</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('concierge_save_receiving', { p_answers: a, p_shared: shared })) { toast(shared ? `Saved and shared with ${giver}.` : 'Saved. Only you can see it.'); nav(-1) } }}>Save</Btn></Bar>
    </Screen>
  )
}

/* ═════════════════════════ 8 · The fast door ═════════════════════════ */
export function ConciergeSoon() {
  const nav = useNavigate(); const { run } = useAction()
  const [occ, setOcc] = useState('birthday'); const [when, setWhen] = useState('this_week'); const [max, setMax] = useState('150')
  const o = PACK.occasions.find(x => x.value === occ)!
  return (
    <Screen>
      <PrivateTop title="Something soon" back />
      <Body>
        <h1 className="t-h1" style={{ marginTop: 8 }}>What’s coming up?</h1>
        <div className="chips" role="radiogroup" aria-label="Occasion">{PACK.occasions.map(x => <Tag key={x.value} on={occ === x.value} onClick={() => setOcc(x.value)}>{x.label}</Tag>)}</div>
        {o.redirect === 'repair' ? <div className="card soft"><span className="t-h3">A gift can say sorry. It can’t do the repair for you.</span>
          <span className="t-small">Start with the repair, in your own words. A small thing afterwards can help, once you’ve talked.</span>
          <Link to="/playbook/apologise" style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}>Apologize in three sentences</Link></div> : <>
          <Seg label="When?" options={[{ value: 'this_week', label: 'This week' }, { value: 'next_week', label: 'Next week' }, { value: 'later', label: 'Later' }]} value={when} onChange={setWhen} />
          <Seg label="What feels comfortable?" options={[{ value: '50', label: 'Under $50' }, { value: '150', label: '$50–150' }, { value: '300', label: '$150+' }, { value: 'unsure', label: 'Not sure' }]} value={max} onChange={setMax} />
          {max === 'unsure' && <Note>For a {o.label.toLowerCase()}, most people land somewhere between ${o.range?.[0]} and ${o.range?.[1]}. Specific beats expensive. We’ll use ${o.range?.[1]} as the ceiling.</Note>}
          <div className="card soft"><span className="t-small" style={{ color: 'var(--text)' }}>Ideas in under a minute. Afterwards, the 3-minute version means next time isn’t a scramble.</span></div></>}
      </Body>
      {o.redirect !== 'repair' && <Bar><Btn onClick={async () => {
        const ceiling = max === 'unsure' ? o.range?.[1] ?? 150 : Number(max)
        await run('concierge_save_intake', { p_answers: { fast: '1' }, p_ceilings: null, p_remind: null, p_done: null })
        nav(`/concierge/ideas?occ=${occ}&max=${ceiling}`)
      }}>Show me ideas</Btn></Bar>}
    </Screen>
  )
}

export function ConciergeIdeas() {
  const c = useConcierge(); const [sp] = useSearchParams()
  const occ = PACK.occasions.find(o => o.value === sp.get('occ')) ?? PACK.occasions[0]
  const max = Math.min(Number(sp.get('max') ?? 150), 1000)
  const r = useMemo(() => match(PACK, c.items, c.signals, max * 100, new Date()), [c.items, c.signals, max]) // eslint-disable-line
  return (
    <Screen>
      <PrivateTop title={`${occ.label} ideas`} back />
      <Body tight>
        <p className="t-small">Up to ${max}. Some are paid placements, and they’re always marked. Nothing about you is shared with sellers.</p>
        {c.loading && <Skeleton h={160} />}
        {c.error && <ErrorBox onRetry={c.retry}>Ideas didn’t load. Try again in a moment.</ErrorBox>}
        {r.hardDay ? <HardDay recipient={c.recipient} /> : r.groups.map(g => <div key={g.reason} className="list"><p className="t-label" style={{ marginTop: 6 }}>{g.reason === 'shared' ? `Because ${c.recipient} shared` : g.title}</p>
          {g.ideas.map(i => <IdeaCard key={i.key} idea={i} />)}</div>)}
        {!c.p?.intake_done && <Row icon="spark" title="Next time, less scramble" meta="Three minutes of questions and Wren gets much more specific" to="/concierge/start" />}
      </Body>
      <Bar><Btn to="/concierge">Go to the Concierge</Btn></Bar>
    </Screen>
  )
}

/* ═════════════════════════ 11 · Notebook ═════════════════════════ */
export function ConciergeNotebook() {
  const c = useConcierge(); const { run, busy, error } = useAction()
  const [body, setBody] = useState(''); const [tag, setTag] = useState('likes'); const [confirm, setConfirm] = useState<string | null>(null)
  const risk = riskIn(body)
  return (
    <Screen>
      <PrivateTop title="Your notebook" back />
      <Body>
        <Note>Only you can read this. Wren uses it for ideas.</Note>
        <div className="card">
          <Field label="What did you notice?" id="nb"><textarea id="nb" className="textarea" autoComplete="off" autoCorrect="off" value={body} onChange={e => setBody(e.target.value)} placeholder={`${c.recipient} put the blue scarf back twice at the market.`} /></Field>
          <div className="chips" role="radiogroup" aria-label="What kind of thing">{PACK.noteTags.map(t => <Tag key={t.value} on={tag === t.value} onClick={() => setTag(t.value)}>{t.label}</Tag>)}</div>
          {error && <ErrorBox>{error} Your words are still here.</ErrorBox>}
          <Btn disabled={!body.trim()} busy={busy} onClick={async () => { if (await run('concierge_add_note', { p_body: body, p_tag: tag })) { setBody(''); c.notes.retry(); toast('Noted. Only you can see it.') } }}>Save</Btn>
        </div>
        <CrisisCard risk={risk} />
        <p className="t-label">Lately</p>
        {c.notes.error && <ErrorBox onRetry={c.notes.retry}>Your notebook didn’t load. Nothing is lost.</ErrorBox>}
        {c.notes.rows === null && !c.notes.error && <Skeleton h={80} />}
        {c.notes.rows?.length === 0 && <Empty title="Nothing noticed yet">This week’s task on the Concierge home is a good place to start.</Empty>}
        <div className="list">{(c.notes.rows ?? []).map(n => <Row key={n.id} title={n.body} meta={`${tagLabel(n.tag)} · ${ago(n.created_at)}`}
          right={confirm === n.id ? <button className="btn btn-link" style={{ minHeight: 44, color: 'var(--clay)' }} onClick={async () => { if (await run('concierge_delete_note', { p_id: n.id })) { setConfirm(null); c.notes.retry() } }}>Delete for good</button>
            : <button className="btn btn-link" style={{ minHeight: 44 }} aria-label={`Delete note: ${n.body}`} onClick={() => setConfirm(n.id)}>Delete</button>} />)}</div>
        <div className="card soft"><span className="t-small" style={{ color: 'var(--text)' }}>{PACK.noticeBoundary}</span></div>
      </Body>
    </Screen>
  )
}

/* ═════════════════════════ 12–13 · One idea, and “not quite” ═════════════════════════ */
export function ConciergeItem() {
  const { id = '' } = useParams(); const c = useConcierge(); const { be } = useApp(); const { run, busy } = useAction(); const nav = useNavigate()
  const [sheet, setSheet] = useState(false); const [why, setWhy] = useState<string | null>(null)
  const it = c.items.find(i => i.id === id)
  const idea = useMemo(() => it ? match(PACK, [it], { ...c.signals, feedback: [] }, 1e9, new Date()).groups.flatMap(g => g.ideas).find(x => x.item?.id === id) : undefined, [it, c.signals]) // eslint-disable-line
  const saved = (c.saved.rows ?? []).some(s => s.item_id === id)
  if (c.loading) return <Screen><PrivateTop back /><Body><Skeleton h={300} /></Body></Screen>
  if (!it) return <Screen><PrivateTop back /><Body><Empty title="That idea isn’t available any more" action={<Btn to="/concierge">Back to the Concierge</Btn>}>The seller may have taken it down.</Empty></Body></Screen>
  const under = Object.entries(c.ceilings).find(([, v]) => it.price_cents <= v * 100)
  return (
    <Screen>
      <PrivateTop title={it.title} back />
      <Body>
        <div style={{ height: 140, borderRadius: 18, background: it.kind === 'product' ? 'var(--lang-gifts)' : 'var(--lang-time)', display: 'grid', placeItems: 'center', color: 'var(--on-lang)' }}><Icon name={it.kind === 'product' ? 'gift' : 'heart'} size={44} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><span className="t-h2">{dollars(it.price_cents)}</span>
          <span style={{ display: 'flex', gap: 6 }}>{it.sponsored && <Chip>Paid placement</Chip>}<Chip tone="ok">Local{it.miles ? ` · ${it.miles} mi` : ''}</Chip></span></div>
        {it.blurb && <p className="t-body">{it.blurb}</p>}
        <div className="card soft"><span className="t-label" style={{ color: 'var(--accent)' }}>Why Wren picked it</span>
          <span className="t-body" style={{ fontSize: '0.875rem' }}>{idea?.why}{under ? ` It’s within your ceiling.` : ''}</span>
          {idea?.repeat && <span className="t-small" style={{ color: 'var(--clay)' }}>{idea.repeat}</span>}</div>
        {it.sponsored && <Note>This seller paid to be featured. It’s shown because it fits, and paying never moves anything up the list.</Note>}
        <div><div className="kv"><span className="sec">Seller</span><span>{it.seller}, a local partner</span></div>
          <div className="kv"><span className="sec">Kind</span><span>{it.kind === 'product' ? 'Something to keep or use' : it.kind === 'service' ? 'A service' : 'Something to do'}</span></div></div>
        <Note>Buying happens on {it.seller}’s own page. They see your order and nothing else about you.</Note>
      </Body>
      <Bar>
        <Btn onClick={async () => { const r = await be.rpc('concierge_visit', { p_item: it.id }).catch(() => null); if (isPreview(be)) toast('In the preview, sellers’ pages aren’t real. In the app, this opens their site.'); else if (r?.url) window.open(r.url, '_blank', 'noopener') }}>Go to {it.seller}</Btn>
        <div className="btn-row">
          <Btn kind="secondary" busy={busy} onClick={async () => { if (await run('concierge_save_item', { p_item: it.id, p_on: !saved })) { c.saved.retry(); toast(saved ? 'Removed from saved.' : 'Saved. Add it to a plan any time.') } }}>{saved ? 'Saved' : 'Save for later'}</Btn>
          <Btn kind="secondary" onClick={() => setSheet(true)}>Not quite</Btn>
        </div>
      </Bar>
      <Sheet open={sheet} onClose={() => setSheet(false)} label="What’s off about it?">
        <h2 className="t-h2">What’s off about it?</h2>
        <Choices legend="What’s off about it?" value={why} onChange={setWhy} options={[{ value: 'style', title: 'Not their style' }, { value: 'price', title: 'Too much to spend' }, { value: 'given', title: 'Given something like it before' }, { value: 'have', title: 'They already have one' }, { value: 'other', title: 'Something else' }]} />
        <Note>Wren uses this for your ideas only. Nobody else sees it, including the seller.</Note>
        <Btn disabled={!why} busy={busy} onClick={async () => { if (await run('concierge_feedback_add', { p_item: it.id, p_reason: why })) { if (why === 'given') await run('concierge_mark_given', { p_category: it.category, p_label: it.title }); setSheet(false); toast('Got it. Wren won’t suggest it again.'); nav('/concierge') } }}>Done</Btn>
      </Sheet>
    </Screen>
  )
}

/* ═════════════════════════ 14 · Plan the day ═════════════════════════ */
type PlanItem = { key: string; title: string; price_cents: number; item_id?: string; category?: string; status: 'to_book' | 'booked' | 'planned'; note?: string }
export function ConciergePlan() {
  const { id } = useParams(); const [sp] = useSearchParams(); const c = useConcierge(); const nav = useNavigate(); const { run, busy, error } = useAction()
  const existing = (c.plans.rows ?? []).find(p => p.id === id)
  const moment = (c.moments.rows ?? []).find(m => m.id === (existing?.moment_id ?? sp.get('moment')))
  const [title, setTitle] = useState(''); const [items, setItems] = useState<PlanItem[]>([]); const [loaded, setLoaded] = useState(false); const [pick, setPick] = useState(false); const [own, setOwn] = useState('')
  useEffect(() => { if (loaded) return; if (existing) { setTitle(existing.title); setItems(existing.items ?? []); setLoaded(true) } else if (c.moments.rows && (!id)) { setTitle(moment ? `${moment.label}` : 'A plan'); setLoaded(true) } }, [existing, c.moments.rows]) // eslint-disable-line
  const ceiling = c.ceilings[ceilingKeyFor(moment?.kind)] ?? c.ceilings.birthday
  const total = items.reduce((s, i) => s + i.price_cents, 0)
  const r = useMemo(() => match(PACK, c.items, c.signals, ceiling * 100, new Date(), { limit: 6 }), [c.items, c.signals, ceiling]) // eslint-disable-line
  const savedIds = new Set((c.saved.rows ?? []).map(s => s.item_id))
  const candidates = [...c.items.filter(i => savedIds.has(i.id)).map(i => ({ key: i.id, title: i.title, price_cents: i.price_cents, item_id: i.id, category: i.category, why: 'Saved' })),
    ...r.groups.flatMap(g => g.ideas).filter(i => !i.item || !savedIds.has(i.item.id)).map(i => i.item ? { key: i.item.id, title: i.item.title, price_cents: i.item.price_cents, item_id: i.item.id, category: i.item.category, why: i.why } : { key: i.act!.id, title: i.act!.title, price_cents: 0, why: 'Free. Something to do.' })]
    .filter(x => !items.some(i => i.key === x.key))
  const cycle = (k: string) => setItems(items.map(i => i.key === k ? { ...i, status: i.status === 'to_book' ? 'booked' : i.status === 'booked' ? 'planned' : 'to_book' } : i))
  const saveIt = async () => { const p = await run('concierge_save_plan', { p_id: existing?.id ?? null, p_title: title, p_moment: moment?.id ?? null, p_items: items }); if (p) { c.plans.retry(); toast('Plan saved. Only you can see it.'); if (!existing) nav(`/concierge/plan/${p.id}`, { replace: true }) } }
  if (id && !existing && c.plans.rows) return <Screen><PrivateTop back /><Body><Empty title="That plan isn’t here" action={<Btn to="/concierge">Back to the Concierge</Btn>}>It may have been deleted.</Empty></Body></Screen>
  return (
    <Screen>
      <PrivateTop title={title ? `Plan: ${title}` : 'Plan the day'} back="/concierge" />
      <Body>
        <Field label="Plan name" id="pt"><input id="pt" className="input" value={title} onChange={e => setTitle(e.target.value)} /></Field>
        <div className="row" style={{ cursor: 'default' }}><Icon name="coin" size={20} color={total > ceiling * 100 ? 'var(--clay)' : 'var(--accent)'} />
          <span className="grow"><span className="t-h3">{dollars(total)} of ${ceiling}</span><span className="t-small">{moment ? `${moment.label} · ${nextDate(moment.on_date).date.toLocaleDateString([], { day: 'numeric', month: 'long' })}` : 'Your ceiling for this kind of day'}</span></span></div>
        {total > ceiling * 100 && <p className="t-small" style={{ color: 'var(--clay)' }}>This plan is over the ${ceiling} you set. Take something out, or change your ceiling in settings.</p>}
        <div className="list">{items.map(i => <Row key={i.key} icon={i.item_id ? 'gift' : 'hand'} title={i.title} meta={i.price_cents ? dollars(i.price_cents) : 'Free'}
          right={<span style={{ display: 'flex', gap: 4, alignItems: 'center' }}><button className="chip" style={{ minHeight: 44, border: 0, cursor: 'pointer' }} onClick={() => cycle(i.key)} aria-label={`${i.title}: ${i.status.replace('_', ' ')}. Tap to change.`}>{i.status === 'to_book' ? 'To book' : i.status === 'booked' ? 'Booked' : 'Planned'}</button>
            <button className="icon-btn" aria-label={`Take ${i.title} out of the plan`} onClick={() => setItems(items.filter(x => x.key !== i.key))}><Icon name="close" size={18} /></button></span>} />)}</div>
        {!items.length && <Empty title="Nothing in the plan yet">Add a gift, something to do, or both. A good day usually has one of each.</Empty>}
        <Btn kind="secondary" onClick={() => setPick(true)}><Icon name="plus" size={18} />Add to the plan</Btn>
        <Field label="Something of your own" id="own" hint="A card in your own words, a place that matters to you two."><div style={{ display: 'flex', gap: 8 }}>
          <input id="own" className="input" value={own} onChange={e => setOwn(e.target.value)} placeholder="Write a card, in my own words" />
          <Btn kind="secondary" style={{ width: 'auto' }} disabled={!own.trim()} onClick={() => { setItems([...items, { key: 'own-' + Date.now(), title: own.trim(), price_cents: 0, status: 'planned' }]); setOwn('') }}>Add</Btn></div></Field>
        <Note>Each booking happens on the seller’s own page. Nothing here is shared with {c.recipient}.</Note>
        {error && <ErrorBox>{error} Your plan is still here.</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={saveIt}>Save plan</Btn>{existing && <Btn kind="link" to={`/concierge/after/${existing.id}`}>The day has passed</Btn>}</Bar>
      <Sheet open={pick} onClose={() => setPick(false)} label="Add to the plan">
        <h2 className="t-h2">Add to the plan</h2>
        {candidates.length ? candidates.slice(0, 10).map(x => <Row key={x.key} title={x.title} meta={`${x.price_cents ? dollars(x.price_cents) : 'Free'} · ${x.why}`} onClick={() => { setItems([...items, { key: x.key, title: x.title, price_cents: x.price_cents, item_id: (x as any).item_id, category: (x as any).category, status: x.price_cents ? 'to_book' : 'planned' }]); setPick(false) }} />)
          : <Empty title="Nothing else fits right now">Everything within your ceiling is already in the plan.</Empty>}
      </Sheet>
    </Screen>
  )
}

/* ═════════════════════════ 15 · After the day ═════════════════════════ */
export function ConciergeAfter() {
  const { id } = useParams(); const c = useConcierge(); const { run, busy, error } = useAction()
  const plan = (c.plans.rows ?? []).find(p => p.id === id)
  const open = (c.plans.rows ?? []).filter(p => !p.done)
  const [landed, setLanded] = useState<string | null>(null); const [note, setNote] = useState(''); const [label, setLabel] = useState(''); const [done, setDone] = useState(false)
  const risk = riskIn(note)
  if (!id && open.length && !done) return (
    <Screen><PrivateTop title="How did it go?" back />
      <Body><p className="t-body sec">Pick the day, or tell Wren about something else.</p>
        <div className="list">{open.map(p => <Row key={p.id} icon="map" title={p.title} to={`/concierge/after/${p.id}`} />)}<Row icon="plus" title="Something else" onClick={() => setDone(true)} /></div></Body></Screen>)
  if (done && landed === 'saved') return (
    <Screen><PrivateTop title="Concierge" />
      <Body><Wren size={48} label={false} /><h1 className="t-h1">Thank you for telling me</h1>
        <p className="t-body sec">That’s how Wren learns what lands with {c.recipient}.</p>
        <div className="card soft"><span className="t-h3">Want it on the record?</span><span className="t-small">Log the day as a deposit. It only counts once {c.recipient} confirms it, like anything else. What it cost never changes the score.</span>
          <Btn kind="secondary" to="/log/deposit" style={{ alignSelf: 'flex-start', width: 'auto' }}>Log it</Btn></div></Body>
      <Bar><Btn to="/concierge">Back to the Concierge</Btn></Bar></Screen>)
  return (
    <Screen>
      <PrivateTop title="How did it go?" back />
      <Body>
        <Wren size={48} label={false} />
        <h1 className="t-h1">How did {plan ? plan.title : 'it'} go?</h1>
        <Note>Just for you. This is how Wren learns what lands with {c.recipient}.</Note>
        {!plan && <Field label="What was the day?" id="al"><input id="al" className="input" value={label} onChange={e => setLabel(e.target.value)} placeholder="Saturday, just because" /></Field>}
        <Choices legend="Did it land?" value={landed} onChange={setLanded} options={[{ value: 'landed', title: 'It landed' }, { value: 'mixed', title: 'Mixed' }, { value: 'missed', title: 'It missed' }, { value: 'unsure', title: 'I’m not sure' }]} />
        <Field label={<>What did you notice when they opened it? <span className="sec" style={{ fontWeight: 400 }}>(optional)</span></>} id="an">
          <textarea id="an" className="textarea" style={{ minHeight: 72 }} autoComplete="off" value={note} onChange={e => setNote(e.target.value)} placeholder="Quiet smile, used it the next morning." /></Field>
        <CrisisCard risk={risk} />
        {landed === 'missed' && <Note>A miss is information, not a failure. If it stung for either of you, the giving cards are a gentle way to talk about it.</Note>}
        {error && <ErrorBox>{error} Your words are still here.</ErrorBox>}
      </Body>
      <Bar><Btn disabled={!landed || (!plan && !label.trim())} busy={busy} onClick={async () => {
        const given = (plan?.items ?? []).filter((i: PlanItem) => i.category).map((i: PlanItem) => ({ category: i.category, label: i.title }))
        if (await run('concierge_outcome', { p_plan: plan?.id ?? null, p_label: plan?.title ?? label, p_landed: landed, p_note: note, p_given: given })) { c.plans.retry(); setDone(true); setLanded('saved') }
      }}>Save</Btn></Bar>
    </Screen>
  )
}

/* ═════════════════════════ 21 + 10 · Ask Wren ═════════════════════════ */
export function ConciergeAsk() {
  const c = useConcierge(); const { be } = useApp(); const { run, busy, error } = useAction()
  const chats = useTable<any>('concierge_chats', { order: 'created_at' })
  const [msg, setMsg] = useState(''); const [occ, setOcc] = useState('birthday'); const [thinking, setThinking] = useState(false); const [risk, setRisk] = useState<'self' | 'harm' | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [chats.rows?.length, thinking])
  if (c.loading) return <Screen><PrivateTop title="Ask Wren" back /><Body><Skeleton h={200} /></Body></Screen>
  if (!c.p?.ai_consent) return (
    <Screen>
      <PrivateTop title="Ask Wren" back />
      <Body>
        <Wren size={56} label={false} />
        <h1 className="t-h1">Before we talk</h1>
        <div className="card"><span className="t-label">What Wren uses</span><span className="t-body" style={{ fontSize: '0.875rem' }}>Your question, your answers about giving, your notebook, your days and ceilings, and what {c.recipient} chose to share.</span>
          <span className="t-label" style={{ marginTop: 6 }}>Where</span><span className="t-body" style={{ fontSize: '0.875rem' }}>In the preview, Wren runs on rules inside the app and nothing leaves your phone. In the app, an AI service may help Wren answer. It won’t keep what you send or train on it.</span>
          <span className="t-label" style={{ marginTop: 6 }}>Never used</span><span className="t-body" style={{ fontSize: '0.875rem' }}>Your accountant, journal, drafts or private notes. Anything about {c.recipient} they didn’t share.</span></div>
        <Note>Wren only recommends real things from local partners. It never makes up a product or a price.</Note>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('concierge_consent', { p_on: true })) c.prof.retry() }}>OK, let’s talk</Btn><Btn kind="link" to="/concierge">Not now. Ideas still work without chat.</Btn></Bar>
    </Screen>)
  const occasion = PACK.occasions.find(o => o.value === occ)!
  const ceiling = c.ceilings[occasion.ceilingKey]
  const send = async () => {
    const text = msg.trim(); if (!text) return
    const sent = await run('concierge_chat_add', { p_role: 'me', p_body: text, p_ideas: [] }); if (!sent) return
    setMsg(''); chats.retry(); setThinking(true)
    const r = await answer({ pack: PACK, recipient: c.recipient, items: c.items, signals: c.signals, ceilings: c.ceilings, occasion: occ, today: new Date(), safety: riskIn }, text)
    setRisk(r.risk ?? null)
    const ideas = r.ideas.map(i => i.item ? { id: i.item.id, title: i.item.title, price: i.item.price_cents, why: i.why, sponsored: i.item.sponsored } : { act: i.act!.title, why: i.why })
    await run('concierge_chat_add', { p_role: 'wren', p_body: r.text, p_ideas: ideas })
    setThinking(false); chats.retry()
    const ids = r.ideas.map(i => i.item?.id).filter(Boolean); if (ids.length) be.rpc('concierge_seen', { p_items: ids }).catch(() => {})
  }
  const last = chats.rows?.at(-1)
  return (
    <Screen>
      <PrivateTop title="Ask Wren" back="/concierge" />
      <Body tight>
        <div className="chips" role="radiogroup" aria-label="What it’s for">{PACK.occasions.filter(o => !o.redirect).slice(0, 5).map(o => <Tag key={o.value} on={occ === o.value} onClick={() => setOcc(o.value)}>{o.label}</Tag>)}</div>
        <Row icon="coin" title={`Up to $${ceiling} · ${occasion.label.toLowerCase()}`} to="/concierge/settings" right={<span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.875rem' }}>Change</span>} />
        <p className="t-small">Wren sees your answers, your notebook, your days and what {c.recipient} shared. Never your accountant, journal or notes.</p>
        {chats.error && <ErrorBox onRetry={chats.retry}>Your chat didn’t load.</ErrorBox>}
        {!chats.rows?.length && <div className="bubble-them t-body" style={{ alignSelf: 'flex-start', background: 'var(--raised)', padding: '12px 14px', borderRadius: 18, maxWidth: '88%' }}>{PACK.helper.hello(c.recipient)}</div>}
        {(chats.rows ?? []).map(m => <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: m.role === 'me' ? 'flex-end' : 'flex-start' }}>
          <div className="t-body" style={{ padding: '12px 14px', borderRadius: 18, maxWidth: '88%', background: m.role === 'me' ? 'var(--accent)' : 'var(--raised)', color: m.role === 'me' ? 'var(--on-accent)' : 'var(--text)' }}>
            <span className="sr-only">{m.role === 'me' ? 'You said: ' : 'Wren said: '}</span>{m.body}</div>
          {(m.ideas ?? []).map((i: any, k: number) => i.id ? <Link key={k} to={`/concierge/item/${i.id}`} className="row" style={{ maxWidth: '92%' }}><span className="grow"><span className="t-h3">{i.title}{i.sponsored ? ' · Paid placement' : ''}</span><span className="t-small">{dollars(i.price)} · {i.why}</span></span><Icon name="chev" size={18} color="var(--sec)" /></Link>
            : <div key={k} className="row" style={{ maxWidth: '92%' }}><span className="grow"><span className="t-h3">{i.act}</span><span className="t-small">{i.why}</span></span></div>)}
          {m.role === 'wren' && /repair/.test(m.body) && m.id === last?.id && <Link to="/playbook/apologise" style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}>Apologize in three sentences</Link>}
        </div>)}
        {thinking && <p className="t-small" aria-live="polite">Wren is thinking…</p>}
        <CrisisCard risk={risk ?? riskIn(msg)} />
        {error && <ErrorBox>{error} What you typed is still here.</ErrorBox>}
        <div ref={end} />
      </Body>
      <Bar><form style={{ display: 'flex', gap: 8 }} onSubmit={e => { e.preventDefault(); send() }}>
        <label htmlFor="ask" className="sr-only">Ask Wren</label>
        <input id="ask" className="input" style={{ flex: 1 }} autoComplete="off" value={msg} onChange={e => setMsg(e.target.value)} placeholder="Ask about a gift, a plan or a budget" />
        <button type="submit" className="icon-btn" aria-label="Send" disabled={busy || !msg.trim()} style={{ background: 'var(--accent)', color: 'var(--on-accent)', width: 48, height: 48 }}><Icon name="send" size={20} /></button>
      </form></Bar>
    </Screen>
  )
}

/* ═════════════════════════ 20 · Settings ═════════════════════════ */
export function ConciergeSettings() {
  const c = useConcierge(); const nav = useNavigate(); const { run, busy, error } = useAction()
  const [conf, setConf] = useState<string | null>(null); const [ce, setCe] = useState<Ceilings | null>(null)
  const ceil = ce ?? c.ceilings
  const repeat = repeatOf(c.signals, PACK)
  return (
    <Screen>
      <PrivateTop title="Concierge settings" back="/concierge" />
      <Body tight>
        <h2 className="t-label" style={{ marginTop: 6 }}>What Wren can see</h2>
        <div className="list">
          <Row title="Your answers about giving" meta={c.p?.intake_done ? 'Retake any time' : 'Not finished yet'} onClick={async () => { if (await run('concierge_retake')) nav('/concierge/start') }} />
          <Row title="Your notebook" meta={`${(c.notes.rows ?? []).length} notes · delete any`} to="/concierge/notebook" />
          <Row title={`What ${c.recipient} shared`} meta={c.partner.data?.shared ? `${c.recipient} shares their answers. They control this.` : `Nothing yet. ${c.recipient} controls this.`} />
          <Row title="What you’ve given" meta={`${(c.given.rows ?? []).length} remembered${repeat ? ` · lately mostly ${repeat}` : ''}`} />
        </div>
        <div className="card soft"><span className="t-small" style={{ color: 'var(--text)' }}>Wren never sees your accountant, journal, drafts or private notes.</span></div>
        <h2 className="t-label" style={{ marginTop: 6 }}>Spending ceilings</h2>
        {([['everyday', 'Everyday, just because'], ['birthday', 'Birthdays and holidays'], ['big', 'Anniversaries and big days']] as const).map(([k, l]) =>
          <Field key={k} label={l} id={`ce-${k}`}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true">$</span>
            <input id={`ce-${k}`} className="input" inputMode="numeric" value={String(ceil[k] ?? '')} onChange={e => setCe({ ...ceil, [k]: Math.max(0, Math.min(10000, Number(e.target.value.replace(/\D/g, '')) || 0)) })} /></div></Field>)}
        {ce && <Btn busy={busy} onClick={async () => { if (await run('concierge_save_intake', { p_answers: null, p_ceilings: ce })) { c.prof.retry(); setCe(null); toast('Ceilings saved. Wren keeps to them.') } }}>Save ceilings</Btn>}
        <Row title="Days and reminders" meta={`Reminders ${c.p?.remind_days ?? 14} days ahead`} to="/concierge/days" />
        <Switch checked={!!c.p?.ai_consent} onChange={async v => { if (await run('concierge_consent', { p_on: v })) c.prof.retry() }} label="Chat with Wren" meta={c.p?.ai_consent ? 'On. Ideas on the home screen work either way.' : 'Off. Ideas on the home screen still work.'} />
        <h2 className="t-label" style={{ marginTop: 6 }}>Your data</h2>
        <Row title="Clear your chats with Wren" meta={conf === 'chats' ? 'Tap again to delete them for good' : 'All of them, for good'} onClick={async () => { if (conf !== 'chats') return setConf('chats'); if (await run('concierge_chat_clear')) { setConf(null); toast('Chats deleted.') } }} />
        <button className="row" style={{ color: 'var(--clay)' }} onClick={async () => { if (conf !== 'all') return setConf('all'); if (await run('concierge_delete_all')) { toast('Everything in the Concierge is deleted.'); nav('/concierge') } }}>
          <span className="grow"><span className="t-h3" style={{ color: 'var(--clay)' }}>{conf === 'all' ? 'Tap again to delete everything' : 'Delete everything in the Concierge'}</span>
            <span className="t-small">Your answers, notebook, days, plans and chats, for good. Your record with {c.recipient} isn’t touched.</span></span></button>
        {conf && <Btn kind="link" onClick={() => setConf(null)}>Cancel</Btn>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
    </Screen>
  )
}

/* ───────── what Wren can see, before starting ───────── */
export function ConciergeSees() {
  const { me } = useApp(); const r = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <PrivateTop title="What Wren can see" back />
      <Body>
        <div className="card"><span className="t-label">Wren uses</span>{['Your answers about giving', 'Your notebook', 'Your days and spending ceilings', `What ${r} chose to share, if anything`, 'What you’ve given before, so it can spot repeats'].map(x => <span key={x} className="t-body" style={{ fontSize: '0.875rem' }}>{x}</span>)}</div>
        <div className="card"><span className="t-label">Wren never sees</span>{['Your accountant’s notes or sessions', 'Your journal, drafts or private notes', `Anything ${r} kept back`, 'Your income. It never asks.'].map(x => <span key={x} className="t-body" style={{ fontSize: '0.875rem' }}>{x}</span>)}</div>
        <div className="card"><span className="t-label">Sellers see</span><span className="t-body" style={{ fontSize: '0.875rem' }}>Only an order you place on their own page. Never who was shown their item, or why.</span></div>
      </Body>
      <Bar><Btn to="/concierge">Back</Btn></Bar>
    </Screen>
  )
}
