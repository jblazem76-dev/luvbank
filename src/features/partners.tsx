import { VenueReceipts } from './receipts'
import { useEffect, useState } from 'react'
import { useApp, useAction, useData } from '../lib/app'
import { dollars } from '../concierge/core'
import { Screen, Top, Body, Bar, Btn, Row, Field, ErrorBox, Chip, Skeleton, Switch, toast } from '../ui/kit'

/** 19 · Local partners: the seller's side. Totals for their own items, never who or why. */
export function Partners() {
  const { be } = useApp(); const d = useData<any>('concierge_seller_dashboard'); const { run, busy, error } = useAction()
  const [f, setF] = useState({ name: '', kind: '', area: '', url: '' })
  const blank = { title: '', blurb: '', price: '', kind: 'product', category: 'gift', tags: '', url: '' }
  const [item, setItem] = useState(blank); const [adding, setAdding] = useState(false); const [editing, setEditing] = useState<string | null>(null); const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const priceNum = Number(item.price.replace(/[$,\s]/g, ''))
  const priceOk = /^\$?\s*[\d,]{1,7}(\.\d{1,2})?$/.test(item.price.trim()) && priceNum > 0 && priceNum <= 99999
  // "rosasflowers.com" becomes "https://rosasflowers.com" when you leave the box.
  const withScheme = (u: string) => { const t = u.trim(); return t && !/^[a-z]+:/i.test(t) && /^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(t) ? `https://${t}` : t }
  // Focus follows what you just did, so keyboard and screen reader users don't start again from the top.
  // The list reloads after a save, so keep looking for a moment until the target is back on screen.
  const focusSoon = (sel: string, tries = 20) => setTimeout(() => {
    const el = document.querySelector<HTMLElement>(sel)
    if (el) { el.focus(); if (document.activeElement === el) return }
    if (tries > 0) focusSoon(sel, tries - 1)
  }, 100)
  const [touched, setTouched] = useState(false)
  useEffect(() => { if (adding) focusSoon('#it') }, [adding, editing])
  const urlOk = (u: string) => !u.trim() || /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(u.trim())
  if (d.loading) return <Screen><Top back title="Local partners" /><Body><Skeleton h={200} /></Body></Screen>
  if (d.error) return <Screen><Top back title="Local partners" /><Body><ErrorBox onRetry={d.retry}>{d.error}</ErrorBox></Body></Screen>
  if (!d.data) return (
    <Screen>
      <Top back title="Local partners" />
      <Body>
        <h1 className="t-h1" style={{ marginTop: 8 }}>List your shop</h1>
        <p className="t-body sec">LuvBank’s Concierge starts with local businesses. People see your listings when they fit what someone has noticed about the person they’re buying for.</p>
        <div className="card soft"><span className="t-h3">What you’ll see, and what you won’t</span>
          <span className="t-small">You’ll see how often your listings were shown and visited each month. Orders happen on your own site, so they stay between you and your customer. You’ll never see who was shown your item, why it was suggested, or anything anyone wrote. LuvBank takes no cut of your sales.</span></div>
        <Field label="Business name" id="sn"><input id="sn" className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="What you do" id="sk"><input id="sk" className="input" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })} placeholder="Florist, bakery, day spa" /></Field>
        <Field label="Neighborhood" id="sa"><input id="sa" className="input" value={f.area} onChange={e => setF({ ...f, area: e.target.value })} /></Field>
        <Field label="Your website" id="su" hint="Orders happen here. LuvBank never takes payment."><input id="su" className="input" inputMode="url" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} onBlur={() => { setF({ ...f, url: withScheme(f.url) }); setTouched(true) }} aria-invalid={!urlOk(f.url)} aria-describedby={!urlOk(f.url) ? 'su-err' : undefined} placeholder="https://" /></Field>
        {touched && !urlOk(f.url) && <p id="su-err" className="t-small" role="alert" style={{ color: 'var(--text)', fontWeight: 600 }}>Use a full web address, like https://yourshop.com</p>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn disabled={!f.name.trim()} busy={busy} onClick={async () => { const url = withScheme(f.url); if (!urlOk(url)) { setTouched(true); focusSoon('#su'); return } const r = await run('concierge_apply_seller', { p_name: f.name, p_kind: f.kind, p_area: f.area, p_url: url }); if (r) { d.retry(); toast('Application received. We check every shop by hand before it appears.'); focusSoon('h1') } }}>Apply</Btn></Bar>
    </Screen>)
  const s = d.data.seller, items: any[] = d.data.items
  const saveItem = async () => {
    const cents = Math.round(Number(item.price.replace(/[^0-9.]/g, '')) * 100)
    if (await run('concierge_seller_item', { p_id: editing, p: { title: item.title, blurb: item.blurb, price_cents: cents, kind: item.kind, category: item.category, url: item.url, tags: item.tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) } })) {
      const was = editing; setItem(blank); setAdding(false); setEditing(null); d.retry(); toast(was ? 'Listing updated.' : 'Listing added.'); focusSoon(was ? `[data-edit="${was}"] button` : '#addlisting .row') }
  }
  const form = (
        <div className="card" onKeyDown={e => { if (e.key === 'Escape') { const was = editing; setAdding(false); setEditing(null); setItem(blank); focusSoon(was ? `[data-edit="${was}"] button` : '#addlisting .row') } }}>
          <h2 className="t-h3" tabIndex={-1}>{editing ? `Editing: ${item.title || 'listing'}` : 'New listing'}</h2>
          <Field label="What is it?" id="it"><input id="it" className="input" value={item.title} onChange={e => setItem({ ...item, title: e.target.value })} /></Field>
          <Field label="One line about it" id="ib"><input id="ib" className="input" value={item.blurb} onChange={e => setItem({ ...item, blurb: e.target.value })} /></Field>
          <Field label="Price in dollars" id="ip"><input id="ip" className="input" inputMode="decimal" aria-invalid={!!item.price && !priceOk} aria-describedby={!!item.price && !priceOk ? 'ip-err' : undefined} value={item.price} onChange={e => setItem({ ...item, price: e.target.value })} placeholder="45" /></Field>
          {!!item.price && !priceOk && <p id="ip-err" className="t-small" role="alert" style={{ color: 'var(--text)', fontWeight: 600 }}>Use a price in dollars, like 45 or 45.50, up to 99,999.</p>}
          <Field label="Link to buy it" id="iu" hint="Leave blank to use your website."><input id="iu" className="input" inputMode="url" value={item.url} onChange={e => setItem({ ...item, url: e.target.value })} onBlur={() => setItem({ ...item, url: withScheme(item.url) })} aria-invalid={!urlOk(item.url)} aria-describedby={!urlOk(item.url) ? 'iu-err' : undefined} placeholder="https://" /></Field>
          {!urlOk(item.url) && <p id="iu-err" className="t-small" role="alert" style={{ color: 'var(--text)', fontWeight: 600 }}>Use a full web address, like https://yourshop.com</p>}
          <div role="radiogroup" aria-label="What kind of listing" className="chips" onKeyDown={e => {
            const kinds = ['product', 'service', 'experience']; const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
            if (!d) return; e.preventDefault(); const k = kinds[(kinds.indexOf(item.kind) + d + 3) % 3]; setItem({ ...item, kind: k }); requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-kind="${k}"]`)?.focus()) }}>
            {[['product', 'Something to keep or use'], ['service', 'A service'], ['experience', 'Something to do']].map(([v, l]) => <button key={v} data-kind={v} type="button" role="radio" aria-checked={item.kind === v} tabIndex={item.kind === v ? 0 : -1} className="chip" style={{ minHeight: 44, border: item.kind === v ? '2px solid var(--accent)' : 0, cursor: 'pointer' }} onClick={() => setItem({ ...item, kind: v })}>{l}</button>)}</div>
          <Field label="Words people might use for it" id="ig" hint="Comma separated. This is how it gets matched to what people notice: coffee, plants, scarf."><input id="ig" className="input" value={item.tags} onChange={e => setItem({ ...item, tags: e.target.value })} /></Field>
          {error && <ErrorBox>{error}</ErrorBox>}
          <div className="btn-row"><Btn kind="secondary" onClick={() => { setAdding(false); setEditing(null); setItem(blank) }}>Cancel</Btn><Btn disabled={!item.title.trim() || !priceOk || !urlOk(item.url)} busy={busy} onClick={saveItem}>{editing ? 'Save changes' : 'Add listing'}</Btn></div>
        </div>
  )
  const edit = (i: any) => { setEditing(i.id); setAdding(true); setItem({ title: i.title, blurb: i.blurb ?? '', price: (i.price_cents / 100).toFixed(i.price_cents % 100 ? 2 : 0), kind: i.kind, category: i.category, tags: (i.tags ?? []).join(', '), url: i.url ?? '' }) }
  return (
    <Screen>
      <Top back title="Local partners" />
      <Body tight>
        <h1 className="t-h1" style={{ marginTop: 8 }}>{s.name}</h1>
        <div className="chips">{s.status === 'approved' ? <Chip tone="ok">Verified local</Chip> : <Chip tone="accent">{s.status === 'pending' ? 'Being checked' : 'Paused'}</Chip>}{s.kind && <Chip>{s.kind}</Chip>}</div>
        {s.status === 'pending' && <div className="card soft"><span className="t-h3">We’re checking your shop</span><span className="t-small">Every shop is checked by a person before anyone sees it. Your listings appear once that’s done. Add them now so they’re ready.</span>
          {be.mode === 'demo' && <Btn kind="secondary" onClick={async () => { await be.demo!.approveShops(); d.retry(); toast('Preview only: shop approved.'); focusSoon('h1') }}>Preview only: approve my shop</Btn>}</div>}
        <div className="card"><span className="t-label">This month</span>
          <span className="t-small">Each person counts once a month, however often they look.</span>
          <div className="kv"><span className="sec">People shown your listings</span><span className="t-num">{d.data.month.shown}</span></div>
          <div className="kv"><span className="sec">People who visited</span><span className="t-num">{d.data.month.visits}</span></div>
          <div className="kv"><span className="sec">Orders</span><span>On your own site</span></div></div>
        <div className="card soft"><span className="t-h3">What you never see</span><span className="t-small">Who was shown your item, why it was suggested, anyone’s answers, notes or relationship. Orders reach you on your own site, as they always have.</span></div>
        <p className="t-label" style={{ marginTop: 6 }}>Your listings</p>
        {items.map(i => editing === i.id ? <div key={i.id}>{form}</div> : <div key={i.id} className="card">
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span className="t-h3">{i.title}</span><span className="t-num">{dollars(i.price_cents)}</span></span>
          {i.blurb && <span className="t-small">{i.blurb}</span>}
          <span className="t-small">Matched on: {(i.tags ?? []).length ? i.tags.join(', ') : 'no words yet. Add some so people find it.'}</span>
          <span className="t-small">This month: shown to {i.shown ?? 0} {i.shown === 1 ? 'person' : 'people'} · {i.visits ?? 0} visited</span>
          <span className="t-small">{i.url ? `Link: ${i.url}` : s.url ? `Link: your website (${s.url})` : 'No link yet. Add one so people can buy.'}</span>
          <Switch checked={i.active} onChange={async v => { if (await run('concierge_seller_item', { p_id: i.id, p: { active: v } })) d.retry() }} label="Shown to people" name={`${i.title}: shown to people`} meta={i.active ? 'On' : 'Hidden'} />
          <Switch checked={i.sponsored} disabled={!i.sponsored} onChange={async v => { if (await run('concierge_seller_item', { p_id: i.id, p: { sponsored: v } })) d.retry() }} label="Feature this listing" name={`Feature ${i.title}`} meta={i.sponsored ? 'On. Marked “Paid placement”. It never moves you up the list.' : 'Not available yet. When it is, you’ll see the price first. It adds a “Paid placement” label and never moves you up the list.'} />
          <div className="btn-row"><span data-edit={i.id} style={{ display: 'contents' }}><Btn kind="secondary" aria-label={`Edit ${i.title}`} onClick={() => edit(i)}>Edit</Btn></span>
            {confirmDel === i.id ? <Btn kind="primary" aria-label={`Delete ${i.title} for good`} onClick={async () => { if (await run('concierge_seller_delete_item', { p_id: i.id })) { const idx = items.findIndex(x => x.id === i.id); const nextId = items[idx + 1]?.id ?? items[idx - 1]?.id; setConfirmDel(null); d.retry(); toast('Listing deleted.'); focusSoon(nextId ? `[data-edit="${nextId}"] button` : '#addlisting .row') } }}>Delete for good</Btn>
              : <Btn kind="secondary" aria-label={`Delete ${i.title}`} onClick={() => { setConfirmDel(i.id); focusSoon(`[data-keep="${i.id}"] button`) }}>Delete</Btn>}</div>
          {confirmDel === i.id && <p className="t-small" role="alert">Delete {i.title} for good? It can’t be undone. Choose Delete for good, or Keep it.</p>}
          {confirmDel === i.id && <span data-keep={i.id} style={{ display: 'contents' }}><Btn kind="link" onClick={() => { setConfirmDel(null); focusSoon(`[data-edit="${i.id}"] button`) }}>Keep it</Btn></span>}
        </div>)}
        {adding && !editing ? form : !adding ? <span id="addlisting" style={{ display: 'contents' }}><Row icon="plus" title="Add a listing" onClick={() => setAdding(true)} /></span> : null}
        <Btn kind="link" to="/start">Use LuvBank for yourself too</Btn>
        <VenueReceipts sellerId={s.id} />
      </Body>
    </Screen>
  )
}
