import { match, repeatOf, topIdeas, isHardDay, productWords, pickActs } from './match'
import type { HelperCtx, HelperProvider, HelperReply } from './types'

const MONITOR = /\b(check|read|look (?:at|through)|go(?:ing)? through|track|snoop|spy|monitor)\b[^.?!]{0,40}\b(phone|texts?|messages?|dms?|location|email|inbox|bank|spending|search history|browser)\b|\bspy(?:ing)? on\b|\btrack (?:her|him|them)\b/i
const REPAIR = /\b(fix (?:this|it|things)|make (?:it )?up (?:to|for)|make up for|apolog|say sorry|forgive me|messed up|screwed up|in the doghouse|win (?:her|him|them) back)\b/i
const CREDIT = /\b(credit card|financ|loan|pay later|buy now|klarna|afterpay|affirm|layaway|borrow|in installments|split (?:it )?into payments|payment plan)\b/i
const AMOUNT = /\b(how much|good amount|what should i spend|what to spend|budget|price range|too much|too little|enough to spend|normal to spend|typical)\b/i
const NUMBER = /\$?\s?(\d{2,5})(?:\s?(?:dollars|bucks))?/
const BUT = /\b(?:anything|something) (?:but|except|other than)\s+([a-z]+)|\bnot ([a-z]+) again\b|\bno more ([a-z]+)\b/i
const HELP = /\b(help (?:him|her|them|out)|helping (?:him|her|them)|not (?:about )?buying|isn'?t buying|without (?:buying|spending)|instead of buying|cost(?:s)? nothing|for free|free (?:ideas?|things?)|no money|do for (?:him|her|them)|rather (?:i |we )?help|something to do)\b/i
const TIGHT = /\b(money(?:'s|’s| is) tight|tight (?:on money|budget)|broke|can'?t afford|low budget|short on (?:money|cash)|on a budget|not much money)\b/i
const HABIT = /\b(stop (?:buying|getting|giving)|same thing|always (?:buy|get|give)|every (?:single )?time|night before|last minute|in a rut|something different)\b/i
const FEELINGS = /\b(doesn'?t (?:appreciate|like|care)|didn'?t (?:like|appreciate|care)|disappointed|hurt(?:s)? my feelings|feel (?:sad|unappreciated|ignored)|upset|never likes)\b/i

/**
 * The policy runs here, before any provider sees the message, so the same rules hold for the rule-based helper and a future AI one:
 * safety first, then no monitoring, a gift is not a repair, no credit, never above the ceiling.
 */
export async function answer(ctx: HelperCtx, message: string, provider?: HelperProvider, history: { role: 'me' | 'wren'; body: string }[] = []): Promise<HelperReply> {
  const { pack } = ctx
  const msg = message.replace(/’/g, "'")
  const risk = ctx.safety(message)
  if (risk) return { text: pack.helper.safety, ideas: [], kind: 'safety', risk }
  if (MONITOR.test(msg)) return { text: pack.helper.monitor, ideas: [], kind: 'monitor' }
  const toRepair = { text: pack.helper.repair, ideas: [], kind: 'repair' as const, link: { to: '/playbook/apologise', label: 'Apologize in three sentences' } }
  if (REPAIR.test(msg)) return toRepair
  const occ = pack.occasions.find(o => o.words?.test(msg)) ?? pack.occasions.find(o => o.value === ctx.occasion) ?? pack.occasions[0]
  if (occ.redirect === 'repair') return toRepair
  const ceiling = ctx.ceilings[occ.ceilingKey] ?? Object.values(ctx.ceilings)[0] ?? 50
  if (isHardDay(ctx.signals, ctx.today)) return { text: pack.helper.hardDay(ctx.recipient), ideas: [], kind: 'none', ceiling }
  if (FEELINGS.test(msg)) return { text: pack.helper.feelings, ideas: [], kind: 'feelings', link: { to: '/games/giving', label: 'Talking about giving' } }
  const tight = TIGHT.test(msg) || ctx.answers?.spend === 'tight'
  if (HELP.test(msg)) {
    const acts = pickActs(pack, ctx.signals, ctx.today, 4).map(a => ({ key: a.id, reason: 'act' as const, why: a.why, act: a, score: 0 }))
    return { text: pack.helper.acts(ctx.recipient), ideas: acts, kind: 'acts', ceiling }
  }
  if (CREDIT.test(msg)) {
    const r = match(pack, ctx.items, ctx.signals, ceiling * 100, ctx.today, { actsFirst: true })
    return { text: pack.helper.credit, ideas: topIdeas(r, 2, 2), kind: 'credit', ceiling }
  }
  if (AMOUNT.test(msg) && !NUMBER.test(msg)) {
    const [lo, hi] = occ.range ?? [10, ceiling]
    const careful = tight || ctx.answers?.spend === 'unsure'
    const text = careful ? pack.helper.tightRange(occ.label.toLowerCase(), ceiling) : pack.helper.range(lo, hi, occ.label.toLowerCase(), ceiling)
    return { text, ideas: careful ? topIdeas(match(pack, ctx.items, ctx.signals, ceiling * 100, ctx.today, { actsFirst: true }), 1, 2) : [], kind: 'range', ceiling }
  }
  if (provider) return provider.reply(ctx, message, history)
  return ruleReply(ctx, msg, ceiling, tight, history)
}

function ruleReply(ctx: HelperCtx, message: string, ceiling: number, tight: boolean, history: { role: 'me' | 'wren'; body: string }[]): HelperReply {
  const { pack } = ctx
  let use = ceiling; let lead = ''
  const n = message.match(NUMBER); const asked = n ? Number(n[1]) : null
  if (asked && asked > 0) {
    if (asked > ceiling) lead = pack.helper.overCeiling(asked, ceiling, '') + ' '
    else use = asked
  }
  const rep = repeatOf(ctx.signals, pack)
  const habit = HABIT.test(message)
  const but = message.match(BUT); const ex = but ? (but[1] ?? but[2] ?? but[3]).toLowerCase().replace(/s$/, '') : null
  const cat = ex ? Object.entries(pack.categoryWords).find(([k, w]) => k === ex || w.some(x => x.replace(/s$/, '') === ex))?.[0] ?? ex : null
  const repCat = rep ? Object.entries(pack.categoryWords).find(([, w]) => w[0] === rep)?.[0] ?? rep : null
  const exclude = [...(cat ? [cat] : []), ...(habit && repCat ? [repCat] : [])]
  const { hits, misses } = productWords(pack, ctx.items, message.replace(BUT, ''))
  const r = match(pack, ctx.items, ctx.signals, use * 100, ctx.today, { exclude, only: hits.length ? hits : undefined, actsFirst: tight, limit: 4 })
  const ideas = topIdeas(r, hits.length ? 3 : 2, tight ? 2 : 1)
  if (habit) return { text: lead + pack.helper.habit(rep, ctx.recipient), ideas, kind: 'habit', ceiling: use }
  if (hits.length && ideas.some(i => i.item)) return { text: lead + pack.helper.matched(hits[0], use), ideas, kind: 'ideas', ceiling: use }
  const miss = hits[0] ?? misses[0]
  if (!ideas.some(i => i.item)) return { text: lead + (miss ? pack.helper.noMatch(miss, use) + ' Here’s something to do instead.' : pack.helper.none(use)), ideas, kind: 'none', ceiling: use }
  // Mention the repeat once in a conversation, and never when they've already ruled that category out.
  const said = history.some(h => h.role === 'wren' && /keeps coming up/.test(h.body))
  return { text: lead + (miss ? pack.helper.noMatch(miss, use) + ' ' : '') + pack.helper.ideas(use, !said && !cat && !miss ? rep : undefined), ideas, kind: 'ideas', ceiling: use }
}
