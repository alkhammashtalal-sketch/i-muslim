// «الأذان القادم» in «فحص الأذان» (Talal 20 Dec 16:00, relay/w1/talal-1220-adhan.md: «لاحظت ان هذا الاصدار … يجي وقت
// الاذان بالضبط معاي. ما هو زي الثاني لا يجي قبل الاذان بشوية»): one read-only line, so two phones compare by two
// screenshots. It says the next prayer the phone itself holds (an AlarmKit alarm or a notification, as the system
// gives it back) to the second, the calculation method, the place, and the prayer's minutes when they are not zero.
// Pure (no Capacitor): worker/test/adhan-diag-1220.test.ts. What it reads: adhan-check-device.ts readNext.
import { countsApart, numberLocale, timeOptions } from '../i18n/digits'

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

/** The zone's offset from UTC at `at`, in minutes (from the wall clock Intl gives there; no `longOffset`, absent in
 *  iOS before 15.4). */
export function offsetMinutes(at: number, timeZone: string): number {
  const p = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(at))
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0)
  const wall = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour') % 24, n('minute'), n('second'))
  return Math.round((wall - Math.floor(at / 1000) * 1000) / 60_000)
}

/** An offset in the language's digits, «+٣», "+5:30", "-4" (no letters: no «UTC» inside the Arabic). */
export function offsetText(minutes: number, lang: string): string {
  const f = (n: number, two = false) => new Intl.NumberFormat(numberLocale(lang), { useGrouping: false, minimumIntegerDigits: two ? 2 : 1 }).format(n)
  const a = Math.abs(minutes)
  const h = Math.floor(a / 60)
  const m = a % 60
  return `${minutes < 0 ? '-' : '+'}${f(h)}${m ? `:${f(m, true)}` : ''}`
}

export type NextWords = { nextNone: string; nextAdjust: string; nextPhoneTime: string; nextPhoneZone: string }

/** A word with its value, the value joined to the words by no-break spaces (never alone on a line). */
const fillJoined = (words: string, key: string, value: string) => words.replace(new RegExp(` ?\\{${key}\\} ?`), (t) => t.replace(/ /g, '\u00a0').replace(`{${key}}`, value))

/** The line: the prayer and its time (in the place's zone, as the times page shows it), the same moment on the phone's
 *  own clock when the phone's zone is not the place's (the independent review, condition 1: a wrong zone on one phone
 *  must show), the method, the place, the prayer's minutes when not zero, and the phone's own zone, joined by « · », or by the comma beside numbers whose zero is a dot (i18n/digits.ts countsApart). */
export function nextLine(o: { lang: string; next: Scheduled | null; prayerName: (p: NextPrayer) => string; method: string; place: string | null; adjust: Partial<Record<NextPrayer, number>>; words: NextWords; timeZone?: string; phoneZone?: string; now?: number }): string {
  const parts: string[] = []
  const when = o.next?.at ?? o.now ?? Date.now()
  const phoneOffset = o.phoneZone ? offsetMinutes(when, o.phoneZone) : null
  const placeOffset = o.timeZone ? offsetMinutes(when, o.timeZone) : null
  if (o.next) {
    parts.push(`${o.prayerName(o.next.prayer)} ${secondsTime(o.next.at, o.lang, o.timeZone ?? o.phoneZone)}`)
    if (phoneOffset !== null && placeOffset !== null && phoneOffset !== placeOffset)
      parts.push(fillJoined(o.words.nextPhoneTime, 't', secondsTime(o.next.at, o.lang, o.phoneZone)))
  } else parts.push(o.words.nextNone)
  parts.push(o.method)
  if (o.place) parts.push(o.place)
  const m = o.next ? (o.adjust[o.next.prayer] ?? 0) : 0
  // The number never wraps alone onto a line of its own (Urdu on the SE): no-break spaces on either side of it.
  if (m) parts.push(fillJoined(o.words.nextAdjust, 'n', signedMinutes(m, o.lang)))
  if (phoneOffset !== null) parts.push(fillJoined(o.words.nextPhoneZone, 'z', offsetText(phoneOffset, o.lang)))
  return countsApart(parts.join(' · '), o.lang)
}
