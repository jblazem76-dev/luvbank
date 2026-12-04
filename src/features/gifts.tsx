import { useApp, useAction, useData, useTable } from '../lib/app'
import { LANGS, when, type Lang } from '../content/copy'
import { LLC_TRIES } from '../content/games'
import { Screen, Top, Body, Btn, Chip, Skeleton, toast } from '../ui/kit'

/** Gift ideas. Things you do come first; paid placements (when suppliers exist) are always marked "Sponsored". */
export function Gifts() {
  const { me } = useApp()
  const partner = me?.partner?.name ?? 'your partner'
  const lang = (me?.partner?.receive_order?.[0] ?? 'time') as Lang
  const mine = useTable<any>('gift_commitments', { order: 'created_at', desc: true, limit: 10 })
  const vault = useTable<any>('vault_entries', { order: 'created_at', desc: true, limit: 60 })
  const rec = useData<any>('get_record')
  const { run, busy } = useAction()
  const dates = (vault.rows ?? []).filter(e => e.kind === 'date').map(e => {
    const n = new Date(e.body.date); const t = new Date(); n.setFullYear(t.getFullYear()); if (n < t) n.setFullYear(t.getFullYear() + 1)
    return { title: e.body.title as string, days: Math.ceil((+n - +t) / 86400000) }
  }).filter(d => d.days <= 30).sort((a, b) => a.days - b.days)
  const ideas = LLC_TRIES[lang].slice(0, 3)
  const committed = (x: string) => (mine.rows ?? []).some(g => g.idea === x)
  const commit = async (x: string) => { if (await run('commit_gift', { p_idea: x })) { mine.retry(); toast('Committed. Only you can see this list.') } }
  const confirmedCount = (rec.data?.items ?? []).filter((i: any) => i.type === 'deposit' && i.status === 'confirmed').length
  return (
    <Screen>
      <Top back title="Gift ideas" />
      <Body tight>
        <p className="t-small">Some of these may be paid placements, and they’re always marked. Nothing about your entries is ever shared with sellers.</p>
        <p className="t-label" style={{ marginTop: 6 }}>Because {partner}’s language is {LANGS[lang].short}</p>
        <div className="card">
          <p className="t-label">Something you do, not buy</p>
          {ideas.map(x => (
            <div key={x} className="kv" style={{ alignItems: 'center' }}><span style={{ color: 'var(--text)', fontSize: '0.9375rem' }}>{x}</span>
              {committed(x) ? <Chip tone="ok">Committed</Chip> : <Btn kind="secondary" style={{ width: 'auto', minHeight: 44, padding: '0 14px', whiteSpace: 'nowrap', flexShrink: 0 }} busy={busy} onClick={() => commit(x)}>Commit to it</Btn>}</div>))}
        </div>
        {dates.map(d => (
          <div key={d.title} className="card soft">
            <p className="t-label">Because {d.title.toLowerCase()} is in {d.days} {d.days === 1 ? 'day' : 'days'}</p>
            <p className="t-h3">A printed book of your year</p>
            <p className="t-small">Made from moments you both confirmed{confirmedCount ? `: ${confirmedCount} so far` : ''}.</p>
          </div>))}
        {(mine.rows ?? []).length > 0 && <><p className="t-label" style={{ marginTop: 6 }}>Your commitments</p>
          {mine.rows!.map(g => <div key={g.id} className="kv"><span>{g.idea}</span><span className="t-small">{when(g.created_at)}</span></div>)}</>}
        {mine.rows === null && !mine.error && <Skeleton h={60} />}
        <p className="t-small">A bought gift never counts for more than something you did yourself. When you do it, log it and {partner} confirms it like any other deposit.</p>
      </Body>
    </Screen>
  )
}
