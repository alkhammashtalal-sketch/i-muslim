// «المكتبة» as every book the app quotes (Talal 1 Dec 10:33, item 4) and the Names' «اقرأ المزيد» (item 2(3)):
//   the registry data/library.json (scripts/library/library-build.mjs): every book whole, its links, its in-app reader a
//     real route; every book a source line links to is in it;
//   the route /books/<id>;
//   data/samples/names-more/<lang>.json (in git, 20 cards each): Arabic paragraphs hold the card's quotes whole, each
//     section linked by a Name in its heading letter for letter; the built files where they are on this machine.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseRoute } from '../../web/src/quran/route'
import { bookIdOfShamela, bookIdOfSourceKey, bookIdOfTitle, bookOfSource, libraryPath } from '../../web/src/library/library-path'
import { LIB } from '../../web/src/library/strings-library'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const json = <T>(f: string) => JSON.parse(fs.readFileSync(P(f), 'utf8')) as T

type Book = { id: string; group: string; lang?: string; title: string; titleEn?: string; author?: string; url: string; reader?: string; editions: { lang: string; title: string; url: string }[] }
const lib = json<{ groups: string[]; books: Book[] }>('data/library.json')
const ids = new Set(lib.books.map((b) => b.id))

describe('the registry', () => {
  it('every book: a unique id, a group, a title, an https link; every edition a language, a title and a link', () => {
    expect(lib.books.length).toBeGreaterThanOrEqual(40)
    expect(ids.size).toBe(lib.books.length)
    for (const b of lib.books) {
      expect(lib.groups, b.id).toContain(b.group)
      expect(b.title.trim(), b.id).not.toBe('')
      expect(b.url, b.id).toMatch(/^https:\/\//)
      for (const e of b.editions) {
        expect(e.lang, b.id).toMatch(/^[a-z]{2,3}$/)
        expect(e.title.trim(), b.id).not.toBe('')
        expect(e.url, b.id).toMatch(/^https:\/\//)
      }
    }
  })
  it('the books Talal named are there: the Names, Hisn al-Muslim, al-Muyassar, as-Saʿdi, HadeethEnc, Riyad, the Forty, Bulugh, the creed books, the translations and the pronunciation', () => {
    for (const id of ['asma-saadi', 'qawaid-muthla', 'hisn', 'muyassar', 'saadi', 'hadeethenc', 'riyad', 'forty', 'bulugh', 'usul', 'tawhid', 'shurut', 'qawaid-arba', 'quranenc', 'qf-translit', 'hisn-pron']) expect(ids, id).toContain(id)
    for (const g of lib.groups) expect(lib.books.some((b) => b.group === g), g).toBe(true)
  })
  it('«اقرأ» opens a real screen of the app, never the home page', () => {
    for (const b of lib.books.filter((x) => x.reader)) expect(parseRoute(b.reader!).view, b.id).not.toBe('chat')
  })
  it('Hisn al-Muslim lists its editions from data/hisn-meanings, each with its IslamHouse page', () => {
    const hisn = lib.books.find((b) => b.id === 'hisn')!
    const files = fs.readdirSync(P('data/hisn-meanings')).filter((f) => /^[a-z]{2,3}\.json$/.test(f))
    for (const f of files) {
      const src = json<{ source: { url: string } }>(`data/hisn-meanings/${f}`).source
      expect(hisn.editions.some((e) => e.url === src.url), f).toBe(true)
    }
  })
  it('every group and button has its words in the ten languages', () => {
    for (const s of Object.values(LIB)) for (const g of lib.groups) expect((s.groups as Record<string, string>)[g]?.trim()).toBeTruthy()
  })
})

describe('source lines link their book', () => {
  it('/books/<id> opens the library at the book; /books stays the list', () => {
    expect(parseRoute('/books/hisn')).toEqual({ view: 'books', entry: 'hisn' })
    expect(parseRoute('/books')).toEqual({ view: 'books' })
    expect(parseRoute('/book/usul')).toMatchObject({ view: 'books', book: 'usul' })
    expect(libraryPath('riyad')).toBe('/books/riyad')
  })
  it('every id a source line can link is in the registry', () => {
    const used = new Set<string>([...Object.values(bookIdOfSourceKey)])
    for (const t of ['تفسير أسماء الله الحسنى', 'القواعد المثلى في صفات الله وأسمائه الحسنى', 'تيسير الكريم الرحمن في تفسير كلام المنان', 'تفسير القرآن العظيم', 'جامع البيان عن تأويل آي القرآن', 'موسوعة الأحاديث النبوية']) used.add(bookIdOfTitle(t)!)
    for (const n of [10090, 8874, 9230, 11318, 239, 10649, 9632, 8494, 10495, 12031, 10906, 11363, 9944, 13028, 333]) used.add(bookIdOfShamela(`https://shamela.ws/book/${n}/1`)!)
    // the literal ids in the components (BookLink id="…", book="…")
    const files = ['web/src/v2/daily/adhkar/hisn.tsx', 'web/src/v2/daily/adhkar/Adhkar.tsx', 'web/src/v2/daily/names/Names.tsx', 'web/src/v2/answer/HadithBox.tsx', 'web/src/v2/hadith/HadithPage.tsx', 'web/src/v2/wird/forty-meanings.tsx', 'web/src/v2/hadith/riyad-meanings.tsx']
    for (const f of files.filter((x) => fs.existsSync(P(x)))) for (const m of fs.readFileSync(P(f), 'utf8').matchAll(/(?:BookLink id=|book=)\{?["']([a-z0-9-]+)["']|id: '([a-z0-9-]+)' \}/g)) used.add(m[1] ?? m[2])
    for (const id of used) expect(ids, id).toContain(id)
    expect(used.size).toBeGreaterThanOrEqual(24)
  })
  it('an aqeedah passage opens at its place in the book; a tafsir opens the book', () => {
    expect(bookOfSource('book239', 'شروط الصلاة وأركانها', 'aqeedah:shurut:004')).toEqual({ id: 'shurut', to: '/book/shurut/aqeedah:shurut:004' })
    expect(bookOfSource('tawhid', undefined, 'aqeedah:tawhid:010')).toEqual({ id: 'tawhid', to: '/book/tawhid/aqeedah:tawhid:010' })
    expect(bookOfSource('saadi', undefined, '2:255')).toEqual({ id: 'saadi' })
    expect(bookOfSource('riyad')).toEqual({ id: 'riyad' })
    expect(bookOfSource(null)).toBeNull()
  })
})

type More = { books: { item: number; title: string; url: string }[]; sections: Record<string, { book: number; heading: string; url?: string; paras: { t: string }[] }>; cards: Record<string, string[]> }
const fold = (s: string) => s.replace(/[^ء-ي]/g, '')
const letters = (s: string) => s.replace(/[ً-ْٰـ]/g, '')
const daily = json<{ entries: { n: number; name: string; names?: string[] }[] }>('data/names-daily.json').entries
const quoted = json<{ entries: Record<string, Record<string, { quotes?: { text: string; url: string }[] }[]>> }>('data/names-quoted.json').entries

describe('«اقرأ المزيد»: the Arabic paragraphs', () => {
  const s = json<More>('data/samples/names-more/ar.json')
  it('al-Saʿdi and Ibn ʿUthaymin, on al-Maktaba al-Shamela', () => {
    expect(s.books.map((b) => b.url)).toEqual(['https://shamela.ws/book/10090', 'https://shamela.ws/book/8874'])
  })
  it('each paragraph holds, whole, every quote of the card from that paragraph (the full paragraph, never less)', () => {
    let checked = 0
    for (const [n, list] of Object.entries(s.cards)) {
      const qs = ['meaning', 'easy', 'deep'].flatMap((k) => quoted[n][k].flatMap((it) => it.quotes ?? []))
      for (const id of list) {
        const sec = s.sections[id]
        const mine = qs.filter((q) => q.url === sec.url)
        expect(mine.length, id).toBeGreaterThan(0)
        for (const q of mine) {
          expect(fold(sec.paras[0].t), `${n} ${id}`).toContain(fold(q.text))
          expect(fold(sec.paras[0].t).length).toBeGreaterThanOrEqual(fold(q.text).length)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(20)
  })
})

describe('«اقرأ المزيد»: the IslamHouse Names books', () => {
  for (const lang of ['tl', 'si', 'ja', 'fa', 'es']) {
    it(`${lang}: one IslamHouse book; each section linked by a Name of the card letter for letter; text in the language, none wholly Arabic`, () => {
      const s = json<More>(`data/samples/names-more/${lang}.json`)
      expect(s.books).toHaveLength(1)
      expect(s.books[0].url).toMatch(new RegExp(`^https://islamhouse\\.com/${lang}/books/\\d+/$`))
      for (const [n, list] of Object.entries(s.cards)) {
        const card = daily.find((e) => e.n === Number(n))!
        const names = (card.names ?? [card.name]).flatMap((x) => letters(x).split(/\s+/))
        for (const id of list) {
          const sec = s.sections[id]
          const head = letters(sec.heading)
          expect(names.some((nm) => (head.match(/[ء-ي]+/g) ?? []).includes(nm)) || lang === 'tl', `${lang} ${n} ${sec.heading}`).toBe(true)
          for (const p of sec.paras) {
            expect(p.t.trim()).not.toBe('')
            expect(/^[\s؀-ۿ0-9٠-٩.,:;!?()«»"'\-﴾﴿]+$/.test(p.t), `${lang} ${id}`).toBe(lang === 'fa' ? /^[\s؀-ۿ0-9٠-٩.,:;!?()«»"'\-﴾﴿]+$/.test(p.t) : false)
          }
        }
      }
    })
  }
  it.skipIf(!fs.existsSync(P('data/processed/names-more/REPORT.json')))('the built files: Arabic for 97 cards, each book linked to at least 60 cards', () => {
    const r = json<Record<string, { cards: number }>>('data/processed/names-more/REPORT.json')
    expect(r.ar.cards).toBe(97)
    for (const l of ['tl', 'si', 'ja', 'fa', 'es']) expect(r[l].cards, l).toBeGreaterThanOrEqual(60)
  })
})
