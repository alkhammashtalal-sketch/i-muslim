// «ترجمة فورية»'s cache on the device (add-on 0072-add243 §5.1): a finished translation is kept by the text's id and the
// language, so it is not translated again. One key of the web view's own storage (cacheStorage: never Preferences,
// iCloud or the backup file, and never our server), holding at most MAX_ENTRIES translations, the oldest dropped
// first. Each entry keeps a short hash of the Arabic it was made from: if the Arabic changes, the entry is not used.
// «احذف نشاطي» removes the whole key (web/src/storage/erase.ts).
import type { KeyValue } from '../../storage/device'
import type { PendingType } from './pending-model'

/** Not a user key (`muslim.*`): a cache, like the sky's weather (sky-weather-cache.v1). */
export const INSTANT_CACHE_KEY = 'instant-translation-cache.v1'
export const MAX_ENTRIES = 200

type Entry = { h: string; t: string[]; at: number }
type Store = Record<string, Entry>

/** The entry's name: the type, the text's id and the target language. */
export const instantKey = (type: PendingType, id: string, lang: string) => `${type}|${id}|${lang}`

/** A short hash of the Arabic (FNV-1a, 32 bits): enough to tell a changed text, not a secret. */
export function textHash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

const load = (kv: KeyValue): Store => {
  try {
    const v = JSON.parse(kv.getItem(INSTANT_CACHE_KEY) ?? 'null') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Store) : {}
  } catch {
    return {}
  }
}

/** The kept translation's lines, if any was made from this same Arabic. */
export function readInstant(kv: KeyValue, key: string, text: string): string[] | null {
  const e = load(kv)[key]
  return e && e.h === textHash(text) && Array.isArray(e.t) && e.t.every((x) => typeof x === 'string') ? e.t : null
}

/** Keeps a finished translation (the oldest dropped past MAX_ENTRIES). */
export function writeInstant(kv: KeyValue, key: string, text: string, lines: string[], now = Date.now()) {
  const s = load(kv)
  s[key] = { h: textHash(text), t: lines, at: now }
  const keys = Object.keys(s)
  if (keys.length > MAX_ENTRIES) for (const k of keys.sort((a, b) => s[a].at - s[b].at).slice(0, keys.length - MAX_ENTRIES)) delete s[k]
  kv.setItem(INSTANT_CACHE_KEY, JSON.stringify(s))
}

/** «احذف نشاطي»: every kept translation goes. */
export function clearInstant(kv: KeyValue) {
  kv.removeItem(INSTANT_CACHE_KEY)
}
