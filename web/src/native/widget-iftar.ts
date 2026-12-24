// «العدّ إلى الإفطار» in the widgets and on the watch (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §3): on a
// fasting day, from its Fajr to its Maghrib, the time left until iftar; on any other moment the next fasting day.
// A fasting day is one of Ramadan's (the occasions engine's, as the suhoor alarm), or an optional day the person turned
// the suhoor alarm on for: that is their own word, and the app does not suppose a fast of itself. The days only named
// («الصيام القادم») are the fasting calendar's recommended ones too, never a day «لا يُصام».
// The times are the prayer engine's, already in the widgets' days: nothing is computed here. Pure but for its words.
// Machine translations but Arabic and English, like the rest of the interface; the later languages in their packs.
import type { Lang } from '../../../shared/api'
import type { BaseLang } from '../../../shared/langs'
import { fill } from '../v2/daily/format'
import { withPacks } from '../i18n/pack-core'
import { occasionOnDay, type OccasionConfig } from '../occasions/engine'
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
 *  circles), whether the count runs on it (`fast`) or it is only named as the next fasting day, and where a tap goes:
 *  the Ramadan page on Ramadan's days, the fasting calendar on the others. */
export type WidgetIftarDay = { date: string; from: number; to: number; at: string; day: string; weekday: string; fast: boolean; url: string }
/** The Swift side reads it as it is (Shared/PrayerPlan.swift IftarPlan.Block), the widgets and the watch both. */
export type WidgetIftar = { title: string; next: string; days: WidgetIftarDay[] }

type BuiltDay = { date: string; weekday: string; gregorianShort: string; times: { key: string; at: number; text: string }[] }

/** At most this many days ahead: a whole Ramadan and what follows it. */
export const IFTAR_DAYS = 45

export function widgetIftar(
  days: readonly BuiltDay[],
  offset: number,
  prefs: Pick<SuhoorPrefs, 'on' | 'monThu' | 'white'> & Partial<Pick<SuhoorPrefs, 'days'>>,
  lang: Lang,
  occasions?: OccasionConfig,
): WidgetIftar {
  const w = IFTAR_WIDGET[lang] ?? IFTAR_WIDGET.en
  const out: WidgetIftarDay[] = []
  for (const d of days.slice(0, IFTAR_DAYS)) {
    const [y, m, dd] = d.date.split('-').map(Number)
    const day = { y, m, d: dd }
    // Ramadan's days whatever the suhoor alarm's switch; the optional ones only when the person turned them on.
    const fast = suhoorReason(day, offset, { ...prefs, on: true, monThu: prefs.on && prefs.monThu, white: prefs.on && prefs.white }, occasions) !== null
    if (!fast && fastDayYmd(day, offset)?.kind !== 'recommended') continue
    const fajr = d.times.find((t) => t.key === 'fajr')
    const maghrib = d.times.find((t) => t.key === 'maghrib')
    // no Fajr or no Maghrib that day (the high latitudes): no count, and nothing invented in its place
    if (!fajr || !maghrib || maghrib.at <= fajr.at) continue
    out.push({ date: d.date, from: fajr.at, to: maghrib.at, at: fill(w.at, { time: maghrib.text }), day: d.gregorianShort, weekday: d.weekday, fast, url: occasionOnDay('ramadan', day, offset, occasions) ? 'imuslim://today/ramadan' : 'imuslim://today/calendar' })
  }
  return { title: (RAMADAN[lang] ?? RAMADAN.en).leftIftar, next: w.next, days: out }
}
