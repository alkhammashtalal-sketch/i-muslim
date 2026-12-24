// A number with its unit in the language's own words. The engines write some units in Latin letters inside the languages
// of the Arabic script («١٢ min» in Kurdish, «۱۲ MB» in Urdu, Persian and Pashto): there the long word takes the short
// one's place, and where the engine has no word at all (its Central Kurdish data has none; Pashto's hour in the plural)
// the app's own word does, the one its other texts use (TODAY.hours, TODAY.minutes). The other scripts stay as the
// engine writes them.
import { numberLocale } from './digits'

export type Unit = 'hour' | 'minute' | 'meter' | 'kilometer' | 'megabyte' | 'gigabyte'

const ARABIC_SCRIPT = /^(ar|ur|fa|ps|ku|ckb)\b/
export const OWN_WORDS: Record<string, Partial<Record<Unit, string>>> = {
  ku: { hour: 'کاتژمێر', minute: 'خولەک', meter: 'مەتر', kilometer: 'کیلۆمەتر', megabyte: 'مێگابایت', gigabyte: 'گیگابایت' },
  ps: { hour: 'ساعته' },
}

/** `lang` is the interface language, or a number locale of it (numberLocale's own answer). Throws where Intl does. */
export function unitText(n: number, unit: Unit, lang: string, unitDisplay: 'short' | 'long' = 'short', opts: Intl.NumberFormatOptions = {}): string {
  const write = (d: 'short' | 'long') => new Intl.NumberFormat(numberLocale(lang), { ...opts, style: 'unit', unit, unitDisplay: d }).format(n)
  const s = write(unitDisplay)
  if (!ARABIC_SCRIPT.test(lang) || !/[A-Za-z]/.test(s)) return s
  const long = write('long')
  const own = OWN_WORDS[/^ckb\b/.test(lang) ? 'ku' : lang.split('-')[0]]?.[unit]
  return own ? long.replace(/[A-Za-z]+/, own) : long
}
