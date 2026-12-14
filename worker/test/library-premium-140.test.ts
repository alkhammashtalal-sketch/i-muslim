// «المكتبة» in the premium design (relay/w1/topics/library-premium.md B13; web/src/library/premium), behind
// VITE_POLISH_LIBRARY:
//   - every book of data/library.json on the shelves once, in «الكتب»'s order (the groups in the file's order), its title
//     on its spine as the file writes it (the English form outside Arabic where the file gives one), its ribbon exactly
//     when it has a `reader`, its leather one of its group's colours as add-on 23:25 names them, its shelf as 23:00 pairs
//     the groups;
//   - no title, author, publisher, link or order of the file changed (the file byte for byte as on ramadan-148);
//   - a book's sheet: «اقرأ» only with a reader, to that reader; «افتح المصدر» always, to the book's link; no publisher's
//     cover;
//   - the spines' sizes: the title never under 12.5 px, the spine never under 44 wide, the title fits the panel by the
//     model's own measure;
//   - the new words in all the languages; the motion on the tokens; each image a WebP ≤ 40 KB in COMPONENTS.csv;
//   - off (the switch unset, as in these tests), the library is as it was: every branch reads the switch where it is
//     written, the chunk is imported lazily behind it, and the index renders the same markup with or without `premium`.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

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
vi.stubGlobal('localStorage', new MemStorage())
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/quran'))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const M = await import('../../web/src/library/premium/shelf-model')
const { Shelves } = await import('../../web/src/library/premium/Shelves')
const { BookSheet } = await import('../../web/src/library/premium/BookSheet')
const { LBP_TEXT } = await import('../../web/src/library/premium/strings-library-premium')
const { LIB } = await import('../../web/src/library/strings-library')
const { QuranIndex } = await import('../../web/src/quran/QuranIndex')
const { PremiumIndex } = await import('../../web/src/library/premium/premium-index')
const { MOTION, MOTION_CAP } = await import('../../web/src/v2/motion/tokens')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
const lib = JSON.parse(read('data/library.json')) as { groups: string[]; books: { id: string; group: string; lang?: string; title: string; titleEn?: string; reader?: string; url: string; editions: unknown[] }[] }

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
/** The rendered spines: each its attributes and its title's words. */
function spines(html: string) {
  return html
    .split(/(?=<button type="button" class="lbp-sp")/)
    .filter((x) => x.startsWith('<button type="button" class="lbp-sp"'))
    .map((p) => {
      const at = (k: string) => /* attribute */ new RegExp(`${k}="([^"]*)"`).exec(p)?.[1] ?? ''
      const body = p.slice(0, p.indexOf('</button>'))
      return {
        id: at('data-book'),
        group: at('data-group'),
        leather: at('data-leather'),
        reader: at('data-reader'),
        ribbon: body.includes('data-testid="lbp-ribbon"'),
        title: decode(/<span class="lbp-spt[^"]*"><span[^>]*>([^<]*)<\/span>/.exec(body)?.[1] ?? ''),
        label: decode(at('aria-label')),
      }
    })
}

/** The colours of each group as add-on 23:25 writes them («ألوان المجموعات»), and the adhkar's green of the board. */
const TOPIC_COLOURS: Record<string, string[]> = {
  quran: ['lapis', 'black'],
  hadith: ['oxblood', 'cognac'],
  aqeedah: ['green', 'black', 'cognac'],
  salaf: ['cognac', 'black', 'oxblood'],
  names: ['lapis', 'oxblood'],
  translations: ['lapis', 'black'],
  pron: ['cognac', 'green'],
  adhkar: ['green'],
}
const ORDER = lib.groups.flatMap((g) => lib.books.filter((b) => b.group === g).map((b) => b.id))

describe('every book on the shelves, once, as the file has it', () => {
  for (const lang of ['ar', 'en', 'ur', 'fr'] as Lang[]) {
    it(`${lang}: each book once, in «الكتب»'s order, its title, its ribbon by its reader, its leather from its group`, () => {
      const html = render(lang, h(Shelves, {}))
      const s = spines(html)
      expect(s.map((x) => x.id)).toEqual(ORDER)
      expect(s).toHaveLength(lib.books.length)
      for (const x of s) {
        const b = lib.books.find((y) => y.id === x.id)!
        expect(x.group, x.id).toBe(b.group)
        expect(x.title, x.id).toBe(lang === 'ar' || !b.titleEn ? b.title : b.titleEn)
        expect(x.reader, x.id).toBe(b.reader ? '1' : '0')
        expect(x.ribbon, x.id).toBe(!!b.reader)
        expect(x.label, x.id).toContain(b.reader ? LBP_TEXT[lang].readsHere : LBP_TEXT[lang].opensOnSite)
        expect(TOPIC_COLOURS[b.group], `${x.id} ${x.leather}`).toContain(x.leather)
      }
      // the one line that says what the ribbon means, above the shelves
      expect(decode(html)).toContain(LBP_TEXT[lang].legend)
      expect(html.indexOf('lbp-lgd')).toBeLessThan(html.indexOf('lbp-shelf'))
    })
  }
  it('the ribbons: exactly the books with a reader (15 of 42 today)', () => {
    const s = spines(render('ar', h(Shelves, {})))
    expect(s.filter((x) => x.ribbon).map((x) => x.id)).toEqual(ORDER.filter((id) => lib.books.find((b) => b.id === id)!.reader))
  })
  it('the shelves as 23:00 pairs the groups: the hadith with the adhkar, the Names with the creed, the translations with the pronunciation', () => {
    expect(M.shelvesOf(lib.groups as never)).toEqual([['quran'], ['hadith', 'adhkar'], ['names', 'aqeedah'], ['salaf'], ['translations', 'pron']])
    const html = render('ar', h(Shelves, {}))
    expect((html.match(/data-testid="library-shelf"/g) ?? []).length).toBe(5)
    // a gold bookend between two groups on one shelf: three shelves are shared
    expect((html.match(/class="lbp-bookend"/g) ?? []).length).toBe(3)
    // a brass plate under each group, its name «الكتب»'s own
    for (const g of lib.groups) expect(decode(html)).toContain(`id="lbp-g-${g}"><span class="lbp-plate-in">${(LIB.ar.groups as Record<string, string>)[g]}</span>`)
  })
  it('each group\'s leathers in turn, as the board laid them; every leather has its three pieces', () => {
    for (const [g, list] of Object.entries(M.GROUP_LEATHER)) for (const c of list) expect(TOPIC_COLOURS[g], g).toContain(c)
    expect([...M.LEATHERS].sort()).toEqual(['black', 'cognac', 'green', 'lapis', 'oxblood'])
    const css = read('web/src/library/premium/library-premium.css')
    for (const c of M.LEATHERS) for (const p of ['spt', 'spp', 'spb']) expect(css, `${p}_${c}`).toContain(`url('./art/${p}_${c}.webp')`)
  })
  it('a spine is the same every time: its height from its id, not at random', () => {
    const a = M.shelfModel(lib.books as never, lib.groups as never, 'ar')
    const b = M.shelfModel(lib.books as never, lib.groups as never, 'ar')
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    const hs = new Set(a.flat().flatMap((g) => g.books.map((x) => x.spine.h)))
    expect(hs.size).toBeGreaterThan(4)
  })
})

describe('no title, author, publisher, link or order changed', () => {
  it('data/library.json byte for byte as on ramadan-148 (1f350f92e)', () => {
    const base = execFileSync('git', ['show', '1f350f92e:data/library.json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 << 20 })
    expect(read('data/library.json')).toBe(base)
  })
  it('the premium modules write no book of their own: no title, author or link in them', () => {
    for (const f of ['Shelves.tsx', 'BookSheet.tsx', 'Spine.tsx', 'shelf-model.ts', 'strings-library-premium.ts', 'LibraryPremium.tsx']) {
      const src = read(`web/src/library/premium/${f}`)
      for (const b of lib.books) {
        if (b.title.length > 6) expect(src, `${f} ${b.id}`).not.toContain(b.title)
        expect(src, `${f} ${b.id}`).not.toContain(b.url)
      }
    }
  })
})

describe('a book\'s sheet', () => {
  const at = (id: string) => {
    const b = lib.books.find((x) => x.id === id)!
    const i = lib.books.filter((x) => x.group === b.group).indexOf(b)
    return { b, sp: M.spineOf(b as never, i, 'ar') }
  }
  it('with a reader: «اقرأ» to its reader and «افتح المصدر» to its link; its own spine big, no generic or publisher cover', () => {
    const { b, sp } = at('riyad')
    const html = render('ar', h(BookSheet, { book: b as never, spine: sp, group: 'hadith', onClose: () => undefined }))
    expect(html).toContain(`href="${b.reader}" data-testid="library-sheet-read"`)
    expect(decode(html)).toContain(`href="${b.url}" target="_blank"`)
    expect(html).toContain('data-testid="library-sheet-open"')
    expect(html).toMatch(/class="lbp-sp is-big"[^>]*data-leather="cognac"/)
    expect(html).not.toMatch(/bookcover|cover\.(png|webp|jpe?g)/)
    // the count of the editions in other languages
    expect(decode(html)).toContain(`${LIB.ar.otherLangs}: ٣`)
  })
  it('without a reader: no «اقرأ», «افتح المصدر» always', () => {
    for (const id of lib.books.filter((x) => !x.reader).map((x) => x.id)) {
      const { b, sp } = at(id)
      const html = render('en', h(BookSheet, { book: b as never, spine: sp, group: b.group as never, onClose: () => undefined }))
      expect(html, id).not.toContain('library-sheet-read')
      expect(decode(html), id).toContain(`href="${b.url}" target="_blank"`)
    }
  })
  it('a title in a script Amiri lacks never falls to system-ui (the iOS web view draws it as the LastResort box)', () => {
    const css = read('web/src/library/premium/library-premium.css')
    const spine = /\.lbp-spt > span \{[^}]*font-family: ([^;]+);/.exec(css)![1]
    expect(spine).toBe("'Amiri Arabic', 'Amiri Latin', 'Noto Sans Bengali', 'Noto Sans Devanagari', serif")
    expect(read('web/src/library/premium/Shelves.tsx')).toContain(`const family = \`${spine}\``)
    const meta = /\.lbp-sh-eds \{\s*font-family: ([^;]+);/.exec(css)![1]
    expect(meta).not.toMatch(/system-ui|--font-ui/)
    expect(lib.books.map((b) => b.lang).filter((l) => l && ['si', 'ja', 'bn'].includes(l)).sort()).toEqual(['bn', 'ja', 'si'])
  })
  it('the bar steps away while it is open', () => {
    expect(read('web/src/library/premium/library-premium.css')).toMatch(/html\[data-lbp-sheet\] \.v2-nav \{\s*visibility: hidden;/)
    expect(read('web/src/library/premium/BookSheet.tsx')).toMatch(/html\.dataset\.lbpSheet = ''[\s\S]*delete html\.dataset\.lbpSheet/)
  })
})

describe('the spines\' sizes: a title never cut, never under 12.5 px, the spine never under 44 wide', () => {
  for (const lang of ['ar', 'en'] as Lang[])
    it(lang, () => {
      for (const shelf of M.shelfModel(lib.books as never, lib.groups as never, lang))
        for (const g of shelf)
          for (const { book, spine: s } of g.books) {
            expect(s.size, book.id).toBeGreaterThanOrEqual(M.SIZE_MIN)
            expect(s.size, book.id).toBe(s.lines === 1 ? 14 : 13)
            expect(s.w, book.id).toBeGreaterThanOrEqual(44)
            expect(s.h, book.id).toBeLessThanOrEqual(M.H_MAX)
            expect(s.lines * s.size * M.LINE, book.id).toBeLessThanOrEqual(s.w - 7)
            expect(M.linesIn(s.text, s.size, M.panelRoom(s.w, s.h)), book.id).toBeLessThanOrEqual(s.lines)
            // 23:25's heights for the Arabic titles
            if (lang === 'ar' && !book.lang && book.title.length <= 30) expect(s.h, book.id).toBeLessThanOrEqual(M.H_LONG)
          }
    })
})

describe('the new words, in every language (CLAUDE.md §4)', () => {
  const keys = Object.keys(LBP_TEXT.ar) as (keyof (typeof LBP_TEXT)['ar'])[]
  it('every key, non-empty, in all the languages; the later ones from their packs, not English', () => {
    expect(LANG_REGISTRY.length).toBe(32)
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[]) for (const k of keys) expect(LBP_TEXT[l][k], `${l}.${k}`).toMatch(/\S/)
    const table = 'web/src/library/premium/strings-library-premium.ts#LBP_TEXT'
    for (const l of PACK_LANGS) {
      const raw = read(`web/src/i18n/packs/${l}.json`)
      const pack = JSON.parse(raw) as Record<string, Record<string, string>>
      expect(Object.keys(pack[table] ?? {}).sort(), l).toEqual([...keys].sort())
      expect(pack[table].legend, l).not.toBe(LBP_TEXT.en.legend)
      // its own block beside «الكتب»'s, not at the pack's end
      const order = Object.keys(pack)
      expect(order.indexOf(table), l).toBe(order.indexOf('web/src/library/strings-library.ts#LIB') + 1)
    }
  })
  it('labels only: no ayah, hadith or book title among them', () => {
    // short interface lines (the only marks the damma that reads «يُقرأ» and «يُفتح»), no ayah's brackets, no quotation
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[])
      for (const v of Object.values(LBP_TEXT[l])) {
        expect(v.length, `${l} ${v}`).toBeLessThan(140)
        expect(v, l).not.toMatch(/[﴿﴾«»ﷺ]|[ًٌٍَِّْ]/)
      }
  })
})

describe('motion within 200 ms (CLAUDE.md §11), on the shared tokens; and the images', () => {
  it('every duration in the style sheet is a token, the tokens at most 200 ms; «تقليل الحركة» stops the moves', () => {
    expect(Math.max(...Object.values(MOTION))).toBeLessThanOrEqual(MOTION_CAP)
    const css = read('web/src/library/premium/library-premium.css')
    for (const m of css.matchAll(/(?:animation|transition)\s*:([^;]+);/g)) {
      if (/^\s*none\s*$/.test(m[1])) continue
      for (const part of m[1].split(',')) expect(part, part).toMatch(/var\(--motion-(fast|base|slow)\)/)
    }
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.lbp-tabs-pill,[\s\S]*transition: none/)
  })
  it('each spine piece a WebP of at most 40 KB, registered in docs/COMPONENTS.csv; the Gemini origin noted', () => {
    const dir = path.join(ROOT, 'web/src/library/premium/art')
    const files = fs.readdirSync(dir)
    expect(files.sort()).toEqual(M.LEATHERS.flatMap((c) => ['spb', 'spp', 'spt'].map((p) => `${p}_${c}.webp`)).sort())
    const csv = read('docs/COMPONENTS.csv')
    for (const f of files) {
      const buf = fs.readFileSync(path.join(dir, f))
      expect(buf.length, f).toBeLessThanOrEqual(40 * 1024)
      expect(buf.subarray(0, 4).toString() + buf.subarray(8, 12).toString(), f).toBe('RIFFWEBP')
      const row = csv.split('\n').find((l) => l.includes(`(${f})`))
      expect(row, f).toBeTruthy()
      expect(row, f).toMatch(/Gemini/)
    }
  })
})

describe('behind the switch: off, the library is as it was', () => {
  it('every premium branch reads VITE_POLISH_LIBRARY === "on" where it is written; the chunk only lazily', () => {
    const app = read('web/src/App.tsx')
    expect(app).not.toMatch(/^import [^\n]*library\/premium/m)
    expect(app).toMatch(/const LibraryPremium =\n\s+import\.meta\.env\.VITE_POLISH_LIBRARY === 'on' \? lazy\(whenOnline\(\(\) => import\('\.\/library\/premium\/LibraryPremium'\)/)
    expect(app).toMatch(/const premiumLibrary =\n\s+import\.meta\.env\.VITE_POLISH_LIBRARY === 'on' &&/)
    expect(read('web/src/quran/QuranIndex.tsx')).toMatch(/const P = import\.meta\.env\.VITE_POLISH_LIBRARY === 'on' \? useContext\(PremiumIndex\) : false/)
    expect(read('web/src/lessons/TajweedLessonsLink.tsx')).toMatch(/const premium = import\.meta\.env\.VITE_POLISH_LIBRARY === 'on' \? useContext\(PremiumIndex\) : false/)
    // the components keep their signatures, so off they compile as before; the context's one call marked pure
    expect(read('web/src/quran/QuranIndex.tsx')).toMatch(/export function QuranIndex\(\) \{/)
    expect(read('web/src/lessons/TajweedLessonsLink.tsx')).toMatch(/export function TajweedLessonsLink\(\{ lang \}: \{ lang: Lang \}\) \{/)
    expect(read('web/src/library/premium/premium-index.ts')).toMatch(/= \/\* @__PURE__ \*\/ createContext\(false\)/)
    for (const f of ['web/src/quran/QuranIndex.tsx', 'web/src/lessons/TajweedLessonsLink.tsx', 'web/src/library/Library.tsx', 'web/src/library/Books.tsx', 'web/src/library/LibraryTabs.tsx'])
      // only the pure context module (dropped when off), never the premium page, its parts or its style sheet
      expect(read(f), f).not.toMatch(/(from |import\()'[^']*library\/premium\/(?!premium-index')|import '[^']*library-premium\.css'/)
  })
  it('off, the Quran index renders the same markup inside the premium context as outside it; on, the premium shortcuts and card', () => {
    const off = render('ar', h(QuranIndex, {}))
    expect(render('ar', h(PremiumIndex.Provider, { value: true }, h(QuranIndex)))).toBe(off)
    expect(off).toContain('class="library-tabs"')
    expect(off).not.toContain('lbp-')
    vi.stubEnv('VITE_POLISH_LIBRARY', 'on')
    try {
      const on = render('ar', h(PremiumIndex.Provider, { value: true }, h(QuranIndex)))
      expect(on).not.toContain('class="library-tabs"')
      expect((on.match(/class="lbp-rd"/g) ?? []).length).toBe(4)
      expect(on).toContain('class="lbp-tjw"')
      expect(on).toContain('class="lbp-tjw-art"')
      // on, outside the premium page (the old library route), as before
      expect(render('ar', h(QuranIndex, {}))).toBe(off)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
