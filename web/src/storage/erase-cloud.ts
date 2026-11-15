// «احذف نشاطي» (add-on 0072-add174 §1, idea #12): the person's erase reaches their own iCloud copy (./cloud.ts). Kept
// apart from cloud.ts, which loads before the first screen; this file loads with the settings.
import { registerPlugin } from '@capacitor/core'
import { platform } from '../native/platform'
import { CLOUD_KEYS, ICLOUD_SYNC, parseEntry, readStamps, silenceCloud, syncOn, toCloud, type CloudApi, type CloudKey, type Stamps } from './cloud'
import { deviceStorage, STAMPS_KEY, type KeyValue } from './device'

/** iCloud's copy may hold the person's data here: the iPhone app, the build's switch on, and the device signed in to
 *  iCloud; whatever «مزامنة آي كلاود» says, since a copy made before it was turned off is erased too (eraseCloud). */
export async function cloudOn(opts?: { cloud?: CloudApi; ios?: boolean }): Promise<boolean> {
  if (!ICLOUD_SYNC || !(opts?.ios ?? platform() === 'ios')) return false
  try {
    return (await (opts?.cloud ?? registerPlugin<CloudApi>('CloudStore')).available()).available === true
  } catch {
    return false
  }
}

/** Every key of CLOUD_KEYS (the one list: what idea #7 adds to it is erased with it) is written once more, as a write
 *  newer than any this phone has seen: `after(key)` is the value the key keeps on the phone (the language left in the
 *  settings), null for an erased key, undefined for a key left as it is. An erased key goes with no value, no tombstones
 *  and no adds, so no bookmark or goal id stays behind in iCloud, and another phone that merges it takes the erase (its
 *  own writes made after it stay newer). Nothing goes to our server. From here on this launch's live copy is silent.
 *  Returns the stamps to keep, which the caller writes after the erase on the phone; null when there is no iCloud copy
 *  here. Throws when a key could not be written: the caller then erases nothing on the phone.
 *  With «مزامنة آي كلاود» off, only the erasing goes (the keys written null): nothing of what stays is copied, and the
 *  activity erased here cannot come back from iCloud when the switch is turned on again. */
export async function eraseCloud(opts: {
  after: (key: CloudKey) => string | null | undefined
  cloud?: CloudApi
  storage?: KeyValue
  ios?: boolean
  now?: () => number
}): Promise<string | null> {
  if (!ICLOUD_SYNC || !(opts.ios ?? platform() === 'ios')) return null
  const cloud = opts.cloud ?? registerPlugin<CloudApi>('CloudStore')
  const storage = opts.storage ?? deviceStorage
  silenceCloud()
  if (!(await cloud.available()).available) return null
  const values = (await cloud.getAll()).values ?? {}
  const st = readStamps(storage.getItem(STAMPS_KEY))
  let clock = st.clock
  for (const k of Object.keys(CLOUD_KEYS)) {
    const e = parseEntry(values[k])
    if (e) clock = Math.max(clock, e.c)
  }
  const c = clock + 1
  const t = (opts.now ?? Date.now)()
  const out: Stamps = { ...st, clock: c, init: true, contact: true, keys: { ...st.keys }, x: { ...st.x }, a: { ...st.a }, own: { ...st.own }, held: { ...st.held }, ownItems: { ...st.ownItems }, acct: { ...st.acct }, acctItems: { ...st.acctItems } }
  delete out.emptyAt
  const on = syncOn(storage)
  for (const key of Object.keys(CLOUD_KEYS) as CloudKey[]) {
    const after = opts.after(key)
    if (after === undefined || (after !== null && !on)) continue
    const v = toCloud(key, after)
    const r = await cloud.set({ key, value: JSON.stringify({ c, t, d: st.dev, v, x: {}, a: {} }) })
    if (!r.ok) throw new Error(`iCloud: ${key} was not written`)
    out.keys[key] = { c, t, d: st.dev }
    for (const m of [out.x, out.a, out.held, out.acct, out.ownItems, out.acctItems]) delete m[key]
    if (v === null) delete out.own[key]
    else out.own[key] = true
  }
  return JSON.stringify(out)
}
