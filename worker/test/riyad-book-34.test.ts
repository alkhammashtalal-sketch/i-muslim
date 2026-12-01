// «رياض الصالحين» as a book (decision 420; web/src/v2/riyad): the Arabic edition's structure and texts, the human
// translations by the edition's numbers, the day's pick behind its switch, the path, the cards and the passages of «اسأل».
//   fixture: data/samples/riyad-book/<lang>.json (in git, 20 hadiths each): each Arabic hadith is in the staged Word
//     text letter for letter (where the book is on this machine), each translation in its staged book;
//   the built files (data/processed/riyad-book, outside git), where they are on this machine.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayEligible, firstPara, riyadDayOn, RIYAD_DAY, riyadDayPick, riyadOfPath, rowFor, riyadCredit, type RiyadArabic, type RiyadLang } from '../../web/src/v2/riyad/riyad-model'
import { riyadDeck } from '../../web/src/v2/cards/decks'
import { parseRoute } from '../../web/src/quran/route'
import { RIYAD } from '../../web/src/v2/riyad/strings-riyad'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const json = <T>(f: string) => JSON.parse(fs.readFileSync(P(f), 'utf8')) as T
const STAGE = 'data/raw/staging-1.3/islamhouse-riyad'
const BUILT = 'data/processed/riyad-book'
const has = (f: string) => fs.existsSync(P(f))

/** Arabic letters and their marks only: what must stand in the staged text in the same order. */
const letters = (s: string) => s.replace(/[^ء-يً-ْٰ]/g, '')
/** The staged Word text with the symbol font's glyphs read as the words they draw (the build's GLYPH). */
const GLYPH: Record<string, string> = { ρ: 'ﷺ', τ: 'رضي الله عنه', ψ: 'رضي الله عنهم', Υ: 'عز وجل', υ: 'عليه السلام' }

describe('Riyad al-Salihin: the Arabic edition (samples)', () => {
  const s = json<RiyadArabic>('data/samples/riyad-book/ar.json')
  it('names its source: IslamHouse 111275, an-Nawawi, its editor', () => {
    expect(s.source.item).toBe(111275)
    expect(s.source.url).toBe('https://islamhouse.com/ar/books/111275/')
    expect(s.source.author).toContain('النووي')
  })
  it('holds 20 hadiths at most (CLAUDE.md §7), numbered from 1 in the first chapters', () => {
    const ns = Object.keys(s.hadiths).map(Number)
    expect(ns.length).toBeLessThanOrEqual(20)
    expect(ns[0]).toBe(1)
    expect(s.babs[0].title).toBe('باب الإخلاص وإحضار النية')
    expect(s.hadiths['1'].text).toContain('صحيحيهما')
    expect(s.hadiths['1'].sahihayn).toBe('both') // an-Nawawi's own «مُتَّفَقٌ عَلَى صِحَّتِهِ»
  })
  it.skipIf(!has(`${STAGE}/ar/ar_Riyad_usSaliheen.doc.txt`))('each hadith is in the staged text letter for letter', () => {
    let t = fs.readFileSync(P(`${STAGE}/ar/ar_Riyad_usSaliheen.doc.txt`), 'utf8')
    for (const [g, w] of Object.entries(GLYPH)) t = t.split(g).join(w)
    const L = letters(t)
    for (const h of Object.values(s.hadiths)) for (const para of h.text.split('\n')) expect(L.includes(letters(para)), `hadith ${h.n}`).toBe(true)
  })
  it('nothing of the editor’s footnotes (Talal 1 Dec 15:32): no takhrij field, no «أخرجه»', () => {
    for (const h of Object.values(s.hadiths)) {
      expect((h as Record<string, unknown>).takhrij).toBeUndefined()
      expect(h.text).not.toMatch(/أخرجه\s*:|شرح رياض|عثيمين/)
    }
  })
})

describe.skipIf(!has(`${BUILT}/riyad-book-ar.json`))('Riyad al-Salihin: the built book', () => {
  const b = has(`${BUILT}/riyad-book-ar.json`) ? json<RiyadArabic>(`${BUILT}/riyad-book-ar.json`) : (null as unknown as RiyadArabic)
  it('has its 19 books (and the first chapters before them), 372 chapters and 1,896 hadiths, each chapter in order', () => {
    expect(b.kitabs.filter((k) => k.title).length).toBe(19)
    expect(b.babs.length).toBe(372)
    expect(Object.keys(b.hadiths).length).toBe(1896)
    let last = 0
    for (const bab of b.babs) {
      expect(bab.n).toBe(b.babs.indexOf(bab) + 1)
      for (const n of bab.hadiths) {
        expect(n).toBe(last + 1)
        expect(b.hadiths[String(n)].bab).toBe(bab.n)
        last = n
      }
    }
    expect(last).toBe(1896)
  })
  it('nothing of the editor’s footnotes; a grade only from HadeethEnc (with its ids); weak hadiths never the day’s', () => {
    for (const h of Object.values(b.hadiths)) {
      expect((h as Record<string, unknown>).takhrij).toBeUndefined()
      expect(h.text).not.toMatch(/أخرجه\s*:|شرح رياض|عثيمين/)
      if (h.grade || h.attribution || h.weak) expect(h.he?.length).toBeGreaterThan(0)
      if (h.weak) expect(dayEligible(h)).toBe(false)
    }
  })
  it('the day’s pick: an eligible hadith, the same all day, another the next day', () => {
    const a = riyadDayPick(b, '2026-12-01')!
    expect(dayEligible(a)).toBe(true)
    expect(a.sahihayn).toBeTruthy()
    expect(riyadDayPick(b, '2026-12-01')!.n).toBe(a.n)
    expect(riyadDayPick(b, '2026-12-02')!.n).not.toBe(a.n)
  })
  for (const lang of ['en', 'tr', 'fa', 'ru']) {
    it.skipIf(!has(`${BUILT}/riyad-book-${lang}.json`))(`${lang}: rows only for the edition's hadiths, each a text in the language`, () => {
      const f = json<RiyadLang>(`${BUILT}/riyad-book-${lang}.json`)
      expect(f.source.url).toMatch(/^https:\/\/islamhouse\.com\//)
      expect(Object.keys(f.rows).length).toBeGreaterThan(1000)
      for (const [k, t] of Object.entries(f.rows)) {
        expect(b.hadiths[k], k).toBeTruthy()
        expect(t.trim().length).toBeGreaterThan(10)
        expect(t).not.toMatch(/[Ͱ-Ͽ]/) // no symbol-font glyph left
      }
    })
  }
})

describe('Riyad al-Salihin: the screen’s rules', () => {
  it('reads its paths, and the router sends them to the book', () => {
    expect(riyadOfPath('/today/riyad')).toEqual({ bab: null, n: null })
    expect(riyadOfPath('/today/riyad/12')).toEqual({ bab: 12, n: null })
    expect(riyadOfPath('/today/riyad/12/95')).toEqual({ bab: 12, n: 95 })
    expect(riyadOfPath('/today/riyad/999')).toEqual({ bab: null, n: null })
    expect(parseRoute('/today/riyad')).toEqual({ view: 'today', tool: 'riyad' })
    expect(parseRoute('/today/riyad/12/95')).toEqual({ view: 'today', tool: 'riyad' })
  })
  it('the reader’s language first, then the English book, so marked; none in neither', () => {
    const src = { item: 1, url: 'https://islamhouse.com/x', title: 'T' }
    const own: RiyadLang = { lang: 'de', source: src, rows: { '1': 'de' } }
    const en: RiyadLang = { lang: 'en', source: src, rows: { '1': 'en1', '2': 'en2' } }
    expect(rowFor(1, own, en)).toMatchObject({ text: 'de', fallback: false })
    expect(rowFor(2, own, en)).toMatchObject({ text: 'en2', fallback: true })
    expect(rowFor(3, own, en)).toBeNull()
    expect(riyadCredit({ ...src, by: 'X' })).toBe('T · X · IslamHouse')
  })
  it('a card set carries the chapter and HadeethEnc’s grade and attribution; none for a weak hadith (rule 10)', () => {
    const h = { n: 7, text: 'وعن أبي هريرة …', grade: 'صحيح', attribution: 'رواه مسلم' }
    const d = riyadDeck(h, { kitab: null, bab: 'باب الإخلاص', babN: 1 }, 'en', { title: 'Riyad as-Salihin', hadithN: 'Hadith 7', tr: { text: 'Abu Hurairah reported…', lang: 'en', credit: 'Gardens · IslamHouse', label: 'Translated by people' } })!
    expect(d.title).toBe('باب الإخلاص')
    const [arQ, trQ] = d.sections[0].blocks as { text: string; source: string; by?: string }[]
    expect(arQ.text).toBe(h.text)
    expect(arQ.by).toContain('صحيح')
    expect(arQ.by).toContain('رواه مسلم')
    expect(arQ.source).toContain('رياض الصالحين')
    expect(arQ.source).toContain('باب الإخلاص')
    expect(trQ.source).toBe('Gardens · IslamHouse')
    expect(riyadDeck({ ...h, weak: true }, { kitab: null, bab: 'b', babN: 1 }, 'en', { title: 't', hadithN: 'h' })).toBeNull()
  })
  it('has its words in the ten languages, every key filled', () => {
    const keys = Object.keys(RIYAD.ar).sort()
    for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      expect(Object.keys(RIYAD[l]).sort()).toEqual(keys)
      for (const k of keys) expect(String(RIYAD[l][k as keyof typeof RIYAD.ar]).trim().length, `${l}.${k}`).toBeGreaterThan(0)
    }
    expect(firstPara({ text: 'a\nb' })).toBe('a')
    // the day's card: off by default, a preview by its address only
    expect(RIYAD_DAY).toBe(false)
    expect(riyadDayOn('')).toBe(false)
    expect(riyadDayOn('?lang=en&riyadDay=1')).toBe(true)
  })
})

describe.skipIf(!has(`${BUILT}/riyad-passages.sql`))('Riyad al-Salihin: the passages of «اسأل» (not loaded)', () => {
  it('only riyad:<n> passages of hadiths in the two Sahihs, never a weak one; FTS rows by rowid only', () => {
    const b = json<RiyadArabic>(`${BUILT}/riyad-book-ar.json`)
    const ids = json<string[]>(`${BUILT}/riyad-passages.ids.json`)
    expect(ids.length).toBeGreaterThan(500)
    for (const id of ids) {
      const h = b.hadiths[id.slice('riyad:'.length)]
      expect(h.weak).toBeFalsy()
      expect(h.sahihayn).toBeTruthy()
      expect(h.he ?? []).toEqual([])
    }
    const sql = fs.readFileSync(P(`${BUILT}/riyad-passages.sql`), 'utf8')
    expect(sql).not.toMatch(/DELETE FROM hadith_(en_)?fts WHERE id/)
    expect(sql).not.toMatch(/DROP|imuslim-passages/)
  })
})
