// «آية اليوم» drawn as its page of the Madinah mushaf (add-on 0072-add167; decision 35 of decisions-1.3). Nothing of
// the ayah is written from memory: the glyphs drawn are the reader's own page data, the ayah's own words taken out of
// its page (web/src/quran/mushaf-ayah/glyphs.ts), and the fallback is the King Fahd Complex's own Uthmanic text.
//
// For each of the 67 ayat of the day (data/daily-ayat.json) the page is built as the reader receives it: every word of
// the page in its order, on its line of the 1439 print (lines-1439.json, QUL's layout checked against the print), the
// ayah's neighbours on the same lines, and each word's text the Complex's (web/public/uthmani/hafs.json, outside git:
// built from data/raw by scripts/ingest/qurancomplex-uthmani.mjs). Glyph codes are stand-ins (one private code point a
// word): Quran Foundation's content is never kept in the repository (CLAUDE.md §2 «ك»). The page goes through the
// reader's own check (qcf-match.ts checkPrintPage), then the card's own steps (the page from reading/meta.ts pageOf,
// the other page of a cut ayah by otherPage, the words by ayahParts), and what the card draws must be exactly the
// ayah's words in the page data, in order, with its end mark and none of its neighbours.
//
// With QCF_BASE set to a server with Quran Foundation's pages on (a local worker or next, never the live link), the same
// checks run on Quran Foundation's real pages too, in the 1422 print and in the 1439 print on its printed lines:
//   QCF_BASE=https://i-muslim-next.alkhammashtalal.workers.dev npx vitest run test/ayah-mushaf-0072-add167.test.ts
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import daily from '../../data/daily-ayat.json'
import table from '../../web/src/quran/mushaf/lines-1439.json'
import { relayout } from '../../web/src/quran/mushaf/lines-1439'
import { acceptedFor } from '../../web/src/quran/accepted-diffs'
import { arabicIndic, checkPrintPage, type QcfWord } from '../../web/src/quran/qcf-match'
import { ayahParts, complexText, copyText, otherPage } from '../../web/src/quran/mushaf-ayah/glyphs'
import { pageOf, SURA_AYAT } from '../../web/src/v2/reading/meta'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const HAFS = path.join(ROOT, 'web/public/uthmani/hafs.json')
type Hafs = { suras: { sura: number; title: string | null; ayat: { aya: number; words: string[]; hizb?: boolean }[] }[] }
const hafs: Hafs | null = fs.existsSync(HAFS) ? JSON.parse(fs.readFileSync(HAFS, 'utf8')) : null
const AYAT = (daily.ayat as { id: string; sura: number; aya: number }[]).filter((x) => /^quran:\d{1,3}:\d{1,3}$/.test(x.id))
const PAGES = table.pages as string[]

const words = (s: number, a: number) => hafs!.suras[s - 1].ayat[a - 1].words
const complex = (s: number, a: number) => hafs?.suras[s - 1]?.ayat[a - 1]?.words ?? null
const hizb = (s: number, a: number) => !!hafs?.suras[s - 1]?.ayat[a - 1]?.hizb
const cmp = (x: [number, number, number], y: [number, number, number]) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]

/** Each line's first word of a page, from lines-1439.json («s:a:p[+o]/n»). */
function starts(page: number): { line: number; at: [number, number, number] }[] {
  return PAGES[page - 1]
    .split(' ')
    .map((x, i) => ({ x, line: i + 1 }))
    .filter(({ x }) => /^\d/.test(x))
    .map(({ x, line }) => {
      const m = x.match(/^(\d+):(\d+):(\d+)/)!
      return { line, at: [+m[1], +m[2], +m[3]] as [number, number, number] }
    })
}

/** A page as the reader receives it: every word of every ayah from the page's first word to the next page's, each
 *  ayah's words then its end mark, on the line whose first word comes at or before it; stand-in glyph codes. */
const built = new Map<number, QcfWord[]>()
let code = 0xe000
function pageWords(page: number): QcfWord[] {
  if (built.has(page)) return built.get(page)!
  const st = starts(page)
  const next = page < 604 ? starts(page + 1)[0].at : ([115, 1, 1] as [number, number, number])
  const out: QcfWord[] = []
  let [s, a] = st[0].at
  for (;;) {
    const ws = words(s, a)
    for (let p = 1; p <= ws.length + 1; p++) {
      const at: [number, number, number] = [s, a, p]
      if (cmp(at, st[0].at) < 0) continue
      if (cmp(at, next) >= 0) break
      const line = st.filter((x) => cmp(x.at, at) <= 0).at(-1)!.line
      const end = p === ws.length + 1
      out.push({ s, a, p, t: end ? 'end' : 'word', c: String.fromCodePoint(code++), l: line, u: end ? arabicIndic(a) : ws[p - 1], q: end ? arabicIndic(a) : ws[p - 1] })
    }
    if (a < SURA_AYAT[s]) a++
    else if (s < 114) {
      s++
      a = 1
    } else break
    if (cmp([s, a, 1], next) >= 0) break
  }
  built.set(page, out)
  return out
}

/** The card's own steps on a page source (face.ts qcfFace, without the fonts): the page of the ayah, its other page
 *  when a break cuts it, and its own words. */
function cardParts(sura: number, aya: number, source: (page: number) => QcfWord[]) {
  const start = pageOf(sura, aya)
  const pages = [{ page: start, words: source(start) }]
  const other = otherPage(pages[0].words, sura, aya, start)
  if (other !== null) {
    if (other > start) pages.push({ page: other, words: source(other) })
    else pages.unshift({ page: other, words: source(other) })
  }
  return { pages, parts: ayahParts(pages, sura, aya, words(sura, aya).length) }
}

/** The checks on what the card draws for one ayah. */
function checkDrawn(sura: number, aya: number, pages: { page: number; words: QcfWord[] }[], parts: ReturnType<typeof ayahParts>) {
  expect(parts, `${sura}:${aya}`).not.toBeNull()
  const drawn = parts!.flatMap((p) => p.words)
  // exactly the ayah's words in the page data, in order, the same glyphs, and nothing else
  const inData = pages.flatMap((p) => p.words.filter((w) => w.s === sura && w.a === aya))
  expect(drawn).toEqual(inData)
  expect(drawn.every((w) => w.s === sura && w.a === aya), `${sura}:${aya}: a neighbour's word`).toBe(true)
  // its words then its one end mark, numbered as the ayah
  expect(drawn.at(-1)!.t).toBe('end')
  expect(drawn.filter((w) => w.t === 'end')).toHaveLength(1)
  expect(drawn.at(-1)!.q ?? drawn.at(-1)!.u).toBe(arabicIndic(aya))
  // every one of the Complex's words, from the first to the last
  const ps = drawn.filter((w) => w.t === 'word').flatMap((w) => [w.p])
  expect(ps[0]).toBe(1)
  expect(ps.at(-1)).toBe(words(sura, aya).length)
}

describe('the ayah of the day in its page font: its own words only (add-on 0072-add167)', () => {
  it('the list has its 67 ayat, each on a page of the print', () => {
    expect(AYAT).toHaveLength(67)
    for (const x of AYAT) expect(pageOf(x.sura, x.aya)).toBeGreaterThanOrEqual(1)
  })

  it.skipIf(!hafs)('each of the 67, on its page as the reader checks it: the words drawn are the ayah\'s own words in the page data, with its end mark, and no neighbour\'s', () => {
    let shared = 0
    for (const { sura, aya } of AYAT) {
      const { pages, parts } = cardParts(sura, aya, pageWords)
      // the page passes the reader's own letter-for-letter check before anything is drawn
      for (const p of pages) expect(checkPrintPage(p.words, complex, hizb).ok, `page ${p.page}`).toBe(true)
      checkDrawn(sura, aya, pages, parts)
      // the test means something: the ayah shares a line with another ayah's words
      const lines = new Set(pages[0].words.filter((w) => w.s === sura && w.a === aya).map((w) => w.l))
      if (pages[0].words.some((w) => lines.has(w.l) && !(w.s === sura && w.a === aya))) shared++
    }
    expect(shared).toBeGreaterThanOrEqual(60)
  })

  it.skipIf(!hafs)('the fallback text of each of the 67 is the Complex\'s Uthmanic text, word for word; a copy carries it and the number', () => {
    for (const { sura, aya } of AYAT) {
      const a = hafs!.suras[sura - 1].ayat[aya - 1]
      expect(a.aya).toBe(aya)
      expect(complexText(a)).toBe((a.hizb ? '۞ ' : '') + a.words.join(' '))
      expect(complexText(a).split(' ').filter((w) => w !== '۞')).toEqual(a.words)
      const copy = copyText(complexText(a), aya)
      expect(copy).toBe(`${complexText(a)} ﴿${arabicIndic(aya)}﴾`)
      // never the page font's code points (Quran Foundation's glyph codes sit in the private use area and among the
      // presentation forms; the ornate parentheses around the number are the only presentation forms in a copy)
      expect(copy.replace(/[\uFD3E\uFD3F]/g, '')).not.toMatch(/[-]|[ﭐ-﷿ﹰ-﻿]/u)
    }
  })

  it('a page whose ayah is not one run, lacks its first word or its end, or ends in a neighbour, is not drawn', () => {
    const w = (s: number, a: number, p: number, t = 'word'): QcfWord => ({ s, a, p, t, c: 'x', l: 1, u: t === 'end' ? arabicIndic(a) : 'w', q: null })
    const ok = [w(1, 1, 1), w(1, 1, 2), w(1, 1, 3, 'end'), w(1, 2, 1)]
    expect(ayahParts([{ page: 1, words: ok }], 1, 1, 2)).not.toBeNull()
    expect(ayahParts([{ page: 1, words: [w(1, 1, 1), w(1, 2, 1), w(1, 1, 2), w(1, 1, 3, 'end')] }], 1, 1, 2)).toBeNull()
    expect(ayahParts([{ page: 1, words: [w(1, 1, 2), w(1, 1, 3, 'end')] }], 1, 1, 2)).toBeNull()
    expect(ayahParts([{ page: 1, words: [w(1, 1, 1), w(1, 1, 2)] }], 1, 1, 2)).toBeNull()
    expect(ayahParts([{ page: 1, words: [w(1, 1, 1), w(1, 1, 2), w(1, 2, 3, 'end')] }], 1, 1, 2)).toBeNull()
    expect(ayahParts([{ page: 1, words: [w(1, 1, 1), w(1, 1, 2), w(1, 1, 3, 'end'), w(1, 1, 4, 'end')] }], 1, 1, 2)).toBeNull()
    expect(ayahParts([{ page: 1, words: [w(1, 1, 1), w(1, 1, 2, 'sajdah'), w(1, 1, 3, 'end')] }], 1, 1, 2)).toBeNull()
    // over two pages: the first part closes its page, the second opens the next
    const p1 = [w(1, 0, 1), w(1, 1, 1)]
    const p2 = [w(1, 1, 2), w(1, 1, 3, 'end'), w(1, 2, 1)]
    expect(ayahParts([{ page: 1, words: p1 }, { page: 2, words: p2 }], 1, 1, 2)!.map((p) => p.words.length)).toEqual([1, 2])
    expect(otherPage(p1, 1, 1, 1)).toBe(2)
    expect(otherPage(p2, 1, 1, 2)).toBe(1)
    expect(otherPage(ok, 1, 1, 1)).toBeNull()
    expect(ayahParts([{ page: 1, words: [...p1, w(1, 2, 9)] }, { page: 2, words: p2 }], 1, 1, 2)).toBeNull()
  })

  it('the card draws what ayahParts returns and nothing else, the real text beside it, as each place hid or read it before', () => {
    const src = read('web/src/quran/mushaf-ayah/MushafAyah.tsx')
    // the glyphs come from the face's parts, never from a string in the code
    expect(src).toContain('face.parts.flatMap((p) => p.words.map((w, i) => ({ w, i, p })))')
    expect(src).toContain('{x.w.c}')
    // the glyphs are hidden from the screen reader (a word is a button named by its place where it opens the word sheet)
    expect(src).toContain('className="ma-glyphs" aria-hidden={onWord ? undefined : true}')
    expect(src).toContain("e.clipboardData.setData('text/plain', copyText(text, aya))")
    expect(src).toMatch(/<span className="sr-only" lang="ar">/)
    // «آية اليوم» keeps its ayah hidden from the screen reader, as before (CLAUDE.md §11, add150 §3; ledger row 269)
    expect(read('web/src/v2/home/DayCard.tsx')).toMatch(/<MushafAyah [^>]*srHidden/)
    // the page font is never fetched before the page draws: loaded lazily, after the browser is idle
    expect(src).toContain("const lazyFace = () => import('./face')")
    expect(src).toMatch(/requestIdleCallback/)
    // decision 35: the print on this device, or the 1422 glyphs the reader chose online; otherwise the Complex's text
    const face = read('web/src/quran/mushaf-ayah/face.ts')
    expect(face).toContain("p.view(k).status === 'ready'")
    expect(face).toContain('if (qcfTextOn()) return edition(\'v2\')')
    expect(face).toContain('drawPage(e, start)')
  })
})

// The same checks on Quran Foundation's real pages, through our server (never kept). Run by hand with QCF_BASE.
const BASE = process.env.QCF_BASE ?? ''
describe.skipIf(!BASE || !hafs || /\/\/i-muslim\.alkhammashtalal\.workers\.dev/.test(BASE))('on Quran Foundation\'s real pages (QCF_BASE)', () => {
  const real = new Map<number, QcfWord[]>()
  const fetchPage = async (page: number) => {
    if (!real.has(page)) {
      const r = await fetch(`${BASE}/api/qf/page/${page}`)
      const j = (await r.json()) as { page: number; words: QcfWord[]; font: string }
      expect(j.page).toBe(page)
      real.set(page, j.words)
    }
    return real.get(page)!
  }
  it('1422 and 1439 (on its printed lines): each of the 67 is its own words, its end mark, and no neighbour\'s', { timeout: 240_000 }, async () => {
    for (const { sura, aya } of AYAT) {
      const s = pageOf(sura, aya)
      for (const p of [s - 1, s, s + 1].filter((x) => x >= 1 && x <= 604)) await fetchPage(p)
    }
    for (const print of ['v2', 'v4'] as const) {
      const drawn = (page: number) => {
        const qf = real.get(page)!
        const m = checkPrintPage(qf, complex, hizb, acceptedFor(print, page))
        expect(m.ok, `${print} page ${page}`).toBe(true)
        const laid = print === 'v4' ? relayout(page, qf, m.draw) : m.draw
        expect(laid, `${print} page ${page} lines`).not.toBeNull()
        return laid!
      }
      for (const { sura, aya } of AYAT) {
        const { pages, parts } = cardParts(sura, aya, drawn)
        checkDrawn(sura, aya, pages, parts)
      }
    }
  })
})
