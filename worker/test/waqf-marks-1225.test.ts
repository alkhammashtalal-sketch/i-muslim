// The Mushaf's pause marks by their word (the council's sharia critic, 25 December 2026): «ج» of «نَوْمٌ ۚ» lay on the two dots
// of «الْحَيُّ» in the line above (2:255), as 850 of the Quran's 4,272 marks did in an ayah's sheet; a line could open with a mark,
// away from the word it stops at; and a bookmark kept by an earlier version said «اللَّهُ لَا إِلَٰهَ إِلَّا …».
//   1. the two Amiri faces are the packages' own but for the six marks' height and place (scripts/glyphs/amiri-waqf.py);
//   2. a mark stays on the line of its word, in every place that draws an ayah, and no letter or space changes;
//   3. opening words cut short by an earlier version are never shown, and are written anew from the ayah.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { isWaqf, lastWordAt, waqfTied } = await import('../../web/src/quran/waqf')
const { AyahEnd } = await import('../../web/src/quran/AyahEnd')
const { AyahWords } = await import('../../web/src/quran/AyahWords')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')

/** A WOFF 1.0 font's tables, inflated. */
function tables(file: string): Record<string, Buffer> {
  const buf = fs.readFileSync(path.join(ROOT, file))
  expect(buf.toString('latin1', 0, 4), file).toBe('wOFF')
  const out: Record<string, Buffer> = {}
  for (let i = 0; i < buf.readUInt16BE(12); i++) {
    const at = 44 + i * 20
    const [off, comp, orig] = [4, 8, 12].map((k) => buf.readUInt32BE(at + k))
    const raw = buf.subarray(off, off + comp)
    out[buf.toString('latin1', at, at + 4)] = comp < orig ? zlib.inflateSync(raw) : raw
  }
  return out
}
/** Code point → glyph id (cmap format 4). */
function glyphOf(cmap: Buffer, c: number): number {
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const at = cmap.readUInt32BE(4 + i * 8 + 4)
    if (cmap.readUInt16BE(at) !== 4) continue
    const n = cmap.readUInt16BE(at + 6)
    for (let s = 0; s < n; s += 2) {
      if (c > cmap.readUInt16BE(at + 14 + s)) continue
      const start = cmap.readUInt16BE(at + 16 + n + s)
      if (c < start) return 0
      const delta = cmap.readInt16BE(at + 16 + 2 * n + s)
      const ro = at + 16 + 3 * n + s
      const r = cmap.readUInt16BE(ro)
      const g = r ? cmap.readUInt16BE(ro + r + (c - start) * 2) : c
      return g ? (g + delta) & 0xffff : 0
    }
  }
  return 0
}
/** Every glyph's outline as the file has it. */
function outlines(t: Record<string, Buffer>): Buffer[] {
  const long = t.head.readInt16BE(50) === 1
  const n = t.maxp.readUInt16BE(4)
  const at = (i: number) => (long ? t.loca.readUInt32BE(i * 4) : t.loca.readUInt16BE(i * 2) * 2)
  return Array.from({ length: n }, (_, i) => t.glyf.subarray(at(i), at(i + 1)))
}
const box = (g: Buffer) => [2, 4, 6, 8].map((k) => g.readInt16BE(k)) // xMin yMin xMax yMax
const MARKS = [0x6d6, 0x6d7, 0x6d8, 0x6d9, 0x6da, 0x6db]
const FACES = [
  ['Amiri Arabic', 'web/node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff', 'amiri-arabic-400-waqf', 'web/src/styles/amiri-text.css', '../quran/fonts/'],
  ['Amiri Quran Text', 'web/node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff', 'amiri-quran-400-waqf', 'web/src/quran/quran.css', './fonts/'],
] as const

describe('1. the faces', () => {
  it.each(FACES)('%s: the package’s own file, its six pause marks 0.6 em lower and 0.24 em to the left, nothing else', (family, own, name, css, dir) => {
    const [a, b] = [tables(own), tables(`web/src/quran/fonts/${name}.woff`)]
    for (const k of ['cmap', 'GSUB', 'GDEF', 'OS/2']) expect(b[k].equals(a[k]), k).toBe(true)
    const [was, is] = [outlines(a), outlines(b)]
    expect(is).toHaveLength(was.length)
    const ids = MARKS.map((c) => glyphOf(a.cmap, c))
    expect(ids.every(Boolean)).toBe(true)
    // the outlines of all the others: the same points (a file may pad a glyph with a zero byte or two)
    const bare = (g: Buffer) => g.toString('hex').replace(/(00)+$/, '')
    const other = was.map((_, i) => i).filter((i) => !ids.includes(i) && bare(was[i]) !== bare(is[i]))
    expect(other).toEqual([])
    for (const [k, i] of ids.entries()) {
      const [p, q] = [box(was[i]), box(is[i])]
      expect(q, `U+${MARKS[k].toString(16)}`).toEqual([p[0] - 240, p[1] - 600, p[2] - 240, p[3] - 600])
      expect(p[1]).toBeGreaterThanOrEqual(1270) // on the line above, as it was
      expect(q[3]).toBeLessThanOrEqual(1220) // under the highest vowels (1.34 em, 99 of 100 words)
    }
    // no advance changes, so no line of the Quran breaks elsewhere
    const nm = a.hhea.readUInt16BE(34)
    expect(b.hhea.readUInt16BE(34)).toBe(nm)
    for (let i = 0; i < nm; i++) expect(b.hmtx.readUInt16BE(i * 4), `glyph ${i}`).toBe(a.hmtx.readUInt16BE(i * 4))
    // and it is the file the app draws with
    const face = read(css).split('@font-face').find((x) => x.includes(`font-family: '${family}'`) && x.includes('font-weight: 400'))!
    expect(face).toContain(`url('${dir}${name}.woff2') format('woff2')`)
    expect(face).toContain(`url('${dir}${name}.woff') format('woff')`)
    expect(fs.readFileSync(path.join(ROOT, `web/src/quran/fonts/${name}.woff2`)).toString('latin1', 0, 4)).toBe('wOF2')
    expect(read('docs/COMPONENTS.csv')).toContain(name)
  })
})

const decode = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const plain = (html: string) => decode(html.replace(/<[^>]+>/g, ''))
/** What may stand at the start of a line: what follows a space outside a piece kept whole. */
const starts = (html: string) =>
  html
    .replace(/<span style="white-space:nowrap">(.*?)<\/span>(?=[^<]|<(?!\/span)|$)/g, (m) => plain(m).replace(/ /g, '\u00A0'))
    .replace(/<span class="ayah-end">(.*)<\/span>/, (m) => plain(m).replace(/ /g, '\u00A0'))
const TEXTS = [
  'كَلِمَةٌ أُولَى ۚ ثُمَّ أُخْرَى ۖ وَثَالِثَةٌ ۗ وَآخِرُ', // made-up words in the shapes of the source
  'وَاحِدَةٌ',
  'كَلِمَةٌ ۜ ۗ هَٰذَا',
  'أَوَّلُ ۛ بَيْنَهُمَا ۛ آخِرُ ۩',
  'بِلَا عَلَامَةٍ أَبَدًا',
]
const draw = (node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: { lang: 'ar', t: STRINGS.ar, content: 'ar', world: null } as never }, node as never))

describe('2. a mark on the line of its word', () => {
  it('the text letter for letter and space for space; each word that a mark follows whole, with it', () => {
    for (const t of TEXTS) {
      const html = draw(waqfTied(t))
      expect(plain(html)).toBe(t)
      expect(starts(html), t).not.toMatch(/ [\u06D6-\u06DC\u06E9]/)
    }
    expect(draw(waqfTied(TEXTS[0]))).toBe(
      'كَلِمَةٌ <span style="white-space:nowrap">أُولَى ۚ</span> ثُمَّ <span style="white-space:nowrap">أُخْرَى ۖ</span> <span style="white-space:nowrap">وَثَالِثَةٌ ۗ</span> وَآخِرُ',
    )
    expect([isWaqf('ۚ'), isWaqf('۩'), isWaqf('أُولَىۚ'), isWaqf('')]).toEqual([true, true, false, false])
    expect(TEXTS.map((t) => t.slice(lastWordAt(t)))).toEqual(['وَآخِرُ', 'وَاحِدَةٌ', 'هَٰذَا', 'آخِرُ ۩', 'أَبَدًا'])
  })
  it('an ayah with its marker (AyahEnd), read or hidden from a screen reader, and the ayah of the sheet word by word (AyahWords)', () => {
    for (const t of TEXTS)
      for (const html of [
        draw(h(AyahEnd, { text: t, children: null } as never)),
        draw(h(AyahEnd, { text: t, hidden: true, children: null } as never)),
        draw(h(AyahWords, { text: t, map: t.split(' ').map((_, i) => i), onWord: () => undefined, children: null } as never)),
      ]) {
        expect(plain(html).replace(/\u00A0/g, ' ').trimEnd()).toBe(t)
        expect(starts(html), t).not.toMatch(/ [\u06D6-\u06DC\u06E9]/)
        expect(html.match(/class="ayah-end"/g)).toHaveLength(1)
      }
  })
  it('the places that write an ayah without its marker keep it too', () => {
    for (const [f, what] of [
      ['web/src/starter/new-muslim/NewMuslim.tsx', '{waqfTied(a.text)}'],
      ['web/src/starter/new-muslim/premium/NewMuslimPremium.tsx', '{waqfTied(a.text)}'],
      ['web/src/v2/wird/SelfTest.tsx', '{waqfTied(a.text)}'],
      ['web/src/v2/daily/names/Names.tsx', '{waqfTied(ayah.text)}'],
      ['web/src/v2/home/DayCard.tsx', '﴿{waqfTied(ayah.text)}﴾'],
      ['web/src/theme/newmuslim/HafsAyah.tsx', '{waqfTied(text)}'],
      ['web/src/v2/reading/Ward.tsx', '{waqfTied(first.cut)}'],
      ['web/src/theme/ward/WardInk.tsx', '{waqfTied(today.first.cut)}'],
      ['web/src/theme/reader/SavedInk.tsx', '{waqfTied(x.first)}'],
    ])
      expect(read(f), f).toContain(what)
  })
})

describe('3. the opening words of a bookmark and a note', () => {
  beforeEach(() => {
    store.clear()
    vi.resetModules()
  })
  const at = '2026-11-02T10:00:00.000Z'
  const kept = {
    bookmarks: [
      { sura: 2, aya: 255, first: 'أَوَّلُ ثَانِيَةُ ثَالِثَةُ رَابِعَةُ', more: true, at },
      { sura: 29, aya: 46, first: 'أَوَّلُ ثَانِيَةُ ۖ', more: true, at },
      { sura: 112, aya: 1, first: 'أَوَّلُ ثَانِيَةُ', more: false, at },
    ],
    notes: [{ sura: 2, aya: 255, text: 'تذكير', first: 'أَوَّلُ ثَانِيَةُ ثَالِثَةُ رَابِعَةُ', more: true, at }],
    ward: { days: 30, done: 2, reminder: false },
    favReciters: [],
  }
  it('cut after four words by an earlier version: not shown; at a stop, or whole: as they were', async () => {
    store.setItem('muslim.reading.v1', JSON.stringify(kept))
    const S = await import('../../web/src/v2/reading/store')
    expect(S.noteOf(2, 255)).toEqual({ sura: 2, aya: 255, text: 'تذكير', first: '', more: false, at })
    // the words written anew from the ayah, the time of the bookmark as it was
    S.setOpening(2, 255, { cut: 'أَوَّلُ ثَانِيَةُ ثَالِثَةُ رَابِعَةُ خَامِسَةُ ۚ', more: true })
    S.setOpening(29, 46, { cut: 'غَيْرُهَا', more: false })
    const now = JSON.parse(store.getItem('muslim.reading.v1')!) as typeof kept
    expect(now.bookmarks).toEqual([{ sura: 2, aya: 255, first: 'أَوَّلُ ثَانِيَةُ ثَالِثَةُ رَابِعَةُ خَامِسَةُ ۚ', more: true, at }, kept.bookmarks[1], kept.bookmarks[2]])
    expect(now.notes[0].first).toBe('أَوَّلُ ثَانِيَةُ ثَالِثَةُ رَابِعَةُ خَامِسَةُ ۚ')
    expect(now.ward).toEqual(kept.ward)
  })
  it('the three pages of «محفوظاتي» ask for them, and show a row without them', () => {
    for (const f of ['web/src/v2/reading/Saved.tsx', 'web/src/v2/polish/ask/SavedWithAnswers.tsx', 'web/src/theme/reader/SavedInk.tsx']) {
      expect(read(f), f).toMatch(/\n  useOpenings\(\)\n/)
      expect(read(f), f).toMatch(/\{b\.first && \(|x\.first \? \(/)
    }
  })
})
