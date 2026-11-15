// The exact part of Apple's limits for the iCloud copy (./cloud.ts), loaded only when an entry or the whole store comes
// near them, so the code read before the first screen stays small (add-on 0072-add174 §5; add-on 0072-add160 §ب12):
// the bytes counted in UTF-8 as the system counts them, a list cut to its newest items, and the store's 1 MB.
import { BIG, CLOUD_TOTAL, isList, listItems, MAX_CLOUD_VALUE, onlyItems, type Adds, type CloudKey, type Entry, type Fit, type Tombs } from './cloud'

const enc = new TextEncoder()
/** UTF-8 bytes, as the system counts the store. */
export const bytes = (s: string) => enc.encode(s).length

/** What is sent for a key, within Apple's limits: the entry as it is when its UTF-8 bytes fit; a list without its
 *  oldest items (and their adds) until it fits: they stay on the phones that hold them, since a missing item is no
 *  deletion and the tombstones all go; undefined when not even its newest item fits (the key stays on the device). */
export function fitEntry(key: CloudKey, e: Entry): Entry | undefined {
  const fits = (f: Entry) => bytes(JSON.stringify(f)) <= MAX_CLOUD_VALUE
  if (fits(e)) return e
  if (!isList(key) || e.v === null) return undefined
  const ids = [...listItems(key, e.v)].sort((i, j) => j[1] - i[1] || (i[0] < j[0] ? -1 : 1)).map(([id]) => id)
  const keep = (n: number): Entry => {
    const set = new Set(ids.slice(0, n))
    return { ...e, v: onlyItems(key, e.v!, set), a: Object.fromEntries(Object.entries(e.a ?? {}).filter(([id]) => set.has(id))) }
  }
  // at least its newest item: a list cut to nothing stays on the device as it is
  let lo = 1
  let hi = ids.length - 1
  let best: Entry | undefined
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const f = keep(mid)
    if (fits(f)) {
      best = f
      lo = mid + 1
    } else hi = mid - 1
  }
  return best
}

/** The value, tombstones and adds sent for a key, cut as fitEntry cuts them under the largest version an entry can
 *  carry: the same whichever version goes with it. */
export function fitted(key: CloudKey, v: string | null, x: Tombs, a: Adds): Fit | undefined {
  const e = fitEntry(key, { ...BIG, v, x, a })
  return e && { v: e.v, x: e.x ?? x, a: e.a ?? a }
}

/** The store's bytes (keys and values), and whether a value for a key keeps it within CLOUD_TOTAL; counted as it goes.
 *  A value smaller than the one it replaces always goes. */
export function storeBudget(values: Record<string, unknown>) {
  const size = (k: string, v: unknown) => (typeof v === 'string' ? bytes(k) + bytes(v) : 0)
  const now = { ...values }
  let used = Object.entries(now).reduce((n, [k, v]) => n + size(k, v), 0)
  return (key: string, value: string) => {
    const next = used - size(key, now[key]) + size(key, value)
    if (next > CLOUD_TOTAL && next > used) return false
    used = next
    now[key] = value
    return true
  }
}
