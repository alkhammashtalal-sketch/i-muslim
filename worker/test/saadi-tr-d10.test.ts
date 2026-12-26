import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { handleReader } from '../src/reader'
import { SqliteD1 } from './d1-sqlite'
// @ts-expect-error: a plain .mjs script
import { CONFIG, markOf, parseSura, rowsOf, sqlOf, SOURCE, textOf } from '../../scripts/ingest/quranenc-saadi-build.mjs'
import { tafsirPlace } from '../../web/src/quran/tafsir-place'
import { LANG_REGISTRY } from '../../shared/langs'
import sources from '../../data/sources.json'

// Decision 10 (relay/w1/0072-review-queue/decisions-1.3.md): al-Saʿdi's tafsir in the reader's language, QuranEnc's
// human translations (urdu_saadi, russian_saadi, swahili_saadi, turkish_saadi, indonesian_saadi, chinese_saadi (12 Nov 2026) read from its pages;
// persian_saadi from its API), verbatim, in the tafsir's place with the version and link. The fixtures are 20 ayat a
// language as built, byte-checked against the live site (scripts/ingest/quranenc-saadi-verify.py).
const ROOT = path.resolve(import.meta.dirname, '../..')
const MIG = (f: string) => fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8')
const LANGS = ['ur', 'ru', 'sw', 'tr', 'id', 'fa', 'zh'] as const
// Urdu is built and held (its text carries stray Latin letters for the honorifics: add-on 0072-add158 §1.6)
const SHOWN = LANGS.filter((l) => !CONFIG.langs[l].held)
type Part = { kind: 'lead-in' | 'tafsir' | 'end'; text: string; from: number; to: number }
type Row = { sura: number; aya: number; from: number; to: number; parts: Part[] }
const FIX = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(ROOT, `worker/test/fixtures/saadi-tr/${l}.json`), 'utf8')).rows as Row[]]))
const textOfRow = (r: Row) => r.parts.map((p) => p.text).join('\n')
const ON = { MUKHTASAR_QURANENC: 'true' }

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

describe('the route /api/saadi-tr', () => {
  const rows: [string, string, number, number, string, string, string][] = [
    ['quranenc-saadi', 'ru', 1, 1, '(1) Это означает: я начинаю во имя Аллаха.', '1.0.0', 'russian_saadi'],
    ['quranenc', 'ru', 1, 2, 'not al-Saʿdi: another source', '1.0.0', 'russian_mokhtasar'],
    ['quranenc-saadi', 'ru', 1, 4, 'a row of another key', '1.0.0', 'russian_other'],
    ['quranenc-notes', 'sw', 1, 1, 'a footnote, not al-Saʿdi', '1.0.1', 'swahili_barawani'],
  ]
  it('al-Saʿdi in the language as stored, with the version and key', async () => {
    expect((await get(envWith(ON, rows), '/api/saadi-tr/1/1?lang=ru')).body).toEqual({ text: '(1) Это означает: я начинаю во имя Аллаха.', lang: 'ru', version: '1.0.0', source_key: 'russian_saadi' })
  })
  it('none on the ayah, another source’s row, another key, or no table yet: { found: false }', async () => {
    for (const p of ['/api/saadi-tr/1/3?lang=ru', '/api/saadi-tr/1/2?lang=ru', '/api/saadi-tr/1/4?lang=ru', '/api/saadi-tr/1/1?lang=sw'])
      expect((await get(envWith(ON, rows), p)).body, p).toEqual({ found: false })
    expect((await get(envWith(ON, [], false), '/api/saadi-tr/1/1?lang=ru')).body).toEqual({ found: false })
  })
  it('404: a language without it, Arabic, Urdu while held, a sura out of range, or QuranEnc’s switch off', async () => {
    for (const p of ['/api/saadi-tr/1/1?lang=ar', '/api/saadi-tr/1/1?lang=fr', '/api/saadi-tr/1/1?lang=ur', '/api/saadi-tr/1/1?lang=__proto__', '/api/saadi-tr/115/1?lang=ru', '/api/saadi-tr/1/0?lang=ru'])
      expect((await get(envWith(ON, rows), p)).status, p).toBe(404)
    expect((await get(envWith({ MUKHTASAR_QURANENC: 'false' }, rows), '/api/saadi-tr/1/1?lang=ru')).status).toBe(404)
  })
})

describe('the tafsir place', () => {
  it('al-Mukhtasar then al-Saʿdi where both are; else al-Saʿdi first, then the footnotes, the other notes, the reviewed al-Muyassar', () => {
    expect(tafsirPlace({ mukhtasar: true, saadi: true, footnotes: true, otherNotes: true, reviewed: true })).toEqual(['mukhtasar', 'saadi'])
    expect(tafsirPlace({ mukhtasar: true, saadi: false, footnotes: true, reviewed: true })).toEqual(['mukhtasar'])
    expect(tafsirPlace({ mukhtasar: false, saadi: true, footnotes: true, otherNotes: true, reviewed: true })).toEqual(['saadi', 'footnotes', 'otherNotes', 'reviewed'])
    expect(tafsirPlace({ mukhtasar: false, saadi: true, footnotes: false, reviewed: false })).toEqual(['saadi'])
    // an ayah al-Saʿdi leaves empty keeps the place as it was
    expect(tafsirPlace({ mukhtasar: false, saadi: false, footnotes: true, reviewed: true })).toEqual(['footnotes', 'reviewed'])
  })
  it('the box: «تفسير السعدي», the badge «ترجمة بشرية», the text in the content language, QuranEnc’s version and link', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/trust/ReviewedBox.tsx'), 'utf8')
    expect(src).toContain('data-testid="saadi-translation"')
    expect(src).toContain('{READING[lang].srcSaadi}')
    expect(src).toContain('{t.humanTranslationTag}')
    expect(src).toContain('lang={sx.lang} dir={contentDir(sx.lang)}')
    expect(src).toContain('href={quranEncUrl(sx.source_key, lang)}')
    expect(src).toContain("fmt(t.quranEncEdition, { v: versionText(sx.version ?? '', lang) })")
    expect(src).not.toMatch(/sx[\s\S]{0,400}(machineTag|machineTranslation)/)
  })
  it('the Arabic al-Saʿdi stays under its own chip in the ayah sheet', () => {
    const sheet = fs.readFileSync(path.join(ROOT, 'web/src/quran/AyahSheet.tsx'), 'utf8')
    expect(sheet).toContain("shownChoice === 'saadi' && saadi")
    expect(sheet).toContain('<TafsirBody key={`${id}-saadi`} tafsir={saadi} id="saadi-text" />')
  })
})

describe('the languages and the credit', () => {
  it('seven languages of the app, each key QuranEnc’s «<language>_saadi», v1.0.0 (27/07/2026; Chinese 12/11/2026), with its page', () => {
    expect(Object.keys(CONFIG.langs).sort()).toEqual([...LANGS].sort())
    for (const l of LANGS) {
      const c = CONFIG.langs[l]
      expect(LANG_REGISTRY.some((x) => x.code === l), l).toBe(true)
      expect(c.key).toMatch(/^[a-z]+_saadi$/)
      expect([c.version, c.date]).toEqual(['1.0.0', l === 'zh' ? '12/11/2026' : '27/07/2026'])
      expect(c.page).toBe(`https://quranenc.com/en/browse/${c.key}`)
      expect(c.via).toBe(l === 'fa' ? 'api' : 'pages')
    }
  })
  it('Urdu is held, with its reason; the six others are shown', () => {
    expect(CONFIG.langs.ur.held).toMatch(/Latin letters/)
    expect(SHOWN).toEqual(['ru', 'sw', 'tr', 'id', 'fa', 'zh'])
  })
  it('the sources page names it, with the languages shown and the version', () => {
    const s = (sources.sources as { id: string; langs?: string[]; version?: string; name: Record<string, string> }[]).find((x) => x.id === 'saadi-tr')
    expect(s?.langs?.slice().sort()).toEqual([...SHOWN].sort())
    expect(s?.version).toBe('1.0.0')
    expect(s?.name.ar).toBe('تفسير السعدي مترجمًا')
  })
})

// A page as QuranEnc draws it, cut to its structure: the meaning passage, the anchors and labels, a lead-in, a group,
// a second article on the same ayah, the sura's closing words.
const art = (anchor: number | null, label: string | null, text: string, cls = 'saadi-block') =>
  `${anchor ? `<span id="aya-${anchor}" class="saadi-anchor"></span>\n` : ''}<article\n class="${cls}">${label ? `<div><span class="${cls.includes('passage') ? 'saadi-block-label' : 'saadi-aya-label'}">\n ${label} </span></div>` : ''}\n<div class="saadi-text">${text}</div>\n</article>\n`
const page = (count: number, body: string) =>
  `<html><select id="saadi-aya-select">${Array.from({ length: count }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}</select><div class="saadi-content">${body}</div></html>`

describe('reading a sura page (scripts/ingest/quranenc-saadi-build.mjs)', () => {
  const body = [
    art(null, 'Verse: 1 - 4', '<span class="saadi-color-2">(1)</span> the meanings, not taken', 'saadi-block saadi-passage'),
    art(null, null, 'A lead-in, and He said:'),
    art(1, 'Verse 1', '<span class="saadi-color-2">(1)</span> One &amp; <span class="saadi-color-3">«quoted»</span>.\nSecond line.'),
    art(3, 'Verse 2 - 3', '<span class="saadi-color-5">[2 - 3]</span>  The group.'),
    art(3, 'Verse 3', '[3] More on three.</span>'),
    art(null, null, '  Closing words.  '),
  ].join('')
  it('each article on the ayat its label names, a lead-in on the next, the closing words on the last; text as the page shows it', () => {
    const r = parseSura(page(4, body), 9, 4)
    expect(r.problems).toEqual([])
    expect([...r.ayat.keys()]).toEqual([1, 2, 3])
    expect(r.ayat.get(1).text).toBe('A lead-in, and He said:\n(1) One & «quoted».\nSecond line.')
    expect(r.ayat.get(2).text).toBe('[2 - 3]  The group.')
    expect(r.ayat.get(3).text).toBe('[2 - 3]  The group.\n[3] More on three.\nClosing words.')
    expect(r.ayat.get(3).parts.map((p: Part) => p.kind)).toEqual(['tafsir', 'tafsir', 'end'])
    expect([r.ayat.get(3).from, r.ayat.get(3).to]).toEqual([2, 3])
  })
  it('stops on what it cannot read: an ayat count not the Quran’s, a label not its anchor, another tag, an article it misses', () => {
    expect(parseSura(page(5, body), 9, 4).problems[0]).toMatch(/lists 5 ayat/)
    expect(parseSura(page(4, art(2, 'Verse 1', 'x')), 9, 4).problems[0]).toMatch(/anchor 2/)
    expect(parseSura(page(4, art(1, 'Verse 1', 'a<br>b')), 9, 4).problems[0]).toMatch(/a tag other than span/)
    expect(parseSura(page(4, art(5, 'Verse 5', 'x')), 9, 4).problems[0]).toMatch(/out of range/)
    expect(parseSura(page(4, '<article data-x="1">x</article>'), 9, 4).problems[0]).toMatch(/class|saadi-text/)
  })
  it('a label narrower than the ayat its text opens with is followed and reported, never widened', () => {
    const r = parseSura(page(4, art(1, 'Verse 1', '(1-2) Both.')), 9, 4)
    expect(r.problems).toEqual([])
    expect([...r.ayat.keys()]).toEqual([1])
    expect(r.notes).toEqual(['9: «Verse 1» opens with «(1-2)»'])
  })
  it('the ayat a text opens with, in the translators’ ways of writing them', () => {
    expect(markOf('[27,26]  x')).toMatchObject({ min: 26, max: 27 })
    expect(markOf('[18، 19]   x')).toMatchObject({ min: 18, max: 19 })
    expect(markOf('(174–175) x')).toMatchObject({ min: 174, max: 175 })
    expect(markOf('21-22. Bu')).toMatchObject({ min: 21, max: 22 })
    expect(markOf('283-\n1. x')).toBeNull()
    expect(markOf('No number')).toBeNull()
    expect(textOf('a&#039;b &quot;c&quot; &#x41;')).toBe('a\'b "c" A')
  })
})

describe('the fixtures: 20 ayat a language, byte-checked against QuranEnc live', () => {
  it.each(LANGS)('%s: 20 ayat with text, every piece non-empty, a group’s tafsir labelled with its ayat', (l) => {
    const rows = FIX[l]
    expect(rows).toHaveLength(20)
    for (const r of rows) {
      expect(r.parts.length).toBeGreaterThan(0)
      expect(r.parts.every((p) => p.text.trim() !== '')).toBe(true)
      expect(r.from <= r.aya && r.aya <= r.to).toBe(true)
      expect(r.parts.some((p) => p.kind === 'tafsir' && p.from <= r.aya && r.aya <= p.to)).toBe(true)
    }
  })
  it('the SQL loads into tafsir_translations under its own source, and the route reads every fixture back verbatim', async () => {
    const db = new DatabaseSync(':memory:')
    db.exec(MIG('0010_tafsir_translations.sql'))
    const rows = SHOWN.flatMap((l) => FIX[l].map((r) => ({ lang: l, sura: r.sura, aya: r.aya, text: textOfRow(r), version: CONFIG.langs[l].version, source_key: CONFIG.langs[l].key })))
    db.exec(sqlOf(rows))
    expect((db.prepare('SELECT count(*) AS n FROM tafsir_translations WHERE source = ?').get(SOURCE) as { n: number }).n).toBe(SHOWN.length * 20)
    const env = { DB: new SqliteD1(db), ...ON } as unknown as Env
    for (const r of rows) {
      const url = new URL(`https://i-muslim.test/api/saadi-tr/${r.sura}/${r.aya}?lang=${r.lang}`)
      const body = (await (await handleReader(new Request(url), env, url))!.json()) as { text: string; source_key: string }
      expect(Buffer.from(body.text).equals(Buffer.from(r.text)), `${r.lang} ${r.sura}:${r.aya}`).toBe(true)
      expect(body.source_key).toBe(r.source_key)
    }
  })
})

const STAGED = LANGS.every((l) => fs.existsSync(path.join(ROOT, CONFIG.langs[l].staged, 'MANIFEST.json')))
describe.skipIf(!STAGED)('the staged pages and files (data/raw/staging-1.3, outside git)', () => {
  it.each(LANGS)('%s: every page reads cleanly, and the fixtures are what the build makes of them', (l) => {
    const r = rowsOf(l)
    expect(r.problems).toBeUndefined()
    const by = new Map((r.rows as { sura: number; aya: number; text: string }[]).map((x) => [`${x.sura}:${x.aya}`, x.text]))
    for (const f of FIX[l]) expect(by.get(`${f.sura}:${f.aya}`), `${l} ${f.sura}:${f.aya}`).toBe(textOfRow(f))
    expect(r.rows.length + r.empty.length).toBe(6236)
  })
})
