// The line at the end of every fiqh answer (add-on 0072-add157 §4.2, Talal 8 November 00:13): «إن أردت تفصيلًا أكثر
// فاسأل هنا، أو ارجع إلى…» with the bodies and their links — the General Presidency of Scholarly Research and Ifta, Ibn
// Baz's site and Ibn Uthaymeen's site (source د of CLAUDE.md §2) — and, for a reader outside Saudi Arabia, the official
// fatwa body of the reader's country when it follows Ahl al-Sunnah. A body is listed only after it was checked: its
// official standing, its link answering, and its methodology in its own published words (the evidence, read on 8
// November 2026, is in relay/w1/0072-review-queue/ask-157/bodies.md). A body not checked is not listed.
//
// The country is read on the device from what the app already holds, and sent nowhere: the place saved for the prayer
// times (a city's country code, else its time zone), else the device's own time zone. No new data is collected.
import { savedPlace } from '../daily/location'
import { countryOfZone, placeCountry } from '../daily/method-auto'

export type BodyKey = 'moreOrg' | 'moreBinbaz' | 'moreOthaimeen'
export type CountryBodyKey = 'bodyEG' | 'bodyJO'

/** The three of Talal's line, in his order. */
export const BODIES: readonly { key: BodyKey; url: string }[] = [
  { key: 'moreOrg', url: 'https://www.alifta.gov.sa' },
  { key: 'moreBinbaz', url: 'https://binbaz.org.sa' },
  { key: 'moreOthaimeen', url: 'https://binothaimeen.net' },
]

/** The checked official bodies by ISO country code (bodies.md). Saudi Arabia's are the three above. */
export const COUNTRY_BODIES: Readonly<Record<string, { key: CountryBodyKey; url: string; urlAr?: string }>> = {
  // Dar al-Ifta al-Misriyyah: «a governmental … organization», «founded and affiliated with the ministry of Justice in
  // 1895» (dar-alifta.org/en/about); its fatwa method «نقل المذاهب السنية الأربعة المعروفة المشهورة» (its «منهج الفتوى»).
  EG: { key: 'bodyEG', url: 'https://www.dar-alifta.org/en', urlAr: 'https://www.dar-alifta.org/ar' },
  // The General Iftaa' Department of Jordan: founded 1921, its council under Fatwa Law No. 60 of 2006; its adopted method
  // the four schools, the Shafi'i school its basis (aliftaa.jo «منهج الفتوى المعتمد»).
  JO: { key: 'bodyJO', url: 'https://www.aliftaa.jo' },
}

/** The reader's country as the device knows it, or null. */
export function readerCountry(place = savedPlace(), deviceZone: string | undefined = deviceTimeZone()): string | null {
  return placeCountry(place) ?? countryOfZone(deviceZone)
}

function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return undefined
  }
}

/** The checked body of the reader's country, outside Saudi Arabia; null when none is checked or the country is unknown. */
export function countryBody(country: string | null, lang: string): { key: CountryBodyKey; url: string } | null {
  if (!country || country === 'SA') return null
  const b = COUNTRY_BODIES[country]
  return b ? { key: b.key, url: lang === 'ar' && b.urlAr ? b.urlAr : b.url } : null
}
