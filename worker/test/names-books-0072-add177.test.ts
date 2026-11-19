// Add-on 0072-add177 §3د, tier 2: the names' explanation from IslamHouse books translated by people
// (scripts/names/books-build.mjs). The full match lives outside git (data/processed/names-books, CLAUDE.md §7); these
// tests read its 20-card sample in git, and the full files only where the staged books are present.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOOKS, buildBook, sampleOf, webOf } from '../../scripts/names/books-build.mjs'
import { ayahRefOf, bookSectionsOf, type NamesBooksFile } from '../../web/src/v2/daily/names/name-books'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'))
type Para = { t?: string; ayah?: string; arabic?: true }
type Built = { book: { item: number; url: string; translator: string[]; author: string[]; sha256: string }; cards: number[]; entries: Record<string, { section: string; paras: Para[]; basis: string[] }[]> }
const AR_ONLY = (t: string) => [...t].filter((c) => /\p{L}/u.test(c)).every((c) => /[؀-ۿ]/.test(c))

describe('the names’ explanation from books translated by people (add-on 0072-add177 §3د, tier 2)', () => {
  for (const b of BOOKS) {
    const sample = `data/samples/names-books/${b.lang}-${b.item}.json`
    it(`${b.lang} ${b.item}: the sample names its book, author or translator, link and file hash`, () => {
      const s = read(sample) as Built
      expect(s.book.url).toBe(`https://islamhouse.com/${b.lang}/books/${b.item}/`)
      expect(s.book.author.length + s.book.translator.length).toBeGreaterThan(0)
      expect(s.book.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(s.cards.length).toBeLessThanOrEqual(20)
    })

    it(`${b.lang} ${b.item}: every linked section has the card’s own quotes of al-Saʿdi as its basis, and no Quran or hadith Arabic is stored`, () => {
      const s = read(sample) as Built
      for (const [n, list] of Object.entries(s.entries))
        for (const sec of list) {
          expect(sec.basis.length, `card ${n}`).toBeGreaterThan(0)
          for (const p of sec.paras) {
            if (p.t !== undefined) expect(AR_ONLY(p.t), `card ${n} §${sec.section}: a paragraph wholly in Arabic kept as text`).toBe(false)
            if (p.ayah !== undefined) expect(ayahRefOf(p.ayah)?.[0] ?? 0).toBeGreaterThan(0)
            if (p.arabic) expect(Object.keys(p)).toEqual(['arabic'])
          }
        }
    })

    it(`${b.lang} ${b.item}: where the staged book is present, the full file and the sample are what it gives now`, () => {
      const built = buildBook(b)
      if (!built) return // the book is staged outside git (data/raw/staging-1.3/islamhouse-names)
      const full = path.join(ROOT, `data/processed/names-books/${b.lang}-${b.item}.json`)
      expect(JSON.parse(JSON.stringify(built))).toEqual(JSON.parse(fs.readFileSync(full, 'utf8')))
      expect(JSON.parse(JSON.stringify(sampleOf(built)))).toEqual(read(sample))
      expect(Object.keys(webOf([built]).cards).length).toBe(built.cards.length)
    })
  }

  it('the screen: a card’s sections in order, none without words of their own, nothing for a card with none', () => {
    const file: NamesBooksFile = {
      books: [{ item: 1, title: 'B', author: ['A'], translator: ['T'], publisher: [], url: 'https://islamhouse.com/x/books/1/' }],
      sections: { '1:a': { book: 0, heading: 'H', paras: [{ t: 'words' }, { ayah: 'quran:55:29' }] }, '1:b': { book: 0, heading: 'H2', paras: [{ arabic: true }] } },
      cards: { '1': ['1:a', '1:b'] },
    }
    expect(bookSectionsOf(file, 1).map((s) => s.id)).toEqual(['1:a'])
    expect(bookSectionsOf(file, 2)).toEqual([])
    expect(bookSectionsOf(null, 1)).toEqual([])
    expect(ayahRefOf('quran:55:29')).toEqual([55, 29])
  })
})
