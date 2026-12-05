// «حصن المسلم» from IslamHouse, dhikr by dhikr (decision 15 of 1.3; the first rule, add-on 0072-add160): each
// language's data/hisn-meanings/<code>.json holds the translation paragraph of the dhikrs whose Arabic matched ours,
// verbatim, and the screens show it with its credit; a dhikr with no row shows nothing new.
//   verbatim: each fixture row (data/samples/islamhouse-hisn/<code>.json) is the file's row letter for letter, and
//     where the staged book text is on this machine (data/raw/staging-1.3/islamhouse-hisn, outside git) every row of
//     the file is found in it, spaces and line breaks taken away (a PDF's line breaks, its page footers where a
//     paragraph runs over a page, and the spacing the build takes from macOS PDFKit where pypdf broke a word — add-on
//     0072-add177 §3أ — are layout, not wording);
//   credit: the book's name in all 32 languages, the translator or publisher IslamHouse names, «IslamHouse», and the
//     item's page on islamhouse.com; the source in data/sources.json with each language's version;
//   nothing for the unmatched: every key is one of our entries, and a key with no row gives no row.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { isEnglishUi } from '../../shared/world-langs'
import { hisnCredit, hisnRow, type HisnFile } from '../../web/src/v2/daily/adhkar/hisn-model'
import { TOOLS } from '../../web/src/v2/daily/strings-tools'
import { registerPack } from '../../web/src/i18n/pack-core'
import { glossCredit } from '../../web/src/v2/daily/mawaqif/DhikrSay'
import { meaningLine, type SayFiles } from '../../web/src/v2/daily/mawaqif/say-model'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const read = (f: string) => fs.readFileSync(P(f), 'utf8')
const json = <T>(f: string) => JSON.parse(read(f)) as T

const SERVED_CODES = new Set(json<{ langs: { code: string }[] }>('data/served-langs.json').langs.map((l) => l.code))
const DIR = 'data/hisn-meanings'
const FILES = fs
  .readdirSync(P(DIR))
  .filter((f) => f.endsWith('.json'))
  .map((f) => json<HisnFile>(`${DIR}/${f}`))
type Sample = { lang: string; staged: string; rows: { key: string; text: string; line: number; arLine: number }[] }
const SAMPLE = (lang: string) => json<Sample>(`data/samples/islamhouse-hisn/${lang}.json`)

// Our entries, as scripts/ingest/islamhouse-hisn-build.py lists them
const split = json<{ items: { id: string; parts: string[]; quran?: unknown }[] }>('data/adhkar-split.json')
const highlights = json<{ highlights: { id: string; segments: string[] }[] }>('data/adhkar-highlights.json')
const mawaqif = json<{ situations: { id: string; stages: { items: { kind: string; segments: string[] }[] }[] }[] }>('data/mawaqif.json')
const KEYS = new Set<string>([
  ...split.items.filter((x) => !x.quran).flatMap((x) => x.parts.map((p) => `${p}:${x.id}`)),
  ...highlights.highlights.filter((h) => h.segments?.length).map((h) => h.id),
  ...mawaqif.situations.flatMap((s) =>
    s.stages
      .flatMap((st) => st.items)
      .flatMap((it, i) => (it.kind === 'say' && it.segments.length ? [`mq:${s.id}-${i}`] : [])),
  ),
])

/** Spaces and line breaks taken away: the letters alone, in their order. */
// spaces are layout; and (decision 418) the Sinhala edition's stray ZWJ before the al-lakuna is encoding, which the
// build drops (islamhouse-hisn-build.py clean())
const fold = (s: string) => s.replace(/\s+/g, '').replace(/([ක-ෆ])‍(්)/g, '$1$2')
/** add-on 0072-add177 §3أ: the row's letters as at most three runs of the book's, in order and close together (a
 *  paragraph that runs over one or two pages, whose footnotes, page number and page mark sit between its parts, in
 *  whatever form the edition writes them). */
function inRuns(book: string, row: string, runs = 3, gap = 4000): boolean {
  const go = (from: number, rest: string, left: number): boolean => {
    if (!rest) return true
    if (!left) return false
    // the longest prefix of what is left found in the window, then the rest after it
    for (let n = rest.length; n >= Math.min(15, rest.length); n--) {
      const at = book.indexOf(rest.slice(0, n), from)
      if (at >= 0 && (from === 0 || at - from <= gap)) return go(at + n, rest.slice(n), left - 1)
    }
    return false
  }
  return go(0, row, runs)
}
/** A PDF's text without its page footers: a footnote run (a line «1 …») to the page mark, and the page numbers. */
function body(text: string) {
  const out: string[] = []
  let skip = false
  for (const l of text.split('\n').map((x) => x.trim())) {
    if (/^\f?\[\[page \d+\]\]$/.test(l)) {
      skip = false
      continue
    }
    if (skip) continue
    if (/^\d{1,2}\s+(?!-)\S/.test(l)) {
      skip = true
      continue
    }
    if (/^\d{1,3}$/.test(l)) continue
    out.push(l)
  }
  return out.join(' ')
}

describe('Hisn al-Muslim from IslamHouse (decision 15 of 1.3)', () => {
  it('has languages, each of ours, with its IslamHouse item, page and version', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(10)
    for (const f of FILES) {
      // ours, or (add-on 0072-add216 §1) one of the languages with the English interface, its content in itself, or
      // (add-on 0072-add269) any served content language (data/served-langs.json)
      expect((ALL_LANGS as readonly string[]).includes(f.lang) || isEnglishUi(f.lang) || SERVED_CODES.has(f.lang), f.lang).toBe(true)
      expect(f.lang).not.toBe('ar')
      expect(f.source.url, f.lang).toBe(`https://islamhouse.com/${f.lang}/books/${f.source.item}/`)
      expect(f.source.version, f.lang).toMatch(/^(\d{4}-\d{2}-\d{2}|[a-z]{2}\d+v[\d.]+ - \d{2}\/\d{2}\/\d{4})$/)
      // add-on 0072-add269: an edition read by two OCR engines keeps every dhikr whose lines were all accepted, however few
      expect(Object.keys(f.rows).length, f.lang).toBeGreaterThan(/add-on 0072-add269/.test((f.source as { ocr?: string }).ocr ?? '') ? 0 : 10)
    }
  })

  it('keys only our entries, each row a translation in the language (no Arabic, no book numbering left)', () => {
    for (const f of FILES)
      for (const [k, row] of Object.entries(f.rows)) {
        expect(KEYS.has(k), `${f.lang} ${k}`).toBe(true)
        expect(row.text.trim(), `${f.lang} ${k}`).toBe(row.text)
        expect(row.text.length, `${f.lang} ${k}`).toBeGreaterThan(2)
        expect(row.text, `${f.lang} ${k}`).not.toMatch(/^\(?\d{1,3}\)?\s*[-.)]/)
        // Persian is written in Arabic letters; the others have no Arabic in the meaning
        if (f.lang !== 'fa') expect((row.text.match(/[ء-ي]/g) ?? []).length, `${f.lang} ${k}`).toBeLessThan(4)
      }
  })

  it('the fixture is the file letter for letter, and the file is the staged book text (spaces folded)', () => {
    let staged = 0
    for (const f of FILES) {
      const s = SAMPLE(f.lang)
      expect(s.rows.length, f.lang).toBeGreaterThan(0)
      expect(s.rows.length, f.lang).toBeLessThanOrEqual(20)
      // the book's text, or (decision 134) its OCR merged from tesseract.js and Vision
      // (add-on 0072-add269) the two engines' accepted lines
      expect([`data/raw/staging-1.3/islamhouse-hisn/${f.lang}/${f.source.file}.txt`, `data/raw/staging-1.3/islamhouse-hisn/${f.lang}/${f.source.file}.ocrm.txt`, `data/raw/staging-1.3/islamhouse-hisn/${f.lang}/${f.source.file}.ocr2.txt`]).toContain(s.staged)
      for (const r of s.rows) expect(f.rows[r.key]?.text, `${f.lang} ${r.key}`).toBe(r.text)
      if (!fs.existsSync(P(s.staged))) continue
      staged++
      const text = read(s.staged)
      const plain = fold(text)
      const paged = fold(body(text))
      const lines = text.split('\n')
      for (const r of s.rows) expect(fold(lines.slice(r.line - 1).join(' ')), `${f.lang} ${r.key} at line ${r.line}`).toContain(fold(r.text).slice(0, 24))
      for (const [k, row] of Object.entries(f.rows)) {
        const t = fold(row.text)
        expect(plain.includes(t) || paged.includes(t) || inRuns(plain, t), `${f.lang} ${k}`).toBe(true)
      }
    }
    // the books are outside git: on a clean tree only the fixture is held
    expect(staged === 0 || staged === FILES.length).toBe(true)
  })

  it('keeps twin adhkar apart (add-on 0072-add177 §3أ: the skeleton match on a broken Arabic layer)', () => {
    // the morning and evening wordings differ in a word or two (أصبحنا / أمسينا): never one translation for both
    for (const f of FILES)
      for (const id of ['3008', '5490']) {
        const m = f.rows[`morning:${id}`]?.text
        const e = f.rows[`evening:${id}`]?.text
        if (m && e) expect(m, `${f.lang} ${id}`).not.toBe(e)
      }
  })

  it('credits the book, its translator or publisher and IslamHouse, in every language', () => {
    for (const code of ALL_LANGS) if (!['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'].includes(code)) registerPack(code, json(`web/src/i18n/packs/${code}.json`))
    for (const code of ALL_LANGS) {
      const s = TOOLS[code]
      for (const k of ['hisnLabel', 'hisnBook', 'humanTr'] as const) expect(s[k]?.trim(), `${code}.${k}`).toBeTruthy()
    }
    for (const f of FILES) {
      // the English interface's strings for a language with the English interface (add-on 0072-add216 §1), and for a
      // served content language outside the 32 (add-on 0072-add269: DhikrSay glossCredit falls back to the interface's)
      const credit = hisnCredit((TOOLS[(isEnglishUi(f.lang) ? 'en' : f.lang) as keyof typeof TOOLS] ?? TOOLS.en).hisnBook, f.source.by)
      expect(credit, f.lang).toMatch(/ · IslamHouse$/)
      if (f.source.by) expect(credit, f.lang).toContain(` · ${f.source.by} · `)
    }
    expect(hisnCredit('Hisn al-Muslim', null)).toBe('Hisn al-Muslim · IslamHouse')
    const src = read('web/src/v2/daily/adhkar/hisn.tsx')
    expect(src).toMatch(/href=\{file\.source\.url\}/)
    expect(src).toMatch(/hisnCredit\(s\.hisnBook, file\.source\.by\)/)
    expect(src).toMatch(/s\.humanTr/)
    // the source and each language's version on the sources page
    const sources = json<{ sources: { id: string; name: unknown; versions?: Record<string, string>; site?: string }[] }>('data/sources.json').sources
    const ih = sources.find((x) => x.id === 'islamhouse')!
    expect(ih.name).toBe('IslamHouse.com')
    expect(ih.site).toBe('https://islamhouse.com/')
    expect(ih.versions).toEqual(Object.fromEntries(FILES.map((f) => [f.lang, f.source.version]).sort()))
  })

  it('gives nothing for an entry with no confident match, and the screens ask by the same keys', () => {
    for (const f of FILES) {
      const missing = [...KEYS].filter((k) => !f.rows[k])
      expect(missing.length, f.lang).toBeGreaterThan(0)
      for (const k of missing) expect(hisnRow(f, k), `${f.lang} ${k}`).toBeNull()
      for (const k of Object.keys(f.rows)) expect(hisnRow(f, k)?.text).toBe(f.rows[k].text)
    }
    expect(hisnRow(null, 'morning:3008')).toBeNull()
    const adhkar = read('web/src/v2/daily/adhkar/Adhkar.tsx')
    // add-on 0072-add266: the lists and the categories ask by the same keys through DhikrSay too
    expect(adhkar).toMatch(/<DhikrSay files=\{say\} k=\{`\$\{part\}:\$\{h\.id\}`\} \/>/)
    expect(adhkar).toMatch(/<DhikrSay files=\{say\} k=\{h\.id\} meaning=\{!titleIsMeaning\(say, h\.id, h\)\} none=\{!\(h\.translation\?\.text && h\.translation\.lang === content\)\} \/>/)
    // add-on 0072-add264: «أذكار المواقف» ask by the same keys through DhikrSay (the reading, then this meaning)
    expect(adhkar).toMatch(/<DhikrSay files=\{say\} k=\{`mq:\$\{id\}`\} \/>/)
    expect(read('web/src/v2/daily/mawaqif/Mawaqif.tsx')).toMatch(/<DhikrSay files=\{say\} k=\{`mq:\$\{sit\.id\}-\$\{cur\.index\}`\} \/>/)
    // each language its own chunk, Arabic none
    expect(read('web/src/v2/daily/adhkar/hisn.tsx')).toMatch(/import\.meta\.glob<HisnFile>\('\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/data\/hisn-meanings\/\*\.json', \{ import: 'default' \}\)/)
    expect(fs.existsSync(P(DIR, 'ar.json'))).toBe(false)
  })
})

// add-on 0072-add269: a second edition in a language (data/hisn-meanings-2), only for the adhkar the first lacks
describe('Hisn al-Muslim, second editions (add-on 0072-add269)', () => {
  const DIR2 = 'data/hisn-meanings-2'
  const FILES2 = fs.existsSync(P(DIR2)) ? fs.readdirSync(P(DIR2)).filter((f) => f.endsWith('.json')).map((f) => json<HisnFile>(`${DIR2}/${f}`)) : []
  it('each is another IslamHouse item of a served language, and adds only what the first edition lacks', () => {
    for (const f of FILES2) {
      expect(SERVED_CODES.has(f.lang), f.lang).toBe(true)
      expect(f.source.url, f.lang).toBe(`https://islamhouse.com/${f.lang}/books/${f.source.item}/`)
      const first = FILES.find((x) => x.lang === f.lang)
      expect(first, f.lang).toBeTruthy()
      expect(f.source.item, f.lang).not.toBe(first!.source.item)
      for (const [k, row] of Object.entries(f.rows)) {
        expect(KEYS.has(k), `${f.lang} ${k}`).toBe(true)
        expect(first!.rows[k], `${f.lang} ${k}`).toBeUndefined()
        expect(row.text.trim(), `${f.lang} ${k}`).toBe(row.text)
        expect((row.text.match(/[ء-ي]/g) ?? []).length, `${f.lang} ${k}`).toBeLessThan(4)
      }
      const s = json<Sample>(`data/samples/islamhouse-hisn/${f.lang}-2.json`)
      for (const r of s.rows) expect(f.rows[r.key]?.text, `${f.lang} ${r.key}`).toBe(r.text)
      if (!fs.existsSync(P(s.staged))) continue
      const plain = fold(read(s.staged))
      for (const [k, row] of Object.entries(f.rows)) expect(plain.includes(fold(row.text)) || inRuns(plain, fold(row.text)), `${f.lang} ${k}`).toBe(true)
    }
  })
})

// Talal, 1 Dec 2026 10:33 («binwahaf.com نعم»; .claude/skills/sources-terms): Hisn al-Muslim from its author's own site,
// only for the adhkar no IslamHouse edition gives in the language, credited to the site with the book's page there
describe('Hisn al-Muslim from binwahaf.com (Talal, 1 Dec 2026 10:33)', () => {
  const DIRB = 'data/hisn-meanings-bw'
  const FILESB = fs.existsSync(P(DIRB)) ? fs.readdirSync(P(DIRB)).filter((f) => f.endsWith('.json')).map((f) => json<HisnFile>(`${DIRB}/${f}`)) : []
  const SECOND = (l: string) => (fs.existsSync(P('data/hisn-meanings-2', `${l}.json`)) ? json<HisnFile>(`data/hisn-meanings-2/${l}.json`) : null)
  it('each is the site\'s book 854 in a served language, and adds only what the IslamHouse editions lack', () => {
    expect(FILESB.length).toBeGreaterThan(0)
    for (const f of FILESB) {
      expect(SERVED_CODES.has(f.lang), f.lang).toBe(true)
      expect(f.source.site, f.lang).toBe('binwahaf.com')
      expect(f.source.item, f.lang).toBe(854)
      expect(f.source.url, f.lang).toMatch(/^https:\/\/binwahaf\.com\/[a-z]{2,3}(-[a-z]+)?\/book\/854\/$/)
      expect(f.source.fileUrl, f.lang).toMatch(/^https:\/\/cdn\.binwahaf\.com\/uploads\/\d{4}\/\d{2}\/[^/]+\.pdf$/)
      expect(f.source.version, f.lang).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      const first = FILES.find((x) => x.lang === f.lang)
      const second = SECOND(f.lang)
      expect(Object.keys(f.rows).length, f.lang).toBeGreaterThan(0)
      for (const [k, row] of Object.entries(f.rows)) {
        expect(KEYS.has(k), `${f.lang} ${k}`).toBe(true)
        expect(first?.rows[k], `${f.lang} ${k}`).toBeUndefined()
        expect(second?.rows[k], `${f.lang} ${k}`).toBeUndefined()
        expect(row.text.trim(), `${f.lang} ${k}`).toBe(row.text)
        expect(row.text.length, `${f.lang} ${k}`).toBeGreaterThan(2)
        expect((row.text.match(/[ء-ي]/g) ?? []).length, `${f.lang} ${k}`).toBeLessThan(4)
      }
      const s = json<Sample>(`data/samples/binwahaf-hisn/${f.lang}.json`)
      expect(s.staged.startsWith(`data/raw/staging-1.3/binwahaf/${f.lang}/${f.source.file}`), f.lang).toBe(true)
      for (const r of s.rows) expect(f.rows[r.key]?.text, `${f.lang} ${r.key}`).toBe(r.text)
      if (!fs.existsSync(P(s.staged))) continue
      const plain = fold(read(s.staged))
      for (const [k, row] of Object.entries(f.rows)) expect(plain.includes(fold(row.text)) || inRuns(plain, fold(row.text)), `${f.lang} ${k}`).toBe(true)
    }
  })

  it('the app shows it after the IslamHouse editions and before HadeethEnc, credited to binwahaf.com with the book\'s page', () => {
    for (const f of FILESB) {
      const files: SayFiles = { lang: f.lang, hisn: null, hisn2: null, hisnBw: f, hisnEn: null, pron: null, pronEn: null, hde: null, hdeEn: null, books: null, auto: null }
      for (const [k, row] of Object.entries(f.rows)) {
        const m = meaningLine(k, files)
        expect(m.none, `${f.lang} ${k}`).toBe(false)
        expect(m.meaning?.text).toBe(row.text)
        expect(m.meaning?.source).toMatchObject({ kind: 'hisn', url: f.source.url, site: 'binwahaf.com' })
        expect(glossCredit(m.meaning!.source!, f.lang, TOOLS.en)).toMatch(/ · binwahaf\.com$/)
        // an IslamHouse edition's row for the same key comes first
        const ih = { ...f, source: { ...f.source, site: undefined }, rows: { [k]: { text: 'IH' } } }
        expect(meaningLine(k, { ...files, hisn: ih }).meaning?.text).toBe('IH')
      }
    }
  })

  it('credits the book and binwahaf.com, with the book\'s page there; the sources page lists the site and islam.nu', () => {
    for (const f of FILESB) expect(hisnCredit('Hisn al-Muslim', f.source.by, f.source.site)).toMatch(/ · binwahaf\.com$/)
    expect(hisnCredit('Hisn al-Muslim', null)).toBe('Hisn al-Muslim · IslamHouse')
    expect(read('web/src/v2/daily/mawaqif/DhikrSay.tsx')).toMatch(/hisnCredit\(\(TOOLS\[edition as Lang\] \?\? s\)\.hisnBook, source\.by, source\.site\)/)
    expect(read('web/src/v2/daily/mawaqif/say-load.ts')).toMatch(/data\/hisn-meanings-bw\/\*\.json/)
    const sources = json<{ sources: { id: string; name: unknown; site?: string }[] }>('data/sources.json').sources
    expect(sources.find((x) => x.id === 'binwahaf')?.site).toBe('https://binwahaf.com/en/book/854/')
    expect(sources.find((x) => x.id === 'islam-nu')?.site).toBe('https://islamhouse.com/sv/books/2833377/')
    // the Swedish edition (islam.nu, IslamHouse 2833377): its publisher in the credit
    const sv = FILES.find((x) => x.lang === 'sv')
    expect(sv?.source.by).toBe('islam.nu')
    expect(hisnCredit('Hisnul Muslim', sv!.source.by)).toBe('Hisnul Muslim · islam.nu · IslamHouse')
  })
})

// scope-1.3.2 item 2.4 (decision 444's list): Hisn al-Muslim in French showed the English meaning for the morning and
// evening «أصبحنا وأصبح الملك لله» and five more adhkar the book has; binwahaf.com's French edition (decision 433) now
// gives them, pinned by hand in islamhouse-hisn-build.py (`pin`), each with the book's number. Urdu has no edition
// whose text can be read letter for letter (relay/w1/0072-review-queue/translation-search-ur-hisn.md): no file.
describe('Hisn al-Muslim in French and Urdu (scope-1.3.2 item 2.4)', () => {
  it('French: the pinned adhkar show binwahaf.com\'s meaning, each with the Arabic original\'s number', () => {
    const fr = json<HisnFile>('data/hisn-meanings-bw/fr.json')
    const pins: Record<string, number> = { 'morning:3008': 77, 'evening:3008': 77, 'evening:66086': 97, 'mq:travel-7': 216, 'mq:majlis-0': 196, '65461': 57 }
    for (const [k, n] of Object.entries(pins)) {
      expect(fr.rows[k]?.hisn, k).toBe(n)
      const files: SayFiles = { lang: 'fr', hisn: json<HisnFile>('data/hisn-meanings/fr.json'), hisn2: null, hisnBw: fr, hisnEn: null, pron: null, pronEn: null, hde: null, hdeEn: null, books: null, auto: null }
      expect(meaningLine(k, files).meaning?.text, k).toBe(fr.rows[k].text)
    }
    expect(fr.rows['morning:3008'].text).toMatch(/^Nous voilà au matin .* tourments de la tombe\.$/)
    expect(fr.rows['evening:3008'].text).toMatch(/^Nous voilà au soir .* cette nuit .* tourments de la tombe\.$/)
    // a «cat» entry whose Arabic stands twice in the book with two different meanings stays out
    expect(fr.rows['5932']).toBeUndefined()
    expect(fr.rows['66257']).toBeUndefined()
  })
  it('Urdu: no Hisn al-Muslim file until an edition is read letter for letter', () => {
    expect(fs.existsSync(P('data/hisn-meanings/ur.json'))).toBe(false)
    expect(fs.existsSync(P('data/hisn-meanings-bw/ur.json'))).toBe(false)
  })
})
