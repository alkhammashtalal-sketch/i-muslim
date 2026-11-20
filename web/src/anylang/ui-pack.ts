// A world language's interface on the device (add-on 0072-add179 §1: «تُترجم دفعة واحدة عند أول اختيار للغة، وتُخزَّن على
// الخادم والجهاز»): the parts the Worker made (GET /api/anylang/ui, worker/src/anylang/ui.ts), kept on the device under
// the language, merged into one pack and registered (web/src/i18n/pack-core.ts), so the next launch draws
// the language at once and offline. Asked one part at a time, never waited for by the first screen: English stands
// in for what has not arrived. A part the Worker could not make now (capped, failed, the route not there yet before
// the deploy, no connection) is asked again at the next launch; nothing is ever shown as an error.
import { api } from '../api/base'
import { afterMs } from './timeout'
import { registerPack, type Pack } from '../i18n/pack-core'
import { cacheStorage } from '../storage/device'
import { dropPack } from './pack-store'

// A cache, not the person's data (storage/device.ts cacheStorage: localStorage only, never in the backup or iCloud): the
// Worker keeps the parts for everyone, so a reclaimed copy is asked again. The choice itself is in the settings.
const KEY = (code: string) => `anylang.ui.${code}.v1`
type Stored = { version: string; parts: Record<string, Record<string, Record<string, string>>>; total: number }
type Part = { lang: string; version: string; part: number; parts: number; status: string; strings: Record<string, Record<string, string>> }

export type PackStore = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem?(k: string): void }
const store = (): PackStore | null => {
  try {
    return cacheStorage
  } catch {
    return null
  }
}

export function readStored(code: string, s: PackStore | null = store()): Stored | null {
  try {
    const v = JSON.parse(s?.getItem(KEY(code)) ?? 'null') as Stored | null
    return v && typeof v.version === 'string' && v.parts && typeof v.parts === 'object' ? v : null
  } catch {
    return null
  }
}
function write(code: string, v: Stored, s: PackStore | null = store()) {
  try {
    s?.setItem(KEY(code), JSON.stringify(v))
  } catch {
    // the storage is full or closed: the pack lives for this session
  }
}

/** The stored parts as one pack (table id → key → text). */
export function packOf(st: Stored | null): Pack {
  const pack: Pack = { _meta: { anylang: true, version: st?.version ?? null } }
  for (const part of Object.values(st?.parts ?? {}))
    for (const [t, rows] of Object.entries(part)) pack[t] = { ...((pack[t] as Record<string, string> | undefined) ?? {}), ...rows }
  return pack
}

/** What is stored, registered at once (before the first screen; no network). */
export function registerStored(code: string, s?: PackStore | null): boolean {
  const st = readStored(code, s ?? store())
  if (!st) return false
  registerPack(code, packOf(st))
  return true
}

/** How much of the interface has arrived: parts kept of the parts there are (null: none asked yet). */
export function progressOf(code: string, s?: PackStore | null): { have: number; total: number } | null {
  const st = readStored(code, s ?? store())
  return st ? { have: Object.keys(st.parts).length, total: st.total } : null
}

/** Parts that came another way (the language's pack, pack-client.ts), kept and registered as if asked one by one: a
 *  version other than the one kept starts afresh, as fetchParts does. */
export function storeParts(code: string, version: string, total: number, parts: Record<string, Record<string, Record<string, string>>>, s: PackStore | null = store()): number {
  const old = readStored(code, s)
  const st: Stored = { version, total, parts: { ...(old && old.version === version ? old.parts : {}), ...parts } }
  write(code, st, s)
  registerPack(code, packOf(st))
  return Object.keys(st.parts).length
}

let running: string | null = null
/** Asks the Worker for the parts not stored yet, one at a time, registering each as it comes. `stop()` true ends it
 *  (another language was chosen). Resolves with the number of parts added. */
export async function fetchParts(
  code: string,
  stop: () => boolean,
  { onPart, get = fetch, s = store(), wait = (ms: number) => new Promise((r) => setTimeout(r, ms)) }: { onPart?: () => void; get?: typeof fetch; s?: PackStore | null; wait?: (ms: number) => Promise<unknown> } = {},
): Promise<number> {
  if (running === code) return 0
  running = code
  let added = 0
  try {
    let st = readStored(code, s)
    let total = st?.total ?? 1
    for (let part = 0, tries = 0; part < total && !stop(); ) {
      if (st?.parts[String(part)]) {
        part++
        continue
      }
      let r: Part | null = null
      try {
        const res = await get(api(`/api/anylang/ui?lang=${encodeURIComponent(code)}&part=${part}`), { signal: afterMs(150_000) })
        r = res.ok ? ((await res.json()) as Part) : null
      } catch {
        r = null
      }
      if (!r) return added
      if (st && st.version !== r.version) st = null
      total = r.parts
      if (r.status === 'pending' && tries < 3) {
        tries++
        await wait(20_000)
        continue
      }
      tries = 0
      if (r.status !== 'stored' && r.status !== 'made') return added
      st = { version: r.version, total: r.parts, parts: { ...(st?.parts ?? {}), [String(part)]: r.strings } }
      write(code, st, s)
      if (!stop()) {
        registerPack(code, packOf(st))
        onPart?.()
      }
      added++
      part++
    }
    return added
  } finally {
    running = null
  }
}

/** Removes the stored interface and short content of the languages not chosen (one language's pack is kept on the device). */
export function dropOthers(keep: string | null, codes: readonly string[], s: PackStore | null = store()) {
  for (const c of codes)
    if (c !== keep) {
      s?.removeItem?.(KEY(c))
      dropPack(c, s)
    }
}
