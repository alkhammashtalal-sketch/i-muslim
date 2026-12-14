// The times inside the premium tables (relay/w1/topics/times-premium.md item 3: «ويمكن حذف ص/م داخل الجدول لأن العمود
// يحددها»): the times screen's own time (format.ts timeOf: the same locale, options and time zone) with its day period
// («ص», «م», AM, PM, «सुबह» …) and the space beside it left out. Nothing else changes: the digits and the minutes are
// timeOf's letter for letter (worker/test/times-premium-140.test.ts checks it in every language).
import type { Lang } from '../../../../../shared/api'
import { numberLocale } from '../../../i18n'
import { timeOptions } from '../../../i18n/digits'

const cache = new Map<string, Intl.DateTimeFormat>()

/** timeOf without its day period. */
export function bareTime(d: Date, lang: Lang, timeZone: string): string {
  const loc = numberLocale(lang)
  const key = `${loc}|${timeZone}`
  let f = cache.get(key)
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(loc, { timeZone, ...timeOptions(loc) })))
  const parts = f.formatToParts(d)
  const i = parts.findIndex((p) => p.type === 'dayPeriod')
  if (i < 0) return parts.map((p) => p.value).join('')
  // the period and the literal (a space, a narrow space) that joins it to the time, on whichever side it is
  const drop = new Set([i])
  if (parts[i + 1]?.type === 'literal' && !parts[i + 1].value.trim()) drop.add(i + 1)
  else if (parts[i - 1]?.type === 'literal' && !parts[i - 1].value.trim()) drop.add(i - 1)
  return parts
    .filter((_, k) => !drop.has(k))
    .map((p) => p.value)
    .join('')
    .trim()
}
