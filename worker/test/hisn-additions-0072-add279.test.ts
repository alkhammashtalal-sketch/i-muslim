// Add-on 0072-add279 batch 2: the adhkar of «النوم» and «الاستيقاظ» in «حصن المسلم» that HadeethEnc does not have
// (data/hisn-additions.json, scripts/ingest/hisn-additions-build.py): the book's own words and footnotes, letter for
// letter, a recitation by sura and ayat only (its text from source أ), no grade of ours; not in the app until checked on
// dorar.net and reviewed. The book's own check needs data/raw (outside git): skipped in a clean tree.
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
type Item = { book: number; n: number; situation: string; kind: 'say' | 'quran'; words?: string; quran?: { s: number; from: number; to: number }[]; footnote: string | null }
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hisn-additions.json'), 'utf8')) as { status: string; source: { item: number; url: string }; items: Item[] }
const DOCX = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-hisn/ar/ar_Hisn_Almuslim.docx')

describe('«حصن المسلم»\'s adhkar of sleep and waking that HadeethEnc lacks (add279 batch 2)', () => {
  it('from IslamHouse\'s Arabic original, each with the book\'s footnote; a recitation by its ayat only, never its text', () => {
    expect(doc.source).toMatchObject({ item: 2522, url: 'https://islamhouse.com/ar/books/2522/' })
    expect(doc.items.map((x) => `${x.situation}:${x.book}`)).toEqual(['sleep:100', 'waking:3', 'waking:4'])
    for (const x of doc.items) {
      expect(x.footnote?.length, String(x.book)).toBeGreaterThan(10)
      if (x.kind === 'say') expect(x.words?.length, String(x.book)).toBeGreaterThan(10)
      else {
        expect(x.words, String(x.book)).toBeUndefined()
        for (const r of x.quran!) expect(r.from <= r.to && r.s > 0, String(x.book)).toBe(true)
      }
      // no grade of ours: the takhrij is the book's
      expect(Object.keys(x)).not.toContain('grade')
    }
  })
  it('not in the app: nothing reads the file until its check on dorar.net and the coordinator\'s review', () => {
    expect(doc.status).not.toBe('reviewed')
    const uses = spawnSync('grep', ['-rl', 'hisn-additions', path.join(ROOT, 'web/src'), path.join(ROOT, 'worker/src')], { encoding: 'utf8' })
    expect(uses.stdout.trim()).toBe('')
  })
  it.runIf(fs.existsSync(DOCX))('the file is what the book gives (scripts/ingest/hisn-additions-build.py --check)', () => {
    execFileSync('python3', [path.join(ROOT, 'scripts/ingest/hisn-additions-build.py'), '--check'])
  })
})
