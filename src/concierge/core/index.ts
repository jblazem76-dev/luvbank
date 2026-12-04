export * from './types'
export { match, pickActs, topIdeas, isHardDay, repeatOf, mmdd, splitDislike, productWords } from './match'
export { answer } from './helper'

/** One weekly task, picked by week so it changes on Monday and stays put all week. */
export function taskFor(tasks: string[], today: Date, recipient: string) {
  const start = new Date(today.getFullYear(), 0, 1)
  const week = Math.floor((+today - +start) / (7 * 86400000))
  return tasks[week % tasks.length].replace(/\{r\}/g, recipient)
}

export const dollars = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`
