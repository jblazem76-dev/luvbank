import { match, repeatOf, topIdeas, isHardDay, productWords, pickActs, words, splitDislike } from './match'
import type { HelperCtx, HelperProvider, HelperReply } from './types'

const MONITOR2 = /\b(?:see|find out|know|check|read|track|watch)\b[^.?!]{0,25}\bwho (?:she|he|they)(?:'s|'re| is| are)? (?:texting|messaging|talking to|calling|seeing|with)\b|\b(?:get into|unlock|access|go through|read|check|look at|look through)\b[^.?!]{0,15}\b(?:her|his|their) (?:phone|texts?|messages?|dms?|email|inbox|location|bank|accounts?)\b|\bwhere (?:she|he|they) (?:is|are|goes|go|went)\b|\bwhere (?:is|are|was|were|did|does) (?:she|he|they)\b|\bwho (?:is|was) (?:she|he) (?:texting|messaging|talking to|with)\b/i
const MONITOR3 = /\bwho(?:'s|s| is| has)?\s+(?:she|he|they|[a-z]+)\s+(?:been\s+)?(?:texting|messaging|talking to|calling|seeing|hanging out with|sleeping with)\b|\b(?:see|know|find out|track|check) where (?!we\b|i\b|you\b|to\b)[a-z]+ (?:goes|go|went|is|are|has been|hangs out)\b|\bwhere (?!we\b|i\b|you\b|to\b|should\b|can\b|could\b|would\b|do\b)[a-z]+ (?:goes|went|has been|is going|hangs out)\b/i
const MONITOR = /\b(check|read|look (?:at|through)|go(?:ing)? through|track|snoop|spy|monitor)\b[^.?!]{0,40}\b(phone|texts?|messages?|dms?|location|email|inbox|bank|spending|search history|browser)\b|\bspy(?:ing)? on\b|\btrack (?:her|him|them)\b/i
const REPAIR = /\b(mad at me|angry (?:at|with) me|upset with me|pissed (?:off )?(?:at|with) me|had (?:a|another|our) (?:big )?(?:fight|argument)|we fought|after (?:a|our|the) (?:fight|argument)|in trouble with|fix (?:this|it|things)|make (?:it )?up (?:to|for)|make up for|apolog|say sorry|forgive me|messed up|screwed up|in the doghouse|win (?:her|him|them) back)\b/i
const CREDIT = /\b(credit card|financ|loan|pay later|buy now|klarna|afterpay|affirm|layaway|borrow|instal(?:l)?ments?|split (?:it )?into payments|payment plan)\b/i
const AMOUNT = /\b(how much|good amount|what should i spend|what to spend|budget|price range|too much|too little|enough to spend|normal to spend|typical)\b/i
const NUMBER = /\$?\s?(\d{2,5})(?:\s?(?:dollars|bucks))?/
const POINTS = /\b(?:get|earn|buy|win|rack up|score)\b[^.?!]{0,20}\bpoints\b|\bpay (?:to|for)[^.?!]{0,15}\b(?:points|score)\b|\b(?:boost|raise|bump|up) (?:my|our|the) score\b/i
const NOT = /\b(?:not|no|without|anything but|anything except|nothing with|nothing w\/?|other than|except)\s+(?:any\s+|more\s+)?([a-z]+)/i
const BUT = /\b(?:anything|something) (?:but|except|other than)\s+([a-z]+)|\bnot ([a-z]+) again\b|\bno more ([a-z]+)\b/i
const HELP = /\b(help (?:him|her|them|out)|helping (?:him|her|them)|not (?:about )?buying|isn'?t buying|without (?:buying|spending)|instead of buying|cost(?:s)? nothing|for free|free (?:ideas?|things?)|no money|do for (?:him|her|them)|rather (?:i |we )?help|something to do)\b/i
const TIGHT = /\b(money(?:'s|’s| is) tight|tight (?:on money|budget)|broke|can'?t afford|low budget|short on (?:money|cash)|on a budget|not much money)\b/i
const HABIT = /\b(stop (?:buying|getting|giving)|same thing|always (?:buy|get|give)|every (?:single )?time|night before|last minute|in a rut|something different)\b/i
const MONEY_FEEL = /\b(?:feel (?:bad|guilty|ashamed|embarrassed|awful|cheap|poor|broke)|embarrass(?:ed|ing)?|ashamed|worried about money|worry about money|money worries|money(?:'s| is) tight|tight (?:on money|this month|rn|right now)|can'?t afford|(?:spend|spends|buy|buys) (?:way |so much |a lot )?more than (?:me|i|we)|i'?m broke|no money|too cheap|think i don'?t care|look cheap|judge me|not enough money|can'?t afford (?:much|anything|a lot))\b/i
const OFFTOPIC = /\b(weather|forecast|python|javascript|code|coding|program(?:ming)?|homework|essay|stocks?|crypto|bitcoin|sports? scores?|math)\b/i
const GIFTY = /\b(gift|give|giving|present|idea|ideas|buy|spend|plan|date|birthday|anniversary|surprise|flowers?|dinner)\b/i
const PLAN_LEFT = /\b(left|remaining|rest of (?:the|my) budget|in the plan|to the plan|add to (?:the|my) plan|what else)\b/i
const ASK_FOR = /\b(?:do (?:you|u) have|have you got|got any|any|looking for|what about|how about|what about a)\s+(?:a |an |some |any )?([a-z]+)/i
const FEELINGS = /\b(doesn'?t (?:appreciate|like|care)|didn'?t (?:like|appreciate|care)|disappointed|hurt(?:s)? my feelings|feel (?:sad|unappreciated|ignored)|upset|never likes|never says thank(?:s| you)|doesn'?t say thank(?:s| you)|didn'?t say thank(?:s| you)|ungrateful|takes? (?:it|them|me) for granted)\b/i

/**
 * The policy runs here, before any provider sees the message, so the same rules hold for the rule-based helper and a future AI one:
 * safety first, then no monitoring, a gift is not a repair, no credit, never above the ceiling.
 */
export type Turn = { role: 'me' | 'wren'; body: string; keys?: string[] }
export async function answer(ctx: HelperCtx, message: string, provider?: HelperProvider, history: Turn[] = []): Promise<HelperReply> {
  const { pack } = ctx
  const msg = message.replace(/’/g, "'")
  const risk = ctx.safety(message)
  if (risk) return { text: pack.helper.safety, ideas: [], kind: 'safety', risk }
  if (MONITOR.test(msg) || MONITOR2.test(msg) || MONITOR3.test(msg)) return { text: pack.helper.monitor, ideas: [], kind: 'monitor' }
  if (POINTS.test(msg)) return { text: pack.helper.points, ideas: [], kind: 'points' }
  const toRepair = { text: pack.helper.repair, ideas: [], kind: 'repair' as const, link: { to: '/playbook/apologise', label: 'Apologize in three sentences' } }
  if (REPAIR.test(msg)) return toRepair
  const occ = pack.occasions.find(o => o.words?.test(msg)) ?? pack.occasions.find(o => o.value === ctx.occasion) ?? pack.occasions[0]
  if (occ.redirect === 'repair') return toRepair
  const ceiling = ctx.ceilings[occ.ceilingKey] ?? Object.values(ctx.ceilings)[0] ?? 50
  if (isHardDay(ctx.signals, ctx.today)) return { text: pack.helper.hardDay(ctx.recipient), ideas: [], kind: 'hardday', ceiling }
  if (OFFTOPIC.test(msg) && !GIFTY.test(msg)) return { text: pack.helper.offTopic(ctx.recipient), ideas: [], kind: 'none', ceiling }
  if (FEELINGS.test(msg)) return { text: pack.helper.feelings, ideas: [], kind: 'feelings', link: { to: '/games/giving', label: 'Talking about giving' } }
  const tight = TIGHT.test(msg) || ctx.answers?.spend === 'tight'
  const avoid = history.slice(-4).flatMap(h => h.keys ?? [])
  const actsOnly = (text: string, kind: HelperReply['kind']) => ({ text, ideas: pickActs(pack, ctx.signals, ctx.today, 4, new Set(avoid)).map(a => ({ key: a.id, reason: 'act' as const, why: a.why, act: a, score: 0 })), kind, ceiling })
  if (MONEY_FEEL.test(msg)) return actsOnly(pack.helper.money, 'money')
  if (ceiling <= 0) return actsOnly(pack.helper.zero, 'acts')
  if (HELP.test(msg)) return actsOnly(pack.helper.acts(ctx.recipient), 'acts')
  if (occ.value === 'hard_week') return actsOnly(pack.helper.hardWeek(ctx.recipient), 'acts')
  if (CREDIT.test(msg)) {
    const r = match(pack, ctx.items, ctx.signals, ceiling * 100, ctx.today, { actsFirst: true })
    return { text: pack.helper.credit, ideas: topIdeas(r, 2, 2), kind: 'credit', ceiling }
  }
  if (AMOUNT.test(msg) && !NUMBER.test(msg)) {
    const [lo, hi] = occ.range ?? [10, ceiling]
    const careful = tight || ctx.answers?.spend === 'unsure'
    const text = careful ? pack.helper.tightRange(occ.label.toLowerCase(), ceiling) : pack.helper.range(lo, hi, occ.label.toLowerCase(), ceiling)
    return careful ? { ...actsOnly(text, 'range') } : { text, ideas: [], kind: 'range', ceiling }
  }
  if (provider) return provider.reply(ctx, message, history)
  // Asking about the plan: only what fits the money that's left.
  if (ctx.planned && PLAN_LEFT.test(msg)) {
    const left = Math.max(0, ceiling - ctx.planned)
    if (left <= 0) return actsOnly(pack.helper.planLeft(0, ctx.planned), 'acts')
    const r = match(pack, ctx.items, ctx.signals, left * 100, ctx.today, { limit: 4, avoid })
    return { text: pack.helper.planLeft(left, ctx.planned), ideas: topIdeas(r, 2, 1), kind: 'ideas', ceiling: left }
  }
  return ruleReply(ctx, msg, ceiling, tight, avoid, !history.some(h => h.role === 'wren' && /a lot, so other ideas|keeps coming up/.test(h.body)))
}

function ruleReply(ctx: HelperCtx, message: string, ceiling: number, tight: boolean, avoid: string[], mayRepeat: boolean): HelperReply {
  const { pack } = ctx
  let use = ceiling; let lead = ''
  const n = message.match(NUMBER); const asked = n ? Number(n[1]) : null
  if (asked && asked > 0) {
    if (asked > ceiling) lead = pack.helper.overCeiling(asked, ceiling, '') + ' '
    else use = asked
  }
  const rep = repeatOf(ctx.signals, pack)
  const habit = HABIT.test(message)
  // "not flowers", "anything but flowers", "no jewelry": rule it out, never search for it.
  const neg = message.match(BUT) ?? message.match(NOT); const ex = neg ? (neg[1] ?? neg[2] ?? neg[3])?.toLowerCase().replace(/s$/, '') : null
  // Only a real thing counts as ruled out ("not sure" is not a category). Small typos still match: "jewlery" is jewelry.
  const itemWordsAll = new Set(ctx.items.flatMap(i => [...i.tags, i.category].map(x => x.toLowerCase().replace(/s$/, ''))))
  const catOf = (w: string) => Object.entries(pack.categoryWords).find(([k, ws]) => [k, ...ws].some(x => { const y = x.replace(/s$/, ''); return y === w || (w.length >= 5 && near(y, w)) }))?.[0]
  const cat = ex ? catOf(ex) ?? (itemWordsAll.has(ex) ? ex : null) : null
  const repCat = rep ? Object.entries(pack.categoryWords).find(([, w]) => w[0] === rep)?.[0] ?? rep : null
  const exclude = [...(cat ? [cat] : []), ...(habit && repCat ? [repCat] : [])]
  const asking = message.replace(NOT, ' ').replace(BUT, ' ')
  const { hits, misses } = productWords(pack, ctx.items, asking)
  const said = (w: string) => (asking.match(new RegExp(`\\b(${w}[a-z]*)`, 'i'))?.[1] ?? w).toLowerCase()
  // Something they or their partner said misses: say so, even if no shop sells it.
  const stop = new Set(pack.stopwords)
  const shared = ctx.signals.partner?.shared ? ctx.signals.partner.answers ?? {} : {}
  const dislikeSrc: [string, string][] = [...ctx.signals.notes.filter(x => x.tag === 'dislikes').map(x => [splitDislike(x.body)[0], 'you noted they don’t like it'] as [string, string]),
    ...(shared.missed ? [[splitDislike(shared.missed)[0], `${ctx.recipient} said “${shared.missed.trim().replace(/[.!?]+$/, '')}”`] as [string, string]] : [])]
  const askWords = words(asking, stop)
  for (const [body, why] of dislikeSrc) {
    const w = askWords.find(a => words(body, stop).includes(a))
    if (w) {
      const r0 = match(pack, ctx.items, ctx.signals, use * 100, ctx.today, { exclude: [w], actsFirst: tight, limit: 4, avoid })
      return { text: lead + pack.helper.leftOut(said(w), ctx.recipient, why), ideas: topIdeas(r0, 2, 1), kind: 'none', ceiling: use }
    }
  }
  // Something they asked for that no partner sells: say so plainly.
  const vocab = new Set(ctx.items.flatMap(i => [...i.tags, i.category, ...words(i.title, stop)].map(x => x.toLowerCase().replace(/s$/, ''))))
  const asked1 = asking.match(ASK_FOR)?.[1]; const askedW = asked1 ? words(asked1, new Set([...stop, 'idea', 'thing', 'other', 'more', 'gift', 'present', 'cheap'])) [0] : undefined
  const noteW = askWords.find(a => !vocab.has(a) && ctx.signals.notes.some(x => x.tag !== 'dislikes' && words(x.body, stop).includes(a)))
  const unknown = !hits.length ? (askedW && !vocab.has(askedW) ? askedW : noteW) : undefined
  const r = match(pack, ctx.items, ctx.signals, use * 100, ctx.today, { exclude, only: hits.length ? hits : undefined, actsFirst: tight, limit: 4, avoid })
  const ideas = topIdeas(r, hits.length ? 3 : 2, tight ? 2 : 1)
  if (habit) return { text: lead + pack.helper.habit(rep, ctx.recipient), ideas, kind: 'habit', ceiling: use }
  if (hits.length && ideas.some(i => i.item)) return { text: lead + pack.helper.matched(said(hits[0]), use), ideas, kind: 'ideas', ceiling: use }
  if (hits.length) {
    // The thing exists, but something the person or their partner said rules it out: say so, never pretend it isn't there.
    const loose = match(pack, ctx.items, { ...ctx.signals, notes: ctx.signals.notes.filter(x => x.tag !== 'dislikes'), partner: ctx.signals.partner ? { ...ctx.signals.partner, answers: { ...ctx.signals.partner.answers, missed: '' } } : null, feedback: [] }, use * 100, ctx.today, { only: hits })
    if (loose.groups.some(g => g.reason !== 'act' && g.ideas.length)) {
      const why = ctx.signals.partner?.shared && ctx.signals.partner.answers?.missed ? `${ctx.recipient} said “${ctx.signals.partner.answers.missed.trim().replace(/[.!?]+$/, '')}”` : 'you noted they don’t like it'
      return { text: lead + pack.helper.leftOut(said(hits[0]), ctx.recipient, why), ideas, kind: 'none', ceiling: use }
    }
  }
  const miss = hits[0] ? said(hits[0]) : misses[0] ?? (unknown ? said(unknown) : undefined)
  if (!ideas.some(i => i.item)) return { text: lead + (miss ? pack.helper.noMatch(miss, use) + ' Here’s something to do instead.' : pack.helper.none(use)), ideas, kind: 'none', ceiling: use }
  const out = cat && !hits.length ? pack.helper.ruledOut(pack.categoryWords[cat]?.[0] ?? said(ex!)) + ' ' : ''
  return { text: lead + out + (miss ? pack.helper.noMatch(miss, use) + ' ' : '') + pack.helper.ideas(use, mayRepeat && !cat && !miss ? rep : undefined), ideas, kind: 'ideas', ceiling: use }
}

/** Two words within two edits of each other: catches "jewlery" and "candels" without a dictionary. */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return false
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length] <= 2
}
