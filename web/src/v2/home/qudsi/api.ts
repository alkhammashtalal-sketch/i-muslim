// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218): the day's hadith from the Worker (worker/src/qudsi.ts),
// GET /api/qudsi/today?lang=xx. The texts are shown as the server returns them, never edited.
import { api } from '../../../api/base'
import type { Hadith } from '../../hadith/api'

export type QudsiMore = { text: string; takhrij?: string; grade?: string }
/** The day's hadith, without the book (add-on 0072-add225 §1): its text, its grade as written, its takhrij in words where
 *  the key holds it («متفق عليه»), its narrator line for the folded card («عَنْ أَبِي هُرَيْرَةَ رضي الله عنه»), or null,
 *  and what the entry adds. */
export type QudsiItem = { n: number; text: string; grade: string; takhrij: string; narrator: string | null; more: QudsiMore[] }
/** `he`: HadeethEnc's rows of the same hadith (its explanation, and its human translation outside Arabic), or null. */
export type QudsiDay = { day: string; m: number; n: number | null; item: QudsiItem | null; he: { ar: Hadith; tr?: Hadith } | null }

const memo = new Map<string, Promise<QudsiDay>>()
export function getQudsiToday(lang: string): Promise<QudsiDay> {
  let p = memo.get(lang)
  if (!p) {
    p = fetch(api(`/api/qudsi/today?lang=${lang}`)).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<QudsiDay>
    })
    p.catch(() => memo.delete(lang))
    memo.set(lang, p)
  }
  return p
}
