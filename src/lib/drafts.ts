import { useEffect, useRef, useState } from 'react'
import { clearDraft, loadDraft, saveDraft } from './seal'

/**
 * A text draft that survives a failed send or a closed tab, sealed with this phone's key.
 * Opening it takes a moment, so nothing is written back until the saved draft has been read:
 * typing early never wipes what was there.
 */
export function useSealedDraft(key: string, initial = '') {
  const [v, setV] = useState(initial)
  const ready = useRef(false)
  useEffect(() => {
    let live = true; ready.current = false
    loadDraft(key).then(saved => { if (!live) return; if (saved) setV(prev => prev && prev !== initial ? prev : saved); ready.current = true })
    return () => { live = false }
  }, [key]) // eslint-disable-line
  useEffect(() => { if (ready.current) void saveDraft(key, v === initial ? '' : v) }, [key, v, initial])
  return [v, setV, () => clearDraft(key)] as const
}
