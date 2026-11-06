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

/** The locale for a number or a date in the interface language: 'ar-u-nu-arab', 'ur-u-nu-arabext', 'bn-u-nu-beng',
 *  'en'. `ca` adds a calendar (the extension keys in BCP 47 order: ca before nu), `region` a region subtag (ar-SA). */
export function numberLocale(lang: string, opts: { ca?: string; region?: string } = {}): string {
  const base = SCRIPT_TAG[lang] ?? lang.split('-u-')[0]
  const tag = opts.region ? `${base.split('-')[0]}-${opts.region}` : base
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
