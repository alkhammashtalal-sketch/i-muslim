// HadeethEnc's twins (decisions-1.3 #116; review 12 of A2, §5.1): one hadith held twice under two ids, the Arabic field
// the same byte for byte; one twin's human translation of a field is the other's too (CLAUDE.md §1: human first).
//   - the map (data/hadith-twins.json, scripts/ingest/hadith-twins-build.mjs): built from the data, never by hand, per
//     field, symmetric;
//   - the scope of method 2 (scripts/translate/sharh-scope.mjs): a field with a human twin in the language is out;
//   - the hadith page (web/src/v2/hadith/twins.ts twinShown): the twin's human field, with the twin's own page and
//     version, never in Arabic, never when the Arabic differs, never over the language row's own;
//   - the audit (scripts/audit/lang-barrier.mjs hadithPageClasses): such a field counts human;
//   - the eleven Japanese fields of review 12 §5.1, each covered.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { buildTwins, readArabicRows, readTwins, serialize, twinIndex, twinPairs, twinsFile, twinsOf, TWIN_FIELDS } from '../../scripts/ingest/hadith-twins-build.mjs'
// @ts-expect-error a plain .mjs script
import { hadithRows, humanTwin, scopeOf, sharhLangs } from '../../scripts/translate/sharh-scope.mjs'
// @ts-expect-error a plain .mjs script
import { audit, hadithPageClasses } from '../../scripts/audit/lang-barrier.mjs'
// @ts-expect-error a plain .mjs script
import { checkSharhRow, sharhContext } from '../../scripts/translate/sharh-check.mjs'
// @ts-expect-error a plain .mjs script
import { prune, pruneDraft } from '../../scripts/translate/sharh-m2.mjs'
import { twinCandidates, twinIds, twinShown, type TwinGroups } from '../../web/src/v2/hadith/twins'
import type { Hadith, HadithPair } from '../../web/src/v2/hadith/api'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl'))
const T = 900_000
type Any = Record<string, any>

/** Review 12 §5.1: the eleven Japanese fields and the twin whose human row HadeethEnc has. */
const JA_ELEVEN: [string, 'sharh' | 'benefits', string][] = [
  ['66511', 'sharh', '4560'],
  ['66514', 'sharh', '4792'],
  ['66516', 'benefits', '4309'],
  ['66519', 'benefits', '4564'],
  ['66521', 'benefits', '4319'],
  ['66525', 'sharh', '65003'],
  ['66525', 'benefits', '65003'],
  ['66526', 'benefits', '65004'],
  ['66532', 'sharh', '4722'],
  ['66532', 'benefits', '4722'],
  ['66534', 'benefits', '6337'],
]

// Made-up rows (not source texts).
const SH = 'شرح مختصر للحديث يبين معناه.'
const HI = ['فائدة أولى.', 'فائدة ثانية.']
const h = (id: string, lang: string, x: Partial<Hadith> = {}): Hadith => ({
  id,
  lang,
  title: null,
  text: lang === 'ar' ? `نص الحديث ${id}` : `text ${id} ${lang}`,
  intro: null,
  attribution: null,
  grade: null,
  explanation: lang === 'ar' ? SH : `explanation ${id} ${lang}`,
  hints: lang === 'ar' ? HI : [`benefit ${id} ${lang}`],
  words: [],
  reference: null,
  categories: [],
  class: 'sahih',
  tier: '1',
  version: lang === 'ar' ? 'v1.7.0' : 'v1.8.0',
  url: `https://hadeethenc.com/${lang}/browse/hadith/${id}`,
  ...x,
})
const G: TwinGroups = { text: [], sharh: [['900001', '900002']], benefits: [['900001', '900002']] }

describe('the twin map: built from the data, per field, symmetric', () => {
  it('groups ids per field by the Arabic byte for byte; an empty field twins nothing', () => {
    const g = buildTwins([
      { id: '10', hadeeth: 'أ', explanation: 'ش', hints: ['ف'] },
      { id: '2', hadeeth: 'أَ', explanation: 'ش', hints: ['ف '] },
      { id: '7', hadeeth: 'ب', explanation: '', hints: [] },
      { id: '8', hadeeth: 'ج', explanation: '', hints: [] },
      { id: '9', hadeeth: 'د', explanation: 'غيره', hints: ['ف'] },
    ])
    // the text differs by a mark: no text twin; the sharh is the same; the benefits differ by a space for 2
    expect(g).toEqual({ text: [], sharh: [['2', '10']], benefits: [['9', '10']] })
    const idx = twinIndex(g)
    expect(twinsOf(idx, '10', 'sharh')).toEqual(['2'])
    expect(twinsOf(idx, '2', 'benefits')).toEqual([])
    expect(twinsOf(idx, '7', 'sharh')).toEqual([])
  })

  it('is symmetric, never twins an id with itself, and each field holds its own groups', () => {
    const f = readTwins()
    expect(Object.keys(f).sort()).toEqual(['_about', 'benefits', 'counts', 'sharh', 'text'])
    const idx = twinIndex(f)
    for (const field of TWIN_FIELDS)
      for (const g of f[field] as string[][]) {
        expect(new Set(g).size).toBe(g.length)
        expect(g.length).toBeGreaterThan(1)
        for (const a of g) {
          expect(twinsOf(idx, a, field)).not.toContain(a)
          for (const b of twinsOf(idx, a, field)) expect(twinsOf(idx, b, field), `${field} ${a}↔${b}`).toContain(a)
        }
      }
    expect(f.counts).toEqual({ pairs: twinPairs(f).length, text: f.text.length, sharh: f.sharh.length, benefits: f.benefits.length })
    // the page reads the same groups
    for (const field of TWIN_FIELDS) for (const g of f[field] as string[][]) for (const a of g) expect(twinIds(a, field).sort()).toEqual(twinsOf(idx, a, field).slice().sort())
  })

  it.skipIf(!DATA)('is the data: a fresh build from data/processed equals the committed file', { timeout: T }, async () => {
    const text = serialize(twinsFile(buildTwins(await readArabicRows())))
    expect(fs.readFileSync(path.join(ROOT, 'data/hadith-twins.json'), 'utf8')).toBe(text)
  })

  it.skipIf(!DATA)('holds each twin of review 12 §5.1 in its field, from the Arabic rows', { timeout: T }, async () => {
    const { ar } = await hadithRows()
    const idx = twinIndex(readTwins())
    for (const [id, field, twin] of JA_ELEVEN) {
      expect(twinsOf(idx, id, field), `${id}:${field}`).toContain(twin)
      const key = field === 'sharh' ? 'explanation' : 'hints'
      expect(JSON.stringify(ar.get(id)[key])).toBe(JSON.stringify(ar.get(twin)[key]))
    }
    // 66516 and 4309: twins in the benefits only (the sharh differs)
    expect(twinsOf(idx, '66516', 'sharh')).toEqual([])
  })
})

describe('the scope: a field with a human twin in the language is out of method 2', () => {
  it('finds the first twin with a human row for the field', () => {
    const idx = twinIndex(G)
    const rows = new Map([['900002', { text: true, explanation: true, hints: false }]])
    expect(humanTwin(rows, '900001', 'sharh', idx)).toBe('900002')
    expect(humanTwin(rows, '900001', 'benefits', idx)).toBeNull()
    expect(humanTwin(new Map([['900002', { text: false, explanation: true, hints: true }]]), '900001', 'sharh', idx)).toBeNull()
  })

  it.skipIf(!DATA)('takes out each of the eleven Japanese fields, naming its twin, and keeps no field a human twin covers', { timeout: T }, async () => {
    const { tr } = await hadithRows()
    const s = await scopeOf('ja')
    const out = new Map(s.twinHuman.map((x: Any) => [`${x.id}:${x.field}`, x.twin]))
    for (const [id, field, twin] of JA_ELEVEN) {
      expect(out.get(`${id}:${field}`), `${id}:${field}`).toBe(twin)
      expect(s.items.find((it: Any) => it.id === id)?.fields ?? []).not.toContain(field)
    }
    const idx = twinIndex(readTwins())
    for (const lang of await sharhLangs()) {
      const sc = await scopeOf(lang)
      const rows = tr.get(lang) ?? new Map()
      for (const it of sc.items) for (const f of it.fields) expect(humanTwin(rows, it.id, f, idx), `${lang} ${it.id}:${f}`).toBeNull()
      for (const x of sc.twinHuman) {
        const t = rows.get(x.twin)
        expect(t.text && (x.field === 'sharh' ? t.explanation : t.hints), `${lang} ${x.id}:${x.field}`).toBe(true)
      }
    }
  })

  it.skipIf(!DATA)('the checker refuses a draft row a human twin covers, and names the twin', { timeout: T }, async () => {
    const ctx = await sharhContext('ja')
    const { ar } = await hadithRows()
    const a = ar.get('66511')
    const r = await checkSharhRow({ id: '66511:sharh', hadith: '66511', field: 'sharh', ar: a.explanation, version: a.version, url: `https://hadeethenc.com/ar/browse/hadith/66511`, sentences: [] }, 'ja', ctx)
    expect(r.errors.join('\n')).toMatch(/HadeethEnc 4560, a twin with the same Arabic sharh/)
  })
})

describe('prune: the draft rows the scope no longer asks for leave the draft, named with why', () => {
  // a made-up scope: 900001 asks for its sharh only (its benefits have a human twin); 900003 is out of scope
  const ctx = {
    scope: new Map([['900001', ['sharh']]]),
    items: [{ id: '900001', fields: ['sharh'], textShown: false }],
    twinHuman: new Map([['900001:benefits', '900002']]),
  }
  const row = (id: string) => ({ id, hadith: id.split(':')[0], field: id.split(':')[1], sentences: ['x'] })
  const draft = { lang: 'ja', set: 'sharh', planned: { hadiths: 2, rows: 4 }, rows: [row('900001:sharh'), row('900001:benefits'), row('900003:sharh')], left: [{ id: '900003:benefits', reason: 'decision 37' }] }

  it('keeps a row in scope, removes the others, and says why', () => {
    const { draft: d, removed } = pruneDraft(draft, ctx)
    expect(d.rows.map((r: Any) => r.id)).toEqual(['900001:sharh'])
    expect(d.left).toEqual([])
    expect(removed).toEqual([
      { id: '900001:benefits', kind: 'row', reason: 'human twin 900002' },
      { id: '900003:sharh', kind: 'row', reason: expect.stringMatching(/^not in the scope/) },
      { id: '900003:benefits', kind: 'left', reason: expect.stringMatching(/^not in the scope/) },
    ])
  })

  it('rewrites the file, printing each id removed and its reason; a draft all in scope is left as it is', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prune-'))
    const file = path.join(dir, 'ja.json')
    fs.writeFileSync(file, JSON.stringify(draft))
    const out: string[] = []
    await prune('ja', { file, ctx, log: (x: string) => out.push(x) })
    expect(out.join('\n')).toMatch(/removed 900001:benefits: human twin 900002/)
    expect(out.join('\n')).toMatch(/removed 900003:sharh: not in the scope/)
    expect(out.join('\n')).toMatch(/removed left-out entry 900003:benefits/)
    expect(out.join('\n')).not.toMatch(/900001:sharh/)
    const after = JSON.parse(fs.readFileSync(file, 'utf8'))
    expect(after.rows.map((r: Any) => r.id)).toEqual(['900001:sharh'])
    expect(after.planned).toEqual({ hadiths: 1, rows: 1 })
    const before = fs.readFileSync(file, 'utf8')
    expect(await prune('ja', { file, ctx, log: () => {} })).toEqual([])
    expect(fs.readFileSync(file, 'utf8')).toBe(before)
    fs.rmSync(dir, { recursive: true })
  })

  it.skipIf(!DATA)('left the eleven Japanese fields out of the draft, and no draft holds a row out of scope', { timeout: T }, async () => {
    const ja = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/method2/sharh/ja.json'), 'utf8'))
    const ids = new Set(ja.rows.map((r: Any) => r.id))
    for (const [id, field] of JA_ELEVEN) expect(ids.has(`${id}:${field}`), `${id}:${field}`).toBe(false)
    for (const lang of await sharhLangs()) {
      const f = path.join(ROOT, 'data/method2/sharh', `${lang}.json`)
      if (!fs.existsSync(f)) continue
      expect(pruneDraft(JSON.parse(fs.readFileSync(f, 'utf8')), await sharhContext(lang)).removed, lang).toEqual([])
    }
  })
})

describe('the hadith page: the twin’s human field, with the twin’s attribution', () => {
  const ar1 = h('900001', 'ar')
  const ar2 = h('900002', 'ar')
  const ja2 = h('900002', 'ja')
  const twins = new Map<string, HadithPair>([['900002', { ar: ar2, tr: ja2 }]])

  it('shows the twin’s explanation and benefits where the language has no row, with the twin’s page and version', () => {
    const t = twinShown('ja', { ar: ar1 }, twins, G)
    expect(t.sharh).toBe(ja2)
    expect(t.benefits).toBe(ja2)
    expect(t.sharh?.url).toBe('https://hadeethenc.com/ja/browse/hadith/900002')
    expect(t.sharh?.version).toBe('v1.8.0')
    expect(t.text).toBeUndefined()
    expect(twinCandidates('900001', G)).toEqual(['900002'])
  })

  it('never in Arabic, never over the language row’s own explanation, never in another language', () => {
    expect(twinShown('ar', { ar: ar1 }, twins, G)).toEqual({})
    expect(twinShown('ja', { ar: ar1, tr: h('900001', 'ja') }, twins, G)).toEqual({})
    expect(twinShown('fr', { ar: ar1 }, twins, G)).toEqual({})
  })

  it('fills the benefits a row with an explanation lacks, and the explanation a row with the text alone lacks', () => {
    expect(twinShown('ja', { ar: ar1, tr: h('900001', 'ja', { hints: [] }) }, twins, G)).toEqual({ benefits: ja2 })
    expect(twinShown('ja', { ar: ar1, tr: h('900001', 'ja', { explanation: null, hints: [] }) }, twins, G)).toEqual({ sharh: ja2, benefits: ja2 })
  })

  it('never borrows a field whose Arabic is not this hadith’s byte for byte, nor a twin row without the field', () => {
    const changed = new Map<string, HadithPair>([['900002', { ar: h('900002', 'ar', { explanation: SH + ' ' }), tr: ja2 }]])
    expect(twinShown('ja', { ar: ar1 }, changed, G)).toEqual({ benefits: ja2 })
    const bare = new Map<string, HadithPair>([['900002', { ar: ar2, tr: h('900002', 'ja', { explanation: null, hints: [] }) }]])
    expect(twinShown('ja', { ar: ar1 }, bare, G)).toEqual({})
  })

  it('shows a text twin’s human text where the language has no row', () => {
    const g: TwinGroups = { text: [['900001', '900002']], sharh: [], benefits: [] }
    expect(twinShown('ja', { ar: { ...ar1, text: ar2.text } }, twins, g)).toEqual({ text: ja2 })
  })

  it.skipIf(!DATA)('picks the twin’s Japanese row for each of the eleven fields, from the data', { timeout: T }, async () => {
    const rows = new Map<string, Any>()
    for (const l of fs.readFileSync(path.join(ROOT, 'data/processed/hadith.jsonl'), 'utf8').split('\n')) {
      if (!l) continue
      const r = JSON.parse(l)
      if (r.lang === 'ar' || r.lang === 'ja') rows.set(`${r.id}:${r.lang}`, r)
    }
    const asHadith = (r: Any): Hadith | undefined =>
      r && h(r.id, r.lang, { text: r.hadeeth, explanation: r.explanation, hints: (r.hints ?? []).filter((x: string) => typeof x === 'string' && x.trim()), version: r.version })
    const pairOf = (id: string): HadithPair => ({ ar: asHadith(rows.get(`${id}:ar`))!, tr: asHadith(rows.get(`${id}:ja`)) })
    for (const [id, field, twin] of JA_ELEVEN) {
      const t = twinShown('ja', pairOf(id), new Map(twinCandidates(id).map((x) => [x, pairOf(x)])))
      expect(t[field]?.id, `${id}:${field}`).toBe(twin)
      expect(t[field]?.url).toBe(`https://hadeethenc.com/ja/browse/hadith/${twin}`)
    }
  })
})

describe('the audit: a twin’s human field counts human', () => {
  const a = { explanation: true, hints: true }
  it('counts the sharh and benefits human under the Arabic, the text understood from it as decision 82 counts it, noted', () => {
    expect(hadithPageClasses(a, null, null, { text: false, sharh: true, benefits: true })).toEqual({ text: 'machine', via: 'hadith.text:understood-from-twin-human-sharh', sharh: 'human', benefits: 'human' })
    // over a published «معناه»: the twin's human field ranks first
    expect(hadithPageClasses(a, null, { sharh: true, benefits: true }, { text: false, sharh: false, benefits: true })).toEqual({ text: 'machine', via: 'hadith.text:understood-from-published-sharh', sharh: 'machine', benefits: 'human' })
    // the language row's own explanation, no benefits: the twin's benefits fill them
    expect(hadithPageClasses(a, { text: true, explanation: true, hints: false }, null, { text: false, sharh: true, benefits: true }).benefits).toBe('human')
    expect(hadithPageClasses(a, { text: true, explanation: true, hints: false }, null, null).benefits).toBe('absent')
    // a text twin
    expect(hadithPageClasses(a, null, null, { text: true, sharh: false, benefits: false }).text).toBe('human')
  })

  it.skipIf(!DATA)('counts each Japanese field human: the language rows and the twins, nothing else', { timeout: T }, async () => {
    const r = (await audit({ ui: false })) as Any
    const { ar, tr } = await hadithRows()
    // the Japanese rows as the audit reads them: hadith.jsonl and the weak file (which holds one, 5496)
    const ja = new Map(tr.get('ja'))
    const arAll = new Map(ar)
    for (const l of fs.readFileSync(path.join(ROOT, 'data/processed/hadith_weak.jsonl'), 'utf8').split('\n')) {
      if (!l) continue
      const w = JSON.parse(l)
      const ok = (v: unknown) => typeof v === 'string' && v.trim() !== '' && v !== 'None'
      if (w.lang === 'ja') ja.set(String(w.id), { text: ok(w.hadeeth), explanation: ok(w.explanation), hints: Array.isArray(w.hints) && w.hints.some(ok) })
      if (w.lang === 'ar') arAll.set(String(w.id), w)
    }
    const idx = twinIndex(readTwins())
    let sharh = 0
    let benefits = 0
    for (const [id, a] of arAll) {
      const t = ja.get(id)
      const exTr = !!t?.text && t.explanation
      const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim() !== '' && v !== 'None'
      const hasEx = nonEmpty(a.explanation)
      const hasHints = Array.isArray(a.hints) && a.hints.some(nonEmpty)
      if ((hasEx || exTr) && (exTr || (hasEx && humanTwin(ja, id, 'sharh', idx)))) sharh++
      if (exTr ? t.hints || humanTwin(ja, id, 'benefits', idx) : hasHints && humanTwin(ja, id, 'benefits', idx)) benefits++
    }
    expect(r.rows.ja.hadith.fields.sharh.human).toBe(sharh)
    expect(r.rows.ja.hadith.fields.benefits.human).toBe(benefits)
    expect(r.via.ja['hadith.text:understood-from-twin-human-sharh']).toBeGreaterThanOrEqual(4)
  })
})
