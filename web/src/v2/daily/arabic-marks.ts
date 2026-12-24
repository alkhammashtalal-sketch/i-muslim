// Small marks of the Arabic lines, shared by the widgets' file (native/widget-names.ts) and the share images
// (NameShare.tsx, SalafShare.tsx), and open to the name card (add-on 0072-add23 §4.4, §4.5, §4.7):
//   - the separator: «·» beside Arabic-Indic digits reads as a zero («هود · ٥٧»), so every Arabic line takes «✦», as the
//     card's header, and so does Urdu since its numbers are in its own Arabic-Indic digits («فرض ۲ · ۴ بعد» read as
//     «۲ ۴۰», add-on 0072-add152 §1); the other interfaces keep «·»;
//   - Latin digits inside an Arabic reference line («ج10، ص29») as Arabic-Indic («ج١٠، ص٢٩»);
//   - «النص بالعربية» in the interface's language, above a quoted text shown in Arabic outside the Arabic interface
//     (no machine translation). Arabic and English reviewed, the others machine translation like the interface.
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'
import type { Lang } from '../../../../shared/api'
import { digitsIn, numberingSystem } from '../../i18n/digits'

export const AR_SEP = '✦'

const starred = new Map<string, boolean>()
/** A language whose digits are the Arabic script's, whose zero is a dot (Arabic, Urdu, Persian, Pashto, Kurdish). */
const dotZero = (lang: string) => {
  let s = starred.get(lang)
  if (s === undefined) starred.set(lang, (s = /^arab/.test(numberingSystem(lang))))
  return s
}
/** The separator between two parts of a line, with its spaces: « ✦ » in Arabic and in Urdu (digits in the Arabic
 *  script, whose zero is a dot), « · » elsewhere. */
export const sepOf = (lang: string) => (dotZero(lang) ? ` ${AR_SEP} ` : ' · ')
/** The separator beside a number, with its space: the Arabic comma in those languages, where «·» reads as a zero («الفرض ٣ ·
 *  ٢ بعدها»: ٣٠٢) and «✦» as a plus («٤ ✦ ٤»: four and four more), as the council of 24 Dec settled (item 2: «٤ قبلها، الفرض
 *  ٤، ٢ بعدها»، «٦ رجب ١٤٤٨ هـ، ١٥ ديسمبر»); « · » elsewhere. */
export const countSepOf = (lang: string) => (dotZero(lang) ? '، ' : ' · ')
/** A line whose own text (a string of the app's, filled) parts numbers with «·» or «✦»: with that comma in their place. */
export const countsApart = (line: string, lang: string) => (dotZero(lang) && /[٠-٩۰-۹]/.test(line) ? line.replace(/ [·✦] /g, '، ') : line)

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
