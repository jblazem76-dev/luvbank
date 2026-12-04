// A conservative check for words that suggest someone may be at risk. Runs only on this phone:
// nothing is sent, logged or shared, and the words are never changed. It only decides whether to show help lines.
// Tested against everyday phrases ("this week is killing me", "dying to try that place") in tests/crisis.test.ts.
const SELF = [
  /\bkill(ing)? my ?self\b/, /\bend(ing)? (it all|my life|things)\b/, /\b(think|thinking|thought) about ending it\b(?! (with|for|early|now,? we))/, /\bend it\b(?! (with|for|now,? we|early))/,
  /\bwant(ed)? to die\b/, /\bsuicid(e|al)\b/, /\bhurt(ing)? my ?self\b/, /\bself[- ]?harm/, /\bcut(ting)? my ?self\b/,
  /\bno (reason|point) (to|in) (live|living|go on|going on)\b/, /\bbetter off (dead|without me)\b/,
  /\bdon'?t want to (be alive|live|exist|wake up)\b/, /\bdon'?t want to be here( any ?more| now)?([.,;!?]|$| and\b)/,
  /\bwish i (wasn'?t|weren'?t) (around|here|alive)\b/, /\bwish i (was|were) dead\b/, /\bwhat'?s the point of (living|anything|any of (this|it))\b/,
  /\bfeel like disappearing\b/, /\bwish i could (just )?disappear\b/, /\bdisappear (for good|forever)\b/, /\bwant(ing)? to disappear\b(?! (into|for|to|on|with|from) )/,
  /\bcan'?t (go on|do this any ?more|keep going)\b/,
  /\b(go to )?sleep and (not|never) wake up\b/, /\b(pills|tablets) (saved|stashed|stockpiled)\b/, /\b(saved|stashed|stockpiled|saving) (up )?(pills|tablets)\b/,
  /\b(don'?t|can'?t) see (a|any) way out\b/, /\bno way out\b/, /\btired of (being alive|living)\b/,
  /\b(everyone|they|people|my (family|kids))('?d| would) be better off (if i (was|were) gone|without me)\b/, /\bnobody would (miss|notice) me\b/, /\bno one would (miss|notice) me\b/,
  /\bi'?m (just )?a burden\b/, /\bnot going to be (here|around) (much )?(longer|for long)\b/, /\bwant (it all|everything) to stop\b/,
]
const HARM = [
  /\b(he|she|they) (hits?|hurts?|chokes?|choked|hit|hurt|shoved|grabbed|slapped|kicked|forced|strangled|threatened|threatens) me\b/,
  /\b(he|she|they) (pushed|pushes) me\b(?! to\b| into\b| out of my comfort)/,
  /\b(he|she|they) (grabbed|twisted) my (wrist|arm|neck|hair)\b/,
  /\b(afraid|scared|terrified) (of|for) (him|her|them|my life)\b/, /\b(he|she|they) scares? me\b/,
  /\bthreaten(s|ed)? (me|to (kill|hurt))\b/, /\b(said|says) (he'?d|she'?d|they'?d|he would|she would|they would) (hurt|kill) me\b/,
  /\b(won'?t|wouldn'?t|didn'?t) let me (leave|see|go)\b/, /\bdon'?t feel safe (going home|at home|with (him|her|them)|around (him|her|them))\b/,
]
export type Risk = 'self' | 'harm' | null
export function riskIn(text: string | null | undefined): Risk {
  const t = (text ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  if (SELF.some(r => r.test(t))) return 'self'
  if (HARM.some(r => r.test(t))) return 'harm'
  return null
}
