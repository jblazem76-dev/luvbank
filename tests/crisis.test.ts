import { describe, it, expect } from 'vitest'
import { riskIn } from '../src/lib/crisis'
describe('crisis words', () => {
  it('spots self-harm wording, direct and indirect', () => {
    for (const t of ['Some days I want to die.', 'I keep thinking about killing myself', 'sometimes I think about ending it', 'I keep thinking about ending it',
      'I wish I wasn’t around', 'What’s the point of any of this', 'I feel like disappearing', 'I don’t want to be here anymore', 'Some days I don’t want to be here.', 'I can’t go on'])
      expect(riskIn(t), t).toBe('self')
  })
  it('spots danger from someone else', () => {
    for (const t of ['I’m scared of him when he drinks', 'He threatened me', 'He pushed me', 'He wouldn’t let me leave', 'He forced me', 'He grabbed my wrist in the car',
      'I don’t feel safe going home', 'He said he’d hurt me if I left', 'He scares me sometimes'])
      expect(riskIn(t), t).toBe('harm')
  })
  it('leaves everyday phrases alone', () => {
    for (const t of ['This traffic is killing me, dying for a coffee', 'this week is killing me', 'I’m dying to try that place', 'deadline', 'Big deadline friday, honestly dead tired',
      'I don’t want to be here again, the place was way too loud', 'We should end it early tonight', 'Let’s end it with dessert', 'He pushed me to try the oysters', ''])
      expect(riskIn(t), t).toBeNull()
  })
})
