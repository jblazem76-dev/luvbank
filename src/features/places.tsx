import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import type { Place } from '../lib/backend'
import { PrivateTop } from './chapters'
import { Screen, Body, Bar, Btn, Empty, Icon } from '../ui/kit'

/** Places Wren found this session, by search and by id. Kept in memory only: Google's terms limit storing them. */
export const placeCache = new Map<string, Place[]>()
const byId = new Map<string, { p: Place; cues: string[]; area: string }>()
const photoUri = new Map<string, Promise<string | null>>()

const money = (n: number | null) => n ? '$'.repeat(n) : ''
export const placeMeta = (p: Place) => [p.kind, money(p.price), p.rating ? `${p.rating.toFixed(1)} rating${p.ratings ? ` (${p.ratings.toLocaleString()})` : ''}` : '', p.open === true ? 'Open now' : p.open === false ? 'Closed now' : ''].filter(Boolean).join(' · ')

/**
 * Why Wren picked it. Worked out on this phone from the search and your notebook, which is
 * locked on the phone, so nothing about your notes goes to Google or to LuvBank.
 */
export function cuesFor(p: Place, maxPrice: number, notes: { body: string }[]): string[] {
  const out: string[] = []
  const hay = `${p.name} ${p.kind}`.toLowerCase()
  const note = notes.find(n => (n.body.toLowerCase().match(/[a-z]{5,}/g) ?? []).some(w => hay.includes(w)))
  if (note) out.push(`Fits your note: “${note.body.length > 40 ? note.body.slice(0, 38).trim() + '…' : note.body}”`)
  if (p.price && maxPrice < 4 && p.price <= maxPrice) out.push(`Within your ${'$'.repeat(maxPrice)} limit`)
  if (p.open === true) out.push('Open now')
  if (p.rating && p.rating >= 4.5 && (p.ratings ?? 0) >= 50) out.push('Well loved nearby')
  return out.slice(0, 3)
}

/** One photo per place, asked for only when its card is on screen, once per session. */
function usePhoto(p: Place, show: boolean) {
  const { be } = useApp(); const [uri, setUri] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!show || !p.photo?.name || p.sample) return
    let live = true
    if (!photoUri.has(p.photo.name)) photoUri.set(p.photo.name, be.placePhoto(p.photo.name).catch(() => null))
    photoUri.get(p.photo.name)!.then(u => { if (live) setUri(u ?? null) })
    return () => { live = false }
  }, [show, p.photo?.name]) // eslint-disable-line
  return uri
}

function Photo({ p, tall = false }: { p: Place; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null); const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el || seen) return
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { rootMargin: '120px' })
    io.observe(el); return () => io.disconnect()
  }, [seen])
  const uri = usePhoto(p, seen)
  return (
    <div ref={ref} style={{ position: 'relative', aspectRatio: tall ? '4 / 3' : '16 / 9', borderRadius: 14, overflow: 'hidden', background: 'linear-gradient(135deg, var(--raised), var(--surface))', display: 'grid', placeItems: 'center' }}>
      {uri ? <img src={uri} alt={`${p.name}`} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span className="t-small" style={{ color: 'var(--sec)' }}>{p.sample ? 'Sample photo' : p.photo && uri === undefined ? 'Loading photo' : 'No photo for this place'}</span>}
      {uri && p.photo?.by && <span className="t-small" style={{ position: 'absolute', right: 8, bottom: 6, padding: '2px 8px', borderRadius: 8, background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: '0.8125rem' }}>Photo: {p.photo.by}</span>}
    </div>
  )
}

function Cue({ children }: { children: string }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, padding: '4px 10px', borderRadius: 999, background: 'var(--raised)', fontSize: '0.9375rem', fontWeight: 600 }}><Icon name="check" size={16} />{children}</span>
}

export function PlaceCard({ p, cues, area }: { p: Place; cues: string[]; area: string }) {
  byId.set(p.id, { p, cues, area })
  return (
    <div className="card" style={{ gap: 8, padding: 12 }}>
      <Photo p={p} />
      <span className="t-h3" style={{ marginTop: 2 }}>{p.name}</span>
      <span className="t-small">{placeMeta(p)}</span>
      {cues.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} aria-label="Why Wren picked it">{cues.map(c => <Cue key={c}>{c}</Cue>)}</div>}
      <Link to={`/concierge/place/${encodeURIComponent(p.id)}`} className="btn btn-secondary" style={{ minHeight: 48 }}>See this place</Link>
    </div>
  )
}

export function ConciergePlace() {
  const { id = '' } = useParams(); const nav = useNavigate()
  const hit = byId.get(decodeURIComponent(id))
  if (!hit) return <Screen><PrivateTop title="Place" back="/concierge/ask" /><Body><Empty title="This place isn’t loaded any more" action={<Btn to="/concierge/ask">Ask Wren again</Btn>}>Places are only kept while the app is open. Ask Wren and it will find them again.</Empty></Body></Screen>
  const { p, cues, area } = hit
  return (
    <Screen>
      <PrivateTop title={p.name} back="/concierge/ask" />
      <Body>
        <Photo p={p} tall />
        <h2 className="t-h1" style={{ margin: 0 }}>{p.name}</h2>
        <span className="t-body">{placeMeta(p)}</span>
        <span className="t-small">{p.address}</span>
        {cues.length > 0 && <div className="card soft" style={{ gap: 8 }}><span className="t-label">Wren’s take</span>{cues.map(c => <span key={c} className="t-body" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><Icon name="check" size={18} />{c}</span>)}
          <span className="t-small">Worked out on your phone from what you asked and your notebook. Your notes never leave your phone.</span></div>}
        <div className="list">
          {p.maps && <a className="row" href={p.maps} target="_blank" rel="noopener noreferrer"><span className="grow"><span className="t-h3">Directions and reviews</span><span className="t-small">Opens Google Maps</span></span><Icon name="chev" size={18} color="var(--sec)" /></a>}
          {p.web && <a className="row" href={p.web} target="_blank" rel="noopener noreferrer"><span className="grow"><span className="t-h3">Website</span><span className="t-small">Opens in your browser</span></span><Icon name="chev" size={18} color="var(--sec)" /></a>}
        </div>
        <p className="t-small">{p.sample ? 'Sample place: the preview doesn’t search Google.' : 'From Google Maps.'} Near {area}.</p>
      </Body>
      <Bar><Btn onClick={() => nav(`/concierge/plan?add=${encodeURIComponent(p.name)}`)}>Plan it</Btn></Bar>
    </Screen>
  )
}
