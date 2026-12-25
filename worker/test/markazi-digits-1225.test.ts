// The Arabic digits of «حبر»'s headings, each as wide as it is drawn (the council's third round over «حبر», 25 December 2026, item 25):
// Markazi Text sets them all on one advance, so «١٢», «٢٠» and «٧٩٠» stood with holes in them in a heading and in a ring.
//   1. the files are the face's own ten digits of Arabic and ten of Persian and Urdu, moved across and given their own width, nothing else
//      (scripts/glyphs/markazi-digits.py);
//   2. they are declared after the face, under its name, for these code points alone; so every heading in Markazi has them;
//   3. a number that is a title (the tasbih's, a ring's, Ramadan's, the qibla's) is in this face, no more half of it in Plex; and in the
//      languages of Latin digits in the interface's.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { advance, box, codes, glyphOf, outlines, points, tables } from './woff'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const DIGITS = [0x660, 0x6f0].flatMap((zero) => Array.from({ length: 10 }, (_, i) => zero + i))
const WEIGHTS = [400, 500, 600]
const SIDE = 88

describe('1. the files', () => {
  it.each(WEIGHTS)('%s: twenty digits, the face’s own outlines, each on its ink and 88 units at either side', (weight) => {
    const [face, own] = [`web/node_modules/@fontsource/markazi-text/files/markazi-text-arabic-${weight}-normal.woff`, `web/src/theme/fonts/markazi-digits-${weight}.woff`].map((f) => tables(path.join(ROOT, f)))
    expect(own.head.readUInt16BE(18)).toBe(2048)
    // no letter, no space, no kerning and no feature
    expect(codes(own.cmap)).toEqual(DIGITS)
    expect(['GSUB', 'GPOS', 'GDEF', 'kern'].filter((t) => own[t])).toEqual([])
    // the face's own height and depth: no line moves
    for (const at of [4, 6, 8]) expect(own.hhea.readInt16BE(at), `hhea ${at}`).toBe(face.hhea.readInt16BE(at))
    for (const at of [68, 70, 72, 74, 76]) expect(own['OS/2'].readInt16BE(at), `OS/2 ${at}`).toBe(face['OS/2'].readInt16BE(at))
    const [was, is] = [outlines(face), outlines(own)]
    const widths = new Set<number>()
    for (const c of DIGITS) {
      const [a, b] = [points(was, glyphOf(face.cmap, c)), points(is, glyphOf(own.cmap, c))]
      // every point of it moved across by the one amount, none up or down
      const by = b[0][1] - a[0][1]
      expect(b, String.fromCodePoint(c)).toEqual(a.map(([k, x, y, on]) => [k, x + by, y, on]))
      // (the box a file has of an outline holds its curves' handles too, up to 4 units past the ink)
      const [l, , r] = box(is[glyphOf(own.cmap, c)])
      const w = advance(own, glyphOf(own.cmap, c))
      for (const side of [l, w - r]) {
        expect(side, String.fromCodePoint(c)).toBeLessThanOrEqual(SIDE)
        expect(side, String.fromCodePoint(c)).toBeGreaterThanOrEqual(SIDE - 4)
      }
      widths.add(advance(face, glyphOf(face.cmap, c)))
    }
    expect(widths.size, 'the face’s own: one advance for all').toBe(1)
  })
  it('«١» and «٠» are half as wide as they were, and the others near what they were', () => {
    const own = tables(path.join(ROOT, 'web/src/theme/fonts/markazi-digits-600.woff'))
    const wide = (s: string) => [...s].map((c) => advance(own, glyphOf(own.cmap, c.codePointAt(0)!)))
    expect(wide('١٠')).toEqual([461, 547])
    for (const n of wide('٢٣٤٥٦٧٨٩')) expect(n).toBeGreaterThan(800)
  })
})

describe('2. their place', () => {
  it('after the face, under its name, for the twenty alone, in its three weights; a row in COMPONENTS.csv', () => {
    const css = read('web/src/theme/fonts/markazi.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1])
    expect(faces).toHaveLength(6)
    expect(new Set(faces.map((f) => /font-family: '([^']+)'/.exec(f)![1]))).toEqual(new Set(['Markazi Text']))
    faces.slice(3).forEach((f, i) => {
      expect(f).toContain(`font-weight: ${WEIGHTS[i]};`)
      expect(f).toContain('unicode-range: U+0660-0669, U+06F0-06F9;')
      for (const kind of ['woff2', 'woff']) {
        const file = `markazi-digits-${WEIGHTS[i]}.${kind}`
        expect(f).toContain(`url('./${file}') format('${kind}')`)
        const bytes = fs.readFileSync(path.join(ROOT, 'web/src/theme/fonts', file))
        expect(bytes.toString('latin1', 0, 4)).toBe(kind === 'woff2' ? 'wOF2' : 'wOFF')
        expect(bytes.length).toBeLessThan(2600)
      }
    })
    expect(read('docs/COMPONENTS.csv')).toContain('markazi-digits-{400,500,600}')
  })
})

/** The rule of a selector in a sheet, its first. */
const rule = (file: string, selector: string) => {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '')
  const at = css.indexOf(`${selector} {`)
  expect(at, `${file} ${selector}`).toBeGreaterThan(-1)
  return css.slice(at, css.indexOf('}', at))
}
describe('3. a number that is a title', () => {
  it('stands in the headings’ face where the digits are Arabic, whatever the page', () => {
    for (const [file, selector] of [
      ['web/src/theme/tasbih/tasbih-ink.css', "[dir='rtl'] .sb .sb-n"],
      ['web/src/theme/reciters/downloads-ink.css', "[dir='rtl'] .dli-ring-v b"],
      ['web/src/theme/ramadan/ramadan-ink.css', "[dir='rtl'] .ri-left-n"],
      ['web/src/theme/plan/plan-ink.css', '.pli-ring b'],
    ])
      expect(rule(file, selector), selector).toContain('font-family: var(--font-display);')
    expect(read('web/src/theme/ink-components.css')).toMatch(/\[dir='rtl'\] \.suhoor-next > b \{\s+font-family: var\(--font-display\);\s+font-size: 2\.125rem;/)
    expect(read('web/src/theme/qibla/DialInk.tsx')).toMatch(/const NUMBER = \{ rtl: \{ size: 30, weight: 600, face: `'Markazi Text', \$\{PLEX\}` \}, ltr: \{ size: 22, weight: 700, face: PLEX \} \}/)
  })
})
