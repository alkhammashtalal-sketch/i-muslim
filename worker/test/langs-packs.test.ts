// The later languages' strings (web/src/i18n/pack-core.ts, scripts/i18n/pack-lib.ts; add-on 0072-add152 §3 أ3): how a
// table reads a pack, and every pack against every table. A built language (shared/langs.ts) must be complete: every
// string the eight translate, its placeholders, its plural forms by CLDR, no English left, no Latin word in another
// script. A waiting one may lack strings, never have a wrong one.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { LANG_REGISTRY, PACK_LANGS } from '../../shared/langs'
import { hasPack, localizeData, registerPack, TABLES, withPacks, type TableInfo } from '../../web/src/i18n/pack-core'
import { checkPack, flatten, loadTables, readPack, tableModules } from '../../scripts/i18n/pack-lib'
import uiLater from '../src/config/ui-later.json'

const ROOT = path.resolve(import.meta.dirname, '../..')

describe('a table with packs', () => {
  type S = { a: string; n: { one?: string; other: string }; list: string[]; num: number }
  const base = Object.fromEntries(
    ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'].map((l) => [l, { a: `${l}-a`, n: { one: `${l} one`, other: `${l} {n}` }, list: [`${l}0`, `${l}1`], num: 7 }]),
  ) as Record<'ar' | 'en' | 'ur' | 'id' | 'ms' | 'tr' | 'fr' | 'es' | 'bn' | 'hi', S>
  const t = withPacks<S>('test#T', base)

  it('the ten as written; a later language reads English until its pack has the string', () => {
    expect(t.ur.a).toBe('ur-a')
    expect(t.ru.a).toBe('en-a')
    registerPack('ru', { 'test#T': { a: 'ru-a', 'n.one': 'ru one', 'n.few': 'ru few {n}', 'n.many': 'ru many {n}', 'n.other': 'ru {n}', 'list.1': 'ru1' } })
    expect(t.ru.a).toBe('ru-a')
    expect(t.ru.list).toEqual(['en0', 'ru1'])
    expect(t.ru.num).toBe(7)
  })
  it('a plural object takes the pack’s own forms, all of them, none of English’s beside them', () => {
    expect(t.ru.n).toEqual({ one: 'ru one', few: 'ru few {n}', many: 'ru many {n}', other: 'ru {n}' })
    registerPack('zh', { 'test#T': { 'n.other': 'zh {n}' } })
    expect(t.zh.n).toEqual({ other: 'zh {n}' })
  })
  it('the same object until a pack is loaded (React memos keep their inputs); the later languages are not enumerable', () => {
    expect(t.ru).toBe(t.ru)
    const before = t.fa
    registerPack('fa', { 'test#T': { a: 'fa-a' } })
    expect(t.fa).not.toBe(before)
    expect(t.fa.a).toBe('fa-a')
    expect(Object.keys(t)).toEqual(['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'])
    expect(hasPack('fa')).toBe(true)
  })
  it('a data file’s texts by their path (array items by id), and the keys that are not text left alone', () => {
    const data = { items: [{ id: 'x', name: { ar: 'س', en: 'X', ur: 'ایکس' }, versions: { ar: 'v1', en: 'v2' } }] }
    localizeData('test-data.json', data, ['versions'])
    registerPack('de', { 'test-data.json': { 'items.x.name': 'Ix' } })
    const item = data.items[0] as unknown as { name: Record<string, string>; versions: Record<string, string> }
    expect(item.name.de).toBe('Ix')
    expect(item.name.so).toBe('X')
    expect(item.versions.de).toBeUndefined()
    expect(Object.keys(item.name)).toEqual(['ar', 'en', 'ur'])
    expect((TABLES.get('test-data.json') as TableInfo).kind).toBe('data')
  })
})

describe('the packs (web/src/i18n/packs)', () => {
  let tables: TableInfo[]
  beforeAll(async () => {
    tables = [...(await loadTables()).values()].filter((t) => !t.id.startsWith('test'))
  })

  it('every module with a table is found, and the tables cover the interface (more than 60, the main one first)', () => {
    expect(tableModules().length).toBeGreaterThan(55)
    expect(tables.length).toBeGreaterThan(60)
    expect(tables.map((t) => t.id)).toContain('web/src/i18n#STRINGS')
  })

  for (const code of PACK_LANGS) {
    const entry = LANG_REGISTRY.find((l) => l.code === code)!
    it(`${code} (${entry.status}): ${entry.status === 'built' ? 'complete and right' : 'what it has is right'}`, () => {
      const pack = readPack(code)
      if (entry.status === 'built') expect(pack, code).not.toBeNull()
      if (!pack) return
      const { problems, needed, done } = checkPack(code, pack, tables)
      const wrong = problems.filter((p) => entry.status === 'built' || p.kind !== 'missing')
      expect(wrong.map((p) => `${p.kind} ${p.table} ${p.key} ${p.detail ?? ''}`), code).toEqual([])
      if (entry.status === 'built') expect(done).toBe(needed)
      expect((pack._meta as Record<string, string>)?.status, code).toMatch(/machine translation/)
    })
  }

  it('the Worker’s copy of the lines it sends is each pack’s (scripts/i18n/worker-ui.mjs)', () => {
    const dir = path.join(ROOT, 'web/src/i18n/packs')
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const code = f.replace('.json', '')
      const main = (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))['web/src/i18n#STRINGS'] ?? {}) as Record<string, string>
      const own = (uiLater as Record<string, Record<string, string>>)[code] ?? {}
      for (const [k, v] of Object.entries(own)) expect(v, `${code} ${k}`).toBe(main[k])
      for (const k of ['referralTitle', 'abstainBody']) if (main[k]) expect(own[k], `${code} ${k}`).toBe(main[k])
    }
  })

  it('no pack brings Arabic words of its own: only what its English has (names typed as examples), and the Shahadah asked about in the starting path', () => {
    const HU_ALLAH = new Set(['az', 'uz'])
    const ALLOWED = new Set(['web/src/config/starter-path.json\u0000steps.shahada.q', 'web/src/quran/mushaf/root-strings.ts#ROOTS\u0000rootHint'])
    for (const code of PACK_LANGS) {
      const pack = readPack(code)
      if (!pack || code === 'fa' || code === 'ps' || code === 'ku') continue
      for (const t of tables) {
        const own = (pack[t.id] ?? {}) as Record<string, string>
        const en = flatten(t.base.en)
        for (const [k, v] of Object.entries(own)) {
          const base = k.replace(/\.(zero|one|two|few|many|other)$/, '')
          const english = en[k] ?? en[`${base}.other`] ?? ''
          // Decision 60 (add-on 0072-add169 §5): «هو الله» stays Arabic, with its pronunciation, in az and uz, where the human translation of 59:22 does not set the phrase apart.
          const runs = (v.match(/[\u0621-\u064A\u0671-\u06D3]{2,}/g) ?? []).filter((r) => !english.includes(r) && !(HU_ALLAH.has(code) && (r === 'هو' || r === 'الله')))
          if (!ALLOWED.has(`${t.id}\u0000${k}`)) expect(runs, `${code} ${t.id} ${k}`).toEqual([])
        }
      }
    }
  })
})
