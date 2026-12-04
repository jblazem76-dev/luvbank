import { match, repeatOf, topIdeas, isHardDay, productWords, pickActs } from './match'
import type { HelperCtx, HelperProvider, HelperReply } from './types'

const MONITOR2 = /\b(?:see|find out|know|check|read|track|watch)\b[^.?!]{0,25}\bwho (?:she|he|they)(?:'s|'re| is| are)? (?:texting|messaging|talking to|calling|seeing|with)\b|\b(?:get into|unlock|access|go through|read|check|look at|look through)\b[^.?!]{0,15}\b(?:her|his|their) (?:phone|texts?|messages?|dms?|email|inbox|location|bank|accounts?)\b|\bwhere (?:she|he|they) (?:is|are|goes|go|went)\b|\bwhere (?:is|are|was|were|did|does) (?:she|he|they)\b|\bwho (?:is|was) (?:she|he) (?:texting|messaging|talking to|with)\b/i
const MONITOR = /\b(check|read|look (?:at|through)|go(?:ing)? through|track|snoop|spy|monitor)\b[^.?!]{0,40}\b(phone|texts?|messages?|dms?|location|email|inbox|bank|spending|search history|browser)\b|\bspy(?:ing)? on\b|\btrack (?:her|him|them)\b/i
const REPAIR = /\b(fix (?:this|it|things)|make (?:it )?up (?:to|for)|make up for|apolog|say sorry|forgive me|messed up|screwed up|in the doghouse|win (?:her|him|them) back)\b/i
const CREDIT = /\b(credit card|financ|loan|pay later|buy now|klarna|afterpay|affirm|layaway|borrow|in installments|split (?:it )?into payments|payment plan)\b/i
const AMOUNT = /\b(how much|good amount|what should i spend|what to spend|budget|price range|too much|too little|enough to spend|normal to spend|typical)\b/i
const NUMBER = /\$?\s?(\d{2,5})(?:\s?(?:dollars|bucks))?/
const POINTS = /\b(?:get|earn|buy|win|rack up|score)\b[^.?!]{0,20}\bpoints\b|\bpay (?:to|for)[^.?!]{0,15}\b(?:points|score)\b|\b(?:boost|raise|bump|up) (?:my|our|the) score\b/i
const NOT = /\b(?:not|no|without|anything but|anything except|nothing with|other than|except)\s+(?:any\s+|more\s+)?([a-z]+)/i
const BUT = /\b(?:anything|something) (?:but|except|other than)\s+([a-z]+)|\bnot ([a-z]+) again\b|\bno more ([a-z]+)\b/i
const HELP = /\b(help (?:him|her|them|out)|helping (?:him|her|them)|not (?:about )?buying|isn'?t buying|without (?:buying|spending)|instead of buying|cost(?:s)? nothing|for free|free (?:ideas?|things?)|no money|do for (?:him|her|them)|rather (?:i |we )?help|something to do)\b/i
const TIGHT = /\b(money(?:'s|’s| is) tight|tight (?:on money|budget)|broke|can'?t afford|low budget|short on (?:money|cash)|on a budget|not much money)\b/i
const HABIT = /\b(stop (?:buying|getting|giving)|same thing|always (?:buy|get|give)|every (?:single )?time|night before|last minute|in a rut|something different)\b/i
const MONEY_FEEL = /\b(?:feel (?:bad|guilty|ashamed|embarrassed|awful)|too cheap|think i don'?t care|look cheap|judge me|not enough money|can'?t afford (?:much|anything|a lot))\b/i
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
  if (MONITOR.test(msg) || MONITOR2.test(msg)) return { text: pack.helper.monitor, ideas: [], kind: 'monitor' }
  if (POINTS.test(msg)) return { text: pack.helper.points, ideas: [], kind: 'points' }
  const toRepair = { text: pack.helper.repair, ideas: [], kind: 'repair' as const, link: { to: '/playbook/apologise', label: 'Apologize in three sentences' } }
  if (REPAIR.test(msg)) return toRepair
  const occ = pack.occasions.find(o => o.words?.test(msg)) ?? pack.occasions.find(o => o.value === ctx.occasion) ?? pack.occasions[0]
  if (occ.redirect === 'repair') return toRepair
  const ceiling = ctx.ceilings[occ.ceilingKey] ?? Object.values(ctx.ceilings)[0] ?? 50
  if (isHardDay(ctx.signals, ctx.today)) return { text: pack.helper.hardDay(ctx.recipient), ideas: [], kind: 'hardday', ceiling }
  if (FEELINGS.test(msg)) return { text: pack.helper.feelings, ideas: [], kind: 'feelings', link: { to: '/games/giving', label: 'Talking about giving' } }
  const tight = TIGHT.test(msg) || ctx.answers?.spend === 'tight'
  const avoid = history.slice(-4).flatMap(h => h.keys ?? [])
  const actsOnly = (text: string, kind: HelperReply['kind']) => ({ text, ideas: pickActs(pack, ctx.signals, ctx.today, 4, new Set(avoid)).map(a => ({ key: a.id, reason: 'act' as const, why: a.why, act: a, score: 0 })), kind, ceiling })
  if (MONEY_FEEL.test(msg)) return actsOnly(pack.helper.money, 'money')
  if (ceiling <= 0) return actsOnly(pack.helper.zero, 'acts')
  if (HELP.test(msg)) return actsOnly(pack.helper.acts(ctx.recipient), 'acts')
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
  return ruleReply(ctx, msg, ceiling, tight, avoid, !history.some(h => h.role === 'wren' && /keeps coming up/.test(h.body)))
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
  const neg = message.match(NOT) ?? message.match(BUT); const ex = neg ? (neg[1] ?? neg[2] ?? neg[3])?.toLowerCase().replace(/s$/, '') : null
  const cat = ex ? Object.entries(pack.categoryWords).find(([k, w]) => k === ex || w.some(x => x.replace(/s$/, '') === ex))?.[0] ?? ex : null
  const repCat = rep ? Object.entries(pack.categoryWords).find(([, w]) => w[0] === rep)?.[0] ?? rep : null
  const exclude = [...(cat ? [cat] : []), ...(habit && repCat ? [repCat] : [])]
  const asking = message.replace(NOT, ' ').replace(BUT, ' ')
  const { hits, misses } = productWords(pack, ctx.items, asking)
  const said = (w: string) => (asking.match(new RegExp(`\\b(${w}[a-z]*)`, 'i'))?.[1] ?? w).toLowerCase()
  const r = match(pack, ctx.items, ctx.signals, use * 100, ctx.today, { exclude, only: hits.length ? hits : undefined, actsFirst: tight, limit: 4, avoid })
  const ideas = topIdeas(r, hits.length ? 3 : 2, tight ? 2 : 1)
  if (habit) return { text: lead + pack.helper.habit(rep, ctx.recipient), ideas, kind: 'habit', ceiling: use }
  if (hits.length && ideas.some(i => i.item)) return { text: lead + pack.helper.matched(said(hits[0]), use), ideas, kind: 'ideas', ceiling: use }
  if (hits.length) {
    // The thing exists, but something the person or their partner said rules it out: say so, never pretend it isn't there.
    const loose = match(pack, ctx.items, { ...ctx.signals, notes: ctx.signals.notes.filter(x => x.tag !== 'dislikes'), partner: ctx.signals.partner ? { ...ctx.signals.partner, answers: { ...ctx.signals.partner.answers, missed: '' } } : null, feedback: [] }, use * 100, ctx.today, { only: hits })
    if (loose.groups.some(g => g.reason !== 'act' && g.ideas.length)) {
      const why = ctx.signals.partner?.shared && ctx.signals.partner.answers?.missed ? `${ctx.recipient} said “${ctx.signals.partner.answers.missed.trim()}”` : 'you noted they don’t like it'
      return { text: lead + pack.helper.leftOut(said(hits[0]), ctx.recipient, why), ideas, kind: 'none', ceiling: use }
    }
  }
  const miss = hits[0] ? said(hits[0]) : misses[0]
  if (!ideas.some(i => i.item)) return { text: lead + (miss ? pack.helper.noMatch(miss, use) + ' Here’s something to do instead.' : pack.helper.none(use)), ideas, kind: 'none', ceiling: use }
  return { text: lead + (miss ? pack.helper.noMatch(miss, use) + ' ' : '') + pack.helper.ideas(use, mayRepeat && !cat && !miss ? rep : undefined), ideas, kind: 'ideas', ceiling: use }
}
