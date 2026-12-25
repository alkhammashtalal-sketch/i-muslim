// «نمط التصميم» and «المظهر» (QUEUE 15 Dec 03:45 §2; relay/w1/topics/design-system-ink.md §5), behind VITE_THEME_INK:
// the reader's choice, on this device, through the storage layer (storage/device.ts) as every other setting. One key,
// one small object; nothing else is read or written by a change of style (worker/test/ink-foundation-140.test.ts).
// The default style is «حبر» (Talal 15 Dec 10:13, below); «المظهر» is auto by default.
// A setting, kept by «احذف نشاطي» (storage/erase.ts SETTINGS_KEYS) and carried by the backup file.
import { useSyncExternalStore } from 'react'
import { deviceStorage, type KeyValue } from '../storage/device'
import { APPEARANCES, type Appearance, type InkStyle } from './ink-engine'

export const STYLE_KEY = 'muslim.style.v1'
export type StylePrefs = { style: InkStyle; appearance: Appearance }
// «حبر» the default (Talal 15 Dec 10:13 «نفذ 2», QUEUE 10:18): a reader with no choice kept opens in it; «مزخرف», once
// chosen, is kept. Only in a build with VITE_THEME_INK=on (this module is not in a build without it).
export const STYLE_DEFAULT: StylePrefs = { style: 'ink', appearance: 'auto' }

/** A stored value read back safely: anything unknown is the default. */
export function readStylePrefs(raw: string | null): StylePrefs {
  try {
    const o = JSON.parse(raw ?? '{}') as Partial<StylePrefs>
    return {
      style: o.style === 'ornate' || o.style === 'ink' ? o.style : STYLE_DEFAULT.style,
      appearance: APPEARANCES.includes(o.appearance as Appearance) ? (o.appearance as Appearance) : STYLE_DEFAULT.appearance,
    }
  } catch {
    return { ...STYLE_DEFAULT }
  }
}

/** Writes the choice to one key of `storage` and nothing else. */
export function writeStylePrefs(storage: KeyValue, p: StylePrefs): StylePrefs {
  const v = readStylePrefs(JSON.stringify(p))
  try {
    storage.setItem(STYLE_KEY, JSON.stringify(v))
  } catch {
    // storage unavailable: kept for this visit only
  }
  return v
}

let cache: StylePrefs | null = null
const subs = new Set<() => void>()
export const loadStylePrefs = () => (cache ??= readStylePrefs(deviceStorage.getItem(STYLE_KEY)))
export function saveStylePrefs(p: Partial<StylePrefs>) {
  cache = writeStylePrefs(deviceStorage, { ...loadStylePrefs(), ...p })
  subs.forEach((f) => f())
}
export const onStylePrefs = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
export const useStylePrefs = () => useSyncExternalStore(onStylePrefs, loadStylePrefs, loadStylePrefs)
/** For the tests and a restored backup: forget what was read. */
export const resetStylePrefsCache = () => void (cache = null)
