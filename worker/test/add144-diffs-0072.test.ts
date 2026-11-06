// The 36 letter differences of the 28 pages, decided against each print's own official reference (add-on 0072-add144
// §3; relay/w1/0072-review-queue/verify-1.2/pages-28-decided-ar.md): the explicit list (web/src/quran/accepted-diffs.ts)
// and how the reader's check applies it (web/src/quran/qcf-match.ts alignPage, checkPrintPage). The words below are
// made up (glyph codes 'A', 'B'…, letters «x1»…) but for the rows' own words; nothing of QF's content is kept here.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACCEPTED, acceptedFor } from '../../web/src/quran/accepted-diffs'
import { checkPrintPage, type QcfWord } from '../../web/src/quran/qcf-match'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const PAGES = [27, 177, 226, 254, 262, 293, 309, 311, 334, 341, 348, 365, 367, 370, 416, 431, 439, 451, 454, 480, 525, 569, 575, 577, 588, 589, 593, 601]
const row = (print: 'v4' | 'v2' | 'v1', n: number) => ACCEPTED.find((x) => x.print === print && x.row === n)!

describe('the list (accepted-diffs.ts)', () => {
  it('36 rows on the 28 pages; 1439 all (row 4, 13:37, with the print\'s lines of add144 §1), 1422 all (rows 34 and 35, page 593, after the Complex\'s QCF2593.ttf was read: add150 §6), 1405 all', () => {
    const rows = (p: string) => ACCEPTED.filter((x) => x.print === p).map((x) => x.row)
    expect(rows('v1')).toEqual(Array.from({ length: 36 }, (_, i) => i + 1))
    expect(rows('v4')).toEqual(rows('v1'))
    expect(rows('v2')).toEqual(rows('v1'))
    expect(new Set(ACCEPTED.map((x) => x.page))).toEqual(new Set(PAGES))
    expect(acceptedFor('v4', 254).map((x) => [x.row, x.key, x.draw])).toEqual([[4, '13:37', 'split']])
    expect(acceptedFor('v2', 593).map((x) => [x.row, x.key])).toEqual([[34, '89:17'], [35, '89:21']])
  })
  it('glyphs are joined or split in 1439 alone, where its print shows it: 15:7 joined, 2:181, 8:6, 13:37, 37:130 split', () => {
    const moved = ACCEPTED.filter((x) => x.draw !== 'as-is').map((x) => `${x.print} ${x.key} ${x.draw}`)
    expect(moved).toEqual(['v4 2:181 split', 'v4 8:6 split', 'v4 13:37 split', 'v4 15:7 join', 'v4 37:130 split'])
  })
  it('15:7: QF «لَّوۡ» «مَا», the Complex «لَّوۡمَا»; 52:37: QF U+06DC, the Complex U+06E3', () => {
    expect(row('v4', 5)).toMatchObject({ page: 262, key: '15:7', at: 1, qf: ['لَّوۡ', 'مَا'], complex: ['لَّوۡمَا'] })
    expect(row('v4', 22).qf[0]).toContain('ۜ')
    expect(row('v4', 22).complex[0]).toContain('ۣ')
  })
})

// An ayah of the Complex's: the row's own words at its place, made-up words around them.
function setup(n: number, print: 'v4' | 'v2' | 'v1', opts: { line2?: number; glyphs?: string } = {}) {
  const r = row(print, n)
  const [s, a] = r.key.split(':').map(Number)
  const before = Array.from({ length: r.at - 1 }, (_, i) => `x${i + 1}`)
  const after = ['y1', 'y2']
  const cw = [...before, ...r.complex, ...after]
  const words: QcfWord[] = []
  let p = 1
  const push = (q: string, c: string, l = 3) => words.push({ s, a, p: p++, t: 'word', c, l, u: q, q })
  before.forEach((t, i) => push(t, `B${i}`))
  r.qf.forEach((t, i) => push(t, opts.glyphs ?? (r.draw === 'split' ? 'P Q' : `G${i}`), i === 1 && opts.line2 ? opts.line2 : 3))
  after.forEach((t, i) => push(t, `A${i}`))
  const end = String(a).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))
  words.push({ s, a, p, t: 'end', c: 'E', l: 3, u: end, q: end })
  const complex = (ss: number, aa: number) => (ss === s && aa === a ? cw : null)
  return { r, s, a, words, complex, cw }
}
const none = () => false

describe('the check with the list (qcf-match.ts)', () => {
  it('without its rows the page fails, as before; with them it matches', () => {
    for (const n of [1, 3, 5, 8, 18, 19]) {
      const { r, words, complex } = setup(n, 'v4')
      expect(checkPrintPage(words, complex, none).ok).toBe(false)
      expect(checkPrintPage(words, complex, none, acceptedFor('v4', r.page)).ok).toBe(true)
    }
  })
  it('15:7 in 1439: one word of two glyphs, touching, at the Complex\'s place; QF\'s own positions kept for the timing', () => {
    const { words, complex } = setup(5, 'v4')
    const m = checkPrintPage(words, complex, none, acceptedFor('v4', 262))
    const w = m.draw.filter((x) => x.t === 'word')
    expect(w.map((x) => [x.p, x.c, x.o])).toEqual([
      [1, 'G0G1', [1, 2]],
      [2, 'A0', [3]],
      [3, 'A1', [4]],
    ])
  })
  it('15:7 in 1422 and 1405: QF\'s two glyphs as they are, both the Complex\'s word 1', () => {
    for (const print of ['v2', 'v1'] as const) {
      const { words, complex } = setup(5, print)
      const m = checkPrintPage(words, complex, none, acceptedFor(print, 262))
      expect(m.ok).toBe(true)
      expect(m.draw.filter((x) => x.t === 'word').map((x) => [x.p, x.c])).toEqual([
        [1, 'G0'],
        [1, 'G1'],
        [2, 'A0'],
        [3, 'A1'],
      ])
    }
  })
  it('2:181 in 1439: QF\'s one word split into its two glyphs, QF\'s space dropped; in 1405 one word for two', () => {
    const v4 = setup(1, 'v4')
    const m = checkPrintPage(v4.words, v4.complex, none, acceptedFor('v4', 27))
    expect(m.draw.filter((x) => x.t === 'word' && x.p >= 3 && x.p <= 5).map((x) => [x.p, x.c])).toEqual([
      [3, 'P'],
      [4, 'Q'],
      [5, 'A0'],
    ])
    const v1 = setup(1, 'v1')
    const m1 = checkPrintPage(v1.words, v1.complex, none, acceptedFor('v1', 27))
    expect(m1.ok).toBe(true)
    expect(m1.draw.filter((x) => x.t === 'word' && x.p >= 3).map((x) => [x.p, x.c])).toEqual([
      [3, 'G0'],
      [5, 'A0'],
      [6, 'A1'],
    ])
  })
  it('a row applies only to exactly its words: one letter off on either side, or the glyphs not as it says, fails', () => {
    // QF's word changed
    const a = setup(3, 'v4')
    a.words[a.r.at - 1] = { ...a.words[a.r.at - 1], q: a.words[a.r.at - 1].q + 'ّ' }
    expect(checkPrintPage(a.words, a.complex, none, acceptedFor('v4', 226)).ok).toBe(false)
    // the Complex's word changed
    const b = setup(3, 'v4')
    b.cw[b.r.at - 1] = b.cw[b.r.at - 1] + 'ّ'
    expect(checkPrintPage(b.words, b.complex, none, acceptedFor('v4', 226)).ok).toBe(false)
    // a join across two lines
    const c = setup(5, 'v4', { line2: 4 })
    expect(checkPrintPage(c.words, c.complex, none, acceptedFor('v4', 262)).ok).toBe(false)
    // a split whose word has three glyphs
    const d = setup(1, 'v4', { glyphs: 'P Q R' })
    expect(checkPrintPage(d.words, d.complex, none, acceptedFor('v4', 27)).ok).toBe(false)
    // another page's rows
    const e = setup(5, 'v4')
    expect(checkPrintPage(e.words, e.complex, none, acceptedFor('v4', 27)).ok).toBe(false)
  })
  it('the reader passes its print\'s rows and draws `draw`; the recited word by QF\'s own positions', () => {
    const pages = read('web/src/quran/mushaf/pages.ts')
    expect(pages).toContain('acceptedFor(e.key, page))')
    // The drawn words, on the 1439 print's own lines (add144 §1, lines-1439.ts) or QF's for the other prints.
    expect(pages).toContain("const laid = e.key === 'v4' ? relayout(page, words, m.draw) : m.draw")
    expect(pages).toContain('words: laid, ok: true')
    expect(read('web/src/quran/mushaf/MushafPage.tsx')).toContain('w.o ? w.o.includes(reciting!.word) : reciting!.word === w.p')
    expect(read('scripts/qf/qcf-match-report.mjs')).toContain('acc.acceptedFor(PRINT, p)')
  })
})
