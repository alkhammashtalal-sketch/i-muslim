// Add-on 0072-add269: other IslamHouse books of adhkar per served language (data/dhikr-books, built by
// scripts/ingest/islamhouse-dhikr-books-build.py), for the adhkar with no human meaning there from Hisn al-Muslim or
// HadeethEnc. Each row is one of our adhkar, its text the book's letter for letter (the staged text, when it is here),
// credited by the book's own IslamHouse item; the app reads it after HadeethEnc (say-model.ts meaningLine).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { glossCredit } from '../../web/src/v2/daily/mawaqif/DhikrSay'
import { meaningLine, type BooksFile, type SayFiles } from '../../web/src/v2/daily/mawaqif/say-model'
import { TOOLS } from '../../web/src/v2/daily/strings-tools'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const json = <T>(f: string) => JSON.parse(fs.readFileSync(P(f), 'utf8')) as T
const DIR = 'data/dhikr-books'
const FILES = fs.existsSync(P(DIR)) ? fs.readdirSync(P(DIR)).filter((f) => f.endsWith('.json')).map((f) => json<BooksFile>(`${DIR}/${f}`)) : []
const SERVED = new Set(json<{ langs: { code: string }[] }>('data/served-langs.json').langs.map((l) => l.code))
const opt = <T>(f: string): T | null => (fs.existsSync(P(f)) ? json<T>(f) : null)
const fold = (s: string) => s.replace(/\s+/g, '')

describe('other IslamHouse books of adhkar (add-on 0072-add269)', () => {
  it('each row is ours, from a book of the file, and only where Hisn al-Muslim and HadeethEnc have none', () => {
    for (const f of FILES) {
      expect(SERVED.has(f.lang), f.lang).toBe(true)
      const first = opt<{ rows: Record<string, unknown> }>(`data/hisn-meanings/${f.lang}.json`)?.rows ?? {}
      const second = opt<{ rows: Record<string, unknown> }>(`data/hisn-meanings-2/${f.lang}.json`)?.rows ?? {}
      const hde = opt<{ rows: Record<string, { meaning?: string }> }>(`data/hadeethenc-dhikr/${f.lang}.json`)?.rows ?? {}
      for (const [id, s] of Object.entries(f.sources)) {
        expect(String(s.item)).toBe(id)
        expect(s.url, f.lang).toBe(`https://islamhouse.com/${f.lang}/books/${s.item}/`)
        expect(s.title.trim().length, f.lang).toBeGreaterThan(0)
      }
      for (const [k, row] of Object.entries(f.rows)) {
        expect(f.sources[String(row.item)], `${f.lang} ${k}`).toBeTruthy()
        expect(first[k] ?? second[k] ?? hde[k]?.meaning, `${f.lang} ${k}`).toBeFalsy()
        expect(row.text.trim(), `${f.lang} ${k}`).toBe(row.text)
        expect((row.text.match(/[ء-ي]/g) ?? []).length, `${f.lang} ${k}`).toBeLessThan(4)
      }
    }
  })

  it('the fixture is the file letter for letter, and the file is the staged book text', () => {
    for (const f of FILES) {
      const s = json<{ rows: { key: string; text: string; line: number; staged: string }[] }>(`data/samples/islamhouse-dhikr-books/${f.lang}.json`)
      expect(s.rows.length, f.lang).toBeGreaterThan(0)
      for (const r of s.rows) {
        expect(f.rows[r.key]?.text, `${f.lang} ${r.key}`).toBe(r.text)
        if (!fs.existsSync(P(r.staged))) continue
        const lines = fs.readFileSync(P(r.staged), 'utf8').split('\n')
        expect(fold(lines.slice(r.line - 1).join(' ')), `${f.lang} ${r.key}`).toContain(fold(r.text))
      }
    }
  })

  it('the app shows it after HadeethEnc, as a human meaning credited by the book’s own title and IslamHouse', () => {
    for (const f of FILES) {
      const files: SayFiles = { lang: f.lang, hisn: null, hisnEn: null, pron: null, pronEn: null, hde: null, hdeEn: null, books: f, auto: null }
      for (const [k, row] of Object.entries(f.rows)) {
        const m = meaningLine(k, files)
        expect(m.none, `${f.lang} ${k}`).toBe(false)
        expect(m.meaning?.text).toBe(row.text)
        expect(m.meaning?.from).toBe('book')
        expect(m.meaning?.source).toMatchObject({ kind: 'book', url: f.sources[String(row.item)].url })
        const credit = glossCredit(m.meaning!.source!, f.lang, TOOLS.en)
        expect(credit).toBe([f.sources[String(row.item)].title, f.sources[String(row.item)].by, 'IslamHouse'].filter(Boolean).join(' · '))
      }
    }
  })
})
