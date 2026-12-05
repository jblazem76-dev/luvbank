import { describe, it, expect } from 'vitest'
import { newKey, sealWith, openWith, isSealed, saveDraft, loadDraft, clearDraft } from '../src/lib/seal'

describe('sealing on this device', () => {
  it('round-trips text, including long and non-English text', async () => {
    const k = await newKey()
    const text = 'I should have called. ' + 'Lo siento, 本当にごめん. '.repeat(5000)
    const s = await sealWith(k, text)
    expect(isSealed(s)).toBe(true)
    expect(s).not.toContain('called')
    expect(await openWith(k, s)).toBe(text)
  })
  it('the same text seals differently each time', async () => {
    const k = await newKey()
    expect(await sealWith(k, 'same')).not.toBe(await sealWith(k, 'same'))
  })
  it('another key cannot open it', async () => {
    const s = await sealWith(await newKey(), 'private')
    await expect(openWith(await newKey(), s)).rejects.toBeTruthy()
  })
  it('changed text is refused, not silently opened', async () => {
    const k = await newKey(); const s = await sealWith(k, 'private words')
    const bad = s.slice(0, -4) + (s.endsWith('AAAA') ? 'BBBB' : 'AAAA')
    await expect(openWith(k, bad)).rejects.toBeTruthy()
  })
  it('older plain text passes through so nothing is lost', async () => {
    expect(await openWith(await newKey(), 'old draft')).toBe('old draft')
  })
  it('without a place to keep a key, drafts still survive within the session', async () => {
    await saveDraft('t', 'words')
    expect(await loadDraft('t')).toBe('words')
    clearDraft('t')
    expect(await loadDraft('t')).toBe('')
  })
})
