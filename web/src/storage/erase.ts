// «احذف نشاطي» (add-on 0072-add174 §1, idea #12; decision 104): erases the person's activity kept on this device, in the
// iOS/Android app's settings (EraseSettings.tsx). Activity, by key (ACTIVITY_KEYS, the memorisation plan's juz keys, and
// the activity fields of three keys that also hold preferences, ACTIVITY_FIELDS): the wird, bookmarks and notes, the
// khatma and the memorisation plan, «يومك» order and state, «صليت», qada, goals, the tasbih's count, the starting path
// and «المسلم الجديد», the adhkar's counts, the last reading place (marked as erased at its time, for iCloud's merge
// field by field), the questions in review. Everything else stays:
//   - the settings and the alert choices (decision 104: preferences, not activity); a key not named here stays too, so
//     a new key is erased only once it is named (worker/test/promise-erase-0072-add174.test.ts makes every key of the
//     inventory belong to one group);
//   - the language and the city, erased only when the person also chooses them: every place key, the previous language
//     and the languages requested, and the two languages inside the settings key (the other settings stay);
//   - the recitations and Mushaf prints downloaded (their lists), and the rating prompt's own count.
// With iCloud's copy on (the iPhone), the same erase is written to it first, through the one list of keys CLOUD_KEYS
// (./erase-cloud.ts eraseCloud); a key that could not be written there stops everything before the phone is touched. The
// layer's own stamps for iCloud are replaced (or removed when there is no iCloud), so no erased item's id stays behind.
// The weather of the place (a cache outside the user keys) goes with the city; the instant translations kept on the
// device (v2/pending/instant-cache.ts, also outside the user keys) go always. No network call: iCloud is the person's
// own account through the system, and nothing reaches our server.
import { CLOUD_KEYS, type CloudKey } from './cloud'
import { eraseCloud } from './erase-cloud'
import { cacheStorage, deviceStorage, flushStorage, isUserKey, STAMPS_KEY, storageEntries, type KeyValue } from './device'
import { WEATHER_KEY } from '../v2/home/sky/weather'
import { clearInstant } from '../v2/pending/instant-cache'

/** Activity, erased whole. */
export const ACTIVITY_KEYS: readonly string[] = [
  'ask.pending', // the questions still in review
  'imuslim.hifz.v1', // the memorisation plan's review cards (before the juz keys)
  'imuslim.newmuslim.v1', // «المسلم الجديد» and its 30 days
  'imuslim.starter.v1', // the starting path
  'muslim.adhkar.v1', // today's adhkar counts
  'muslim.adhkar.focus.v1', // today's place in the adhkar's reading mode
  'muslim.goals.v1',
  'muslim.home.cards.v1', // «يومك»: the cards' order, shown and hidden, sizes
  'muslim.myEvents.v1', // «مناسباتي» (B16, native/my-calendar.ts): the person's occasions
  'muslim.myFasts.v1', // «صيامي» (B16): the days fasted, and «قضاء رمضان»
  'muslim.prayed.v1', // «صليت»
  'muslim.qada.v1',
  'muslim.reader.places.v1', // the last ayah read in each sura (quran/read/places.ts)
  'muslim.shortcuts.order.v1', // «يومك»: the buttons' order
  'muslim.shortcuts.goalsRow.v1', // «يومك»: «أهدافي» moved once into the first row (Ramadan 1.4.0)
  'muslim.today.state.v1', // «حالي اليوم»
  'muslim.wird.v1', // the memorisation plan
  'muslim.wird.cards.v1', // the hadiths' review cards
  'muslim.ask.recent.v1', // «أسئلتك الأخيرة» (B19, polish/ask/ask-store.ts): the last 20 questions with their replies
  'muslim.ask.saved.v1', // «احفظ الإجابة» (B19): the answers kept to open with no connection
]
/** The memorisation plan's review cards, one key a juz (quran/mushaf/hifz-keys.ts JUZ_KEYS). */
export const isJuzKey = (k: string) => /^imuslim\.hifz\.j\d{2}\.v1$/.test(k)

type Obj = Record<string, unknown>
const omit = (o: Obj, fields: readonly string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !fields.includes(k)))
/** Keys that hold activity beside preferences: what stays of each after the erase (`at`: the erase's time). */
export const ACTIVITY_FIELDS: Record<string, (o: Obj, at: string) => Obj> = {
  // bookmarks, notes and the khatma go; the favourite reciters and the khatma's reminder switch stay
  'muslim.reading.v1': (o) => {
    const ward = o.ward && typeof o.ward === 'object' ? (o.ward as Obj) : null
    return { ...(Array.isArray(o.favReciters) ? { favReciters: o.favReciters } : {}), ...(typeof ward?.reminder === 'boolean' ? { ward: { reminder: ward.reminder } } : {}) }
  },
  // the count goes; the words chosen, the limit, the own words, the vibration and «بعد الصلاة» stay
  'muslim.tasbih.v1': (o) => omit(o, ['day', 'total', 'n', 'step']),
  // the last place read goes, marked with the erase's time so that the place another device read before it does not
  // come back in iCloud's merge field by field (cloud.ts mergeFields); the reading mode, the print, the paper and the
  // other choices stay
  // «منبّه السحور»'s choices stay; the days the person intended to fast (B16 «نويتُ صيامه», native/suhoor.ts days) go
  'muslim.suhoor.v1': (o) => omit(o, ['days']),
  'imuslim.reader.v1': (o, at) => ({ ...omit(o, ['last', 'lastPage']), at: { ...(o.at && typeof o.at === 'object' ? (o.at as Obj) : {}), last: at, lastPage: at } }),
}
/** The reader's key, which keeps the erase's mark even on a phone that never read (iCloud may hold another's place). */
export const READER_KEY = 'imuslim.reader.v1'
const readerMark = (at: string) => JSON.stringify(ACTIVITY_FIELDS[READER_KEY]({}, at))

/** The place: erased only with «اللغة والمدينة». Every key of its prefix, so a place key added later (a new city
 *  waiting for the person's answer after a journey, add-on 0072-add174 #3) goes with the city too. */
export const PLACE_KEYS: readonly string[] = ['muslim.place.v1', 'muslim.place.gpsAt.v1', 'muslim.place.previous.v1']
/** «muslim.place.», taken from the place's key (a literal of its own would read as a key in the storage inventory). */
export const PLACE_PREFIX = PLACE_KEYS[0].slice(0, -'v1'.length)
/** The previous language and the languages requested: erased only with «اللغة والمدينة». */
export const LANG_KEYS: readonly string[] = ['muslim.lang.v1']
/** The settings stay; with «اللغة والمدينة» their two languages go. */
export const SETTINGS_KEY = 'imuslim.settings.v1'
export const SETTINGS_LANG_FIELDS = ['lang', 'content'] as const

/** Kept (decision 104), named so that every key of the inventory has its group (the test checks it). */
export const SETTINGS_KEYS: readonly string[] = [
  SETTINGS_KEY,
  'imuslim.recitation.options.v1',
  'imuslim.reciter.v1',
  'imuslim.voiceChat.v1',
  'muslim.cards.size.v1',
  'muslim.cards.style.v1',
  'muslim.cards.urdu.v1',
  'muslim.hijri.offset.v1',
  'muslim.prayer.minutes.v1',
  'muslim.prayer.v1',
  'muslim.sources.v1',
  'muslim.welcome.v1',
  'muslim.icloud.v1', // «مزامنة آي كلاود» (cloud.ts SYNC_KEY), this device's switch
  'muslim.haptics.v1', // «اهتزاز الأذكار» (adhkar/focus/haptics.ts)
  'muslim.occasions.look.v1', // «مظهر المناسبات» (islamic-art-1224.md, v2/occasions-art/look.ts)
  'muslim.occasions.icon.v1', // «أيقونة المناسبات»: the answer, and the icon to return to while an occasion's is up (native/occasion-icon.ts)
  // The adhkar widget's categories and their order (add-on 0072-add247 §1.4, native/widget-adhkar.ts): a choice made in
  // the widget's own settings, which the system keeps with the widget and the extension writes to the App Group at each
  // reload; the app only reads it back. A setting, kept (decision 104), and an erase here would come back at the next
  // widget sync. Unlike «يومك»'s order (muslim.home.cards.v1, muslim.shortcuts.order.v1), which the erase names.
  'muslim.adhkarWidget.order.v1',
  'muslim.ask.prefs.v1', // «احفظ أسئلتي الأخيرة» and «أعد السؤال تلقائيًا» (B19, polish/ask/ask-store.ts)
  'imuslim.downloads.wifiOnly.v1', // «التنزيل على الواي فاي فقط» and the queue it holds (B22, polish/reciters/wifi-only.ts)
  'muslim.style.v1', // «نمط التصميم» and «المظهر» («حبر», VITE_THEME_INK; theme/ink-prefs.ts)
]
export const ALERT_KEYS: readonly string[] = [
  'imuslim.newmuslim.remind.v1', // «المسلم الجديد»'s «ذكّرني كل يوم» (B17, starter/new-muslim/premium/nm-remind-prefs.ts)
  'imuslim.qibla.remind.v1', // «ذكّرني قبلها» of «الشمس فوق الكعبة» (B20, v2/polish/qibla/qibla-remind-prefs.ts)
  'muslim.adhan.v1',
  'muslim.adhkarReminders.v1',
  'muslim.alertSound.v1',
  'muslim.extraReminders.v1',
  'muslim.fajrAlarm.v1',
  'muslim.occasions.v1',
  'muslim.preAlert.v1',
  'muslim.push.v1',
  'muslim.storyNotif.v1', // «قصة وفائدة» (add-on 0072-add246 §4, native/alert-prefs.ts)
  // 'muslim.suhoor.v1' (Ramadan 1.4.0, native/suhoor.ts): its choices kept, its intended days erased (ACTIVITY_FIELDS)
  'muslim.suhoor.used', // the suhoor alarm was turned on once on this device (native/suhoor-device.ts)
  'muslim.wirdReminder.v1',
  // «مسجدي» and «جامع الجمعة» with «نبّهني وقت الخروج» (B18, daily/saved-mosques.ts): a choice of the alerts, kept
  'muslim.mosques.v1',
]
/** Never erased here: the downloads' lists (the files themselves are removed from «التنزيلات»), when this device
 *  last asked for a rating (the system counts per device), the server's Hijri offset last read (the server's, not
 *  the person's), the record of the keys the person touched (1.4.0's defaults), and the update screen's state on
 *  this device (the server's last reply and «لاحقًا»: not activity, native/update-rules.ts). */
export const NOT_ERASED: readonly string[] = [
  'imuslim.downloads.v1',
  'imuslim.downloads.queue.v1',
  'imuslim.qf.sync.v1',
  'muslim.review.v1',
  'muslim.hijri.global.v1',
  'muslim.hijri.server.v1',
  // «كل شيء يعمل من أول فتح» (1.4.0, native/first-run-defaults.ts): which alert keys the person has touched, and the
  // install's kind; erasing them would turn a choice back into a default
  'muslim.touched.v1',
  'muslim.firstRun.v1',
  // the welcome journey's record: what it asked, the cards closed (native/permission-journey.ts)
  'muslim.journey.v1',
  // the update screen's state on this device (native/update-rules.ts)
  'muslim.update.v1',
  // the day the Eid's gold last fell on this device, once a day (v2/occasions-art/look.ts)
  'muslim.occasions.glitter.v1',
  // the evening «غدًا عيد الفطر» was said late on this device, so it is said once (native/eid-late.ts)
  'muslim.eid.late.v1',
]

export type EraseOptions = { withLangPlace: boolean }
export type ErasePlan = { remove: string[]; write: Record<string, string>; keep: string[] }

const isLangPlace = (key: string) => key.startsWith(PLACE_PREFIX) || LANG_KEYS.includes(key)
/** Erased whole. */
export const erasedKey = (key: string, o: EraseOptions) => ACTIVITY_KEYS.includes(key) || isJuzKey(key) || (o.withLangPlace && isLangPlace(key))
/** Whether a key stays as it is (neither erased nor rewritten), whatever it holds. */
export const keptKey = (key: string, o: EraseOptions) => !erasedKey(key, o) && !(key in ACTIVITY_FIELDS) && !(key === SETTINGS_KEY && o.withLangPlace)

/** What stays of a key that keeps a part (null: nothing). */
export function partKept(key: string, raw: string | null, o: EraseOptions, at = new Date().toISOString()): string | null {
  try {
    const v = JSON.parse(raw ?? 'null') as Obj | null
    if (!v || typeof v !== 'object' || Array.isArray(v)) return key === READER_KEY ? readerMark(at) : null
    const kept = key === SETTINGS_KEY ? (o.withLangPlace ? omit(v, SETTINGS_LANG_FIELDS) : v) : (ACTIVITY_FIELDS[key]?.(v, at) ?? v)
    return Object.keys(kept).length ? JSON.stringify(kept) : null
  } catch {
    return key === READER_KEY ? readerMark(at) : null
  }
}

/** What the erase does with each of the person's keys on the phone. */
export function planErase(entries: Map<string, string>, o: EraseOptions, at = new Date().toISOString()): ErasePlan {
  const plan: ErasePlan = { remove: [], write: {}, keep: [] }
  for (const [key, value] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
    if (!isUserKey(key)) continue
    if (erasedKey(key, o)) plan.remove.push(key)
    else if (keptKey(key, o)) plan.keep.push(key)
    else {
      const kept = partKept(key, value, o, at)
      if (kept === null) plan.remove.push(key)
      else if (kept === value) plan.keep.push(key)
      else plan.write[key] = kept
    }
  }
  if (!entries.has(READER_KEY)) plan.write[READER_KEY] = readerMark(at)
  return plan
}

/** The value a cloud key has in iCloud after the erase: undefined for a key left as it is; a key rewritten here goes as
 *  it is now when two copies of it are «the newest wins» (the settings) or merged field by field with the erased field
 *  marked (the reader), but as erased (null) when they are merged item by item (the bookmarks' key, the tasbih's
 *  count), since a partial value would let another phone's activity merge back; a key erased here, or one this phone
 *  never held that would be, goes as erased. */
export const cloudAfter = (plan: ErasePlan, o: EraseOptions) => (key: CloudKey): string | null | undefined => {
  if (key in plan.write) return CLOUD_KEYS[key] === 'newest' || CLOUD_KEYS[key] === 'fields' ? plan.write[key] : null
  if (plan.remove.includes(key)) return null
  if (plan.keep.includes(key)) return undefined
  return erasedKey(key, o) || key in ACTIVITY_FIELDS ? null : undefined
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
  const stamps = await deps.cloud(cloudAfter(plan, o))
  for (const key of plan.remove) deps.storage.removeItem(key)
  for (const [key, value] of Object.entries(plan.write)) deps.storage.setItem(key, value)
  if (stamps === null) deps.storage.removeItem(STAMPS_KEY)
  else deps.storage.setItem(STAMPS_KEY, stamps)
  if (o.withLangPlace) deps.cache.removeItem(WEATHER_KEY)
  // «ترجمة فورية»'s kept translations (add-on 0072-add243 §5.1): what the person had translated is activity.
  clearInstant(deps.cache)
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
