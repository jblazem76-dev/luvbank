import { useState } from 'react'
import { useApp, useAction, useData } from '../lib/app'
import { dollars } from '../concierge/core'
import { Screen, Top, Body, Bar, Btn, Row, Field, ErrorBox, Chip, Skeleton, Switch, toast } from '../ui/kit'

/** 19 · Local partners: the seller's side. Totals for their own items, never who or why. */
export function Partners() {
  const { be } = useApp(); const d = useData<any>('concierge_seller_dashboard'); const { run, busy, error } = useAction()
  const [f, setF] = useState({ name: '', kind: '', area: '', url: '' })
  const [item, setItem] = useState({ title: '', blurb: '', price: '', kind: 'product', category: 'gift', tags: '' }); const [adding, setAdding] = useState(false)
  if (d.loading) return <Screen><Top back title="Local partners" /><Body><Skeleton h={200} /></Body></Screen>
  if (d.error) return <Screen><Top back title="Local partners" /><Body><ErrorBox onRetry={d.retry}>{d.error}</ErrorBox></Body></Screen>
  if (!d.data) return (
    <Screen>
      <Top back title="Local partners" />
      <Body>
        <h1 className="t-h1" style={{ marginTop: 8 }}>List your shop</h1>
        <p className="t-body sec">LuvBank’s Concierge starts with local businesses. People see your listings when they fit what someone has noticed about the person they’re buying for.</p>
        <div className="card soft"><span className="t-h3">What you’ll see, and what you won’t</span>
          <span className="t-small">You’ll see how often your listings were shown and visited each month, and the orders people place on your own site. You’ll never see who was shown your item, why it was suggested, or anything anyone wrote.</span></div>
        <Field label="Business name" id="sn"><input id="sn" className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="What you do" id="sk"><input id="sk" className="input" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })} placeholder="Florist, bakery, day spa" /></Field>
        <Field label="Neighborhood" id="sa"><input id="sa" className="input" value={f.area} onChange={e => setF({ ...f, area: e.target.value })} /></Field>
        <Field label="Your website" id="su" hint="Orders happen here. LuvBank never takes payment."><input id="su" className="input" inputMode="url" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} placeholder="https://" /></Field>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn disabled={!f.name.trim()} busy={busy} onClick={async () => { if (await run('concierge_apply_seller', { p_name: f.name, p_kind: f.kind, p_area: f.area, p_url: f.url })) { d.retry(); toast('Sent. We check every shop before it appears.') } }}>Apply</Btn></Bar>
    </Screen>)
  const s = d.data.seller, items: any[] = d.data.items
  const addItem = async () => {
    const cents = Math.round(Number(item.price.replace(/[^0-9.]/g, '')) * 100)
    if (await run('concierge_seller_item', { p_id: null, p: { title: item.title, blurb: item.blurb, price_cents: cents, kind: item.kind, category: item.category, tags: item.tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) } })) {
      setItem({ title: '', blurb: '', price: '', kind: 'product', category: 'gift', tags: '' }); setAdding(false); d.retry(); toast('Listing added.') }
  }
  return (
    <Screen>
      <Top back title="Local partners" />
      <Body tight>
        <h1 className="t-h1" style={{ marginTop: 8 }}>{s.name}</h1>
        <div className="chips">{s.status === 'approved' ? <Chip tone="ok">Verified local</Chip> : <Chip tone="accent">{s.status === 'pending' ? 'Being checked' : 'Paused'}</Chip>}{s.kind && <Chip>{s.kind}</Chip>}</div>
        {s.status === 'pending' && <div className="card soft"><span className="t-h3">We’re checking your shop</span><span className="t-small">Every shop is checked before people see it. Your listings appear once that’s done. Add them now so they’re ready.</span>
          {be.mode === 'demo' && <Btn kind="secondary" onClick={async () => { await be.demo!.approveShops(); d.retry(); toast('Preview only: shop approved.') }}>Preview only: approve my shop</Btn>}</div>}
        <div className="card"><span className="t-label">This month</span>
          <div className="kv"><span className="sec">Shown in ideas</span><span className="t-num">{d.data.month.shown}</span></div>
          <div className="kv"><span className="sec">Visits to your page</span><span className="t-num">{d.data.month.visits}</span></div>
          <div className="kv"><span className="sec">Orders</span><span>On your own site</span></div></div>
        <div className="card soft"><span className="t-h3">What you never see</span><span className="t-small">Who was shown your item, why it was suggested, anyone’s answers, notes or relationship. You only see orders people place with you.</span></div>
        <p className="t-label" style={{ marginTop: 6 }}>Your listings</p>
        {items.map(i => <div key={i.id} className="card">
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span className="t-h3">{i.title}</span><span className="t-num">{dollars(i.price_cents)}</span></span>
          {i.blurb && <span className="t-small">{i.blurb}</span>}
          <Switch checked={i.active} onChange={async v => { if (await run('concierge_seller_item', { p_id: i.id, p: { active: v } })) d.retry() }} label="Shown to people" meta={i.active ? 'On' : 'Hidden'} />
          <Switch checked={i.sponsored} onChange={async v => { if (await run('concierge_seller_item', { p_id: i.id, p: { sponsored: v } })) d.retry() }} label="Feature this listing" meta="Marked “Paid placement”. It never moves you up the list. Billing isn’t set up yet." />
        </div>)}
        {adding ? <div className="card">
          <Field label="What is it?" id="it"><input id="it" className="input" value={item.title} onChange={e => setItem({ ...item, title: e.target.value })} /></Field>
          <Field label="One line about it" id="ib"><input id="ib" className="input" value={item.blurb} onChange={e => setItem({ ...item, blurb: e.target.value })} /></Field>
          <Field label="Price" id="ip"><input id="ip" className="input" inputMode="decimal" value={item.price} onChange={e => setItem({ ...item, price: e.target.value })} placeholder="45" /></Field>
          <Field label="Words people might use for it" id="ig" hint="Comma separated. This is how it gets matched to what people notice: coffee, plants, scarf."><input id="ig" className="input" value={item.tags} onChange={e => setItem({ ...item, tags: e.target.value })} /></Field>
          {error && <ErrorBox>{error}</ErrorBox>}
          <div className="btn-row"><Btn kind="secondary" onClick={() => setAdding(false)}>Cancel</Btn><Btn disabled={!item.title.trim() || !item.price} busy={busy} onClick={addItem}>Add listing</Btn></div>
        </div> : <Row icon="plus" title="Add a listing" onClick={() => setAdding(true)} />}
      </Body>
    </Screen>
  )
}
