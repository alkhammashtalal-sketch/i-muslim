// Reader preferences (localStorage, copied to iCloud on the iPhone: storage/cloud.ts): reading mode, last position, and
// the font and sizes (reader-display.ts, add-on 0072-add60 §5). Each field keeps the time it was last changed (`at`), so
// that two iPhones' copies merge field by field, the newer of each (add-on 0072-add174 §5, idea #7): the place read on
// one phone and the paper chosen on the other both stay.
import { deviceStorage } from '../storage/device'
export type ReadMode = 'mushaf' | 'ayah'
type Prefs = {
  mode?: ReadMode
  last?: { sura: number; aya: number }
  display?: unknown
  mushaf?: string
  tajweed?: boolean
  wordHintSeen?: boolean
  // The new reader (add-on 0072-add129): the print, its tajweed colouring, the paper, the last page, transliteration.
  edition?: string
  tajweedMode?: string
  paper?: string
  lastPage?: number
  translit?: boolean
  /** «نص المصحف بلا صفحات» in the 1422 print's glyphs (Talal, 5 Nov 2026: an additional choice). */
  qcfText?: boolean
  /** When each field was last changed here (ISO), for iCloud's merge field by field; the erase marks the place. */
  at?: Record<string, string>
}

const KEY = 'imuslim.reader.v1'

export function loadPrefs(): Prefs {
  try {
    return JSON.parse(deviceStorage.getItem(KEY) ?? '{}') as Prefs
  } catch {
    return {}
  }
}

/** By pages or ayah by ayah: as chosen, else by the interface's language. */
export const readMode = (lang: string): ReadMode => loadPrefs().mode ?? (lang === 'ar' ? 'mushaf' : 'ayah')

export function savePrefs(patch: Prefs) {
  try {
    const cur = loadPrefs()
    const at = { ...(cur.at ?? {}) }
    const now = new Date().toISOString()
    for (const [k, v] of Object.entries(patch)) if (k !== 'at' && JSON.stringify(v) !== JSON.stringify(cur[k as keyof Prefs])) at[k] = now
    deviceStorage.setItem(KEY, JSON.stringify({ ...cur, ...patch, at }))
  } catch {
    // storage unavailable: the reader still works, it just won't remember
  }
}
