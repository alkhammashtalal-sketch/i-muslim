// The slots of a Madinah page (add-on 0072-add129 §7, add132 §4), pure: which line of the page holds which words, and
// which empty line is a sura's header or its bismillah. Nothing here types or changes a word: each word is the glyph
// code Quran Foundation gives it, in its order, on the line it gives it (for the 1439 print, the printed line of
// lines-1439.ts, add144 §1); a page is drawn only after qcf-match.ts has matched its words against the King Fahd
// Complex's own text (pages.ts).
import type { QcfWord } from '../qcf-match'

/** One line slot of a page: its ayah words (in order, ayah-end glyphs included), a sura's header, or its bismillah. */
export type Slot =
  | { line: number; kind: 'ayat'; words: QcfWord[]; short: boolean }
  | { line: number; kind: 'header'; sura: number }
  | { line: number; kind: 'bismillah'; sura: number }
  | { line: number; kind: 'empty' }

/** Pages 1 and 2 have eight line slots (al-Fatiha's seven ayat under its header; al-Baqara's header, bismillah and
 *  five lines), centred as printed; every other page fifteen. */
export const slotCount = (page: number) => (page <= 2 ? 8 : 15)
export const isOpening = (page: number) => page <= 2

/** A sura with no bismillah of its own: al-Fatiha (its bismillah is its first ayah) and al-Tawba. */
const noBismillah = (sura: number) => sura === 1 || sura === 9

/**
 * The page's slots, line 1 to slotCount. An empty line just before a sura's first ayah is its bismillah (but for
 * al-Fatiha and al-Tawba) and the one before that its header; empty lines after the page's last words, when the page
 * ends a sura, are the next sura's header and bismillah (the Madinah print sometimes opens a sura at a page's foot).
 * `widths`: each line's natural width (optional), so a line much shorter than the page's widest is centred, not
 * stretched (the last line of a sura).
 */
export function pageSlots(page: number, words: QcfWord[], widths?: Map<number, number>, suraAyat?: (s: number) => number): Slot[] {
  const n = slotCount(page)
  const byLine = new Map<number, QcfWord[]>()
  for (const w of words) if (w.l >= 1 && w.l <= n) byLine.set(w.l, [...(byLine.get(w.l) ?? []), w])
  const roles = new Map<number, Slot>()
  // A sura begins on this page where its first ayah's first word is.
  for (const w of words) {
    if (!(w.t === 'word' && w.a === 1 && w.p === 1)) continue
    const L = w.l
    if (noBismillah(w.s)) {
      if (L - 1 >= 1 && !byLine.has(L - 1)) roles.set(L - 1, { line: L - 1, kind: 'header', sura: w.s })
    } else {
      if (L - 1 >= 1 && !byLine.has(L - 1)) roles.set(L - 1, { line: L - 1, kind: 'bismillah', sura: w.s })
      if (L - 2 >= 1 && !byLine.has(L - 2)) roles.set(L - 2, { line: L - 2, kind: 'header', sura: w.s })
    }
  }
  // Empty lines at the foot of a page that ends its sura: the next sura's header (and bismillah) when it starts on the
  // next page's first line (al-Rahman's header on page 530's foot, for example).
  const used = [...byLine.keys()]
  const last = used.length ? Math.max(...used) : 0
  const tail = words.filter((w) => w.l === last && w.t === 'end').at(-1)
  if (tail && page < 604 && last < n && (!suraAyat || suraAyat(tail.s) === tail.a)) {
    const next = tail.s + 1
    if (!roles.has(last + 1)) roles.set(last + 1, { line: last + 1, kind: 'header', sura: next })
    if (last + 2 <= n && !noBismillah(next) && !roles.has(last + 2)) roles.set(last + 2, { line: last + 2, kind: 'bismillah', sura: next })
  }
  const widest = widths && widths.size ? Math.max(...widths.values()) : 0
  const out: Slot[] = []
  for (let l = 1; l <= n; l++) {
    const ws = byLine.get(l)
    if (ws) out.push({ line: l, kind: 'ayat', words: ws, short: !!widest && (widths!.get(l) ?? widest) < widest * 0.8 })
    else out.push(roles.get(l) ?? { line: l, kind: 'empty' })
  }
  return out
}

/**
 * The opening pages' printed proportions (add132 §2, §4), measured on the Complex's PDF of the 1439 print by the
 * design (relay …/v-wahy/tools/opening.json): a line pitch of 64.2 px where the widest line is 479 px and the header
 * 595 × 106 px, and 108 px from the header's foot to the first line's ink. The block is drawn at the header's scale
 * and centred on the page.
 */
export const OPENING = { pitch: 64.2, widest: 479, hw: 595, hh: 106, gap: 108 } as const

/** The font size (px) that sets a page's widest line at `fill` of the measure. `natural`: widths at 100 px. */
export const fitSize = (natural: number[], measure: number, fill: number) => (natural.length ? (fill * measure * 100) / Math.max(...natural) : 0)

/**
 * When the reader shows two facing pages (add-on 0072-add174 #11): its page box (after the safe areas) in landscape and
 * at least SPREAD_MIN_W CSS px wide. In landscape the box's height sets a page's type (fitPage: fifteen lines in the
 * height), so a single page there is no larger than each page of a spread, only stretched across the screen.
 * 780 px parts the screens as the add-on asks: every iPad (the smallest, the mini, is 1133 px in landscape), the
 * Max and Plus iPhones (814–832 px once the side safe areas of 47–62 px are taken off 926–956), and the Android phones
 * of 412 dp (about 880–915 px) show the spread; the 6.1–6.3-inch iPhones (734–750 px), the minis (712), the SE (667)
 * and the Android phones of 360 dp (about 715–755 px) keep one page. A portrait box never spreads.
 */
export const SPREAD_MIN_W = 780
export const spreadFits = (w: number, h: number) => w > h && w >= SPREAD_MIN_W

/** The two pages of an iPad spread (add130 §1.5): the printed mushaf opens from the right, odd page on the right. */
export const spreadOf = (page: number): [right: number, left: number | null] => {
  const r = page % 2 === 1 ? page : page - 1
  return [r, r + 1 <= 604 ? r + 1 : null]
}
