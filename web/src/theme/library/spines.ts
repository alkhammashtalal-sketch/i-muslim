// The books' spines in «حبر» (library/ink/addendum.md 1): flat cloth, so a title has the spine's whole length but for the two
// gold lines at each end, where the leather's (shelf-model.ts spineOf) stands between two ornaments. Everything else is the
// shelves' own: the books and their order, the titles, the colours' turn, the measure of the words, the lines as the browser
// breaks them, the least width (44, the finger's), and that no title is ever cut. Pure (worker/test/ink-screens-1224.test.ts).
import type { fitShelves } from '../../library/premium/Shelves'
import { GROUP_LEATHER, H_BASE, H_LONG, H_MAX, linesIn, MAX_LINES, shelvesOf, SIZE_MORE, SIZE_ONE, spineTitle, textLength, widthFor, type Measure, type ShelfBook, type Spine } from '../../library/premium/shelf-model'
import type { Lang } from '../../../../shared/api'

/** The two gold lines and their air at each end, px (library-ink.css .lbp-cap), and what the browser breaks sooner. */
export const CLOTH_END = 22
const SPARE = 8
export const clothRoom = (h: number) => h - 2 * CLOTH_END - SPARE

/** A book's fixed place in the row of heights, from its id (as the leather's). */
const pick = (id: string, n: number) => {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0
  return h % n
}

/** One spine: the fewest lines that keep it within the row's tallest (196), else the shortest that holds its title. */
export function clothSpine(b: ShelfBook, indexInGroup: number, lang: Lang, measure: Measure = textLength): Spine {
  const leathers = GROUP_LEATHER[b.group]
  const t = spineTitle(b, lang)
  const base = [...t.text].length > 30 ? H_LONG : H_BASE[pick(b.id, H_BASE.length)]
  let best: Pick<Spine, 'lines' | 'size' | 'w' | 'h'> | null = null
  for (let lines = 1; lines <= MAX_LINES; lines++) {
    const size = lines === 1 ? SIZE_ONE : SIZE_MORE
    let h: number = base
    while (h <= H_MAX && linesIn(t.text, size, clothRoom(h), measure) > lines) h += 2
    if (h > H_MAX) continue
    if (!best || h < best.h) best = { lines, size, w: widthFor(lines), h }
    if (h <= H_LONG) break
  }
  best ??= { lines: MAX_LINES, size: SIZE_MORE, w: widthFor(MAX_LINES), h: H_MAX }
  return { leather: leathers[indexInGroup % leathers.length], ribbon: !!b.reader, text: t.text, textLang: t.lang, ...best }
}

export const clothShelves: fitShelves = (books, groups, lang, measure) =>
  shelvesOf(groups.filter((g) => books.some((b) => b.group === g))).map((gs) =>
    gs.map((g) => ({
      group: g,
      books: books.filter((b) => b.group === g).map((b, i) => ({ book: b, spine: clothSpine(b, i, lang, measure) })),
    })),
  )
