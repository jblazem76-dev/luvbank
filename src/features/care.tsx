import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useData, useTable } from '../lib/app'
import { ACTS, EFFORT_LABEL, LANGS, quoteIt, when, type Lang } from '../content/copy'
import { relock } from './lock'
import { Screen, Top, Body, Bar, Btn, Choices, Field, ErrorBox, Icon, Skeleton, Empty, Row, Switch, Character, toast } from '../ui/kit'

/* ───────── safety ───────── */
const LINES = {
  dv: { name: 'National Domestic Violence Hotline', call: 'tel:18007997233', text: 'sms:88788?body=START', how: 'Call 1-800-799-7233 · Text START to 88788', more: 'Free, confidential, 24/7. Chat at thehotline.org' },
  988: { name: '988 Suicide & Crisis Lifeline', call: 'tel:988', text: 'sms:988', how: 'Call or text 988', more: 'Free, confidential, 24/7. Chat at 988lifeline.org' },
}
function LineCard({ k }: { k: keyof typeof LINES }) {
  const l = LINES[k]
  return (
    <div className="card a-in">
      <p className="t-h3">{l.name}</p><p className="t-body" style={{ fontSize: '0.875rem' }}>{l.how}</p><p className="t-small">{l.more.split(/(thehotline\.org|988lifeline\.org)/).map((x, i) => /\.org$/.test(x) ? <a key={i} href={`https://${x}`} target="_blank" rel="noopener" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, lineHeight: '44px' }}>{x}</a> : x)}</p>
      <div className="btn-row"><a className="btn btn-primary" href={l.call} aria-label={`Call the ${l.name}`}><Icon name="phone" size={18} />Call</a><a className="btn btn-secondary" href={l.text} aria-label={`Text the ${l.name}`}>Text</a></div>
    </div>
  )
}
/** Locks the app (when a code is set) and shows a plain notes screen. Without a code, Back keeps showing
 *  the notes screen until the app is closed and opened again. */
export function quickExit() { markExit(); relock() }
/** Remembers the screen someone left from, so the way back returns them there. Kept for this tab only. */
export function markExit() { try { sessionStorage.setItem('lb-exited', '1'); if (location.pathname !== '/leave') sessionStorage.setItem('lb-exit-from', location.pathname + location.search) } catch { /* fine */ } }
export function QuickExitButton() {
  return <Link to="/leave" onClick={quickExit} className="btn btn-secondary" style={{ width: 'auto', minHeight: 44, padding: '0 14px', fontSize: '0.875rem' }} replace><Icon name="exit" size={16} />Quick exit</Link>
}

export function SafetyHub() {
  const { me } = useApp(); const paired = me?.couple?.status === 'active'
  return (
    <Screen>
      <Top back title="Safety and support" right={<QuickExitButton />} />
      <Body>
        <h2 className="t-h1 a-in">You deserve to feel safe</h2>
        <div className="card"><p className="t-h3">If you’re in danger right now, call 911.</p><a className="btn btn-primary" href="tel:911">Call 911</a></div>
        {new URLSearchParams(useLocation().search).get('for') === 'self' ? <><LineCard k={988} /><LineCard k="dv" /></> : <><LineCard k="dv" /><LineCard k={988} /></>}
        {paired
          ? <Row icon="people" title="Find a couples counselor" meta="When things feel stuck, but safe" onClick={() => window.open('https://www.psychologytoday.com/us/therapists/couples-counseling', '_blank', 'noopener')} />
          : <Row icon="heart" title="Find a therapist" meta="Opens psychologytoday.com in a new tab" onClick={() => window.open('https://www.psychologytoday.com/us/therapists', '_blank', 'noopener')} />}
        <div className="card soft"><p className="t-h3">{paired ? 'Is this app right for you right now?' : 'If someone checks your phone'}</p>
          <p className="t-body" style={{ fontSize: '0.875rem' }}>{paired
            ? 'LuvBank is for two people who both feel safe. If your partner checks your phone, controls your money or time, or you’re afraid of how they’ll react, a tracking app can make things worse. The hotline can help you think it through.'
            : 'If someone you live with or date checks your phone, turn on app lock in Settings and set notifications to Discreet. If you’re afraid of how someone will react, the hotline can help you think it through.'}</p></div>
        <p className="t-small">Quick exit sits at the top of this screen and every private screen. One tap shows a plain notes screen. To come back, tap Edit at the top of it. With app lock on, it asks for your code first, so turn the lock on if someone else might pick up your phone.</p>
      </Body>
    </Screen>
  )
}

/** Shown in place, under words that suggest someone may be at risk. Nothing is sent or changed. */
export function CrisisCard({ risk }: { risk: 'self' | 'harm' | null }) {
  // The live region is always there, so the card is announced when it appears mid-typing.
  return <div aria-live="polite">{risk && <CrisisBody risk={risk} />}</div>
}
function CrisisBody({ risk }: { risk: 'self' | 'harm' }) {
  // Bring it into view when it appears, so it isn't hidden under the bottom buttons.
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }) }, [])
  return (
    <div ref={ref} className="card a-in" role="note" aria-label="Help, if you want it" style={{ scrollMarginBottom: 140 }}>
      <p className="t-h3">If things are this heavy, you don’t have to carry it alone</p>
      <p className="t-small" style={{ color: 'var(--text)' }}>Only you can see this. What you wrote stays private and unchanged.</p>
      <div className="btn-row">
        {risk === 'self'
          ? <><a className="btn btn-primary" href="tel:988" aria-label="Call 988, the Suicide and Crisis Lifeline">Call 988</a><a className="btn btn-secondary" href="sms:988" aria-label="Text 988, the Suicide and Crisis Lifeline">Text 988</a></>
          : <><a className="btn btn-primary" href="tel:18007997233" aria-label="Call the hotline: National Domestic Violence Hotline">Call the hotline</a><a className="btn btn-secondary" href="sms:88788?body=START" aria-label="Text START to 88788, the National Domestic Violence Hotline">Text START to 88788</a></>}
      </div>
      <p className="t-small" style={{ color: 'var(--text)' }}>{risk === 'self' ? '988 Suicide and Crisis Lifeline. Free, confidential, 24/7.' : <>National Domestic Violence Hotline, <span style={{ whiteSpace: 'nowrap' }}>1-800-799-7233</span>. Free, confidential, 24/7.</>}</p>
      <p className="t-small">In danger right now? <a href="tel:911" style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, minWidth: 44, padding: '0 6px', lineHeight: '44px' }}>Call 911</a> · <Link to={risk === 'self' ? '/safety?for=self' : '/safety'} style={{ color: 'var(--accent)', display: 'inline-block', minHeight: 44, lineHeight: '44px' }}>More help lines</Link></p>
    </div>
  )
}

/** Shown before sending words that suggest someone may be unsafe. Words unchanged, partner not told. */
export function PrivateResources() {
  const nav = useNavigate()
  return (
    <Screen>
      <Top back title="Before you send" right={<QuickExitButton />} />
      <Body>
        <h2 className="t-h1">It sounds like things are really hard</h2>
        <p className="t-body sec">Only you can see this. Your words haven’t been changed, and nobody has been told anything.</p>
        <LineCard k={988} /><LineCard k="dv" />
      </Body>
      <Bar><Btn onClick={() => nav(-1)}>Go back to my words</Btn></Bar>
    </Screen>
  )
}

/** Quick exit: a plain notes screen. Nothing on it says LuvBank. History replaced so Back doesn't return. */
export function QuietExit() {
  if (typeof document !== 'undefined') {
    document.title = 'Notes'
    // No LuvBank icon in the tab either.
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach(l => { l.href = 'data:,' })
  }
  return (
    <div className="screen" style={{ background: '#FFFFFF', color: '#1C1A22' }}>
      {/* The way back looks like any notes app's Edit button. With app lock on, it asks for the code first. */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '10px 12px 0' }}>
        <button type="button" onClick={() => { let to = '/'; try { sessionStorage.removeItem('lb-exited'); const f = sessionStorage.getItem('lb-exit-from'); sessionStorage.removeItem('lb-exit-from'); if (f && f.startsWith('/') && !f.startsWith('//') && f !== '/leave') to = f } catch { /* fine */ } location.replace(to) }}
          style={{ minHeight: 44, minWidth: 44, padding: '0 8px', border: 0, background: 'none', color: '#007AFF', font: '400 17px system-ui, sans-serif', cursor: 'pointer' }}>Edit</button>
      </div>
      <div style={{ padding: '0 20px 12px' }}><h1 style={{ margin: 0, font: '700 30px/1.1 system-ui, sans-serif' }}>Notes</h1><p style={{ margin: '4px 0 0', color: '#8A8A8E', font: '400 13px system-ui' }}>2 notes</p></div>
      {[['Groceries', 'Milk, eggs, coffee, rice'], ['Weekend', 'Laundry, call the bank, haircut']].map(([t, s]) => (
        <div key={t} style={{ margin: '0 16px 10px', padding: '14px 16px', borderRadius: 12, background: '#F2F2F7', font: '400 15px/1.4 system-ui, sans-serif' }}><b style={{ display: 'block' }}>{t}</b><span style={{ color: '#6E6E73' }}>{s}</span></div>))}
    </div>
  )
}

/* ───────── space & pauses ───────── */
export function PauseRequest() {
  const { me } = useApp(); const nav = useNavigate()
  const [note, setNote] = useState('')
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title="Taking space" />
      <Body>
        <h1 className="t-h1">Ask for some space</h1>
        <p className="t-body sec">Sometimes you both need a break from the app, not from each other. While you’re taking space:</p>
        {['Both scores freeze. Nothing is gained or lost.', 'No new entries, and Nibble stops.', 'Your history stays, read-only.', 'Either of you can end it any time.'].map(l =>
          <p key={l} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><Icon name="check" size={18} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />{l}</p>)}
        <Field label={`A note for ${partner} (optional)`} id="n" hint={`${partner} will see this.`}><textarea id="n" className="textarea" value={note} onChange={e => setNote(e.target.value)} /></Field>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        <Btn busy={busy} onClick={async () => { if (await run('request_pause', { p_kind: 'space', p_minutes: 0, p_note: note.trim() })) { toast(`Sent. ${partner} has 24 hours to accept.`); nav('/') } }}>Ask {partner}</Btn>
        <p className="t-small center">{partner} has 24 hours to accept. If not, the request lapses and nothing changes.</p>
      </Bar>
    </Screen>
  )
}

export function PauseView() {
  const { me } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const p = useTable<any>('pauses', { eq: { id } }).rows?.[0]
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const mine = p?.from_id === me?.profile?.id
  if (!p) return <Screen><Top back /><Body><Skeleton h={200} /></Body></Screen>
  if (p.kind === 'timeout') return (
    <Screen>
      <Body style={{ alignItems: 'center', textAlign: 'center', paddingTop: 90, gap: 18 }}>
        <span className="a-breathe" style={{ width: 140, height: 140, borderRadius: 70, background: 'var(--raised)', border: '2px solid var(--accent)', display: 'block' }} />
        <h1 className="t-h1">Paused</h1>
        <p className="t-body sec">{mine ? 'Take your walk.' : `${partner} needed a moment.`} In about {p.minutes} minutes, you’ll each get a private reminder to come back.</p>
        <p className="t-small">{mine ? `${partner} has been told “we’re okay” first.` : '“We’re okay.” That was sent first.'}</p>
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { await run('end_pause', { p_id: id }); nav('/') }}>I’m ready to come back</Btn><p className="t-small center">No countdown, and nothing is counted.</p></Bar>
    </Screen>
  )
  if (p.status === 'asked' && !mine) return (
    <Screen>
      <Top close="/" title={`From ${partner}`} />
      <Body>
        <h1 className="t-h1">{partner} asked to take some space</h1>
        {p.note && <div className="card soft"><p className="t-label">{partner} says</p><p className="t-body">{quoteIt(p.note)}</p></div>}
        <p className="t-body" style={{ fontSize: '0.875rem' }}>If you accept, both scores freeze and the app goes quiet. Either of you can end it any time. If you don’t answer within 24 hours, nothing changes.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('accept_pause', { p_id: id })) nav('/') }}>Accept</Btn><Btn kind="link" to="/">Not now</Btn></Bar>
    </Screen>
  )
  return (
    <Screen>
      <Top back="/" title="Taking space" />
      <Body>
        <p className="t-body">{p.status === 'asked' ? `Waiting for ${partner} to accept. If they don’t within 24 hours, nothing changes.` : p.status === 'active' ? 'You’re taking space together.' : 'This pause has ended.'}</p>
        {p.status !== 'ended' && <Btn kind="secondary" busy={busy} onClick={async () => { await run('end_pause', { p_id: id }); nav('/') }}>{p.status === 'asked' ? 'Cancel the request' : 'End the pause'}</Btn>}
      </Body>
    </Screen>
  )
}

export function PausedHome({ space, score }: { space: any; score: number }) {
  const { run } = useAction()
  return (
    <Screen>
      <Body style={{ paddingTop: 70, gap: 14 }}>
        <p className="t-label">Taking space</p>
        <span className="t-hero t-num" style={{ opacity: .6 }}>{score}</span>
        <p className="t-small">Frozen since {new Date(space.accepted_at).toLocaleDateString([], { month: 'long', day: 'numeric' })}. Nothing is gained or lost while you’re taking space.</p>
        <div className="card soft"><p className="t-h3">The app is quiet for now</p><p className="t-small">No new entries, no Nibble, no reminders. Your record is here to read any time.</p></div>
      </Body>
      <Bar>
        <Btn to="/history">Read our record</Btn>
        <Btn kind="secondary" onClick={() => run('end_pause', { p_id: space.id })}>End the pause</Btn>
        <Btn kind="link" to="/unpair">Unpair</Btn>
        <p className="t-small center">Unpairing keeps both histories intact.</p>
      </Bar>
    </Screen>
  )
}

export function GoingSlower() {
  const { me } = useApp(); const nav = useNavigate()
  const h = useData<any>('get_home')
  const cur = h.data?.pace ?? {}
  const [p, setP] = useState<Record<string, boolean> | null>(null)
  const v = p ?? { fewer: cur.fewer ?? true, nonibble: cur.nonibble ?? true, light: cur.light ?? true, pauseplan: cur.pauseplan ?? true, repairfirst: cur.repairfirst ?? true }
  const { run, busy } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const set = (k: string) => (x: boolean) => setP({ ...v, [k]: x })
  return (
    <Screen>
      <Top back title="Going slower" />
      <Body tight>
        <h1 className="t-h1">Set the pace together</h1>
        <p className="t-body sec">Gentler settings for rebuilding. Either of you can change them later; {partner} sees what you chose.</p>
        <Switch checked={v.fewer} onChange={set('fewer')} label="Fewer nudges" meta="At most one a week" />
        <Switch checked={v.nonibble} onChange={set('nonibble')} label="No Nibble" meta="No quiet-days reminders" />
        <Switch checked={v.light} onChange={set('light')} label="Games start at the lightest level" meta="Say It Back and others open at level 1" />
        <Switch checked={v.pauseplan} onChange={set('pauseplan')} label="Make our Pause Plan first" meta="Before anything else, so hard moments have a plan" />
        <Switch checked={v.repairfirst} onChange={set('repairfirst')} label="Accountant leads with repair" meta="Less about patterns, more about how you’re both doing" />
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('set_pace', { p: v })) { toast('Saved for both of you'); nav(v.pauseplan ? '/games/pause_plan' : '/') } }}>Save for both of us</Btn><Btn kind="link" to="/">Skip for now</Btn></Bar>
    </Screen>
  )
}

/* ───────── life events ───────── */
const HARD = ['A job loss', 'A loss in the family', 'An illness', 'A pregnancy loss', 'A mental health crisis', 'Something else']
export function LifeEvent() {
  const nav = useNavigate()
  return (
    <Screen>
      <Top back title="Something happened" />
      <Body tight>
        <h1 className="t-h1">Mark a life event</h1>
        <p className="t-body sec">Life changes how much any of us has to give. Marking it makes the app gentler, or lets you celebrate.</p>
        <p className="t-label" style={{ marginTop: 6 }}>Something hard</p>
        {HARD.map(h => <Row key={h} title={h} onClick={() => nav(`/life/hard?t=${encodeURIComponent(h)}`)} />)}
        <p className="t-label" style={{ marginTop: 6 }}>Something good</p>
        <Row icon="star" title="A celebration" onClick={() => nav('/life/celebrate')} />
      </Body>
    </Screen>
  )
}

export function LifeHard() {
  const { me } = useApp(); const nav = useNavigate()
  const title = new URLSearchParams(location.search).get('t') ?? 'Something hard'
  const [tell, setTell] = useState(false); const [body, setBody] = useState('')
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title={title} />
      <Body>
        <h1 className="t-h1">We’re sorry</h1>
        <p className="t-body">For the next 7 days, LuvBank goes gentler for you:</p>
        {['Anything named about you weighs half as much.', `Support ${partner} gives you counts for more.`, 'Your accountant drops all score talk.', 'Nibble pauses, and gift ideas are hidden.'].map(l =>
          <p key={l} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><Icon name="heart" size={18} color="var(--accent)" style={{ flex: 'none', marginTop: 2 }} />{l}</p>)}
        <Switch checked={tell} onChange={setTell} label={`Tell ${partner} what happened`} meta={tell ? `${partner} sees your words.` : `Off: ${partner} sees only that a gentler week is on`} />
        {tell && <textarea className="textarea a-in" aria-label="What happened" value={body} onChange={e => setBody(e.target.value)} />}
        <p className="t-small">What you share here is private to you unless you turn this on.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('log_life_event', { p_kind: 'loss', p_title: tell ? title : 'A gentler week', p_body: tell ? body : '', p_slower: true })) { toast('A gentler week is on.'); nav('/') } }}>Start the gentler week</Btn></Bar>
    </Screen>
  )
}

export function LifeCelebrate() {
  const { me } = useApp(); const nav = useNavigate()
  const [w, setW] = useState('')
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title="A celebration" />
      <Body>
        <h1 className="t-h1">What are you celebrating?</h1>
        <Field label="In your own words" id="w" hint={`${partner} sees this.`}><textarea id="w" className="textarea" value={w} onChange={e => setW(e.target.value)} placeholder="Sam got the promotion." /></Field>
        <p className="t-small">It’s added to your shared record as something you share. It doesn’t change your score.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('log_life_event', { p_kind: 'celebrate', p_title: w.trim(), p_body: '', p_slower: false })) { toast(`Sent to ${partner}`); nav('/') } }}>Send to {partner}</Btn></Bar>
    </Screen>
  )
}

export function LifeList() {
  const { me } = useApp()
  const { rows } = useTable<any>('life_events', { order: 'created_at', desc: true })
  return (
    <Screen>
      <Top back="/" title="Life events" />
      <Body tight>
        {!rows ? <Skeleton h={100} /> : !rows.length ? <Empty title="Nothing marked yet" action={<Btn kind="secondary" to="/life">Mark a life event</Btn>} /> :
          rows.map(e => <Row key={e.id} icon={e.kind === 'celebrate' ? 'star' : 'heart'} title={e.title} meta={`${e.author_id === me?.profile?.id ? 'You' : me?.partner?.name} · ${when(e.created_at)}${e.body ? ` · ${e.body}` : ''}`} />)}
        <Btn kind="link" to="/life">Mark a life event</Btn>
      </Body>
    </Screen>
  )
}

/* ───────── cards & nudges ───────── */
const BRAVE = ['Can we talk about money this week?', 'I’d like to plan more time for us.', 'Something’s been on my mind. Can we find a time?']
export function NudgeCards() {
  const { me } = useApp(); const nav = useNavigate()
  const { rows } = useTable<any>('nudges', { order: 'created_at', desc: true, limit: 20 })
  const partner = me?.partner?.name ?? 'your partner'
  const weekAgo = Date.now() - 7 * 864e5
  const mineThisWeek = (k: string) => (rows ?? []).filter(n => n.from_id === me?.profile?.id && n.card.startsWith(k) && new Date(n.created_at).getTime() > weekAgo).length
  return (
    <Screen>
      <Top back title="Send a card" />
      <Body tight>
        <h1 className="t-h1">What do you want to say?</h1>
        <Row icon="heart" title="Positive notice" meta={`Unlimited · Name something ${partner} did for you. It counts right away, because you’re the one who received it.`} onClick={() => nav('/cards/notice')} />
        <Row icon="info" title="A gentle reminder" meta={`${Math.max(0, 3 - mineThisWeek('Reminder'))} of 3 left this week · Flag something small, kindly. No effect on the score by itself.`} onClick={() => nav('/cards/reminder')} />
        <Row icon="word" title="A brave conversation" meta={`${Math.max(0, 2 - mineThisWeek('Brave'))} of 2 left this week · Invite a conversation that matters.`} onClick={() => nav('/cards/brave')} />
        <p className="t-small center">This starts a conversation. It doesn’t end one.</p>
      </Body>
    </Screen>
  )
}

export function NudgeCompose() {
  const { me } = useApp(); const nav = useNavigate(); const { kind } = useParams()
  const partner = me?.partner?.name ?? 'your partner'
  const [pick, setPick] = useState<string | null>(kind === 'brave' ? BRAVE[1] : null)
  const [act, setAct] = useState<Lang | null>('words')
  const [w, setW] = useState(((useLocation().state ?? {}) as { words?: string }).words ?? '')
  const { run, busy, error } = useAction()
  const send = async () => {
    if (kind === 'notice') { if (await run('log_notice', { p_act: act, p_words: w.trim() })) { toast(`Counted. ${partner} will see what you noticed.`); nav('/') } return }
    const card = kind === 'brave' ? `Brave · ${pick}` : `Reminder · ${w.trim()}`
    if (await run('send_nudge', { p_card: card, p_words: kind === 'brave' ? w.trim() : '' })) { toast(`Sent to ${partner}`); nav('/') }
  }
  return (
    <Screen>
      <Top back title={kind === 'notice' ? 'Positive notice' : kind === 'brave' ? 'A brave conversation' : 'A gentle reminder'} />
      <Body>
        {kind === 'notice' && <>
          <h1 className="t-h1">What did {partner} do for you?</h1>
          <Choices value={act} onChange={setAct} options={ACTS(partner).map(a => ({ value: a.value, title: LANGS[a.value].title, meta: a.meta }))} />
        </>}
        {kind === 'brave' && <Choices legend="Invite a conversation" value={pick} onChange={setPick} options={BRAVE.map(b => ({ value: b, title: `“${b}”` }))} />}
        <Field label={kind === 'brave' ? 'Add your own words (optional)' : 'In your own words'} id="w" hint={`${partner} will see this.`}><textarea id="w" className="textarea" value={w} onChange={e => setW(e.target.value)} /></Field>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={kind === 'reminder' ? !w.trim() : kind === 'brave' ? !pick : !act} onClick={send}>{kind === 'notice' ? 'Count it' : `Send to ${partner}`}</Btn>
        <p className="t-small center">This starts a conversation. It doesn’t end one.</p></Bar>
    </Screen>
  )
}

export function NudgeReceived() {
  const { me, be } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const n = useTable<any>('nudges', { eq: { id } }).rows?.[0]
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  if (n && !n.seen_at && n.from_id !== me?.profile?.id) be.rpc('see_nudge', { p_id: id }).catch(() => {})
  const [kindLabel, text] = n ? n.card.split(' · ') : ['', '']
  return (
    <Screen>
      <Top close="/" title={`From ${partner}`} />
      <Body>
        {!n ? <Skeleton h={160} /> : <>
          <h1 className="t-h1">{kindLabel === 'Brave' ? `${partner} would like to talk` : `${partner} sent a gentle reminder`}</h1>
          <div className="card soft"><p className="t-label">{partner} {kindLabel === 'Brave' ? 'asks' : 'says'}</p><p className="t-body">{quoteIt(text)}{n.words ? ` ${n.words}` : ''}</p></div>
          <p className="t-body" style={{ fontSize: '0.875rem' }}>{kindLabel === 'Brave' ? 'Pick a time that works, or say this week isn’t good. Either answer is fine.' : 'No effect on the score by itself.'}</p>
        </>}
      </Body>
      {n?.card.startsWith('Brave') && <Bar>
        <Btn to="/games/good_time">Pick a time</Btn>
        <Btn kind="link" onClick={async () => { await run('send_nudge', { p_card: 'Reminder · This week isn’t good. Can we try next week?', p_words: '' }); toast(`${partner} will see that.`); nav('/') }}>Not this week</Btn>
      </Bar>}
    </Screen>
  )
}

/* ───────── waiting & unresolved ───────── */
export function StillWaiting() {
  const { me } = useApp()
  const r = useData<any>('get_record')
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const old = (r.data?.items ?? []).filter((i: any) => i.type === 'deposit' && i.status === 'pending' && i.by === me?.profile?.id && Date.now() - new Date(i.at).getTime() > 7 * 864e5)
  return (
    <Screen>
      <Top back title="Still waiting" />
      <Body tight>
        <p className="t-body sec">Things older than a week move here, out of your way. They still count once {partner} confirms. Taking one back closes it; nothing is counted.</p>
        {r.loading ? <Skeleton h={100} /> : !old.length ? <Empty title="Nothing old is waiting" /> : old.map((i: any) => (
          <div key={i.id} className="card">
            <p className="t-h3">{i.words || LANGS[i.act as Lang].title}</p><p className="t-small">{Math.floor((Date.now() - new Date(i.at).getTime()) / 864e5)} days · {EFFORT_LABEL[i.effort]}</p>
            <div className="btn-row"><Btn kind="secondary" onClick={() => toast('Left as it is.')}>Leave it</Btn><Btn kind="secondary" onClick={() => run('withdraw_deposit', { p_id: i.id })}>Take it back</Btn></div>
          </div>))}
        <div className="card soft" style={{ flexDirection: 'row', alignItems: 'center' }}><Character who={me?.profile?.accountant ?? 'owl'} size={48} />
          <span style={{ fontSize: '0.875rem' }}>{partner} has been quiet for a while. That can mean busy, or tired. It isn’t a verdict on you.</span></div>
        <Btn kind="link" to="/check-in">Talk about it in person</Btn>
      </Body>
    </Screen>
  )
}

export function CheckIn() {
  const { me } = useApp()
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title="A check-in" />
      <Body>
        <h1 className="t-h1">A gentle way to talk about it</h1>
        <p className="t-body sec">Rather than more notifications, here’s a gentle way to talk about it in person.</p>
        {['Pick a calm moment, using your Good Time to Talk card if you have one.', `Open with how you feel, not what ${partner} hasn’t done: “I miss us using this together.”`,
          'Ask, don’t assume: “Is it still useful for you? What would make it easier?”', 'Agree together what happens next, including stopping. That’s allowed.'].map((l, i) =>
          <p key={i} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><b style={{ color: 'var(--accent)' }}>{i + 1}</b>{l}</p>)}
        <div className="card soft"><p className="t-label">An option</p><p className="t-body" style={{ fontSize: '0.875rem' }}>Switch to Solo mode while staying paired. You keep logging for yourself; nothing is deleted, and {partner} can rejoin any time.</p></div>
      </Body>
      <Bar><Btn to="/games/good_time">Open our Good Time card</Btn><Btn kind="secondary" onClick={async () => { await run('update_profile', { p: { start_path: 'solo' } }); toast('Solo mode is on. You’re still paired.') }}>Switch to Solo, stay paired</Btn></Bar>
    </Screen>
  )
}

export function Unresolved() {
  const r = useData<any>('get_record')
  const list = (r.data?.items ?? []).filter((i: any) => (i.type === 'deposit' && i.status === 'didnt_land') || (i.type === 'withdrawal' && i.reply_kind === 'not_how' && !i.closed_at))
  return (
    <Screen>
      <Top back title="Unresolved" />
      <Body tight>
        <p className="t-body sec">These count nothing and cost nothing. Either of you can reopen one whenever you’re both ready.</p>
        {r.loading ? <Skeleton h={100} /> : !list.length ? <Empty title="Nothing unresolved" /> :
          list.map((i: any) => <Row key={i.id} title={i.words || 'Needs a conversation'} meta={`${i.type === 'deposit' ? 'Didn’t land' : 'Remembered differently'} · ${when(i.at)} · both sets of words kept`} to={`/history/${i.type}/${i.id}`} />)}
      </Body>
    </Screen>
  )
}

/** Several quick pending deposits, answered in one go. "Confirm all" is the same as tapping each. */
export function Digest() {
  const { me } = useApp(); const nav = useNavigate()
  const h = useData<any>('get_home')
  const { run, busy } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const list = (h.data?.decisions ?? []).filter((d: any) => d.type === 'deposit')
  return (
    <Screen>
      <Top close="/" title={`From ${partner}`} />
      <Body tight>
        <h1 className="t-h1">{list.length} things {partner} logged</h1>
        <p className="t-body sec">Collected so you can answer in one go. Nothing counts until you confirm it.</p>
        {list.map((d: any) => (
          <div key={d.id} className="card">
            <p className="t-h3">{d.words || LANGS[d.act as Lang].title}</p><p className="t-small">{LANGS[d.act as Lang].title} · {EFFORT_LABEL[d.effort]}</p>
            <div className="btn-row"><Btn kind="outline" onClick={() => run('confirm_deposit', { p_id: d.id })}>Confirm</Btn><Btn kind="outline" to={`/didnt-land/${d.id}`}>Didn’t land</Btn></div>
          </div>))}
      </Body>
      {list.length > 1 && <Bar>
        <Btn busy={busy} onClick={async () => { for (const d of list) await run('confirm_deposit', { p_id: d.id }); toast('All confirmed. Counted, together.'); nav('/') }}>Confirm all {list.length}</Btn>
        <p className="t-small center">“Confirm all” is the same as tapping each one. You can still mark any as didn’t land.</p>
      </Bar>}
    </Screen>
  )
}
