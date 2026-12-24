// «العدّ إلى الإفطار» in the widgets and on the watch (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §3): on a
// fasting day, from its Fajr to its Maghrib, the time left until iftar; on any other moment the next fasting day.
// A fasting day is one of Ramadan's (the occasions engine's, as the suhoor alarm), or an optional day the person turned
// the suhoor alarm on for: that is their own word, and the app does not suppose a fast of itself. The days only named
// («الصيام القادم») are the fasting calendar's recommended ones too, never a day «لا يُصام».
// The times are the prayer engine's, already in the widgets' days: nothing is computed here. Pure but for its words.
// The app may stay closed for days, so a day the moon decides waits for its announcement (Talal's coordinator, 24 Dec 2026:
// the Eid is not said by calculation): neither counted nor passed over for a later one until the server's calendar was
// read when that day was already known (waits, below); the widget then asks for the app to be opened.
// Machine translations but Arabic and English, like the rest of the interface; the later languages in their packs.
import type { Lang } from '../../../shared/api'
import type { BaseLang } from '../../../shared/langs'
import { fill } from '../v2/daily/format'
import { withPacks } from '../i18n/pack-core'
import { hijriOfDay, occasionOnDay, type OccasionConfig } from '../occasions/engine'
import { fastDayYmd } from '../v2/daily/fasting-model'
import { RAMADAN } from '../v2/daily/ramadan/strings-ramadan'
import { suhoorReason, type SuhoorPrefs } from './suhoor'

export type IftarWords = { name: string; desc: string; at: string; next: string }
const IFTAR_WIDGET_BASE: Record<BaseLang, IftarWords> = {
  ar: { name: 'الإفطار', desc: 'العدّ إلى الإفطار في أيام الصيام.', at: 'الإفطار {time}', next: 'الصيام القادم' },
  en: { name: 'Iftar', desc: 'The countdown to iftar on fasting days.', at: 'Iftar at {time}', next: 'Next fast' },
  ur: { name: 'افطار', desc: 'روزے کے دنوں میں افطار تک باقی وقت۔', at: 'افطار {time}', next: 'اگلا روزہ' },
  id: { name: 'Berbuka', desc: 'Hitung mundur waktu berbuka pada hari puasa.', at: 'Berbuka {time}', next: 'Puasa berikutnya' },
  ms: { name: 'Berbuka', desc: 'Kiraan masa berbuka pada hari puasa.', at: 'Berbuka {time}', next: 'Puasa seterusnya' },
  tr: { name: 'İftar', desc: 'Oruç günlerinde iftara kalan süre.', at: 'İftar {time}', next: 'Sıradaki oruç' },
  fr: { name: 'Iftar', desc: 'Le temps restant jusqu’à l’iftar les jours de jeûne.', at: 'Iftar à {time}', next: 'Prochain jeûne' },
  es: { name: 'Iftar', desc: 'El tiempo que falta para el iftar en los días de ayuno.', at: 'Iftar a las {time}', next: 'Próximo ayuno' },
  bn: { name: 'ইফতার', desc: 'রোজার দিনে ইফতার পর্যন্ত বাকি সময়।', at: 'ইফতার {time}', next: 'পরবর্তী রোজা' },
  hi: { name: 'इफ़्तार', desc: 'रोज़े के दिनों में इफ़्तार तक बाक़ी समय।', at: 'इफ़्तार {time}', next: 'अगला रोज़ा' },
}
export const IFTAR_WIDGET = withPacks<IftarWords>('web/src/native/widget-iftar.ts#IFTAR_WIDGET', IFTAR_WIDGET_BASE)

/** One day: `from` its Fajr and `to` its Maghrib (ms), «الإفطار ٥:٤٣ م», «الاثنين ٨ فبراير» and «الاثنين» (the small
 *  circles), whether the count runs on it (`fast`) or it is only named as the next fasting day, whether it waits for the
 *  announcement (`wait`, then neither), and where a tap goes: the Ramadan page on Ramadan's days, the fasting calendar on
 *  the others. */
export type WidgetIftarDay = { date: string; from: number; to: number; at: string; day: string; weekday: string; fast: boolean; wait?: true; url: string }
/** The Swift side reads it as it is (Shared/PrayerPlan.swift IftarPlan.Block), the widgets and the watch both. */
export type WidgetIftar = { title: string; next: string; days: WidgetIftarDay[] }

type BuiltDay = { date: string; weekday: string; gregorianShort: string; times: { key: string; at: number; text: string }[] }

/** At most this many days ahead: a whole Ramadan and what follows it. */
export const IFTAR_DAYS = 45

type Ymd = { y: number; m: number; d: number }
const plus = (day: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(day.y, day.m - 1, day.d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
/** The day's midnight in Riyadh, where the announcement is made: by then the evening that decides the day has passed. */
const midnight = (day: Ymd) => Date.UTC(day.y, day.m - 1, day.d) - 3 * 3_600_000
/** An Eid or a day of Tashreeq. */
const forbidden = (h: { day: number; month: number } | null) => !!h && ((h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13))

/**
 * A day whose fast the moon still decides, the server's calendar last read at `readAt`:
 *   - the day after the 29th of Ramadan is its thirtieth or the Eid, whichever the calendar says: a read on that day itself;
 *   - a day that is an Eid or of Tashreeq if its month began a day or two earlier or later (two: two months not read): a
 *     read since that month began.
 */
export function waits(day: Ymd, offset: number, readAt: number | null): boolean {
  const read = readAt ?? -Infinity
  const before = hijriOfDay(plus(day, -1), offset)
  if (before?.month === 9 && before.day === 29) return read < midnight(day)
  const h = hijriOfDay(day, offset)
  if (!h || ![-2, -1, 1, 2].some((k) => forbidden(hijriOfDay(day, offset + k)))) return false
  return read < midnight(plus(day, 1 - h.day))
}

export function widgetIftar(
  days: readonly BuiltDay[],
  offset: number,
  prefs: Pick<SuhoorPrefs, 'on' | 'monThu' | 'white'> & Partial<Pick<SuhoorPrefs, 'days'>>,
  lang: Lang,
  /** The server's calendar as last read (store.ts lastServerHijri): its switches, and when it was read, null when never. */
  server: { occasions?: OccasionConfig; at: number | null },
): WidgetIftar {
  const { occasions } = server
  const w = IFTAR_WIDGET[lang] ?? IFTAR_WIDGET.en
  const out: WidgetIftarDay[] = []
  for (const d of days.slice(0, IFTAR_DAYS)) {
    const [y, m, dd] = d.date.split('-').map(Number)
    const day = { y, m, d: dd }
    // Ramadan's days whatever the suhoor alarm's switch; the optional ones only when the person turned them on.
    const fast = suhoorReason(day, offset, { ...prefs, on: true, monThu: prefs.on && prefs.monThu, white: prefs.on && prefs.white }, occasions) !== null
    const moon = waits(day, offset, server.at)
    // One that waits stays in the list, to say nothing of a fast on it, where a fast is expected: the day after the 29th of
    // Ramadan (even where the calendar has the Eid) and a day the person turned on. A day only named is left out.
    const wait = moon && (fast || occasionOnDay('ramadan', plus(day, -1), offset, occasions))
    if (!wait && (moon || (!fast && fastDayYmd(day, offset)?.kind !== 'recommended'))) continue
    const fajr = d.times.find((t) => t.key === 'fajr')
    const maghrib = d.times.find((t) => t.key === 'maghrib')
    // no Fajr or no Maghrib that day (the high latitudes): no count, and nothing invented in its place
    if (!fajr || !maghrib || maghrib.at <= fajr.at) continue
    out.push({ date: d.date, from: fajr.at, to: maghrib.at, at: fill(w.at, { time: maghrib.text }), day: d.gregorianShort, weekday: d.weekday, fast: fast && !wait, ...(wait ? { wait: true as const } : {}), url: occasionOnDay('ramadan', day, offset, occasions) ? 'imuslim://today/ramadan' : 'imuslim://today/calendar' })
  }
  return { title: (RAMADAN[lang] ?? RAMADAN.en).leftIftar, next: w.next, days: out }
}
