// Small marks of the Arabic lines, shared by the widgets' file (native/widget-names.ts), the cards (v2/cards/decks.ts) and
// the share images (NameShare.tsx, SalafShare.tsx), and open to the name card (add-on 0072-add23 §4.4, §4.5, §4.7):
//   - the separator between two parts of a line: «·» between two words; beside a number in the Arabic script's digits, whose
//     zero is a dot («هود · ٥٧» reads as «هود ٠٥٧»), the comma (i18n/digits.ts countSepOf). «✦» stood in those lines from
//     add23 to the council of 24 December 2026: between two numbers it read as a plus (the first list, item 2), between two
//     words as an ornament dropped into the sentence (the second list, item 3). No line has it: the star is drawn, over a
//     section or round a number;
//   - Latin digits inside an Arabic reference line («ج10، ص29») as Arabic-Indic («ج١٠، ص٢٩»);
//   - «النص بالعربية» in the interface's language, above a quoted text shown in Arabic outside the Arabic interface
//     (no machine translation). Arabic and English reviewed, the others machine translation like the interface.
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'
import type { Lang } from '../../../../shared/api'
import { countSepOf, digitsIn } from '../../i18n/digits'

// (what parts two numbers, and a line that has them: read from here too)
export { countSepOf, countsApart } from '../../i18n/digits'

const DIGIT = /[٠-٩۰-۹]/
const LAST = /[٠-٩۰-۹][\s\u200e\u200f\u2066-\u2069]*$/
const FIRST = /^[\s\u200e\u200f\u2066-\u2069]*[٠-٩۰-۹]/
/** The separator between what a line has before it and what it has after it, with its spaces: « · »; and where a number in the
 *  Arabic script's digits stands beside it, or one on each side of it in the line, the comma of those numbers. */
export const sepOf = (before = '', after = ''): string => (LAST.test(before) || FIRST.test(after) || (DIGIT.test(before) && DIGIT.test(after)) ? countSepOf('ar') : ' · ')
/** The parts of a line, those there are, with that separator between each two. */
export function joinOf(...parts: (string | null | undefined | false)[]): string {
  const has = parts.filter((x): x is string => !!x)
  return has.reduce((line, x, i) => (i ? `${line}${sepOf(line, has.slice(i).join(' '))}${x}` : x), '')
}

/** Every Latin digit of an Arabic line as its Arabic-Indic one; nothing else changes. */
export const arabicIndicIn = (s: string) => digitsIn(s, 'ar')

/** «النص بالعربية», in each interface language (shown only outside Arabic). */
const QUOTE_IN_ARABIC_BASE: Record<BaseLang, string> = {
  ar: 'النص بالعربية',
  en: 'Text in Arabic',
  ur: 'متن عربی میں',
  id: 'Teks dalam bahasa Arab',
  ms: 'Teks dalam bahasa Arab',
  tr: 'Metin Arapça',
  fr: 'Texte en arabe',
  es: 'Texto en árabe',
  bn: 'পাঠ আরবিতে',
  hi: 'पाठ अरबी में',
}
export const QUOTE_IN_ARABIC: Record<Lang, string> = withPacks<string>('web/src/v2/daily/arabic-marks.ts#QUOTE_IN_ARABIC', QUOTE_IN_ARABIC_BASE)

/** The note above a quoted Arabic text: none in the Arabic interface. */
export const quoteNote = (lang: string): string | null => (lang === 'ar' ? null : (QUOTE_IN_ARABIC[lang as Lang] ?? QUOTE_IN_ARABIC.en))
