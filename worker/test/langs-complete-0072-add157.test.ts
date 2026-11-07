// Zero missing (add-on 0072-add157 §7.1; scripts/i18n/complete.ts): every string of the app in every built language.
// A built language may lack nothing but what scripts/i18n/complete-baseline.json still lists, and that list holds
// nothing that is no longer missing, so it only shrinks (a language enters the release with an empty list, §7.4).
// The lessons' own words in the other languages (web/src/lessons/tr.ts) are held here too: the source list up to date,
// each translation with its English's placeholders, and the lesson page reading them.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { completeness, gate, lessonGaps, nonLatin, readBaseline, sourceLacks, type LangResult } from '../../scripts/i18n/complete'
// @ts-expect-error a plain .mjs script
import { buildSource, keyOf } from '../../scripts/i18n/lesson-source.mjs'
import { makeLessonTr } from '../../web/src/lessons/tr'
import { LANG_REGISTRY } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')

describe('zero missing: the gate', () => {
  let results: LangResult[]
  beforeAll(async () => {
    results = await completeness()
  }, 400_000)

  it('measures every language of the registry but Arabic and English', () => {
    expect(results.map((r) => r.lang).sort()).toEqual(LANG_REGISTRY.map((l) => l.code).filter((c) => c !== 'ar' && c !== 'en').sort())
    for (const r of results) expect(r.total, r.lang).toBeGreaterThan(2500)
  })

  it('a built language lacks nothing beyond the baseline, and the baseline lists only what is still missing', () => {
    const { fresh, stale } = gate(results)
    expect(fresh.slice(0, 30), 'new gaps (translate them; the baseline is not to be grown)').toEqual([])
    expect(stale.slice(0, 30), 'no longer missing: remove from scripts/i18n/complete-baseline.json').toEqual([])
  })

  it('the baseline is the gate’s own list (only built languages)', () => {
    const b = readBaseline()
    for (const l of Object.keys(b)) expect(LANG_REGISTRY.find((x) => x.code === l)?.status, l).toBe('built')
  })

  it('a quoted hadith HadeethEnc lacks in a language is its English by the sources’ rule, not a gap; one it has is', () => {
    // 5908 (Monday and Thursday) is in Urdu, not in Amharic (scripts/i18n/hadith-langs.json)
    expect(sourceLacks('data/fasting-days.json#reasons.mon_thu.quote/', 'am')).toBe(true)
    expect(sourceLacks('data/fasting-days.json#reasons.mon_thu.quote/', 'ur')).toBe(false)
  })
})

describe('the lessons’ own words (web/src/lessons/tr)', () => {
  it('source.json is what scripts/i18n/lesson-source.mjs writes (run it after a lesson’s English changes)', () => {
    const cur = fs.readFileSync(path.join(ROOT, 'web/src/lessons/tr/source.json'), 'utf8')
    expect(cur).toBe(JSON.stringify(buildSource(), null, 1) + '\n')
  })

  it('a line lacking, with other placeholders, or with Latin left in another script is a gap; an old key too', () => {
    const rows = [
      { k: keyOf('Step {n} of {total}'), en: 'Step {n} of {total}', ar: 'الخطوة {n} من {total}', ids: ['template'] },
      { k: keyOf('Washing the hands'), en: 'Washing the hands', ar: 'غسل الكفين', ids: ['x'] },
    ]
    const dir = path.join(ROOT, 'web/src/lessons/tr')
    const tmp = path.join(dir, 'zz.json')
    try {
      fs.writeFileSync(tmp, JSON.stringify({ [rows[0].k]: 'Шаг {n}', old0000: 'x' }))
      const g = lessonGaps('zz', rows)
      expect(g.map((x) => x.detail ?? 'lacking')).toEqual(['placeholders n ≠ n,total', 'lacking', 'a key source.json does not have (an old line): remove it'])
    } finally {
      fs.rmSync(tmp, { force: true })
    }
    expect(nonLatin('am')).toBe(true)
    expect(nonLatin('de')).toBe(false)
  })

  it('the page reads them: the data’s { ar, en } texts and T’s strings and functions, a lacking line staying English', () => {
    const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/tr/source.json'), 'utf8')).rows as { k: string; en: string }[]
    const k = (en: string) => rows.find((r) => r.en === en)!.k
    const tr = makeLessonTr('de', { [k('Washing the hands')]: 'Händewaschen', [k('Step {n} of {total}')]: 'Schritt {n} von {total}' })
    const data = { steps: [{ title: { ar: 'غسل الكفين', en: 'Washing the hands' }, do: { ar: 'تغسل', en: 'You wash your hands three times.' }, how: [{ ar: { start: 1, end: 2, sha: 'x' }, en: { start: 1, end: 3, sha: 'y' } }] }] }
    tr.data(data)
    expect(data.steps[0].title.en).toBe('Händewaschen')
    expect(data.steps[0].do.en).toBe('You wash your hands three times.')
    expect(data.steps[0].how[0].en).toEqual({ start: 1, end: 3, sha: 'y' })
    const T: Record<string, unknown> = { dir: 'ltr', next: 'Next', kicker: ['Introduction'], count: (i: number) => `Step ${i + 1} of 9` }
    tr.applyT(T, { count: (i: number) => tr.fill('Step {n} of {total}', { n: i + 1, total: 9 }) })
    expect((T.count as (i: number) => string)(0)).toBe('Schritt 1 von 9')
    expect(T.next).toBe('Next')
    expect(makeLessonTr('ur', {}).dir).toBe('rtl')
  })

  it('every language file holds only keys of source.json, each a non-empty string', () => {
    const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/tr/source.json'), 'utf8')).rows as { k: string }[]
    const keys = new Set(rows.map((r) => r.k))
    const dir = path.join(ROOT, 'web/src/lessons/tr')
    for (const f of fs.readdirSync(dir).filter((x) => /^[a-z]{2}\.json$/.test(x))) {
      const file = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Record<string, unknown>
      expect((file._meta as { status?: string } | undefined)?.status, f).toMatch(/machine translation/)
      for (const [k2, v] of Object.entries(file)) {
        if (k2.startsWith('_')) continue
        expect(keys.has(k2), `${f} ${k2}`).toBe(true)
        expect(typeof v === 'string' && v.trim().length > 0, `${f} ${k2}`).toBe(true)
      }
    }
  })
})
