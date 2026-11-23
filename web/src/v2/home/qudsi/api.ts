// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218): the day's hadith from the Worker (worker/src/qudsi.ts),
// GET /api/qudsi/today?lang=xx. The texts are shown as the server returns them, never edited.
// Since 1.3.1 (add-on 0072-add236 §2) the day's hadith is read from the app's own files first (./bundle.ts); the server
// route answers only where those files are not there (a build without them), never for a day the files answer.
import { api } from '../../../api/base'
import type { Hadith } from '../../hadith/api'
import { bundledQudsi, bundledQudsiNumber } from './bundle'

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
    p = bundledQudsi(lang).then(
      (day) =>
        day ??
        fetch(api(`/api/qudsi/today?lang=${lang}`)).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`)
          return r.json() as Promise<QudsiDay>
        }),
    )
    p.catch(() => memo.delete(lang))
    memo.set(lang, p)
  }
  return p
}

/** What «شارك» shares (add-on 0072-add225 §1): the hadith, its takhrij and grade as its reference, what the entry adds
 *  with its own, the translation in the reader's language with its grade and attribution where there is one, and
 *  HadeethEnc's name and link where it has the hadith (no book, author or Shamela link). In the app the share sheet
 *  adds the app's line and the App Store link (../../../native/share-text.ts). Pure. */
export function qudsiShareText(
  item: Pick<QudsiItem, 'text' | 'takhrij' | 'grade' | 'more'>,
  tr: { text: string; grade?: string | null; attribution?: string | null } | null,
  source: { name: string; url: string } | null,
): string {
  const ref = (takhrij: string | undefined, grade: string | undefined) => [takhrij, grade].filter(Boolean).join(' — ')
  const lines = [item.text, ref(item.takhrij, item.grade)]
  for (const x of item.more) lines.push('', x.text, ...(x.grade ? [ref(x.takhrij, x.grade)] : []))
  if (tr) lines.push('', tr.text, ...([tr.grade, tr.attribution].some(Boolean) ? [[tr.grade, tr.attribution].filter(Boolean).join(' · ')] : []))
  if (source) lines.push(`${source.name} · ${source.url}`)
  return lines.join('\n').trim()
}

/** The book's hadith `n` from the app's own files (a notification's tap, add-on 0072-add246 §4.3): no server route
 *  answers by number, so without the files it is a day with no item (the page then links home). */
export function getQudsiNumber(lang: string, n: number): Promise<QudsiDay> {
  return bundledQudsiNumber(lang, n).then((d) => d ?? { day: '', m: 0, n: null, item: null, he: null })
}
