import { useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'

/** Preview helper: shows only in demo mode, lets you act as either person. */
export function DemoBar() {
  const { be, me, reload } = useApp()
  const nav = useNavigate()
  if (be.mode !== 'demo' || !be.demo || !me?.profile) return null
  const other = be.demo.people.find(p => p.name !== me.profile!.name)
  return (
    <div className="demo-bar" role="region" aria-label="Preview controls">
      <span>Preview · {me.profile.name || 'You'}</span>
      {other && be.demo.people.some(p => p.name === me.profile!.name) && <button onClick={async () => { await be.demo!.switchTo(other.email); await reload(); nav('/') }}>Be {other.name}</button>}
      <button onClick={async () => { if (confirm('Start the preview again from scratch?')) { await be.demo!.reset(); location.href = '/' } }}>Reset</button>
    </div>
  )
}
