// The variant «حبر» shows now («الحبر والورق» or «الليل»), read from the root as theme/ink-runtime.ts sets it
// (data-ink): never from the clock, so a page and its pieces change together, and only when the switch changes them
// (design-system-ink.md §5: never under a reader's eyes).
import { useSyncExternalStore } from 'react'
import type { Variant } from '../ink-engine'

const root = () => document.documentElement
const read = (): Variant => (root().dataset.ink === 'night' ? 'night' : 'day')
function subscribe(f: () => void) {
  const mo = new MutationObserver(f)
  mo.observe(root(), { attributes: true, attributeFilter: ['data-ink'] })
  return () => mo.disconnect()
}

export const useInkVariant = (): Variant => useSyncExternalStore(subscribe, read, read)
