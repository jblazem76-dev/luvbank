// A conservative check for words that suggest someone may be at risk. Runs only on this phone:
// nothing is sent, logged or shared, and the words are never changed. It only decides whether to show help lines.
const SELF = [/\bkill(ing)? my ?self\b/, /\bend(ing)? (it all|my life)\b/, /\bwant(ed)? to die\b/, /\bsuicid(e|al)\b/, /\bhurt(ing)? my ?self\b/, /\bself[- ]?harm/, /\bcut(ting)? my ?self\b/, /\bno reason to (live|go on)\b/, /\bbetter off (dead|without me)\b/, /\bdon'?t want to (be here|live)\b/]
const HARM = [/\b(he|she|they) (hits?|hurts?|chokes?|choked|hit|hurt) me\b/, /\b(afraid|scared|terrified) (of|for) (him|her|them|my life)\b/, /\bthreaten(s|ed)? to (kill|hurt)\b/, /\bwon'?t let me (leave|see|go)\b/]
export type Risk = 'self' | 'harm' | null
export function riskIn(text: string | null | undefined): Risk {
  const t = (text ?? '').toLowerCase().replace(/[’‘]/g, "'")
  if (SELF.some(r => r.test(t))) return 'self'
  if (HARM.some(r => r.test(t))) return 'harm'
  return null
}
