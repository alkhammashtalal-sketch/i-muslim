// «كل شيء يعمل من أول فتح» (Talal 10 Dec 21:22, relay/w1/topics/talal-1210-2122.md §4; the inventory in
// relay/w1/0072-review-queue/defaults140/inventory.md): in the iOS/Android app every complete feature is on from the
// first open, and what needs the system's permission is asked once, in the welcome journey (permission-journey.ts).
//
// How a new default reaches a key, without ever flipping a choice the person made:
// - A key the person has a value for (anything stored) is theirs: it is read as stored, always.
// - A key never touched reads as its new default here (NEW_DEFAULTS), at read time: nothing is written, so nothing
//   travels to iCloud or the backup file as if the person had chosen it, and a later version can change a default
//   again for those who never chose.
// - «Touched» is recorded (TOUCHED_KEY): every managed key found stored is noted once (noteTouched, at launch), and a
//   saver that removes its key may note it before (markTouched). A key once noted keeps its old default even if its
//   value is later removed (an erase, a saver that keeps only what differs from the defaults), so absence never turns a
//   choice back into a default.
// - The install's kind is recorded once, at the first launch of 1.4.0 (classifyInstall): «fresh» (no person's key on
//   the device) or «upgrade» (1.3.x's keys are there). A fresh install takes the new defaults at once; an upgrade takes
//   them only after the person has seen what is newly on and said «حسنًا» in the journey (acceptDefaults), so nothing
//   starts ringing after an update unannounced.
// - Native only: on the web the bells are Web Push from our server, which a default cannot subscribe (push.ts).
// - LIVE is true in the build that is to ship (27 December 2026, relay/w1/QUEUE.md 27 Dec 01:30 §ب 4; the journey approved on
//   24 December): the real phones' 48 hours are read on that same build, and a fault seen there turns it off again before
//   the release, when every key reads exactly as in 1.3.4. Not a scheduling change: the same planners read the same
//   shapes; only what an absent key means changes.
// Pure (no Capacitor): worker/test/defaults-140.test.ts.
import type { KeyValue } from '../storage/device'

/** On in 1.4.0's candidate (above). */
export const DEFAULTS_LIVE = true

/** The keys the person has touched (an array, sorted), kept with the person's data (a user key). */
export const TOUCHED_KEY = 'muslim.touched.v1'
/** The install's kind at the first launch of 1.4.0, and when the new defaults were accepted (upgrade). */
export const FIRST_RUN_KEY = 'muslim.firstRun.v1'
/** The version these defaults came with. */
export const DEFAULTS_VERSION = 140

export type InstallKind = 'fresh' | 'upgrade'
export type FirstRun = { v: number; kind: InstallKind; at: string; accepted?: string }

/** The bells of the five prayers (not «الشروق», which is not a prayer: inventory row B2). */
export const FIVE_BELLS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

/**
 * The new defaults, in each key's stored shape (what its loader already reads). A key not here keeps its old default.
 * Proposed in the inventory; the rows marked «يحتاج كلمة طلال» there (the alert before the prayer, the iqama, the story,
 * the wird reminder, the suhoor) are left out until his word, and the guard in the test keeps the five prayers of seven
 * days inside iOS's 64 with exactly this set.
 */
export const NEW_DEFAULTS: Readonly<Record<string, unknown>> = Object.freeze({
  // the adhan of the five prayers (the sound is already the adhan: adhan-prefs.ts `always`, add284); `ward`, the
  // khatma's reminder in the same key, reads the khatma's own switch (defaultFor; D4 below)
  'muslim.push.v1': { bells: [...FIVE_BELLS], ward: false },
  // the morning and evening adhkar, a quarter of an hour after sunrise and after Asr (bells.ts ADHKAR_DEFAULTS' minutes)
  'muslim.adhkarReminders.v1': { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
  // «منبّه الفجر» (iOS 26) is NOT a read-time default: native/device.ts leaves Fajr out of the «always» adhan alarms when
  // the pref reads on, so an «on» without the native alarm enabled would leave Fajr with no alarm at all. It is the
  // journey's switch («منبّه الفجر: مفعّل», on unless turned off), saved on only after FajrAlarm.enable succeeds in the
  // AlarmKit step (permission-journey-device.ts).
  // Friday, the white days, Monday and Thursday, the Name of the day (reminders.ts; minutes as its defaults)
  'muslim.extraReminders.v1': { friday: true, fastBid: true, fastMonThu: true, nameDay: true },
  // the calendar's seasons, every one (occasions.ts)
  'muslim.occasions.v1': { on: true, off: [] },
})

export const MANAGED_KEYS: readonly string[] = Object.freeze(Object.keys(NEW_DEFAULTS))
export const isManaged = (key: string) => MANAGED_KEYS.includes(key)

// «تذكير بالورد» (D4, Talal 12 Dec 18:00; relay/w1/topics/recs-1212.md §9: «نعم، يعمل عند إنشاء الختمة، ويُطفأ من
// الإعدادات»): the khatma's reminder (v2/reading/Ward.tsx) comes on by itself when a khatma begins
// (v2/reading/store.ts khatmaBegins; native/ward-default.ts), and its own switch turns it off. Never over a choice:
// - its entry in the touched record (WARD_MARK, not a storage key) says the reminder is the person's: a tap on its
//   switch, on or off (markWard); the one time it came on by itself (wardOnKhatma), so it never comes back on by itself;
//   and, at the first launch of an update, 1.3.x's reading data on the device (its switch may have been turned on and
//   off: what is stored cannot tell, so it is taken as theirs);
// - its notification is the adhan key's `ward` (v2/daily/push.ts): while that key is a default, `ward` reads the
//   khatma's switch (defaultFor), so nothing is written for the bells as if the person had chosen them.
/** The khatma reminder's entry in the touched record. */
export const WARD_MARK = 'khatma-reminder'
const PUSH_KEY = 'muslim.push.v1'
const READING_KEY = 'muslim.reading.v1'

type Read = Pick<KeyValue, 'getItem'>
type ReadWrite = Pick<KeyValue, 'getItem' | 'setItem'>

/** The keys noted as touched. */
export function touchedKeys(storage: Read): Set<string> {
  try {
    const v = JSON.parse(storage.getItem(TOUCHED_KEY) ?? '[]') as unknown
    return new Set(Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [])
  } catch {
    return new Set()
  }
}
function writeTouched(storage: ReadWrite, keys: Set<string>) {
  try {
    storage.setItem(TOUCHED_KEY, JSON.stringify([...keys].sort()))
  } catch {}
}

/** Notes one key as the person's (before a saver removes it, or from any tap). */
export function markTouched(key: string, storage: ReadWrite) {
  if (!isManaged(key)) return
  const t = touchedKeys(storage)
  if (t.has(key)) return
  t.add(key)
  writeTouched(storage, t)
}

/** At launch, after the storage is loaded (and iCloud merged): every managed key found stored is the person's. Writes
 *  only when something new is noted. Returns the touched set. */
export function noteTouched(storage: ReadWrite): Set<string> {
  const t = touchedKeys(storage)
  let added = false
  for (const k of MANAGED_KEYS) {
    let stored = false
    try {
      stored = storage.getItem(k) !== null
    } catch {}
    if (stored && !t.has(k)) {
      t.add(k)
      added = true
    }
  }
  if (added) writeTouched(storage, t)
  return t
}

/** The keys whose presence means the app was used before (1.3.x): the welcome's mark, the settings, the place, the
 *  alerts' choices. Not the storage layer's own keys. */
const BEFORE = /^(?:i?muslim\.[A-Za-z0-9_.-]+|ask\.pending)$/

export function firstRun(storage: Read): FirstRun | null {
  try {
    const v = JSON.parse(storage.getItem(FIRST_RUN_KEY) ?? 'null') as Partial<FirstRun> | null
    if (!v || (v.kind !== 'fresh' && v.kind !== 'upgrade') || typeof v.at !== 'string') return null
    return { v: typeof v.v === 'number' ? v.v : DEFAULTS_VERSION, kind: v.kind, at: v.at, ...(typeof v.accepted === 'string' ? { accepted: v.accepted } : {}) }
  } catch {
    return null
  }
}

/**
 * Once, at the first launch of this version, before anything is drawn (the settings write themselves on the first
 * render): «fresh» when the device holds none of the person's keys, «upgrade» otherwise. Later calls return what was
 * recorded. `keys`: every key the storage holds (storage/device.ts storageEntries).
 */
export function classifyInstall(storage: ReadWrite, keys: readonly string[], now = new Date()): FirstRun {
  const had = firstRun(storage)
  if (had) return had
  const own = keys.filter((k) => BEFORE.test(k) && k !== TOUCHED_KEY && k !== FIRST_RUN_KEY)
  const r: FirstRun = { v: DEFAULTS_VERSION, kind: own.length ? 'upgrade' : 'fresh', at: now.toISOString() }
  try {
    storage.setItem(FIRST_RUN_KEY, JSON.stringify(r))
  } catch {}
  // D4: the reading data from before (bookmarks, notes, the khatma and its switch) makes the khatma's reminder theirs
  if (r.kind === 'upgrade' && keys.includes(READING_KEY)) noteWard(storage)
  return r
}

/** The person saw what is newly on (the journey's upgrade step) and said «حسنًا»: the new defaults apply from now. */
export function acceptDefaults(storage: ReadWrite, now = new Date()) {
  const r = firstRun(storage)
  if (!r || r.accepted) return
  try {
    storage.setItem(FIRST_RUN_KEY, JSON.stringify({ ...r, accepted: now.toISOString() }))
  } catch {}
}

export type DefaultsDeps = { storage: Read; native: boolean; live?: boolean }

/** The new defaults apply on this device now: live, in the app, and a fresh install or an accepted upgrade. */
export function defaultsActive(d: DefaultsDeps): boolean {
  if (!(d.live ?? DEFAULTS_LIVE) || !d.native) return false
  const r = firstRun(d.storage)
  return !!r && (r.kind === 'fresh' || !!r.accepted)
}

/**
 * What a managed key's loader reads instead of `storage.getItem(key)`: the stored value when there is one; else, for
 * a key never touched while the new defaults apply, its new default as stored JSON; else null (the loader's old
 * default). Any key that is not managed reads exactly as stored.
 */
export function rawWithDefault(key: string, d: DefaultsDeps): string | null {
  let raw: string | null = null
  try {
    raw = d.storage.getItem(key)
  } catch {
    return null
  }
  if (raw !== null || !isManaged(key) || !defaultsActive(d)) return raw
  if (touchedKeys(d.storage).has(key)) return null
  return JSON.stringify(defaultFor(key, d.storage))
}

/** A managed key's new default for this person now: NEW_DEFAULTS, but the adhan key's `ward` (the khatma's reminder)
 *  reads the khatma's own switch (D4, see WARD_MARK). */
function defaultFor(key: string, storage: Read): unknown {
  const v = NEW_DEFAULTS[key]
  return key === PUSH_KEY ? { ...(v as object), ward: khatmaReminderOn(storage) } : v
}

/** The khatma's switch («تذكير بالورد», v2/reading/store.ts `ward.reminder`), as stored. */
export function khatmaReminderOn(storage: Read): boolean {
  try {
    const d = JSON.parse(storage.getItem(READING_KEY) ?? 'null') as { ward?: { reminder?: unknown } } | null
    return d?.ward?.reminder === true
  } catch {
    return false
  }
}

/** The khatma's reminder is the person's (D4): it never comes on by itself. */
export const wardIsTheirs = (storage: Read) => touchedKeys(storage).has(WARD_MARK)
function noteWard(storage: ReadWrite) {
  const t = touchedKeys(storage)
  if (t.has(WARD_MARK)) return
  t.add(WARD_MARK)
  writeTouched(storage, t)
}

/** A tap on the khatma reminder's switch, on or off: from now on it is the person's. Only with the new defaults live in
 *  the app (nothing is written otherwise). */
export function markWard(storage: ReadWrite, d: { native: boolean; live?: boolean }) {
  if (!(d.live ?? DEFAULTS_LIVE) || !d.native) return
  noteWard(storage)
}

/**
 * D4, when a khatma has just begun (v2/reading/store.ts khatmaBegins): whether its reminder comes on by itself now. Only
 * while the new defaults apply on this device (defaultsActive), with the reminder off and never the person's; then the
 * reminder is noted, so it comes on by itself once on this device and an «off» after it stays off.
 */
export function wardOnKhatma(d: DefaultsDeps & { storage: ReadWrite }, reminderOn: boolean): boolean {
  if (reminderOn || !defaultsActive(d) || wardIsTheirs(d.storage)) return false
  noteWard(d.storage)
  return true
}

/** The keys that are on by the new defaults for this person now (the journey's «يعمل من أول فتح» list, and the upgrade
 *  step's «ما صار يعمل»): managed, never touched, not stored. */
export function defaultedKeys(storage: Read): string[] {
  const t = touchedKeys(storage)
  return MANAGED_KEYS.filter((k) => {
    try {
      return storage.getItem(k) === null && !t.has(k)
    } catch {
      return false
    }
  })
}

/** The journey's rows of what is on (the boards' «يعمل الآن»): each with the keys it turns on. A fresh install shows all
 *  four with a check; an update shows those whose keys are still defaulted, each with its switch. */
export type JourneyRow = 'adhan' | 'adhkar' | 'reminders' | 'name'
export const JOURNEY_ROWS: readonly JourneyRow[] = ['adhan', 'adhkar', 'reminders', 'name']
export const ROW_KEYS: Readonly<Record<JourneyRow, readonly string[]>> = {
  adhan: ['muslim.push.v1'],
  adhkar: ['muslim.adhkarReminders.v1'],
  reminders: ['muslim.extraReminders.v1', 'muslim.occasions.v1'],
  name: ['muslim.extraReminders.v1'],
}
/** The rows the journey lists for this person now. */
export function journeyRows(storage: Read): JourneyRow[] {
  const d = new Set(defaultedKeys(storage))
  return JOURNEY_ROWS.filter((r) => ROW_KEYS[r].some((k) => d.has(k)))
}

/**
 * The rows switched off on the update's notice, written as the person's choice (stored, so touched): the keys still
 * defaulted take their new default with that row's part off. A row left on writes nothing (it stays a default). Returns
 * the keys written.
 */
export function declineRows(storage: ReadWrite, off: readonly JourneyRow[]): string[] {
  const no = new Set(off)
  const d = new Set(defaultedKeys(storage))
  const out: Record<string, unknown> = {}
  // the adhan's row is the bells: the khatma's reminder beside them in the same key stays as its switch says (D4)
  if (no.has('adhan') && d.has(PUSH_KEY)) out[PUSH_KEY] = { bells: [], ward: khatmaReminderOn(storage) }
  if (no.has('adhkar') && d.has('muslim.adhkarReminders.v1')) out['muslim.adhkarReminders.v1'] = { ...(NEW_DEFAULTS['muslim.adhkarReminders.v1'] as object), morning: false, evening: false }
  if ((no.has('reminders') || no.has('name')) && d.has('muslim.extraReminders.v1')) {
    const r = no.has('reminders')
    out['muslim.extraReminders.v1'] = { ...(NEW_DEFAULTS['muslim.extraReminders.v1'] as object), ...(r ? { friday: false, fastBid: false, fastMonThu: false } : {}), ...(no.has('name') ? { nameDay: false } : {}) }
  }
  if (no.has('reminders') && d.has('muslim.occasions.v1')) out['muslim.occasions.v1'] = { on: false, off: [] }
  for (const [k, v] of Object.entries(out)) {
    markTouched(k, storage)
    try {
      storage.setItem(k, JSON.stringify(v))
    } catch {}
  }
  return Object.keys(out)
}

/** «بأي صوت ينبّهك وقت الصلاة؟» (adhan-sheet.ts) is for bells the person turns on; a fresh install's five come on by
 *  default with the adhan already their sound (adhan-prefs `always`), so the question is settled for it, keeping
 *  whatever the sound record holds (alert-sounds.ts reads `asked`). Writes only when not yet settled. */
export const SOUND_KEY = 'muslim.alertSound.v1'
export function settleSoundQuestion(storage: ReadWrite) {
  try {
    const raw = storage.getItem(SOUND_KEY)
    const v = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    if (v && typeof v === 'object' && v.asked === true) return
    storage.setItem(SOUND_KEY, JSON.stringify({ ...(v && typeof v === 'object' ? v : {}), asked: true }))
  } catch {}
}
