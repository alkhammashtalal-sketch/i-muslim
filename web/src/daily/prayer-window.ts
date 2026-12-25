// The one source of the prayer state (add-on 0072-add271 §1): for any instant, the prayer whose time is current, when
// and why that time ends, the next of the five and its time, the period when none is current, and the span the
// progress bar measures. Every bound with its quoted source and link in docs/prayer-windows.md: Fajr until sunrise;
// from sunrise to Dhuhr no obligatory prayer is current; Dhuhr until Asr; Asr until Maghrib (its necessity time; the
// yellowing is not computed, no approved source computes it); Maghrib until Isha; Isha until the middle of the night
// (adhan's SunnahTimes: Maghrib + half of Maghrib → next Fajr, Ibn Uthaymeen's «من غروب إلى طلوع الفجر»); after it, until
// Fajr, a period of its own, worded on what both sheikhs say (the chosen time of Isha has ended).
// Pure: it reads three days' times from dayTimes (web/src/daily/prayer.ts), never computes a time itself. The web
// surfaces read it through prayerState (web/src/v2/daily/prayer-state.ts); the iOS widgets read its output from the
// App Group file (web/src/native/widget-data.ts `windows`, WidgetData.swift `window(at:)`).
import type { DayTimes } from './prayer'

export type Five = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
/** What ends the current prayer's time: the next time on the page, or the middle of the night. */
export type EndReason = 'sunrise' | 'asr' | 'maghrib' | 'isha' | 'midnight' | 'fajr'
/** `prayer`: one of the five is current; `after_sunrise`: sunrise → Dhuhr; `after_midnight`: midnight → Fajr. */
export type Period = 'prayer' | 'after_sunrise' | 'after_midnight'

export type PrayerWindow = {
  from: Date
  to: Date
  current: Five | null
  /** The current prayer's start (its time). */
  currentStart: Date | null
  currentEndsAt: Date | null
  endReason: EndReason | null
  next: Five
  nextAt: Date
  period: Period
  /** The span the bar measures: the current prayer's time, or the wait (`kind: 'wait'`) until the next. */
  bar: { from: Date; to: Date; kind: 'prayer' | 'wait' }
}

export type PrayerNow = PrayerWindow & {
  /** How much of the bar's span has passed at the instant, 0…1. */
  done: number
}

type Times = Pick<DayTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'midnight'>

const ok = (d: Date | undefined) => !!d && Number.isFinite(d.getTime())

/** The windows from yesterday's Asr to tomorrow's Fajr, in order and without gaps. */
export function prayerWindows(yesterday: Times, today: Times, tomorrow: Times): PrayerWindow[] {
  const out: PrayerWindow[] = []
  const prayer = (name: Five, from: Date, to: Date, endReason: EndReason, next: Five, nextAt: Date) => {
    if (!(to > from)) return
    out.push({ from, to, current: name, currentStart: from, currentEndsAt: to, endReason, next, nextAt, period: 'prayer', bar: { from, to, kind: 'prayer' } })
  }
  const wait = (period: Exclude<Period, 'prayer'>, from: Date, to: Date, next: Five) => {
    if (!(to > from)) return
    out.push({ from, to, current: null, currentStart: null, currentEndsAt: null, endReason: null, next, nextAt: to, period, bar: { from, to, kind: 'wait' } })
  }
  // Isha until the middle of its night; where the middle comes at or before Isha (far north), until Fajr.
  const isha = (d: Times, nextFajr: Date) => {
    if (ok(d.midnight) && d.midnight > d.isha && d.midnight < nextFajr) {
      prayer('isha', d.isha, d.midnight, 'midnight', 'fajr', nextFajr)
      wait('after_midnight', d.midnight, nextFajr, 'fajr')
    } else prayer('isha', d.isha, nextFajr, 'fajr', 'fajr', nextFajr)
  }
  // An evening's prayer may enter after the clock's midnight (Vigo, 22 June 2027: Isha at 00:19; Bodø, 14 July: Maghrib at
  // 00:42): until it does, the one before it is current. Where a method's minutes put Isha past the next Fajr, until Fajr.
  prayer('asr', yesterday.asr, yesterday.maghrib, 'maghrib', 'maghrib', yesterday.maghrib)
  if (yesterday.isha < today.fajr) prayer('maghrib', yesterday.maghrib, yesterday.isha, 'isha', 'isha', yesterday.isha)
  else prayer('maghrib', yesterday.maghrib, today.fajr, 'fajr', 'fajr', today.fajr)
  isha(yesterday, today.fajr)
  prayer('fajr', today.fajr, today.sunrise, 'sunrise', 'dhuhr', today.dhuhr)
  wait('after_sunrise', today.sunrise, today.dhuhr, 'dhuhr')
  prayer('dhuhr', today.dhuhr, today.asr, 'asr', 'asr', today.asr)
  prayer('asr', today.asr, today.maghrib, 'maghrib', 'maghrib', today.maghrib)
  prayer('maghrib', today.maghrib, today.isha, 'isha', 'isha', today.isha)
  isha(today, tomorrow.fajr)
  return out
}

/** The state at an instant, from the three days around the place's civil date of that instant. */
export function prayerNow(yesterday: Times, today: Times, tomorrow: Times, now: Date): PrayerNow {
  const all = prayerWindows(yesterday, today, tomorrow)
  const t = now.getTime()
  const w = all.find((x) => x.from.getTime() <= t && t < x.to.getTime()) ?? (t < all[0].from.getTime() ? all[0] : all[all.length - 1])
  const span = w.bar.to.getTime() - w.bar.from.getTime()
  const done = span > 0 ? Math.min(1, Math.max(0, (t - w.bar.from.getTime()) / span)) : 0
  return { ...w, done }
}
