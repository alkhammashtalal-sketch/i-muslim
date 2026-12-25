import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { handleReader } from '../src/reader'
import { SqliteD1 } from './d1-sqlite'
// @ts-expect-error: a plain .mjs script
import { CONFIG, rowsOf, sqlOf, SOURCE } from '../../scripts/ingest/translator-notes.mjs'
import { tafsirPlace } from '../../web/src/quran/tafsir-place'
import { LANG_REGISTRY } from '../../shared/langs'

// Decision 11 (relay/w1/0072-review-queue/decisions-1.3.md): Ali Mohsin Al-Barwani's human footnotes (QuranEnc
// swahili_barawani v1.0.1, staged in data/raw/staging-1.3) in the tafsir's place for Swahili readers, verbatim, with
// his name, the version and the link; the meaning shown stays Rowad's (swahili_rwwad).
const ROOT = path.resolve(import.meta.dirname, '../..')
const MIG = (f: string) => fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8')
const STAGED = path.join(ROOT, CONFIG.langs.sw.staged, 'MANIFEST.json')

function envWith(vars: Record<string, string>, rows: [string, string, number, number, string, string, string][] = [], withTable = true): Env {
  const db = new DatabaseSync(':memory:')
  if (withTable) {
    db.exec(MIG('0010_tafsir_translations.sql'))
    const ins = db.prepare('INSERT INTO tafsir_translations (source, lang, sura, aya, text, version, source_key) VALUES (?, ?, ?, ?, ?, ?, ?)')
    for (const r of rows) ins.run(...r)
  }
  return { DB: new SqliteD1(db), ...vars } as unknown as Env
}
const get = async (env: Env, p: string) => {
  const url = new URL(`https://i-muslim.test${p}`)
  const res = (await handleReader(new Request(url), env, url))!
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}
const ON = { MUKHTASAR_QURANENC: 'true' }

describe('the route /api/translator-notes', () => {
  const rows: [string, string, number, number, string, string, string][] = [
    ['quranenc-notes', 'sw', 1, 1, '[1] Sura inaanza kwa Jina…', '1.0.1', 'swahili_barawani'],
    ['quranenc', 'sw', 1, 2, 'not a note: another source', '1.0.0', 'swahili_mokhtasar'],
    ['quranenc-notes', 'sw', 1, 3, 'a row of another key', '1.0.0', 'swahili_other'],
  ]
  it('Swahili: the footnotes as stored, with the translator, version and key', async () => {
    expect((await get(envWith(ON, rows), '/api/translator-notes/1/1?lang=sw')).body).toEqual({ text: '[1] Sura inaanza kwa Jina…', lang: 'sw', translator: 'Ali Mohsin Al-Barwani', version: '1.0.1', source_key: 'swahili_barawani' })
  })
  it('no note on the ayah, another source\'s row, another key, or no table yet: { found: false }', async () => {
    for (const p of ['/api/translator-notes/2/255?lang=sw', '/api/translator-notes/1/2?lang=sw', '/api/translator-notes/1/3?lang=sw'])
      expect((await get(envWith(ON, rows), p)).body, p).toEqual({ found: false })
    expect((await get(envWith(ON, [], false), '/api/translator-notes/1/1?lang=sw')).body).toEqual({ found: false })
  })
  it('404: a language with no such notes, Arabic, a sura out of range, or QuranEnc\'s switch off', async () => {
    for (const p of ['/api/translator-notes/1/1?lang=ar', '/api/translator-notes/1/1?lang=fr', '/api/translator-notes/1/1?lang=__proto__', '/api/translator-notes/115/1?lang=sw'])
      expect((await get(envWith(ON, rows), p)).status, p).toBe(404)
    expect((await get(envWith({ MUKHTASAR_QURANENC: 'false' }, rows), '/api/translator-notes/1/1?lang=sw')).status).toBe(404)
  })
})

describe('the tafsir place', () => {
  it('al-Mukhtasar alone; else the shown translation\'s footnotes, then the other translation\'s, then the reviewed al-Muyassar', () => {
    expect(tafsirPlace({ mukhtasar: true, footnotes: true, otherNotes: true, reviewed: true })).toEqual(['mukhtasar'])
    expect(tafsirPlace({ mukhtasar: false, footnotes: true, otherNotes: true, reviewed: true })).toEqual(['footnotes', 'otherNotes', 'reviewed'])
    expect(tafsirPlace({ mukhtasar: false, footnotes: false, otherNotes: true, reviewed: false })).toEqual(['otherNotes'])
    expect(tafsirPlace({ mukhtasar: false, footnotes: false, reviewed: false })).toEqual([])
  })
  it('the meaning shown in Swahili stays Rowad\'s', () => {
    expect(LANG_REGISTRY.find((l) => l.code === 'sw')?.quranenc).toBe('swahili_rwwad')
    expect(CONFIG.langs.sw.key).not.toBe('swahili_rwwad')
  })
  it('the box is credited to its own translator with the version and the translation\'s link', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/trust/ReviewedBox.tsx'), 'utf8')
    expect(src).toContain("box(other, 'other-translator-footnotes')")
    expect(src).toMatch(/href=\{quranEncUrl\(f\.source_key, lang\)\}/)
    expect(src).toContain("fmt(t.quranEncEdition, { v: versionText(f.version ?? '', lang) })")
  })
})

describe.skipIf(!fs.existsSync(STAGED))('the staged translation (data/raw/staging-1.3, outside git)', () => {
  // the describe's body runs at collection even when skipped: nothing is read without the file
  const manifest = fs.existsSync(STAGED) ? JSON.parse(fs.readFileSync(STAGED, 'utf8')) : null
  const rows = (fs.existsSync(STAGED) ? rowsOf('sw') : []) as { lang: string; sura: number; aya: number; text: string; version: string; source_key: string }[]
  it('its version and title are QuranEnc\'s; the translator is the part of the title after « - »', () => {
    expect(manifest.list_entry.version).toBe(CONFIG.langs.sw.version)
    expect(manifest.list_entry.title).toBe(CONFIG.langs.sw.title)
    expect(CONFIG.langs.sw.title.split(' - ').pop()).toBe(CONFIG.langs.sw.translator)
  })
  it('5,598 ayat, each footnote verbatim from QuranEnc\'s answer', () => {
    expect(rows).toHaveLength(5598)
    const dir = path.dirname(STAGED)
    for (const s of [1, 2, 18, 112]) {
      const src = (JSON.parse(fs.readFileSync(path.join(dir, `${s}.json`), 'utf8')).result as { aya: string; footnotes: string | null }[]).filter((a) => a.footnotes?.trim())
      expect(rows.filter((r) => r.sura === s).map((r) => [r.aya, r.text])).toEqual(src.map((a) => [Number(a.aya), a.footnotes]))
    }
  })
  it('the SQL loads into tafsir_translations under its own source, and the route reads it back verbatim', async () => {
    const db = new DatabaseSync(':memory:')
    db.exec(MIG('0010_tafsir_translations.sql'))
    db.exec(sqlOf(rows))
    expect((db.prepare('SELECT count(*) AS n FROM tafsir_translations WHERE source = ?').get(SOURCE) as { n: number }).n).toBe(5598)
    const env = { DB: new SqliteD1(db), ...ON } as unknown as Env
    const r = rows.find((x) => x.sura === 2 && x.text.includes("'")) ?? rows[0]
    const url = new URL(`https://i-muslim.test/api/translator-notes/${r.sura}/${r.aya}?lang=sw`)
    const body = (await (await handleReader(new Request(url), env, url))!.json()) as { text: string }
    expect(body.text).toBe(r.text)
  })
})
