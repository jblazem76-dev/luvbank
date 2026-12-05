import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp, useAction, useTable } from '../lib/app'
import { GUIDES, IN_PERSON, SEASONS, seasonOf, buildBrief, type GuideAnswers } from '../concierge/packs/guides'
import { PrivateTop } from './chapters'
import { TestingNote } from './concierge'
import { loadDraft, saveDraft } from '../lib/seal'
import { usePersonalKey, useOpened } from './privatekey'
import { sealMine } from '../lib/personal'
import { Screen, Body, Bar, Btn, Row, Field, ErrorBox, Empty, Choices, Steps, toast } from '../ui/kit'

const recipientOf = (me: any) => me?.partner?.name ?? 'your partner'

/** Chips you can pick one or more of. Up to `max`. */
function Pick({ label, options, value, onChange, max = 1 }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return <div className="chips" role="group" aria-label={label}>
    {options.map(o => { const on = value.includes(o)
      return <button key={o} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? value.filter(x => x !== o) : max === 1 ? [o] : [...value, o].slice(-max))}
        style={{ minHeight: 44, border: 0, padding: '0 14px', cursor: 'pointer', background: on ? 'var(--brand)' : undefined, color: on ? 'var(--on-brand)' : undefined }}>{o}</button> })}
  </div>
}

/* ───────── the list ───────── */
export function ConciergeFinds() {
  const { me } = useApp(); const r = recipientOf(me)
  return (
    <Screen>
      <PrivateTop title="Finding guides" back="/concierge" />
      <Body>
        <TestingNote />
        <p className="t-body sec">For personal things, the best gift comes from noticing, not from a list. Each guide helps you learn {r}’s taste, pick the mood and the moment, and walk into a shop knowing what to ask for.</p>
        <div className="list">{GUIDES.map(g => <Row key={g.id} icon="eye" title={g.name} meta={`Find ${g.thing} that feels like ${r}`} to={`/concierge/find/${g.id}`} />)}</div>
        <p className="t-small">What you notice is saved to your notebook, so next time starts ahead. Only you can read it.</p>
      </Body>
    </Screen>
  )
}

/* ───────── one guide ───────── */
const LAST = 6
export function ConciergeGuide() {
  const { id = '' } = useParams(); const { me } = useApp(); const r = recipientOf(me)
  const g = GUIDES.find(x => x.id === id)
  const notesT = useTable<any>('concierge_notes', { order: 'created_at', desc: true })
  const pk = usePersonalKey(); const opened = useOpened(notesT.rows, 'body', pk.uid, pk.state === 'ready')
  const notes = { ...notesT, rows: opened ? opened.filter(n => !n.locked) : null }
  const { run, busy, error } = useAction()
  const key = `guide:${id}`
  const [a, setA] = useState<GuideAnswers>({})
  const ready = useRef(false)
  // Answers so far are kept on this phone, sealed. What was saved wins over clues filled in from the notebook.
  useEffect(() => {
    let live = true; ready.current = false
    loadDraft(key).then(raw => {
      if (!live) return
      let saved: GuideAnswers = {}; try { saved = raw ? JSON.parse(raw) : {} } catch { /* unreadable: start fresh */ }
      setA(prev => { const n = { ...prev, ...saved }; void saveDraft(key, JSON.stringify(n)); return n }); ready.current = true
    })
    return () => { live = false }
  }, [key])
  const [pos, setPos] = useState(0)
  const [known, setKnown] = useState<string[]>([])
  const [quick, setQuick] = useState(false)
  const nav = useNavigate()
  const paired = me?.couple?.status === 'active'
  const [saved, setSaved] = useState(false)
  const filled = useRef(false)
  const set = (x: Partial<GuideAnswers>) => setA(prev => { const n = { ...prev, ...x }; if (ready.current) void saveDraft(key, JSON.stringify(n)); return n })

  // What's already in the notebook fills the clues in, so the second time starts ahead.
  useEffect(() => {
    if (!g || filled.current || !notes.rows) return; filled.current = true
    const latest = (tag: string, label: string) => notes.rows!.find(n => n.tag === tag && n.body.startsWith(`${label}: `))?.body.slice(label.length + 2)
    const clues = { ...(a.clues ?? {}) }, facts = { ...(a.facts ?? {}) }
    for (const c of g.clues) if (!clues[c.key]) { const v = latest('taste', c.label); if (v) clues[c.key] = v }
    for (const f of g.facts) if (!facts[f.key]) { const v = latest('fit', f.label); if (v) facts[f.key] = v }
    set({ clues, facts, season: a.season ?? seasonOf(new Date()) })
    // The first time is thorough. Once Wren knows at least half the clues, it offers the quick version.
    const k = g.clues.filter(c => latest('taste', c.label)).map(c => c.label)
    setKnown(k); if (k.length * 2 >= g.clues.length) setQuick(true)
  }, [notes.rows]) // eslint-disable-line
  const order = quick ? [0, 1, 3, 5, LAST] : [0, 1, 2, 3, 4, 5, LAST]
  const step = order[Math.min(pos, order.length - 1)]
  const next = () => setPos(Math.min(pos + 1, order.length - 1)), back = () => setPos(Math.max(pos - 1, 0))
  useEffect(() => { document.querySelector<HTMLElement>('.screen h2')?.focus() }, [step])

  const brief = useMemo(() => g ? buildBrief(g, a, r) : { lines: [], missing: [] }, [g, a, r])
  if (!g) return <Screen><PrivateTop back="/concierge/find" /><Body><Empty title="That guide isn’t here" action={<Btn to="/concierge/find">See the guides</Btn>}>Pick one from the list.</Empty></Body></Screen>

  const saveToNotebook = async () => {
    // Notes are sealed with the private key. Without it on this phone, set it up in the notebook first.
    if (pk.state !== 'ready') { toast('Lock your private pages in the notebook first, then come back. Your answers are kept.'); nav('/concierge/notebook'); return }
    const have = new Set((notes.rows ?? []).map(n => `${n.tag}|${n.body}`))
    const todo: [string, string][] = []
    for (const c of g.clues) { const v = a.clues?.[c.key]?.trim(); if (v && !have.has(`taste|${c.label}: ${v}`)) todo.push([`${c.label}: ${v}`, 'taste']) }
    for (const f of g.facts) { const v = a.facts?.[f.key]?.trim(); if (v && !have.has(`fit|${f.label}: ${v}`)) todo.push([`${f.label}: ${v}`, 'fit']) }
    for (const [body, tag] of todo) if (await run('concierge_add_note', { p_body: await sealMine(pk.uid, body.slice(0, 600)), p_tag: tag }) === null) return
    notes.retry(); setSaved(true)
    toast(todo.length ? `Saved ${todo.length} ${todo.length === 1 ? 'note' : 'notes'} to your notebook. Only you can see them.` : 'Your notebook already has all of this.')
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(brief.lines.join('\n')); toast('Brief copied.') } catch { toast('Couldn’t copy. You can select the text and copy it yourself.') }
  }
  const h2 = (t: string) => <h2 className="t-h1" tabIndex={-1} style={{ outline: 'none' }}>{t}</h2>

  return (
    <Screen>
      <PrivateTop title={g.name} back="/concierge/find" />
      <Steps step={Math.min(pos, order.length - 1) + 1} of={order.length} />
      <Body>
        {step === 0 && <>
          {known.length > 0 && <div className="card soft" style={{ gap: 6 }}>
            <span className="t-label">Wren already knows</span>
            <span className="t-small" style={{ color: 'var(--text)' }}>{known.join(', ')}, from your notebook. {quick ? `So this is the quick version: ${order.length} steps.` : 'You can go through everything again, or use the quick version.'}</span>
            <Btn kind="link" onClick={() => { setQuick(!quick); setPos(0) }}>{quick ? 'Go through everything instead' : 'Use the quick version'}</Btn>
          </div>}
          {h2('What’s it for?')}
          <p className="t-body sec">A night out, a season, or just because. The moment decides more than you’d think.</p>
          <Field label="The moment" id="for" hint="For example: dinner for our anniversary, or something for weekends."><input id="for" className="input" value={a.for ?? ''} onChange={e => set({ for: e.target.value })} autoComplete="off" /></Field>
          <p className="t-label">When they’ll use it</p>
          <Pick label="Season" options={[...SEASONS]} value={a.season ? [a.season] : []} onChange={v => set({ season: v[0] })} />
        </>}
        {step === 1 && <>
          {h2(`How should ${r} feel in it?`)}
          <p className="t-body sec">Pick up to two. Mood narrows things down faster than color does.</p>
          <Pick label="Mood" options={g.moods} value={a.moods ?? []} onChange={v => set({ moods: v })} max={2} />
        </>}
        {step === 2 && <>
          {h2('What have you noticed?')}
          <p className="t-body sec">Skip anything you don’t know yet. It becomes something to notice this week, which is half the gift.</p>
          {g.clues.map(c => <Field key={c.key} id={`c-${c.key}`} label={c.label} hint={c.how(r)}>
            <textarea id={`c-${c.key}`} className="textarea" rows={2} value={a.clues?.[c.key] ?? ''} placeholder={c.example} autoComplete="off"
              onChange={e => set({ clues: { ...(a.clues ?? {}), [c.key]: e.target.value } })} /></Field>)}
          <div className="card soft"><span className="t-small" style={{ color: 'var(--text)' }}>Noticing means paying attention, not checking up. Never their phone, their messages or their spending.</span></div>
        </>}
        {step === 3 && <>
          {h2('More of what they love, or something new?')}
          <p className="t-body sec">{g.newIdeas}</p>
          <Choices legend="Direction" value={a.direction ?? null} onChange={v => set({ direction: v })} options={[
            { value: 'more', title: 'More of what they love', meta: 'Safe, and it shows you know them.' },
            { value: 'new', title: 'Something a little new', meta: 'Close to their taste, one step further.' },
          ]} />
        </>}
        {step === 4 && <>
          {h2('The practical part')}
          <p className="t-body sec">Find these out quietly. Only you see them.</p>
          {g.facts.length ? g.facts.map(f => <Field key={f.key} id={`f-${f.key}`} label={f.label} hint={f.how}>
            <input id={`f-${f.key}`} className="input" value={a.facts?.[f.key] ?? ''} autoComplete="off" onChange={e => set({ facts: { ...(a.facts ?? {}), [f.key]: e.target.value } })} /></Field>)
            : <p className="t-body">Nothing to measure for this one.</p>}
        </>}
        {step === 5 && <>
          {h2(IN_PERSON.question(r))}
          <p className="t-body sec">{IN_PERSON.why(r)}</p>
          <Choices legend="How you’ll get it" value={a.how ?? null} onChange={v => set({ how: v })} options={IN_PERSON.options} />
        </>}
        {step === LAST && <>
          {h2('Your brief')}
          <p className="t-body sec">Show this to someone in a shop, or use it to search. It’s only on this phone until you save it.</p>
          <div className="card" aria-label="Your brief">{brief.lines.map((l, i) => <p key={i} className="t-body" style={{ margin: 0 }}>{l}</p>)}</div>
          <Btn kind="secondary" onClick={copy}>Copy the brief</Btn>
          {brief.missing.length > 0 && <>
            <p className="t-label">Still to notice</p>
            <div className="list">{g.clues.filter(c => brief.missing.includes(c.label)).map(c => <Row key={c.key} icon="eye" title={c.label} meta={c.how(r)} />)}</div>
          </>}
          <p className="t-label">{a.how === 'online' ? 'Ordering online' : 'When you go'}</p>
          <div className="list">{(a.how === 'online'
            ? ['Order early, so there’s time to swap it.', 'Write on the card how you chose it. The noticing is part of the gift.']
            : g.shop).map(t => <Row key={t} title={t} />)}</div>
          {paired && <div className="card soft" style={{ gap: 6 }}>
            <span className="t-label">After you give it</span>
            <span className="t-small" style={{ color: 'var(--text)' }}>Tell {r} what you noticed. It shows the attention was real, and it often starts a good conversation. It goes in as a deposit, and counts once {r} confirms it.</span>
            <Btn kind="secondary" onClick={() => nav('/log/deposit', { state: { act: 'gifts', words: 'I chose this because I’ve been paying attention to what you love. Tell me if I got it right.' } })}>Tell {r} what I noticed</Btn>
          </div>}
          {error && <ErrorBox>{error} Your answers are still here.</ErrorBox>}
        </>}
      </Body>
      <Bar>
        {step < LAST ? <Btn onClick={next}>{step === 2 && !Object.values(a.clues ?? {}).some(v => v.trim()) ? 'Skip for now' : 'Next'}</Btn>
          : <Btn busy={busy} disabled={saved} onClick={saveToNotebook}>{saved ? 'Saved to your notebook' : 'Save what I noticed to my notebook'}</Btn>}
        {pos > 0 ? <Btn kind="link" onClick={back}>Back</Btn> : <Btn kind="link" to="/concierge/ask">Ask Wren instead</Btn>}
      </Bar>
    </Screen>
  )
}
