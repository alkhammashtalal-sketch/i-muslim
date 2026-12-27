// Prayer times on the device (reply 0031-add10, §1), with adhan 4.4.4 (MIT, pinned). Nothing leaves the device.
// Default: Umm al-Qura (Fajr 18.5°, Isha 90 minutes after Maghrib), Asr by the majority (Shafi'i) shadow, the
// recommended high-latitude rule, and the nearest-day polar resolution. In Ramadan Umm al-Qura's Isha is 120 minutes
// after Maghrib: adhan does not add it, so we add 30 minutes (adhan's own docs; SPA: «ساعتان بين المغرب والعشاء في
// رمضان»). Dhuhr is adhan's solar transit (the zawal) rounded to the nearest minute: up to 30 s before the zawal.
// Past 44° three of adhan's times are held against the sun itself (prayer-edge.ts): its one step fails where the sun only
// just reaches an angle.
import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PolarCircleResolution, type PrayerTimes } from 'adhan'
import { hijriParts } from './hijri'
import { edgeTimes } from './prayer-edge'
import { prayerNow } from './prayer-window'

export const METHODS = ['UmmAlQura', 'MuslimWorldLeague', 'Egyptian', 'Karachi', 'Dubai', 'Kuwait', 'Qatar', 'Singapore', 'Turkey', 'Tehran', 'NorthAmerica', 'MoonsightingCommittee'] as const
export type Method = (typeof METHODS)[number]
export type AsrSchool = 'shafi' | 'hanafi'
export type LatLng = { lat: number; lng: number }
/** A place with its clock, where it is known: near the date line the civil day is the clock's (askedDate). */
export type PlaceAt = LatLng & { timeZone?: string }
export type Ymd = { y: number; m: number; d: number }

export type PrayerOptions = {
  method?: Method
  asr?: AsrSchool
  /** 'auto' (default): Umm al-Qura's Ramadan Isha whenever the date falls in Ramadan by the Umm al-Qura calendar. */
  ramadan?: 'auto' | boolean
  /** Minutes the user adds to each time (settings). */
  adjust?: Partial<Record<'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', number>>
}

export type DayTimes = {
  fajr: Date
  sunrise: Date
  dhuhr: Date
  asr: Date
  maghrib: Date
  isha: Date
  /** Suhoor ends at Fajr; iftar is at Maghrib. */
  suhoorEnd: Date
  iftar: Date
  /** As adhan's SunnahTimes: the middle of the night and the start of its last third (for tahajjud), Maghrib to Fajr. */
  midnight: Date
  lastThird: Date
  method: Method
  asrSchool: AsrSchool
  ramadanIsha: boolean
}

const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

/** One formatter a zone, kept: making one is most of the cost, and the widgets' file asks for a civil date a thousand times. */
const DAY_IN = new Map<string, Intl.DateTimeFormat>()
/** The civil date (y, m, d) at a place, from an instant and the place's IANA time zone. */
export function ymdIn(at: Date, timeZone: string): Ymd {
  let f = DAY_IN.get(timeZone)
  if (!f) DAY_IN.set(timeZone, (f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })))
  const p = f.formatToParts(at)
  const n = (t: string) => Number(p.find((x) => x.type === t)!.value)
  return { y: n('year'), m: n('month'), d: n('day') }
}

/** adhan's own object for one civil day at one place, with the app's settings: the one the home's next-prayer line and
 *  the date card's sky both read (add-on 0071-add16 §4, web/src/v2/daily/day-clock.ts), and the one dayTimes reads. */
export type DayObject = { pt: PrayerTimes; method: Method; asrSchool: AsrSchool; ramadanIsha: boolean }

/** The method whose Isha is two hours after Maghrib in Ramadan (added here, adhan does not). */
export const ramadanIshaApplies = (method: Method) => method === 'UmmAlQura'

/** adhan's parameters for a method and an Asr school, at a place (its high-latitude rule): the ones the times are
 *  computed with, and the ones «كيف تُحسب المواقيت» reads (add-on 0072-add174 §2, method-explain.ts). */
export function methodParams(method: Method, asrSchool: AsrSchool, at?: LatLng) {
  const params = CalculationMethod[method]()
  params.madhab = asrSchool === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi
  // adhan asks for a seventh of the night above 48° north alone: as far south (Ushuaia, Punta Arenas) it kept the middle of the night,
  // whose Isha came after the Fajr that follows it. One part of the night for one latitude, on either side (the coordinator, 25 December
  // 2026, item 9); in the south on the nights the sun does not reach the angle alone (item 25; prayer-edge.ts byAngle).
  if (at) params.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(Math.abs(at.lat), at.lng))
  params.polarCircleResolution = PolarCircleResolution.AqrabYaum
  return params
}

/** The date the library is asked for, so that its noon falls on `day` at the place. The library goes by the longitude's day;
 *  in Samoa, Tonga, the Line Islands of Kiribati and the eastern tip of Chukotka the clock is a day ahead of that (what it
 *  gave for today was tomorrow's, and the app said «Fajr» all day). Only past 150° can the two differ. */
function askedDate(at: PlaceAt, day: Ymd): Date {
  let k = 0
  if (at.timeZone && Math.abs(at.lng) > 150) {
    const noon = ymdIn(new Date(Date.UTC(day.y, day.m - 1, day.d, 12) - at.lng * 240_000), at.timeZone)
    k = (Date.UTC(day.y, day.m - 1, day.d) - Date.UTC(noon.y, noon.m - 1, noon.d)) / DAY_MS
  }
  return new Date(day.y, day.m - 1, day.d + k)
}

export function dayObject(at: PlaceAt, day: Ymd, opts: PrayerOptions = {}): DayObject {
  const method: Method = opts.method ?? 'UmmAlQura'
  const asrSchool: AsrSchool = opts.asr ?? 'shafi'
  const coords = new Coordinates(at.lat, at.lng)
  const params = methodParams(method, asrSchool, at)
  const inRamadan = opts.ramadan === 'auto' || opts.ramadan === undefined ? isRamadan(day) : opts.ramadan
  const ramadanIsha = ramadanIshaApplies(method) && inRamadan
  for (const k of ORDER) params.adjustments[k] = opts.adjust?.[k] ?? 0
  if (ramadanIsha) params.adjustments.isha += 30
  return { pt: edgeTimes(coords, askedDate(at, day), params), method, asrSchool, ramadanIsha }
}

/** Times for one civil day at one place. adhan reads the date from the Date's local fields, so it gets a local
 *  midnight carrying the place's (y, m, d); the results are absolute instants, shown in the place's time zone. */
export function dayTimes(at: PlaceAt, day: Ymd, opts: PrayerOptions = {}): DayTimes {
  return timesOf(dayObject(at, day, opts))
}

/** So many seconds after Maghrib, to the nearest minute as adhan rounds. */
function intoNight(maghrib: Date, seconds: number): Date {
  const t = new Date(maghrib.getTime() + seconds * 1000)
  const s = t.getUTCSeconds()
  return new Date(t.getTime() + (s >= 30 ? 60 - s : -s) * 1000)
}

/** The day's times from adhan's object. */
export function timesOf({ pt: t, method, asrSchool, ramadanIsha }: DayObject): DayTimes {
  const next = edgeTimes(t.coordinates, new Date(t.date.getFullYear(), t.date.getMonth(), t.date.getDate() + 1), t.calculationParameters).fajr
  const night = (next.getTime() - t.maghrib.getTime()) / 1000
  return {
    fajr: t.fajr,
    sunrise: t.sunrise,
    dhuhr: t.dhuhr,
    asr: t.asr,
    maghrib: t.maghrib,
    isha: t.isha,
    suhoorEnd: t.fajr,
    iftar: t.maghrib,
    midnight: intoNight(t.maghrib, night / 2),
    lastThird: intoNight(t.maghrib, night * (2 / 3)),
    method,
    asrSchool,
    ramadanIsha,
  }
}

/** Ramadan by the Umm al-Qura calendar at noon UTC of that civil day, read in UTC (in the phone's own zone it is the next
 *  day from UTC+12 on); false when the calendar is unavailable. */
export function isRamadan(day: Ymd): boolean {
  const h = hijriParts(new Date(Date.UTC(day.y, day.m - 1, day.d, 12)), 0, 'UTC')
  return h?.month === 9
}

/** The next of the five prayers (sunrise excluded) after `now`, looking into tomorrow after Isha: from the one source of
 *  the prayer state (add-on 0072-add271 §1, prayer-window.ts), with the days either side of today's noon at the place
 *  (the old look-ahead of 36 hours skipped to the day after tomorrow after an early Isha). */
export function nextPrayer(place: LatLng, now: Date, timeZone: string, opts: PrayerOptions = {}): { name: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; at: Date } {
  const at = { ...place, timeZone }
  const today = dayTimes(at, ymdIn(now, timeZone), opts)
  const noon = today.dhuhr.getTime()
  const yesterday = dayTimes(at, ymdIn(new Date(noon - DAY_MS), timeZone), opts)
  const tomorrow = dayTimes(at, ymdIn(new Date(noon + DAY_MS), timeZone), opts)
  const w = prayerNow(yesterday, today, tomorrow, now)
  return { name: w.next, at: w.nextAt }
}
const DAY_MS = 86_400_000

/** "HH:MM" in the place's time zone (24-hour, Latin digits; the interface localises). */
export const hhmm = (d: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
