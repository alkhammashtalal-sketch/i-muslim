// «سماء» improvements 4 and 9: what a tap shows. The Moon: its Hijri night (the app's own Umm al-Qura calendar with
// the user's offset; after sunset the night belongs to the next day) and its phase (astronomy-engine). A star: its
// names, magnitude, constellation and distance, each from its source as it is (web/public/sky/*.json), and nothing
// where the source has nothing. No name is made up.
import type { Lang } from '../../../../../shared/api'
import { hijriText } from '../../../daily/hijri'
import { bodies, nightOf, phaseName, type LatLng, type PhaseName } from './engine/astro'
import type { Catalog, Cons } from './engine/draw'
import type { Names } from './engine/load'
import { SKY_TEXT, fill } from './strings'
import { numberLocale } from '../../../i18n/digits'

const DAY = 86_400_000
/** `ltr`: a number written left to right in its own isolate (a minus sign before the digits). */
export type Row = { label: string; value: string; source: string; ltr?: boolean }
/** 'weather': Open-Meteo's credit card (weather-credit.ts; only behind its build switch), with its `link`. */
export type Card = { kind: 'moon' | 'star' | 'weather'; title: string; lines: string[]; rows: Row[]; foot?: string; link?: { href: string; text: string } }
export const MOON_SOURCE = 'astronomy-engine 2.1.19 (MIT), Umm al-Qura (Intl)'
/** In Arabic, the sources in Arabic words (CLAUDE.md §8: no Latin inside Arabic text); the full credits, with their
 *  Latin names and licences, are on «المصادر والشكر», which the card links to. */
export const SOURCES_AR = {
  stars: 'فهرس النجوم المفتوح، من قياسات القمر الصناعي هيباركوس',
  ar: 'أسماء النجوم العربية في مكتبة الخرائط السماوية المفتوحة',
  cons: 'مكتبة الخرائط السماوية المفتوحة',
  moon: 'محسوب بمكتبة فلكية مفتوحة، والتاريخ بتقويم أم القرى',
}
const LATIN = /[A-Za-z]/
/** A magnitude as the reader's digits, a true minus sign (U+2212) before them when negative. */
export function magnitudeText(lang: Lang, m: number) {
  const s = new Intl.NumberFormat(numberTag(lang), { maximumFractionDigits: 2, minimumFractionDigits: 2, signDisplay: 'never' }).format(Math.abs(m))
  return (m < 0 ? '\u2212' : '') + s
}

const numberTag = (lang: Lang) => numberLocale(lang)
const num = (lang: Lang, n: number, digits = 0) => new Intl.NumberFormat(numberTag(lang), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n)

export type MoonFacts = { phase: PhaseName; litPercent: number; evening: boolean; sunUp: boolean; hijriAt: Date }
/** The facts behind the Moon's card, for `at` in the place (its time zone decides the local date). */
export function moonFacts(at: Date, place: LatLng & { timeZone: string }): MoonFacts {
  const b = bodies(at, place)
  const n = nightOf(at, place)
  return { phase: phaseName(b.elongation), litPercent: Math.round(b.fraction * 100), evening: n.evening, sunUp: n.sunUp, hijriAt: new Date(at.getTime() + (n.evening ? DAY : 0)) }
}
export function moonCard(at: Date, place: LatLng & { timeZone: string }, lang: Lang, hijriOffset: number): Card {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const f = moonFacts(at, place)
  const date = hijriText(f.hijriAt, lang, hijriOffset, place.timeZone)
  const lines = [t.phases[f.phase], fill(t.lit, { n: num(lang, f.litPercent) })]
  if (date) lines.unshift(fill(f.sunUp ? t.today : t.night, { date }))
  return { kind: 'moon', title: t.moon, lines, rows: [], foot: lang === 'ar' ? SOURCES_AR.moon : MOON_SOURCE }
}

export type StarSources = { stars: string; names: Names['source']; cons: string }
/** The sources as the card names them, short (the data files carry them in full: web/public/sky/*.json). */
export const SHORT = { stars: 'HYG v4.1 (Hipparcos), CC BY-SA 4.0', iau: 'IAU WGSN, HYG v4.1, CC BY-SA 4.0', ar: 'd3-celestial 0.7.35, BSD-3-Clause', cons: 'd3-celestial 0.7.35, BSD-3-Clause' }
/** The Sharia review (add-on 0072-add155 §2.3, Talal's decision in 0072-add156 §1.4): nothing in the sky ties a star to
 *  rain, luck or a day («من قال مُطرنا بنوء كذا وكذا فذلك كافر بي»، HadeethEnc 65010, agreed upon). A star whose
 *  traditional Arabic name is one of the «سعود» (luck) or names rain or a naw' («سعد السعود»، «سعد مطر»…) shows neither
 *  that name nor the international name made from it («Sadalsuud», «Matar»): it is «a star in …» like any unnamed one. */
export const OMEN_NAME = /سعد|مطر|نوء|أنواء|نحس/
/** The names a star shows: none when its Arabic name is an omen's (OMEN_NAME). */
export function shownNames(nm: Names['names'][string] | undefined): Names['names'][string] | undefined {
  if (!nm || !OMEN_NAME.test(nm.ar ?? '')) return nm
  return { ...nm, ar: '', iau: '' }
}

export function starCard(cat: Catalog, i: number, names: Names, cons: Cons, _src: StarSources, lang: Lang): Card {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const hip = cat.hip[i]
  const nm = shownNames(names.names[String(hip)])
  const abbr = cat.cons[cat.con[i]] ?? ''
  const c = cons.names[abbr]
  const conName = c ? (lang === 'ar' ? c.ar : (c[lang as 'fr'] ?? (lang === 'en' ? c.en : c.la))) || c.la : abbr
  const ar = lang === 'ar'
  const rows: Row[] = []
  if (nm?.ar) rows.push({ label: t.arName, value: nm.ar, source: ar ? SOURCES_AR.ar : SHORT.ar })
  // the international (Latin) name only outside the Arabic interface
  if (nm?.iau && !ar) rows.push({ label: t.iauName, value: nm.iau, source: SHORT.iau })
  rows.push({ label: t.magnitude, value: magnitudeText(lang, cat.mag[i]), source: ar ? SOURCES_AR.stars : SHORT.stars, ltr: true })
  if (conName && !(ar && LATIN.test(conName))) rows.push({ label: t.constellation, value: conName, source: ar ? SOURCES_AR.cons : SHORT.cons })
  const pc = cat.dist[i]
  const ly = pc > 0 ? pc * 3.26156 : NaN
  rows.push({ label: t.distance, value: Number.isFinite(ly) ? fill(t.lightYears, { n: num(lang, ly < 100 ? Math.round(ly * 10) / 10 : Math.round(ly), ly < 100 ? 1 : 0) }) : t.unknown, source: ar ? SOURCES_AR.stars : SHORT.stars })
  // the title: the Arabic name in Arabic, else «a star in …»; elsewhere the IAU name, else its designation
  const title = ar ? nm?.ar || fill(t.starIn, { c: conName && !LATIN.test(conName) ? conName : '' }).trim() : nm?.iau || (nm?.bayer ? `${nm.bayer} ${c?.la ?? abbr}` : `HIP ${hip}`)
  return { kind: 'star', title, lines: [], rows }
}
/** The name written beside a star on the zoomed map (the same rule as the card's title, without the catalogue number). */
export function starLabel(cat: Catalog, i: number, names: Names, lang: Lang): string | null {
  const nm = shownNames(names.names[String(cat.hip[i])])
  if (!nm) return null
  // in Arabic only the Arabic names (no Latin among them); elsewhere the IAU name
  return lang === 'ar' ? nm.ar || null : nm.iau || null
}
