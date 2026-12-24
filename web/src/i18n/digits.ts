// Each language's own digits (add-on 0072-add152 §1, Talal: «تكون نفس أرقام اللغة»). Every number the interface writes
// goes through Intl.NumberFormat / Intl.DateTimeFormat with the locale this file gives: the language's CLDR default
// numbering system, named in the tag (-u-nu-…) wherever a browser's ICU may differ from CLDR's current default (a plain
// 'ar' gives Latin digits in current Chrome and Node, Eastern Arabic in older ones). No hand-written digit maps.
//   ar        arab     ٠١٢٣٤٥٦٧٨٩
//   ur        arabext  ۰۱۲۳۴۵۶۷۸۹  Talal's decision: CLDR's own default for ur is latn
//   fa, ps    arabext  ۰۱۲۳۴۵۶۷۸۹  (CLDR's default; for later languages)
//   ku (ckb)  arab     ٠١٢٣٤٥٦٧٨٩  (CLDR's default for Central Kurdish, the Kurdish of the sources)
//   bn        beng     ০১২৩৪৫৬৭৮৯  (CLDR's default)
//   others    CLDR's default: latn for en, id, ms, tr, fr, es and hi (CLDR keeps hi on latn, deva being its native
//             system only), and whatever CLDR gives a later language (mr deva, my mymr …).
// No imports: the Worker reads web/src/daily/notify-text.ts, which takes its digits from here.

const NAMED: Record<string, string> = { ar: 'arab', ur: 'arabext', fa: 'arabext', ps: 'arabext', ckb: 'arab', bn: 'beng' }
// The tag of a later language where its plain code would give another script or language (shared/langs.ts `tag`): uz is
// Latin to CLDR, the app's Uzbek Cyrillic; ku is Kurmanji in Latin to CLDR, the app's Kurdish Central Kurdish (ckb) in
// Arabic script; tl is fil to CLDR.
const SCRIPT_TAG: Record<string, string> = { uz: 'uz-Cyrl', zh: 'zh-Hans', ku: 'ckb', tl: 'fil' }

// Where this engine carries no dates for a language, Intl falls to the device's own language (an Arabic phone wrote
// a Yoruba date as «الجمعة، 6 نوفمبر 2026»): Chrome and Android's WebView have no Central Kurdish or Yoruba, and only
// a stub of Azerbaijani («M11», «Fri»); Safari and Node have all three. There the nearest locale that does write them
// stands in, its digits still the language's own: Central Kurdish takes Iraqi Arabic (تشرين الثاني, as Sorani says
// تشرینی دووەم), Yoruba and Azerbaijani English, as the app does for any interface it lacks (add-on 0072-add152 §3).
// Pashto, Hausa, Somali and Bosnian too (visual-158, add-on 0072-add158 §2.2): Chrome and its web view have none of
// them (Bosnian a stub, «2026 M11 9»), and an Arabic phone wrote their dates in Arabic, Pashto's numbers in Latin
// digits («4:45 ص»). Pashto takes Afghanistan's Dari (fa-AF), which writes the same Solar Hijri dates as CLDR's
// Pashto on Safari and Node, in the same Eastern Arabic digits; Hausa, Somali and Bosnian English, as Yoruba.
const NEAREST: Record<string, string> = { ckb: 'ar-IQ', yo: 'en', az: 'en', ps: 'fa-AF', ha: 'en', so: 'en', bs: 'en' }
// CLDR has no Umm al-Qura month names for Central Kurdish (it writes «Jumada I» in Latin letters inside the Kurdish
// date, Safari and Node alike): there its Hijri dates take Iraqi Arabic's (جمادى الأولى) on every engine.
const HIJRI_NEAREST: Record<string, string> = { ckb: 'ar-IQ' }
// Where the FormatJS polyfill now writes a language's dates (intl-polyfill.ts, add-on 0072-add159: Pashto, Hausa, Somali
// and Bosnian on Chrome and Android's web view), its own tag stands, and the polyfill writes the date in it.
const POLYFILLED = new Set<string>()
/** Called by intl-polyfill.ts once the polyfill writes the language's dates. */
export const markPolyfilled = (lang: string) => void POLYFILLED.add(lang)
/** The locale that stands in for a language the engine has no dates for (NEAREST above), or the language itself. */
export const nearestLocale = (lang: string): string => NEAREST[lang] ?? lang
const engineHas = new Map<string, boolean>()
function hasDates(tag: string): boolean {
  let ok = engineHas.get(tag)
  if (ok === undefined) {
    try {
      const f = new Intl.DateTimeFormat(tag, { month: 'long' })
      ok = f.resolvedOptions().locale.split('-')[0] === tag.split('-')[0] && !/^M\d/.test(f.format(new Date(2026, 10, 6)))
    } catch {
      ok = false
    }
    engineHas.set(tag, ok)
  }
  return ok
}

/** The numbering system named in the tag for a language, or null where its CLDR default is taken as it is. */
export const namedNumbering = (lang: string): string | null => NAMED[lang.split('-')[0].toLowerCase()] ?? null

/** The language's digits ('arab', 'arabext', 'beng', 'latn' …), as this engine resolves its numberLocale. */
export const numberingSystem = (lang: string): string => {
  try {
    return new Intl.NumberFormat(numberLocale(lang)).resolvedOptions().numberingSystem
  } catch {
    return namedNumbering(lang) ?? 'latn'
  }
}

// A world language of the any-language layer (web/src/anylang/overlay.ts): the app's `lang` stays 'en', and its numbers
// and dates take the world language's own tag, where this engine writes dates in it (else English's), and its own
// digits (shared/world-langs.json `numbering`, CLDR's default for it). Null: English is English.
let world: { tag: string; numbering: string } | null = null
/** The world language whose digits and dates 'en' takes now (null: English's own). */
export function setWorldDigits(w: { tag: string; numbering: string } | null) {
  if (w?.tag === world?.tag && w?.numbering === world?.numbering) return
  world = w
  perDigit.clear()
}

/** The locale for a number or a date in the interface language: 'ar-u-nu-arab', 'ur-u-nu-arabext', 'bn-u-nu-beng',
 *  'en'. `ca` adds a calendar (the extension keys in BCP 47 order: ca before nu), `region` a region subtag (ar-SA). */
export function numberLocale(lang: string, opts: { ca?: string; region?: string } = {}): string {
  if (world && lang.split('-')[0] === 'en') {
    const own = hasDates(world.tag) ? world.tag : 'en'
    const tag = opts.region ? `${own.split('-')[0]}-${opts.region}` : own
    const keys = [opts.ca ? `ca-${opts.ca}` : '', world.numbering !== 'latn' ? `nu-${world.numbering}` : ''].filter(Boolean)
    return keys.length ? `${tag}-u-${keys.join('-')}` : tag
  }
  const base = SCRIPT_TAG[lang] ?? lang.split('-u-')[0]
  const own = (opts.ca?.startsWith('islamic') && HIJRI_NEAREST[base]) || (NEAREST[base] && !POLYFILLED.has(base) && !hasDates(base) ? NEAREST[base] : base)
  const tag = opts.region ? `${own.split('-')[0]}-${opts.region}` : own
  const keys = [opts.ca ? `ca-${opts.ca}` : '', namedNumbering(base) ? `nu-${namedNumbering(base)}` : ''].filter(Boolean)
  return keys.length ? `${tag}-u-${keys.join('-')}` : tag
}

/** The ten digits of each numbering system the app names or meets, to check text against (tests and the audit). */
export const DIGITS: Record<string, string> = {
  latn: '0123456789',
  arab: '٠١٢٣٤٥٦٧٨٩',
  arabext: '۰۱۲۳۴۵۶۷۸۹',
  beng: '০১২৩৪৫৬৭৮৯',
  deva: '०१२३४५६७८९',
}

/** Any digit (of the systems in DIGITS) back to its value: a number typed in the language's digits («٢٥٥», «۲۵۵»,
 *  «২৫৫») read as 255. Input only; never to write a number. */
export const toWesternDigits = (s: string): string =>
  s.replace(/[٠-٩۰-۹০-৯०-९]/g, (d) => {
    for (const sys of Object.values(DIGITS)) {
      const i = sys.indexOf(d)
      if (i >= 0) return String(i)
    }
    return d
  })

const perDigit = new Map<string, Intl.NumberFormat>()
/** The Latin digits of a string we compose (a reference such as «البقرة: 255», «ج10، ص29») written in a language's
 *  digits, each digit through Intl as any other number; nothing else changes. */
export const digitsIn = (s: string, lang: string): string => {
  const loc = numberLocale(lang)
  let nf = perDigit.get(loc)
  if (!nf) perDigit.set(loc, (nf = new Intl.NumberFormat(loc, { useGrouping: false })))
  return s.replace(/[0-9]/g, (d) => nf.format(Number(d)))
}

// The time of day (add-on 0072-add160 §أ10): CLDR writes AM and PM in Latin letters for some languages that are not
// written in them (Urdu, Bengali, Hindi, Tamil, Malayalam: «۵:۳۰ PM», «৫:৩০ PM», «5:30 pm»). There a time takes CLDR's
// own day periods instead, in the language's letters and order («۵:۳۰ شام», «৫:৩০ সন্ধ্যা», «शाम 5:30»): Intl's
// `dayPeriod` option, no hand-written names. Arabic (its own «ص» and «م»), a language written in Latin letters, a
// 24-hour clock, and an engine without the option keep the plain hour and minute, as before. Asked of the Intl in use
// (Android's patched one included, android/dates.ts), so a later patch is asked again.
const LATIN_LETTER = /[A-Za-z]/
const ownPeriods = new WeakMap<object, Map<string, boolean>>()
/** The options of a time («hour:minute» and its day period) for a locale from numberLocale. */
export function timeOptions(locale: string): Intl.DateTimeFormatOptions {
  const plain: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
  let seen = ownPeriods.get(Intl.DateTimeFormat)
  if (!seen) ownPeriods.set(Intl.DateTimeFormat, (seen = new Map()))
  let own = seen.get(locale)
  if (own === undefined) {
    try {
      const at = Date.UTC(2026, 10, 6, 17, 30)
      const period = (o: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, { ...plain, ...o, timeZone: 'UTC' }).formatToParts(at).find((p) => p.type === 'dayPeriod')?.value ?? ''
      const latin = period({})
      const flexible = period({ dayPeriod: 'short' })
      own = LATIN_LETTER.test(latin) && flexible !== '' && !LATIN_LETTER.test(flexible)
    } catch {
      own = false
    }
    seen.set(locale, own)
  }
  return own ? { ...plain, dayPeriod: 'short' } : plain
}

// The hook for Chinese and Japanese Hijri month names (hijri-named.ts, 1.3.2 item 2.1), here with the locale helpers
// the date formatters before the first screen already read: hijri-named.ts, a chunk read with the zh or ja pack
// (pack-load.ts), fills it in. Until then, and in every other language, the engine's own parts and text.
type Namer = {
  parts: (f: Intl.DateTimeFormat, at: Date, month: Intl.DateTimeFormatOptions['month']) => Intl.DateTimeFormatPart[]
  format: (f: Intl.DateTimeFormat, at: Date, month: Intl.DateTimeFormatOptions['month']) => string
}
let namer: Namer | null = null
export const setHijriNamer = (n: Namer) => void (namer = n)
export const namedHijriParts: Namer['parts'] = (f, at, month) => (namer ? namer.parts(f, at, month) : f.formatToParts(at))
export const namedHijriFormat: Namer['format'] = (f, at, month) => (namer ? namer.format(f, at, month) : f.format(at))

const dots = new Map<string, boolean>()
/** A language whose digits are the Arabic script's, whose zero is a dot (Arabic, Urdu, Persian, Pashto, Kurdish). */
export const dotZero = (lang: string): boolean => {
  let d = dots.get(lang)
  if (d === undefined) dots.set(lang, (d = /^arab/.test(numberingSystem(lang))))
  return d
}
/** What parts two numbers, with its space: the Arabic comma in those languages, where «·» reads as a zero («الفرض ٣ · ٢ بعدها»:
 *  ٣٠٢) and «✦» as a plus («٤ ✦ ٤»: four and four more), as the council of 24 Dec 2026 settled (item 2: «٤ قبلها، الفرض ٤، ٢ بعدها»,
 *  «٦ رجب ١٤٤٨ هـ، ١٥ ديسمبر»); « · » elsewhere. */
export const countSepOf = (lang: string): string => (dotZero(lang) ? '، ' : ' · ')
/** A line whose own text (a string of the app's, filled) parts numbers with «·» or «✦»: with that comma in their place, and
 *  untouched where it has no number. */
export const countsApart = (line: string, lang: string): string => (dotZero(lang) && /[٠-٩۰-۹]/.test(line) ? line.replace(/ [·✦] /g, '، ') : line)
