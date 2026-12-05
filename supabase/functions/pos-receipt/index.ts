// pos-receipt · A venue's register asks for a "Save to LuvBank" code to print on a receipt.
//
// The register sends its venue key (made on the venue's Local partners page) and the dish names.
// It gets back a link to print as a QR code. Only dish names are accepted: prices, card details,
// table numbers and server names are never sent here, and anything that looks like a price is removed.
//
// Request:  POST /functions/v1/pos-receipt
//           header  x-luvbank-key: lbpos_…
//           body    {"items":[{"name":"Fish tacos"},{"name":"Lime pie"}]}
// Response: {"url":"https://luvbank.vercel.app/r/<id>","place":"The Rusty Fork"}
//
// Deploy: Supabase dashboard → Edge Functions → Deploy a new function → Via editor, name it
// "pos-receipt", paste this file, and turn OFF "Verify JWT" (registers don't sign in; the venue
// key is the check). Supabase provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY automatically.
// Optional secret APP_URL (defaults to https://luvbank.vercel.app).

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'x-luvbank-key, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const hits = new Map<string, { n: number; reset: number }>()
function limited(who: string) {
  const now = Date.now(); const h = hits.get(who)
  if (!h || now > h.reset) { hits.set(who, { n: 1, reset: now + 60_000 }); return false }
  h.n += 1; return h.n > 120
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)
  const key = (req.headers.get('x-luvbank-key') ?? '').trim()
  if (!/^lbpos_[0-9a-f]{64}$/.test(key)) return json({ error: 'Missing or malformed venue key.' }, 401)
  if (limited(key.slice(-12))) return json({ error: 'Too many receipts in a minute.' }, 429)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'Send JSON.' }, 400) }
  const items = Array.isArray(body.items) ? body.items.slice(0, 40).map((i: any) => ({ name: String(i?.name ?? '').slice(0, 80) })) : []
  if (!items.length) return json({ error: 'Send at least one dish name.' }, 400)

  const url = Deno.env.get('SUPABASE_URL'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !service) return json({ error: 'Server not configured.' }, 503)
  const r = await fetch(`${url}/rest/v1/rpc/concierge_receipt_from_pos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: service, Authorization: `Bearer ${service}` },
    body: JSON.stringify({ p_key: key, p_items: items }),
  })
  const data = await r.json().catch(() => null)
  if (!r.ok) return json({ error: data?.message ?? 'Couldn’t make a receipt code.' }, r.status === 400 ? 400 : 401)
  const app = (Deno.env.get('APP_URL') ?? 'https://luvbank.vercel.app').replace(/\/$/, '')
  return json({ url: `${app}/r/${data.id}`, place: data.place })
})
