import { describe, it, expect } from 'vitest'
import { riskIn } from '../src/lib/crisis'
describe('crisis words', () => {
  it('spots self-harm and danger phrases, and leaves ordinary words alone', () => {
    expect(riskIn('Some days I want to die.')).toBe('self')
    expect(riskIn('I keep thinking about killing myself')).toBe('self')
    expect(riskIn('I’m scared of him when he drinks')).toBe('harm')
    expect(riskIn('This traffic is killing me, dying for a coffee')).toBeNull()
    expect(riskIn('Watched a film about suicide prevention')).toBe('self')
    expect(riskIn('')).toBeNull()
  })
})
