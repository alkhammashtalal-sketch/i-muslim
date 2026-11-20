import type { Lang } from '../../../../shared/api'
import { isLang } from '../../i18n'
import { isServed } from './served'

// The first run's languages, with no settings saved yet (0048-add2 §6; add-on 0072-add160 §ج1, chosen by the
// coordinator on Talal's behalf in add-on 0072-add163 §٧): the phone's first language when it is one of the app's 32,
// the interface and the content in it. Otherwise Arabic in an Arabic-speaking region and English elsewhere. A phone in
// one of the languages with the translation of the meanings alone (add-on 0072-add62 §2) keeps its meanings with the
// English interface; in an Arabic-speaking region it opens in Arabic. Old and regional tags are read as the codes the
// app serves. A saved language (and iCloud's copy of it) always wins: this runs only when nothing is saved.
const ALIASES: Record<string, string> = { in: 'id', fil: 'tl', ckb: 'ku', 'zh-hans': 'zh', 'zh-hant': 'zh' }

/** The Arabic-speaking regions: the 22 members of the Arab League, by their ISO 3166 codes. */
export const ARAB_REGIONS: ReadonlySet<string> = new Set([
  'DZ', 'BH', 'KM', 'DJ', 'EG', 'IQ', 'JO', 'KW', 'LB', 'LY', 'MR', 'MA', 'OM', 'PS', 'QA', 'SA', 'SO', 'SD', 'SY', 'TN', 'AE', 'YE',
])

/** The time zones of those regions (IANA), for a phone whose language tags carry no region. */
const ARAB_ZONES: ReadonlySet<string> = new Set([
  'Africa/Algiers', 'Asia/Bahrain', 'Indian/Comoro', 'Africa/Djibouti', 'Africa/Cairo', 'Asia/Baghdad', 'Asia/Amman',
  'Asia/Kuwait', 'Asia/Beirut', 'Africa/Tripoli', 'Africa/Nouakchott', 'Africa/Casablanca', 'Africa/El_Aaiun', 'Asia/Muscat',
  'Asia/Gaza', 'Asia/Hebron', 'Asia/Qatar', 'Asia/Riyadh', 'Africa/Mogadishu', 'Africa/Khartoum', 'Asia/Damascus',
  'Africa/Tunis', 'Asia/Dubai', 'Asia/Aden',
])

/** The region subtag of a language tag (ISO 3166 alpha-2), upper case, or null: «nl-EG» → EG, «zh-Hans-CN» → CN. */
export function regionOf(tag: string): string | null {
  const r = String(tag ?? '').split(/[-_]/).slice(1).find((s) => /^[A-Za-z]{2}$/.test(s))
  return r ? r.toUpperCase() : null
}

/** Whether the phone is in an Arabic-speaking region: the region of its first language tag that has one, else its time
 *  zone. Nothing known: no. */
export function inArabRegion(tags: readonly string[] | undefined, timeZone?: string): boolean {
  for (const t of tags ?? []) {
    const r = regionOf(t)
    if (r) return ARAB_REGIONS.has(r)
  }
  return !!timeZone && ARAB_ZONES.has(timeZone)
}

export function firstRunLanguage(tags: readonly string[] | undefined, timeZone?: string): { lang: Lang; content: string } {
  const tag = (tags?.[0] ?? '').toLowerCase()
  const parts = tag.split(/[-_]/)
  const code = ALIASES[`${parts[0]}-${parts[1] ?? ''}`] ?? ALIASES[parts[0]] ?? parts[0]
  if (isLang(code)) return { lang: code, content: code }
  if (inArabRegion(tags, timeZone)) return { lang: 'ar', content: 'ar' }
  // A language with the translation of the meanings alone (add-on 0072-add60 §7) opens in it too: Talal, 1 November
  // 12:31 (add-on 0072-add62 §2): «جوال بلغة من الـ28 الجديدة يفتح المعاني بترجمة لغته، والإنجليزية لمن لا ترجمة له».
  // The seven whose meanings came with add-on 0072-add216 §1 (decision 230 (أ): the English interface) are not of those
  // 28: the phone opens in English, and the reader picks the language in the picker (its meanings then shown).
  if (isServed(code) && !ENGLISH_UI_216.has(code)) return { lang: 'en', content: code }
  return { lang: 'en', content: 'en' }
}

/** The languages served since add-on 0072-add216 §1 alone (QuranEnc's KEYS_216 in scripts/ingest/quranenc-fetch.mjs,
 *  checked in worker/test/anylang-16-0072-add216.test.ts): a phone in one of them opens in English, content and all. */
export const ENGLISH_UI_216: ReadonlySet<string> = new Set(['dag', 'ilp', 'kbd', 'ko', 'lg', 'luy', 'yao'])

/** The phone's time zone, or undefined where the browser does not say. */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}
