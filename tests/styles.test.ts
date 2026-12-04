import { describe, it, expect } from 'vitest'
import { accountantLine, styled } from '../src/content/accountants'

const base = { partner: 'Sam', week: 0, partnerTop: 'words' }

describe('writing styles', () => {
  it('gives each style its own voice for the same moment', () => {
    const lines = (['practical', 'reflective', 'encouraging'] as const).map(style => accountantLine('owl', { ...base, style }))
    expect(new Set(lines).size).toBe(3)
    expect(lines[0]).toMatch(/Today: one thing for Sam/)
    expect(lines[1]).toMatch(/\?$/)
  })
  it('keeps the personality line in every style', () => {
    for (const style of ['practical', 'reflective', 'encouraging'] as const)
      expect(accountantLine('fox', { ...base, pendingNamed: true, style })).toMatch(/^Sam named something/)
  })
  it('defaults to short and practical', () => {
    expect(accountantLine('owl', { ...base, week: 3 })).toMatch(/Next: one more bit of words/)
  })
  it('never adds a tail when none is given (safety copy stays identical)', () => {
    expect(styled('You deserve to feel safe.', 'encouraging')).toBe('You deserve to feel safe.')
  })
  it('never uses exclamation marks', () => {
    for (const who of ['fox', 'bear', 'otter', 'owl', 'deer', 'lion', 'peach', 'pine'])
      for (const style of ['practical', 'reflective', 'encouraging'] as const)
        for (const c of [{}, { week: 4 }, { pendingNamed: true }, { namedByMe: true }, { stage: 'Recovering' }])
          expect(accountantLine(who, { ...base, ...c, style })).not.toMatch(/!/)
  })
})
