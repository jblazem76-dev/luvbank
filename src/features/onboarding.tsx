import { useRef, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useApp, useAction, useData } from '../lib/app'
import { StyleStep } from './chapters'
import { QuickExitButton } from './care'
import { LANGS, LANG_ORDER, HOPES, cap, type Lang } from '../content/copy'
import { HOPES_PERSONAL, HOPES_SINGLE, HOPES_AGAIN, PATHS, isPersonal } from '../content/chapters'
import { ACCOUNTANTS, SIGNATURE, type AccountantKey } from '../content/accountants'
import { Screen, Top, Body, Bar, Btn, Steps, Choice, Choices, Field, ErrorBox, Icon, Character, CAST, Switch, Avatar, Empty, toast } from '../ui/kit'

/** Alex's path has 7 steps; a partner who joined sets up their side in 5. */
function useFlow() {
  const joined = useLocation().pathname.startsWith('/setup')
  const order = joined ? ['style', 'receive', 'give', 'hopes', 'privacy', 'accountant'] : ['path', 'style', 'names', 'receive', 'give', 'hopes', 'privacy', 'accountant']
  const stepOf = (k: string) => order.indexOf(k) + 1
  const next = (k: string) => order[order.indexOf(k) + 1]
  return { joined, total: order.length, stepOf, next, url: (k: string) => joined ? `/setup/${k}` : `/start/${k}` }
}

const COUPLE_KINDS = ['together', 'engaged', 'married']
export function StartPath() {
  const { me } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const sp = me?.profile?.start_path ?? null
  const [v, setV] = useState<string | null>(sp && COUPLE_KINDS.includes(sp) ? 'couple' : sp)
  return (
    <Screen>
      <div style={{ height: 14 }} />
      <Steps step={1} of={f.total} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>Where are you right now?</h1>
        <p className="t-body sec a-in d2">There’s no wrong answer, and you can change it as life does.</p>
        <Choices legend="Where you are" value={v} onChange={setV} options={[
          ...PATHS.slice(0, 3),
          { value: 'couple', title: 'We’re a couple', meta: 'We’re both on LuvBank and share one record. Next, you’ll say whether you’re dating, engaged or married.' },
          PATHS[3],
          { value: 'rebuilding', title: 'Rebuilding us', meta: 'We’re a couple going slower after something hard, with more room for repair.' },
        ]} />
        <p className="t-small">Only you see which one you picked.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!v} onClick={async () => {
        if (v === 'couple') { nav('/start/couple'); return }
        if (await run('save_onboarding', { p: { start_path: v } }) !== null) nav(f.url('style'))
      }}>Continue</Btn></Bar>
    </Screen>
  )
}

export function StartCouple() {
  const { me } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const sp = me?.profile?.start_path ?? null
  const [v, setV] = useState<string | null>(sp && COUPLE_KINDS.includes(sp) ? sp : null)
  return (
    <Screen>
      <div style={{ height: 14 }} />
      <Steps step={1} of={f.total} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>What kind of couple are you?</h1>
        <p className="t-body sec a-in d2">This picks the tools that open for you. Your partner says yes in the app too before anything changes for both of you.</p>
        <Choices legend="Your chapter" value={v} onChange={setV} options={[
          { value: 'together', title: 'Together', meta: 'Dating or committed, and not engaged or married. The shared record, repairs, games and the Vault for two.' },
          { value: 'engaged', title: 'Engaged', meta: 'Everything in Together, plus premarital talks, the money talk, vows in private and wedding planning.' },
          { value: 'married', title: 'Married', meta: 'Everything in Engaged, plus anniversary rituals.' },
        ]} />
        <p className="t-small">You can move to the next chapter later, together.</p>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!v} onClick={async () => { if (await run('save_onboarding', { p: { start_path: v } }) !== null) nav(f.url('style')) }}>Continue</Btn>
        <Btn kind="link" to="/start/path">Back</Btn>
      </Bar>
    </Screen>
  )
}

export function Names() {
  const { me, reload } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const [name, setName] = useState(me?.profile?.name ?? '')
  const [partner, setPartner] = useState(me?.private?.partner_name ?? '')
  const solo = me?.profile?.start_path === 'solo' || isPersonal(me?.profile?.start_path)
  return (
    <Screen>
      <Top back={f.url('style')} />
      <Steps step={f.stepOf('names')} of={f.total} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>{solo ? 'What should we call you?' : 'What should we call you both?'}</h1>
        <p className="t-body sec">First names are enough.{!solo && ' Your partner can change theirs after you pair.'}</p>
        <Field label="Your name" id="n1"><input id="n1" className="input" value={name} onChange={e => setName(e.target.value)} autoComplete="given-name" /></Field>
        {!solo && <Field label="Your partner’s name" id="n2" hint="On your own for now? Leave your partner’s name blank."><input id="n2" className="input" value={partner} onChange={e => setPartner(e.target.value)} /></Field>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!name.trim()} onClick={async () => {
        if (await run('save_onboarding', { p: { name: name.trim(), partner_name: partner.trim() } }) !== null) { await reload(); nav(f.url('receive')) }
      }}>Continue</Btn></Bar>
    </Screen>
  )
}

const LANG_ICON: Record<Lang, any> = { words: 'word', time: 'clock', acts: 'hand', touch: 'touch', gifts: 'gift' }
const ROW = 88

/** Drag the circles into order. Keyboard: focus a circle, then arrow up or down. */
function Ranker({ order, setOrder, give = false }: { order: Lang[]; setOrder: (o: Lang[]) => void; give?: boolean }) {
  const [drag, setDrag] = useState<{ l: Lang; from: number; dy: number } | null>(null)
  const [say, setSay] = useState('')
  const start = useRef(0)
  const to = drag ? Math.max(0, Math.min(order.length - 1, Math.round((drag.from * ROW + drag.dy) / ROW))) : -1
  const commit = (from: number, toI: number) => {
    if (from === toI) return
    const o = [...order]; const [x] = o.splice(from, 1); o.splice(toI, 0, x); setOrder(o)
    setSay(`${LANGS[x].title}, now number ${toI + 1} of ${o.length}`)
    navigator.vibrate?.(8)
  }
  const yOf = (l: Lang, i: number) => {
    if (!drag) return i * ROW
    if (l === drag.l) return drag.from * ROW + drag.dy
    if (drag.from < to && i > drag.from && i <= to) return (i - 1) * ROW
    if (drag.from > to && i < drag.from && i >= to) return (i + 1) * ROW
    return i * ROW
  }
  return (
    <>
      <ol className="rk" aria-label="Your order, most important first" style={{ height: order.length * ROW }}>
        {order.map((l, i) => {
          const me = drag?.l === l
          const rank = me ? to : Math.round(yOf(l, i) / ROW)
          return (
            <li key={l} style={{ display: 'contents' }}>
              <button type="button" className={`rk-row${me ? ' drag' : ''}${rank === 0 ? ' first' : ''}`}
                style={{ transform: `translateY(${yOf(l, i)}px)` }}
                aria-label={`${LANGS[l].title}, number ${i + 1} of ${order.length}. Drag, or use the arrow keys to move it.`}
                onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); start.current = e.clientY; setDrag({ l, from: i, dy: 0 }) }}
                onPointerMove={e => { if (drag?.l === l) setDrag({ ...drag, dy: e.clientY - start.current }) }}
                onPointerUp={() => { if (drag?.l === l) { commit(drag.from, to); setDrag(null) } }}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={e => {
                  if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); commit(i, i - 1); requestAnimationFrame(() => (document.activeElement as HTMLElement)?.focus()) }
                  if (e.key === 'ArrowDown' && i < order.length - 1) { e.preventDefault(); commit(i, i + 1) }
                }}>
                <span className="rk-orb" aria-hidden="true">
                  <span className="rk-floor" style={{ animationDelay: `${i * -0.6}s` }} />
                  <span className="rk-ball" style={{ background: `var(--lang-${l})`, animationDelay: `${i * -0.6}s` }}><Icon name={LANG_ICON[l]} size={rank === 0 ? 30 : 26} /></span>
                </span>
                <span style={{ flex: 1, minWidth: 0 }}><span className="t-h3" style={{ display: 'block' }}>{LANGS[l].title}</span><span className="t-small">{give ? LANGS[l].give : LANGS[l].meta}</span></span>
                <span className="rk-num" aria-hidden="true">{rank + 1}</span>
                <span className="rk-grip" aria-hidden="true"><i /><i /><i /></span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="t-small">Press and drag a circle up or down.</p>
      <span className="sr-only" aria-live="polite">{say}</span>
    </>
  )
}

export function Receive() {
  const { me } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const partner = f.joined ? (me?.partner?.name ?? 'your partner') : (me?.private?.partner_name || 'your partner')
  const personal = !f.joined && isPersonal(me?.profile?.start_path)
  const [order, setOrder] = useState<Lang[]>((me?.profile?.receive_order?.length ? me.profile.receive_order : LANG_ORDER) as Lang[])
  return (
    <Screen>
      <Top back={f.joined ? f.url('style') : f.url('names')} />
      <Steps step={f.stepOf('receive')} of={f.total} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>How do you like to receive care?</h1>
        <p className="t-body sec">Put what matters most to you at the top. There’s no wrong order{personal ? '.' : ', and you can change it later on your profile.'}</p>
        <p className="t-small">{personal ? 'Only you see this for now. If you pair with someone later, they’ll see your order so they know what lands.' : f.joined ? `${cap(partner)} will see your order, so they know what lands.` : `${cap(partner)} will see your order once you pair, so they know what lands.`}</p>
        <Ranker order={order} setOrder={setOrder} />
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('save_onboarding', { p: { receive_order: order } }) !== null) nav(f.url('give')) }}>Continue</Btn></Bar>
    </Screen>
  )
}

const TIP: Record<Lang, string> = {
  words: 'hear it in words. When you do something kind, say it out loud too.',
  time: 'get undivided time. Put the phone away when you show up.',
  acts: 'have something taken off your plate. Say what would help most.',
  touch: 'feel it up close. A hand or a hug says it for you.',
  gifts: 'get a small “I thought of you”. Let people know that’s what lands.',
}

export function Give() {
  const { me } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const recv = (me?.profile?.receive_order?.length ? me.profile.receive_order : LANG_ORDER) as Lang[]
  const [order, setOrderRaw] = useState<Lang[]>((me?.profile?.give_order?.length ? me.profile.give_order : ['acts', 'time', 'words', 'touch', 'gifts']) as Lang[])
  // The insight waits until the person has actually ordered the circles (or had saved an order before).
  const [moved, setMoved] = useState(!!me?.profile?.give_order?.length)
  const setOrder = (o: Lang[]) => { setOrderRaw(o); setMoved(true) }
  const differs = order[0] !== recv[0]
  const personal = !f.joined && isPersonal(me?.profile?.start_path)
  return (
    <Screen>
      <Top back={f.url('receive')} />
      <Steps step={f.stepOf('give')} of={f.total} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>And how do you tend to give it?</h1>
        <p className="t-body sec">How you naturally show care, which isn’t always how you like to get it.</p>
        <Ranker order={order} setOrder={setOrder} give />
        {moved && <div className="card soft a-rise" aria-live="polite">
          <p className="t-label" style={{ color: 'var(--accent)' }}>Worth knowing</p>
          <p className="t-body" style={{ fontSize: '0.875rem' }}>{differs
            ? `You give with ${LANGS[order[0]].short}, but you most like to ${TIP[recv[0]]}`
            : personal ? `You give the way you like to receive: ${LANGS[order[0]].short}. Not everyone does, so it’s worth asking the people you date.`
            : `You give the way you like to receive: ${LANGS[order[0]].short}. Check your partner’s order once you pair. It may be different.`}</p>
        </div>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('save_onboarding', { p: { give_order: order } }) !== null) nav(f.url('hopes')) }}>Continue</Btn></Bar>
    </Screen>
  )
}

export function Hopes() {
  const { me } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const sp = me?.profile?.start_path
  const options = f.joined ? HOPES : sp === 'again' ? HOPES_AGAIN : sp === 'single' ? HOPES_SINGLE : isPersonal(sp) ? HOPES_PERSONAL : HOPES
  // Earlier picks from another path's list would count toward the two without showing, and lock every box. Keep only ones on this list.
  const [picked, setPicked] = useState<string[]>(() => (me?.private?.hopes ?? []).filter((h: string) => options.includes(h)).slice(0, 2))
  const toggle = (h: string) => setPicked(p => p.includes(h) ? p.filter(x => x !== h) : p.length >= 2 ? p : [...p, h])
  return (
    <Screen>
      <Top back={f.url('give')} />
      <Steps step={f.stepOf('hopes')} of={f.total} />
      <Body>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>What would make this worth it?</h1>
        <p className="t-body sec">Pick up to two. The guide you’ll choose in a moment (we call them accountants) uses this to know what to notice. Only you see it.</p>
        <div className="list" role="group" aria-label="Choose up to two">
          {options.map(h => <Choice key={h} multi checked={picked.includes(h)} onClick={() => toggle(h)} title={h} />)}
        </div>
        {picked.length >= 2 && <p className="t-small" role="status">That’s two. Untick one to pick another.</p>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={async () => { if (await run('save_onboarding', { p: { hopes: picked } }) !== null) nav(f.url('privacy')) }}>Continue</Btn></Bar>
    </Screen>
  )
}

export function Privacy() {
  const { me } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const partner = f.joined ? (me?.partner?.name ?? 'your partner') : (me?.private?.partner_name || 'your partner')
  const [improve, setImprove] = useState<boolean>(me?.private?.help_improve ?? false)
  const [read, setRead] = useState<boolean>(me?.profile?.read_status ?? true)
  const [research, setResearch] = useState<boolean>(me?.private?.research ?? false)
  const personal = !f.joined && isPersonal(me?.profile?.start_path)
  const lines = personal ? [
    (me?.profile?.start_path === 'single' ? 'Your list, journal and Sunday resets are encrypted and only for you.' : 'Your list, date notes, journal and check-ins are encrypted and only for you.'),
    'If you pair with someone later, none of it is shared. Not even that it exists.',
    'You can export or delete everything, any time.',
    'We never sell your data. Any ads or sponsors are clearly labeled, and never use what you write.',
  ] : [
    f.joined ? `Your entries are encrypted. Only you and ${partner} can read them.` : 'Your entries are encrypted. Only you and the partner you invite can read them.',
    `${cap(partner)} never sees your drafts or your accountant’s notes. Game answers show only after you’ve both finished.`,
    'You can export or delete everything, any time.',
    'We never sell your data. Any ads or sponsors are clearly labeled, and never use what you write.',
  ]
  return (
    <Screen>
      <Top back={f.url('hopes')} />
      <Steps step={f.stepOf('privacy')} of={f.total} />
      <Body tight>
        <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>Your privacy, in plain words</h1>
        {lines.map((l, i) => (
          <div key={i} className="a-in" style={{ animationDelay: `${120 + i * 70}ms`, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Icon name={i === 0 ? 'lock' : i === 1 ? 'eye' : i === 2 ? 'book' : 'shield'} size={20} color="var(--accent)" style={{ marginTop: 2, flex: 'none' }} />
            <p className="t-body" style={{ fontSize: '0.875rem', minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>{l}</p>
          </div>
        ))}
        <Switch checked disabled onChange={() => {}} label="Store my entries · needed" meta={personal ? 'So the app works. Encrypted, and only for you.' : 'So the app works. Encrypted, and only for the two of you.'} />
        {!personal && <Switch checked={read} onChange={setRead} label={`Show ${partner} when I’ve read something`} meta={`${cap(partner)} sees “read” or “needs a little time”, nothing more. On by default.`} />}
        <Switch checked={improve} onChange={setImprove} label="Help improve LuvBank" meta="Anonymous usage counts, never what you write." />
        <Switch checked={research} onChange={setResearch} label="Research invitations" meta="Now and then, ask if we can learn from you." />
        <a href="/privacy" style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, textDecoration: 'none' }}>Read the full privacy policy</a>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        <Btn busy={busy} onClick={async () => { if (await run('save_onboarding', { p: { help_improve: improve, read_status: read, research } }) !== null) nav(f.url('accountant')) }}>I agree, continue</Btn>
        <p className="t-small center">You can change the optional ones in Settings.</p>
      </Bar>
    </Screen>
  )
}

const SUGGEST: Record<string, AccountantKey> = {
  'Noticing the small things more': 'owl', 'Arguing better, and making up faster': 'lion', 'Feeling appreciated': 'peach',
  'Rebuilding trust after something hard': 'bear', 'Planning our future together': 'pine', 'Just curious': 'otter',
}

export function AccountantPick({ fromSettings = false }: { fromSettings?: boolean }) {
  const { me, reload } = useApp(); const nav = useNavigate(); const f = useFlow()
  const { run, busy, error } = useAction()
  const style = me?.profile?.talk_style
  const suggested: AccountantKey = style === 'practical' ? 'fox' : style === 'reflective' ? 'owl' : style === 'encouraging' ? 'otter' : SUGGEST[me?.private?.hopes?.[0] ?? ''] ?? 'owl'
  const [pick, setPick] = useState<AccountantKey>(fromSettings ? (me?.profile?.accountant as AccountantKey) : suggested)
  const partner = me?.partner?.name ?? (me?.private?.partner_name || 'your partner')
  const solo = me?.profile?.start_path === 'solo' || isPersonal(me?.profile?.start_path)
  const done = async () => {
    const r = await run('save_onboarding', { p: { accountant: pick, ...(fromSettings ? {} : { onboarded: true }) } })
    if (r === null) return
    await reload()
    if (fromSettings) { toast(`${ACCOUNTANTS[pick].name} is your accountant now.`); nav('/settings'); return }
    const sp = me?.profile?.start_path
    // Personal paths start discreet: a shared phone's lock screen shows only "Something new".
    if (!f.joined && isPersonal(sp)) await run('update_profile', { p: { notif_preview: 'discreet' } })
    nav(f.joined ? '/' : isPersonal(sp) ? '/dating' : sp === 'solo' ? '/solo' : '/invite')
  }
  return (
    <Screen>
      {fromSettings ? <Top back="/settings" title="Your accountant" right={isPersonal(me?.profile?.start_path) && me?.couple?.status !== 'active' ? <QuickExitButton /> : undefined} /> : <><Top back={f.url('privacy')} /><Steps step={f.stepOf('accountant')} of={f.total} /></>}
      <Body tight>
        {!fromSettings && <h1 className="t-h1 a-in d1" style={{ marginTop: 12 }}>Choose your accountant</h1>}
        <p className="t-body sec a-in d2" style={{ fontSize: '0.875rem' }}>They notice patterns and speak only to you. {solo ? '' : `${cap(partner)} never sees their notes. `}{fromSettings ? 'Pick anyone. Your notes so far stay as they are.' : `We suggested ${ACCOUNTANTS[suggested].name} from ${style ? 'how you like to be talked to' : 'your answers'}; pick anyone.`}</p>
        <div role="radiogroup" aria-label="Accountants" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10 }} onKeyDown={e => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
          const j = e.key === 'Home' ? 0 : e.key === 'End' ? CAST.length - 1 : d ? (CAST.indexOf(pick) + d + CAST.length) % CAST.length : -1
          if (j < 0) return; e.preventDefault(); setPick(CAST[j]); (e.currentTarget.querySelectorAll('[role="radio"]')[j] as HTMLElement)?.focus()
        }}>
          {CAST.map((k, i) => (
            <button key={k} role="radio" aria-checked={pick === k} tabIndex={pick === k ? 0 : -1} onClick={() => setPick(k)} className="a-in"
              style={{ animationDelay: `${i * 60}ms`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 8px 12px', borderRadius: 18, cursor: 'pointer',
                background: 'var(--surface)', border: pick === k ? '2px solid var(--accent)' : '1px solid var(--line)', color: 'var(--text)' }}>
              <Character who={k} size={84} className={pick === k ? 'a-beat' : ''} />
              <span className="t-h3">{ACCOUNTANTS[k].name}</span>
              <span style={{ fontSize: '0.8125rem', lineHeight: 1.35, color: 'var(--sec)' }}>{ACCOUNTANTS[k].style}</span>
            </button>
          ))}
        </div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        <div key={pick} className="card soft a-rise" style={{ padding: '12px 14px', gap: 4 }}>
          <span className="t-label" style={{ color: 'var(--accent)' }}>{ACCOUNTANTS[pick].name} would say</span>
          <span style={{ fontSize: '0.875rem' }}>{SIGNATURE[pick]}</span>
        </div>
        {fromSettings && pick === me?.profile?.accountant ? <Btn kind="secondary" to="/settings">Keep {ACCOUNTANTS[pick].name}</Btn> : <Btn busy={busy} onClick={done}>Choose {ACCOUNTANTS[pick].name}</Btn>}
        {!fromSettings && <p className="t-small center">You can change this any time in Settings.</p>}
      </Bar>
    </Screen>
  )
}

const SEES: [string, string][] = [
  ['Things you’ve both confirmed', 'Yes'], ['Your words on confirmed entries', 'Yes'], ['Your shared score and stage', 'Yes'],
  ['Your profile and love language', 'Yes'], ['That you’ve read something', 'Yes, unless you turn it off'], ['A buddy’s view of your stage', 'Only if you both say yes'],
  ['Your game answers', 'Only after you both finish'],
]
const NEVER: [string, string][] = [['Drafts and unsent replies', 'Never'], ['Your accountant’s notes', 'Never']]

export function SeesTable({ who, joined }: { who: string; joined?: boolean }) {
  return (
    <div className="card a-in d3" style={{ gap: 0 }}>
      <p className="t-label" style={{ marginBottom: 6 }}>{joined ? `${cap(who)} will see` : `Once you’re paired, ${who.replace(/^Your /, 'your ')} will see`}</p>
      {SEES.map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ color: 'var(--accent)', textAlign: 'right' }}>{joined && v.startsWith('Yes, unless') ? 'Yes. Turn it off under Us' : v}</b></div>)}
      <p className="t-label" style={{ margin: '14px 0 6px' }}>{joined ? `${cap(who)} will never see` : 'Never shared'}</p>
      {NEVER.map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>)}
      <div className="kv"><span>Your private notes, journal and list</span><b style={{ textAlign: 'right' }}>Never. They stay yours</b></div>
    </div>
  )
}

/** On a personal path, opening Invite makes nothing until you ask for a code. */
export function Invite() {
  const { me } = useApp(); const [go, setGo] = useState(false)
  const personal = isPersonal(me?.profile?.start_path) && me?.couple?.status !== 'pending'
  if (personal && !go) return (
    <Screen>
      <Top title="Pair with someone" back="/settings" right={<QuickExitButton />} />
      <Body>
        <h2 className="t-h1">Ready to share LuvBank with someone?</h2>
        <p className="t-body sec">You’ll get a code to send them. Nothing is made until you ask for it, and you can take it back.</p>
        <div className="card soft"><p className="t-small" style={{ color: 'var(--text)' }}>Your list, notes and journal never move over. Once you pair, they see the shared record, your profile and your love language, and only after you confirm it’s them.</p></div>
      </Body>
      <Bar><Btn onClick={() => setGo(true)}>Make an invite code</Btn><Btn kind="link" to="/dating">Not now</Btn></Bar>
    </Screen>)
  return <InviteCode />
}
function InviteCode() {
  const { me, be, reload } = useApp(); const nav = useNavigate()
  const { data, error, retry } = useData<{ code: string; status: string }>('create_invite')
  const personal = isPersonal(me?.profile?.start_path)
  const partner = me?.private?.partner_name || 'your partner'
  const Partner = cap(partner)
  useEffect(() => { if (me?.couple?.status === 'active') nav('/paired'); if (me?.couple?.status === 'requested') nav('/invite/confirm') }, [me?.couple?.status]) // eslint-disable-line
  const share = async () => {
    if (!data) return
    const text = `Join me on LuvBank. My code is ${data.code}. ${location.origin}/join`
    if (navigator.share) { try { await navigator.share({ text }); nav('/invite/sent') } catch { /* cancelled */ } }
    else { await navigator.clipboard.writeText(text); toast('Invite copied'); nav('/invite/sent') }
  }
  return (
    <Screen>
      <Top title={me?.private?.partner_name ? `Invite ${partner}` : personal ? 'Invite someone' : 'Invite your partner'} back={personal ? '/settings' : '/'} right={personal ? <QuickExitButton /> : undefined} />
      <Body>
        <div className="card soft a-pop center" style={{ alignItems: 'center' }}>
          <p className="t-label">Your invite code</p>
          {error ? <ErrorBox onRetry={retry}>The code didn’t load. Nothing was sent.</ErrorBox>
            : <p className="t-num" style={{ fontSize: '2.125rem', fontWeight: 760, letterSpacing: '.08em', margin: 0 }}>{data?.code ?? '— — —'}</p>}
          <p className="t-small">Works once. Expires in 7 days.</p>
        </div>
        <SeesTable who={personal && !me?.private?.partner_name ? 'they' : Partner} />
        <p className="t-small">Nothing of yours is visible until {personal && !me?.private?.partner_name ? 'they join and you confirm it’s them' : `${partner} accepts`}.</p>
      </Body>
      <Bar>
        <Btn onClick={share} disabled={!data}>Share invite</Btn>
        <Btn kind="secondary" disabled={!data} onClick={async () => { await navigator.clipboard?.writeText(data!.code); toast('Code copied'); nav('/invite/sent') }}>Copy code</Btn>
        {be.mode === 'demo' && data && (be.demo as any).simulateJoin &&
          <Btn kind="link" onClick={async () => { await (be.demo as any).simulateJoin(data.code); await reload(); nav('/invite/confirm') }}>Preview: have {personal && !me?.private?.partner_name ? 'them' : partner} join</Btn>}
        {data && <Btn kind="link" onClick={async () => { await be.rpc('cancel_invite'); await reload(); toast('Invite taken back. That code no longer works.'); nav(personal ? '/dating' : '/') }}>Take back this invite</Btn>}
      </Bar>
    </Screen>
  )
}

export function InviteSent() {
  const { me, be, reload } = useApp(); const nav = useNavigate()
  const { data } = useData<{ code: string }>('create_invite')
  const code = data?.code
  const partner = me?.private?.partner_name || 'your partner'
  useEffect(() => { if (me?.couple?.status === 'active') nav('/paired'); if (me?.couple?.status === 'requested') nav('/invite/confirm') }, [me?.couple?.status]) // eslint-disable-line
  return (
    <Screen>
      <Top title="Invite sent" back="/invite" />
      <Body>
        <div className="card soft center a-in" style={{ alignItems: 'center' }}>
          <p className="t-label">Invite code</p>
          <p className="t-num" style={{ fontSize: '1.875rem', fontWeight: 760, letterSpacing: '.08em', margin: 0 }}>{code ?? '—'}</p>
          <p className="t-small">Works once. Expires in 7 days.</p>
        </div>
        <div className="row a-in d2"><span className="well a-pulse" style={{ borderRadius: 22 }}><Icon name="clock" /></span>
          <span className="grow"><span className="t-h3">Waiting for {partner} to join</span><span className="t-small">This screen updates the moment they do.</span></span></div>
        <p className="t-small">Nothing of yours is visible until {partner} accepts. You can look around while you wait.</p>
        <p className="t-small">{cap(partner)} will see the same list you just read, from their side, before saying yes.</p>
        <p className="t-small">When someone uses your code, you’ll be asked to confirm it’s {partner} before anything is shared.</p>
      </Body>
      <Bar>
        {be.mode === 'demo' && code && (be.demo as any).simulateJoin && <Btn kind="secondary" onClick={async () => { await (be.demo as any).simulateJoin(code); await reload(); nav('/invite/confirm') }}>Preview: have {isPersonal(me?.profile?.start_path) && !me?.private?.partner_name ? 'them' : partner} join</Btn>}
        <Btn kind="link" to="/">Look around first</Btn>
      </Bar>
    </Screen>
  )
}

export function Paired() {
  const { me } = useApp()
  const p = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Body style={{ alignItems: 'center', textAlign: 'center', paddingTop: 90, gap: 18 }}>
        <div className="a-pop" style={{ display: 'flex', gap: 14 }}><Avatar name={me?.profile?.name} size={84} /><Avatar name={p} size={84} tone="soft" /></div>
        <h1 className="t-h1 a-in d3">You’re paired</h1>
        <p className="t-body sec a-in d4">You and {p} share one record now. Nothing counts until the other person says it did. That rule never changes.</p>
      </Body>
      <Bar>
        <Btn to="/log/deposit">Log your first deposit</Btn>
        <Btn kind="link" to="/notifications/opt-in">Look around first</Btn>
        <p className="t-small center">You can unpair any time in Settings.</p>
      </Bar>
    </Screen>
  )
}

export function JoinWelcome() {
  const { me, reload } = useApp(); const nav = useNavigate()
  const code = localStorage.getItem('lb-join-code') ?? ''
  const { data, error, loading, retry } = useData<{ inviter: string } | null>('peek_invite', { p_code: code })
  const { run, busy, error: err } = useAction()
  const who = data?.inviter || 'your partner'
  if (me?.couple?.status === 'active') { nav('/'); return null }
  if (me?.couple?.status === 'requested') { nav('/join/waiting'); return null }
  return (
    <Screen>
      <Top back="/join" />
      <Body>
        {loading ? <div className="skel" style={{ height: 140 }} /> : error ? <ErrorBox onRetry={retry} /> : !data ? <ErrorBox title="That invite isn’t open anymore">Ask your partner for a new code.</ErrorBox> :
          <>
            <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
              <p className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>{cap(who)} invited you</p>
              <h1 style={{ margin: 0, font: '700 20px/1.2 inherit' }}>Before you say yes</h1>
              <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.45, opacity: .9 }}>Here’s what you and {who} will share. Nothing is shared until you ask and {who} confirms it’s you. You can unpair at any time, and both histories stay intact.</p>
            </div>
            <SeesTable who={who} joined />
          </>}
        {err && <ErrorBox title="You’re not paired yet">{err}</ErrorBox>}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!data} onClick={async () => {
          if (await run('join_with_code', { p_code: code }) !== null) { localStorage.removeItem('lb-join-code'); await reload(); nav('/join/waiting') }
        }}>Ask to pair with {who}</Btn>
        <Btn kind="link" onClick={() => { localStorage.removeItem('lb-join-code'); nav('/start') }}>Not now</Btn>
      </Bar>
    </Screen>
  )
}

export function PairedB() {
  const { me } = useApp()
  const p = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Body style={{ alignItems: 'center', textAlign: 'center', paddingTop: 90, gap: 18 }}>
        <div className="a-pop" style={{ display: 'flex', gap: 14 }}><Avatar name={me?.profile?.name} size={84} /><Avatar name={p} size={84} tone="soft" /></div>
        <h1 className="t-h1 a-in d3">You’re paired with {p}</h1>
        <p className="t-body sec a-in d4">You and {p} share one record now. Nothing counts until the other person says it did. That rule never changes.</p>
        <div className="card a-in d6" style={{ textAlign: 'left' }}><span className="t-h3">Set up your side whenever you like</span><span className="t-small">How you like to be cared for, and a guide that speaks only to you. Find it under Us.</span></div>
      </Body>
      <Bar>
        <Btn to="/">Go to my Home</Btn>
        <Btn kind="secondary" to="/setup/style">Set up my side now</Btn>
        <Btn kind="link" to="/settings/what-partner-sees">What {p} can see</Btn>
      </Bar>
    </Screen>
  )
}

export function PushOptIn() {
  const { me } = useApp(); const nav = useNavigate()
  const { run, busy } = useAction()
  const p = me?.partner?.name ?? 'your partner'
  const personal = me?.couple?.status !== 'active' && isPersonal(me?.profile?.start_path)
  const single = me?.profile?.start_path === 'single'
  const rows = useMemo(() => personal ? [
    single ? ['spark', 'Accountant notes', 'A few a week, never at night.'] : ['shield', 'Safety check-in reminders', 'So you don’t forget to say you’re OK.'],
    ['sun', 'Your Sunday reset', 'Once a week. Skip it and nothing happens.'],
    ['lock', 'Discreet by default', 'Your lock screen shows only “Something new”. No names, no words.'],
  ] as const : [
    ['heart', `When ${p} leaves you a note`, 'So it never waits long for an answer.'],
    ['word', 'When something is named or repaired', 'You always get a chance to reply.'],
    ['spark', 'Accountant notes and game turns', 'A few a week, never at night.'],
    ['lock', 'Words stay off your lock screen', `${cap(p)}’s words and your accountant’s notes only show inside the app, unless you choose otherwise.`],
  ] as const, [p, personal])
  const enable = async () => {
    let ok = false
    try { ok = 'Notification' in window && (await Notification.requestPermission()) === 'granted' } catch { ok = false }
    await run('update_profile', { p: { push_enabled: ok, ...(personal ? { notif_preview: 'discreet' } : {}) } })
    toast(ok ? 'Notifications are on.' : 'Notifications are off. You can turn them on in Settings.')
    nav(personal ? '/dating' : '/')
  }
  return (
    <Screen>
      <Top back />
      <Body>
        <span className="well a-pop" style={{ width: 64, height: 64, borderRadius: 20 }}><Icon name="bell" size={30} /></span>
        <h1 className="t-h1 a-in d2">Know when something needs you</h1>
        {rows.map(([ic, t, m], i) => <div key={t} className="a-in" style={{ animationDelay: `${200 + i * 80}ms` }}><Row2 icon={ic} t={t} m={m} /></div>)}
      </Body>
      <Bar>
        <Btn busy={busy} onClick={enable}>Turn on notifications</Btn>
        <Btn kind="link" to="/">Not now</Btn>
        <p className="t-small center">Change any of this later in Settings.</p>
      </Bar>
    </Screen>
  )
}
function Row2({ icon, t, m }: { icon: any; t: string; m: string }) {
  return <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}><span className="well"><Icon name={icon} /></span><span><span className="t-h3" style={{ display: 'block' }}>{t}</span><span className="t-small">{m}</span></span></div>
}


/** The person who used a code waits here until the inviter confirms it's them. */
export function JoinWaiting() {
  const { me, reload } = useApp(); const nav = useNavigate()
  const { run, busy } = useAction()
  const st = me?.couple?.status
  useEffect(() => { if (st === 'active') nav('/paired-b', { replace: true }) }, [st]) // eslint-disable-line
  const gone = st !== 'requested' && st !== 'active'
  return (
    <Screen>
      <Top back="/" />
      <Body style={{ paddingTop: 40, gap: 16 }}>
        <span className="well a-pulse" style={{ width: 64, height: 64, borderRadius: 32 }}><Icon name="clock" size={28} /></span>
        <h1 className="t-h1">{gone ? 'That invite didn’t go through' : 'Waiting for them to confirm it’s you'}</h1>
        <p className="t-body sec">{gone ? 'If you think this is a mistake, check with the person who invited you and ask for a new code.' : 'For everyone’s safety, the person who invited you confirms it’s really you before anything is shared. This screen updates the moment they do.'}</p>
        {!gone && <p className="t-small">Until then, they see only your first name, and you see nothing of theirs.</p>}
      </Body>
      <Bar>
        {gone ? <Btn to="/join">Enter a new code</Btn> : <Btn kind="secondary" busy={busy} onClick={async () => { await run('cancel_join'); await reload(); nav('/') }}>Cancel my request</Btn>}
      </Bar>
    </Screen>
  )
}

/** The inviter confirms the person who used their code is really their partner. */
export function InviteConfirm() {
  const { me, reload } = useApp(); const nav = useNavigate()
  const { data, loading, error, retry } = useData<{ name: string; at: string } | null>('pending_join')
  const { run, busy, error: err } = useAction()
  const expected = me?.private?.partner_name
  if (me?.couple?.status === 'active') { nav('/paired', { replace: true }); return null }
  return (
    <Screen>
      <Top back="/" title="Confirm who joined" right={isPersonal(me?.profile?.start_path) ? <QuickExitButton /> : undefined} />
      <Body>
        {loading ? <div className="skel" style={{ height: 160 }} /> : error ? <ErrorBox onRetry={retry}>We couldn’t load who joined. Nothing has been shared.</ErrorBox> : !data ? <Empty title="No one is waiting" action={<Btn kind="secondary" to="/invite">{me?.couple?.code ? 'Go to your invite' : 'Make an invite'}</Btn>}>{me?.couple?.code ? 'Your invite is still open.' : 'There’s no open invite. Make one when you’re ready.'}</Empty> : <>
          <div className="card a-rise center" style={{ alignItems: 'center', gap: 10 }}>
            {data.name ? <Avatar name={data.name} size={72} tone="soft" /> : <span className="well" aria-hidden="true" style={{ width: 72, height: 72, borderRadius: 36 }}><Icon name="people" size={32} /></span>}
            <p className="t-label">Someone used your code</p>
            <h1 className="t-h1" style={{ margin: 0 }}>{data.name ? `Is this ${data.name}?` : 'Is this the person you invited?'}</h1>{!data.name && <p className="t-small">They haven’t added a name yet. Check with the person you sent your code to before you say yes.</p>}
            <p className="t-small">Joined {new Date(data.at).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' })}</p>
          </div>
          {expected && data.name && expected.trim().toLowerCase() !== data.name.trim().toLowerCase() &&
            <div className="card soft"><p className="t-small" style={{ color: 'var(--text)' }}>You called your partner “{expected}”. This person’s name is “{data.name}”. If you’re not sure, check with your partner before you confirm.</p></div>}
          <p className="t-small">Nothing of yours has been shared yet. If it isn’t them, they’re removed and your old code stops working.</p>
        </>}
        {err && <ErrorBox title="Nothing changed">{err}</ErrorBox>}
      </Body>
      {data && <Bar>
        <Btn busy={busy} onClick={async () => { if (await run('accept_join') !== null) { await reload(); nav('/paired', { replace: true }) } }}>Yes, it’s {data.name || 'them'}</Btn>
        <Btn kind="secondary" busy={busy} onClick={async () => { if (await run('decline_join') !== null) { await reload(); toast('Removed. Your old code no longer works, and you have a new one.'); nav('/invite', { replace: true }) } }}>{data.name ? `That’s not ${data.name}` : 'That’s not them'}</Btn>
      </Bar>}
    </Screen>
  )
}

export function StyleOnb() {
  const f = useFlow(); const nav = useNavigate()
  return <StyleStep back={f.joined ? '/paired-b' : f.url('path')} step={[f.stepOf('style'), f.total]} onDone={() => nav(f.url(f.next('style')))} />
}
