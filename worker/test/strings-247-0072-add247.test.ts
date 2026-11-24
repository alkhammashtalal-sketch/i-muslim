// The add247 strings in every language (add-on 0072-add247 §3, §4, §1; relay/w1/0072-review-queue/add247-strings-reviewed.json):
// the qibla gem's, the adhkar widget's and the stars' heritage labels hold the same keys and placeholders everywhere, the eight
// in their modules, the 22 packs, ko and ak ff lg ln om rn in theirs.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const { GEM_TEXT, GEM_TEXT_TABLE_ID } = await import('../../web/src/v2/home/sky/qibla-gem-strings')
const { ADHKAR_WIDGET_STRINGS, ADHKAR_WIDGET_TABLE_ID } = await import('../../web/src/native/widget-adhkar')
const { HERITAGE_TEXT, HERITAGE_TEXT_TABLE_ID } = await import('../../web/src/v2/home/sky/heritage/heritage')

const flat = (o: unknown, p = ''): Record<string, string> =>
  typeof o === 'string' ? { [p]: o } : Object.assign({}, ...Object.entries(o as object).map(([k, v]) => flat(v, p ? `${p}.${k}` : k)))
const slots = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join(',')
const EIGHT = ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
const files = [
  ...fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json')).map((f) => `web/src/i18n/packs/${f}`),
  'web/src/anylang/ready-ui/ko.json',
  ...['ak', 'ff', 'lg', 'ln', 'om', 'rn'].map((c) => `scripts/anylang/ui-human-1.3.1/${c}.json`),
]

describe('the add247 strings: every key and placeholder in every language', () => {
  const tables = [
    [GEM_TEXT_TABLE_ID, GEM_TEXT, 9],
    [ADHKAR_WIDGET_TABLE_ID, ADHKAR_WIDGET_STRINGS, 9],
    [HERITAGE_TEXT_TABLE_ID, HERITAGE_TEXT, 11],
  ] as const
  for (const [id, table, n] of tables)
    it(id, () => {
      const en = flat(table.en)
      expect(Object.keys(en)).toHaveLength(n)
      const rows: [string, Record<string, string>][] = [['ar', flat(table.ar)], ...EIGHT.map((l) => [l, flat(table[l])] as [string, Record<string, string>])]
      for (const f of files) rows.push([f, (JSON.parse(read(f)) as Record<string, Record<string, string>>)[id]])
      expect(rows).toHaveLength(1 + 8 + 29)
      for (const [f, t] of rows) {
        expect(t, f).toBeDefined()
        expect(Object.keys(t).sort(), f).toEqual(Object.keys(en).sort())
        for (const k of Object.keys(en)) {
          expect(slots(t[k]), `${f} ${k}`).toBe(slots(en[k]))
          expect(t[k], `${f} ${k}`).not.toMatch(/[!！]/)
          expect(t[k].trim().length, `${f} ${k}`).toBeGreaterThan(0)
          // the trailing space the screen-reader line needs, kept
          if (/turn(Right|Left)By$/.test(k)) expect(t[k], `${f} ${k}`).toMatch(/ $/)
        }
        // the Malayalam word that reads as «astrologers» is not used (coordinator, add247)
        expect(JSON.stringify(t)).not.toContain('ജ്യോതിശാസ്ത്രജ്ഞർ')
      }
    })
})
