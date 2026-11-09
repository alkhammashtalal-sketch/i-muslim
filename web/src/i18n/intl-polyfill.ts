// The dates and numbers of Pashto, Hausa, Somali and Bosnian where the engine has none (add-on 0072-add159). Chrome and
// Android's web view carry no data for them (Bosnian a stub that writes «2026 M11 9»), so Intl fell to the phone's own
// language or, since visual-158, to a nearby one (digits.ts NEAREST). Here, when the chosen language is one of the four
// and Intl.DateTimeFormat.supportedLocalesOf (or a stub's «M11») says this engine lacks it, the official FormatJS
// polyfill is loaded with CLDR's data for that language alone (intl-polyfill-load.ts, its own chunks, files of the app:
// nothing waits for the network), before the language's first screen (pack-load.ts). Any other language, and any
// engine that has the four (Safari, Node), loads nothing and changes nothing.
import { markPolyfilled } from './digits'

/** The languages the polyfill carries data for. */
export const POLYFILL_LANGS = ['ps', 'ha', 'so', 'bs'] as const
const LANGS = new Set<string>(POLYFILL_LANGS)

export type IntlNeeds = { dates: boolean; numbers: boolean; plurals: boolean }

type Ctor = { supportedLocalesOf(locales: string | string[]): string[] }
const lacks = (C: Ctor | undefined, lang: string) => {
  try {
    return !C || C.supportedLocalesOf([lang]).length === 0
  } catch {
    return true
  }
}

/** What this engine lacks of a language the polyfill carries, or null (another language, or nothing lacking). The
 *  dates: not listed, or listed as a stub writing the root locale's «M11» (Chrome's Bosnian); the numbers go with
 *  them (the same trimmed data), and the plural rules where they are not listed. */
export function intlNeeds(lang: string, I: typeof Intl = Intl): IntlNeeds | null {
  if (!LANGS.has(lang)) return null
  let stub = false
  try {
    stub = /^M\d/.test(new I.DateTimeFormat(`${lang}-u-ca-gregory`, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2026, 10, 6, 12)))
  } catch {
    stub = true
  }
  const dates = stub || lacks(I.DateTimeFormat, lang)
  const needs = { dates, numbers: dates || lacks(I.NumberFormat, lang), plurals: lacks(I.PluralRules, lang) }
  return needs.dates || needs.numbers || needs.plurals ? needs : null
}

const pending = new Map<string, Promise<void>>()
/** Loads the polyfill for the language where this engine lacks it, once; never rejects (should a chunk fail, the
 *  language keeps the nearby locale of digits.ts, as before). */
export function ensureIntl(lang: string): Promise<void> {
  const needs = intlNeeds(lang)
  if (!needs) return Promise.resolve()
  let p = pending.get(lang)
  if (!p) {
    p = import('./intl-polyfill-load')
      .then((m) => m.installIntl(lang, needs))
      .then(
        () => {
          if (needs.dates) markPolyfilled(lang)
        },
        () => void pending.delete(lang),
      )
    pending.set(lang, p)
  }
  return p
}
