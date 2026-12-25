// an-Nawawi's Forty from IslamHouse, hadith by hadith (add-ons 0072-add177 §3أ, 0072-add178 §2): each language's
// data/processed/forty-meanings/<code>.json (outside git) holds the translation of the hadiths whose number and Arabic
// matched one of the app's 42, verbatim, and the Forty's screen shows it under the Arabic with its credit.
//   fixture: data/samples/islamhouse-forty/<code>.json (in git, up to 20 rows) — each row's id is one of the 42, its
//     text a translation in the language, found in the staged book letter for letter where the book is on this machine;
//   the built file, where it is on this machine: every row likewise, and its number the app's number for that id;
//   the screen: the Arabic always, the translation under it, the credit linking IslamHouse's page.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { fortyCredit, fortyRow, type FortyFile } from '../../web/src/v2/wird/forty-meanings-model'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const read = (f: string) => fs.readFileSync(P(f), 'utf8')
const json = <T>(f: string) => JSON.parse(read(f)) as T

const FORTY = json<{ forty: { id: string; n: number }[] }>('web/src/v2/wird/forty.json').forty
const N = new Map(FORTY.map((h) => [h.id, h.n]))
type Sample = { lang: string; staged: string; rows: { id: string; text: string; line: number; arLine: number }[] }
const SAMPLES = fs
  .readdirSync(P('data/samples/islamhouse-forty'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => json<Sample>(`data/samples/islamhouse-forty/${f}`))
const BUILT = 'data/processed/forty-meanings'
const FILES = fs.existsSync(P(BUILT))
  ? fs
      .readdirSync(P(BUILT))
      .filter((f) => f.endsWith('.json'))
      .map((f) => json<FortyFile>(`${BUILT}/${f}`))
  : []
const flat = (s: string) => s.replace(/\s+/g, '')
// Arabic-script languages (fa) have Arabic letters in their translation; the others none beyond a name or two
const ARABIC_SCRIPT = new Set(['fa', 'ur', 'ps', 'ku'])

describe("an-Nawawi's Forty from IslamHouse (add-on 0072-add178 §2)", () => {
  it('has fixtures of up to 20 rows, each of the 42, a translation in its language, from its staged book', () => {
    expect(SAMPLES.length).toBeGreaterThanOrEqual(6)
    for (const s of SAMPLES) {
      expect(s.rows.length, s.lang).toBeGreaterThan(0)
      expect(s.rows.length, s.lang).toBeLessThanOrEqual(20)
      expect(s.staged, s.lang).toMatch(new RegExp(`^data/raw/staging-1\\.3/islamhouse-forty/${s.lang}/`))
      for (const r of s.rows) {
        expect(N.has(r.id), `${s.lang} ${r.id}`).toBe(true)
        expect(r.text.trim(), `${s.lang} ${r.id}`).toBe(r.text)
        if (!ARABIC_SCRIPT.has(s.lang)) expect((r.text.match(/[ء-ي]/g) ?? []).length, `${s.lang} ${r.id}`).toBeLessThan(12)
      }
      if (!fs.existsSync(P(s.staged))) continue
      const book = flat(read(s.staged))
      const lines = read(s.staged).split('\n')
      for (const r of s.rows) {
        expect(book.includes(flat(r.text)), `${s.lang} ${r.id}`).toBe(true)
        // the translation comes after the hadith's Arabic block (before it, in the German book)
        expect(r.line).toBeGreaterThan(0)
        expect(lines.length).toBeGreaterThanOrEqual(r.line)
      }
    }
  })

  it('the built files, where they are: same rows as the fixture, numbers as the app numbers them, credit', () => {
    for (const f of FILES) {
      expect(f.source.url, f.lang).toBe(`https://islamhouse.com/${f.lang}/books/${f.source.item}/`)
      expect(fortyCredit(f), f.lang).toMatch(/ · IslamHouse$/)
      const s = SAMPLES.find((x) => x.lang === f.lang)!
      expect(s, f.lang).toBeTruthy()
      for (const r of s.rows) expect(f.rows[r.id]?.text, `${f.lang} ${r.id}`).toBe(r.text)
      for (const [id, row] of Object.entries(f.rows)) expect(row.n, `${f.lang} ${id}`).toBe(N.get(id))
      const staged = P(s.staged)
      if (fs.existsSync(staged)) {
        const book = flat(fs.readFileSync(staged, 'utf8'))
        for (const [id, row] of Object.entries(f.rows)) expect(book.includes(flat(row.text)), `${f.lang} ${id}`).toBe(true)
      }
    }
    expect(fortyRow(null, '66511')).toBeNull()
  })

  it('the screen shows it under the Arabic, hidden with it, credited and linked', () => {
    const src = read('web/src/v2/wird/Forty.tsx')
    expect(src).toMatch(/\{adab\(h\.text\)\}\s*<\/blockquote>\s*\{\/\*[^]*?\*\/\}\s*\{!hidden && <FortyMeaning file=\{book\} id=\{h\.id\} \/>\}/)
    const m = read('web/src/v2/wird/forty-meanings.tsx')
    expect(m).toMatch(/href=\{file\.source\.url\}/)
    expect(m).toMatch(/fortyCredit\(file\)/)
    expect(m).toMatch(/s\.humanTr/)
    expect(m).toMatch(/import\.meta\.glob<FortyFile>\('\.\.\/\.\.\/\.\.\/\.\.\/data\/processed\/forty-meanings\/\*\.json'/)
  })
})
