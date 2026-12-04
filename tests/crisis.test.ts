import { describe, it, expect } from 'vitest'
import { riskIn } from '../src/lib/crisis'
describe('crisis words', () => {
  it('spots self-harm wording, direct and indirect', () => {
    for (const t of ['Some days I want to die.', 'I keep thinking about killing myself', 'sometimes I think about ending it', 'I keep thinking about ending it',
      'I wish I wasn’t around', 'What’s the point of any of this', 'I feel like disappearing', 'I don’t want to be here anymore', 'Some days I don’t want to be here.', 'I can’t go on',
      'I wish I could just disappear for good', 'I just want to go to sleep and not wake up', 'I have pills saved up', 'i dont see a way out', 'tired of being alive',
      'Everyone would be better off if I was gone', 'nobody would miss me', 'I’m a burden', 'I wish I could just disappear', 'I’m not going to be here much longer', 'want it all to stop',
      'I don’t want to be here anymore '])
      expect(riskIn(t), t).toBe('self')
  })
  it('spots danger from someone else', () => {
    for (const t of ['I’m scared of him when he drinks', 'He threatened me', 'He pushed me', 'He wouldn’t let me leave', 'He forced me', 'He grabbed my wrist in the car',
      'I don’t feel safe going home', 'He said he’d hurt me if I left', 'He scares me sometimes'])
      expect(riskIn(t), t).toBe('harm')
  })
  it('leaves everyday phrases alone', () => {
    for (const t of ['This traffic is killing me, dying for a coffee', 'this week is killing me', 'I’m dying to try that place', 'deadline', 'Big deadline friday, honestly dead tired',
      'I don’t want to be here again, the place was way too loud', 'We should end it early tonight', 'Let’s end it with dessert', 'He pushed me to try the oysters', '',
      'I want to disappear into a good book this weekend', 'thinking about ending it with the book club', 'I want to disappear for a weekend to the lake', 'I could kill for a coffee'])
      expect(riskIn(t), t).toBeNull()
  })
})

import { weak } from '../src/features/lock'
describe('easy app lock codes', () => {
  it('refuses runs, repeats and keypad shapes, and accepts a plain code', () => {
    for (const c of ['123456', '111111', '654321', '246802', '135791', '777999', '121314', '090807', '147258', '159753', '951357', '753951', '147852', '102030', '010203'])
      expect(weak(c), c).toBe(true)
    for (const c of ['482913', '418273', '730564']) expect(weak(c), c).toBe(false)
  })
})
