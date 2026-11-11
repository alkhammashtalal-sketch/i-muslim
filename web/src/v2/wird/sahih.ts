// «البخاري ٦٤٦٥ · مسلم ٧٨٣»: the al-Bukhari and Muslim numbers a hadith's references give (./hadiths.ts).
import type { Lang } from '../../../../shared/api'
import { fill, num } from '../daily/format'
import { WIRD } from './strings'

export function sahihLine(q: { bukhari: number | null; muslim: number | null }, lang: Lang): string {
  const W = WIRD[lang]
  return [q.bukhari ? fill(W.bukhariN, { n: num(q.bukhari, lang) }) : null, q.muslim ? fill(W.muslimN, { n: num(q.muslim, lang) }) : null].filter(Boolean).join(' · ')
}
