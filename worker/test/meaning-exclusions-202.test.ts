// Decisions-1.3 #202 (ب): QuranEnc's own Hausa file (hausa_gummi 1.2.2) is shifted at 27:48–55, so those eight
// meanings are hidden (shared/meaning-exclusions.json) and the English shows in their place, as for a language with no
// translation. The source stays as received. Checked on what the app is served: the Worker's reads on a D1 of
// node:sqlite holding the Hausa rows of sura 27 (from data/processed when it is here, else a stand-in), the meanings a
// device already keeps, the SQL rows load-translations.mjs ships, and the counts the audit and «عن الترجمات» give.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { meaningsOf, suraMeaningEntries, suraMeanings } from '../src/meaning'
import { d1Reader } from '../src/anylang/rich'
import { withoutExcluded } from '../../web/src/native/offline'
import { MEANING_EXCLUSIONS, meaningExcluded } from '../../shared/meaning-exclusions'
// @ts-expect-error: a Node script without types
import { meaningExcluded as scriptExcluded } from '../../scripts/index/meaning-exclusions.mjs'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const ADD60 = path.join(ROOT, 'data/processed/meanings-add60.jsonl')
const HIDDEN = [48, 49, 50, 51, 52, 53, 54, 55]
type Row = { lang: string; sura: number; aya: number; text: string; footnotes: string | null; translator: string; version: string | null; source_key: string | null }

/** The Hausa rows of sura 27 as data/processed holds them, or a stand-in of 1..60 when it is not here. */
const sura27: Row[] = fs.existsSync(ADD60)
  ? fs.readFileSync(ADD60, 'utf8').split('\n').filter((l) => l.startsWith('{"lang":"ha","sura":27,')).map((l) => JSON.parse(l) as Row)
  : Array.from({ length: 60 }, (_, i) => ({ lang: 'ha', sura: 27, aya: i + 1, text: `ha 27:${i + 1}`, footnotes: i + 1 === 48 ? '[1] note' : null, translator: 'Abu Bakr Jumi', version: '1.2.2', source_key: 'hausa_gummi' }))

function env(): Env {
  const db = new DatabaseSync(':memory:')
  for (const f of ['0005_ayah_translations.sql', '0007_meaning_versions.sql']) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8'))
  const ins = db.prepare('INSERT INTO ayah_translations (lang, sura, aya, text, translator, version, footnotes, source_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  for (const r of sura27) ins.run(r.lang, r.sura, r.aya, r.text, r.translator, r.version, r.footnotes, r.source_key)
  // another translation of the same ayah (another key) is not the one the entry names, and stays
  ins.run('ha', 27, 200, 'x', 'y', '1', null, 'hausa_other')
  return { DB: new SqliteD1(db) } as unknown as Env
}

describe('shared/meaning-exclusions.json', () => {
  it('holds the eight Hausa ayat of decision 202 with their source, version and reason', () => {
    const e = MEANING_EXCLUSIONS.find((x) => x.lang === 'ha')!
    expect(e).toMatchObject({ source: 'quranenc.com (ط)', source_key: 'hausa_gummi', version: '1.2.2', sura: 27, ayat: HIDDEN })
    expect(e.decision).toMatch(/#202 \(ب\)/)
    expect(e.why.length).toBeGreaterThan(40)
  })
  it('the Worker’s rule and the scripts’ rule are the same', () => {
    for (let a = 40; a <= 60; a++)
      for (const key of ['hausa_gummi', null, 'hausa_other']) expect(scriptExcluded({ lang: 'ha', sura: 27, aya: a, source_key: key }), `${a} ${key}`).toBe(meaningExcluded('ha', 27, a, key))
    expect(meaningExcluded('ha', 27, 48, 'hausa_other')).toBe(false)
    expect(meaningExcluded('yo', 27, 48, 'yoruba_mikail')).toBe(false)
  })
  it.skipIf(!fs.existsSync(ADD60))('the source is untouched, and the entry’s version is the one data/processed holds (a new edition is checked again)', () => {
    expect(sura27.length).toBe(93)
    for (const a of HIDDEN) expect(sura27.find((r) => r.aya === a)?.text.trim(), String(a)).toBeTruthy()
    expect(new Set(sura27.map((r) => `${r.source_key}@${r.version}`))).toEqual(new Set(['hausa_gummi@1.2.2']))
  })
})

describe('Hausa has no meaning for 27:48–55 in what the app is served; 27:47 and 27:56 keep theirs', () => {
  it('a card’s meanings (meaningsOf: the passage, the answers, the widget and the daily card)', async () => {
    const m = await meaningsOf(env(), Array.from({ length: 10 }, (_, i) => `quran:27:${47 + i}`), 'ha')
    for (const a of HIDDEN) expect(m.has(`quran:27:${a}`), String(a)).toBe(false)
    expect(m.get('quran:27:47')?.text).toBe(sura27.find((r) => r.aya === 47)!.text)
    expect(m.get('quran:27:56')?.text).toBe(sura27.find((r) => r.aya === 56)!.text)
  })
  it('the reader’s sura (suraMeanings) and the download a device keeps (suraMeaningEntries, /api/meanings/ha/27)', async () => {
    const e = env()
    const s = (await suraMeanings(e, 27, 'ha'))!
    const d = (await suraMeaningEntries(e, 27, 'ha'))!
    for (const a of HIDDEN) {
      expect(s.byAya.has(a), String(a)).toBe(false)
      expect(d.meanings[a], String(a)).toBeUndefined()
    }
    for (const a of [47, 56]) {
      expect(s.byAya.get(a)).toBeTruthy()
      expect(d.meanings[a]?.text).toBeTruthy()
    }
    expect(s.source_key).toBe('hausa_gummi')
    expect(d.meanings[200]?.text).toBe('x')
  })
  it('a quoted ayah in an explanation (rich.ts d1Reader) is not quoted from the hidden rows', async () => {
    const r = d1Reader(env())
    expect(await r.ayah('ha', 'quran:27:50')).toBeNull()
    expect((await r.ayah('ha', 'quran:27:47'))?.text).toBeTruthy()
    expect((await r.ayah('ha', 'quran:27:56'))?.text).toBeTruthy()
  })
  it('meanings downloaded to a device before the change are not shown from its copy (offline.ts withoutExcluded)', () => {
    const kept = { lang: 'ha', sura: 27, meanings: Object.fromEntries(sura27.map((r) => [String(r.aya), { lang: 'ha', text: r.text, translator: r.translator, version: r.version, footnotes: r.footnotes, source_key: r.source_key }])) }
    const shown = withoutExcluded(kept)!
    for (const a of HIDDEN) expect(shown.meanings[String(a)], String(a)).toBeUndefined()
    expect(shown.meanings['47']).toBeTruthy()
    expect(shown.meanings['56']).toBeTruthy()
    const other = { lang: 'ha', sura: 28, meanings: { '1': { lang: 'ha', text: 't', translator: 'x', source_key: 'hausa_gummi' } } }
    expect(withoutExcluded(other)).toBe(other)
  })
  it('the SQL load-translations.mjs writes for D1 leaves them out (its filter, over the rows it reads)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/index/load-translations.mjs'), 'utf8')
    expect(src).toMatch(/const rows = read\.filter\(\(r\) => !meaningExcluded\(r\)\)/)
    const shipped = sura27.filter((r) => !scriptExcluded(r)).map((r) => r.aya)
    for (const a of HIDDEN) expect(shipped).not.toContain(a)
    expect(shipped).toContain(47)
    expect(shipped).toContain(56)
  })
  it('the reader’s edge cache moved on (worker/src/reader.ts r8), so no answer cached with them is served', () => {
    expect(fs.readFileSync(path.join(ROOT, 'worker/src/reader.ts'), 'utf8')).toMatch(/const CACHE_VERSION = 'r8' \/\/ r8: the Hausa meanings of 27:48–55 hidden/)
  })
  it('«عن الترجمات» counts the eight as English only, and their two footnotes out of the tafsir’s place', () => {
    const ha = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/about-tr/ha.json'), 'utf8'))
    expect(ha.audit.meaning).toMatchObject({ human: 6228, englishOnly: 8 })
    expect(ha.tafsir).toEqual({ source: 'footnotes', ayat: 1074 })
  })
})
