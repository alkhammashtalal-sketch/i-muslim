// «الكتب» as shelves (relay/w1/topics/library-premium.md B13, add-ons 23:00 and 23:25; Talal 22:38: «الكتب المفترض تكون
// نفس تصميم غلافها او مجموعتها من الجنب», 23:03: «ارفع الجودة أكثر، خليها بريميوم»): the pure part, tested in
// worker/test/library-premium-140.test.ts. Every book of data/library.json, in its order, once; nothing of a book is
// written here: its title, author, publisher, link and reader are the file's own.
//   - The shelves: the groups in the file's order, the small ones sharing a shelf (23:00: the hadith with the adhkar, the
//     Names with the creed, the translations with the pronunciation) and the Salaf on their own.
//   - The leather: five real leather spines (art/, from the board's spines/), the colours of each group as 23:25 names
//     them, in turn along the group as the board's model laid them (models_sh.py PAL2).
//   - The size: a spine as tall as its title needs and a little different from book to book, fixed for each book (from
//     its id, not at random), 166 to 196 as 23:25 says for the Arabic titles; a title is never cut: the lines it takes
//     (one at 14 px, two or more at 13, never under 12.5) and the spine's width and height come from the title's length.
//     23:25's width for one line is 33; the spine is the button that opens the book, so 44 is its least width (the brief's
//     rule for every target; an open decision in the report).
//   - The ribbon: a book with a `reader` (the app holds its text) has the red silk ribbon, read here; the rest open on
//     their own sites.
import type { Lang } from '../../../../shared/api'

export type Group = 'quran' | 'hadith' | 'adhkar' | 'names' | 'aqeedah' | 'salaf' | 'translations' | 'pron'
export type ShelfBook = { id: string; group: Group; lang?: string; title: string; titleEn?: string; reader?: string }

export const LEATHERS = ['lapis', 'oxblood', 'green', 'cognac', 'black'] as const
export type Leather = (typeof LEATHERS)[number]

/** Each group's leathers in turn along its books (models_sh.py PAL2, the board's own). */
export const GROUP_LEATHER: Record<Group, readonly Leather[]> = {
  quran: ['lapis', 'lapis', 'black', 'lapis', 'lapis', 'black', 'lapis', 'black'],
  hadith: ['oxblood', 'cognac', 'oxblood', 'oxblood', 'cognac'],
  adhkar: ['green'],
  names: ['lapis', 'oxblood'],
  aqeedah: ['green', 'black', 'green', 'cognac', 'green', 'black'],
  salaf: ['cognac', 'black', 'cognac', 'oxblood', 'cognac', 'black', 'cognac', 'oxblood'],
  translations: ['lapis', 'black'],
  pron: ['cognac', 'green'],
}

/** The groups that share a shelf (23:00); every other group has a shelf of its own, in the file's order. */
const SHARED: Group[][] = [
  ['hadith', 'adhkar'],
  ['names', 'aqeedah'],
  ['translations', 'pron'],
]
/** The shelves: each a list of groups, in the file's order of groups. */
export function shelvesOf(groups: readonly Group[]): Group[][] {
  const out: Group[][] = []
  const done = new Set<Group>()
  for (const g of groups) {
    if (done.has(g)) continue
    const pair = SHARED.find((s) => s[0] === g && groups.includes(s[1]))
    const shelf = pair ? pair.filter((x) => groups.includes(x)) : [g]
    shelf.forEach((x) => done.add(x))
    out.push(shelf)
  }
  return out
}

/** The title on the spine and its language: the book's own words in the Arabic interface; elsewhere its English form
 *  where the file gives one (as the book's card gave it second, Library.tsx), else its own words. */
export function spineTitle(b: ShelfBook, lang: Lang): { text: string; lang: string } {
  const own = { text: b.title, lang: b.lang ?? 'ar' }
  return lang === 'ar' || !b.titleEn ? own : { text: b.titleEn, lang: 'en' }
}

/** A string's fixed number from 0 to n-1 (FNV-1a): a book's height is the same every time. */
function pick(id: string, n: number): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0
  return h % n
}

/** The advance of a character in Amiri Bold, em: measured in Chrome on the app's own fonts (the Arabic subset and the
 *  Latin one; the other scripts in the system's font) and rounded up, so an estimate is never short. */
export function charEm(c: string): number {
  const u = c.codePointAt(0)!
  if (u === 0x20) return 0.26
  if (u >= 0x0600 && u <= 0x06ff) return 0.44
  if ((u >= 0x0750 && u <= 0x08ff) || (u >= 0xfb50 && u <= 0xfeff)) return 0.48
  if (u >= 0x3000 && u <= 0x9fff) return 1.02
  if (u >= 0x0980 && u <= 0x09ff) return 0.62
  if (u >= 0x0d80 && u <= 0x0dff) return 0.66
  if (c >= 'A' && c <= 'Z') return 0.7
  if (c >= 'a' && c <= 'z') return 0.5
  if (c >= '0' && c <= '9') return 0.52
  return 0.36
}
/** A title's length along the spine at a size, px. */
export const textLength = (text: string, px: number) => [...text].reduce((s, c) => s + charEm(c), 0) * px

/** The spine's three pieces (art/): the head's ornament is as tall as 0.99 of the width, the tail's 0.85 (the pieces'
 *  own proportions, never stretched); the title's panel takes the rest. */
export const CAP_T = 0.99
export const CAP_B = 0.85
/** The title's line height, its sizes (23:25: 14 for one line, 13 for two; never under 12.5) and the room round it. */
export const LINE = 1.22
export const SIZE_ONE = 14
export const SIZE_MORE = 13
export const SIZE_MIN = 12.5
/** The least width: the spine is a button (44 the least target). */
export const MIN_W = 44
/** 23:25's heights for the Arabic titles, and the tallest a spine may take for a long title in another script (a book
 *  whose title is long is a tall tome: its title is never cut, and the pieces are never stretched). */
export const H_BASE = [166, 172, 178, 184] as const
export const H_LONG = 196
export const H_MAX = 320
export const MAX_LINES = 6
/** Along the panel: its frame (border-image 6 px top and bottom), the title's inset (2 px each end) and 8 px to spare (the browser breaks a little sooner than the measure);
 *  across: the frame's 3.5 px each side and 3 px to spare. */
const PANEL_PAD = 24
const ACROSS_PAD = 10

export type Spine = { leather: Leather; ribbon: boolean; text: string; textLang: string; lines: number; size: number; w: number; h: number }
/** A text's advance at a size, px: the estimate above, or the browser's own measure once the fonts are in (Shelves.tsx). */
export type Measure = (text: string, px: number) => number

export const widthFor = (lines: number) => Math.max(MIN_W, Math.ceil(lines * (lines === 1 ? SIZE_ONE : SIZE_MORE) * LINE + ACROSS_PAD))
/** The room along the panel for the title, px. */
export const panelRoom = (w: number, h: number) => h - (CAP_T + CAP_B) * w - PANEL_PAD

/** The lines a title takes in a room, broken between words as the browser breaks them (greedy); Infinity when a word is
 *  longer than the room. */
export function linesIn(text: string, px: number, room: number, measure: Measure = textLength): number {
  const words = text.split(/\s+/).filter(Boolean)
  const space = measure(' ', px)
  let lines = 1
  let used = 0
  for (const word of words) {
    const len = measure(word, px)
    if (len > room) return Infinity
    if (used === 0) used = len
    else if (used + space + len <= room) used += space + len
    else {
      lines++
      used = len
    }
  }
  return lines
}

/** One spine's look: its leather (the group's turn), its ribbon, and the size its title needs: the fewest lines whose
 *  spine stays within 23:25's 196, else the shortest spine of any count of lines. */
export function spineOf(b: ShelfBook, indexInGroup: number, lang: Lang, measure: Measure = textLength): Spine {
  const leathers = GROUP_LEATHER[b.group]
  const leather = leathers[indexInGroup % leathers.length]
  const t = spineTitle(b, lang)
  const n = [...t.text].length
  const base = n > 30 ? H_LONG : H_BASE[pick(b.id, H_BASE.length)] + (n > 24 ? 8 : 0)
  let best: { lines: number; size: number; w: number; h: number } | null = null
  for (let lines = 1; lines <= MAX_LINES; lines++) {
    const size = lines === 1 ? SIZE_ONE : SIZE_MORE
    const w = widthFor(lines)
    let h = base
    while (h <= H_MAX && linesIn(t.text, size, panelRoom(w, h), measure) > lines) h += 2
    if (h > H_MAX) continue
    if (h <= H_LONG) {
      best = { lines, size, w, h }
      break
    }
    if (!best || h < best.h) best = { lines, size, w, h }
  }
  best ??= { lines: MAX_LINES, size: SIZE_MORE, w: widthFor(MAX_LINES), h: H_MAX }
  return { leather, ribbon: !!b.reader, text: t.text, textLang: t.lang, ...best }
}

/** The shelves with their books' spines, in the file's order. */
export function shelfModel<B extends ShelfBook>(books: readonly B[], groups: readonly Group[], lang: Lang, measure?: Measure) {
  return shelvesOf(groups.filter((g) => books.some((b) => b.group === g))).map((gs) =>
    gs.map((g) => ({
      group: g,
      books: books.filter((b) => b.group === g).map((b, i) => ({ book: b, spine: spineOf(b, i, lang, measure) })),
    })),
  )
}
