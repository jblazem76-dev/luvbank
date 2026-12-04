import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useData, useTable } from '../lib/app'
import { ACTS, ACT_DONE, DIDNT_LAND, EFFORTS, EFFORT_LABEL, LANGS, NAMED_KINDS, REPLIES, quoteIt, when, type Lang } from '../content/copy'
import { Screen, Top, Body, Bar, Btn, Choices, Field, ErrorBox, Icon, Chip, Skeleton, toast, TextPartner } from '../ui/kit'

/** Words survive a failed send: kept on this phone as they're typed. */
function useLocalDraft(key: string, initial = '') {
  const [v, setV] = useState<string>(() => localStorage.getItem(`lb-draft:${key}`) ?? initial)
  useEffect(() => { if (v) localStorage.setItem(`lb-draft:${key}`, v); else localStorage.removeItem(`lb-draft:${key}`) }, [key, v])
  return [v, setV, () => localStorage.removeItem(`lb-draft:${key}`)] as const
}

function SendFailed({ partner, what = 'Nothing was counted' }: { partner: string; what?: string }) {
  return (
    <div className="alert a-in" role="alert">
      <b>Couldn’t send</b>
      <span className="t-small" style={{ color: 'var(--text)' }}>{what} and {partner} wasn’t notified. Your words are saved on this phone.</span>
    </div>
  )
}

function Ladder({ title, rows }: { title?: string; rows: [string, string][] }) {
  return (
    <div className="card a-in d4" style={{ gap: 0 }}>
      <p className="t-label" style={{ marginBottom: 6 }}>{title ?? 'What happens next'}</p>
      {rows.map(([k, v]) => <div key={k} className="kv"><span className="sec">{k}</span><b style={{ textAlign: 'right', fontWeight: 600 }}>{v}</b></div>)}
    </div>
  )
}

function Done({ title, sub, children, icon = 'check', tone }: { title: string; sub: ReactNode; children?: ReactNode; icon?: any; tone?: 'clay' }) {
  return (
    <Screen>
      <Body style={{ paddingTop: 80, gap: 16 }}>
        <span className="a-pop" style={{ width: 76, height: 76, borderRadius: 38, background: tone ? 'var(--clay-bg)' : 'var(--raised)', color: tone ? 'var(--clay)' : 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={34} /></span>
        <h1 className="t-h1 a-in d2">{title}</h1>
        <p className="t-body sec a-in d3">{sub}</p>
        {children}
      </Body>
      <Bar><Btn to="/">Back home</Btn></Bar>
    </Screen>
  )
}

/* ───────── deposits ───────── */
export function LogDeposit() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const pre = (useLocation().state ?? {}) as { act?: Lang; words?: string }
  const top = (pre.act ?? me?.partner?.receive_order?.[0] ?? 'time') as Lang
  const [act, setAct] = useState<Lang | null>(top)
  const [effort, setEffort] = useState('small')
  const [words, setWords, clear] = useLocalDraft('deposit')
  useEffect(() => { if (pre.words && !words) setWords(pre.words) }, []) // eslint-disable-line
  const { run, busy, error } = useAction()
  const send = async () => {
    const d = await run('log_deposit', { p_act: act, p_effort: effort, p_words: words.trim() })
    if (d) { clear(); nav(`/log/sent/${d.id}`, { state: d }) }
  }
  const later = async () => { await run('save_draft', { p_kind: 'deposit', p_payload: { act, effort, words } }); toast('Saved for later. Only you can see it.'); nav('/') }
  return (
    <Screen>
      <Top close="/" title="Log a deposit" />
      <Body>
        <div className="card soft a-in" style={{ padding: '10px 14px', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="heart" size={18} color="var(--accent)" /><span style={{ fontSize: '0.875rem' }}><b>{partner}</b> feels most cared for through {LANGS[top].short}.</span>
        </div>
        {busy ? <><p className="t-small">Sending to {partner}…</p><Skeleton h={120} /><p className="t-small center">Sending. Please don’t close this.</p></> : <>
          <Choices legend="What did you do?" value={act} onChange={setAct} options={ACTS(partner).filter(a => a.value !== 'gifts' || top === 'gifts' || act === 'gifts')} />
          <div className="field"><p className="legend">How big was it?</p>
            <div className="seg" role="group" aria-label="How big was it?">{EFFORTS.map(e => <button key={e.value} aria-pressed={effort === e.value} onClick={() => setEffort(e.value)}>{e.title}</button>)}</div></div>
          <Field label="In your own words" id="w" hint={`${partner} will see this.`}>
            <textarea id="w" className="textarea" value={words} onChange={e => setWords(e.target.value)} placeholder="What you did, and why it mattered" maxLength={600} /></Field>
          {error && <SendFailed partner={partner} />}
          <button className="btn btn-link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => nav('/log/withdrawal')}>Something hurt instead? Name what happened</button>
        </>}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!act} onClick={send}>{error ? 'Try again' : `Send to ${partner}`}</Btn>
        {error ? <Btn kind="link" onClick={later}>Save for later</Btn> : <p className="t-small center">{partner} confirms before anything is counted.</p>}
      </Bar>
    </Screen>
  )
}

export function AfterLog() {
  const { me } = useApp(); const { id } = useParams()
  const partner = me?.partner?.name ?? 'your partner'
  const rows = useTable<any>('deposits', { eq: { id } })
  const d = rows.rows?.[0]
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!d) return
    const start = performance.now(); let raf = 0
    const tick = (t: number) => { const k = Math.min(1, Math.max(0, (t - start - 200) / 700)); setV(Math.round(d.value * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [d?.value]) // eslint-disable-line
  const match = d && me?.partner?.receive_order?.[0] === d.act
  return (
    <Screen>
      <Body style={{ paddingTop: 70, alignItems: 'center', textAlign: 'center', gap: 16 }}>
        {!d ? <Skeleton h={140} w={140} r={70} /> : <>
          <div className="a-pop" style={{ width: 150, height: 150, borderRadius: 75, background: 'var(--raised)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--accent)' }}>
            <span className="t-num" style={{ font: "760 48px/1 'Bricolage Grotesque', sans-serif", color: 'var(--accent)' }}>+{v}</span></div>
          <h1 className="t-h1 a-in d3">Sent to {partner}</h1>
          <p className="t-body sec a-in d4">It adds +{d.value} to your shared record only if {partner} confirms.{match ? ` ${LANGS[d.act as Lang].title} is how ${partner} feels most cared for.` : ''}{d.effort !== 'small' ? ` ${EFFORT_LABEL[d.effort]} effort counts for more.` : ''}</p>
          <div className="card a-in d5" style={{ alignSelf: 'stretch', textAlign: 'left' }}>
            <span style={{ display: 'flex', justifyContent: 'space-between' }}><Chip>Pending</Chip><span className="t-small">Waiting for {partner}</span></span>
            <span className="t-small">{partner} sees your words first. Nothing is counted until they confirm.</span>
          </div>
          {me?.partner && <TextPartner partner={partner} body={`I logged something for you on LuvBank. Have a look when you get a moment:`} />}
        </>}
      </Body>
      <Bar><Btn to="/">Back home</Btn><Btn kind="link" to="/log/deposit">Log another</Btn></Bar>
    </Screen>
  )
}

export function ConfirmScreen() {
  const { me } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const { rows, error, retry } = useTable<any>('deposits', { eq: { id } })
  const d = rows?.[0]
  const { run, busy, error: err } = useAction()
  if (d && d.status !== 'pending') return <Done title="Already answered" sub="This one has been confirmed or answered. It’s in your record." />
  return (
    <Screen>
      <Top close="/" />
      <Body>
        {error ? <ErrorBox onRetry={retry} /> : !d ? <Skeleton h={220} /> : <>
          <Chip tone="brand">Waiting on you</Chip>
          <h1 className="t-h1 a-in">{partner} logged something for you</h1>
          <div className="chips"><Chip tone="accent">{LANGS[d.act as Lang].title}</Chip><Chip tone="accent">{EFFORT_LABEL[d.effort]}</Chip></div>
          <p className="t-h3">{ACT_DONE[d.act as Lang]('you')}</p>
          <div className="card soft a-in d2"><p className="t-label" style={{ color: 'var(--accent)' }}>In {partner}’s words</p><p className="t-body">{quoteIt(d.words || '…')}</p></div>
          <p className="t-small">{when(d.created_at)}</p>
          {err && <ErrorBox title="Your confirmation didn’t go through">Nothing was counted, and {partner}’s note is still waiting for you.</ErrorBox>}
        </>}
      </Body>
      <Bar>
        <div className="btn-row">
          <Btn kind="outline" busy={busy} disabled={!d} onClick={async () => { if (await run('confirm_deposit', { p_id: id })) nav(`/confirmed/${id}`) }}>Confirm</Btn>
          <Btn kind="outline" to={`/didnt-land/${id}`}>This didn’t land</Btn>
        </div>
        <p className="t-small center">Nothing counts until you say so. There’s no timer.</p>
        <Btn kind="link" to="/">Decide later</Btn>
      </Bar>
    </Screen>
  )
}

export function Confirmed() {
  const { me } = useApp(); const { id } = useParams()
  const partner = me?.partner?.name ?? 'your partner'
  const { rows } = useTable<any>('deposits', { eq: { id } })
  const d = rows?.[0]
  return (
    <Screen>
      <Body style={{ paddingTop: 90, alignItems: 'center', textAlign: 'center', gap: 16 }}>
        <span className="a-pop" style={{ width: 96, height: 96, borderRadius: 48, background: 'var(--ok-bg)', color: 'var(--ok)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={44} /></span>
        <h1 className="t-h1 a-in d2">Counted, together.</h1>
        <p className="t-body sec a-in d3">{d ? `+${d.value}` : 'It'} is in your shared record now. {partner} will see that you confirmed it.</p>
      </Body>
      <Bar><Btn to="/">Back home</Btn></Bar>
    </Screen>
  )
}

export function DidntLand() {
  const { me } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const [reason, setReason] = useState<string | null>(null)
  const [words, setWords, clear] = useLocalDraft(`dl:${id}`)
  const { run, busy, error } = useAction()
  return (
    <Screen>
      <Top back title="This didn’t land" />
      <Body>
        <p className="t-body sec">Say what you’d like {partner} to know, if you want to.</p>
        <Choices legend="What happened?" value={reason} onChange={setReason} options={DIDNT_LAND.map(o => ({ ...o }))} />
        <Field label="Add your words (optional)" id="w" hint={`${partner} will see this.`}><textarea id="w" className="textarea" value={words} onChange={e => setWords(e.target.value)} /></Field>
        {error && <SendFailed partner={partner} />}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!reason} onClick={async () => { if (await run('didnt_land', { p_id: id, p_reason: reason, p_words: words.trim() })) { clear(); nav('/didnt-land-sent') } }}>Send to {partner}</Btn>
        <Btn kind="link" to={`/confirm/${id}`}>Go back and confirm instead</Btn>
        <p className="t-small center">Nothing is counted. It stays open until one of you closes it.</p>
      </Bar>
    </Screen>
  )
}

export function DidntLandSent() {
  const { me } = useApp(); const p = me?.partner?.name ?? 'your partner'
  return <Done title={`Sent to ${p}`} sub={`${p} sees your words, and nothing is counted.`} icon="send">
    <Ladder rows={[[`${p} can`, 'Reply, or let it go'], ['It stays open', 'Until one of you closes it'], ['Counted', 'Nothing either way']]} />
  </Done>
}

/* ───────── naming what happened ───────── */
export function LogWithdrawal() {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const [kind, setKind] = useState<string | null>(null)
  const [words, setWords, clear] = useLocalDraft('withdrawal')
  const { run, busy, error } = useAction()
  const keep = async () => { await run('save_draft', { p_kind: 'withdrawal', p_payload: { kind, words } }); toast('Kept as a draft. Only you can see it.'); nav('/') }
  return (
    <Screen>
      <Top close="/" title="Name what happened" right={<Btn kind="link" to="/leave" style={{ fontSize: '0.8125rem', minHeight: 44 }}>Leave quickly</Btn>} />
      <Body>
        <p className="t-body sec">Naming it is how repair starts. Say what happened, not who {partner} is.</p>
        <Choices legend="What happened?" value={kind} onChange={setKind} options={NAMED_KINDS.map(k => ({ ...k }))} />
        <Field label="In your own words" id="w" hint={`${partner} will see this.`}>
          <textarea id="w" className="textarea" value={words} onChange={e => setWords(e.target.value)} placeholder="What happened, in one or two sentences" maxLength={600} /></Field>
        {error && <SendFailed partner={partner} what="Nothing was sent" />}
      </Body>
      <Bar>
        <Btn kind="clay" busy={busy} disabled={!kind || !words.trim()} onClick={async () => {
          const w = await run('log_withdrawal', { p_kind: kind, p_words: words.trim() }); if (w) { clear(); nav('/log/withdrawal/sent') }
        }}>{error ? 'Try again' : `Send to ${partner}`}</Btn>
        <Btn kind="link" onClick={keep}>{error ? 'Keep it as a draft' : 'Save as draft'}</Btn>
        <p className="t-small center">{partner} can agree, add context or disagree. Nothing is final until you’ve both spoken.</p>
        <Btn kind="link" to="/safety">Need support? Safety and help lines</Btn>
      </Bar>
    </Screen>
  )
}

export function WithdrawalSent() {
  const { me } = useApp(); const p = me?.partner?.name ?? 'your partner'
  return <Done title={`Sent to ${p}`} sub={`${p} sees your words first, in your own words.`} icon="send" tone="clay">
    <Ladder rows={[[`${p} can reply`, 'That’s fair · There’s more to it · That’s not how it went'], ['Counted', 'Nothing, until you’ve both spoken'], ['A repair', 'Sits beside this, never erases it']]} />
    <p className="t-small">If {p} needs time, you’ll see “needs a little time”, nothing more.</p>
    {me?.partner && <TextPartner partner={p} body="I wrote something down on LuvBank about earlier. No rush. Read it when you’re ready:" note="Optional. A gentle heads-up can help it land." />}
  </Done>
}

function useNamed(id?: string) {
  const { rows, error, retry } = useTable<any>('withdrawals', { eq: { id } })
  return { w: rows?.[0], error, retry, loading: !rows && !error }
}

export function Reply() {
  const { me, be } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const myName = me?.profile?.name ?? 'You'
  const { w, error, retry } = useNamed(id)
  const { run, busy, error: err } = useAction()
  useEffect(() => { if (w && !w.read_at && w.subject_id === me?.profile?.id) be.rpc('mark_withdrawal_read', { p_id: id }).catch(() => {}) }, [w?.id]) // eslint-disable-line
  if (w?.reply_kind) return <ReplyDone kind={w.reply_kind} />
  return (
    <Screen>
      <Top close="/" right={<Btn kind="link" to="/leave" style={{ fontSize: '0.8125rem' }}>Leave quickly</Btn>} />
      <Body>
        {error ? <ErrorBox onRetry={retry} /> : !w ? <Skeleton h={200} /> : <>
          <h1 className="t-h1 a-in">{partner} named something</h1>
          <p className="t-small">{when(w.created_at)}</p>
          <div className="card clayed a-in d2"><p className="t-label clay">In {partner}’s words</p><p className="t-body">{quoteIt(w.words)}</p></div>
          <p className="t-body a-in d3" style={{ fontSize: '0.875rem' }}>You don’t have to agree in order to respond.</p>
          <div className="list a-in d4">
            {REPLIES.map(r => (
              <button key={r.value} className="row" disabled={busy} style={{ minHeight: 64 }}
                onClick={async () => { if (r.value === 'fair') { if (await run('reply_withdrawal', { p_id: id, p_kind: 'fair', p_words: '' })) nav(`/repair/${id}`) } else nav(`/reply/${id}/${r.value}`) }}>
                <span className="grow"><span className="t-h3">{r.title}</span><span className="t-small">{r.meta}</span></span><Icon name="chev" size={18} color="var(--sec)" />
              </button>))}
          </div>
          {err && <ErrorBox title="Your reply didn’t send">Nothing was counted and {partner} wasn’t notified. {err}</ErrorBox>}
          <button className="btn btn-link" style={{ alignSelf: 'center' }} onClick={async () => { if (await run('reply_later', { p_id: id })) nav(`/reply/${id}/later`) }}>I need a little time</button>
          <p className="t-small center">{partner} sees “{myName} needs a little time,” nothing more.</p>
        </>}
      </Body>
      <Bar><Btn kind="link" to="/safety">Need support? Safety and help lines</Btn></Bar>
    </Screen>
  )
}

export function ReplyWords() {
  const { me } = useApp(); const { id, kind } = useParams(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const { w } = useNamed(id)
  const [words, setWords, clear] = useLocalDraft(`reply:${id}`)
  const { run, busy, error } = useAction()
  const more = kind === 'more'
  return (
    <Screen>
      <Top back={`/reply/${id}`} title={more ? 'There’s more to it' : 'That’s not how it went'} />
      <Body>
        {w ? <div className="card clayed"><p className="t-label clay">In {partner}’s words · {when(w.created_at)}</p><p className="t-body">{quoteIt(w.words)}</p></div> : <Skeleton h={90} />}
        <p className="t-small" style={{ color: 'var(--text)' }}>{more ? 'Both versions stay attached. Nothing is counted yet.' : 'This is held for a conversation, not counted.'}</p>
        <Field label={more ? 'What else was going on?' : 'How do you remember it?'} id="w" hint={`${partner} will see this next to what they named.`}>
          <textarea id="w" className="textarea" value={words} onChange={e => setWords(e.target.value)} /></Field>
        <p className="t-small">You don’t have to agree in order to respond.</p>
        {error && <SendFailed partner={partner} what="Nothing was sent" />}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!words.trim()} onClick={async () => { if (await run('reply_withdrawal', { p_id: id, p_kind: kind, p_words: words.trim() })) { clear(); nav('/reply-sent') } }}>Send to {partner}</Btn>
        <Btn kind="link" to={`/reply/${id}`}>Back</Btn>
      </Bar>
    </Screen>
  )
}

function ReplyDone({ kind }: { kind: string }) {
  const { id } = useParams()
  if (kind === 'fair') return <Done title="You said that’s fair" sub="A repair is the next step, whenever you’re ready."><Btn kind="secondary" to={`/repair/${id}`}>Make a repair</Btn></Done>
  return <Done title="You’ve replied" sub="Both versions stay attached in your record." />
}

export function ReplyLater() {
  const { me } = useApp(); const { id } = useParams()
  const p = me?.partner?.name ?? 'your partner'; const myName = me?.profile?.name ?? 'You'
  return (
    <Screen>
      <Body style={{ paddingTop: 80, gap: 16 }}>
        <span className="a-breathe" style={{ width: 76, height: 76, borderRadius: 38, background: 'var(--raised)', display: 'block' }} />
        <h1 className="t-h1 a-in d2">Take the time you need</h1>
        <p className="t-body sec">{p} sees “{myName} needs a little time,” nothing more. We’ll remind you at 8 pm.</p>
        <Ladder rows={[['Reminder', 'Tonight at 8 pm'], [`${p} sees`, `“${myName} needs a little time”`]]} />
      </Body>
      <Bar><Btn to="/">Back home</Btn><Btn kind="link" to={`/reply/${id}`}>Reply now instead</Btn></Bar>
    </Screen>
  )
}

export function ReplySent() {
  const { me } = useApp(); const p = me?.partner?.name ?? 'your partner'
  return <Done title={`Sent to ${p}`} sub={`${p} sees your side next to what they named. Both versions stay attached.`} icon="send">
    <Ladder rows={[[`${p} can`, 'Let it go, or ask to talk'], ['Counted', 'Nothing until you’ve both spoken']]} />
  </Done>
}

/* ───────── repairs ───────── */
const DIFFERENTLY = ['Put it in my calendar when I promise', 'Text if plans change, even late']
export function RepairScreen() {
  const { me } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const { w } = useNamed(id)
  const [own, setOwn, clearOwn] = useLocalDraft(`repair:${id}`)
  const [pick, setPick] = useState<string | null>(null)
  const [mine, setMine] = useState('')
  const { run, busy, error } = useAction()
  const differently = pick === 'own' ? mine.trim() : pick ?? ''
  return (
    <Screen>
      <Top back="/" title="Make a repair" />
      <Body>
        <div className="card clayed a-in"><p className="t-label clay">What {partner} named</p><p className="t-body">{w ? quoteIt(w.words) : '…'}</p></div>
        <Field label="1. The part you can own" id="own" hint={`${partner} will see this.`}><textarea id="own" className="textarea" value={own} onChange={e => setOwn(e.target.value)} placeholder="Say what you did, without a “but”." /></Field>
        <Choices legend="2. What you’ll do differently" value={pick} onChange={setPick}
          options={[...DIFFERENTLY.map(d => ({ value: d, title: d })), { value: 'own', title: 'Write my own words' }]} />
        {pick === 'own' && <textarea className="textarea a-in" aria-label="What you’ll do differently" value={mine} onChange={e => setMine(e.target.value)} />}
        {error && <SendFailed partner={partner} what="Nothing was sent" />}
      </Body>
      <Bar>
        <Btn busy={busy} disabled={!own.trim() || !differently} onClick={async () => { if (await run('log_repair', { p_withdrawal: id, p_own: own.trim(), p_differently: differently })) { clearOwn(); nav('/repair-sent') } }}>Send repair</Btn>
        <p className="t-small center">A repair doesn’t erase what happened. It sits beside it, for both of you to see.</p>
      </Bar>
    </Screen>
  )
}

export function RepairSent() {
  const { me } = useApp(); const p = me?.partner?.name ?? 'your partner'
  return <Done title="Repair sent" sub={`${p} sees what you own and what you’ll do differently.`}>
    <Ladder rows={[['Your repair', 'Sits beside what happened, never erases it'], [`${p} can`, 'Thank you, need more time, or talk']]} />
    {me?.partner && <TextPartner partner={p} body="I sent you a repair on LuvBank. Read it when you’re ready:" />}
  </Done>
}

export function RepairReceived() {
  const { me } = useApp(); const { id } = useParams(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const r = useTable<any>('repairs', { eq: { id } }).rows?.[0]
  const w = useTable<any>('withdrawals', { eq: { id: r?.withdrawal_id ?? '00000000-0000-0000-0000-000000000000' } }).rows?.[0]
  const { run, busy, error } = useAction()
  const answer = async (x: string) => { if (await run('respond_repair', { p_id: id, p_response: x })) { toast(x === 'thanks' ? `${partner} will see your thank you.` : `${partner} will see that.`); nav('/') } }
  return (
    <Screen>
      <Top close="/" title={`From ${partner}`} />
      <Body>
        {!r ? <Skeleton h={260} /> : <>
          <h1 className="t-h1 a-in">{partner} made a repair</h1>
          {w && <div className="card clayed"><p className="t-label clay">What you named · {when(w.created_at)}</p><p className="t-body">{quoteIt(w.words)}</p></div>}
          <div className="card a-in d2"><p className="t-label">The part {partner} owns</p><p className="t-body">{quoteIt(r.own_part)}</p></div>
          {r.differently && <div className="card a-in d3"><p className="t-label">What {partner} will do differently</p><p className="t-body">{r.differently}</p></div>}
          <p className="t-small">The repair sits beside what you named. Both stay in your record, for both of you to see.</p>
          {r.response && <Chip tone="ok">You answered: {r.response === 'thanks' ? 'Thank you' : r.response === 'talk' ? 'Let’s talk' : 'I need more time'}</Chip>}
          {error && <ErrorBox title="That didn’t send">{error}</ErrorBox>}
        </>}
      </Body>
      {r && !r.response && <Bar>
        <Btn busy={busy} onClick={() => answer('thanks')}>Thank you</Btn>
        <div className="btn-row"><Btn kind="secondary" onClick={() => answer('more_time')}>I need more time</Btn><Btn kind="secondary" onClick={() => answer('talk')}>Let’s talk</Btn></div>
        <p className="t-small center">Only “Thank you” closes it. The others keep it open, with no reminders.</p>
      </Bar>}
    </Screen>
  )
}

export function useDataAny<T>(fn: string, a?: Record<string, unknown>) { return useData<T>(fn, a) }
