import type { Lang } from '../../../../../shared/api'
import { fill, num } from '../format'
import { RAMADAN } from './strings-ramadan'

// From RamadanPage.tsx (which re-exports both), so the home's Ramadan card reads them without the page's code (add-on
// 0072-add160 §ب12).

/** «n days», by the language's plural rules. */
export function daysText(n: number, lang: Lang) {
  const p = RAMADAN[lang].days
  const rule = new Intl.PluralRules(lang).select(n) as keyof typeof p
  return fill(p[rule] ?? p.other, { n: num(n, lang) })
}

export const RAMADAN_PATH = '/today/ramadan'
