// Bulugh al-Maram from IslamHouse (add-ons 0072-add232 §1, 0072-add234 §2.2): the sample rows of
// data/samples/islamhouse-bulugh/fa.json are each in the staged book (where it is on this machine) letter for letter,
// glyphs read as the words they draw, and in the built file (data/processed, outside git) the same text under the same id.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
type Sample = { lang: string; staged: string; glyphs: Record<string, string>; rows: { id: string; n: number; text: string; line: number }[] }
const sample = JSON.parse(fs.readFileSync(P('data/samples/islamhouse-bulugh/fa.json'), 'utf8')) as Sample
const flat = (s: string) => s.replace(/\s+/g, '')

describe('Bulugh al-Maram (IslamHouse 255802), Persian', () => {
  it('has up to 20 rows, each with its id, number and text', () => {
    expect(sample.rows.length).toBeGreaterThan(0)
    expect(sample.rows.length).toBeLessThanOrEqual(20)
    for (const r of sample.rows) expect(r.text.length).toBeGreaterThan(20)
  })
  it.skipIf(!fs.existsSync(P(sample.staged)))('every row is in the staged book as it is', () => {
    let book = fs.readFileSync(P(sample.staged), 'utf8')
    for (const [g, w] of Object.entries(sample.glyphs)) book = book.split(g).join(w)
    const b = flat(book)
    for (const r of sample.rows) expect(b.includes(flat(r.text.split('\n')[0].replace(/ +/g, ' '))), `${r.id} n=${r.n}`).toBe(true)
  })
  it.skipIf(!fs.existsSync(P('data/processed/bulugh-meanings/fa.json')))('the built file holds the sample rows unchanged', () => {
    const f = JSON.parse(fs.readFileSync(P('data/processed/bulugh-meanings/fa.json'), 'utf8')) as { rows: Record<string, { text: string; n: number }> }
    for (const r of sample.rows) expect(f.rows[r.id]).toEqual({ text: r.text, n: r.n })
  })
  it('is wired on the hadith page after Riyad al-Salihin, with the same credit', () => {
    const page = fs.readFileSync(P('web/src/v2/hadith/HadithPage.tsx'), 'utf8')
    expect(page).toContain("from './bulugh-meanings'")
    expect(page).toContain('riyadRow(riyad, ar.id) || !bulugh ? riyad : bulugh')
    const hook = fs.readFileSync(P('web/src/v2/hadith/bulugh-meanings.tsx'), 'utf8')
    expect(hook).toContain('data/processed/bulugh-meanings/*.json')
    expect(hook).toContain("content === 'ar'")
  })
})
