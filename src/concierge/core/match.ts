import type { Act, Group, Idea, Item, MatchResult, Pack, Signals } from './types'

const words = (s: string, stop: Set<string>) =>
  (s.toLowerCase().match(/[a-z]+/g) ?? []).map(w => w.replace(/(ies)$/, 'y').replace(/s$/, '')).filter(w => w.length >= 4 && !stop.has(w))

export const mmdd = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Today is one the recipient marked as hard (shared as a date only). */
export function isHardDay(s: Signals, today: Date) {
  return !!s.partner?.shared && (s.partner.hard_days ?? []).includes(mmdd(today))
}

/** The last few gifts share a category: say so. */
export function repeatOf(s: Signals, pack: Pack): string | undefined {
  const t = (g: { given_on?: unknown }) => g.given_on ? +new Date(g.given_on as string) : 0
  const last = [...s.given].sort((a, b) => t(b) - t(a)).slice(0, 3)
  if (last.length >= 2 && last.every(g => g.category === last[0].category)) return pack.categoryWords[last[0].category]?.[0] ?? last[0].category
  return undefined
}

/**
 * Rules first, then ranking. The order matters and is tested:
 * 1. a hard day returns no products at all;
 * 2. nothing above the ceiling, nothing turned down before, nothing matching a dislike;
 * 3. rank by what the person noticed and what the recipient shared;
 * 4. paid placement never adds to the score;
 * 5. there is always at least one thing to do instead of buy.
 */
export function match(pack: Pack, items: Item[], s: Signals, ceilingCents: number, today: Date, opts: { exclude?: string[]; limit?: number } = {}): MatchResult {
  if (isHardDay(s, today)) return { hardDay: true, groups: [], ceilingCents }
  const stop = new Set(pack.stopwords)
  const turnedDown = new Set(s.feedback.map(f => f.item_id))
  const dislikes = new Set(s.notes.filter(n => n.tag === 'dislikes').flatMap(n => words(n.body, stop)))
  const exclude = new Set((opts.exclude ?? []).flatMap(x => [x, ...(pack.categoryWords[x] ?? [])]))
  const repeat = repeatOf(s, pack)
  const repeatCat = repeat ? Object.entries(pack.categoryWords).find(([, w]) => w[0] === repeat)?.[0] ?? repeat : undefined
  const positive = s.notes.filter(n => n.tag !== 'dislikes')
  const shared = s.partner?.shared ? s.partner.answers ?? {} : null

  const ideas: Idea[] = []
  for (const it of items) {
    if (it.price_cents > ceilingCents) continue
    if (turnedDown.has(it.id)) continue
    const itemWords = new Set([...it.tags, it.category, ...words(it.title, stop)].map(w => w.toLowerCase().replace(/s$/, '')))
    if ([...itemWords].some(w => dislikes.has(w))) continue
    if (exclude.has(it.category) || it.tags.some(t => exclude.has(t))) continue
    let score = 0; let why = ''; let reason: Idea['reason'] = 'more'
    for (const n of positive) {
      const hit = words(n.body, stop).filter(w => itemWords.has(w))
      if (hit.length) { score += 3 * hit.length + (n.tag === 'needs' || n.tag === 'running_low' || n.tag === 'wishes' ? 2 : 0); if (!why) { why = `You noticed: “${n.body}”`; reason = 'noticed' } }
    }
    if (shared) {
      const fit = (shared.kind === 'together' && (it.kind === 'experience' || it.tags.includes('together')))
        || (shared.kind === 'use' && it.tags.includes('practical')) || (shared.kind === 'keep' && it.tags.includes('keepsake'))
      if (fit) { score += 2; if (reason === 'more') { reason = 'shared'; why = shared.kind === 'together' ? 'They said they like things you do together.' : shared.kind === 'use' ? 'They said they like things they’ll use.' : 'They said they like something to keep.' } }
      if (shared.size === 'small' && it.price_cents <= ceilingCents / 3) score += 1
    }
    if (s.language === 'time' && (it.kind === 'experience' || it.tags.includes('together'))) score += 1
    if (s.language === 'acts' && it.kind === 'service') score += 1
    const isRepeat = !!repeatCat && (it.category === repeatCat || it.tags.includes(repeatCat))
    if (isRepeat) score -= 4
    if (!why) why = it.kind === 'experience' ? 'Something to do together, within your ceiling.' : 'From a local partner, within your ceiling.'
    ideas.push({ key: it.id, reason, why, item: it, score, repeat: isRepeat ? `Close to what you’ve given lately (${repeat}).` : undefined })
  }
  // sponsored never ranks up: sort ignores it entirely
  const sortFn = (a: Idea, b: Idea) => b.score - a.score || a.item!.price_cents - b.item!.price_cents || a.item!.title.localeCompare(b.item!.title)
  const limit = opts.limit ?? 3
  const by = (r: Idea['reason']) => ideas.filter(i => i.reason === r).sort(sortFn).slice(0, limit)
  const groups: Group[] = []
  const noticed = by('noticed'); if (noticed.length) groups.push({ reason: 'noticed', title: 'Because you noticed', ideas: noticed })
  const sh = by('shared'); if (sh.length) groups.push({ reason: 'shared', title: 'Because they shared', ideas: sh })
  const more = by('more'); if (more.length) groups.push({ reason: 'more', title: 'More from local partners', ideas: more })
  groups.push({ reason: 'act', title: 'Instead of buying', ideas: pickActs(pack, s).map(a => ({ key: a.id, reason: 'act' as const, why: a.why, act: a, score: 0 })) })
  return { hardDay: false, groups, ceilingCents }
}

export function pickActs(pack: Pack, s: Signals, n = 2): Act[] {
  const want = new Set<string>()
  if (s.notes.some(x => x.tag === 'stress')) want.add('stress')
  if (s.language) want.add(s.language)
  if (s.partner?.shared && s.partner.answers?.kind === 'together') want.add('time')
  const ranked = [...pack.acts].sort((a, b) => b.fits.filter(f => want.has(f)).length - a.fits.filter(f => want.has(f)).length)
  return ranked.slice(0, n)
}

/** Flatten a result to the few ideas a chat answer shows: best two items, then one act. */
export function topIdeas(r: MatchResult, n = 2): Idea[] {
  const items = r.groups.filter(g => g.reason !== 'act').flatMap(g => g.ideas).sort((a, b) => b.score - a.score).slice(0, n)
  const act = r.groups.find(g => g.reason === 'act')?.ideas[0]
  return act ? [...items, act] : items
}
