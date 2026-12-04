import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useData } from '../lib/app'
import { ACT_DONE, DL_LABEL, LANGS, NAMED_LABEL, REPLY_LABEL, quoteIt, when, type Lang } from '../content/copy'
import { Screen, Top, Body, Bar, Btn, Nav, Icon, Chip, ErrorBox, Skeleton, Empty } from '../ui/kit'

type Rec = { items: any[]; score: number; stage: string; paired_at: string; trend: { week: string; score: number }[]; stages: any[];
  totals: { deposits: number; mine: number; repairs: number; weeks: number; by_act: Record<string, number> } }

const dayKey = (iso: string) => { const d = new Date(iso); const n = new Date(); const diff = Math.floor((new Date(n.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5)
  return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : diff < 7 ? d.toLocaleDateString([], { weekday: 'long' }) : d.toLocaleDateString([], { day: 'numeric', month: 'long' }) }

export function History() {
  const { me } = useApp()
  const r = useData<Rec>('get_record')
  const [tab, setTab] = useState<'all' | 'deposit' | 'withdrawal'>('all')
  const myId = me?.profile?.id; const partner = me?.partner?.name ?? 'your partner'
  const items = (r.data?.items ?? []).filter(i => tab === 'all' || i.type === tab)
  const groups = useMemo(() => { const g: [string, any[]][] = []; for (const i of items) { const k = dayKey(i.at); const last = g[g.length - 1]; if (last && last[0] === k) last[1].push(i); else g.push([k, [i]]) } return g }, [items])
  return (
    <Screen>
      <Top title="Your record" right={<Link to="/trend" className="icon-btn" aria-label="Score over time"><Icon name="chart" /></Link>} />
      <div style={{ padding: '0 20px 8px' }}>
        <div className="seg" role="group" aria-label="Filter">{([['all', 'Everything'], ['deposit', 'Deposits'], ['withdrawal', 'Withdrawals']] as const).map(([k, l]) =>
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      </div>
      <Body tight>
        {r.loading ? [0, 1, 2, 3].map(i => <Skeleton key={i} h={64} />)
          : r.error ? <ErrorBox onRetry={r.retry}>This list didn’t load. Nothing was changed.</ErrorBox>
          : !items.length ? <Empty title="Your record starts here" action={<Btn to="/log/deposit" style={{ marginTop: 8 }}>Log something</Btn>}>The first thing you or {partner} confirms will appear here, with the day it happened.</Empty>
          : groups.map(([k, list], gi) => (
            <section key={k} className="list a-in" style={{ animationDelay: `${gi * 50}ms` }}>
              <p className="t-label">{k}</p>
              {list.map(i => <LedgerRow key={i.id} i={i} myId={myId} partner={partner} />)}
            </section>))}
        {!!items.length && <p className="t-small center" style={{ marginTop: 8 }}>That’s everything since you paired{r.data?.paired_at ? ` on ${new Date(r.data.paired_at).toLocaleDateString([], { day: 'numeric', month: 'long' })}` : ''}.</p>}
        <Link to="/stats" className="btn btn-link">How you show up</Link>
      </Body>
      <Nav active="record" />
    </Screen>
  )
}

function LedgerRow({ i, myId, partner }: { i: any; myId?: string; partner: string }) {
  const mine = i.by === myId
  let title = '', meta = '', value: string | null = null, tone: 'ok' | 'clay' | '' = '', chip: string | null = null
  if (i.type === 'deposit') {
    title = i.words || ACT_DONE[i.act as Lang](mine ? partner : 'you')
    if (i.status === 'confirmed') { meta = mine ? `${partner} confirmed` : 'You confirmed'; value = `+${i.value}`; tone = 'ok' }
    else if (i.status === 'pending') { meta = mine ? `Waiting for ${partner}` : 'Waiting for you'; chip = 'Pending' }
    else if (i.status === 'didnt_land') { meta = 'Needs a conversation'; chip = 'Open' }
    else { meta = 'Talked through · not counted'; value = '—' }
  } else {
    title = i.words
    const repaired = i.repairs?.length
    meta = (mine ? 'Named by you' : `Named by ${partner}`) + (i.reply_kind ? ` · ${REPLY_LABEL[i.reply_kind]}` : i.later_at ? ' · needs a little time' : ' · waiting for a reply')
    if (i.weight) { value = `−${i.weight}`; tone = 'clay' }
    else if (i.reply_kind === 'not_how') chip = 'Held'
    if (repaired) meta += ' · repaired'
  }
  return (
    <Link to={`/history/${i.type}/${i.id}`} className="row" style={{ minHeight: 64 }}>
      <span className="well" style={i.type === 'withdrawal' ? { background: 'var(--clay-bg)', color: 'var(--clay)' } : {}}><Icon name={i.type === 'deposit' ? 'heart' : 'word'} /></span>
      <span className="grow"><span className="t-h3" style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{i.type === 'withdrawal' ? quoteIt(title) : title}</span><span className="t-small">{meta}</span></span>
      {value ? <span className="t-num" style={{ fontWeight: 600, color: tone === 'ok' ? 'var(--ok)' : tone === 'clay' ? 'var(--clay)' : 'var(--sec)' }}>{value}</span> : chip ? <Chip>{chip}</Chip> : null}
    </Link>
  )
}

/** One entry with everything attached to it: replies and repairs sit beside, never replace. */
export function EntryDetail() {
  const { type, id } = useParams(); const nav = useNavigate()
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'; const myId = me?.profile?.id
  const r = useData<Rec>('get_record')
  const i = r.data?.items.find(x => x.id === id && x.type === type)
  const { run, busy, error } = useAction()
  if (r.loading) return <Screen><Top back /><Body><Skeleton h={240} /></Body></Screen>
  if (r.error || !i) return <Screen><Top back /><Body><ErrorBox onRetry={r.retry}>{r.error ?? 'That entry isn’t in your record.'}</ErrorBox></Body></Screen>
  const mine = i.by === myId
  const who = (b: string) => b === myId ? 'You' : partner

  if (i.type === 'deposit') return (
    <Screen>
      <Top back title={i.status === 'didnt_land' ? 'Needs a conversation' : 'Deposit'} />
      <Body>
        <div className="chips"><Chip tone="accent">{LANGS[i.act as Lang].title}</Chip>{i.status === 'confirmed' && <Chip tone="ok">Counted · +{i.value}</Chip>}{i.status === 'pending' && <Chip>Pending</Chip>}</div>
        <h1 className="t-h1">{ACT_DONE[i.act as Lang](mine ? partner : 'you')}</h1>
        <div className="card"><p className="t-label">{mine ? 'You said' : `${partner} said`}</p><p className="t-body">{quoteIt(i.words || '…')}</p><p className="t-small">{when(i.at)}</p></div>
        {i.dl_reason && <div className="card clayed"><p className="t-label clay">{mine ? partner : 'You'} said · {DL_LABEL[i.dl_reason]}</p>{i.dl_words && <p className="t-body">{quoteIt(i.dl_words)}</p>}</div>}
        {i.status === 'didnt_land' && <p className="t-small" style={{ color: 'var(--text)' }}>Nothing was counted either way. It stays here until one of you closes it.</p>}
        {i.status === 'pending' && !mine && <Btn to={`/confirm/${i.id}`}>Confirm or answer</Btn>}
        {error && <ErrorBox title="That didn’t save">{error}</ErrorBox>}
      </Body>
      {i.status === 'didnt_land' && <Bar>
        {!mine && <Btn busy={busy} onClick={async () => { if (await run('resolve_conversation', { p_id: i.id, p_count: true })) nav('/history') }}>We talked. Count it</Btn>}
        <Btn kind="secondary" busy={busy} onClick={async () => { if (await run('resolve_conversation', { p_id: i.id, p_count: false })) nav('/history') }}>We talked. Let it go</Btn>
        <p className="t-small center">Two people can both be telling the truth about the same week.</p>
      </Bar>}
    </Screen>
  )

  const canRepair = !mine && (i.reply_kind === 'fair' || i.reply_kind === 'more') && !i.repairs?.length
  const showSeen = mine && (i.reply_kind === 'more' || i.reply_kind === 'not_how') && !i.closed_at
  return (
    <Screen>
      <Top back title={mine ? 'What you named' : `What ${partner} named`} />
      <Body>
        <div className="card clayed a-in"><p className="t-label clay">{mine ? 'You named' : `${partner} named`} · {when(i.at)}</p><p className="t-body">{quoteIt(i.words)}</p><p className="t-small">{NAMED_LABEL[i.kind]}</p></div>
        {i.reply_kind ? <div className="card a-in d2"><p className="t-label">{who(i.for)} replied · {REPLY_LABEL[i.reply_kind]}</p>{i.reply_words && <p className="t-body">{quoteIt(i.reply_words)}</p>}<p className="t-small">{when(i.replied_at)}</p></div>
          : <div className="card soft"><p className="t-small">{mine ? (i.later_at ? `${partner} needs a little time.` : i.read_at ? `${partner} read it.` : `Waiting for ${partner}.`) : 'Waiting for your reply.'}</p>{!mine && <Btn to={`/reply/${i.id}`}>Reply</Btn>}</div>}
        {(i.repairs ?? []).map((rp: any, k: number) => (
          <div key={rp.id} className="card a-in" style={{ animationDelay: `${200 + k * 80}ms` }}>
            <p className="t-label">Repair from {who(rp.logger_id)} · {when(rp.created_at)}</p>
            <p className="t-body">{quoteIt(rp.own_part)}</p>{rp.differently && <p className="t-small">Will do differently: {rp.differently}</p>}
            {rp.response && <Chip tone={rp.response === 'thanks' ? 'ok' : ''}>{rp.response === 'thanks' ? 'Thank you' : rp.response === 'talk' ? 'Let’s talk' : 'Needs more time'}</Chip>}
            {!rp.response && mine && <Btn kind="secondary" to={`/repair-received/${rp.id}`}>Answer the repair</Btn>}
          </div>))}
        <p className="t-small">{i.weight ? `Counted · −${i.weight}${i.repairs?.length ? ', with most of it recovered by the repair' : ''}.` : i.reply_kind === 'not_how' ? 'Held for a conversation, not counted.' : 'Nothing is counted until you’ve both spoken.'} A repair sits beside what happened. Both stay in your record.</p>
        {i.closed_at && <Chip tone="ok">Closed {when(i.closed_at)}</Chip>}
        {error && <ErrorBox title="That didn’t save">{error}</ErrorBox>}
      </Body>
      {(canRepair || showSeen) && <Bar>
        {canRepair && <Btn to={`/repair/${i.id}`}>Make a repair</Btn>}
        {showSeen && <>
          <p className="t-small center">Both versions stay attached. Two people can both be telling the truth about the same day.</p>
          <Btn busy={busy} onClick={async () => { if (await run('close_withdrawal', { p_id: i.id })) nav('/') }}>That helps. Let it go</Btn>
          <Btn kind="secondary" busy={busy} onClick={async () => { if ((await run('ask_to_talk', { p_withdrawal: i.id })) !== null || true) nav('/') }}>Let’s talk about it</Btn>
          <p className="t-small center">{partner} sees which you choose.</p>
        </>}
      </Bar>}
    </Screen>
  )
}

export function Trend() {
  const r = useData<Rec>('get_record')
  const pts = r.data?.trend ?? []
  const min = Math.min(...pts.map(p => p.score), 500) - 20, max = Math.max(...pts.map(p => p.score), 520) + 20
  const W = 340, H = 160
  const path = pts.map((p, k) => `${k ? 'L' : 'M'}${(k / Math.max(1, pts.length - 1)) * W},${H - ((p.score - min) / (max - min)) * H}`).join(' ')
  let dip: { at: string; drop: number } | null = null
  for (let k = 1; k < pts.length; k++) { const drop = pts[k - 1].score - pts[k].score; if (drop > 0 && (!dip || drop > dip.drop)) dip = { at: pts[k].week, drop } }
  const by = r.data?.totals.by_act ?? {}
  return (
    <Screen>
      <Top back title="Score over time" />
      <Body>
        {r.loading ? <Skeleton h={220} /> : r.error ? <ErrorBox onRetry={r.retry} /> : <>
          <div><span className="t-hero t-num">{r.data!.score}</span><p className="t-small">twelve weeks</p></div>
          <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} width="100%" role="img" aria-label="Your score over the last twelve weeks" className="a-fade">
            <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: 1200, strokeDashoffset: 0, animation: 'lbIn .8s both' }} />
            {pts.map((p, k) => <circle key={k} cx={(k / Math.max(1, pts.length - 1)) * W} cy={H - ((p.score - min) / (max - min)) * H} r={k === pts.length - 1 ? 5 : 2.5} fill="var(--accent)" />)}
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>{pts.filter((_, k) => k % 3 === 0).map(p => <span key={p.week} className="t-small" style={{ fontSize: '0.8125rem' }}>{new Date(p.week).toLocaleDateString([], { day: 'numeric', month: 'short' })}</span>)}</div>
          {dip && <div className="card soft"><p className="t-label">The dip in the week of {new Date(dip.at).toLocaleDateString([], { day: 'numeric', month: 'short' })}</p><p className="t-body" style={{ fontSize: '0.875rem' }}>The dip isn’t the story. How fast you two came back is.</p></div>}
          <div className="card" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 6 }}>What’s been confirmed</p>
            {Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k} className="kv"><span>{LANGS[k as Lang].title}</span><b>{v}</b></div>)}
            <div className="kv"><span>Repairs</span><b>{r.data!.totals.repairs}</b></div></div>
          <p className="t-small center">Only the two of you can see this.</p>
        </>}
      </Body>
    </Screen>
  )
}

export function Stats() {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const r = useData<Rec>('get_record')
  const t = r.data?.totals
  const by = t?.by_act ?? {}; const total = Object.values(by).reduce((a, b) => a + b, 0) || 1
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] as Lang | undefined
  return (
    <Screen>
      <Top back title="How you show up" />
      <Body>
        {r.loading ? <Skeleton h={300} /> : r.error ? <ErrorBox onRetry={r.retry} /> : <>
          <div className="card"><p className="t-label">Who gave, confirmed</p>
            {[[me?.profile?.name ?? 'You', t!.mine], [partner, t!.deposits - t!.mine]].map(([n, v]) => (
              <div key={n as string} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ display: 'flex', justifyContent: 'space-between' }}><b>{n}</b><span className="t-small">{v} confirmed</span></span>
                <div className="progress" style={{ height: 8 }}><span style={{ width: `${((v as number) / Math.max(1, t!.deposits)) * 100}%` }} /></div></div>))}
            <p className="t-small">Uneven months are normal. A long run in one direction is the signal, not one month.</p></div>
          <div className="card"><p className="t-label">What lands</p>
            {Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v], i) => (
              <div key={k} className="a-in" style={{ animationDelay: `${i * 70}ms`, display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ display: 'flex', justifyContent: 'space-between' }}><span>{LANGS[k as Lang].title}</span><b>{Math.round((v / total) * 100)}%</b></span>
                <div className="progress" style={{ height: 8 }}><span style={{ width: `${(v / total) * 100}%` }} /></div></div>))}</div>
          <div className="btn-row"><div className="card soft"><span className="t-hero t-num" style={{ fontSize: '2.125rem' }}>{t!.repairs}</span><span className="t-small">Repairs</span></div>
            <div className="card soft"><span className="t-hero t-num" style={{ fontSize: '2.125rem' }}>{t!.weeks}</span><span className="t-small">Weeks</span></div></div>
          {top && <p className="t-body" style={{ fontSize: '0.875rem' }}>Your strongest column is {LANGS[top].short}{me?.partner?.receive_order?.[0] === top ? `, and it’s ${partner}’s language. That’s not luck.` : '.'}</p>}
        </>}
      </Body>
    </Screen>
  )
}
