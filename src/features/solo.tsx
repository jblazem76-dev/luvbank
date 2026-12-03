import { useState } from 'react'
import { useApp, useAction, useTable } from '../lib/app'
import { LANGS, LANG_ORDER, when, type Lang } from '../content/copy'
import { Screen, Top, Body, Bar, Btn, Nav, Field, ErrorBox, Chip, Skeleton, Character, Choice, toast } from '../ui/kit'

const IDEAS = ['Notice one thing they do well, and say it', 'Ask one question about their day, and listen to the end', 'Put the phone away for dinner',
  'Do one task before being asked', 'Say sorry first, once, about something small', 'Plan one thing to look forward to']

/** Solo mode: for someone whose partner isn't on LuvBank (yet). Everything here is private to them. */
export function Solo() {
  const { me } = useApp()
  const week = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10) })()
  const ints = useTable<any>('solo_intentions', { order: 'week_of', desc: true, limit: 1 })
  const logs = useTable<any>('solo_logs', { order: 'created_at', desc: true, limit: 20 })
  const cur = (ints.rows ?? []).find(i => i.week_of === week)
  const [text, setText] = useState(''); const [kind, setKind] = useState<Lang>('words'); const [w, setW] = useState('')
  const { run, busy, error } = useAction()
  const paired = me?.couple?.status === 'active'
  return (
    <Screen>
      <Top back={paired ? '/' : undefined} title="Solo" right={!paired ? <Btn kind="link" to="/invite" style={{ width: 'auto' }}>Invite</Btn> : undefined} />
      <Body>
        <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Character who={me?.profile?.accountant ?? 'owl'} size={56} />
          <span><p className="t-label">Just for you</p><p className="t-small" style={{ color: 'var(--text)' }}>Work on how you show up, on your own terms. Nothing here is shared, and there’s no score.</p></span></span>

        <p className="t-label" style={{ marginTop: 6 }}>This week’s intention</p>
        {ints.rows === null && !ints.error ? <Skeleton h={90} /> : cur ? (
          <div className="card">
            <p className="t-h2">{cur.intention}</p>
            <div style={{ display: 'flex', gap: 6 }}>{Array.from({ length: cur.target }, (_, i) => <span key={i} style={{ flex: 1, height: 8, borderRadius: 4, background: i < cur.times_done ? 'var(--accent)' : 'var(--raised)' }} />)}</div>
            <p className="t-small">{cur.times_done >= cur.target ? 'You did what you set out to do this week.' : `${cur.times_done} of ${cur.target} this week. Missing a day leaves no mark.`}</p>
          </div>) : <>
            <div className="list">{IDEAS.map(x => <Choice key={x} checked={text === x} onClick={() => setText(x)} title={x} />)}</div>
            <Field label="Or write your own" id="int"><input id="int" className="input" value={IDEAS.includes(text) ? '' : text} onChange={e => setText(e.target.value)} /></Field>
            <Btn kind="secondary" busy={busy} disabled={!text.trim()} onClick={async () => { if (await run('set_intention', { p_text: text.trim(), p_target: 3 })) { ints.retry(); toast('Set for this week.') } }}>Set my intention</Btn>
          </>}

        <p className="t-label" style={{ marginTop: 6 }}>Log something you did</p>
        <div className="chips">{LANG_ORDER.map(l => <button key={l} className={`chip ${kind === l ? 'chip-accent' : ''}`} style={{ minHeight: 44, padding: '0 14px', border: 0, cursor: 'pointer' }} aria-pressed={kind === l} onClick={() => setKind(l)}>{LANGS[l].short}</button>)}</div>
        <Field label="What did you do?" id="sw" hint="Private to you."><textarea id="sw" className="textarea" value={w} onChange={e => setW(e.target.value)} /></Field>
        {error && <ErrorBox title="It didn’t save">Your words are still here. {error}</ErrorBox>}

        {(logs.rows ?? []).length > 0 && <><p className="t-label">Your log</p>
          {logs.rows!.map(l => <div key={l.id} className="card soft"><span style={{ display: 'flex', justifyContent: 'space-between' }}><Chip>{LANGS[l.kind as Lang]?.short ?? l.kind}</Chip><span className="t-small">{when(l.created_at)}</span></span>{l.words && <p className="t-body">{l.words}</p>}</div>)}</>}

        <Btn kind="link" to="/vault">Open the LuvVault</Btn>
      </Body>
      <Bar><Btn busy={busy} disabled={!w.trim()} onClick={async () => { if (await run('solo_log', { p_kind: kind, p_words: w.trim() })) { setW(''); logs.retry(); ints.retry(); toast('Logged. Only you can see it.') } }}>Log it</Btn></Bar>
      {paired && <Nav active="us" />}
    </Screen>
  )
}
