// Umm al-Qura month names where CLDR writes the month as a number (1.3.2 item 2.1, decision 443): Chinese and Japanese
// have no Hijri month names in CLDR 48, so Intl writes «伊斯兰历1448年6月22日» and the day card's disc «22 6 1448». There the
// month takes the app's own names (the zh and ja packs' entry for web/src/native/android/hijri-names.ts, the names the
// Android path already shows), inside the engine's own parts: its order, its digits, its weekday. Chinese long names
// carry their «月», so the engine's «月» after the number goes; Japanese keeps it («ラマダーン月22日», as the app's
// occasion lines write «ムハッラム月九日»). The era «AH» of Japanese takes the pack's «ヒジュラ暦». Every other language is
// the engine's, untouched.
import { setHijriNamer } from './digits'
import { packTable } from './pack-core'

// A chunk read with the zh or ja pack (pack-load.ts), which fills the hook the formatters call (digits.ts setHijriNamer):
// the size budget (add-on 0072-add160 §ب12) leaves no room for it before the first screen. The zh and ja packs' table
// of web/src/native/android/hijri-names.ts is read by its id, not through that module (its ten languages' names).
const PACK_ID = 'web/src/native/android/hijri-names.ts#HIJRI_NAMES'
function namesOf(lang: 'zh' | 'ja'): { long: string[]; short: string[]; era: string } | null {
  const t = packTable(lang, PACK_ID)
  if (!t) return null
  const list = (k: 'long' | 'short') => Array.from({ length: 12 }, (_, i) => t[`${k}.${i}`] ?? '')
  const long = list('long')
  const short = list('short')
  return long.every(Boolean) && short.every(Boolean) ? { long, short, era: t.era ?? '' } : null
}

// Simplified Chinese (the app's zh) and Japanese; Traditional Chinese is not the pack's script and stays as the engine writes it.
const numbered = (locale: string) => (/^zh(-Hans)?(-|$)/.test(locale) && !/-Hant/.test(locale) ? 'zh' : /^ja(-|$)/.test(locale) ? 'ja' : null)

const monthNumber = (at: Date, timeZone: string) =>
  Number(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone }).formatToParts(at).find((p) => p.type === 'month')?.value)

/** The formatter's parts, with the month named in Chinese and Japanese (else the parts as they are). `month` is the style
 *  the caller asked for: the engine resolves it to 'numeric' there, having no names. */
export function namedHijriParts(f: Intl.DateTimeFormat, at: Date, month: Intl.DateTimeFormatOptions['month']): Intl.DateTimeFormatPart[] {
  const parts = f.formatToParts(at)
  const ro = f.resolvedOptions()
  const lang = numbered(ro.locale)
  if (!lang || ro.calendar !== 'islamic-umalqura' || (month !== 'long' && month !== 'short')) return parts
  const names = namesOf(lang)
  const m = monthNumber(at, ro.timeZone)
  if (!names || !(m >= 1 && m <= 12)) return parts
  const out: Intl.DateTimeFormatPart[] = []
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    if (p.type === 'month' && /^\p{Nd}+$/u.test(p.value)) {
      const name = names[month][m - 1]
      out.push({ ...p, value: name })
      const next = parts[i + 1]
      // «6月» → «主马达·阿赫尔月»: the Chinese name ends in 月 already; a short name («ジュマーダー2») stands without it
      if (next?.type === 'literal' && next.value.startsWith('月') && (name.endsWith('月') || month === 'short')) {
        const rest = next.value.slice(1)
        if (rest) out.push({ ...next, value: rest })
        i++
      }
    } else if (p.type === 'era' && lang === 'ja' && names.era) out.push({ ...p, value: names.era })
    else out.push(p)
  }
  return out
}

/** format(), with the month named as namedHijriParts names it. */
export const namedHijriFormat = (f: Intl.DateTimeFormat, at: Date, month: Intl.DateTimeFormatOptions['month']): string =>
  numbered(f.resolvedOptions().locale) ? namedHijriParts(f, at, month).map((p) => p.value).join('') : f.format(at)

setHijriNamer({ parts: namedHijriParts, format: namedHijriFormat })
