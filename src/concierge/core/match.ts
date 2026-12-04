import type { Act, Group, Idea, Item, MatchResult, Pack, Signals } from './types'

export const norm = (w: string) => w.toLowerCase().replace(/(ies)$/, 'y').replace(/(es)$/, 'e').replace(/s$/, '')
export const words = (s: string, stop: Set<string>) =>
  (s.toLowerCase().match(/[a-z]+/g) ?? []).map(norm).filter(w => w.length >= 4 && !stop.has(w))

export const mmdd = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The recipient shared that today is hard. The giver's side only ever learns "today", never the list of dates. */
export function isHardDay(s: Signals, _today?: Date) {
  return !!s.partner?.shared && !!s.partner.hard_today
}

/** A dislike note often carries a wish: "she'd rather we do something together". Only the part before the turn is a dislike. */
export function splitDislike(body: string): [string, string] {
  const m = body.match(/\b(rather|prefer|prefers|instead|but|would love|wants|loves)\b/i)
  return m ? [body.slice(0, m.index), body.slice(m.index!)] : [body, '']
}

/** The last few gifts share a category, or the giver told us what they usually give. */
export function repeatOf(s: Signals, pack: Pack): string | undefined {
  const t = (g: { given_on?: unknown }) => g.given_on ? +new Date(g.given_on as string) : 0
  const last = [...s.given].sort((a, b) => t(b) - t(a)).slice(0, 3)
  // What the person told us comes first; their recent history only when they haven't said.
  const cat = s.usual ?? (last.length >= 2 && last.every(g => g.category === last[0].category) ? last[0].category : undefined)
  return cat ? pack.categoryWords[cat]?.[0] ?? cat : undefined
}
const repeatCategory = (s: Signals, pack: Pack) => { const r = repeatOf(s, pack); return r ? Object.entries(pack.categoryWords).find(([, w]) => w[0] === r)?.[0] ?? r : undefined }

/** Stable per-day rotation, so equal ideas take turns and a new shop isn't always last. */
const spin = (id: string, day: string) => { let h = 2166136261; for (const c of id + day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

const itemWords = (it: Item) => new Set([...it.tags, it.category].map(norm))

/**
 * Rules first, then ranking. The order matters and is tested:
 * 1. a hard day returns no products at all;
 * 2. nothing above the ceiling, nothing turned down, nothing at or above a price the person called too much, nothing matching a dislike;
 * 3. rank by what the person noticed and what the recipient shared (matched on the seller's own tags, never on title words);
 * 4. paid placement never adds to the score;
 * 5. there is always something to do instead of buy.
 */
export function match(pack: Pack, items: Item[], s: Signals, ceilingCents: number, today: Date,
  opts: { exclude?: string[]; limit?: number; only?: string[]; actsFirst?: boolean; acts?: number; avoid?: string[] } = {}): MatchResult {
  if (isHardDay(s, today)) return { hardDay: true, groups: [], ceilingCents }
  const stop = new Set(pack.stopwords); const generic = new Set(pack.genericTags.map(norm))
  const turnedDown = new Set(s.feedback.map(f => f.item_id))
  const tooMuch = Math.min(...s.feedback.filter(f => f.reason === 'price').map(f => items.find(i => i.id === f.item_id)?.price_cents ?? Infinity))
  const shared = s.partner?.shared ? s.partner.answers ?? {} : null
  const dislikeText = [...s.notes.filter(n => n.tag === 'dislikes').map(n => splitDislike(n.body)[0]), shared?.missed ? splitDislike(shared.missed)[0] : '']
  const dislikes = new Set(dislikeText.flatMap(t => words(t, stop)).filter(w => !generic.has(w)))
  const positive = [...s.notes.filter(n => n.tag !== 'dislikes'),
    ...s.notes.filter(n => n.tag === 'dislikes').map(n => ({ ...n, body: splitDislike(n.body)[1], tag: 'likes' })).filter(n => n.body),
    ...(shared?.meant ? [{ body: shared.meant, tag: 'likes', shared: true }] : [])]
  const exclude = new Set((opts.exclude ?? []).flatMap(x => [x, ...(pack.categoryWords[x] ?? [])]).map(norm))
  const only = opts.only ? new Set(opts.only.map(norm)) : null
  const avoid = new Set(opts.avoid ?? [])
  const repeat = repeatOf(s, pack); const repeatCat = repeatCategory(s, pack)
  const day = today.toISOString().slice(0, 10)

  const ideas: Idea[] = []
  for (const it of items) {
    if (it.price_cents > ceilingCents || it.price_cents >= tooMuch) continue
    if (turnedDown.has(it.id)) continue
    const iw = itemWords(it)
    if ([...iw].some(w => dislikes.has(w) && !generic.has(w))) continue
    if ([...iw].some(w => exclude.has(w))) continue
    if (only && ![...iw, ...words(it.title, stop)].some(w => only.has(w))) continue
    let score = 0; let why = ''; let reason: Idea['reason'] = 'more'
    for (const n of positive) {
      const hit = words(n.body, stop).filter(w => iw.has(w))
      if (hit.length) {
        score += 3 * hit.length + (n.tag === 'needs' || n.tag === 'running_low' || n.tag === 'wishes' ? 2 : 0)
        if (!why) { why = (n as any).shared ? 'They told you a gift like this meant a lot.' : `You noticed: “${n.body.trim()}”`; reason = (n as any).shared ? 'shared' : 'noticed' }
      }
    }
    if (shared) {
      const fit = (shared.kind === 'together' && (it.kind === 'experience' || iw.has('together')))
        || (shared.kind === 'use' && iw.has('practical')) || (shared.kind === 'keep' && iw.has('keepsake'))
      if (fit) { score += 2; if (reason === 'more') { reason = 'shared'; why = shared.kind === 'together' ? 'They said they like things you do together.' : shared.kind === 'use' ? 'They said they like things they’ll use.' : 'They said they like something to keep.' } }
      if (shared.size === 'small' && it.price_cents <= ceilingCents / 3) score += 1
    }
    if (s.language === 'time' && (it.kind === 'experience' || iw.has('together'))) score += 1
    if (s.language === 'acts' && it.kind === 'service') score += 1
    const isRepeat = !!repeatCat && (it.category === repeatCat || iw.has(norm(repeatCat)))
    if (isRepeat) score -= 4
    if (avoid.has(it.id)) score -= 8 // shown in the last answers: give something else a turn
    if (!why) why = it.kind === 'experience' ? 'Something to do together, from a local partner.' : it.kind === 'service' ? 'Help from a local partner.' : 'From a local partner.'
    ideas.push({ key: it.id, reason, why, item: it, score, repeat: isRepeat ? `Close to what you usually give (${repeat}).` : undefined })
  }
  // Paid placement never ranks up: the sort ignores it. Ties take turns by day instead of always favouring the cheapest.
  const sortFn = (a: Idea, b: Idea) => b.score - a.score || spin(a.key, day) - spin(b.key, day)
  const limit = opts.limit ?? 3
  const by = (r: Idea['reason']) => ideas.filter(i => i.reason === r).sort(sortFn).slice(0, limit)
  const groups: Group[] = []
  const acts: Group = { reason: 'act', title: 'Instead of buying', ideas: pickActs(pack, s, today, opts.acts ?? 3, avoid).map(a => ({ key: a.id, reason: 'act' as const, why: a.why, act: a, score: 0 })) }
  if (opts.actsFirst) groups.push(acts)
  const noticed = by('noticed'); if (noticed.length) groups.push({ reason: 'noticed', title: 'Because you noticed', ideas: noticed })
  const sh = by('shared'); if (sh.length) groups.push({ reason: 'shared', title: 'Because they shared', ideas: sh })
  const more = by('more'); if (more.length) groups.push({ reason: 'more', title: 'More from local partners', ideas: more })
  if (!opts.actsFirst) groups.push(acts)
  return { hardDay: false, groups, ceilingCents }
}

/** Things to do instead of buy: the ones that fit first, then the rest in a weekly rotation so all of them come round. */
export function pickActs(pack: Pack, s: Signals, today: Date = new Date(), n = 3, avoid: Set<string> = new Set()): Act[] {
  const want = new Set<string>()
  if (s.notes.some(x => x.tag === 'stress')) want.add('stress')
  if (s.language) want.add(s.language)
  if (s.partner?.shared && s.partner.answers?.kind === 'together') want.add('time')
  if (s.partner?.shared && s.partner.answers?.kind === 'use') want.add('acts')
  const week = Math.floor(+today / (7 * 86400000))
  const ranked = pack.acts.map((a, i) => ({ a, fit: a.fits.filter(f => want.has(f)).length, turn: (i + week) % pack.acts.length }))
    .sort((x, y) => Number(avoid.has(x.a.id)) - Number(avoid.has(y.a.id)) || y.fit - x.fit || x.turn - y.turn)
  return ranked.slice(0, n).map(x => x.a)
}

/** Flatten a result to what a chat answer shows: the best two items, then one act (or several when asked for acts). */
export function topIdeas(r: { groups: Group[] }, n = 2, acts = 1): Idea[] {
  const items = r.groups.filter(g => g.reason !== 'act').flatMap(g => g.ideas).sort((a, b) => b.score - a.score).slice(0, n)
  const act = r.groups.find(g => g.reason === 'act')?.ideas.slice(0, acts) ?? []
  return r.groups[0]?.reason === 'act' ? [...act, ...items] : [...items, ...act]
}

/** Words in a message that name something in the catalog ("plants", "orchid"), and ones that look like a thing but aren't listed. */
export function productWords(pack: Pack, items: Item[], message: string): { hits: string[]; misses: string[] } {
  const stop = new Set([...pack.stopwords, 'idea', 'gift', 'something', 'birthday', 'anniversary', 'present', 'under', 'around', 'about', 'dollar', 'buck', 'week', 'cheap', 'expensive', 'money', 'tight', 'free', 'want', 'need', 'help', 'good', 'amount', 'spend', 'what', 'should', 'could', 'would', 'give', 'getting', 'thing', 'nothing', 'cost', 'buying', 'instead', 'more', 'less', 'again', 'anything', 'except', 'other', 'than', 'please', 'love', 'like', 'nice', 'great', 'special', 'just', 'because', 'thank', 'hard', 'rough', 'tough', 'stressed', 'whole', 'night', 'before', 'stop', 'always', 'every', 'time', 'same', 'messed', 'sorry', 'today', 'tomorrow', 'year', 'month', 'girlfriend', 'boyfriend', 'wife', 'husband', 'partner'])
  const vocab = new Set(items.flatMap(i => [...itemWords(i), ...words(i.title, new Set(pack.stopwords))]))
  const ws = [...new Set(words(message, stop))]
  const known = new Set(Object.values(pack.categoryWords).flat().map(norm))
  return { hits: ws.filter(w => vocab.has(w)), misses: ws.filter(w => !vocab.has(w) && known.has(w)) }
}
