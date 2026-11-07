// Add-on 0072-add155 §4.1 and rule 10: the hadith of the day is of the two Sahihs' wording only. The tier-1 «صحيح»
// hadiths whose shown wording HadeethEnc itself attributes to another book (or that carry a narration from another
// book) are listed in src/config/hadith-day-exclude.json, numbered into hadith-day.json (exclude_seq) by
// scripts/index/load-hadith.mjs, and skipped by daySeq as the long ones are; dayEligible refuses them by id too.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { describe, expect, it } from 'vitest'
import dayConfig from '../src/config/hadith-day.json'
import dayExclude from '../src/config/hadith-day-exclude.json'
import { dayEligible, daySeq } from '../src/hadith'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DAY_SQL = path.join(ROOT, 'data/processed/hadith-day.sql')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
const cfg = dayConfig as { tier1_ar: number; long_seq: number[]; exclude_seq: number[] }
const N = cfg.tier1_ar
const DAY = 86_400_000
const IDS = dayExclude.ids.map((x) => x.id)

/** An attribution line that names a wording or a narration outside the two Sahihs (HadeethEnc's own words). */
const NOT_SAHIHAYN_WORDING =
  /خلق أفعال العباد|الأدب المفرد|لفظ الترمذي|لفظ أبي داود|لفظ النسائي|لفظ أحمد|أحمد والدارمي|مختصرا والنسائي|مختصرًا والنسائي|رواه الخرائطي|يخالف ما في صحيح|ذكره بالمعنى/

describe('the hadith of the day: the two Sahihs’ wording only (0072-add155 §4.1)', () => {
  it('nine ids by their wording, seven by their moved or removed HadeethEnc page (0072-add157 §5.2), each with its reason, and as many seqs in hadith-day.json, none of them a long one', () => {
    expect(IDS).toHaveLength(16)
    expect(dayExclude.ids.filter((x) => 'moved_to' in x).map((x) => x.id)).toEqual(['3314', '3394', '5324', '5327', '5356', '11217', '66363'])
    expect(new Set(IDS).size).toBe(IDS.length)
    for (const x of dayExclude.ids) expect(x.why.length, x.id).toBeGreaterThan(10)
    expect(cfg.exclude_seq).toHaveLength(IDS.length)
    for (const s of cfg.exclude_seq) {
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThan(N)
    }
  })

  it('a whole cycle of days never lands on an excluded or a long seq, and no two days running share one', () => {
    const skip = new Set([...cfg.exclude_seq, ...cfg.long_seq])
    const start = Date.parse('2026-11-06T09:00:00Z')
    let prev = -1
    for (let d = 0; d < N + 3; d++) {
      const s = daySeq(start + d * DAY)
      expect(skip.has(s), `day ${d}: seq ${s}`).toBe(false)
      expect(s, `day ${d}`).not.toBe(prev)
      prev = s
    }
  })

  it('dayEligible refuses the excluded ids even with every other condition met', () => {
    const row = (id: string) => ({ id, tier: '1', grade: 'صحيح', mawquf: false, categories: JSON.stringify(['301']) })
    for (const id of IDS) expect(dayEligible(row(id)), id).toBe(false)
    expect(dayEligible(row('5475'))).toBe(true)
  })

  it.runIf(fs.existsSync(DAY_SQL))('the seqs are those hadith-day.sql gives the ids', () => {
    const sql = fs.readFileSync(DAY_SQL, 'utf8')
    const seq = new Map([...sql.matchAll(/WHEN '(\d+)' THEN (\d+)/g)].map((m) => [m[1], Number(m[2])]))
    expect([...IDS].map((id) => seq.get(id)).sort((a, b) => a! - b!)).toEqual(cfg.exclude_seq)
  })

  it.runIf(fs.existsSync(DAY_SQL) && fs.existsSync(HADITH))('every day hadith whose attribution names another wording is excluded', async () => {
    const sql = fs.readFileSync(DAY_SQL, 'utf8')
    const pool = new Set([...sql.matchAll(/WHEN '(\d+)' THEN \d+/g)].map((m) => m[1]))
    const flagged: string[] = []
    for await (const line of readline.createInterface({ input: fs.createReadStream(HADITH) })) {
      if (!line.includes('"lang":"ar"') && !line.includes('"lang": "ar"')) continue
      const r = JSON.parse(line) as { id: string; lang: string; attribution?: string }
      if (r.lang === 'ar' && pool.has(r.id) && NOT_SAHIHAYN_WORDING.test(r.attribution ?? '')) flagged.push(r.id)
    }
    expect(flagged.length).toBeGreaterThan(0)
    for (const id of flagged) expect(IDS, id).toContain(id)
  }, 120_000)
})
