// The Mushaf's pause marks by their word (the council's sharia critic, 25 December 2026): «ج» of «نَوْمٌ ۚ» lay on the two dots
// of «الْحَيُّ» in the line above (2:255), as 850 of the 4,272 marks looked at did in an ayah's sheet; a line could open with a mark,
// away from the word it stops at; and a bookmark kept by an earlier version said «اللَّهُ لَا إِلَٰهَ إِلَّا …».
//   1. the three Amiri faces are the packages' own but for the six marks' height and place (scripts/glyphs/amiri-waqf.py),
//      the bold of the new Muslim's steps and of the ayat among the adhkar with them;
//   2. a mark stays on the line of its word, in every place that draws an ayah, and no letter or space changes;
//   3. opening words cut short by an earlier version are never shown, and are written anew from the ayah.
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { box, glyphOf, outlines, tables } from './woff'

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

const MARKS = [0x6d6, 0x6d7, 0x6d8, 0x6d9, 0x6da, 0x6db]
/** The family, its weight, the package's file, ours, the sheet that declares it, and the height its marks stay under (the
 *  bold's «قلى» is drawn 0.008 em taller than the regular's). */
const FACES = [
  ['Amiri Arabic', 400, 'web/node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff', 'amiri-arabic-400-waqf', 'web/src/styles/amiri-text.css', '../quran/fonts/', 1220],
  ['Amiri Arabic', 700, 'web/node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff', 'amiri-arabic-700-waqf', 'web/src/styles/amiri-text.css', '../quran/fonts/', 1225],
  ['Amiri Quran Text', 400, 'web/node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff', 'amiri-quran-400-waqf', 'web/src/quran/quran.css', './fonts/', 1220],
] as const

describe('1. the faces', () => {
  it.each(FACES)('%s %i: the package’s own file, its six pause marks 0.6 em lower and 0.24 em to the left, nothing else', (family, weight, own, name, css, dir, top) => {
    const [a, b] = [own, `web/src/quran/fonts/${name}.woff`].map((f) => tables(path.join(ROOT, f)))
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
      expect(q[3]).toBeLessThanOrEqual(top) // under the highest vowels (1.34 em, 99 of 100 words)
    }
    // no advance changes, so no line of the Quran breaks elsewhere
    const nm = a.hhea.readUInt16BE(34)
    expect(b.hhea.readUInt16BE(34)).toBe(nm)
    for (let i = 0; i < nm; i++) expect(b.hmtx.readUInt16BE(i * 4), `glyph ${i}`).toBe(a.hmtx.readUInt16BE(i * 4))
    // and it is the file the app draws with
    const face = read(css).split('@font-face').find((x) => x.includes(`font-family: '${family}'`) && x.includes(`font-weight: ${weight}`))!
    expect(face).toContain(`url('${dir}${name}.woff2') format('woff2')`)
    expect(face).toContain(`url('${dir}${name}.woff') format('woff')`)
    expect(fs.readFileSync(path.join(ROOT, `web/src/quran/fonts/${name}.woff2`)).toString('latin1', 0, 4)).toBe('wOF2')
    expect(read('docs/COMPONENTS.csv')).toContain(name)
  })
  it('every place that draws with the two weights of «Amiri Arabic» has these files, and the app carries each weight once', () => {
    const files = fs
      .readdirSync(path.join(ROOT, 'web/src'), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(css|tsx?)$/.test(f))
      .map((f) => [f, read(`web/src/${f}`)] as const)
    expect(files.filter(([, s]) => /url\([^)]*amiri-arabic-(400|700)-normal|from '[^']*amiri-arabic-(400|700)-normal/.test(s)).map(([f]) => f)).toEqual([])
    expect(files.filter(([, s]) => s.includes('amiri-arabic-700-waqf')).map(([f]) => f).sort()).toEqual(['styles/amiri-text.css', 'v2/cards/nr.ts'])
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
      // (`ayahTied`: the same, with the words of tawhid whole in a frame)
      ['web/src/starter/new-muslim/NewMuslim.tsx', '{ayahTied(a.text)}'],
      ['web/src/starter/new-muslim/premium/NewMuslimPremium.tsx', '{ayahTied(a.text)}'],
      ['web/src/v2/wird/SelfTest.tsx', '{waqfTied(a.text)}'],
      ['web/src/v2/daily/names/Names.tsx', '{waqfTied(ayah.text)}'],
      ['web/src/v2/home/DayCard.tsx', '﴿{waqfTied(ayah.text)}﴾'],
      ['web/src/theme/newmuslim/HafsAyah.tsx', '{ayahTied(text)}'],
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
