// Sinhala's rakaransaya on the way out (decision 418; fixes-34, fix 4): a stray zero-width joiner before the al-lakuna in
// a HadeethEnc Sinhala row is dropped when the row is served (worker/src/hadith.ts siDisplay, through toHadith and the
// same-topic list), `([ක-ෆ])ZWJ(්)` → `$1$2`. The stored text (D1, data/processed/hadith.jsonl) stays the source's,
// letter for letter; nothing else in any language changes.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { handleHadith, siDisplay } from '../src/hadith'
import type { Env } from '../src/index'
import { SqliteD1 } from './d1-sqlite'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'

const ZWJ = '‍'
const LAKUNA = '්'
const MIGRATION = path.resolve(import.meta.dirname, '../migrations/0008_hadiths.sql')

describe('siDisplay', () => {
  it('drops the joiner between a consonant and the al-lakuna in Sinhala', () => {
    expect(siDisplay(`එතුමාණන${ZWJ}${LAKUNA} කවර`, 'si')).toBe(`එතුමාණන${LAKUNA} කවර`)
    // every consonant of the range, first and last
    expect(siDisplay(`ක${ZWJ}${LAKUNA}ෆ${ZWJ}${LAKUNA}`, 'si')).toBe(`ක${LAKUNA}ෆ${LAKUNA}`)
  })
  it('keeps the rakaransaya’s own joiner after the al-lakuna («ප + ් + ZWJ + ර»)', () => {
    const good = `ප${LAKUNA}${ZWJ}ර`
    expect(siDisplay(good, 'si')).toBe(good)
    // the broken form of decision 418 becomes the good one
    expect(siDisplay(`ප${ZWJ}${LAKUNA}${ZWJ}ර`, 'si')).toBe(good)
  })
  it('touches no other language, and no joiner elsewhere', () => {
    const s = `ප${ZWJ}${LAKUNA}`
    for (const lang of ['ar', 'en', 'ta', 'ml', 'hi']) expect(siDisplay(s, lang)).toBe(s)
    expect(siDisplay(`ක${ZWJ}ා`, 'si')).toBe(`ක${ZWJ}ා`)
    expect(siDisplay(null, 'si')).toBeNull()
    expect(siDisplay('', 'si')).toBe('')
  })
})

function envWith(rows: { id: string; lang: string; text: string; explanation: string; hints: string[] }[]) {
  const db = new DatabaseSync(':memory:')
  db.exec(fs.readFileSync(MIGRATION, 'utf8'))
  const ins = db.prepare(
    'INSERT INTO hadiths (id, lang, title, text, intro, attribution, grade, explanation, hints, words_meanings, reference, categories, class, tier, version, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  for (const r of rows) ins.run(r.id, r.lang, 't', r.text, null, 'a', 'g', r.explanation, JSON.stringify(r.hints), '[]', 'r', '[]', 'sahih', '1', 'v1', null)
  return { DB: new SqliteD1(db) } as unknown as Env
}
const get = async (env: Env, p: string) => {
  const url = new URL(`https://x.test${p}`)
  return (await (await handleHadith(new Request(url), env, url))!.json()) as { ar: { explanation: string }; tr?: { text: string; explanation: string; hints: string[] } }
}

describe('GET /api/hadith/:id?lang=si', () => {
  it('serves the Sinhala row with the joiner dropped, and the Arabic row as stored', async () => {
    const broken = `එතුමාණන${ZWJ}${LAKUNA} කවර`
    const env = envWith([
      { id: '1', lang: 'ar', text: 'نص', explanation: `شرح ${ZWJ}`, hints: [] },
      { id: '1', lang: 'si', text: broken, explanation: broken, hints: [broken] },
    ])
    const body = await get(env, '/api/hadith/1?lang=si')
    expect(body.tr).toMatchObject({ text: `එතුමාණන${LAKUNA} කවර`, explanation: `එතුමාණන${LAKUNA} කවර`, hints: [`එතුමාණන${LAKUNA} කවර`] })
    expect(body.ar.explanation).toBe(`شرح ${ZWJ}`)
  })
})

describe.skipIf(!HAS_HADITH)('the one HadeethEnc Sinhala row with the stray joiner (data/processed/hadith.jsonl)', () => {
  it('8265: stored as the source has it; served with only the joiner dropped', () => {
    const rows = hadithLinesOf(['8265']).map((l) => JSON.parse(l) as { lang: string; explanation: string })
    const si = rows.find((r) => r.lang === 'si')!
    expect(si, 'hadith 8265 in Sinhala').toBeTruthy()
    // stored: the source's text, joiner and all
    expect(si.explanation).toContain(`න${ZWJ}${LAKUNA}`)
    const shown = siDisplay(si.explanation, 'si')
    expect(shown).not.toMatch(/[ක-ෆ]‍්/)
    // the only change: the joiner(s) before an al-lakuna, nothing else
    expect(shown.length).toBe(si.explanation.length - (si.explanation.match(/[ක-ෆ]‍්/g) ?? []).length)
    expect(shown).toBe(si.explanation.replace(/([ක-ෆ])‍(්)/g, '$1$2'))
  })
})
