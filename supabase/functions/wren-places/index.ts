// wren-places · Real places for Ask Wren, from Google Places (New).
//
// The Google key stays here on the server (Supabase secret GOOGLE_PLACES_KEY). The app never sees it.
// Only signed-in people can call this (Supabase checks their sign-in before this code runs).
// What goes to Google: the kind of place and the town or zip the person typed. Never a name,
// a note, or anything about their partner.
//
// Deploy: Supabase dashboard → Edge Functions → Deploy a new function → Via editor,
// name it "wren-places", paste this file, Deploy. Keep "Verify JWT" on.

const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.priceLevel', 'places.rating',
  'places.userRatingCount', 'places.googleMapsUri', 'places.websiteUri', 'places.primaryTypeDisplayName',
  'places.currentOpeningHours.openNow', 'places.photos',
].join(',')

const PRICES = ['PRICE_LEVEL_INEXPENSIVE', 'PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_EXPENSIVE', 'PRICE_LEVEL_VERY_EXPENSIVE']
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// A light limit per person, so one account can't run up the bill.
const hits = new Map<string, { n: number; reset: number }>()
function limited(who: string) {
  const now = Date.now(); const h = hits.get(who)
  if (!h || now > h.reset) { hits.set(who, { n: 1, reset: now + 60_000 }); return false }
  h.n += 1; return h.n > 12
}
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max)

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)
  const key = Deno.env.get('GOOGLE_PLACES_KEY')
  if (!key) return json({ error: 'Places aren’t set up yet.' }, 503)

  const auth = req.headers.get('authorization') ?? ''
  const who = auth.slice(-24) || 'anon'
  if (limited(who)) return json({ error: 'That’s a lot of searches in a minute. Try again shortly.' }, 429)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'Send JSON.' }, 400) }

  // One photo for a card, asked for only when the card is on screen. Google bills each one,
  // so the app asks once per place per session. Returns a short-lived image address, never the key.
  if (typeof body.photo === 'string') {
    const name = clean(body.photo, 400)
    if (!/^places\/[^/\s]+\/photos\/[^/\s]+$/.test(name)) return json({ error: 'That isn’t a photo.' }, 400)
    const m = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=800&skipHttpRedirect=true&key=${encodeURIComponent(key)}`)
    if (!m.ok) { const why = (await m.text()).slice(0, 300); console.error('photo', m.status, why); return json({ uri: null, why: `Google said ${m.status}` }) }
    const d = await m.json()
    return json({ uri: typeof d.photoUri === 'string' ? d.photoUri : null })
  }
  const query = clean(body.query, 80), area = clean(body.area, 80)
  if (!query || !area) return json({ error: 'Say what kind of place, and where.' }, 400)
  const maxPrice = Math.max(1, Math.min(4, Number(body.maxPrice) || 4))
  const openNow = body.openNow === true

  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
    // Only filter by price when there's a limit: Google leaves out places with no price listed when you filter.
    body: JSON.stringify({ textQuery: `${query} in ${area}`, maxResultCount: 5, ...(maxPrice < 4 ? { priceLevels: PRICES.slice(0, maxPrice) } : {}), openNow, languageCode: 'en' }),
  })
  if (!r.ok) { console.error('places', r.status, (await r.text()).slice(0, 300)); return json({ error: 'Google didn’t answer just now. Nothing was saved.' }, 502) }
  const data = await r.json()
  const places = (data.places ?? []).map((p: any) => ({
    id: p.id, name: p.displayName?.text ?? '', address: p.formattedAddress ?? '', kind: p.primaryTypeDisplayName?.text ?? '',
    price: p.priceLevel ? PRICES.indexOf(p.priceLevel) + 1 || null : null, rating: p.rating ?? null, ratings: p.userRatingCount ?? null,
    open: p.currentOpeningHours?.openNow ?? null, maps: p.googleMapsUri ?? '', web: p.websiteUri ?? '',
    photo: p.photos?.[0]?.name ? { name: p.photos[0].name, by: (p.photos[0].authorAttributions ?? []).map((a: any) => a.displayName).filter(Boolean).join(', ') } : null,
  })).filter((p: any) => p.name)
  return json({ places })
})
