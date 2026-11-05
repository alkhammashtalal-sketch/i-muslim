// The 1439 print's lines (add-on 0072-add144 §1): QF's words and codes on the lines of QUL's «KFGQPC V4 layout (1441H
// print)», checked against standard39-2.pdf (relay/w1/0072-review-queue/reader-build/lines-1439/README.md). The table's
// shape here; the pages themselves in web/e2e/lines-1439-add144.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { relayout, lineSpec } = await import('../../web/src/quran/mushaf/lines-1439')
const table = JSON.parse(read('web/src/quran/mushaf/lines-1439.json')) as { source: string; pages: string[] }

type W = { s: number; a: number; p: number; t: string; c: string; l: number; u: string | null; q: string | null }
let cp = 0xfb51
const w = (s: number, a: number, p: number, l: number, t = 'word', glyphs = 1): W => ({ s, a, p, t, c: Array.from({ length: glyphs }, () => String.fromCodePoint(cp++)).join(''), l, u: null, q: null })

describe('relayout: only the line changes', () => {
  // Page 7 as QF gives it in the two lines that differ: 2:45's end mark at the start of line 12.
  const words = [...Array.from({ length: 8 }, (_, i) => w(2, 45, i + 1, 11)), w(2, 45, 9, 12, 'end'), ...Array.from({ length: 8 }, (_, i) => w(2, 46, i + 1, 12)), w(2, 46, 9, 12, 'end')]
  it('the end mark goes back to the end of its line; codes, order and everything else as they were', () => {
    const out = relayout(7, words, words, '- - - - - - - - - - 2:45:1/9 2:46:1/9 - - -')!
    expect(out.map((x) => [x.a, x.p, x.l])).toEqual(words.map((x) => [x.a, x.p, x.a === 45 ? 11 : 12]))
    expect(out.map(({ l: _l, ...x }) => x)).toEqual(words.map(({ l: _l, ...x }) => x))
  })
  it('13:37 «بعد ما» (one QF code of two glyphs, split by accepted-diffs.ts row 4): «بعد» ends line 6, «ما» starts line 7', () => {
    const qf = [w(13, 37, 7, 6), w(13, 37, 8, 6, 'word', 2), w(13, 37, 9, 7)]
    const [b, m] = [...qf[1].c]
    // checkPrintPage's draw after the split: one glyph each, numbered as the Complex numbers them (8 and 9), then 10.
    const draw = [qf[0], { ...qf[1], c: b, o: [8] }, { ...qf[1], p: 9, c: m, o: [8] }, { ...qf[2], p: 10, o: [9] }]
    const out = relayout(254, qf, draw, '- - - - - 13:37:7/2 13:37:8+1/2 - - - - - - - -')!
    expect(out.map((x) => [x.p, x.l, x.c])).toEqual([
      [7, 6, qf[0].c],
      [8, 6, b],
      [9, 7, m],
      [10, 7, qf[2].c],
    ])
  })
  it('a drawn word whose glyphs the print puts on two lines (no split row): a part on each line, the same word', () => {
    const qf = [w(13, 37, 7, 6), w(13, 37, 8, 6, 'word', 2), w(13, 37, 9, 7)]
    const out = relayout(254, qf, qf, '- - - - - 13:37:7/2 13:37:8+1/2 - - - - - - - -')!
    expect(out.map((x) => [x.p, x.l, [...x.c].length])).toEqual([
      [7, 6, 1],
      [8, 6, 1],
      [8, 7, 1],
      [9, 7, 1],
    ])
    expect(out[1].c + out[2].c).toBe(qf[1].c)
  })
  it('drawn glyphs that are not QF\'s glyphs: null', () => {
    const qf = [w(13, 37, 7, 6), w(13, 37, 8, 6, 'word', 2), w(13, 37, 9, 7)]
    expect(relayout(254, qf, [qf[0], { ...qf[1], c: 'X' + [...qf[1].c][1] }, qf[2]], '- - - - - 13:37:7/2 13:37:8+1/2 - - - - - - - -')).toBeNull()
  })
  it('words that do not fit the entry glyph for glyph: null (the page shows the Complex\'s text)', () => {
    expect(relayout(7, words, words, '- - - - - - - - - - 2:45:1/9 2:46:2/9 - - -')).toBeNull()
    expect(relayout(7, words, words, '- - - - - - - - - - 2:45:1/9 2:46:1/8 - - -')).toBeNull()
    expect(relayout(7, words, words, '- - - - - - - - - - 2:45:1/9 2:46:1/10 - - -')).toBeNull()
    expect(relayout(7, words.slice(1), words.slice(1), '- - - - - - - - - - 2:45:1/9 2:46:1/9 - - -')).toBeNull()
    expect(relayout(7, words, words, null)).toBeNull()
  })
})

describe('the table', () => {
  it('604 pages from QUL\'s layout 19, fifteen entries each; pages 1 and 2 on their eight lines', () => {
    expect(table.source).toBe('https://qul.tarteel.ai/resources/mushaf-layout/19')
    expect(table.pages).toHaveLength(604)
    for (const p of table.pages) expect(p.split(' ')).toHaveLength(15)
    for (const n of [1, 2]) expect(lineSpec(n)!.split(' ').slice(8).every((x) => x === '-')).toBe(true)
    expect(lineSpec(605)).toBeNull()
  })
  it('every entry is a header, a bismillah, an empty line or a start and a count', () => {
    for (const p of table.pages) for (const x of p.split(' ')) expect(x).toMatch(/^(h|b|-|\d{1,3}:\d{1,3}:\d{1,3}(\+\d)?\/\d{1,2})$/)
  })
  it('as printed: page 7\'s line 12 starts with 2:46, page 50 opens al Imran under its header and bismillah; 92:13 and 254:7 from the print', () => {
    expect(lineSpec(92)!.split(' ')[12]).toMatch(/^4:91:10\//)
    expect(lineSpec(254)!.split(' ')[6]).toMatch(/^13:37:8\+1\//)
    expect(lineSpec(7)!.split(' ')[11]).toMatch(/^2:46:1\//)
    expect(lineSpec(50)!.split(' ').slice(0, 3).map((x) => x.split('/')[0])).toEqual(['h', 'b', '3:1:1'])
  })
  it('the reader uses it for the 1439 print only, after the letter-for-letter match', () => {
    const src = read('web/src/quran/mushaf/pages.ts')
    expect(src).toMatch(/const laid = e\.key === 'v4' \? relayout\(page, words, m\.draw\) : m\.draw/)
    expect(src.indexOf('checkPrintPage(words')).toBeLessThan(src.indexOf('relayout(page, words, m.draw)'))
  })
})
