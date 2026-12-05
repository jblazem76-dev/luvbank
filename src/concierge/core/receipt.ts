// Turns the text of a receipt into dish names. Prices, totals, tips, card details, dates and
// addresses are dropped here, before anything is shown or saved.

const SKIP = /\b(sub ?total|total|tax|tip|gratuity|service charge|change|cash|visa|master ?card|amex|discover|debit|credit|card|auth|approval|balance|amount|due|paid|payment|server|cashier|table|guest|guests|check|order ?(?:#|no)|ticket|thank|thanks|welcome|again|survey|www|\.com|tel|phone|receipt|invoice|date|time|merchant|terminal|ref(?:erence)?|signature|customer|copy|items?\s+sold)\b/i
const CONTACT = /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|@/
const CLOCK = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b(?:am|pm)\b/i
const ADDRESS = /^\d+\s+[\w.'’-]+(?:\s+[\w.'’-]+)*\s+(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|pkwy|hwy|ct|suite|ste)\b\.?/i
const MODIFIER = /^(?:\+|-|add\b|extra\b|no\b|sub\b|side of\b|w\/)/i
const PRICE = /[$£€]?\s*-?\d{1,4}(?:[.,]\d{2})\b/g

const letters = (s: string) => (s.match(/[a-z]/gi) ?? []).length
function tidy(s: string) {
  let t = s.replace(PRICE, ' ')
    .replace(/^\s*\d{1,2}\s*(?:x|@)?\s+(?=[a-z])/i, '')   // leading quantity: "2 x", "2 "
    .replace(/\s+\d{1,2}\s*$/, '')                        // trailing quantity column
    .replace(/[*#=_|~]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/^\w/, c => c.toUpperCase())  // "BRISKET PLATE" → "Brisket plate"
  return t
}

export function parseReceipt(text: string): { place: string; items: string[] } {
  const lines = text.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  let place = ''
  const items: string[] = []
  for (const [i, raw] of lines.entries()) {
    if (letters(raw) < 3) continue
    if (!place && i < 4 && !CLOCK.test(raw) && !ADDRESS.test(raw) && !CONTACT.test(raw) && !SKIP.test(raw) && !PRICE.test(raw)) { PRICE.lastIndex = 0; place = tidy(raw); continue }
    PRICE.lastIndex = 0
    if (SKIP.test(raw) || CLOCK.test(raw) || ADDRESS.test(raw) || CONTACT.test(raw)) continue
    const t = tidy(raw)
    if (letters(t) < 3) continue
    if (MODIFIER.test(raw) && items.length) { items[items.length - 1] += ` (${t.replace(MODIFIER, '').trim().toLowerCase()})`; continue }
    if (!items.some(x => x.toLowerCase() === t.toLowerCase())) items.push(t)
    if (items.length >= 30) break
  }
  return { place: place.slice(0, 80), items: items.map(x => x.slice(0, 80)) }
}
