import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp, useAction, useData, useTable } from '../lib/app'
import { GAMES, LIBRARY, MORE, SAY_BACK, SAY_BACK_CARE, Q36, REWRITE, WEATHER, WEATHER_REPLIES, LLC_TRIES, type Sealed, type Step } from '../content/games'
import { LANGS, quoteIt, when, type Lang } from '../content/copy'
import { ACCOUNTANTS } from '../content/accountants'
import { Screen, Top, Body, Bar, Btn, Nav, Choice, Field, ErrorBox, Icon, Chip, Skeleton, Empty, Character, Steps, Row, toast } from '../ui/kit'

const month = () => new Date().toISOString().slice(0, 7)
const today = () => new Date().toISOString().slice(0, 10)
const week = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) }
const fill = (s: string, p: string) => s.replace(/\{p\}/g, p)

/* ───────── library ───────── */
export function Games() {
  const { me } = useApp()
  const list = useData<any[]>('game_list', {}, { skip: me?.couple?.status !== 'active' })
  if (me?.couple?.status !== 'active') return (
    <Screen><Top title="Together" />
      <Body><Empty title="Games are for two" action={<Btn to="/invite" style={{ marginTop: 8 }}>Invite your partner</Btn>}>Every game here is played with your partner. Invite them, and the full library opens for you both.</Empty></Body>
      <Nav active="together" /></Screen>)
  const s = (k: string) => (list.data ?? []).find(x => x.game === k)
  const status = (k: string) => {
    const x = s(k); if (!x) return null
    if (x.me_finished && x.partner_finished) return <Chip tone="ok">Done together</Chip>
    if (x.partner_finished && !x.me_finished) return <Chip tone="brand">Waiting on you</Chip>
    if (x.me_finished) return <Chip>Waiting</Chip>
    return <Chip tone="accent">In progress</Chip>
  }
  const sou = (list.data ?? []).find(x => x.game === 'state_of_us' && x.period === month())
  return (
    <Screen>
      <Top title="Together" />
      <Body tight>
        <p className="t-small">Your answers stay private until you’ve both finished. No scores, no winners.</p>
        <Link to="/games/state_of_us" className="card a-rise" style={{ textDecoration: 'none', color: 'var(--on-brand)', background: 'var(--brand)', borderColor: 'var(--brand)' }}>
          <span style={{ display: 'flex', justifyContent: 'space-between' }}><span className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>Monthly ritual</span>
            {!sou?.me_finished && <span className="chip" style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}>Your turn</span>}</span>
          <span className="t-h2">State of Us</span><span style={{ fontSize: '0.875rem', opacity: .9 }}>Three questions about this month, answered privately, read together.</span>
        </Link>
        <Row icon="gift" title="Concierge" meta={`Gifts, plans and help for ${me?.partner?.name ?? 'your partner'}, from what you notice`} to="/concierge" />
        {list.error && <ErrorBox onRetry={list.retry}>Game progress didn’t load. The games still work.</ErrorBox>}
        <p className="t-label" style={{ marginTop: 8 }}>Ten games for how you talk</p>
        {LIBRARY.map((k, i) => <div key={k} className="a-in" style={{ animationDelay: `${i * 35}ms` }}><Row title={GAMES[k].name} meta={GAMES[k].tagline} to={`/games/${k}`} right={status(k) ?? undefined} /></div>)}
        <p className="t-label" style={{ marginTop: 8 }}>More to play</p>
        {MORE.map(k => <Row key={k} title={GAMES[k].name} meta={GAMES[k].tagline} to={`/games/${k}`} right={status(k) ?? undefined} />)}
      </Body>
      <Nav active="together" />
    </Screen>
  )
}

export function GameRoute() {
  const { key = '' } = useParams()
  const g = GAMES[key]
  if (!g) return <Screen><Top back="/games" /><Body><ErrorBox title="That game isn’t here">Go back to the library.</ErrorBox></Body></Screen>
  if (g.mode === 'sealed') return <SealedGame g={g} />
  const S = ({ rewrite: Rewrite, say_back: SayBack, ask: Ask, weather: Weather, caught: Caught, q36: Q36Game, llc: LLC } as any)[key]
  return <S />
}

/* ───────── the sealed engine: answer privately, reveal together ───────── */
function SealedGame({ g }: { g: Sealed }) {
  const { me } = useApp(); const nav = useNavigate()
  const [sp] = useSearchParams()
  const partner = me?.partner?.name ?? 'your partner'
  const period = g.key === 'state_of_us' ? (sp.get('period') ?? month()) : (sp.get('period') ?? '1')
  const st = useData<any>('game_open', { p_game: g.key, p_period: period })
  const [phase, setPhase] = useState<'intro' | 'play' | null>(null)
  const [i, setI] = useState(0)
  const [ans, setAns] = useState<Record<string, any>>({})
  const { run, busy, error } = useAction()
  useEffect(() => { if (st.data?.mine?.answers) setAns(a => ({ ...st.data.mine.answers, ...a })) }, [st.data?.mine?.updated_at]) // eslint-disable-line

  if (st.loading) return <Screen><Top back="/games" title={g.name} /><Body><Skeleton h={240} /></Body></Screen>
  if (st.error) return <Screen><Top back="/games" title={g.name} /><Body><ErrorBox onRetry={st.retry}>{st.error}</ErrorBox></Body></Screen>
  const s = st.data
  if (s.revealed) return <Reveal g={g} s={s} partner={partner} />
  if (s.mine?.finished) return (
    <Screen><Top back="/games" title={g.name} />
      <Body style={{ paddingTop: 40, gap: 16 }}>
        <span className="a-breathe" style={{ width: 70, height: 70, borderRadius: 35, background: 'var(--raised)', display: 'block' }} />
        <h1 className="t-h1">Your answers are in</h1>
        <p className="t-body sec">Waiting for {partner}. Neither of you sees the other’s answers until you’ve both finished.</p>
        <div className="card" style={{ gap: 0 }}><div className="kv"><span>You</span><b className="t-num" style={{ color: 'var(--ok)' }}>done</b></div><div className="kv"><span>{partner}</span><b className="sec">not yet</b></div></div>
      </Body>
      <Bar><Btn to="/games">Back to games</Btn></Bar>
    </Screen>)

  const started = phase ?? (s.mine ? 'play' : g.key === 'state_of_us' ? 'play' : 'intro')
  if (started === 'intro') return (
    <Screen>
      <Top back="/games" title={g.name} />
      <Body>
        <Character who={g.accountant ?? me?.profile?.accountant ?? 'owl'} size={110} className="a-pop" style={{ alignSelf: 'center' }} />
        <h1 className="t-h1 a-in d2">{fill(g.intro.title, partner)}</h1>
        <p className="t-body sec a-in d3">{fill(g.intro.body, partner)}</p>
        {g.intro.bullets.map((b, k) => <p key={k} className="t-body a-in" style={{ animationDelay: `${300 + k * 70}ms`, fontSize: '0.875rem', display: 'flex', gap: 10 }}><b style={{ color: 'var(--accent)' }}>{k + 1}</b>{fill(b, partner)}</p>)}
        <p className="t-small">Your answers stay private until you’ve both finished. No scores, no winners.</p>
        {s.partner_finished && <Chip tone="brand">{partner} has finished. Your turn.</Chip>}
      </Body>
      <Bar><Btn onClick={() => setPhase('play')}>Start</Btn><p className="t-small center">{g.intro.time}</p></Bar>
    </Screen>)

  const step = g.steps[i]
  const v = ans[step.id]
  const set = (x: any) => setAns(a => ({ ...a, [step.id]: x }))
  const valid = step.kind === 'text' ? (step.optional || (v ?? '').trim()) : step.kind === 'many' ? (v?.length > 0) : step.kind === 'odds' ? (v?.mine && v?.guess && v?.sure) : step.kind === 'list' ? (v ?? '').trim() : !!v
  const last = i === g.steps.length - 1
  const next = async () => {
    const r = await run('game_save', { p_session: s.session.id, p_answers: ans, p_finished: last })
    if (!r) return
    if (last) { st.retry(); toast(r.revealed ? 'You’ve both finished.' : `Sealed. ${partner} can’t see it until they finish too.`) } else setI(i + 1)
  }
  // Skipping a card skips its guess too: you aren't asked about it again straight away.
  const skip = async () => {
    const j = (g.steps[i + 1] as any)?.guessOf === step.id ? i + 2 : i + 1
    const fin = j >= g.steps.length
    const r = await run('game_save', { p_session: s.session.id, p_answers: ans, p_finished: fin })
    if (!r) return
    if (fin) { st.retry(); toast(r.revealed ? 'You’ve both finished.' : `Sealed. ${partner} can’t see it until they finish too.`) } else setI(j)
  }
  return (
    <Screen>
      <Top back={i ? undefined : '/games'} onBack={i ? () => setI(i - 1) : undefined} title={g.name} />
      {g.steps.length > 1 && <Steps step={i + 1} of={g.steps.length} />}
      <Body key={step.id}>
        {g.key === 'state_of_us' && i === 0 && <><p className="t-label">{new Date(period + '-01').toLocaleDateString([], { month: 'long' })}</p><h1 className="t-h1">This month, between us</h1></>}
        <h2 className="t-h2 a-in" style={{ fontSize: '1.5rem', marginTop: 6 }}>{fill(step.prompt, partner)}</h2>
        {'sub' in step && step.sub && <p className="t-small">{step.sub}</p>}
        <StepInput step={step} v={v} set={set} partner={partner} />
        {'why' in step && step.why && <div className="card soft"><p className="t-label">Why this matters</p><p className="t-small" style={{ color: 'var(--text)' }}>{step.why}</p></div>}
        {error && <ErrorBox title="Your answer didn’t save">Nothing was shared. {error}</ErrorBox>}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!valid} onClick={next}>{last ? (g.key === 'state_of_us' ? 'Finish' : 'Seal my answers') : 'Next'}</Btn>
        {step.kind === 'text' && step.optional && !v && !last && <Btn kind="link" onClick={skip}>Skip this one</Btn>}
        <p className="t-small center">{partner} can’t see this until you’ve both finished.</p>
        {g.key === 'state_of_us' && <Btn kind="link" onClick={async () => { await run('game_save', { p_session: s.session.id, p_answers: ans, p_finished: false }); nav('/games') }}>Save and come back later</Btn>}
      </Bar>
    </Screen>
  )
}

function StepInput({ step, v, set, partner }: { step: Step; v: any; set: (x: any) => void; partner: string }) {
  if (step.kind === 'one') return <div className="list" role="radiogroup">{step.options.map(o => <Choice key={o} checked={v === o} onClick={() => set(o)} title={o} />)}</div>
  if (step.kind === 'many') return <div className="list" role="group">{step.options.map(o => {
    const on = (v ?? []).includes(o)
    return <Choice key={o} multi checked={on} onClick={() => set(on ? v.filter((x: string) => x !== o) : [...(v ?? []), o].slice(-step.max))} title={o} />
  })}</div>
  if (step.kind === 'text') return <Field label="In your own words" id={step.id} hint={`${partner} sees this when you’ve both finished.`}><textarea id={step.id} className="textarea" value={v ?? ''} onChange={e => set(e.target.value)} placeholder={step.optional ? 'Optional' : ''} /></Field>
  if (step.kind === 'list') return <Field label="One per line" id={step.id} hint={`Private until you’ve both finished your lists.`}><textarea id={step.id} className="textarea" style={{ minHeight: 200 }} value={v ?? ''} onChange={e => set(e.target.value)} placeholder={'See the northern lights\nLearn to dance, properly'} /></Field>
  // odds
  const o = v ?? {}
  const pick = (k: string, x: any) => set({ ...o, [k]: x })
  return (
    <div className="list">
      <p className="legend">Your answer</p><div className="seg">{step.options.map(x => <button key={x} aria-pressed={o.mine === x} onClick={() => pick('mine', x)}>{x}</button>)}</div>
      <p className="legend" style={{ marginTop: 8 }}>What did {partner} say?</p><div className="seg">{step.options.map(x => <button key={x} aria-pressed={o.guess === x} onClick={() => pick('guess', x)}>{x}</button>)}</div>
      <p className="legend" style={{ marginTop: 8 }}>How sure are you?</p><div className="seg">{[50, 70, 85, 95].map(x => <button key={x} aria-pressed={o.sure === x} onClick={() => pick('sure', x)}>{x}%</button>)}</div>
    </div>
  )
}

function Reveal({ g, s, partner }: { g: Sealed; s: any; partner: string }) {
  const { me } = useApp(); const nav = useNavigate()
  const mine = s.mine?.answers ?? {}, theirs = s.partner?.answers ?? {}
  const { run, busy } = useAction()
  function fmtOk(x: any) { return Array.isArray(x) ? x.length > 0 : typeof x === 'string' ? x.trim() !== '' : x != null }
  const fmt = (x: any) => Array.isArray(x) ? x.join(' · ') : (x ?? '—')
  const same = (a: any, b: any) => Array.isArray(a) ? (Array.isArray(b) && a.some(x => b.includes(x))) : a === b
  // A card either of you skipped is left out for both, so nobody can tell which was skipped.
  const guesses = g.steps.filter(st => 'guessOf' in st && st.guessOf).filter(st => { const b = g.steps.find(x => x.id === (st as any).guessOf); return !(b?.kind === 'text') || (fmtOk(mine[b.id]) && fmtOk(theirs[b.id])) })
  const plain = g.steps.filter(st => !('guessOf' in st && st.guessOf) && !g.steps.some(x => 'guessOf' in x && x.guessOf === st.id))
  const acc = g.accountant ?? me?.profile?.accountant ?? 'owl'
  return (
    <Screen>
      <Top back="/games" title={g.name} />
      <Body>
        <h1 className="t-h1 a-pop">{g.key === 'state_of_us' ? `${new Date(s.session.period + '-01').toLocaleDateString([], { month: 'long' })}, together` : 'You both finished'}</h1>
        {guesses.map((gs, k) => {
          const base = g.steps.find(x => x.id === (gs as any).guessOf)!
          return (
            <div key={gs.id} className="list a-flip" style={{ animationDelay: `${k * 180}ms` }}>
              <div className="card"><p className="t-label">{base.kind === 'text' ? base.label : `${partner} ${base.label}`}</p><p className="t-h3">{fmt(theirs[base.id])}</p>
                {base.kind === 'text' ? <p className="t-small">{mine[gs.id] ? `You guessed “${fmt(mine[gs.id])}”` : ''}</p> : <>
                <p className="t-small">{same(mine[gs.id], theirs[base.id]) ? 'You guessed it' : `You guessed “${fmt(mine[gs.id])}”`}</p>
                <Chip tone={same(mine[gs.id], theirs[base.id]) ? 'ok' : 'accent'}>{same(mine[gs.id], theirs[base.id]) ? 'Same page' : 'New to me'}</Chip></>}</div>
              <div className="card soft"><p className="t-label">Your answer</p><p className="t-h3">{fmt(mine[base.id])}</p>
                <p className="t-small">{base.kind === 'text' ? (theirs[gs.id] ? `${partner} guessed “${fmt(theirs[gs.id])}”` : '') : same(theirs[gs.id], mine[base.id]) ? `${partner} guessed it` : `${partner} guessed “${fmt(theirs[gs.id])}”`}</p></div>
            </div>)
        })}
        {plain.map((st, k) => st.kind === 'odds' ? (
          <div key={st.id} className="card a-flip" style={{ animationDelay: `${k * 150}ms` }}>
            <p className="t-label">{st.label}</p>
            <p className="t-small" style={{ color: 'var(--text)' }}>{partner} said <b>{theirs[st.id]?.mine}</b>. You guessed “{mine[st.id]?.guess}”, {mine[st.id]?.sure}% sure.</p>
            <p className="t-small" style={{ color: 'var(--text)' }}>You said <b>{mine[st.id]?.mine}</b>. {partner} guessed “{theirs[st.id]?.guess}”, {theirs[st.id]?.sure}% sure.</p>
            <Chip tone={theirs[st.id]?.mine === mine[st.id]?.mine ? 'ok' : 'accent'}>{theirs[st.id]?.mine === mine[st.id]?.mine ? 'Same page' : 'New to each other'}</Chip>
          </div>
        ) : st.kind === 'list' ? <BucketOverlap key={st.id} mine={mine[st.id]} theirs={theirs[st.id]} partner={partner} /> : (
          (mine[st.id] || theirs[st.id]) ? <div key={st.id} className="card a-flip" style={{ animationDelay: `${k * 150}ms` }}>
            <p className="t-label">{st.label}</p>
            <p className="t-small">You:</p><p className="t-body">{mine[st.id] ? (Array.isArray(mine[st.id]) ? mine[st.id].join(' · ') : quoteIt(mine[st.id])) : 'Skipped'}</p>
            <p className="t-small">{partner}:</p><p className="t-body">{theirs[st.id] ? (Array.isArray(theirs[st.id]) ? theirs[st.id].join(' · ') : quoteIt(theirs[st.id])) : 'Skipped'}</p>
          </div> : <p key={st.id} className="t-small">{st.label}: you both skipped this one.</p>))}
        {g.bridge && <div className="card soft a-in d6" style={{ flexDirection: 'row', alignItems: 'center' }}><Character who={acc} size={52} />
          <span><span className="t-label" style={{ color: 'var(--accent)', display: 'block' }}>{ACCOUNTANTS[acc as keyof typeof ACCOUNTANTS]?.name ?? 'Owl'} · a bridge</span><span style={{ fontSize: '0.875rem' }}>{fill(g.bridge, partner)}</span></span></div>}
      </Body>
      <Bar>
        {g.after === 'goodtime_card' && <Btn to="/games/card/good_time">Build our card together</Btn>}
        {g.after === 'pause_card' && <Btn to="/games/card/pause_plan">Build our pause plan</Btn>}
        {g.after === 'repair_kit' && <Btn to="/games/card/repair_kit">Save our kit together</Btn>}
        {(g.after === 'goal' || g.after === 'bucket') && <Btn kind="secondary" busy={busy} onClick={async () => {
          const t = g.key === 'state_of_us' ? (mine.more || theirs.more) : g.key === 'bucket' ? String(mine.list ?? '').split('\n')[0] : 'Something from Future Vision'
          if (await run('propose_goal', { p_title: String(t).slice(0, 80), p_why: `From ${g.name}` })) { toast(`Suggested. It starts once ${partner} says yes.`); nav('/goals') }
        }}>Make it a goal</Btn>}
        <Btn kind={g.after ? 'link' : 'primary'} to="/games">Done</Btn>
        {g.after === 'goal' && <p className="t-small center">Goals and repairs only happen if you choose them.</p>}
      </Bar>
    </Screen>
  )
}

function BucketOverlap({ mine = '', theirs = '', partner }: { mine?: string; theirs?: string; partner: string }) {
  const norm = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean)
  const a = norm(mine), b = norm(theirs)
  const key = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 3).slice(0, 3).join(' ')
  const both = a.filter(x => b.some(y => key(y) === key(x) || y.toLowerCase() === x.toLowerCase()))
  return (
    <div className="list a-flip">
      {both.length > 0 && <div className="card"><span style={{ display: 'flex', justifyContent: 'space-between' }}><p className="t-label">You both wrote</p><Chip tone="ok">Same page</Chip></span>{both.map(x => <p key={x} className="t-h3">{x}</p>)}</div>}
      <div className="card soft"><p className="t-label">New to you, from {partner}</p>{b.filter(x => !both.includes(x)).map(x => <p key={x} className="t-body">{x}</p>)}</div>
      <div className="card soft"><p className="t-label">New to {partner}, from you</p>{a.filter(x => !both.includes(x)).map(x => <p key={x} className="t-body">{x}</p>)}</div>
    </div>
  )
}

/* ───────── cards built together, confirmed by both ───────── */
const CARD_FIELDS: Record<string, { title: string; fields: { id: string; label: string; options: string[] | null }[]; foot: string; use?: string }> = {
  good_time: { title: 'How to bring things up with us', foot: 'This card shows first whenever either of you starts a “We need to talk.”',
    fields: [{ id: 'when', label: 'When', options: null }, { id: 'where', label: 'Where', options: null }, { id: 'open', label: 'How to open', options: null }] },
  pause_plan: { title: 'Our Pause Plan', foot: 'Using it sends a private reminder to come back. There’s no countdown.', use: 'Use the pause now',
    fields: [{ id: 'signal', label: 'Our pause signal (a word or gesture)', options: [] }, { id: 'mins', label: 'How long', options: ['10 min', '20 min', '30 min'] }, { id: 'restart', label: 'Who restarts', options: ['Whoever called it', 'Whoever is ready first'] }] },
  repair_kit: { title: 'Our Repair Kit', foot: 'Send a repair from your kit any time.', use: 'Send a repair from our kit', fields: [{ id: 'kit', label: 'In our kit', options: null }] },
}

export function BuildCard() {
  const { game = '' } = useParams(); const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const def = CARD_FIELDS[game]
  const src = useData<any>('game_open', { p_game: game, p_period: '1' })
  const card = useData<any>('game_open', { p_game: `${game}_card`, p_period: '1' })
  const [v, setV] = useState<Record<string, any>>({})
  const { run, busy, error } = useAction()
  const mine = src.data?.mine?.answers ?? {}, theirs = src.data?.partner?.answers ?? {}
  const opts: Record<string, string[]> = useMemo(() => {
    const u = (...xs: any[]) => [...new Set(xs.flat().filter(Boolean))] as string[]
    return (game === 'good_time' ? { when: u(theirs.when, mine.when), where: u(theirs.where, mine.where), open: u(theirs.open, mine.open) }
      : game === 'repair_kit' ? { kit: u(theirs.self, mine.self) }
      : { mins: ['10 min', '20 min', '30 min'], restart: ['Whoever called it', 'Whoever is ready first'] }) as Record<string, string[]>
  }, [src.data]) // eslint-disable-line
  const c = card.data
  const proposal = c?.partner?.answers?.card ?? c?.mine?.answers?.card
  useEffect(() => { if (proposal && !Object.keys(v).length) setV(proposal) }, [proposal]) // eslint-disable-line
  if (!def) return null
  const confirmedBoth = c?.revealed && JSON.stringify(c.mine?.answers?.card) === JSON.stringify(c.partner?.answers?.card)
  const confirm = async () => { if (await run('game_save', { p_session: c.session.id, p_answers: { card: v }, p_finished: true })) { card.retry(); toast(c.partner_finished ? 'Saved together.' : `Confirmed. It’s saved once ${partner} confirms too.`) } }
  if (confirmedBoth) { const k = c.mine.answers.card; return (
    <Screen><Top back="/games" title={GAMES[game].name} />
      <Body>
        <h1 className="t-h1 a-pop">{def.title}</h1>
        {game === 'pause_plan' && <div className="card soft" style={{ gap: 0 }}>{[[`${me?.profile?.name ?? 'You'} needs`, fmtA(mine.helps)], [`${partner} needs`, fmtA(theirs.helps)]].map(([a, b]) => <div key={a} className="kv"><span>{a}</span><b>{b}</b></div>)}</div>}
        <div className="card" style={{ gap: 0 }}>{def.fields.map(f => <div key={f.id} className="kv"><span className="sec">{f.label}</span><b style={{ textAlign: 'right' }}>{fmtA(k[f.id])}</b></div>)}</div>
        <div className="chips"><Chip tone="ok">{me?.profile?.name} confirmed</Chip><Chip tone="ok">{partner} confirmed</Chip></div>
        <p className="t-small">{def.foot}</p>
      </Body>
      <Bar>
        {game === 'pause_plan' && <Btn busy={busy} onClick={async () => { const p = await run('request_pause', { p_kind: 'timeout', p_minutes: parseInt(k.mins) || 20, p_note: k.signal || '' }); if (p) nav(`/pause/${p.id}`) }}>Use the pause now</Btn>}
        {game === 'repair_kit' && <Btn to="/games/kit/send">Send a repair from our kit</Btn>}
        <Btn kind="link" onClick={async () => { toast('Change it, then you both confirm again.'); setV(k) }}>Change it together</Btn>
      </Bar>
    </Screen>) }
  const waitingOnPartner = c?.mine?.finished && !c?.revealed
  const changed = c?.partner?.answers?.card && c?.mine?.answers?.card && JSON.stringify(c.partner.answers.card) !== JSON.stringify(c.mine.answers.card)
  return (
    <Screen>
      <Top back="/games" title={GAMES[game].name} />
      <Body>
        <h1 className="t-h1">Build it together</h1>
        <p className="t-body sec">Pick what works for both of you. Either of you can suggest a change.</p>
        {c?.partner_finished && <Chip tone="brand">{partner} confirmed a version. Check it below.</Chip>}
        {changed && <Chip tone="accent">Your versions differ. Pick one, then confirm.</Chip>}
        {def.fields.map(f => (
          <div key={f.id} className="list">
            <p className="legend">{f.label}</p>
            {f.id === 'signal' ? <input className="input" value={v.signal ?? ''} onChange={e => setV({ ...v, signal: e.target.value })} placeholder="“Timeout, love”" />
              : f.id === 'kit' ? (opts.kit ?? []).map(o => { const on = (v.kit ?? []).includes(o); return <Choice key={o} multi checked={on} onClick={() => setV({ ...v, kit: on ? v.kit.filter((x: string) => x !== o) : [...(v.kit ?? []), o] })} title={o} /> })
              : (opts[f.id] ?? f.options ?? []).map(o => <Choice key={o} checked={v[f.id] === o} onClick={() => setV({ ...v, [f.id]: o })} title={o} />)}
          </div>))}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!c || def.fields.some(f => !v[f.id] || (Array.isArray(v[f.id]) && !v[f.id].length))} onClick={confirm}>{waitingOnPartner ? 'Confirm again' : 'Confirm the card'}</Btn>
        <p className="t-small center">{waitingOnPartner ? `Waiting for ${partner} to confirm.` : 'It’s saved once you’ve both confirmed.'}</p></Bar>
    </Screen>
  )
}
const fmtA = (x: any) => Array.isArray(x) ? x.join(' · ') : (x ?? '—')

export function KitSend() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const card = useData<any>('game_open', { p_game: 'repair_kit_card', p_period: '1' })
  const kit: string[] = card.data?.mine?.answers?.card?.kit ?? []
  const [pick, setPick] = useState<string | null>(null)
  const { run, busy } = useAction()
  return (
    <Screen><Top back title="Send a repair" />
      <Body>
        <p className="t-body sec">From your shared kit: the things that help each of you soften.</p>
        {!kit.length ? <Empty title="Your kit is empty" action={<Btn kind="secondary" to="/games/repair_kit">Build your kit</Btn>} /> :
          <div className="list">{kit.map(k => <Choice key={k} checked={pick === k} onClick={() => setPick(k)} title={k} />)}</div>}
      </Body>
      <Bar><Btn busy={busy} disabled={!pick} onClick={async () => { if (await run('send_nudge', { p_card: `Repair · ${pick}`, p_words: '' })) { toast(`Sent. ${partner} can say thank you, ask for more time, or ask to talk.`); nav('/') } }}>Send to {partner}</Btn></Bar>
    </Screen>)
}

/* ───────── State of Us history ───────── */
export function StateHistory() {
  const list = useData<any[]>('game_list')
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const months = (list.data ?? []).filter(x => x.game === 'state_of_us').sort((a, b) => b.period.localeCompare(a.period))
  return (
    <Screen><Top back="/games" title="State of Us" />
      <Body tight>
        <p className="t-label">Your months together</p>
        {list.loading ? <Skeleton h={120} /> : months.map(m => <Row key={m.id} title={new Date(m.period + '-01').toLocaleDateString([], { month: 'long', year: 'numeric' })}
          meta={m.me_finished && m.partner_finished ? 'Done together' : m.partner_finished ? `${partner} has finished. Your turn.` : m.me_finished ? `Waiting for ${partner}` : 'In progress'} to={`/games/state_of_us?period=${m.period}`} />)}
        <p className="t-small">A skipped month leaves no trace. It simply isn’t here.</p>
      </Body></Screen>)
}

/* ───────── specials ───────── */
function Rewrite() {
  const nav = useNavigate()
  const st = useData<any>('game_open', { p_game: 'rewrite', p_period: '1' })
  const [i, setI] = useState(-1)
  const [lines, setLines] = useState<Record<string, string>>({})
  const [kept, setKept] = useState<string[]>([])
  const { run } = useAction()
  useEffect(() => { const a = st.data?.mine?.answers; if (a) { setLines(a.lines ?? {}); setKept(a.kept ?? []) } }, [st.data?.mine?.updated_at]) // eslint-disable-line
  const save = (l = lines, k = kept) => st.data && run('game_save', { p_session: st.data.session.id, p_answers: { lines: l, kept: k }, p_finished: false })
  if (i === -1) return (
    <Screen><Top back="/games" title="Rewrite Room" />
      <Body>
        <h1 className="t-h1">Say it without the sting</h1>
        <p className="t-body sec">Practise turning a criticism into a complaint you can hear. You rewrite lines from Dana and Lee, a fictional couple, never your own arguments.</p>
        {['Read what Dana or Lee said.', 'Write a gentler version: how you feel, about what, what you’d like.', 'Keep any line that lands for you.'].map((b, k) => <p key={k} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><b style={{ color: 'var(--accent)' }}>{k + 1}</b>{b}</p>)}
        {kept.length > 0 && <Row title="Lines you kept" meta={`${kept.length} kept · only you see these`} onClick={() => setI(99)} />}
      </Body>
      <Bar><Btn onClick={() => setI(0)}>Start</Btn><p className="t-small center">Five lines. Stop whenever you like.</p></Bar>
    </Screen>)
  if (i === 99 || i >= REWRITE.length) return (
    <Screen><Top back="/games" title="Rewrite Room" />
      <Body>
        <h1 className="t-h1">Lines you kept</h1>
        <p className="t-small">Only you see these, unless you choose to share one.</p>
        {!kept.length ? <Empty title="Nothing kept yet" /> : kept.map(t => <div key={t} className="card"><p className="t-label">{REWRITE.find(r => r.topic === t)?.topic}</p><p className="t-body">{lines[t]}</p></div>)}
      </Body>
      <Bar><Btn onClick={() => nav('/games')}>Done</Btn></Bar>
    </Screen>)
  const r = REWRITE[i]
  return (
    <Screen><Top onBack={() => setI(i ? i - 1 : -1)} back title="Rewrite Room" />
      <Steps step={i + 1} of={REWRITE.length} />
      <Body key={i}>
        <h2 className="t-h2">Rewrite it gently</h2>
        <p className="t-small">Dana and Lee are a fictional couple. This room is for practice, never for your own arguments. Nobody votes.</p>
        <div className="card clayed a-in"><p className="t-label clay">{r.topic} · {r.who} says</p><p className="t-body">{r.line}</p></div>
        <Field label="Your gentle version" id="rw" hint="Only you see this until you share it."><textarea id="rw" className="textarea" value={lines[r.topic] ?? ''} onChange={e => setLines({ ...lines, [r.topic]: e.target.value })} placeholder={r.example} /></Field>
        <div className="card soft"><p className="t-label">Try this shape</p><p className="t-small" style={{ color: 'var(--text)' }}>Say how you feel, about what, and what you’d like. No “always” or “never.”</p></div>
        <Choice multi checked={kept.includes(r.topic)} onClick={() => { const k = kept.includes(r.topic) ? kept.filter(x => x !== r.topic) : [...kept, r.topic]; setKept(k); save(lines, k) }} title="Keep this line" />
      </Body>
      <Bar><Btn onClick={() => { save(); setI(i + 1) }}>{i === REWRITE.length - 1 ? 'See what you kept' : 'Next couple'}</Btn></Bar>
    </Screen>)
}

function SayBack() {
  const { me } = useApp(); const nav = useNavigate()
  const a = me?.profile?.name ?? 'You', b = me?.partner?.name ?? 'Partner'
  const [turn, setTurn] = useState<0 | 1>(1)
  const [level, setLevel] = useState<1 | 2 | 3>(1)
  const [phase, setPhase] = useState<'intro' | 'share' | 'check' | 'care'>('intro')
  const [close, setClose] = useState<string | null>(null)
  const [care, setCare] = useState<string | null>(null)
  const sharer = turn ? b : a, listener = turn ? a : b
  const prompt = SAY_BACK[level][(level + (turn ? 1 : 0) + new Date().getDate()) % SAY_BACK[level].length]
  if (phase === 'intro') return (
    <Screen><Top back="/games" title="Say It Back" />
      <Body>
        <h1 className="t-h1">Listen, then say it back</h1>
        <p className="t-body sec">One of you shares for about a minute. The other says it back in their own words, before responding. Then swap.</p>
        {['Pick a level. Level 1 is light, level 3 is deep.', 'Share, then say it back.', 'The sharer says how close it was, and picks a small kindness.'].map((x, k) => <p key={k} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><b style={{ color: 'var(--accent)' }}>{k + 1}</b>{x}</p>)}
      </Body>
      <Bar><Btn onClick={() => setPhase('share')}>Start</Btn><p className="t-small center">About 10 minutes, on one phone. Nothing is saved.</p></Bar>
    </Screen>)
  if (phase === 'share') return (
    <Screen><Top onBack={() => setPhase('intro')} back title="Say It Back" />
      <Body>
        <p className="t-label">Play together, on one phone</p>
        <h1 className="t-h1">{sharer} shares, {listener} says it back</h1>
        <div className="seg">{([1, 2, 3] as const).map(l => <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>Level {l}</button>)}</div>
        <div className="card a-flip" key={prompt}><p className="t-label">{sharer}, share about</p><p className="t-h2">{prompt}</p></div>
        {[`${sharer} shares for about a minute, out loud.`, `${listener} says it back in their own words.`, `${sharer} says how close it was. Then swap.`].map((x, k) => <p key={k} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><b style={{ color: 'var(--accent)' }}>{k + 1}</b>{x}</p>)}
        <p className="t-small">Either of you can lower the level any time, no reason needed. Nothing here is saved.</p>
      </Body>
      <Bar><Btn onClick={() => setPhase('check')}>{listener} has said it back</Btn></Bar>
    </Screen>)
  if (phase === 'check') return (
    <Screen><Top onBack={() => setPhase('share')} back title="Say It Back" />
      <Body>
        <h1 className="t-h1">{sharer}, this one is for you</h1>
        <h2 className="t-h2">How close did {listener} get?</h2>
        <div className="list">{['Spot on', 'Close, with one thing missing', 'Not quite yet'].map(o => <Choice key={o} checked={close === o} onClick={() => setClose(o)} title={o} />)}</div>
        {close && close !== 'Spot on' && <p className="t-small">Say what was missing out loud. Nothing here is saved.</p>}
      </Body>
      <Bar><Btn disabled={!close} onClick={() => setPhase(close === 'Not quite yet' ? 'share' : 'care')}>{close === 'Not quite yet' ? `${listener} tries again` : 'Next'}</Btn></Bar>
    </Screen>)
  return (
    <Screen><Top back title="Say It Back" />
      <Body>
        <h1 className="t-h1">What would help right now?</h1>
        <p className="t-small">{sharer} picks one.</p>
        <div className="list">{SAY_BACK_CARE.map(o => <Choice key={o} checked={care === o} onClick={() => setCare(o)} title={o} />)}</div>
      </Body>
      <Bar><Btn disabled={!care} onClick={() => { setTurn(turn ? 0 : 1); setClose(null); setCare(null); setPhase('share') }}>Swap turns</Btn><Btn kind="link" onClick={() => nav('/games')}>Finish</Btn></Bar>
    </Screen>)
}

function Q36Game() {
  const nav = useNavigate(); const { me } = useApp()
  const a = me?.profile?.name ?? 'You', b = me?.partner?.name ?? 'Partner'
  const [done, setDone] = useState<number>(() => Number(localStorage.getItem('lb-q36') ?? 0))
  const [set, setSet] = useState<number | null>(null)
  const [i, setI] = useState(0)
  if (set === null) return (
    <Screen><Top back="/games" title="36 Questions" />
      <Body>
        <h1 className="t-h1">Closer, one evening at a time</h1>
        <p className="t-body sec">Three sets of twelve questions, each a little deeper. Sit together with one phone and take turns answering out loud.</p>
        {['Easy openers', 'Getting closer', 'The deep end'].map((t, k) => <Row key={t} title={`Set ${k + 1}`} meta={t} right={<Chip tone={k < done ? 'ok' : k === done ? 'brand' : ''}>{k < done ? 'Done' : k === done ? 'Ready' : `After set ${k}`}</Chip>} onClick={k <= done ? () => { setSet(k); setI(0) } : undefined} />)}
      </Body>
      <Bar><Btn disabled={done >= 3} onClick={() => { setSet(Math.min(done, 2)); setI(0) }}>{done >= 3 ? 'All three sets done' : `Start set ${done + 1}`}</Btn><p className="t-small center">Nothing you say is saved. There’s no rush between sets.</p></Bar>
    </Screen>)
  const q = Q36[set][i]
  const last = i === 11
  return (
    <Screen><Top onBack={() => setSet(null)} back title="36 Questions" />
      <Steps step={i + 1} of={12} />
      <Body>
        <p className="t-label">{i % 2 ? a : b} answers first</p>
        <div className="card a-flip" key={q} style={{ minHeight: 200, justifyContent: 'center' }}><p className="t-h1" style={{ fontSize: '1.625rem' }}>{q}</p></div>
        <p className="t-small">Both answer out loud. Skip any question, no reason needed.</p>
      </Body>
      <Bar><Btn onClick={() => { if (last) { const d = Math.max(done, set + 1); localStorage.setItem('lb-q36', String(d)); setDone(d); toast(`Set ${set + 1}, done. The next is there whenever you both want it.`); nav('/games') } else setI(i + 1) }}>{last ? 'Finish the set' : 'Next question'}</Btn>
        {!last && <Btn kind="link" onClick={() => setI(i + 1)}>Skip</Btn>}</Bar>
    </Screen>)
}

const ASK_VAGUE = ['“I wish you’d help more around the house.”', '“I want more us-time.”', '“I need more affection.”', '“I wish you’d tell me how you feel more often.”', '“I want to feel more appreciated.”']
const ASK_IDEAS: Record<string, string[]> = { 0: ['Take the bins out on Monday nights', 'Do the dishes on Tuesday and Thursday'], 1: ['A walk together Sunday morning', 'Phones away for dinner on Thursday'],
  2: ['A long hug when you get home', 'Hold my hand on our walk'], 3: ['Tell me one feeling from your day at dinner', 'Text me how the big meeting went'], 4: ['Say one thing you noticed I did this week', 'Leave me a note on Friday'] }
function Ask() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const { rows } = useTable<any>('nudges', { order: 'created_at', desc: true, limit: 30 })
  const [vague, setVague] = useState<number | null>(null)
  const [ask, setAsk] = useState('')
  const [step, setStep] = useState(0)
  const { run, busy } = useAction()
  const asks = (rows ?? []).filter(n => n.card.startsWith('Ask · '))
  const forMe = asks.find(n => n.from_id !== me?.profile?.id)
  const mine = asks.find(n => n.from_id === me?.profile?.id)
  if (step === 0) return (
    <Screen><Top back="/games" title="The Specific Ask" />
      <Body>
        {forMe && <div className="card" style={{ borderColor: 'var(--accent)' }}>
          <p className="t-label">{partner} asks</p><p className="t-h3">{quoteIt(forMe.card.slice(6))}</p>
          <p className="t-small">When you’ve done it, log it and {partner} confirms. It counts once you both say it happened.</p>
          <Btn onClick={() => nav('/log/deposit', { state: { words: `Did what you asked: ${forMe.card.slice(6)}` } })}>I did it, log it</Btn></div>}
        {mine && <div className="card soft"><p className="t-label">Your open ask</p><p className="t-body">{quoteIt(mine.card.slice(6))}</p><p className="t-small">One open ask each at a time, so asks never pile up into a to-do list.</p></div>}
        <h1 className="t-h1">Which one sounds like you?</h1>
        <p className="t-body sec">Pick a vague wish. Next you’ll turn it into something {partner} can actually do.</p>
        <div className="list">{ASK_VAGUE.map((v, k) => <Choice key={v} checked={vague === k} onClick={() => setVague(k)} title={v} />)}</div>
      </Body>
      <Bar><Btn disabled={vague === null} onClick={() => setStep(1)}>Make it specific</Btn></Bar>
    </Screen>)
  return (
    <Screen><Top onBack={() => setStep(0)} back title="The Specific Ask" />
      <Body>
        <h1 className="t-h1">Make it specific</h1>
        <p className="t-small">One open ask each at a time, so asks never pile up into a to-do list.</p>
        <div className="card soft"><p className="t-label">The vague version</p><p className="t-body">{ASK_VAGUE[vague!]}</p></div>
        <Field label="Your specific ask: who, what and when" id="ask" hint={`${partner} will see this.`}><textarea id="ask" className="textarea" value={ask} onChange={e => setAsk(e.target.value)} /></Field>
        <p className="t-label">Ideas</p>{ASK_IDEAS[vague!].map(x => <Choice key={x} checked={ask === x} onClick={() => setAsk(x)} title={x} />)}
      </Body>
      <Bar><Btn busy={busy} disabled={!ask.trim() || !!mine} onClick={async () => { if (await run('send_nudge', { p_card: `Ask · ${ask.trim()}`, p_words: '' })) { toast(`Sent to ${partner}`); nav('/games') } }}>{mine ? 'You already have an open ask' : `Ask ${partner}`}</Btn>
        <p className="t-small center">It counts as a deposit once you both confirm it was done.</p></Bar>
    </Screen>)
}

function Weather() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const st = useData<any>('game_open', { p_game: 'weather', p_period: today() })
  const { rows } = useTable<any>('game_answers', { order: 'updated_at', desc: true, limit: 80 })
  const sessions = useData<any[]>('game_list')
  const { run, busy } = useAction()
  const mine = st.data?.mine?.answers?.w, theirs = st.data?.partner?.answers?.w
  const stormy = useMemo(() => {
    const ids = new Set((sessions.data ?? []).filter(s => s.game === 'weather').map(s => s.id))
    return (rows ?? []).filter(a => ids.has(a.session_id) && a.user_id === me?.profile?.id).slice(0, 3).every(a => a.answers?.w === 'Stormy') && (rows ?? []).length >= 3
  }, [rows, sessions.data]) // eslint-disable-line
  return (
    <Screen><Top back="/games" title="Weather Report" />
      <Body>
        <h1 className="t-h1">How’s your weather today?</h1>
        <p className="t-small">Optional, every day. Skipping a day is invisible.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 6 }}>
          {WEATHER.map(([w, ic]) => (
            <button key={w} aria-pressed={mine === w} disabled={!st.data || !!mine} onClick={() => run('game_save', { p_session: st.data.session.id, p_answers: { w }, p_finished: true }).then(() => st.retry())}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '12px 4px', borderRadius: 14, cursor: 'pointer', background: mine === w ? 'var(--accent)' : 'var(--surface)', color: mine === w ? 'var(--on-accent)' : 'var(--text)', border: '1px solid var(--line)', fontSize: '0.6875rem', fontWeight: 600, minHeight: 72 }}>
              <Icon name={ic as any} size={22} />{w}</button>))}
        </div>
        {mine && !theirs && <p className="t-small">{partner}’s weather appears once they check in too.</p>}
        {theirs && <div className="card a-flip"><p className="t-label">{partner} · {theirs}</p><p className="t-small">Shared after you both checked in</p>
          <p className="legend">Send {partner} a quick reply</p>
          <div className="list">{WEATHER_REPLIES.map(r => <button key={r} className="row" disabled={busy} onClick={async () => { await run('send_nudge', { p_card: `Weather · ${r}`, p_words: '' }); toast(`Sent to ${partner}`) }}><span className="t-h3">{r}</span></button>)}</div></div>}
        {stormy && <div className="card soft a-in" style={{ flexDirection: 'row', alignItems: 'center' }}><Character who={me?.profile?.accountant ?? 'owl'} size={48} />
          <span style={{ fontSize: '0.875rem' }}>It’s been stormy for a few days. Only you can see this. Would your Pause Plan or a talk invite help?</span></div>}
        {stormy && <div className="btn-row"><Btn kind="secondary" to="/cards/brave">Invite {partner} to talk</Btn><Btn kind="secondary" to="/games/card/pause_plan">Open our Pause Plan</Btn></div>}
        <Btn kind="link" onClick={() => nav('/games/weather/month')}>This month, side by side</Btn>
      </Body>
    </Screen>)
}

export function WeatherMonth() {
  const { me } = useApp(); const partner = me?.partner?.name ?? 'your partner'
  const list = useData<any[]>('game_list')
  const { rows } = useTable<any>('game_answers', { limit: 200 })
  const days = Array.from({ length: new Date().getDate() }, (_, k) => { const d = new Date(); d.setDate(k + 1); return d.toISOString().slice(0, 10) })
  const sess = Object.fromEntries((list.data ?? []).filter(s => s.game === 'weather').map(s => [s.period, s.id]))
  const at = (day: string, who: 'me' | 'them') => (rows ?? []).find(a => a.session_id === sess[day] && (who === 'me' ? a.user_id === me?.profile?.id : a.user_id !== me?.profile?.id))?.answers?.w
  const color: Record<string, string> = { Clear: 'var(--accent)', 'Partly cloudy': 'color-mix(in srgb, var(--accent) 65%, var(--surface))', Foggy: 'var(--line)', Rainy: 'var(--brand)', Stormy: 'var(--clay)' }
  return (
    <Screen><Top back="/games/weather" title="Weather Report" />
      <Body>
        <h1 className="t-h1">{new Date().toLocaleDateString([], { month: 'long' })}, side by side</h1>
        <p className="t-small">No averages, no counts. Just the shape of the month. Empty squares are days you skipped.</p>
        {(['me', 'them'] as const).map(w => <div key={w}><p className="t-label" style={{ marginBottom: 6 }}>{w === 'me' ? 'You' : partner}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>{days.map(d => { const x = at(d, w); return <span key={d} title={x ?? 'Skipped'} style={{ aspectRatio: '1', borderRadius: 8, background: x ? color[x] : 'transparent', border: '1px solid var(--line)' }} /> })}</div></div>)}
      </Body>
    </Screen>)
}

function Caught() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const [w, setW] = useState(''); const [when_, setWhen] = useState<'later' | 'now'>('later')
  const { run, busy } = useAction()
  const { rows } = useTable<any>('nudges', { order: 'created_at', desc: true, limit: 30 })
  const got = (rows ?? []).find(n => n.card.startsWith('Caught · ') && n.from_id !== me?.profile?.id)
  return (
    <Screen><Top back="/games" title="Caught You" />
      <Body>
        {got && <div className="card a-pop" style={{ borderColor: 'var(--accent)' }}><p className="t-label">{partner} caught you</p><p className="t-h3">{quoteIt(got.card.slice(9))}</p>
          <p className="t-small">A gift, not a transaction. It doesn’t add to your record.</p></div>}
        <h1 className="t-h1">Caught you being good</h1>
        <p className="t-body sec">Write down something {partner} did that you appreciated. It arrives as a surprise.</p>
        <Field label="I caught you…" id="c" hint={`${partner} will see this.`}><textarea id="c" className="textarea" value={w} onChange={e => setW(e.target.value)} placeholder="…making my coffee before you left, even though you were running late." /></Field>
        <div className="list"><p className="legend">When it arrives</p>
          <Choice checked={when_ === 'later'} onClick={() => setWhen('later')} title="Sometime in the next few days" meta="A nice surprise" />
          <Choice checked={when_ === 'now'} onClick={() => setWhen('now')} title="Right now" /></div>
        <p className="t-small">Notes are gifts, not transactions. They never add to the ledger.</p>
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('send_nudge', { p_card: `Caught · ${w.trim()}`, p_words: '', p_delay_hours: when_ === 'later' ? 24 + Math.floor(Math.random() * 48) : 0 })) { toast(when_ === 'later' ? 'It’ll arrive as a surprise.' : `Sent to ${partner}`); nav('/games') } }}>Send the note</Btn></Bar>
    </Screen>)
}

function LLC() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const theirLang = (me?.partner?.receive_order?.[0] ?? 'time') as Lang
  const myLang = (me?.profile?.receive_order?.[0] ?? 'words') as Lang
  const st = useData<any>('game_open', { p_game: 'llc', p_period: week() })
  const rec = useData<any>('get_record')
  const { run } = useAction()
  const started = !!st.data?.mine
  const day = (new Date().getDay() + 6) % 7
  const tries = LLC_TRIES[theirLang]
  const myWeek = (rec.data?.items ?? []).filter((i: any) => i.type === 'deposit' && i.by === me?.profile?.id && i.at >= week())
  if (!started) return (
    <Screen><Top back="/games" title="Love Language Challenge" />
      <Body>
        <h1 className="t-h1">A week in each other’s language</h1>
        <div className="card soft" style={{ gap: 0 }}><div className="kv"><span>{partner} feels most cared for through</span><b>{LANGS[theirLang].title}</b></div><div className="kv"><span>You feel most cared for through</span><b>{LANGS[myLang].title}</b></div></div>
        <p className="t-body" style={{ fontSize: '0.875rem' }}>For seven days, you each get one small way to show care in the other’s language. It only counts when the other person confirms it.</p>
      </Body>
      <Bar><Btn onClick={async () => { await run('game_save', { p_session: st.data.session.id, p_answers: { started: today() }, p_finished: false }); st.retry() }}>Start the week together</Btn>
        <p className="t-small center">{partner} needs to start too. Either of you can stop any day.</p></Bar>
    </Screen>)
  return (
    <Screen><Top back="/games" title="Love Language Challenge" />
      <Steps step={day + 1} of={7} />
      <Body>
        <p className="t-label">Day {day + 1} · {partner}’s language is {LANGS[theirLang].short}</p>
        <div className="card a-flip"><p className="t-label">Today’s try</p><p className="t-h2">{tries[day]}</p></div>
        <p className="t-small">Do it your way. When you’ve done it, log it and {partner} confirms.</p>
        <p className="t-label" style={{ marginTop: 6 }}>Your week</p>
        {myWeek.length ? myWeek.map((i: any) => <Row key={i.id} title={i.words || LANGS[i.act as Lang].title} meta={when(i.at)} right={<Chip tone={i.status === 'confirmed' ? 'ok' : ''}>{i.status === 'confirmed' ? 'Confirmed' : 'Pending'}</Chip>} />) : <p className="t-small">Nothing logged yet this week.</p>}
        <p className="t-small">Skipped days aren’t shown to {partner}, and there’s no score.</p>
      </Body>
      <Bar><Btn onClick={() => nav('/log/deposit', { state: { act: theirLang, words: tries[day] } })}>I did it, log it</Btn></Bar>
    </Screen>)
}
