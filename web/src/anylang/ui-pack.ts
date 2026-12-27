// A world language's interface on the device (add-on 0072-add179 §1: «تُترجم دفعة واحدة عند أول اختيار للغة، وتُخزَّن على
// الخادم والجهاز»): the parts the Worker made (GET /api/anylang/ui, worker/src/anylang/ui.ts), kept on the device under
// the language, merged into one pack and registered (web/src/i18n/pack-core.ts), so the next launch draws
// the language at once and offline. Asked one part at a time, never waited for by the first screen: English stands
// in for what has not arrived. A part the Worker could not make now (capped, failed, the route not there yet before
// the deploy, no connection) is asked again at the next launch; nothing is ever shown as an error. When the Worker's
// strings change (a deploy), the ones kept stay beneath the new until every part of the new has come, so an interface
// that was whole never turns partly English.
import { api } from '../api/base'
import { afterMs } from './timeout'
import { registerPack, type Pack } from '../i18n/pack-core'
import { cacheStorage } from '../storage/device'
import { dropPack } from './pack-store'

// A cache, not the person's data (storage/device.ts cacheStorage: localStorage only, never in the backup or iCloud): the
// Worker keeps the parts for everyone, so a reclaimed copy is asked again. The choice itself is in the settings.
const KEY = (code: string) => `anylang.ui.${code}.v1`
type Strings = Record<string, Record<string, string>>
type Stored = { version: string; parts: Record<string, Strings>; total: number; was?: Strings }
type Part = { lang: string; version: string; part: number; parts: number; status: string; strings: Strings }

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

/** The stored parts as one pack (table id → key → text), over what the version before them had. */
export function packOf(st: Stored | null): Pack {
  const pack: Pack = {}
  for (const part of [st?.was ?? {}, ...Object.values(st?.parts ?? {})])
    for (const [t, rows] of Object.entries(part)) pack[t] = { ...((pack[t] as Record<string, string> | undefined) ?? {}), ...rows }
  return { ...pack, _meta: { anylang: true, version: st?.version ?? null } }
}

/** `parts` of `version` added to what is kept: beside its other parts, or, when that is another version, over all its
 *  strings (`was`), which go once every part of the new one is here. */
function added(st: Stored | null, version: string, total: number, parts: Stored['parts']): Stored {
  const same = st?.version === version
  const next: Stored = { version, total, parts: { ...(same ? st.parts : {}), ...parts } }
  const was = same ? st.was : st ? (packOf(st) as Strings) : undefined
  return was && Object.keys(next.parts).length < total ? { ...next, was } : next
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

/** Parts that came another way (the language's pack, pack-client.ts), kept and registered as if asked one by one. None
 *  leaves what is kept as it is. */
export function storeParts(code: string, version: string, total: number, parts: Stored['parts'], s: PackStore | null = store()): number {
  const old = readStored(code, s)
  const st = old && !Object.keys(parts).length ? old : added(old, version, total, parts)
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
  let count = 0
  try {
    let st = readStored(code, s)
    let total = st?.total ?? 1
    // the strings changed on the way: from the first part again, once (two versions may answer in turn during a deploy)
    let again: boolean | null = null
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
      if (!r) return count
      if (st && st.version !== r.version) {
        st = added(st, r.version, r.parts, {})
        again ??= true
      }
      total = r.parts
      if (r.status === 'pending' && tries < 3) {
        tries++
        await wait(20_000)
        continue
      }
      tries = 0
      if (r.status !== 'stored' && r.status !== 'made') return count
      st = added(st, r.version, r.parts, { [String(part)]: r.strings })
      write(code, st, s)
      if (!stop()) {
        registerPack(code, packOf(st))
        onPart?.()
      }
      count++
      part++
      if (again) {
        part = 0
        again = false
      }
    }
    return count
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
