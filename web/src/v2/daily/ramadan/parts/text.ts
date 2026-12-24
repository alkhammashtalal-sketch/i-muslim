// Small joins of the Ramadan page's lines, in each language's own writing. Pure: worker/test/ramadan-screens-1224.test.ts.
import type { Lang } from '../../../../../../shared/api'
import { duration, timeOf } from '../../format'
import type { TODAY } from '../../strings-today'

/** Arabic «بـ» before a word is written «ب» («بـ٤٥ دقيقة»، «بساعة»); before a number it keeps its stroke. */
export const withBi = (s: string) => s.replace(/بـ(?=\p{L})/u, 'ب')

/** A sentence that begins with a filled-in word («yarın 04:24…»): its first letter as a sentence's. */
export function sentenceStart(s: string, lang: string): string {
  const first = [...s][0]
  if (!first) return s
  try {
    return first.toLocaleUpperCase(lang) + s.slice(first.length)
  } catch {
    return first.toUpperCase() + s.slice(first.length)
  }
}

/** A length of time as what is left or what a thing lasts («ساعتان و٣٥ دقيقة»): format.ts duration gives Arabic the
 *  forms that follow «بعد» («ساعتين»); here the words stand by themselves. */
export function timeLeft(ms: number, lang: Lang, s: (typeof TODAY)[Lang]): string {
  const d = duration(ms, lang, s)
  return lang === 'ar' ? d.replace('ساعتين', 'ساعتان').replace('دقيقتين', 'دقيقتان') : d
}

/** «٩:٣٠ م»: an hour («HH:MM») of the phone's clock. */
export function hourText(hhmm: string, lang: Lang): string {
  const [h, m] = hhmm.split(':').map(Number)
  return timeOf(new Date(Date.UTC(2026, 0, 4, h, m)), lang, 'UTC')
}
