import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useApp, useAction, useTable, useData } from '../lib/app'
import { parseReceipt } from '../concierge/core/receipt'
import { PrivateTop } from './chapters'
import { TestingNote } from './concierge'
import { Screen, Body, Bar, Btn, Row, Field, ErrorBox, Empty, Skeleton, toast } from '../ui/kit'

type Who = 'them' | 'me' | 'shared' | 'skip'
type Dish = { name: string; who: Who; loved: boolean }
const recipientOf = (me: any) => me?.partner?.name ?? 'your partner'

/** What they order again and again, what they loved, from meals you saved. */
export function usualsFrom(meals: any[]) {
  const m = new Map<string, { name: string; times: number; loved: boolean; places: Set<string> }>()
  for (const meal of meals) for (const i of meal.items ?? []) {
    if (i.who !== 'them' && i.who !== 'shared') continue
    const k = i.name.toLowerCase(); const e = m.get(k) ?? { name: i.name, times: 0, loved: false, places: new Set<string>() }
    e.times += 1; e.loved ||= !!i.loved; if (meal.place) e.places.add(meal.place); m.set(k, e)
  }
  return [...m.values()].sort((a, b) => b.times - a.times || Number(b.loved) - Number(a.loved))
}

/* ───────── Their usuals ───────── */
export function ConciergeUsuals() {
  const { me } = useApp(); const r = recipientOf(me)
  const meals = useTable<any>('concierge_meals', { order: 'created_at', desc: true })
  const { run, busy } = useAction()
  const u = usualsFrom(meals.rows ?? [])
  const again = u.filter(x => x.times >= 2), loved = u.filter(x => x.times < 2 && x.loved), tried = u.filter(x => x.times < 2 && !x.loved)
  const list = (xs: typeof u) => <div className="list">{xs.map(x => <Row key={x.name} title={x.name} meta={[x.times > 1 ? `${x.times} times` : '', x.loved ? 'Loved it' : '', [...x.places].slice(0, 2).join(', ')].filter(Boolean).join(' · ')} />)}</div>
  return (
    <Screen>
      <PrivateTop title="Their usuals" back="/concierge" />
      <Body>
        <TestingNote />
        <p className="t-body sec">What {r} orders, from receipts of meals you shared. Wren uses it for places and ideas. Only dish names are kept: never prices, times or the photo.</p>
        {meals.error && <ErrorBox onRetry={meals.retry}>Your meals didn’t load. Nothing was lost.</ErrorBox>}
        {!meals.rows && !meals.error && <Skeleton h={160} />}
        {meals.rows && !u.length && <Empty title="Nothing here yet" action={<Btn to="/concierge/scan">Scan a receipt</Btn>}>Next time you eat out together, scan the receipt and tap which dishes were {r}’s.</Empty>}
        {again.length > 0 && <><p className="t-label">Orders again and again</p>{list(again)}</>}
        {loved.length > 0 && <><p className="t-label">Loved</p>{list(loved)}</>}
        {tried.length > 0 && <><p className="t-label">Tried</p>{list(tried)}</>}
        {(meals.rows?.length ?? 0) > 0 && <>
          <p className="t-label">Meals you saved</p>
          <div className="list">{meals.rows!.slice(0, 12).map(m => <div key={m.id} className="row"><span className="grow"><span className="t-h3">{m.place || 'A meal together'}</span><span className="t-small">{(m.items ?? []).map((i: any) => i.name).join(', ')}</span></span>
            <Btn kind="link" busy={busy} aria-label={`Delete ${m.place || 'this meal'}`} onClick={async () => { if (await run('concierge_meal_delete', { p_id: m.id })) { meals.retry(); toast('Meal deleted.') } }}>Delete</Btn></div>)}</div>
        </>}
      </Body>
      <Bar><Btn to="/concierge/scan">Scan a receipt</Btn><Btn kind="link" to="/concierge/scan?type=1">Type a meal instead</Btn></Bar>
    </Screen>
  )
}

/* ───────── the editor every route ends in ───────── */
function MealEditor({ place: p0, dishes: d0, receipt, onSaved, note }: { place: string; dishes: string[]; receipt?: string; onSaved: () => void; note?: string }) {
  const { me } = useApp(); const r = recipientOf(me)
  const { run, busy, error } = useAction()
  const [place, setPlace] = useState(p0)
  const [dishes, setDishes] = useState<Dish[]>(d0.map(name => ({ name, who: 'shared', loved: false })))
  const [extra, setExtra] = useState('')
  const set = (i: number, x: Partial<Dish>) => setDishes(ds => ds.map((d, k) => k === i ? { ...d, ...x } : d))
  const keep = dishes.filter(d => d.who !== 'skip' && d.name.trim().length >= 2)
  const WHO: [Who, string][] = [['them', `${r}’s`], ['me', 'Mine'], ['shared', 'Shared'], ['skip', 'Leave out']]
  return <>
    {note && <p className="t-small">{note}</p>}
    <Field label="Where" id="place" hint="Optional. Keep it if you’d like to go back."><input id="place" className="input" value={place} onChange={e => setPlace(e.target.value)} autoComplete="off" /></Field>
    <p className="t-label">Whose was it?</p>
    {!dishes.length && <p className="t-body sec">No dishes found. Add them below.</p>}
    <div className="list">{dishes.map((d, i) => <div key={i} className="card" style={{ gap: 8, opacity: d.who === 'skip' ? 0.6 : 1 }}>
      <label className="sr-only" htmlFor={`dish-${i}`}>Dish {i + 1}</label>
      <input id={`dish-${i}`} className="input" value={d.name} onChange={e => set(i, { name: e.target.value })} autoComplete="off" />
      <div className="chips" role="radiogroup" aria-label={`Whose was ${d.name}`}>{WHO.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={d.who === v} className="chip" onClick={() => set(i, { who: v })}
        style={{ minHeight: 44, border: 0, padding: '0 12px', cursor: 'pointer', background: d.who === v ? 'var(--brand)' : undefined, color: d.who === v ? 'var(--on-brand)' : undefined }}>{l}</button>)}</div>
      {(d.who === 'them' || d.who === 'shared') && <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}><input type="checkbox" checked={d.loved} onChange={e => set(i, { loved: e.target.checked })} style={{ width: 22, height: 22 }} /> <span className="t-body">{r} loved it</span></label>}
    </div>)}</div>
    <form style={{ display: 'flex', gap: 8 }} onSubmit={e => { e.preventDefault(); const v = extra.trim(); if (v.length >= 2) { setDishes(ds => [...ds, { name: v, who: 'them', loved: false }]); setExtra('') } }}>
      <label className="sr-only" htmlFor="extra">Add a dish</label>
      <input id="extra" className="input" style={{ flex: 1 }} value={extra} onChange={e => setExtra(e.target.value)} placeholder="Add a dish" autoComplete="off" />
      <Btn type="submit" kind="secondary" disabled={extra.trim().length < 2}>Add</Btn>
    </form>
    {error && <ErrorBox>{error} Your list is still here.</ErrorBox>}
    <Btn busy={busy} disabled={!keep.length} onClick={async () => {
      if (await run('concierge_meal_save', { p_place: place, p_items: keep.map(({ name, who, loved }) => ({ name: name.trim(), who, loved })), p_receipt: receipt ?? null }) !== null) { toast('Saved to Their usuals. Only you can see it.'); onSaved() }
    }}>Save {keep.length ? `${keep.length} ${keep.length === 1 ? 'dish' : 'dishes'}` : ''}</Btn>
  </>
}

/* ───────── scan a paper receipt ───────── */
export function ConciergeScan() {
  const nav = useNavigate(); const loc = useLocation()
  const [typing, setTyping] = useState(new URLSearchParams(loc.search).has('type'))
  const [status, setStatus] = useState<{ pct: number; msg: string } | null>(null)
  const [found, setFound] = useState<{ place: string; items: string[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [text, setText] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const read = async (f: File) => {
    setErr(null); setFound(null); setStatus({ pct: 0, msg: 'Getting ready to read' })
    try {
      // Read on this phone: the photo is never uploaded or kept.
      const { createWorker } = await import('tesseract.js')
      // Everything it needs is served by LuvBank itself, so no other site sees that a receipt is being read.
      const w = await createWorker('eng', 1, { workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', logger: (m: any) => { if (m.status === 'recognizing text') setStatus({ pct: Math.round((m.progress ?? 0) * 100), msg: 'Reading the receipt' }) } })
      const { data } = await w.recognize(f); await w.terminate()
      const r = parseReceipt(data.text ?? '')
      setFound(r); if (!r.items.length) setErr('Couldn’t find any dishes on that photo. Try again in better light, or type them in.')
    } catch { setErr('Couldn’t read that photo. Nothing was saved or uploaded. You can type the dishes instead.') }
    finally { setStatus(null); if (file.current) file.current.value = '' }
  }
  return (
    <Screen>
      <PrivateTop title="Scan a receipt" back="/concierge/usuals" />
      <Body>
        {!found && !typing && <>
          <p className="t-body sec">Only for meals you were part of. Your phone reads the receipt itself: the photo is never uploaded or kept, and prices, times and card details are dropped before you see the list.</p>
          <input ref={file} id="rcpt" type="file" accept="image/*" capture="environment" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) read(f) }} />
          <Btn onClick={() => file.current?.click()} busy={!!status}>Take or choose a photo</Btn>
          {status && <div role="status" aria-live="polite" className="card" style={{ gap: 6 }}><span className="t-body">{status.msg}…</span><div style={{ height: 8, borderRadius: 4, background: 'var(--raised)' }}><div style={{ height: '100%', width: `${Math.max(4, status.pct)}%`, background: 'var(--accent)', borderRadius: 4 }} /></div><span className="t-small">The first time takes a little longer.</span></div>}
          {err && <ErrorBox>{err}</ErrorBox>}
          <Btn kind="link" onClick={() => setTyping(true)}>Type or paste it instead</Btn>
        </>}
        {!found && typing && <>
          <Field label="Paste a receipt, or type the dishes" id="rtext" hint="One dish per line. Prices and totals are dropped for you."><textarea id="rtext" className="textarea" rows={7} value={text} onChange={e => setText(e.target.value)} /></Field>
          <Btn disabled={!text.trim()} onClick={() => { const r = parseReceipt(text); setFound(r.items.length ? r : { place: '', items: text.split('\n').map(x => x.trim()).filter(x => x.length >= 2).slice(0, 30) }) }}>Next</Btn>
          <Btn kind="link" onClick={() => setTyping(false)}>Scan a photo instead</Btn>
        </>}
        {found && <MealEditor place={found.place} dishes={found.items} onSaved={() => nav('/concierge/usuals')} note="Check the names, then tap whose each one was." />}
      </Body>
    </Screen>
  )
}

/* ───────── a partner venue's receipt code ───────── */
export function ReceiptOpen() {
  const { id = '' } = useParams(); const nav = useNavigate()
  const valid = /^[0-9a-f-]{36}$/i.test(id)
  const r0 = useData<any>('concierge_receipt_open', { p_id: id }, { skip: !valid })
  const r = valid ? r0 : { loading: false, data: null as any, error: 'That isn’t a LuvBank receipt code.' }
  return (
    <Screen>
      <PrivateTop title="Save this meal" back="/concierge/usuals" />
      <Body>
        {r.loading && <Skeleton h={200} />}
        {r.error && <Empty title="This code can’t be opened" action={<Btn to="/concierge/scan">Scan the paper receipt instead</Btn>}>{r.error}</Empty>}
        {r.data && (r.data.saved
          ? <Empty title="Already saved" action={<Btn to="/concierge/usuals">See Their usuals</Btn>}>You saved this meal from {r.data.place}.</Empty>
          : <MealEditor place={r.data.place} dishes={(r.data.items ?? []).map((i: any) => i.name)} receipt={r.data.id} onSaved={() => nav('/concierge/usuals')}
              note={`From ${r.data.place}. They only ever see that a receipt was saved, not by whom or what you chose.`} />)}
      </Body>
    </Screen>
  )
}

/* ───────── for venues: receipt codes and the register connection ───────── */
export function VenueReceipts({ sellerId }: { sellerId: string }) {
  const { run, busy, error } = useAction()
  const [items, setItems] = useState(''); const [made, setMade] = useState<{ url: string; qr: string } | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const counts = useData<any>('concierge_receipt_counts', { p_seller: sellerId })
  const posUrl = useMemo(() => `${(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://YOUR-PROJECT.supabase.co'}/functions/v1/pos-receipt`, [])
  useEffect(() => { setMade(null) }, [sellerId])
  return <div className="card" style={{ gap: 10 }}>
    <h2 className="t-h2">Receipt codes</h2>
    <p className="t-small">A “Save to LuvBank” code on a receipt lets couples keep what they ordered. You see totals only, never who saved it.</p>
    {counts.data && <p className="t-body">Last 30 days: {counts.data.made} made · {counts.data.saved} saved</p>}
    <Field label="Try one: dishes on a receipt" id="rc-items" hint="One per line. No prices needed; any are removed."><textarea id="rc-items" className="textarea" rows={3} value={items} onChange={e => setItems(e.target.value)} placeholder={'Fish tacos\nLime pie'} /></Field>
    <Btn kind="secondary" busy={busy} disabled={!items.trim()} onClick={async () => {
      const r = await run('concierge_receipt_create', { p_seller: sellerId, p_items: items.split('\n').map(name => ({ name })) })
      if (r?.id) { const url = `${location.origin}/r/${r.id}`; const QR = await import('qrcode'); setMade({ url, qr: await QR.toDataURL(url, { margin: 1, width: 220 }) }); setItems(''); counts.retry() }
    }}>Make a receipt code</Btn>
    {made && <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><img src={made.qr} alt="Receipt QR code" width={140} height={140} style={{ borderRadius: 8, background: '#fff' }} /><span className="t-small" style={{ overflowWrap: 'anywhere' }}>{made.url}</span></div>}
    <h3 className="t-h3" style={{ marginTop: 8 }}>Register connection</h3>
    <p className="t-small">Your point-of-sale system can print the code for you. Make a register key and give it to whoever set up your register. It’s shown once; making a new one stops the old one.</p>
    {key ? <div className="card soft" style={{ gap: 6 }}>
      <span className="t-label">Your register key, shown once</span><code style={{ overflowWrap: 'anywhere' }}>{key}</code>
      <span className="t-small">Send a POST to {posUrl} with the header <code>x-luvbank-key</code> and a body like <code>{'{"items":[{"name":"Fish tacos"}]}'}</code>. It answers with a link to print as a QR code.</span>
    </div> : <Btn kind="link" busy={busy} onClick={async () => { const r = await run('concierge_pos_key_new', { p_seller: sellerId }); if (r?.key) setKey(r.key) }}>Make a register key</Btn>}
    {error && <ErrorBox>{error}</ErrorBox>}
  </div>
}
