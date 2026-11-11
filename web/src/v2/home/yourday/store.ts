// The layout of «يومك» shared by the page, its arrange sheet and the quick-access grid (one value, read once from the
// device's storage when first asked: the storage layer is loaded before the first render, main-native.tsx).
import { useSyncExternalStore } from 'react'
import { loadLayout, saveLayout, type Layout } from './model'

let current: Layout | null = null
const subs = new Set<() => void>()

export const getLayout = (): Layout => (current ??= loadLayout())

export function setLayout(next: Layout | ((l: Layout) => Layout)) {
  const v = typeof next === 'function' ? next(getLayout()) : next
  current = v
  saveLayout(v)
  for (const f of subs) f()
}

const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}

export const useLayout = (): Layout => useSyncExternalStore(subscribe, getLayout, getLayout)
