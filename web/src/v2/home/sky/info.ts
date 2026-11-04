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

const DAY = 86_400_000
export type Row = { label: string; value: string; source: string }
export type Card = { kind: 'moon' | 'star'; title: string; lines: string[]; rows: Row[]; foot?: string }
export const MOON_SOURCE = 'astronomy-engine 2.1.19 (MIT), Umm al-Qura (Intl)'

const numberTag = (lang: Lang) => (lang === 'ar' ? 'ar-SA' : lang)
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
  return { kind: 'moon', title: t.moon, lines, rows: [], foot: MOON_SOURCE }
}

export type StarSources = { stars: string; names: Names['source']; cons: string }
/** The sources as the card names them, short (the data files carry them in full: web/public/sky/*.json). */
export const SHORT = { stars: 'HYG v4.1 (Hipparcos), CC BY-SA 4.0', iau: 'IAU WGSN, HYG v4.1, CC BY-SA 4.0', ar: 'd3-celestial 0.7.35, BSD-3-Clause', cons: 'd3-celestial 0.7.35, BSD-3-Clause' }
export function starCard(cat: Catalog, i: number, names: Names, cons: Cons, _src: StarSources, lang: Lang): Card {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const hip = cat.hip[i]
  const nm = names.names[String(hip)]
  const abbr = cat.cons[cat.con[i]] ?? ''
  const c = cons.names[abbr]
  const conName = c ? (lang === 'ar' ? c.ar : (c[lang as 'fr'] ?? (lang === 'en' ? c.en : c.la))) || c.la : abbr
  const rows: Row[] = []
  if (nm?.ar) rows.push({ label: t.arName, value: nm.ar, source: SHORT.ar })
  if (nm?.iau) rows.push({ label: t.iauName, value: nm.iau, source: SHORT.iau })
  rows.push({ label: t.magnitude, value: num(lang, cat.mag[i], 2), source: SHORT.stars })
  if (conName) rows.push({ label: t.constellation, value: conName, source: SHORT.cons })
  const pc = cat.dist[i]
  const ly = pc > 0 ? pc * 3.26156 : NaN
  rows.push({ label: t.distance, value: Number.isFinite(ly) ? fill(t.lightYears, { n: num(lang, ly < 100 ? Math.round(ly * 10) / 10 : Math.round(ly), ly < 100 ? 1 : 0) }) : t.unknown, source: SHORT.stars })
  // the title: the name in the reader's language where the source has one, else the IAU name, else its catalogue number
  const title = (lang === 'ar' && nm?.ar) || nm?.iau || (nm?.bayer ? `${nm.bayer} ${c?.la ?? abbr}` : `HIP ${hip}`)
  return { kind: 'star', title, lines: [], rows }
}
/** The name written beside a star on the zoomed map (the same rule as the card's title, without the catalogue number). */
export function starLabel(cat: Catalog, i: number, names: Names, lang: Lang): string | null {
  const nm = names.names[String(cat.hip[i])]
  if (!nm) return null
  return (lang === 'ar' && nm.ar) || nm.iau || null
}
