// «احذف نشاطي» (add-on 0072-add174 §1, idea #12): erases what the app keeps on this device, in the iOS/Android app's
// settings (EraseSettings.tsx). Everything the storage layer holds for the person (./device.ts: every user key, so a key
// added later is erased with the rest without a new list) except:
//   - the language and the city, erased only when the person also chooses them: the place with when and where it was
//     last located, the previous language and the languages requested, and the two languages inside the settings key
//     (the rest of the settings is erased);
//   - the recitations and Mushaf prints downloaded: files on the device that «التنزيلات» removes (their lists stay, or
//     the files would be left with nothing pointing to them).
// With iCloud's copy on (the iPhone), the same erase is written to it first, through the one list of keys CLOUD_KEYS
// (./erase-cloud.ts eraseCloud); a key that could not be written there stops everything before the phone is touched. The
// layer's own stamps for iCloud are replaced (or removed when there is no iCloud), so no erased item's id stays behind.
// The weather of the place (a cache outside the user keys) goes with the city. No network call: iCloud is the person's
// own account through the system, and nothing reaches our server.
import type { CloudKey } from './cloud'
import { eraseCloud } from './erase-cloud'
import { cacheStorage, deviceStorage, flushStorage, isUserKey, STAMPS_KEY, storageEntries, type KeyValue } from './device'
import { WEATHER_KEY } from '../v2/home/sky/weather'

/** The place: erased only with «اللغة والمدينة». Every key of its prefix, so a place key added later (a new city
 *  waiting for the person's answer after a journey, add-on 0072-add174 #3) goes with the city too. */
export const PLACE_KEYS: readonly string[] = ['muslim.place.v1', 'muslim.place.gpsAt.v1', 'muslim.place.previous.v1']
/** «muslim.place.», taken from the place's key (a literal of its own would read as a key in the storage inventory). */
export const PLACE_PREFIX = PLACE_KEYS[0].slice(0, -'v1'.length)
/** The previous language and the languages requested: erased only with «اللغة والمدينة». */
export const LANG_KEYS: readonly string[] = ['muslim.lang.v1']
/** The settings: their two languages stay unless «اللغة والمدينة» is chosen; the rest of them is erased. */
export const SETTINGS_KEY = 'imuslim.settings.v1'
export const SETTINGS_LANG_FIELDS = ['lang', 'content'] as const
/** Never erased here: the downloads' lists (the files themselves are removed from «التنزيلات»). */
export const NOT_ERASED: readonly string[] = ['imuslim.downloads.v1', 'imuslim.downloads.queue.v1', 'imuslim.qf.sync.v1']

export type EraseOptions = { withLangPlace: boolean }
export type ErasePlan = { remove: string[]; write: Record<string, string>; keep: string[] }

/** Whether a key stays as it is (not erased, not rewritten). */
export const keptKey = (key: string, o: EraseOptions) => NOT_ERASED.includes(key) || (!o.withLangPlace && (key.startsWith(PLACE_PREFIX) || LANG_KEYS.includes(key)))

/** The settings kept: their two languages only (null: nothing to keep). */
export function settingsKept(raw: string | null): string | null {
  try {
    const o = JSON.parse(raw ?? 'null') as Record<string, unknown> | null
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null
    const kept: Record<string, string> = {}
    for (const f of SETTINGS_LANG_FIELDS) if (typeof o[f] === 'string') kept[f] = o[f] as string
    return Object.keys(kept).length ? JSON.stringify(kept) : null
  } catch {
    return null
  }
}

/** What the erase does with each of the person's keys on the phone. */
export function planErase(entries: Map<string, string>, o: EraseOptions): ErasePlan {
  const plan: ErasePlan = { remove: [], write: {}, keep: [] }
  for (const [key, value] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
    if (!isUserKey(key)) continue
    if (keptKey(key, o)) plan.keep.push(key)
    else if (key === SETTINGS_KEY && !o.withLangPlace) {
      const kept = settingsKept(value)
      if (kept === null) plan.remove.push(key)
      else if (kept === value) plan.keep.push(key)
      else plan.write[key] = kept
    } else plan.remove.push(key)
  }
  return plan
}

/** The value a cloud key has after the erase: undefined for a key left as it is, the settings' two languages when they
 *  stay, null for every other key (also one this phone never held, which another phone may have put in iCloud). */
export const cloudAfter = (entries: Map<string, string>, o: EraseOptions) => (key: CloudKey): string | null | undefined => {
  if (keptKey(key, o)) return undefined
  if (key === SETTINGS_KEY && !o.withLangPlace) return settingsKept(entries.get(key) ?? null)
  return null
}

export type EraseDeps = {
  storage: KeyValue
  entries: () => Map<string, string>
  flush: () => Promise<void>
  cache: KeyValue
  /** iCloud's copy (./erase-cloud.ts eraseCloud): the stamps to keep, or null when there is none. */
  cloud: (after: (key: CloudKey) => string | null | undefined) => Promise<string | null>
}

const defaults = (): EraseDeps => ({
  storage: deviceStorage,
  entries: storageEntries,
  flush: flushStorage,
  cache: cacheStorage,
  cloud: (after) => eraseCloud({ after }),
})

/** The erase, once the person has confirmed it. iCloud first (a failure there throws, and nothing on the phone changes),
 *  then the phone, then waits until the storage has kept it all. The caller opens the app again. */
export async function eraseActivity(o: EraseOptions, deps: EraseDeps = defaults()): Promise<ErasePlan> {
  const entries = deps.entries()
  const plan = planErase(entries, o)
  const stamps = await deps.cloud(cloudAfter(entries, o))
  for (const key of plan.remove) deps.storage.removeItem(key)
  for (const [key, value] of Object.entries(plan.write)) deps.storage.setItem(key, value)
  if (stamps === null) deps.storage.removeItem(STAMPS_KEY)
  else deps.storage.setItem(STAMPS_KEY, stamps)
  if (o.withLangPlace) deps.cache.removeItem(WEATHER_KEY)
  await deps.flush()
  return plan
}

// ---- The confirmation: nothing is erased before the person confirms ------------------------------------------------
export type EraseState = { step: 'idle' | 'confirm' | 'busy' | 'failed'; withLangPlace: boolean }
export const ERASE_IDLE: EraseState = { step: 'idle', withLangPlace: false }

/** The steps of the button: a press opens the confirmation (what will be erased, that it cannot be recovered, and the
 *  separate choice of the language and city, off); only «امسح» there runs the erase. */
export function createEraseFlow(run: (o: EraseOptions) => Promise<void>, onChange: (s: EraseState) => void = () => undefined) {
  let state: EraseState = ERASE_IDLE
  const go = (s: EraseState) => {
    state = s
    onChange(s)
  }
  return {
    state: () => state,
    press() {
      if (state.step === 'idle' || state.step === 'failed') go({ step: 'confirm', withLangPlace: false })
    },
    choose(withLangPlace: boolean) {
      if (state.step === 'confirm') go({ ...state, withLangPlace })
    },
    cancel() {
      if (state.step !== 'busy') go(ERASE_IDLE)
    },
    async confirm() {
      if (state.step !== 'confirm') return
      const o = { withLangPlace: state.withLangPlace }
      go({ ...state, step: 'busy' })
      try {
        await run(o)
      } catch {
        go({ step: 'failed', withLangPlace: false })
      }
    },
  }
}
