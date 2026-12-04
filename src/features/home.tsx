import { PausedHome } from './care'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, useData, useAction } from '../lib/app'
import { ACT_DONE, EFFORT_LABEL, LANGS, greeting, quoteIt, when, STAGES, type Lang } from '../content/copy'
import { accountantLine } from '../content/accountants'
import { Screen, Body, Btn, Nav, Icon, Character, Chip, ErrorBox, Skeleton, Wordmark, Choices, Top, toast } from '../ui/kit'

type Home = { space?: any;
  me: any; paired: boolean; score: number; stage: string; week_delta: number; decisions: any[]; waiting: any[]; open_named: any[]
  week_confirmed: number; week_by_act: Record<string, number>; buddy: any; pause: any; nudge: any; graduation: any
}

function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return }
    const start = performance.now(); let raf = 0
    const tick = (t: number) => { const k = Math.min(1, (t - start) / 700); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{v}</>
}

export function HomeScreen() {
  const { me, be } = useApp()
  const nav = useNavigate()
  const h = useData<Home>('get_home')
  const [shown, setShown] = useState(false)
  const name = me?.profile?.name || ''
  const partner = me?.partner?.name ?? 'your partner'
  const display = me?.profile?.score_display ?? 'tap'

  // A local business owner doesn't need the couples setup: they go straight to their shop.
  useEffect(() => { if (me && !me.profile?.onboarded) {
    let biz = false; try { biz = sessionStorage.getItem('lb-business') === '1' } catch { /* fine */ }
    if (biz) { nav('/partners'); return }
    be.rpc('concierge_seller_dashboard').then(d => nav(d ? '/partners' : localStorage.getItem('lb-join-code') ? '/join/welcome' : '/start'), () => nav('/start'))
  } }, [me]) // eslint-disable-line
  useEffect(() => { const sp = me?.profile?.start_path; if (me?.couple?.status === 'active' || !me?.profile?.onboarded) return; if (sp === 'solo') nav('/solo', { replace: true }); if (sp === 'dating' || sp === 'single' || sp === 'again') nav('/dating', { replace: true }) }, [me]) // eslint-disable-line

  const personalHome = !!me && me.couple?.status !== 'active' && !!me.profile?.onboarded && ['solo', 'dating', 'single', 'again'].includes(me.profile?.start_path ?? '')
  if (personalHome) return <div className="screen" />
  const d = h.data
  const first = d?.decisions?.[0]
  const reveal = display === 'always' || (display === 'tap' && shown)
  const topAct = (me?.partner?.receive_order?.[0] ?? 'time') as Lang
  if (d?.space) return <PausedHome space={d.space} score={d.score} />
  const depDecisions = (d?.decisions ?? []).filter((x: any) => x.type === 'deposit').length
  const stale = (d?.waiting ?? []).filter((w: any) => Date.now() - new Date(w.at).getTime() > 7 * 864e5).length

  return (
    <Screen>
      <header className="a-fade" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'calc(env(safe-area-inset-top,0px) + 14px) 20px 0' }}>
        <Wordmark h={18} />
        <Link to="/notifications" className="icon-btn" aria-label={`Notifications${me?.unread ? `: ${me.unread} new` : ''}`}>
          <Icon name="bell" size={24} />
          {!!me?.unread && <span className="a-pulse" style={{ position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4, background: 'var(--accent)' }} />}
        </Link>
      </header>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 20, display: 'flex', flexDirection: 'column' }}>
        <section className="a-in d1" style={{ padding: '12px 20px 0', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <p className="t-small">{greeting()}{name && `, ${name}`}</p>
          {h.loading ? <><Skeleton h={46} w={200} /><Skeleton h={14} w={260} /><p className="t-small">Loading your record. No number shows until it’s real.</p></>
            : h.error ? <>
                <span className="t-hero" aria-label="Score unavailable">—</span>
                <ErrorBox onRetry={h.retry}>We couldn’t load your score. Nothing was lost or counted.</ErrorBox>
              </>
            : !d?.paired ? <NotPaired />
            : <>
                {reveal ? <>
                  <span className="t-hero t-num a-pop"><CountUp to={d.score} /></span>
                  <Chip tone="accent">{d.stage}</Chip>
                </> : <span className="t-hero">{d.stage}</span>}
                {display === 'tap' && !reveal && (
                  <button className="a-in d2" onClick={() => setShown(true)} style={{ display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 16px', borderRadius: 999, background: 'var(--raised)', color: 'var(--accent)', border: 0, fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer', marginTop: 6 }}>
                    <Icon name="eye" size={18} />Tap to see your score
                  </button>)}
                {reveal && <p className="t-small" style={{ color: 'var(--text)' }}>{d.week_delta >= 0 ? '+' : ''}{d.week_delta} this week, all confirmed by both of you</p>}
                <p className="t-small">Only what you’ve both confirmed. Patterns, not a verdict.</p>
                {display === 'tap' && reveal && <button className="btn btn-link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => setShown(false)}>Hide score</button>}
              </>}
        </section>

        {d?.paired && <>
          {d.graduation && (
            <Link to="/graduation" className="card a-rise d3" style={{ margin: '16px 20px 0', background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)', textDecoration: 'none' }}>
              <span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>New stage</span>
              <span className="t-h2">You’re {d.graduation.to_stage} now</span>
              <span style={{ fontSize: '0.875rem', opacity: .9 }}>See what changed</span>
            </Link>)}
          {d.pause && <PauseBanner p={d.pause} />}
          {depDecisions >= 3 && <Link to="/digest" className="row a-in d4" style={{ margin: '16px 20px 0', width: 'auto' }}>
            <span className="well"><Icon name="check" /></span><span className="grow"><span className="t-h3">Answer all {depDecisions} at once</span><span className="t-small">{partner} logged a few things. Nothing counts until you confirm.</span></span><Icon name="chev" size={18} color="var(--sec)" /></Link>}
          {first ? <Decision item={first} partner={partner} more={d.decisions.length - 1} />
            : <div className="empty a-in d4" style={{ margin: '16px 20px 0' }}><p className="t-h3">All settled</p><p className="t-small">Nothing is waiting on you.</p></div>}
          {d.nudge && (
            <Link to={`/nudge/${d.nudge.id}`} className="row a-in d5" style={{ margin: '10px 20px 0', width: 'auto' }}>
              <span className="well"><Icon name="heart" /></span><span className="grow"><span className="t-h3">{partner} sent you a nudge</span><span className="t-small">{d.nudge.card}</span></span><Icon name="chev" size={18} color="var(--sec)" />
            </Link>)}
          {d.waiting.map((w: any, i: number) => (
            <section key={w.id} className="a-in" style={{ animationDelay: `${420 + i * 60}ms`, margin: '12px 20px 0', padding: '14px 16px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Chip>Waiting on {partner}</Chip><span className="t-small" style={{ fontSize: '0.8125rem' }}>Not counted yet</span></span>
              <span style={{ fontWeight: 500, fontSize: '0.9375rem', lineHeight: 1.4 }}>{quoteIt(w.words || ACT_DONE[w.act as Lang](partner))}</span>
            </section>))}
          {stale > 0 && <Link to="/still-waiting" className="a-in d6" style={{ margin: '8px 20px 0', minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: 'var(--accent)', fontSize: '0.875rem', fontWeight: 600 }}>
            {stale === 1 ? 'One has been waiting a week' : `${stale} have been waiting a week`}. What to do with them<Icon name="chev" size={16} /></Link>}
          {d.open_named.map((w: any) => (
            <Link key={w.id} to={`/history/withdrawal/${w.id}`} className="row a-in d6" style={{ margin: '10px 20px 0', width: 'auto' }}>
              <span className="well" style={{ background: 'var(--clay-bg)', color: 'var(--clay)' }}><Icon name="word" /></span>
              <span className="grow"><span className="t-h3">What you named</span>
                <span className="t-small">{w.reply_kind === 'not_how' ? `${partner} remembers it differently. Held for a conversation.` : w.later_at ? `${partner} needs a little time` : w.read_at ? `${partner} read it` : 'Sent'}</span></span>
              <Icon name="chev" size={18} color="var(--sec)" />
            </Link>))}
          <section className="a-in d7" style={{ margin: '10px 20px 0', padding: 12, borderRadius: 18, background: 'var(--raised)', display: 'flex', gap: 12, alignItems: 'center' }}>
            <Character who={me?.profile?.accountant ?? 'owl'} size={56} className="a-float d8" />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="t-label" style={{ color: 'var(--accent)' }}>{(me?.profile?.accountant ?? 'owl').replace(/^./, (c: string) => c.toUpperCase())} · privately</span>
              <span style={{ fontSize: '0.875rem', lineHeight: 1.4 }}>{accountantLine(me?.profile?.accountant ?? 'owl', {
                partner, week: d.week_confirmed, partnerTop: LANGS[topAct].short, stage: d.stage,
                pendingNamed: d.decisions.some((x: any) => x.type === 'withdrawal'), namedByMe: d.open_named.length > 0, style: me?.profile?.talk_style })}</span>
            </span>
          </section>
          <BuddyRow b={d.buddy} me={me?.profile?.id} partner={partner} />
        </>}
      </div>
      <Nav active="home" />
    </Screen>
  )
}

function NotPaired() {
  const { me } = useApp()
  const pending = me?.couple?.status === 'pending'
  const requested = me?.couple?.status === 'requested'
  if (requested && me?.couple?.a_id === me?.profile?.id) return (
    <div className="list a-in d2" style={{ marginTop: 10 }}>
      <span className="t-hero">Someone used your code</span>
      <p className="t-small">Confirm it’s your partner before anything is shared.</p>
      <Btn to="/invite/confirm">Check who it is</Btn>
    </div>)
  if (requested) return (
    <div className="list a-in d2" style={{ marginTop: 10 }}>
      <span className="t-hero">Almost paired</span>
      <p className="t-small">Waiting for the person who invited you to confirm it’s you.</p>
      <Btn kind="secondary" to="/join/waiting">See where it’s at</Btn>
    </div>)
  return (
    <div className="list a-in d2" style={{ marginTop: 10 }}>
      <span className="t-hero">Just you, for now</span>
      <p className="t-small">{pending ? `Your invite ${me.couple.code} is waiting. This updates the moment your partner joins.` : 'Invite your partner when you’re ready, or keep going on your own.'}</p>
      <Btn to="/invite">{pending ? 'See your invite' : 'Invite your partner'}</Btn>
      <Btn kind="secondary" to="/join">I have a code</Btn>
      <Btn kind="link" to="/solo">Use Solo mode</Btn>
    </div>
  )
}

function Decision({ item, partner, more }: { item: any; partner: string; more: number }) {
  const nav = useNavigate()
  const { run, busy, error } = useAction()
  const box = (children: React.ReactNode, tone?: 'clay') => (
    <section className="a-rise d4" style={{ margin: '16px 20px 0', padding: 18, borderRadius: 18, background: tone ? 'var(--clay-bg)' : 'var(--surface)', border: `1px solid ${tone ? 'var(--clay-line)' : 'var(--line)'}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Chip tone="brand">Waiting on you</Chip>{more > 0 && <span className="t-small" style={{ fontSize: '0.8125rem' }}>{more} more after this</span>}</span>
      {children}
    </section>
  )
  if (item.type === 'deposit') return box(<>
    <h2 className="t-h2">{partner} logged something for you</h2>
    <p className="t-small">{LANGS[item.act as Lang].title} · {EFFORT_LABEL[item.effort]}</p>
    <p className="t-quote">{quoteIt(item.words || ACT_DONE[item.act as Lang]('you'))}</p>
    {error && <ErrorBox title="Your confirmation didn’t go through">Nothing was counted, and {partner}’s note is still waiting for you. {error}</ErrorBox>}
    <div className="btn-row">
      <Btn kind="outline" busy={busy} onClick={async () => { if (await run('confirm_deposit', { p_id: item.id })) nav(`/confirmed/${item.id}`) }}>{error ? 'Confirm again' : 'Confirm'}</Btn>
      <Btn kind="outline" to={`/didnt-land/${item.id}`}>This didn’t land</Btn>
    </div>
    <p className="t-small">Nothing counts until you say so.</p>
  </>)
  if (item.type === 'withdrawal') return box(<>
    <h2 className="t-h2">{partner} named something</h2>
    <p className="t-small">{when(item.at)}{item.later_at && ' · you asked for a little time'}</p>
    <p className="t-quote" style={{ background: 'var(--surface)' }}>{quoteIt(item.words)}</p>
    <p className="t-small" style={{ color: 'var(--text)' }}>You don’t have to agree in order to respond.</p>
    <Btn kind="outline" to={`/reply/${item.id}`}>Read and reply</Btn>
  </>, 'clay')
  return box(<>
    <h2 className="t-h2">{partner} made a repair</h2>
    <p className="t-small">About: {quoteIt(item.words)}</p>
    <p className="t-quote">{quoteIt(item.own_part)}</p>
    <Btn kind="outline" to={`/repair-received/${item.id}`}>Read it</Btn>
  </>)
}

function PauseBanner({ p }: { p: any }) {
  const { me } = useApp()
  const mine = p.from_id === me?.profile?.id
  return (
    <Link to={`/pause/${p.id}`} className="card soft a-in d3" style={{ margin: '16px 20px 0', textDecoration: 'none', color: 'var(--text)' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="a-breathe" style={{ width: 14, height: 14, borderRadius: 7, background: 'var(--accent)' }} />
        <span className="t-h3">{mine ? 'You asked for a pause' : `${me?.partner?.name ?? 'Your partner'} asked for a pause`}</span></span>
      <span className="t-small">Back at {new Date(p.resume_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. This is a pause, not an ending.</span>
    </Link>
  )
}

function BuddyRow({ b, me, partner }: { b: any; me?: string; partner: string }) {
  if (!b || b.status === 'cancelled' || b.status === 'declined') return null
  const askedByMe = b.requested_by === me
  const iSaid = (b.consented ?? []).includes(me)
  const [text, to] = b.status === 'active' ? [`${b.name} sees your stage only`, '/buddy']
    : askedByMe ? [`Buddy request for ${b.name} · waiting on ${partner}`, '/buddy/pending']
    : iSaid ? [`${b.name} · waiting on ${partner}`, '/buddy/pending'] : [`${partner} asked about a buddy · ${b.name}`, '/buddy/ask']
  return (
    <Link to={to} className="a-in d9" style={{ margin: '10px 20px 0', minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'var(--text)' }}>
      <span style={{ width: 28, height: 28, borderRadius: 14, background: 'var(--brand-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8125rem', color: 'var(--accent)' }}>{b.name[0]}</span>
      <span style={{ flex: 1, fontSize: '0.875rem' }}>{text}</span><Icon name="chev" size={18} color="var(--sec)" />
    </Link>
  )
}

export function ScoreSetting() {
  const { me, reload } = useApp()
  const { run, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const v = me?.profile?.score_display ?? 'tap'
  return (
    <Screen>
      <Top back title="Your score on Home" />
      <Body>
        <p className="t-body sec">Choose what you see when you open the app. This only changes your Home; {partner} chooses their own.</p>
        <Choices legend="Score on Home" value={v} onChange={async (x) => { if (await run('update_profile', { p: { score_display: x } }) !== null) { await reload(); toast('Saved') } }} options={[
          { value: 'tap', title: 'Tap to see', meta: 'Your stage shows. The number is one tap away.' },
          { value: 'always', title: 'Always show', meta: 'The number shows every time you open the app.' },
          { value: 'stage', title: 'Stage only', meta: 'No numbers on Home. Your record is still there in History.' },
        ]} />
        {error && <ErrorBox title="That didn’t save">{error}</ErrorBox>}
        <p className="t-small">Whatever you choose, the score only ever counts what you’ve both confirmed.</p>
        <div className="card soft"><p className="t-label">What the stages mean</p>{Object.entries(STAGES).map(([k, t]) => <p key={k} className="t-small"><b style={{ color: 'var(--text)' }}>{k}.</b> {t}</p>)}</div>
      </Body>
    </Screen>
  )
}
