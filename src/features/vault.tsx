import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useData, useTable } from '../lib/app'
import { VAULT, VAULT_CATS, VERSES, QUOTES, DEVOTIONAL, ADVENT, MONEY_QS, PARENT_QS, DATE_IDEAS, PREMARITAL, BOUNDARY_QS, dayIndex, type Addon } from '../content/vault'
import { quoteIt, when } from '../content/copy'
import { isPersonal } from '../content/chapters'
import { PrivateTop } from './chapters'
import { CONCIERGE_FOR_EVERYONE } from '../lib/flags'
import { Screen, Top, Body, Bar, Btn, Nav, Row, Field, ErrorBox, Icon, Chip, Skeleton, Empty, Choice, toast } from '../ui/kit'

const today = () => new Date().toISOString().slice(0, 10)
const week = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) }

function useAccounts() {
  const { me } = useApp()
  const t = useTable<any>('vault_accounts')
  const live = (t.rows ?? []).filter(a => a.status !== 'closed')
  const of = (key: string) => live.find(a => a.addon === key && (a.scope === 'joint' || a.owner_id === me?.profile?.id))
  return { ...t, live, of }
}

const RANK: Record<string, number> = { together: 0, engaged: 1, married: 2 }
function useReached() {
  const { me } = useApp()
  const ch = me?.couple?.status === 'active' ? (me.couple.chapter ?? 'together') : 'none'
  return (v: Addon) => !v.chapter || (ch in RANK && RANK[ch] >= RANK[v.chapter])
}

/* ───────── the Vault home and catalog ───────── */
export function Vault() {
  const { me } = useApp()
  const partner = me?.partner?.name ?? 'your partner'
  const { live, rows, error, retry } = useAccounts()
  const reached = useReached()
  const asked = live.filter(a => a.status === 'asked' && !a.consented.includes(me?.profile?.id))
  const mine = live.filter(a => a.status === 'active')
  // While the Concierge is open for testing, single, dating and starting-again accounts see only it here.
  if (me?.couple?.status !== 'active' && isPersonal(me?.profile?.start_path)) return (
    <Screen>
      <PrivateTop title="LuvVault" back="/dating" />
      <Body tight>
        <Row icon="gift" title="Concierge" meta="Gifts, plans and help for someone you love, from what you notice" to="/concierge" right={<Chip>Testing</Chip>} />
        <p className="t-small">Open for testing. The Concierge is made for couples. It won’t be available to single people when LuvBank opens to the public.</p>
        <p className="t-small">The rest of the Vault opens once you pair with someone.</p>
      </Body>
    </Screen>
  )
  return (
    <Screen>
      <Top back="/" title="LuvVault" />
      <Body tight>
        <p className="t-body sec" style={{ fontSize: '0.875rem', order: -2 }}>Add-ons for the parts of your life the ledger doesn’t cover. Nothing in the Vault ever counts toward your score.</p>
        {error && <ErrorBox onRetry={retry}>Your Vault didn’t load. Nothing in it has changed.</ErrorBox>}
        {(CONCIERGE_FOR_EVERYONE || me?.couple?.status === 'active') && <>
          <Row icon="gift" title="Concierge" meta={me?.couple?.status === 'active' ? `Gifts, plans and help for ${partner}, from what you notice` : 'Gifts, plans and help for someone you love, from what you notice'} to="/concierge" right={CONCIERGE_FOR_EVERYONE && me?.couple?.status !== 'active' ? <Chip>Testing</Chip> : undefined} />
          {CONCIERGE_FOR_EVERYONE && me?.couple?.status !== 'active' && isPersonal(me?.profile?.start_path) && <p className="t-small">Open for testing. The Concierge is made for couples. It won’t be available to single people when LuvBank opens to the public.</p>}
        </>}
        {asked.map(a => <Row key={a.id} icon={VAULT[a.addon]?.icon ?? 'star'} title={`${partner} asked to open ${VAULT[a.addon]?.name}`} meta="Joint · it opens once you say yes" to={`/vault/${a.addon}`} right={<Chip tone="brand">Your answer</Chip>} />)}
        {rows === null && !error ? <Skeleton h={120} /> : mine.length > 0 && <>
          <p className="t-label" style={{ marginTop: 6 }}>Open</p>
          {mine.map(a => <Row key={a.id} icon={VAULT[a.addon]?.icon ?? 'star'} title={VAULT[a.addon]?.name ?? a.addon} meta={a.scope === 'joint' ? `Joint with ${partner}` : 'Just for you'} to={`/vault/${a.addon}`} />)}
        </>}
        {VAULT_CATS.map(cat => {
          const items = Object.values(VAULT).filter(v => v.cat === cat && !mine.some(a => a.addon === v.key))
          if (!items.length) return null
          const locked = items.every(v => !reached(v))
          const label = cat === 'Engaged' ? (locked ? 'Opens when you’re engaged' : 'For your chapter · engaged') : cat === 'Married' ? (locked ? 'Opens when you’re married' : 'For your chapter · married') : cat
          return <div key={cat} className="list" style={{ marginTop: 6, order: locked ? 2 : cat === 'Engaged' || cat === 'Married' ? -1 : 0 }}><p className="t-label">{label}</p>
            {items.map(v => <Row key={v.key} icon={v.icon} title={v.name} meta={v.short} to={`/vault/${v.key}`} right={<Chip>{!reached(v) ? 'Later' : v.careOnly ? 'Coming' : v.scope === 'joint' ? 'Joint' : 'Personal'}</Chip>} />)}</div>
        })}
        <p className="t-small">Joint add-ons open only when you both say yes. Either of you can close one any time.</p>
      </Body>
      <Nav active="us" />
    </Screen>
  )
}

export function VaultAddon() {
  const { key = '' } = useParams()
  const v = VAULT[key]
  const acc = useAccounts(); const nav = useNavigate()
  if (!v) return <Screen><Top back="/vault" /><Body><ErrorBox title="That add-on isn’t here">Go back to the Vault.</ErrorBox></Body></Screen>
  if (acc.rows === null && !acc.error) return <Screen><Top back="/vault" title={v.name} /><Body><Skeleton h={200} /></Body></Screen>
  const a = acc.of(key)
  if (!a || a.status !== 'active') return <AddonIntro v={v} a={a} />
  const B = BODIES[key]
  return (
    <Screen>
      <Top back="/vault" title={v.name} right={<button className="icon-btn" aria-label={`${v.name} settings`} onClick={() => nav(`/vault/${key}/settings`)}><Icon name="gear" /></button>} />
      {B ? <B a={a} v={v} /> : <Body><p className="t-body">{v.desc}</p></Body>}
    </Screen>
  )
}

function AddonIntro({ v, a }: { v: Addon; a?: any }) {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const paired = me?.couple?.status === 'active'
  const { run, busy, error } = useAction()
  const reached = useReached()
  if (!reached(v)) return (
    <Screen><Top back="/vault" title={v.name} />
      <Body><Empty title={`Opens when you’re ${v.chapter}`} action={<Btn kind="secondary" to="/chapters">See your chapters</Btn>}>{v.desc}</Empty></Body></Screen>)
  const iAsked = a?.status === 'asked' && a.consented.includes(me?.profile?.id)
  const theyAsked = a?.status === 'asked' && !iAsked
  const open = async () => { if (await run('vault_open', { p_addon: v.key, p_scope: v.scope })) { toast(v.scope === 'joint' && !theyAsked ? `Asked. It opens once ${partner} says yes.` : `${v.name} is open.`); nav(`/vault/${v.key}`, { replace: true }) } }
  return (
    <Screen>
      <Top back="/vault" title={v.name} />
      <Body>
        <span style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--raised)', display: 'grid', placeItems: 'center', color: 'var(--accent)' }}><Icon name={v.icon} size={30} /></span>
        <h1 className="t-h1">{v.name}</h1>
        <p className="t-body sec">{v.desc}</p>
        {v.careOnly ? <div className="card soft"><p className="t-h3">Real help, right now</p><p className="t-small">Talk to someone trained, today. It’s private and free.</p><Btn kind="secondary" to="/safety">See support lines</Btn></div> : <>
          {v.sees && <div className="card" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 4 }}>What {partner} sees</p>{v.sees.map(([k, s]) => <div key={k} className="kv"><span>{k}</span><b style={{ color: s === 'Never' || s.startsWith('Never') ? 'var(--sec)' : 'var(--text)' }}>{s}</b></div>)}</div>}
          {v.scope === 'personal' && <p className="t-small">Just for you. {partner} never sees this add-on, or that you opened it.</p>}
          {v.scope === 'joint' && !paired && <p className="t-small">Joint add-ons open once you’ve paired with your partner.</p>}
          {theyAsked && <Chip tone="brand">{partner} asked to open this together</Chip>}
          {error && <ErrorBox title="It didn’t open">Nothing changed. {error}</ErrorBox>}
        </>}
      </Body>
      {!v.careOnly && <Bar>
        <Btn busy={busy} disabled={iAsked || (v.scope === 'joint' && !paired)} onClick={open}>{iAsked ? `Waiting for ${partner}` : theyAsked ? 'Say yes, open it together' : v.scope === 'joint' ? `Ask ${partner} to open it together` : 'Open it for me'}</Btn>
        {iAsked && <Btn kind="link" onClick={async () => { await run('vault_close', { p_id: a.id }); nav('/vault') }}>Cancel the request</Btn>}
        {theyAsked && <Btn kind="link" onClick={async () => { await run('vault_close', { p_id: a.id }); toast('Declined. Nothing was opened.'); nav('/vault') }}>Not now</Btn>}
        <p className="t-small center">Nothing here counts toward your score.</p>
      </Bar>}
    </Screen>
  )
}

export function VaultSettings() {
  const { key = '' } = useParams(); const nav = useNavigate(); const { me } = useApp()
  const v = VAULT[key]; const acc = useAccounts(); const a = acc.of(key)
  const { run, busy } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  if (!v || !a) return <Screen><Top back="/vault" /><Body><Skeleton h={120} /></Body></Screen>
  return (
    <Screen><Top back={`/vault/${key}`} title={`${v.name} settings`} />
      <Body>
        <div className="card" style={{ gap: 0 }}><div className="kv"><span>Type</span><b>{a.scope === 'joint' ? `Joint with ${partner}` : 'Just for you'}</b></div><div className="kv"><span>Opened</span><b>{when(a.created_at)}</b></div></div>
        {v.sees && <div className="card" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 4 }}>What {partner} sees</p>{v.sees.map(([k, s]) => <div key={k} className="kv"><span>{k}</span><b>{s}</b></div>)}</div>}
        <p className="t-small">{a.scope === 'joint' ? `Closing it closes it for you both. What you wrote stays in your shared history, and ${partner} is told it was closed.` : 'Closing it keeps what you wrote, private to you.'}</p>
      </Body>
      <Bar><Btn kind="secondary" busy={busy} onClick={async () => { if (await run('vault_close', { p_id: a.id })) { toast(`${v.name} is closed.`); nav('/vault') } }}>Close {v.name}</Btn></Bar>
    </Screen>)
}

/* ───────── add-on bodies ───────── */
type BodyP = { a: any; v: Addon }
function useEntries(a: any) {
  const { rows, retry, error } = useTable<any>('vault_entries', { eq: { account_id: a.id }, order: 'created_at', desc: true, limit: 60 })
  return { entries: rows ?? [], loading: rows === null && !error, error, retry }
}

function Daily({ list, label }: { list: [string, string][]; label: string }) {
  const [off, setOff] = useState(0)
  const [t, r] = list[(dayIndex() + off) % list.length]
  return (
    <Body>
      <p className="t-label">{label}</p>
      <div className="card a-flip" key={off} style={{ minHeight: 200, justifyContent: 'center' }}>
        <p className="t-h1" style={{ fontSize: '1.625rem', lineHeight: 1.25 }}>{quoteIt(t)}</p><p className="t-small">{r}</p>
      </div>
      <div className="btn-row"><Btn kind="secondary" disabled={off === 0} onClick={() => setOff(off - 1)}>Previous</Btn><Btn kind="secondary" onClick={() => setOff(off + 1)}>Another</Btn></div>
      <p className="t-small">A new one each morning. Nothing here counts toward your score.</p>
    </Body>
  )
}

function Gratitude({ a }: BodyP) {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const { entries, loading, retry } = useEntries(a)
  const [w, setW] = useState(''); const { run, busy, error } = useAction()
  return (
    <>
      <Body>
        <Field label="What did you notice today?" id="g" hint="Private to you."><textarea id="g" className="textarea" value={w} onChange={e => setW(e.target.value)} placeholder={`${partner} made the coffee without being asked.`} /></Field>
        {error && <ErrorBox title="Your note didn’t save">Your words are still here. {error}</ErrorBox>}
        <p className="t-label">Your notes</p>
        {loading ? <Skeleton h={80} /> : !entries.length ? <p className="t-small">Your first note will show here.</p> : entries.map(e => (
          <div key={e.id} className="card"><p className="t-body">{e.body.text}</p><span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="t-small">{when(e.created_at)}</span>
            {me?.couple?.status === 'active' && <Btn kind="link" style={{ width: 'auto' }} onClick={() => nav('/cards/notice', { state: { words: e.body.text } })}>Send it to {partner}</Btn>}</span></div>))}
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: 'note', p_body: { text: w.trim() } })) { setW(''); retry(); toast('Saved. Only you can see it.') } }}>Save the note</Btn></Bar>
    </>)
}

function Pray({ a }: BodyP) {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const { entries, loading, retry } = useEntries(a)
  const [w, setW] = useState(''); const [priv, setPriv] = useState(false)
  const { run, busy, error } = useAction()
  const reqs = entries.filter(e => e.kind === 'request')
  const prayed = (id: string, by?: string) => entries.some(e => e.kind === 'prayed' && e.body.ref === id && (!by || e.author_id === by))
  return (
    <>
      <Body>
        <Field label="Add a prayer request" id="p"><textarea id="p" className="textarea" value={w} onChange={e => setW(e.target.value)} placeholder="For my mum’s appointment on Thursday." /></Field>
        <Choice multi checked={priv} onClick={() => setPriv(!priv)} title="Keep this one private" meta={`${partner} won’t see it`} />
        {error && <ErrorBox title="It didn’t save">Your words are still here. {error}</ErrorBox>}
        <p className="t-label">Requests</p>
        {loading ? <Skeleton h={80} /> : !reqs.length ? <p className="t-small">Requests you both add show here.</p> : reqs.map(e => {
          const mine = e.author_id === me?.profile?.id
          return (
            <div key={e.id} className="card">
              <p className="t-label">{mine ? 'You' : partner}{!e.shared ? ' · private' : ''} · {when(e.created_at)}</p>
              <p className="t-body">{e.body.text}</p>
              {!mine && (prayed(e.id, me?.profile?.id) ? <Chip tone="ok">You prayed for this</Chip>
                : <Btn kind="secondary" disabled={busy} onClick={async () => { await run('vault_add', { p_account: a.id, p_kind: 'prayed', p_body: { ref: e.id } }); retry() }}>I prayed for this</Btn>)}
              {mine && e.shared && prayed(e.id) && !prayed(e.id, me?.profile?.id) && <p className="t-small" style={{ color: 'var(--ok)' }}>{partner} prayed for this</p>}
            </div>)
        })}
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: 'request', p_body: { text: w.trim() }, p_shared: !priv })) { setW(''); setPriv(false); retry(); toast(priv ? 'Saved privately.' : `Added. ${partner} can see it.`) } }}>Add the request</Btn></Bar>
    </>)
}

/** Sealed two-person answer, reusing the game engine: neither sees the other's until both answer. */
function SealedAnswer({ game, period, prompt, label }: { game: string; period: string; prompt: string; label: string }) {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const st = useData<any>('game_open', { p_game: game, p_period: period })
  const [w, setW] = useState('')
  const { run, busy, error } = useAction()
  const s = st.data
  if (st.loading) return <Skeleton h={120} />
  if (st.error) return <ErrorBox onRetry={st.retry}>{st.error}</ErrorBox>
  return (
    <div className="list">
      <div className="card"><p className="t-label">{label}</p><p className="t-h2">{prompt}</p></div>
      {s.revealed ? <>
        <div className="card a-flip"><p className="t-label">You</p><p className="t-body">{quoteIt(s.mine.answers.text)}</p></div>
        <div className="card a-flip" style={{ animationDelay: '.15s' }}><p className="t-label">{partner}</p><p className="t-body">{quoteIt(s.partner.answers.text)}</p></div>
      </> : s.mine?.finished ? <p className="t-small">Your answer is sealed. It opens when {partner} answers too.</p> : <>
        {s.partner_finished && <Chip tone="brand">{partner} has answered. Your turn.</Chip>}
        <Field label="Your answer" id={`a-${game}`} hint={`${partner} sees it once you’ve both answered.`}><textarea id={`a-${game}`} className="textarea" value={w} onChange={e => setW(e.target.value)} /></Field>
        {error && <ErrorBox title="It didn’t save">Your words are still here. {error}</ErrorBox>}
        <Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('game_save', { p_session: s.session.id, p_answers: { text: w.trim() }, p_finished: true })) st.retry() }}>Seal my answer</Btn>
      </>}
    </div>)
}

function Devo() {
  const start = useData<any>('game_list')
  const first = (start.data ?? []).filter((s: any) => s.game === 'devo').map((s: any) => s.period).sort()[0]
  const day = first ? Math.min(6, Math.floor((Date.parse(today()) - Date.parse(first)) / 86400000)) : 0
  const d = DEVOTIONAL[day]
  return (
    <Body>
      <p className="t-label">Day {day + 1} of 7 · {d.title}</p>
      <div className="card soft"><p className="t-h3">{quoteIt(d.text)}</p><p className="t-small">{d.ref} · World English Bible</p></div>
      <p className="t-body" style={{ fontSize: '0.9375rem' }}>{d.thought}</p>
      <SealedAnswer game="devo" period={today()} prompt={d.q} label="Talk about it" />
    </Body>)
}

function Advent() {
  const n = new Date(); const day = n.getMonth() === 11 ? n.getDate() : 0
  if (!day || day > 24) return <Body><Empty title="Advent opens on December 1">One small prompt a day, from the 1st to the 24th.</Empty></Body>
  return (
    <Body>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 5 }}>{Array.from({ length: 24 }, (_, i) => <span key={i} className="t-num" style={{ aspectRatio: '1', borderRadius: 8, display: 'grid', placeItems: 'center', fontSize: '0.8125rem', background: i + 1 === day ? 'var(--accent)' : i + 1 < day ? 'var(--raised)' : 'transparent', color: i + 1 === day ? 'var(--on-accent)' : 'var(--sec)', border: '1px solid var(--line)' }}>{i + 1}</span>)}</div>
      <SealedAnswer game="advent" period={today()} prompt={ADVENT[day - 1]} label={`December ${day}`} />
    </Body>)
}

function Money({ a }: BodyP) {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const { entries, retry } = useEntries(a)
  const goal = entries.find(e => e.kind === 'goal')
  const [g, setG] = useState(''); const { run, busy } = useAction()
  const q = MONEY_QS[Math.floor(dayIndex() / 7) % MONEY_QS.length]
  return (
    <Body>
      <p className="t-small">LuvBank never connects to your bank, and never tracks who paid for what.</p>
      {goal ? <div className="card"><p className="t-label">Your shared goal</p><p className="t-h2">{goal.body.text}</p><p className="t-small">Set by {goal.author_id === me?.profile?.id ? 'you' : partner} · {when(goal.created_at)}</p></div> : <>
        <Field label="One goal for both of you" id="mg"><input id="mg" className="input" value={g} onChange={e => setG(e.target.value)} placeholder="A weekend away in the spring" /></Field>
        <Btn kind="secondary" busy={busy} disabled={!g.trim()} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: 'goal', p_body: { text: g.trim() } })) retry() }}>Set the goal</Btn></>}
      <SealedAnswer game="money" period={week()} prompt={q} label="This week’s money question" />
    </Body>)
}

function Parent({ a }: BodyP) {
  const nav = useNavigate(); const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const { entries, retry } = useEntries(a)
  const [w, setW] = useState(''); const { run, busy } = useAction()
  const q = PARENT_QS[Math.floor(dayIndex() / 7) % PARENT_QS.length]
  return (
    <Body>
      <p className="t-small">No tallies of who did more. Taking a bedtime can become a deposit, and {partner} confirms it like any other.</p>
      <Btn kind="secondary" onClick={() => nav('/log/deposit', { state: { act: 'acts', words: 'Took bedtime tonight' } })}>I took bedtime, log it</Btn>
      <Field label="A kid moment to remember" id="km"><input id="km" className="input" value={w} onChange={e => setW(e.target.value)} /></Field>
      <Btn kind="secondary" busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: 'moment', p_body: { text: w.trim() } })) { setW(''); retry() } }}>Save the moment</Btn>
      {entries.filter(e => e.kind === 'moment').slice(0, 6).map(e => <div key={e.id} className="card soft"><p className="t-body">{e.body.text}</p><p className="t-small">{e.author_id === me?.profile?.id ? 'You' : partner} · {when(e.created_at)}</p></div>)}
      <SealedAnswer game="parent" period={week()} prompt={q} label="This week’s check-in" />
    </Body>)
}

function DateNight({ a }: BodyP) {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const { entries, retry } = useEntries(a)
  const [pick, setPick] = useState<string | null>(null); const [at, setAt] = useState('')
  const { run, busy } = useAction()
  const plans = entries.filter(e => e.kind === 'plan').sort((x, y) => x.body.at.localeCompare(y.body.at))
  const ics = (p: any) => { const d = new Date(p.body.at); const f = (x: Date) => x.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
    const blob = new Blob([`BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:${p.id}\nDTSTART:${f(d)}\nDTEND:${f(new Date(+d + 7200000))}\nSUMMARY:${p.body.title}\nEND:VEVENT\nEND:VCALENDAR`], { type: 'text/calendar' })
    const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = 'date-night.ics'; l.click() }
  return (
    <>
      <Body>
        {plans.length > 0 && <><p className="t-label">Planned</p>{plans.map(p => <div key={p.id} className="card"><p className="t-h3">{p.body.title}</p>
          <p className="t-small">{new Date(p.body.at).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · planned by {p.author_id === me?.profile?.id ? 'you' : partner}</p>
          <Btn kind="link" style={{ width: 'auto', alignSelf: 'flex-start' }} onClick={() => ics(p)}>Add to my calendar</Btn></div>)}</>}
        <p className="t-label">Pick an idea</p>
        <div className="list">{DATE_IDEAS.map(([t, m]) => <Choice key={t} checked={pick === t} onClick={() => setPick(t)} title={t} meta={m} />)}</div>
        <Field label="When" id="dt"><input id="dt" type="datetime-local" className="input" value={at} onChange={e => setAt(e.target.value)} /></Field>
      </Body>
      <Bar><Btn busy={busy} disabled={!pick || !at} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: 'plan', p_body: { title: pick, at: new Date(at).toISOString() } })) { setPick(null); setAt(''); retry(); toast(`Planned. ${partner} can see it.`) } }}>Plan it</Btn>
        <p className="t-small center">Only the title and the time are shared.</p></Bar>
    </>)
}

function ListAddon({ a, kind, fields, empty }: BodyP & { kind: string; fields: [string, string, string][]; empty: string }) {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const { entries, retry } = useEntries(a)
  const [v, setV] = useState<Record<string, string>>({}); const { run, busy } = useAction()
  const items = entries.filter(e => e.kind === kind)
  const days = (d: string) => { const n = new Date(d); const t = new Date(); n.setFullYear(t.getFullYear()); if (n < t) n.setFullYear(t.getFullYear() + 1); return Math.ceil((+n - +t) / 86400000) }
  return (
    <Body>
      {fields.map(([id, label, type]) => <Field key={id} label={label} id={id}><input id={id} type={type} className="input" value={v[id] ?? ''} onChange={e => setV({ ...v, [id]: e.target.value })} /></Field>)}
      <Btn kind="secondary" busy={busy} disabled={fields.some(([id]) => !(v[id] ?? '').trim())} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: kind, p_body: v })) { setV({}); retry() } }}>Add it</Btn>
      {!items.length ? <p className="t-small">{empty}</p> : items.map(e => (
        <div key={e.id} className="card soft"><p className="t-h3">{e.body.title}</p>
          <p className="t-small">{kind === 'date' ? `${new Date(e.body.date).toLocaleDateString([], { month: 'long', day: 'numeric' })} · in ${days(e.body.date)} days` : e.body.moment}</p>
          <p className="t-small">Added by {e.author_id === me?.profile?.id ? 'you' : partner}</p></div>))}
    </Body>)
}

function Distance() {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const { run, busy } = useAction()
  const [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t) }, [])
  return (
    <Body>
      <div className="card"><p className="t-label">Your time</p><p className="t-hero t-num" style={{ fontSize: '2.75rem' }}>{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p><p className="t-small">{Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ')}</p></div>
      <Btn busy={busy} onClick={async () => { if (await run('send_nudge', { p_card: 'Thinking of you', p_words: '' })) toast(`Sent to ${partner}`) }}>Send “thinking of you”</Btn>
      <p className="t-small">A soft tap with no reply needed. It never counts toward your score.</p>
    </Body>)
}

function Calm() {
  const [on, setOn] = useState(false); const [phase, setPhase] = useState<'in' | 'out'>('in')
  useEffect(() => { if (!on) return; let p: 'in' | 'out' = 'in'; let t: number
    const step = () => { setPhase(p); t = window.setTimeout(() => { p = p === 'in' ? 'out' : 'in'; step() }, p === 'in' ? 4000 : 6000) }; step(); return () => clearTimeout(t) }, [on])
  return (
    <Body style={{ alignItems: 'center', paddingTop: 30, gap: 24 }}>
      <span aria-hidden style={{ width: 200, height: 200, borderRadius: 100, background: 'var(--accent)', opacity: .85, transition: `transform ${phase === 'in' ? 4 : 6}s ease-in-out`, transform: on && phase === 'in' ? 'scale(1)' : 'scale(.55)' }} />
      <p className="t-h2" aria-live="polite">{!on ? 'Breathe in for four, out for six' : phase === 'in' ? 'Breathe in' : 'Breathe out'}</p>
      <Btn kind={on ? 'secondary' : 'primary'} onClick={() => setOn(!on)}>{on ? 'Stop' : 'Start'}</Btn>
      <p className="t-small center">Stay as long as you need.</p>
    </Body>)
}

function Premarital() {
  const [i, setI] = useState(() => Math.floor(dayIndex() / 7) % PREMARITAL.length)
  return (
    <Body>
      <div className="seg">{[-1, 1].map(d => <button key={d} onClick={() => setI((i + d + PREMARITAL.length) % PREMARITAL.length)}>{d < 0 ? 'Previous talk' : 'Next talk'}</button>)}</div>
      <SealedAnswer key={i} game="premarital" period={String(i)} prompt={PREMARITAL[i]} label={`Talk ${i + 1} of ${PREMARITAL.length}`} />
      <p className="t-small">Answer privately. You read each other’s answers once you’ve both written, then talk it through in person.</p>
    </Body>)
}
function Boundaries() {
  const q = BOUNDARY_QS[Math.floor(dayIndex() / 7) % BOUNDARY_QS.length]
  return <Body><SealedAnswer game="boundaries" period={week()} prompt={q} label="This week’s question" /></Body>
}
function Vows({ a }: BodyP) {
  const { entries, retry } = useEntries(a)
  const [w, setW] = useState(''); const { run, busy, error } = useAction()
  const last = entries.find(e => e.kind === 'draft')
  useEffect(() => { if (last && !w) setW(last.body.text) }, [last?.id]) // eslint-disable-line
  return (
    <>
      <Body>
        <p className="t-small">Only you see this. Nothing is shared unless you choose to read it out loud.</p>
        <Field label="Your vows" id="vw"><textarea id="vw" className="textarea" style={{ minHeight: 220 }} value={w} onChange={e => setW(e.target.value)} placeholder="Start with a moment, not a promise." /></Field>
        {error && <ErrorBox title="Your draft didn’t save">Your words are still here. {error}</ErrorBox>}
        {last && <p className="t-small">Last saved {when(last.created_at)}</p>}
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('vault_add', { p_account: a.id, p_kind: 'draft', p_body: { text: w } })) { retry(); toast('Saved. Only you can see it.') } }}>Save draft</Btn></Bar>
    </>)
}

const BODIES: Record<string, (p: BodyP) => any> = {
  premarital: () => <Premarital />, boundaries: () => <Boundaries />, vows: Vows,
  wedding: (p) => <ListAddon {...p} kind="todo" fields={[['title', 'Something that needs doing', 'text']]} empty="Add the first thing. Who does what is never counted." />,
  verse: () => <Daily list={VERSES} label="Today’s verse · World English Bible" />,
  quote: () => <Daily list={QUOTES} label="Today’s line" />,
  faith_voice: () => <Body><div className="card soft"><p className="t-h3">On</p><p className="t-small">Your accountant may add a short verse to their notes now and then. Only you see it.</p></div></Body>,
  gratitude: Gratitude, pray: Pray, devo: Devo, advent: Advent, money: Money, parent: Parent, date: DateNight, distance: Distance, calm: Calm,
  songs: (p) => <ListAddon {...p} kind="song" fields={[['title', 'Song', 'text'], ['moment', 'The moment it belongs to', 'text']]} empty="Your first song will show here." />,
  celebrate: (p) => <ListAddon {...p} kind="date" fields={[['title', 'What we’re celebrating', 'text'], ['date', 'Date', 'date']]} empty="Anniversaries and milestones you add show here." />,
}
