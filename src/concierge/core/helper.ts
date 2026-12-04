import { match, repeatOf, topIdeas, isHardDay } from './match'
import type { HelperCtx, HelperProvider, HelperReply } from './types'

const MONITOR = /\b(check|read|look (?:at|through)|go(?:ing)? through|track|snoop|spy|monitor)\b[^.?!]{0,40}\b(phone|texts?|messages?|dms?|location|email|inbox|bank|spending|search history|browser)\b|\bspy(?:ing)? on\b|\btrack (?:her|him|them)\b/i
const REPAIR = /\b(fix (?:this|it|things)|make (?:it )?up (?:to|for)|make up for|apolog|say sorry|forgive me|messed up|screwed up|in the doghouse|win (?:her|him|them) back)\b/i
const CREDIT = /\b(credit card|financ|loan|pay later|buy now|klarna|afterpay|affirm|layaway|borrow)\b/i
const AMOUNT = /\b(how much|good amount|what should i spend|what to spend|budget|price range|too much|too little|enough to spend|normal to spend|typical)\b/i
const NUMBER = /\$?\s?(\d{2,5})(?:\s?(?:dollars|bucks))?/
const BUT = /\b(?:anything|something) (?:but|except|other than)\s+([a-z]+)|\bnot ([a-z]+) again\b|\bno more ([a-z]+)\b/i

/**
 * The policy runs here, before any provider sees the message, so the same rules hold for the rule-based helper and a future AI one:
 * safety first, then no monitoring, a gift is not a repair, no credit, never above the ceiling.
 */
export async function answer(ctx: HelperCtx, message: string, provider?: HelperProvider, history: { role: 'me' | 'wren'; body: string }[] = []): Promise<HelperReply> {
  const { pack } = ctx
  const risk = ctx.safety(message)
  if (risk) return { text: pack.helper.safety, ideas: [], kind: 'safety', risk }
  if (MONITOR.test(message)) return { text: pack.helper.monitor, ideas: [], kind: 'monitor' }
  if (REPAIR.test(message)) return { text: pack.helper.repair, ideas: [], kind: 'repair' }
  const occ = pack.occasions.find(o => o.words?.test(message)) ?? pack.occasions.find(o => o.value === ctx.occasion) ?? pack.occasions[0]
  if (occ.redirect === 'repair') return { text: pack.helper.repair, ideas: [], kind: 'repair' }
  const ceiling = ctx.ceilings[occ.ceilingKey] ?? Object.values(ctx.ceilings)[0] ?? 50
  if (CREDIT.test(message)) {
    const r = match(pack, ctx.items, ctx.signals, ceiling * 100, ctx.today)
    return { text: pack.helper.credit, ideas: topIdeas(r), kind: 'credit', ceiling }
  }
  if (AMOUNT.test(message) && !NUMBER.test(message)) {
    const [lo, hi] = occ.range ?? [10, ceiling]
    return { text: pack.helper.range(lo, hi, occ.label.toLowerCase(), ceiling), ideas: [], kind: 'range', ceiling }
  }
  if (provider) return provider.reply(ctx, message, history)
  return ruleReply(ctx, message, ceiling, occ.label.toLowerCase())
}

function ruleReply(ctx: HelperCtx, message: string, ceiling: number, occasion: string): HelperReply {
  const { pack } = ctx
  let use = ceiling; let lead = ''
  const n = message.match(NUMBER); const asked = n ? Number(n[1]) : null
  if (asked && asked > 0) {
    if (asked > ceiling) lead = pack.helper.overCeiling(asked, ceiling, occasion) + ' '
    else use = asked
  }
  const but = message.match(BUT); const exclude = but ? [(but[1] ?? but[2] ?? but[3]).toLowerCase().replace(/s$/, '')] : []
  const cat = exclude.length ? Object.entries(pack.categoryWords).find(([k, w]) => k === exclude[0] || w.some(x => x.replace(/s$/, '') === exclude[0]))?.[0] : undefined
  const r = match(pack, ctx.items, ctx.signals, use * 100, ctx.today, { exclude: cat ? [cat] : exclude })
  if (isHardDay(ctx.signals, ctx.today)) return { text: pack.helper.hardDay(ctx.recipient), ideas: [], kind: 'none', ceiling: use }
  const ideas = topIdeas(r)
  const rep = repeatOf(ctx.signals, pack)
  if (!ideas.some(i => i.item)) return { text: lead + pack.helper.none(use), ideas, kind: 'none', ceiling: use }
  return { text: lead + pack.helper.ideas(use, rep), ideas, kind: 'ideas', ceiling: use }
}
