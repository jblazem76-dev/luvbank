import { useNavigate } from 'react-router-dom'
import { useApp, useTable } from '../lib/app'
import { Sheet, Row, registerPlusSheet } from '../ui/kit'
import { VAULT } from '../content/vault'

function PlusSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me } = useApp(); const nav = useNavigate()
  const partner = me?.partner?.name ?? 'your partner'
  const paired = me?.couple?.status === 'active'
  const { rows } = useTable<any>('vault_accounts')
  const go = (to: string) => () => { onClose(); nav(to) }
  const open_ = (rows ?? []).filter(a => a.status === 'active' && VAULT[a.addon]?.quick).slice(0, 3)
  return (
    <Sheet open={open} onClose={onClose} label="Add something">
      <h2 className="t-h2">Add something</h2>
      {paired ? <>
        <Row icon="heart" title="Log a deposit" meta={`Something you did for ${partner}`} onClick={go('/log/deposit')} />
        <Row icon="word" title="Name what happened" meta="Something that hurt" onClick={go('/log/withdrawal')} />
        <Row icon="gift" title={`Plan something for ${partner}`} meta="The Concierge: gifts, dates, help" onClick={go('/concierge')} />
      </> : <Row icon="leaf" title="Log for yourself" meta="Solo mode" onClick={go('/solo')} />}
      {open_.length > 0 && <p className="t-label" style={{ marginTop: 6 }}>From your Vault</p>}
      {open_.map(a => { const v = VAULT[a.addon]; return <Row key={a.id} icon={v.icon} title={v.quick!} meta={`${v.name} · ${a.scope === 'joint' ? 'joint' : 'just for you'}`} onClick={go(`/vault/${a.addon}`)} /> })}
      <button className="btn btn-link" onClick={go('/vault')}>Open the LuvVault</button>
    </Sheet>
  )
}
registerPlusSheet(PlusSheet)
