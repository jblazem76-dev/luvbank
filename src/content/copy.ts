// Product copy taken from the approved canvas. Copy is final unless marked otherwise.
export type Lang = 'words' | 'time' | 'acts' | 'touch' | 'gifts'

export const LANGS: Record<Lang, { title: string; meta: string; give: string; short: string }> = {
  words: { title: 'Words', meta: 'Hearing it said: thanks, praise, “I love you”', give: 'Saying it: thanks, praise, “I love you”', short: 'words' },
  time: { title: 'Quality time', meta: 'Undivided attention, no phones', give: 'Giving my full attention', short: 'quality time' },
  acts: { title: 'Acts of service', meta: 'Something taken off my plate', give: 'Taking something off their plate', short: 'acts of service' },
  touch: { title: 'Physical touch', meta: 'A hand, a hug, sitting close', give: 'Reaching out: a hug, a hand on the shoulder', short: 'touch' },
  gifts: { title: 'Gifts', meta: 'Something small that says “I thought of you”', give: 'Picking out something small for someone', short: 'gifts' },
}
export const LANG_ORDER: Lang[] = ['words', 'time', 'acts', 'touch', 'gifts']

/** The four acts on "Log a deposit", phrased for the partner. */
export const ACTS = (p: string): { value: Lang; title: string; meta: string }[] => [
  { value: 'time', title: `Gave ${p} my full attention`, meta: 'Time together, phones away' },
  { value: 'words', title: 'Said something specific I appreciate', meta: 'Words they can keep' },
  { value: 'acts', title: 'Took something off their plate', meta: 'A task, done without asking' },
  { value: 'touch', title: 'Showed up close', meta: 'A hug, a hand, sitting together' },
  { value: 'gifts', title: 'Brought something small', meta: 'A thing that says “I thought of you”' },
]
export const ACT_DONE: Record<Lang, (who: string) => string> = {
  time: w => `Gave ${w} their full attention`, words: () => 'Said something specific', acts: () => 'Took something off your plate',
  touch: () => 'Showed up close', gifts: () => 'Brought something small',
}
export const EFFORTS = [
  { value: 'small', title: 'Small' }, { value: 'planned', title: 'Planned' }, { value: 'big', title: 'Big' }, { value: 'milestone', title: 'Milestone' },
] as const
export const EFFORT_LABEL: Record<string, string> = { small: 'Quick', planned: 'Planned', big: 'Big', milestone: 'Milestone' }

export const NAMED_KINDS = [
  { value: 'missed_promise', title: 'A promise was missed' },
  { value: 'how_said', title: 'Something hurt in how it was said' },
  { value: 'left_out', title: 'I felt left out of a decision' },
  { value: 'other', title: 'Something else' },
] as const
export const NAMED_LABEL: Record<string, string> = Object.fromEntries(NAMED_KINDS.map(k => [k.value, k.title]))

export const DIDNT_LAND = [
  { value: 'not_care', title: 'It happened, but it didn’t feel like care' },
  { value: 'remember_differently', title: 'I remember it differently' },
  { value: 'something_else', title: 'Something else was going on' },
  { value: 'in_person', title: 'I’d rather talk in person' },
] as const
export const DL_LABEL: Record<string, string> = Object.fromEntries(DIDNT_LAND.map(k => [k.value, k.title]))

export const REPLIES = [
  { value: 'fair', title: 'That’s fair', meta: 'Opens a repair' },
  { value: 'more', title: 'There’s more to it', meta: 'Both versions stay attached' },
  { value: 'not_how', title: 'That’s not how it went', meta: 'Held for a conversation, not counted' },
] as const
export const REPLY_LABEL: Record<string, string> = Object.fromEntries(REPLIES.map(k => [k.value, k.title]))

export const HOPES = ['Noticing the small things more', 'Arguing better, and making up faster', 'Feeling appreciated',
  'Rebuilding trust after something hard', 'Planning our future together', 'Just curious']

export const STAGES: Record<string, string> = {
  Growing: 'You’re building the habit of noticing each other.',
  Steady: 'Lots confirmed, very little left hanging.',
  Thriving: 'Twice a week or more, four weeks running.',
  Recovering: 'A few things named are waiting on a repair. That’s what this stage is for.',
}

/* time, in plain words */
export function when(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso), now = new Date()
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm')
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000)
  if (days === 0) return `Today, ${t}`
  if (days === 1) return `Yesterday, ${t}`
  if (days < 7) return `${d.toLocaleDateString([], { weekday: 'long' })}, ${t}`
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}
export function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}
export const quoteIt = (s: string) => `“${s.replace(/^[“"]|[”"]$/g, '')}”`

/** Capitalise a name or a fallback ("your partner") at the start of a sentence. */
export const cap = (x: string) => x ? x[0].toUpperCase() + x.slice(1) : x
