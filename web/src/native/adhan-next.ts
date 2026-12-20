// «الأذان القادم» in «فحص الأذان» (Talal 20 Dec 16:00, relay/w1/talal-1220-adhan.md: «لاحظت ان هذا الاصدار … يجي وقت
// الاذان بالضبط معاي. ما هو زي الثاني لا يجي قبل الاذان بشوية»): one read-only line, so two phones compare by two
// screenshots. It says the next prayer the phone itself holds (an AlarmKit alarm or a notification, as the system
// gives it back) to the second, the calculation method, the place, and the prayer's minutes when they are not zero.
// Pure (no Capacitor): worker/test/adhan-diag-1220.test.ts. What it reads: adhan-check-device.ts readNext.
import { numberLocale, timeOptions } from '../i18n/digits'

export const NEXT_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type NextPrayer = (typeof NEXT_PRAYERS)[number]
const isPrayer = (k: unknown): k is NextPrayer => (NEXT_PRAYERS as readonly unknown[]).includes(k)

/** A pending notification as diagnose() gives it: `fire` the system's own date (an absolute trigger), `at` the app's. */
export type PendingItem = { kind?: string; at?: string; fire?: string }
/** An alarm as AdhanAlarm.available() gives it: its fixed date in ms. */
export type HeldAlarm = { at?: number; prayer?: string }
export type Scheduled = { prayer: NextPrayer; at: number; via: 'alarm' | 'notification' }

const parse = (s: string | undefined) => (s && s !== 'unknown' ? Date.parse(s) : NaN)

/** The soonest prayer after `now` that the phone holds; at the same second the alarm, which is what rings. */
export function nextScheduled(pending: readonly PendingItem[], alarms: readonly HeldAlarm[], now: number): Scheduled | null {
  const all: Scheduled[] = []
  for (const a of alarms) if (isPrayer(a.prayer) && Number.isFinite(a.at) && a.at! > now) all.push({ prayer: a.prayer, at: a.at!, via: 'alarm' })
  for (const p of pending) {
    if (!isPrayer(p.kind)) continue
    const fire = parse(p.fire)
    const at = Number.isFinite(fire) ? fire : parse(p.at)
    if (Number.isFinite(at) && at > now) all.push({ prayer: p.kind, at, via: 'notification' })
  }
  all.sort((x, y) => Math.floor(x.at / 1000) - Math.floor(y.at / 1000) || (x.via === 'alarm' ? -1 : 1) - (y.via === 'alarm' ? -1 : 1))
  return all[0] ?? null
}

/** «٥:٠٩:٠٠ ص» / "5:09:00 AM": the time to the second in the language's digits, in the place's zone as the times page
 *  shows it (`timeZone`), else the phone's own. */
export function secondsTime(at: number, lang: string, timeZone?: string): string {
  const loc = numberLocale(lang)
  return new Intl.DateTimeFormat(loc, { ...(timeZone ? { timeZone } : {}), ...timeOptions(loc), second: '2-digit' }).format(new Date(at))
}

/** A whole number of minutes with its sign, in the language's digits («+١», "-2"). The sign is written here, not by
 *  Intl's signDisplay: that adds a bidi mark (U+061C, U+200E) that the interface's font drew as a box in Urdu. */
export function signedMinutes(n: number, lang: string): string {
  return `${n < 0 ? '-' : '+'}${new Intl.NumberFormat(numberLocale(lang), { useGrouping: false, maximumFractionDigits: 0 }).format(Math.abs(n))}`
}

export type NextWords = { nextNone: string; nextAdjust: string }

/** The line: the prayer and its time, the method, the place, and the prayer's minutes when not zero, joined by « · ». */
export function nextLine(o: { lang: string; next: Scheduled | null; prayerName: (p: NextPrayer) => string; method: string; place: string | null; adjust: Partial<Record<NextPrayer, number>>; words: NextWords; timeZone?: string }): string {
  const parts: string[] = []
  if (o.next) parts.push(`${o.prayerName(o.next.prayer)} ${secondsTime(o.next.at, o.lang, o.timeZone)}`)
  else parts.push(o.words.nextNone)
  parts.push(o.method)
  if (o.place) parts.push(o.place)
  const m = o.next ? (o.adjust[o.next.prayer] ?? 0) : 0
  // The number never wraps alone onto a line of its own (Urdu on the SE): no-break spaces on either side of it.
  if (m) parts.push(o.words.nextAdjust.replace(/ ?\{n\} ?/, (t) => t.replace(/ /g, '\u00a0').replace('{n}', signedMinutes(m, o.lang))))
  return parts.join(' · ')
}
