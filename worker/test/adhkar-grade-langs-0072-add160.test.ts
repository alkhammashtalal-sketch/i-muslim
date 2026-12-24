// The adhkar's and «أذكار المواقف»'s grade and takhrij in the reader's language (add-on 0072-add160; CLAUDE.md §1 the
// first rule, §3.10): where HadeethEnc has the hadith's row in that language, its own grade and takhrij, verbatim,
// beside the Arabic ones, which stay as they were at 9a44ce3f letter for letter; where it has none, the Arabic alone.
//   the adhkar lists: GET /api/adhkar/:category on an in-memory D1 loaded from data/processed as load-hadith.mjs loads
//     it (text = hadeeth, grade, attribution, tier, categories), for every language the Worker translates into, read
//     through web/src/v2/daily/tr-source.ts as the cards read it;
//   «أذكار المواقف»: data/mawaqif-grades/<code>.json against data/processed, read through the same function.
// Without data/processed (a clean tree) the checks against HadeethEnc's rows are skipped; the rest is still held.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeAll, describe, expect, it } from 'vitest'
import { ADHKAR_CATEGORIES, ADHKAR_TRANSLATIONS, handleAdhkar } from '../src/adhkar'
import type { Env } from '../src/index'
import { LANG_REGISTRY } from '../../shared/langs'
import { mawaqifTrOf, trSource, type MawaqifTrFile } from '../../web/src/v2/daily/tr-source'
import { CATS } from '../../web/src/v2/daily/adhkar/adhkar-model'
import { SqliteD1 } from './d1-sqlite'
import { HAS_HADITH, hadithLines, hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const BASE = '9a44ce3f'
const read = (f: string) => fs.readFileSync(P(f), 'utf8')
const atBase = (f: string) => execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })

type Item = { hadith: string; grade: string; attribution: string | null; note?: string; segments: string[] }
type Doc = { situations: { id: string; stages: { id: string | null; items: Item[] }[] }[] }
const itemsOf = (d: Doc) => d.situations.flatMap((s) => s.stages.flatMap((st) => st.items))
const MQ = itemsOf(JSON.parse(read('data/mawaqif.json')) as Doc)
const MQ_IDS = [...new Set(MQ.map((x) => String(x.hadith)))]
const DIR = P('data/mawaqif-grades')
const FILES = new Map<string, MawaqifTrFile>(
  fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as MawaqifTrFile]),
)
const SERVED = new Set((JSON.parse(read('data/served-langs.json')) as { langs: { code: string }[] }).langs.map((l) => l.code))
const NON_AR = LANG_REGISTRY.map((l) => l.code).filter((l) => l !== 'ar')

type Row = { id: string; lang: string; title: string | null; hadeeth: string; attribution?: string; grade?: string; class?: string; tier?: string; version?: string; categories?: unknown }
const parse = (lines: string[]) => lines.filter((l) => l.trim()).map((l) => JSON.parse(l) as Row)
const key = (id: string, lang: string) => `${id}|${lang}`
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

describe('«أذكار المواقف»: the language row’s grade and takhrij beside the Arabic (add-on 0072-add160)', () => {
  it('the Arabic grade, takhrij and note of every item are as they were at 9a44ce3f, letter for letter', () => {
    const was = itemsOf(JSON.parse(atBase('data/mawaqif.json')) as Doc)
    // add-on 0072-add279 (batch 2): the item added since, after its reviews (6335, the last of «النوم»), is not of that base
    const now = MQ.filter((x) => x.hadith !== '6335')
    expect(now.map((x) => [x.hadith, x.grade, x.attribution, x.note ?? null])).toEqual(was.map((x) => [x.hadith, x.grade, x.attribution, x.note ?? null]))
  })

  it('one file per content language, each holding only hadiths of the table, never Arabic', () => {
    expect(FILES.size).toBeGreaterThan(30)
    expect(FILES.has('ar')).toBe(false)
    for (const [lang, f] of FILES) {
      expect(f.lang, lang).toBe(lang)
      expect(SERVED.has(lang), lang).toBe(true)
      for (const [id, r] of Object.entries(f.rows)) {
        expect(MQ_IDS, `${lang} ${id}`).toContain(id)
        expect(nonEmpty(r.grade) || nonEmpty(r.attribution), `${lang} ${id}`).toBe(true)
      }
    }
  })

  it.skipIf(!HAS_HADITH)('every file is HadeethEnc’s row verbatim, and every row the data has is in its file', () => {
    const rows = parse(hadithLinesOf(MQ_IDS)).filter((r) => r.lang !== 'ar' && SERVED.has(r.lang) && nonEmpty(r.hadeeth) && (nonEmpty(r.grade) || nonEmpty(r.attribution)))
    const want = new Map(rows.map((r) => [key(r.id, r.lang), r]))
    let n = 0
    for (const [lang, f] of FILES)
      for (const [id, got] of Object.entries(f.rows)) {
        const r = want.get(key(id, lang))
        expect(r, `${lang} ${id}: no row in data/processed`).toBeDefined()
        expect(got.grade ?? null, `${lang} ${id} grade`).toBe(nonEmpty(r!.grade) ? r!.grade : null)
        expect(got.attribution ?? null, `${lang} ${id} takhrij`).toBe(nonEmpty(r!.attribution) ? r!.attribution : null)
        n++
      }
    expect(n).toBe(want.size)
  })

  it.skipIf(!HAS_HADITH)('in every language, each item shows the row’s grade and takhrij verbatim, and nothing where the language has no row', () => {
    const rows = new Map(parse(hadithLinesOf(MQ_IDS)).map((r) => [key(r.id, r.lang), r]))
    let shown = 0
    for (const lang of NON_AR)
      for (const it of MQ) {
        const tr = trSource(it, mawaqifTrOf(FILES.get(lang), it.hadith))
        const r = rows.get(key(it.hadith, lang))
        if (!r || !nonEmpty(r.hadeeth)) {
          expect(tr, `${lang} ${it.hadith}: no row, no line`).toBeNull()
          continue
        }
        const g = nonEmpty(r.grade) && r.grade.trim() !== it.grade.trim() ? r.grade : null
        const a = nonEmpty(r.attribution) && nonEmpty(it.attribution) && r.attribution.trim() !== it.attribution.trim() ? r.attribution : null
        if (!g && !a) expect(tr, `${lang} ${it.hadith}`).toBeNull()
        else {
          expect(tr, `${lang} ${it.hadith}`).toEqual({ lang, grade: g, attribution: a })
          shown++
        }
      }
    // most of the 31 languages have most of the table's hadiths (data/processed, 11 November)
    expect(shown).toBeGreaterThan(900)
  })
})

describe('the adhkar lists: the language row’s grade and takhrij beside the Arabic (add-on 0072-add160)', () => {
  // The dhikr: the Arabic rows under one of the eight categories, with every language's row, loaded as D1 has them.
  let env: Env
  let ar: Map<string, Row>
  let tr: Map<string, Row>
  const cats = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v.startsWith('[') ? (JSON.parse(v) as unknown[]).map(String) : [])
  beforeAll(() => {
    if (!HAS_HADITH) return
    const arRows = parse(hadithLines('ar')).filter((r) => cats(r.categories).some((c) => (CATS as readonly string[]).includes(c)))
    ar = new Map(arRows.map((r) => [r.id, r]))
    const all = parse(hadithLinesOf(ar.keys()))
    tr = new Map(all.filter((r) => r.lang !== 'ar').map((r) => [key(r.id, r.lang), r]))
    const db = new DatabaseSync(':memory:')
    db.exec(read('worker/migrations/0008_hadiths.sql'))
    const ins = db.prepare('INSERT INTO hadiths (id, lang, title, text, attribution, grade, class, tier, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    const cat = db.prepare('INSERT OR REPLACE INTO hadith_categories (category, id, tier) VALUES (?, ?, ?)')
    for (const r of all) ins.run(r.id, r.lang, r.title ?? null, r.hadeeth, r.attribution ?? null, r.grade ?? null, r.class ?? null, String(r.tier ?? ''), r.version ?? null)
    for (const r of arRows) for (const c of cats(r.categories)) cat.run(c, r.id, String(r.tier ?? ''))
    env = { DB: new SqliteD1(db) } as unknown as Env
  }, 120_000)
  type Out = { id: string; grade: string | null; attribution: string | null; translation?: { lang: string; grade: string | null; attribution: string | null } }
  const get = async (cat: string, lang: string) => {
    const url = new URL(`https://x.test/api/adhkar/${cat}?lang=${lang}`)
    return ((await (await handleAdhkar(new Request(url), env, url))!.json()) as { items: Out[] }).items
  }

  it('the Worker translates into every language of the registry that HadeethEnc has', () => {
    for (const l of LANG_REGISTRY) if (l.code !== 'ar' && l.hadeethenc) expect(ADHKAR_TRANSLATIONS as readonly string[], l.code).toContain(l.code)
    expect(ADHKAR_CATEGORIES.map((c) => c.id).sort()).toEqual([...CATS].sort())
  })

  it.skipIf(!HAS_HADITH)(
    'in every language, each dhikr: the Arabic grade and takhrij as the Arabic row has them, and beside them the language row’s verbatim, nothing where it has none',
    async () => {
      let shown = 0
      let items = 0
      for (const lang of NON_AR)
        for (const c of CATS)
          for (const h of await get(c, lang)) {
            items++
            const a = ar.get(h.id)!
            // the Arabic, unchanged: the Arabic row's own fields
            expect(h.grade, `${h.id}`).toBe(a.grade ?? null)
            expect(h.attribution, `${h.id}`).toBe(a.attribution ?? null)
            const r = tr.get(key(h.id, lang))
            const shownTr = trSource(h, h.translation)
            if (!r) {
              expect(h.translation, `${lang} ${h.id}: no row`).toBeUndefined()
              expect(shownTr).toBeNull()
              continue
            }
            expect(h.translation!.grade, `${lang} ${h.id}`).toBe(r.grade ?? null)
            expect(h.translation!.attribution, `${lang} ${h.id}`).toBe(r.attribution ?? null)
            const g = nonEmpty(r.grade) && nonEmpty(a.grade) && r.grade.trim() !== a.grade.trim() ? r.grade : null
            const t = nonEmpty(r.attribution) && nonEmpty(a.attribution) && r.attribution.trim() !== a.attribution.trim() ? r.attribution : null
            expect(shownTr, `${lang} ${h.id}`).toEqual(g || t ? { lang, grade: g, attribution: t } : null)
            if (shownTr) shown++
          }
      expect(items).toBeGreaterThan(NON_AR.length * 100)
      expect(shown).toBeGreaterThan(1800)
    },
    300_000,
  )
})

describe('the screens read it so, and the Arabic lines are untouched', () => {
  const ADHKAR = 'web/src/v2/daily/adhkar/Adhkar.tsx'
  const MAWAQIF = 'web/src/v2/daily/mawaqif/Mawaqif.tsx'
  const PARTS = 'web/src/v2/daily/ToolParts.tsx'

  it('the Arabic grade and takhrij spans of 9a44ce3f are in the three files letter for letter', () => {
    const SPAN = new RegExp(
      [
        String.raw`<span className=\{?.tool-badge[^>]*lang="ar" dir="rtl">\s*\{[^}]+\}\s*<\/span>`,
        String.raw`<span className="tool-muted" lang="ar" dir="rtl">\s*\{[^}]+\}\s*<\/span>`,
        String.raw`<span lang="ar" dir="rtl">\s*\{item\.attribution\}\s*<\/span>`,
      ].join('|'),
      'g',
    )
    const spans = (src: string) => [...src.matchAll(SPAN)].map((m) => m[0])
    for (const f of [ADHKAR, MAWAQIF, PARTS]) {
      const was = spans(atBase(f))
      expect(was.length, f).toBeGreaterThan(0)
      // their letters and marks, whatever the line's indent (Ramadan 1.4.0 moved the card's body into DhikrBody)
      const flat = (x: string) => x.replace(/\n\s+/g, '\n')
      const now = flat(read(f))
      for (const s of was) expect(now, `${f}: ${s}`).toContain(flat(s))
    }
  })

  it('each card passes its own Arabic and its own row to trSource', () => {
    const a = read(ADHKAR)
    // HadeethEnc's row first (trSource), then the reviewed method 2 line where it has none (add-on 0072-add163 §ب)
    expect(a).toContain("tr={lang !== 'ar' ? withMethod2(h, trSource(h, h.translation), m2, content) : null}")
    expect(a).toContain('tr={withMethod2(it, trSource(it, mawaqifTrOf(trFile, it.hadith)), m2, content)}')
    expect(a).toContain('<HadithBlock h={h} trGrade>')
    expect(a).toContain('useMawaqifTr(content)')
    const m = read(MAWAQIF)
    expect(m).toContain('<TrSourceLine tr={withMethod2(item, trSource(item, mawaqifTrOf(trFile, item.hadith)), m2, content)}')
    expect(m).toContain('useMawaqifTr(content)')
    const p = read(PARTS)
    expect(p).toContain('{trGrade && <TrSourceLine tr={withMethod2(h, trSource(h, tr), m2, content)} tier={h.tier} />}')
    // the line is in the row's language and direction, its own class names beside the Arabic ones
    expect(p).toMatch(/className="tool-src-tr" lang=\{tr\.lang\} dir=\{contentDir\(tr\.lang\)\}/)
  })

  it('the language files stay out of the main bundle: read only by the lazy glob of mawaqif-langs.ts', () => {
    const lazy = read('web/src/v2/daily/mawaqif/mawaqif-langs.ts')
    expect(lazy).toMatch(/import\.meta\.glob<MawaqifTrFile>\('\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/data\/mawaqif-grades\/\*\.json', \{ import: 'default' \}\)/)
    expect(lazy).not.toMatch(/eager:\s*true/)
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
    for (const f of walk(P('web/src')).filter((x) => /\.(ts|tsx)$/.test(x) && !x.endsWith('mawaqif-langs.ts')))
      expect(fs.readFileSync(f, 'utf8'), path.relative(ROOT, f)).not.toMatch(/(?:from|import\(|import\.meta\.glob[^(]*\()\s*['"`][^'"`]*mawaqif-grades/)
  })
})
