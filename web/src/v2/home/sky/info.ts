// «سماء» improvements 4 and 9: what a tap shows. The Moon: its Hijri night (the app's own Umm al-Qura calendar with
// the user's offset; after sunset the night belongs to the next day) and its phase (astronomy-engine). A star: its
// names, magnitude, constellation and distance, each from its source as it is (web/public/sky/*.json), and nothing
// where the source has nothing. No name is made up.
import type { Lang } from '../../../../../shared/api'
import { hijriText } from '../../../daily/hijri'
import { bodies, nightOf, phaseName, type LatLng, type PhaseName, type PlanetId, type PlanetPlace } from './engine/astro'
import type { Catalog, Cons } from './engine/draw'
import type { Names } from './engine/load'
import { SKY_TEXT, fill } from './strings'
import { numberLocale } from '../../../i18n/digits'
import { pronounce } from './pronounce'
import { HERITAGE_HIPS } from './heritage/heritage-hips'
import { langDir } from '../../../../../shared/langs'

const DAY = 86_400_000
/** `ltr`: a number written left to right in its own isolate (a minus sign before the digits). */
/** `sub`: under the value, on its own line and in its own isolate (add-on 0072-add157 §3): the Arabic name's
 *  pronunciation in the reader's letters, and a constellation's own name. */
export type Row = { label: string; value: string; source: string; ltr?: boolean; sub?: string }
/** 'weather': Open-Meteo's credit card (weather-credit.ts, D6), with its `link`. */
/** `heritage`: a named star's Arab and Muslim heritage (add-on 0072-add247 §3, heritage/heritage.ts), shown under the
 *  fields by heritage/StarHeritage.tsx; only on a star whose lines the book gives. */
export type Card = { kind: 'moon' | 'star' | 'weather'; title: string; lines: string[]; rows: Row[]; foot?: string; link?: { href: string; text: string }; heritage?: { hip: number; lang: Lang } }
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
export const OMEN_NAME = /سعد|سعود|مطر|نوء|أنواء|نحس/
/** add-on 0072-add157 §3.3: no name of a god, a goddess or a divine being of any mythology, in any language. The IAU
 *  names (and their Arabic-letter copies in d3-celestial) that are such names; each with its reason in
 *  web/public/sky/names-ar.json (starMythIau, starMythAr), built by scripts/sky/names-ar-table.py. */
export const MYTH_IAU = new Set(['Atlas', 'Electra', 'Maia', 'Merope', 'Taygeta', 'Celaeno', 'Asterope', 'Pleione', 'Alcyone', 'Prima Hyadum', 'Secunda Hyadum', 'Castor', 'Pollux', 'Porrima', 'Ran', 'Tonatiuh', 'Tupã', 'Xihe', 'Kamuy', 'Mago', 'Taiyi', 'Tianyi'])
export const MYTH_AR = new Set(['إيزيس', 'أطلس', 'إلكترا', 'مايا', 'ميروب', 'تيجيتا', 'سيلاينو', 'أستيروب', 'بليون', 'السيون', 'بريما هيادم', 'هيادم الثانية', 'ران', 'توناتيه', 'تائييي', 'تيانيي'])
/** The names a star shows: none when its Arabic name is an omen's (OMEN_NAME); never a god's name (MYTH_IAU, MYTH_AR). */
export function shownNames(nm: Names['names'][string] | undefined): Names['names'][string] | undefined {
  if (!nm) return nm
  if (OMEN_NAME.test(nm.ar ?? '')) return { ...nm, ar: '', iau: '' }
  const arBase = (nm.ar ?? '').replace(/\s+[0-9]+$/, '').trim()
  const ar = MYTH_AR.has(arBase) ? '' : nm.ar
  const iau = MYTH_IAU.has(nm.iau ?? '') ? '' : nm.iau
  return ar === nm.ar && iau === nm.iau ? nm : { ...nm, ar, iau }
}

/** The Arabic name of a star with its vowels (to read its pronunciation), when it is an Arabic name and not the IAU
 *  name written in Arabic letters (web/public/sky/names-ar.json). */
function starVoc(names: Names, hip: number): string {
  const x = names.ar2?.stars[String(hip)]
  return x?.kind === 'arabic' ? (x.voc ?? '') : ''
}
/** A constellation's name in `lang` (add-on 0072-add157 §3): the Arabic name first, with its pronunciation in the
 *  reader's letters, then its own name in the reader's language when that name is no god's or myth figure's; with no
 *  Arabic name in the sources, the IAU English name. Arabic: the Arabic name alone. */
export function consName(abbr: string, cons: Cons, names: Names, lang: Lang): string {
  const p = consParts(abbr, cons, names, lang)
  return [p.name, p.sub].filter(Boolean).join(' · ')
}
/** consName in its two parts: the name (Arabic first), and under it its pronunciation and its own name. */
export function consParts(abbr: string, cons: Cons, names: Names, lang: Lang): { name: string; sub: string } {
  const one = (name: string) => ({ name, sub: '' })
  const c = cons.names[abbr]
  const a2 = names.ar2?.constellations[abbr]
  const ar = a2 ? a2.ar : c?.ar ?? ''
  if (lang === 'ar') return one(ar)
  if (!c && !a2) return one(abbr)
  const myth = new Set([...(names.ar2?.consMyth['*'] ?? []), ...(names.ar2?.consMyth[lang] ?? [])])
  // d3-celestial writes some spaces as U+2005: plain spaces here
  const own = (c ? ((c as unknown as Record<string, string | undefined>)[lang] ?? c.en) || '' : '').replace(/\s+/g, ' ').trim()
  const local = own && !myth.has(abbr) ? own : ''
  if (!names.ar2) return one(local || c?.la || abbr)
  if (!ar) return one((c?.en ?? '').replace(/\s+/g, ' ').trim() || abbr)
  const pron = pronounce(a2!.voc, lang)
  return { name: ar, sub: [pron, local].filter(Boolean).join(' · ') }
}

export function starCard(cat: Catalog, i: number, names: Names, cons: Cons, _src: StarSources, lang: Lang): Card {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const hip = cat.hip[i]
  const nm = shownNames(names.names[String(hip)])
  const abbr = cat.cons[cat.con[i]] ?? ''
  const c = cons.names[abbr]
  const ar = lang === 'ar'
  const cp = names.ar2 ? consParts(abbr, cons, names, lang) : null
  const conName = cp ? cp.name : c ? (ar ? c.ar : (c[lang as 'fr'] ?? (lang === 'en' ? c.en : c.la))) || c.la : abbr
  const voc = nm?.ar ? starVoc(names, hip) : ''
  const pron = !ar && voc ? pronounce(voc, lang) : ''
  const rows: Row[] = []
  // the Arabic name first in every language (add-on 0072-add157 §3), with its pronunciation in the reader's letters;
  // outside Arabic an Arabic-letter copy of a foreign name is not an Arabic name, and is not shown
  if (nm?.ar && (ar || !names.ar2 || voc)) rows.push({ label: t.arName, value: nm.ar, ...(pron ? { sub: pron } : {}), source: ar ? SOURCES_AR.ar : SHORT.ar })
  // the international (Latin) name only outside the Arabic interface
  if (nm?.iau && !ar) rows.push({ label: t.iauName, value: nm.iau, source: SHORT.iau })
  rows.push({ label: t.magnitude, value: magnitudeText(lang, cat.mag[i]), source: ar ? SOURCES_AR.stars : SHORT.stars, ltr: true })
  if (conName && !(ar && LATIN.test(conName))) rows.push({ label: t.constellation, value: conName, ...(cp?.sub ? { sub: cp.sub } : {}), source: ar ? SOURCES_AR.cons : SHORT.cons })
  const pc = cat.dist[i]
  const ly = pc > 0 ? pc * 3.26156 : NaN
  rows.push({ label: t.distance, value: Number.isFinite(ly) ? fill(t.lightYears, { n: num(lang, ly < 100 ? Math.round(ly * 10) / 10 : Math.round(ly), ly < 100 ? 1 : 0) }) : t.unknown, source: ar ? SOURCES_AR.stars : SHORT.stars })
  // the title: the Arabic name (outside Arabic with its pronunciation under it), else the IAU name, else «a star in …»
  // in Arabic or the designation elsewhere (with the constellation's abbreviation when its Latin name is a myth's)
  const conAr = ar ? conName : ''
  const mythLa = names.ar2?.consMyth['*']?.includes(abbr)
  const desig = nm?.bayer ? `${nm.bayer} ${mythLa ? abbr : c?.la ?? abbr}` : `HIP ${hip}`
  const title = ar
    ? nm?.ar || (conAr && !LATIN.test(conAr) ? fill(t.starIn, { c: conAr }) : t.star)
    : (pron && nm?.ar) || nm?.iau || desig
  return { kind: 'star', title, lines: pron ? [pron] : [], rows, ...(HERITAGE_HIPS.has(hip) ? { heritage: { hip, lang } } : {}) }
}
/** The name written beside a star on the zoomed map (the same rule as the card's title, without the catalogue number):
 *  in Arabic the Arabic name; elsewhere the Arabic name's pronunciation in the reader's letters, else the IAU name. */
export function starLabel(cat: Catalog, i: number, names: Names, lang: Lang): string | null {
  const hip = cat.hip[i]
  const nm = shownNames(names.names[String(hip)])
  if (!nm) return null
  if (lang === 'ar') return nm.ar || null
  const voc = nm.ar ? starVoc(names, hip) : ''
  return (voc && pronounce(voc, lang)) || nm.iau || null
}

// ---- The sky viewer (release 1.3.1, add-on 0072-add236 §4): a planet's card and the direction words.
/** The five planets' Arabic names, plain and with their vowels (to read their pronunciation by rule, as the stars').
 *  New entries, pending the Sharia reviewer's sign-off (the board's open decision 3). */
export const PLANET_AR: Record<PlanetId, { ar: string; voc: string }> = {
  mercury: { ar: 'عطارد', voc: 'عُطَارِد' },
  venus: { ar: 'الزهرة', voc: 'الزُّهَرَة' },
  mars: { ar: 'المريخ', voc: 'المِرِّيخ' },
  jupiter: { ar: 'المشتري', voc: 'المُشْتَرِي' },
  saturn: { ar: 'زحل', voc: 'زُحَل' },
}
/** A planet's name as the map writes it: in Arabic the Arabic name; elsewhere its pronunciation in the reader's letters. */
export function planetLabel(id: PlanetId, lang: Lang): string {
  return lang === 'ar' ? PLANET_AR[id].ar : pronounce(PLANET_AR[id].voc, lang)
}
/** An azimuth (degrees from north through east) as the words of the eight directions, made from the four points'
 *  own words («جنوب غرب»): no new word per language. */
export function directionName(az: number, lang: Lang): string {
  const p = (SKY_TEXT[lang] ?? SKY_TEXT.ar).points
  const k = Math.round((((az % 360) + 360) % 360) / 45) % 8
  return [p.n, `${p.n} ${p.e}`, p.e, `${p.s} ${p.e}`, p.s, `${p.s} ${p.w}`, p.w, `${p.n} ${p.w}`][k]
}
/** The comma that joins two parts of a value (decision 276): «، » in the Arabic-script languages (the right-to-left ones of
 *  shared/langs: ar, ur, fa, ps, ku), «, » in every other. */
export const joinComma = (lang: string): string => (langDir(lang) === 'rtl' ? '، ' : ', ')
export function planetCard(p: PlanetPlace, lang: Lang): Card {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const ar = lang === 'ar'
  const src = ar ? SOURCES_AR.moon : 'astronomy-engine 2.1.19 (MIT)'
  const pron = ar ? '' : pronounce(PLANET_AR[p.id].voc, lang)
  const dir = directionName(p.az, lang)
  const alt = Math.round(p.alt)
  const rows: Row[] = [
    { label: t.arName, value: PLANET_AR[p.id].ar, ...(pron ? { sub: pron } : {}), source: '' },
    { label: t.v.direction, value: alt > 0 ? `${dir}${joinComma(lang)}${fill(t.v.aboveHorizon, { n: num(lang, alt) })}` : dir, source: src },
    { label: t.magnitude, value: magnitudeText(lang, p.mag), source: src, ltr: true },
  ]
  return { kind: 'star', title: planetLabel(p.id, lang), lines: [t.v.planet], rows }
}
