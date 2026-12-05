import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { REVIEW_LINKS } from '../lib/flags'

/** Preview helper: shows only in demo mode, lets you act as either person. */
export function DemoBar() {
  const { be, me, reload } = useApp()
  const nav = useNavigate(); const loc = useLocation()
  // Never on the Quick exit screen: it has to look like nothing.
  if (be.mode !== 'demo' || !be.demo || !me?.profile || loc.pathname === '/leave') return null
  const other = be.demo.people.find(p => p.name !== me.profile!.name)
  return (
    <div className="demo-bar" role="region" aria-label="Preview controls">
      <span>Preview · {me.profile.name || 'You'}</span>
      {other && be.demo.people.some(p => p.name === me.profile!.name) && <button onClick={async () => { await be.demo!.switchTo(other.email); await reload(); nav('/') }}>Be {other.name}</button>}
      <button onClick={async () => { if (confirm('Start the preview again from scratch?')) { await be.demo!.reset(); location.href = '/' } }}>Reset</button>
      {REVIEW_LINKS && <a href="/faith/">Churches</a>}
    </div>
  )
}
