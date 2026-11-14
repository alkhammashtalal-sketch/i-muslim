// One ayah drawn as its Madinah page draws it (add-on 0072-add167): its own words out of its page's words, never a
// word of the ayat beside it on the same lines. Pure, and nothing here writes a word: the words are the reader's own
// page data (mushaf/pages.ts drawPage: Quran Foundation's glyph codes, each word already matched letter for letter
// against the King Fahd Complex's Uthmanic text by qcf-match.ts checkPrintPage), taken as they are and in their order.
import type { QcfWord } from '../qcf-match'
import type { UthmaniAyah } from '../uthmani'

/** A part of the ayah on one page: the page and the ayah's own drawn words on it (its words, then its end mark). */
export type AyahPart = { page: number; words: QcfWord[] }

/** The indices of the ayah's own words in a page's words: one run, or null when they are not together (another
 *  ayah's word between two of its words would mean the page data is not what the reader checked). */
function runOf(words: QcfWord[], sura: number, aya: number): [number, number] | null {
  let first = -1
  let last = -1
  for (let i = 0; i < words.length; i++) {
    if (words[i].s !== sura || words[i].a !== aya) continue
    if (first < 0) first = i
    else if (i !== last + 1) return null
    last = i
  }
  return first < 0 ? null : [first, last]
}

/**
 * The ayah's own words from the pages it is on (each page's drawn words, in reading order), checked:
 * - on each page its words are one run, and nothing but words and the end mark;
 * - the first is the ayah's first word, the last is its end mark (the only one), numbered as the ayah;
 * - the Complex's positions only grow, and the last word stands at the Complex's last (`count`);
 * - an ayah over two pages ends the first page and opens the next.
 * Null when anything does not hold: the ayah is then shown in the Complex's text and font instead.
 */
export function ayahParts(pages: { page: number; words: QcfWord[] }[], sura: number, aya: number, count: number): AyahPart[] | null {
  const parts: AyahPart[] = []
  for (let k = 0; k < pages.length; k++) {
    const { page, words } = pages[k]
    const run = runOf(words, sura, aya)
    if (!run) continue
    // On an earlier page the ayah must close it; on a later page it must open it.
    if (k < pages.length - 1 && pages.slice(k + 1).some((x) => runOf(x.words, sura, aya)) && run[1] !== words.length - 1) return null
    if (parts.length && run[0] !== 0) return null
    parts.push({ page, words: words.slice(run[0], run[1] + 1) })
  }
  const all = parts.flatMap((p) => p.words)
  if (!all.length || count < 1) return null
  if (all.some((w) => w.t !== 'word' && w.t !== 'end')) return null
  const ends = all.filter((w) => w.t === 'end')
  if (ends.length !== 1 || all.at(-1) !== ends[0] || ends[0].a !== aya) return null
  const own = all.filter((w) => w.t === 'word')
  if (!own.length || own[0].p !== 1 || own.at(-1)!.p !== count) return null
  for (let i = 1; i < own.length; i++) if (own[i].p < own[i - 1].p) return null
  return parts
}

/** The other page of an ayah that a page break cuts, from the words of the page it starts on by the app's page table
 *  (reading/meta.ts pageOf): the next page when its end mark is not on this one, the page before when its first word
 *  is not; null when the ayah is whole on this page (or not on it at all: then ayahParts finds nothing). */
export function otherPage(words: QcfWord[], sura: number, aya: number, page: number): number | null {
  const own = words.filter((w) => w.s === sura && w.a === aya)
  if (!own.length) return null
  const opens = own.some((w) => w.t === 'word' && w.p === 1)
  const ends = own.some((w) => w.t === 'end')
  const other = !ends && opens ? page + 1 : !opens ? page - 1 : null
  return other !== null && other >= 1 && other <= 604 ? other : null
}

/** The Complex's own text of the ayah as the page's fallback shows it (uthmani.ts ayahText): the quarter mark where
 *  its file has one, then its words. */
export const complexText = (a: UthmaniAyah) => (a.hizb ? '۞ ' : '') + a.words.join(' ')

/** The ayah number in Arabic-Indic digits. */
const indic = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))
/** What a copy of the ayah carries: its real text (never the page font's private code points) and its number. */
export const copyText = (text: string, aya: number) => `${text.trim()} ﴿${indic(aya)}﴾`
