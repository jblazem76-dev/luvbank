// The Concierge engine. Nothing in core/ knows about couples, gifts or LuvBank: an app supplies a Pack.
// Core must never import from the app (tests/concierge-core.test.ts checks this), so it can move to its own package.

export type Style = 'practical' | 'reflective' | 'encouraging'
export type Answers = Record<string, string>
export type Option = { value: string; label: string }
export type Question = { id: string; prompt: string; options: Option[] }
export type TextQuestion = { id: string; prompt: string; placeholder?: string }

/** Money is always whole cents. Ceilings are per occasion class, in dollars, set by the person. */
export type Ceilings = Record<string, number>
export type Occasion = { value: string; label: string; ceilingKey: string; range?: [number, number]; redirect?: 'repair'; words?: RegExp }

export type Item = {
  id: string; title: string; blurb?: string; price_cents: number; category: string; tags: string[]
  kind: 'product' | 'service' | 'experience'; miles?: number | null; sponsored: boolean; url?: string; seller?: string
}
export type Act = { id: string; title: string; why: string; fits: string[] }
export type Note = { body: string; tag: string; created_at?: string }
export type Given = { category: string; label: string; given_on?: string }
export type Feedback = { item_id: string; reason: 'style' | 'price' | 'given' | 'have' | 'other' }
export type Shared = { shared: boolean; answers?: Answers; hard_days?: string[] } | null

export type Signals = {
  notes: Note[]; given: Given[]; feedback: Feedback[]; partner: Shared
  /** The recipient's top way of receiving, if the app has one (LuvBank: love language). */
  language?: string
}

export type Reason = 'noticed' | 'shared' | 'more' | 'act'
export type Idea = { key: string; reason: Reason; why: string; item?: Item; act?: Act; repeat?: string; score: number }
export type Group = { reason: Reason; title: string; ideas: Idea[] }
export type MatchResult = { hardDay: boolean; groups: Group[]; ceilingCents: number }

export type Reflection = { text: string; link?: { to: string; label: string } }
export type Settings = { remindDays?: number; ceilings?: Ceilings }

export type Risk = 'self' | 'harm' | null
/** Every app passes its own safety check in. The engine runs it on every message, first. */
export type SafetyCheck = (text: string) => Risk

export interface Pack {
  key: string
  /** The person being helped, and who it is for, in this app's words. */
  words: { client: string; recipient: string; helper: string }
  questions: Question[]
  receiving: { questions: Question[]; text: TextQuestion[] }
  occasions: Occasion[]
  defaultCeilings: Ceilings
  tightCeilings: Ceilings
  reflect(a: Answers, recipient: string): Reflection[]
  settingsFrom(a: Answers): Settings
  /** Weekly noticing tasks. {r} is the recipient's name. */
  tasks: string[]
  taskTails: Record<Style, string>
  noticeBoundary: string
  noteTags: Option[]
  acts: Act[]
  hardDay: { title: string; meta: string }[]
  /** Words that should never be matched as signals ("this", "that", ...). */
  stopwords: string[]
  /** Category names as a person would say them, for repeat flags and "anything but X". */
  categoryWords: Record<string, string[]>
  helper: HelperCopy
}

export type HelperCopy = {
  safety: string
  monitor: string
  repair: string
  credit: string
  overCeiling: (asked: number, ceiling: number, occasion: string) => string
  range: (lo: number, hi: number, occasion: string, ceiling: number) => string
  ideas: (ceiling: number, repeat?: string) => string
  none: (ceiling: number) => string
  hello: (recipient: string) => string
  hardDay: (recipient: string) => string
}

export type HelperCtx = {
  pack: Pack; recipient: string; items: Item[]; signals: Signals; ceilings: Ceilings; occasion: string
  today: Date; safety: SafetyCheck
}
export type HelperReply = { text: string; ideas: Idea[]; kind: 'safety' | 'monitor' | 'repair' | 'credit' | 'range' | 'ideas' | 'none'; risk?: Risk; ceiling?: number }

/** An AI provider plugs in here later. Until then the rule-based helper answers. Either way, the policy checks in helper.ts run first. */
export interface HelperProvider { reply(ctx: HelperCtx, message: string, history: { role: 'me' | 'wren'; body: string }[]): Promise<HelperReply> }
