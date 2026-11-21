// Riyad al-Salihin from IslamHouse, hadith by hadith (add-ons 0072-add177 §3أ, 0072-add178 §2): each language's
// data/processed/riyad-meanings/<code>.json (outside git) holds the translation of the app's Riyad hadiths whose Arabic
// the book's numbered section holds, verbatim, and the hadith page shows it where HadeethEnc has no translation.
//   fixture: data/samples/islamhouse-riyad/<code>.json (in git, up to 20 rows) — each row's id is one of the 42, its
//     text a translation in the language, found in the staged book letter for letter where the book is on this machine;
//   the built file, where it is on this machine: every row likewise, and its number the app's number for that id;
//   the screen: the Arabic always, the translation under it, the credit linking IslamHouse's page.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { riyadCredit, riyadRow, type RiyadFile } from '../../web/src/v2/hadith/riyad-meanings-model'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const read = (f: string) => fs.readFileSync(P(f), 'utf8')
const json = <T>(f: string) => JSON.parse(read(f)) as T

// the app's hadiths from Riyad al-Salihin: HadeethEnc's Arabic rows whose references name the book (where the data is)
const HADITH = 'data/processed/hadith.jsonl'
const RIYAD = fs.existsSync(P(HADITH))
  ? new Set(
      read(HADITH)
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { lang: string; id: number | string; reference?: string })
        .filter((r) => r.lang === 'ar' && (r.reference ?? '').includes('رياض الصالحين'))
        .map((r) => String(r.id)),
    )
  : null
type Sample = { lang: string; staged: string; stagedMore?: string[]; glyphs?: Record<string, string>; rows: { id: string; n: number; text: string; line: number }[] }
/** The staged book (all its volumes), its honorific glyphs read as the words they draw, as the build reads them. */
function bookOf(s: Sample): string {
  let t = [s.staged, ...(s.stagedMore ?? [])].map((f) => read(f)).join('\n')
  for (const [g, w] of Object.entries(s.glyphs ?? {})) t = t.split(g).join(w)
  return t
}
const SAMPLES = fs
  .readdirSync(P('data/samples/islamhouse-riyad'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => json<Sample>(`data/samples/islamhouse-riyad/${f}`))
const BUILT = 'data/processed/riyad-meanings'
const FILES = fs.existsSync(P(BUILT))
  ? fs
      .readdirSync(P(BUILT))
      .filter((f) => f.endsWith('.json'))
      .map((f) => json<RiyadFile>(`${BUILT}/${f}`))
  : []
const flat = (s: string) => s.replace(/\s+/g, '')
/** The row's letters as at most four runs of the book's, in order and close together (a hadith that runs over a page,
 *  its page mark and number between its parts). */
function inRuns(book: string, row: string, runs = 4, gap = 400): boolean {
  const go = (from: number, rest: string, left: number): boolean => {
    if (!rest) return true
    if (!left) return false
    for (let n = rest.length; n >= Math.min(12, rest.length); n--) {
      const at = book.indexOf(rest.slice(0, n), from)
      if (at >= 0 && (from === 0 || at - from <= gap)) return go(at + n, rest.slice(n), left - 1)
    }
    return false
  }
  return go(0, row, runs)
}
// Arabic-script languages (fa) have Arabic letters in their translation; the others none beyond a name or two
const ARABIC_SCRIPT = new Set(['fa', 'ur', 'ps', 'ku'])

describe('Riyad al-Salihin from IslamHouse (add-on 0072-add178 §2)', () => {
  it('has fixtures of up to 20 rows, each an app hadith from Riyad al-Salihin, a translation in its language, from its staged book', () => {
    expect(SAMPLES.length).toBeGreaterThanOrEqual(2)
    for (const s of SAMPLES) {
      expect(s.rows.length, s.lang).toBeGreaterThan(0)
      expect(s.rows.length, s.lang).toBeLessThanOrEqual(20)
      expect(s.staged, s.lang).toMatch(new RegExp(`^data/raw/staging-1\\.3/islamhouse-riyad/${s.lang}/`))
      for (const r of s.rows) {
        expect(r.id, s.lang).toMatch(/^\d+$/)
        expect(r.n, s.lang).toBeGreaterThan(0)
        if (RIYAD) expect(RIYAD.has(r.id), `${s.lang} ${r.id}`).toBe(true)
        expect(r.text.trim(), `${s.lang} ${r.id}`).toBe(r.text)
        if (!ARABIC_SCRIPT.has(s.lang)) expect((r.text.match(/[ء-ي]/g) ?? []).length, `${s.lang} ${r.id}`).toBeLessThan(12)
      }
      if (!fs.existsSync(P(s.staged))) continue
      const book = flat(bookOf(s))
      const lines = bookOf(s).split('\n')
      for (const r of s.rows) {
        expect(book.includes(flat(r.text)) || inRuns(book, flat(r.text)), `${s.lang} ${r.id}`).toBe(true)
        expect(r.line).toBeGreaterThan(0)
        expect(lines.length).toBeGreaterThanOrEqual(r.line)
      }
    }
  })

  it('the built files, where they are: same rows as the fixture, each an app Riyad hadith, credit', () => {
    for (const f of FILES) {
      expect(f.source.url, f.lang).toBe(`https://islamhouse.com/${f.lang}/books/${f.source.item}/`)
      expect(riyadCredit(f), f.lang).toMatch(/ · IslamHouse$/)
      const s = SAMPLES.find((x) => x.lang === f.lang)!
      expect(s, f.lang).toBeTruthy()
      for (const r of s.rows) expect(f.rows[r.id]?.text, `${f.lang} ${r.id}`).toBe(r.text)
      for (const [id, row] of Object.entries(f.rows)) {
        expect(row.n, `${f.lang} ${id}`).toBeGreaterThan(0)
        if (RIYAD) expect(RIYAD.has(id), `${f.lang} ${id}`).toBe(true)
      }
      const staged = P(s.staged)
      if (fs.existsSync(staged)) {
        const book = flat(bookOf(s))
        for (const [id, row] of Object.entries(f.rows)) expect(book.includes(flat(row.text)) || inRuns(book, flat(row.text)), `${f.lang} ${id}`).toBe(true)
      }
    }
    expect(riyadRow(null, '66511')).toBeNull()
  })

  it('the hadith page shows it under the Arabic only where HadeethEnc has no translation, credited and linked', () => {
    const src = read('web/src/v2/hadith/HadithPage.tsx')
    expect(src).toMatch(/\{content !== 'ar' && !showTr && <RiyadMeaning file=\{riyadRow\(riyad, ar\.id\) \|\| !bulugh \? riyad : bulugh\} id=\{ar\.id\} \/>\}/)
    const m = read('web/src/v2/hadith/riyad-meanings.tsx')
    expect(m).toMatch(/href=\{file\.source\.url\}/)
    expect(m).toMatch(/riyadCredit\(file\)/)
    expect(m).toMatch(/s\.humanTr/)
    expect(m).toMatch(/import\.meta\.glob<RiyadFile>\('\.\.\/\.\.\/\.\.\/\.\.\/data\/processed\/riyad-meanings\/\*\.json'/)
  })

  // Independent audit, 21 Nov 2026: hadiths matched into a section that is another hadith (the isnad alone matched), or
  // only one clause of it; left out by scripts/ingest/islamhouse-riyad-build.py (matn rule, REVIEW_OUT)
  it('does not link the hadiths the audit found were another hadith or only a part', () => {
    const OUT: Record<string, string[]> = {
      tr: ['6183'],
      en: ['3565'],
      fa: ['3270', '3279', '5402', '5733', '6373', '10115', '58099', '5374', '4204'],
    }
    for (const f of FILES) for (const id of OUT[f.lang] ?? []) expect(f.rows[id], `${f.lang} ${id}`).toBeUndefined()
  })
  it('the build is deterministic: ties by number, never by Python string hashing', () => {
    const b = read('scripts/ingest/islamhouse-riyad-build.py')
    expect(b).not.toMatch(/most_common\(/)
    expect(b).toMatch(/def top_by_votes/)
    expect(b).toMatch(/def matn_share/)
  })
})
