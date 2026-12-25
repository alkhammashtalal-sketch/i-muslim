// What the daily screens keep on the device (localStorage, wrapped: private modes may refuse it). Nothing is sent.
import { API_BASE, api } from '../../api/base'
import { deviceZone, PLACE_EVENT, savedPlace, type Place } from '../../daily/location'
import { setHijriCalendar } from '../../daily/hijri'
import { autoRule, type Adjust } from '../../daily/method-auto'
import { METHODS, type AsrSchool, type Method } from '../../daily/prayer'
import { deviceStorage } from '../../storage/device'
import { afterMs } from '../../anylang/timeout'
import { eidDays, parseOccasionConfig, type OccasionConfig } from '../../occasions/engine'
import { calendarOf, dayNumber, monthAbout, parseMonths, shiftsOf } from '../../../../shared/hijri-months'

const get = <T,>(key: string, fallback: T): T => {
  try {
    const v = deviceStorage.getItem(key)
    return v == null ? fallback : (JSON.parse(v) as T)
  } catch {
    return fallback
  }
}
const set = (key: string, v: unknown) => {
  try {
    deviceStorage.setItem(key, JSON.stringify(v))
  } catch {
    // storage unavailable: the choice lives for this visit only
  }
}

/** The method as the user chose it: «تلقائي حسب البلد» (add-on 0071-add13 §1) or one of the twelve by hand. */
export type MethodChoice = Method | 'auto'
/** The Asr school as the user chose it: by default the one the country's table prints (add-on 0071-add15 §1.2). */
export type AsrChoice = AsrSchool | 'auto'
/** The user's own minutes per prayer (add-on 0072-add69 §3): to follow a mosque's or a local table, by their hand,
 *  never a guess of ours (add-on 0071-add17 §1). Added to whatever the method and the country give. */
export type MyMinutes = Partial<Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', number>>
/** Each prayer's own minutes, at most this many either way: a mosque's table, not another method; and with the
 *  country's few minutes still within the 30 the server keeps for the web's bells (worker/src/push/routes.ts). */
export const MY_MINUTES_MAX = 15
export const MY_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type PrayerChoices = { choice: MethodChoice; asrChoice: AsrChoice; mine?: MyMinutes }
/** What the times use: the chosen method or the country's, the chosen Asr or the country's, and the country's
 *  precaution minutes when the method is the country's own (web/src/daily/method-auto.ts). */
export type PrayerPrefs = PrayerChoices & { method: Method; asr: AsrSchool; adjust: Adjust }
const PRAYER_KEY = 'muslim.prayer.v1'
/** The stored shape's version: 2 since «تلقائي» (add-on 0071-add15 §1); without it, a record of 1.0. */
const PRAYER_V = 2

/** The times' settings for choices at a place. */
export function resolvePrayer(c: PrayerChoices, place: Place | null): PrayerPrefs {
  const rule = autoRule(place)
  return {
    choice: c.choice,
    asrChoice: c.asrChoice,
    method: c.choice === 'auto' ? rule.method : c.choice,
    asr: c.asrChoice === 'auto' ? (rule.asr ?? 'shafi') : c.asrChoice,
    adjust: withMine(c.choice === 'auto' ? { ...rule.adjust } : {}, c.mine),
  }
}

/** The country's minutes (or none) and the user's own, added prayer by prayer; a prayer at 0 is left out. */
function withMine(base: Adjust, mine: MyMinutes | undefined): Adjust {
  const out: Adjust = { ...base }
  for (const k of MY_PRAYERS) {
    const n = (out[k] ?? 0) + (mine?.[k] ?? 0)
    if (n) out[k] = n
    else delete out[k]
  }
  return out
}

/** Whole minutes within ±MY_MINUTES_MAX, the five prayers only; anything else is dropped. */
export function cleanMine(x: unknown): MyMinutes {
  const out: MyMinutes = {}
  if (!x || typeof x !== 'object') return out
  for (const k of MY_PRAYERS) {
    const v = (x as Record<string, unknown>)[k]
    if (typeof v === 'number' && Number.isFinite(v)) {
      const n = Math.max(-MY_MINUTES_MAX, Math.min(MY_MINUTES_MAX, Math.trunc(v)))
      if (n) out[k] = n
    }
  }
  return out
}
const MINE_KEY = 'muslim.prayer.minutes.v1'

/** The options dayTimes takes, from resolved settings. */
export const prayerOptions = (p: Pick<PrayerPrefs, 'method' | 'asr' | 'adjust'>) => ({ method: p.method, asr: p.asr, adjust: p.adjust })

const isMethod = (m: unknown): m is Method => typeof m === 'string' && (METHODS as readonly string[]).includes(m)

/** The stored choices. Nothing stored: automatic. A record of 1.0 ({ method, asr }, written when the sheet was used):
 *  its Umm al-Qura is automatic, since 1.0 had nothing else (add-on 0071-add15 §1.1); another method stays chosen;
 *  its Hanafi Asr was chosen by hand and stays, while its majority Asr was 1.0's default and becomes the country's. */
export function loadPrayerChoices(): PrayerChoices {
  const p = get<{ v?: unknown; method?: unknown; asr?: unknown } | null>(PRAYER_KEY, null) ?? {}
  // The user's own minutes in a key of their own, so the record above stays as 1.0 and 1.1 wrote it.
  const mine = cleanMine(get<unknown>(MINE_KEY, null))
  const withM = (c: PrayerChoices): PrayerChoices => (Object.keys(mine).length ? { ...c, mine } : c)
  if (p.v === PRAYER_V)
    return withM({ choice: isMethod(p.method) ? p.method : 'auto', asrChoice: p.asr === 'hanafi' || p.asr === 'shafi' ? p.asr : 'auto' })
  return withM({ choice: isMethod(p.method) && p.method !== 'UmmAlQura' ? p.method : 'auto', asrChoice: p.asr === 'hanafi' ? 'hanafi' : 'auto' })
}

/** The settings the times use at a place (by default the saved one). */
export const loadPrayerPrefs = (place: Place | null = savedPlace()): PrayerPrefs => resolvePrayer(loadPrayerChoices(), place)

export const savePrayerPrefs = (c: PrayerChoices) => {
  set(PRAYER_KEY, { v: PRAYER_V, method: c.choice, asr: c.asrChoice })
  // Only when given: a caller that passes no minutes leaves the user's as they are; {} sets them back to the calculation.
  if (c.mine !== undefined) set(MINE_KEY, cleanMine(c.mine))
  // The iOS widgets' times follow the calculation (reply 0046).
  window.dispatchEvent(new Event('muslim:widgets'))
}

const OFFSET_KEY = 'muslim.hijri.offset.v1'
export const loadHijriOffset = () => Math.max(-2, Math.min(2, Math.trunc(get<number>(OFFSET_KEY, 0)) || 0))
export const saveHijriOffset = (n: number) => {
  set(OFFSET_KEY, Math.max(-2, Math.min(2, Math.trunc(n))))
  // The widgets' Hijri date takes the same offset (native/widget-data.ts): write their file again now, not only when
  // the app next comes to the front (add-on 0072-add23 §4.6).
  window.dispatchEvent(new Event('muslim:widgets'))
  // …and the app plans its reminders of al-ayyam al-bid again on the new date (add-on 0072-add30 §5, NativeDevice.tsx).
  window.dispatchEvent(new Event('muslim:hijri'))
}

/** The global Hijri offset from our server's config file (public/config/hijri.json, set after the Supreme Court's
 *  announcement); 0 when it cannot be read. The web reads the static file; the iOS/Android app reads the server's
 *  through /api/config/hijri with the connection, and the copy inside the app without it (reply 0037 §3.4). */
export const hijriHref = () => (API_BASE ? api('/api/config/hijri') : '/config/hijri.json')
/** How long one read of the server's offset serves (fake-clock run F2, r140/fake-clock-run-1.md): it was read once for
 *  the life of the process, so every plan of a warm open sent the offset from before the announcement, and the native
 *  sides took it over their own fresher read (the suhoor of a day outside Ramadan rang). Now a plan made later than this
 *  after the last read reads it again, and so does the first plan after each return to the foreground
 *  (forgetGlobalOffset); the calls of one open share one read. A clock set back reads it again too. */
export const GLOBAL_OFFSET_TTL_MS = 5 * 60_000
/** The read gives up after this (the independent review of fakeclock-fix-140, condition F2): a plan, a bell tap and the
 *  widgets wait on it, and a slow server held a tap 3 s; on a timeout the last offset read well stands. afterMs
 *  (anylang/timeout.ts) is a controller and a timer, as iOS 15 has no AbortSignal.timeout; api/client.ts's timeoutSignal
 *  is the same, but that module carries build-time globals and would close a loop store → client → review → store. */
export const GLOBAL_OFFSET_TIMEOUT_MS = 4_000
let globalOffset: { read: Promise<ServerHijri>; at: number } | null = null
/** The last offset read well (Ramadan 1.4.0): a failed read gives it, never 0 over a known +1 (the suhoor's first night
 *  and the native sides take it, suhoor-device.ts). */
export const GLOBAL_OFFSET_KEY = 'muslim.hijri.global.v1'
export const lastGlobalOffset = () => Math.max(-2, Math.min(2, Math.trunc(get<number>(GLOBAL_OFFSET_KEY, 0)) || 0))
/** The rest of the same file's last good read (occasions-148): when it was read (ms, by this device's clock) and the
 *  occasions' kill switches and hours (occasions/engine.ts). The time goes to the native sides with the offset, so they
 *  keep the fresher of the page's value and their own background read (fake-clock F2: never a stale offset over a newer
 *  one); the occasions stand when the server cannot be reached. */
export const SERVER_HIJRI_KEY = 'muslim.hijri.server.v1'
/** What the server's /api/config/hijri gave last: the offset, the occasions' part, and when (null: never read well).
 *  `months`: a shift for each month it names (shared/hijri-months.ts); null: a file of before them, whose one `offset` is
 *  for its month alone, `of` (the month it was first seen about). */
export type ServerHijri = { offset: number; occasions: OccasionConfig; at: number | null; months?: Record<string, number> | null; of?: number | null }
export function lastServerHijri(): ServerHijri {
  const x = get<{ at?: unknown; occasions?: unknown; months?: unknown; of?: unknown } | null>(SERVER_HIJRI_KEY, null)
  const at = typeof x?.at === 'number' && Number.isFinite(x.at) ? x.at : null
  return { offset: lastGlobalOffset(), occasions: parseOccasionConfig(x?.occasions), at, months: parseMonths(x?.months), of: typeof x?.of === 'number' ? x.of : null }
}
const today = (t = Date.now()) => {
  const d = new Date(t)
  return dayNumber({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })
}
/** The months as announced, and the Eids announced to this person, into the calendar every Hijri date goes by
 *  (daily/hijri.ts): from the kept file as the app starts, again with each good read and each change of the place. */
function applyCalendar(s: ServerHijri) {
  if (get(SERVER_HIJRI_KEY, null) === null && get(GLOBAL_OFFSET_KEY, null) === null) return void setHijriCalendar(undefined)
  const of = s.offset ? (s.of ?? monthAbout(null, today(s.at ?? undefined))) : null
  const shifts = s.months ? shiftsOf(s.months) : new Map(of === null ? [] : [[of, s.offset] as const])
  setHijriCalendar(calendarOf(shifts, eidDays(s.occasions, [savedPlace()?.timeZone, deviceZone()])))
}
export const refreshHijriCalendar = () => applyCalendar(lastServerHijri())
refreshHijriCalendar()
if (typeof window !== 'undefined') window.addEventListener?.(PLACE_EVENT, refreshHijriCalendar)
/** Told of each good read of the server's file as it arrives, whoever asked for it (occasions/occasion-store.ts and
 *  eid-store.ts: an Eid called off, or moved to another day, leaves the screen and the reminders at once). */
const onServerHijri = new Set<(s: ServerHijri) => void>()
export const whenServerHijri = (f: (s: ServerHijri) => void) => void onServerHijri.add(f)
/** The app came back to the foreground (NativeDevice.tsx): the next plan reads the server's offset again. */
export const forgetGlobalOffset = () => {
  globalOffset = null
}
/** One read of the server's file serves the offset and the occasions alike (the same TTL, the same give-up). */
export function loadServerHijri(): Promise<ServerHijri> {
  const now = Date.now()
  if (globalOffset && now >= globalOffset.at && now - globalOffset.at < GLOBAL_OFFSET_TTL_MS) return globalOffset.read
  const read = fetch(hijriHref(), { signal: afterMs(GLOBAL_OFFSET_TIMEOUT_MS) })
    .then(async (r) => {
      if (!r.ok) throw new Error(String(r.status))
      // with no network the app's offline layer answers (native/offline.ts), status 200, and says when it was read (0: the
      // app's own copy): never a fresh word of the server
      const from = r.headers?.get?.('x-read-at') ?? null
      return { j: (await r.json()) as { offset?: unknown; occasions?: unknown; months?: unknown } | null, from: from === null ? null : Number(from) || 0 }
    })
    .then(({ j, from }): ServerHijri => {
      const last = lastServerHijri()
      // «{"offset": n}» with n whole: −2 to 2. A file whose offset is missing or spoilt leaves the offset as it was, and its
      // `occasions` still stand: an Eid called off, or a switch turned off, always arrives (the review of 24 December)
      const o = j?.offset
      const good = (typeof o === 'number' || (typeof o === 'string' && !!o.trim())) && Number.isInteger(Number(o))
      const said = !!j?.occasions && typeof j.occasions === 'object' && !Array.isArray(j.occasions)
      if (!good && !said) return last
      // what the phone kept is taken only where it is the later word (a slow answer that came after the page had given up),
      // and with the time it came
      if (from !== null && last.at !== null && from < last.at) return last
      const v = good ? Math.max(-2, Math.min(2, Number(o))) : last.offset
      const occasions = parseOccasionConfig(j!.occasions)
      const at = from === null ? Date.now() : from || null
      const months = parseMonths(j!.months)
      // the older number is for its own month alone: the one it was first seen about
      const of = months || !v ? null : v === last.offset && last.of != null ? last.of : monthAbout(null, today(at ?? undefined))
      if (good) set(GLOBAL_OFFSET_KEY, v)
      set(SERVER_HIJRI_KEY, { at, occasions, ...(months ? { months } : {}), ...(of === null ? {} : { of }) })
      const s: ServerHijri = { offset: v, occasions, at, months, of }
      applyCalendar(s)
      for (const f of onServerHijri) f(s)
      return s
    })
    .catch(() => lastServerHijri())
  globalOffset = { read, at: now }
  return read
}
export const loadGlobalOffset = (): Promise<number> => loadServerHijri().then((r) => r.offset)
