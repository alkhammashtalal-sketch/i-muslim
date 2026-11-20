// The any-language layer's static packs and their one-time warm-up (add-on 0072-add210 §1, decision 143 (1) and (3);
// worker/src/anylang/pack.ts, warm.ts; web/src/anylang/pack-client.ts, pack-store.ts). On a D1 of node:sqlite with the
// models stubbed (no model is called, nothing paid): the pack's format and its route, read by key; the app's loader, and
// that the app takes the pack before any on-demand route; the warm-up's cap and budget checks, its resume, and that no
// ayah's or hadith's own text ever reaches a model.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import cfg from '../src/config/anylang.json'
import limits from '../src/config/limits.json'
import rich from '../src/config/anylang-rich.json'
import salaf from '../../data/salaf-daily.json'
import { LISTED_WORLD, supportOf } from '../../shared/world-langs'
import { handleAdmin } from '../src/admin'
import { handleAnylang } from '../src/anylang/routes'
import { chunksOf, PACK_FORMAT, richMasked, sealPack, SHORT_ITEMS, type ShortItem } from '../src/anylang/pack'
import { contentUnit, handleWarm, meteredDb, sacredFree, uiUnit, warmCaller, warmReport, type Meter } from '../src/anylang/warm'
import { LIFE_SCOPE, record, warmRefusal, WARM_SCOPE } from '../src/anylang/spend'
import { UI_PARTS, UI_ROWS, UI_VERSION } from '../src/anylang/ui'
import { maskArabic, unmaskArabic } from '../src/anylang/text'
import type { Reader, Run } from '../src/anylang/rich'
import { applyPack, fetchPack, fetchWorld, parsePack, RECHECK_MS, type LangPack } from '../../web/src/anylang/pack-client'
import { keptPack, packRich, packSalaf } from '../../web/src/anylang/pack-store'
import { readStored } from '../../web/src/anylang/ui-pack'
import { askText, keptText } from '../../web/src/anylang/text-client'
import { askRich, keptRich } from '../../web/src/anylang/rich-client'
import { cacheStorage } from '../../web/src/storage/device'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANG = LISTED_WORLD.find((l) => l.script === 'Latn')!.code
const riyadhDay = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
const riyadhMonth = () => riyadhDay().slice(0, 7)

// ---- a D1 of node:sqlite with the usage tables and migrations 0019, 0020 and 0021; every statement's SQL recorded
function envFor(opts: { noPacks?: boolean; noLayer?: boolean } = {}) {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE usage_daily (day TEXT, ip_hash TEXT, count INTEGER, PRIMARY KEY (day, ip_hash)); CREATE TABLE usage_monthly (month TEXT PRIMARY KEY, llm_calls INTEGER, tokens_in INTEGER, tokens_out INTEGER);')
  if (!opts.noLayer) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0019_anylang.sql'), 'utf8'))
  if (!opts.noPacks) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0020_anylang_packs.sql'), 'utf8'))
  if (!opts.noPacks) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0021_anylang_cap.sql'), 'utf8'))
  const sql: string[] = []
  const d1 = new SqliteD1(db)
  const prepare = d1.prepare.bind(d1)
  d1.prepare = (q: string) => {
    sql.push(q)
    return prepare(q)
  }
  const prompts: { model: string; text: string }[] = []
  const ai = {
    run: async (model: string, input: Record<string, unknown>) => {
      const text = JSON.stringify(input)
      prompts.push({ model, text })
      return stub(model, input)
    },
  }
  const env = { DB: d1, AI: ai, IP_SALT: 'salt', ADMIN_ENABLED: 'true', ADMIN_TOKEN: 't'.repeat(32) } as unknown as Env
  return { env, db, sql, prompts }
}

// ---- the models stubbed by their prompt: each «translation» the English with every word's letters backwards (Latin,
// not English), the reviewer's back-translation its inverse; the reviewer's own English of an Arabic text a fixed
// sentence with the text's slots. `say`: the language the reviewer names.
let say: string | null = null
const numbered = (s: string) => [...s.matchAll(/^\d+\. (.*)$/gm)].map((m) => m[1])
const flip = (s: string) => s.replace(/\{[A-Za-z0-9_]+\}|[A-Za-z]+/g, (w) => (w.startsWith('{') ? w : [...w].reverse().join('')))
const slotsOf = (s: string) => (s.match(/\{[A-Za-z0-9_]+\}/g) ?? []).join(' ')
const REF = 'Reliance on Allah is the sum of faith and the heart rests'
const refOf = (masked: string) => `${REF} ${slotsOf(masked)}`.trim()
const chat = (body: unknown) => ({ choices: [{ message: { content: JSON.stringify(body) } }], usage: { prompt_tokens: 1000, completion_tokens: 1000 } })
const resp = (body: unknown) => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(body) }] }], usage: { input_tokens: 1000, output_tokens: 1000 } })
function stub(model: string, input: Record<string, unknown>) {
  const sys = String(input.instructions ?? ((input.messages as { role: string; content: string }[]) ?? []).find((m) => m.role === 'system')?.content ?? '')
  const user = String(input.input ?? ((input.messages as { role: string; content: string }[]) ?? []).find((m) => m.role === 'user')?.content ?? '')
  const items = numbered(user)
  if (model === cfg.reviewModel && sys.includes('from Arabic into English')) return resp({ items: items.map(refOf) })
  if (model === cfg.reviewModel) return resp({ lang: say ?? LANG, name: 'x', items: items.map(flip) })
  if (sys.includes('from Arabic into')) return chat({ items: items.map((x) => flip(refOf(x))) })
  return chat({ items: items.map((x) => flip(x.replace(/ \(.*\)$/, ''))) })
}
afterEach(() => {
  say = null
})

// ---- human texts read by key, stubbed: a whole ayah's and a hadith's human translation in any language
const reader: Reader = {
  ayah: async (lang, id) => ({ text: `AYAH ${id} in ${lang}`, translator: 'Translator' }),
  hadith: async (lang, id) => ({ text: `HADITH ${id} in ${lang}`, translator: 'HadeethEnc' }),
}
const spentRun = () => ({ usd: 0, calls: 0, tokens_in: 0, tokens_out: 0 })

// some short texts with ayat and hadiths inside: sayings with ﴿…﴾, the names' short meanings and lessons with runs
const SAYINGS = (salaf.cards as { n: number; text: string }[]).filter((c) => /﴿/.test(c.text)).slice(0, 2).map((c): ShortItem => ({ kind: 'salaf', id: String(c.n) }))
const RUNS_OF = (it: ShortItem): Run[] => (it.kind === 'salaf' ? [] : ((rich as unknown as Record<string, Record<string, { runs: Run[] }>>)[it.kind][it.id]?.runs ?? []))
const NAMES = SHORT_ITEMS.filter((it) => it.kind === 'name' && RUNS_OF(it).length).slice(0, 3)
const LESSONS = SHORT_ITEMS.filter((it) => it.kind === 'lesson' && RUNS_OF(it).length).slice(0, 3)
const SAMPLE: ShortItem[] = [...SAYINGS, ...NAMES, ...LESSONS]

describe('the short content (pack.ts SHORT_ITEMS): decision 143 (1), never the long texts', () => {
  it('the salaf sayings, the names’ short meanings, the lessons and the adhkar’s notes; never al-Muyassar, a passage, or the full explanation', () => {
    const kinds = new Set(SHORT_ITEMS.map((x) => x.kind))
    expect([...kinds].sort()).toEqual(['dhikr', 'lesson', 'name', 'salaf'])
    expect(SHORT_ITEMS.filter((x) => x.kind === 'salaf')).toHaveLength(salaf.cards.length)
    for (const x of SHORT_ITEMS.filter((it) => it.kind === 'name')) expect(x.id, x.id).toMatch(/^\d{1,2}\.meaning\.\d{1,2}$/)
    expect(SHORT_ITEMS.filter((x) => x.kind === 'lesson')).toHaveLength(Object.keys(rich.lesson).length)
    expect(SHORT_ITEMS.filter((x) => x.kind === 'dhikr')).toHaveLength(Object.keys(rich.dhikr).length)
    expect(SAYINGS.length && NAMES.length && LESSONS.length).toBeTruthy()
  })
})

describe('the warm-up’s money lines (anylang.json warm, spend.ts warmRefusal): decision 143 (3), add211 §2', () => {
  it('its share of the day never above the layer’s daily cap; its ceiling the layer’s lifetime $35 (its own $25 gone), inside the month’s $50 less the reserve', () => {
    expect(cfg.warm.dailyUsd).toBeGreaterThan(0)
    expect(cfg.warm.dailyUsd).toBeLessThanOrEqual(cfg.dailyBudgetUsd)
    expect('totalUsd' in cfg.warm).toBe(false)
    expect(cfg.lifetimeUsd).toBe(35)
    expect(cfg.lifetimeUsd).toBeLessThanOrEqual(limits.monthlyBudgetUsd - cfg.warm.monthReserveUsd)
    expect(cfg.dailyBudgetUsd).toBe(3)
    expect(limits.monthlyBudgetUsd).toBe(50)
  })
  it('refused at its daily share, at the month’s budget less the reserve, at the layer’s lifetime cap, and before the migration; no model called', async () => {
    const cases: [string, (db: DatabaseSync) => void][] = [
      ['daily_cap', (db) => db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run(riyadhDay(), 'anylang', cfg.warm.dailyUsd)],
      // the month's tokens at the budget less the reserve (limits.json prices: input and output)
      ['monthly_cap', (db) => db.prepare('INSERT INTO usage_monthly (month, llm_calls, tokens_in, tokens_out) VALUES (?, 1, 0, ?)').run(riyadhMonth(), Math.ceil(((limits.monthlyBudgetUsd - cfg.warm.monthReserveUsd) * 1e6) / 1.2))],
      ['lifetime_cap', (db) => db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run('total', LIFE_SCOPE, cfg.lifetimeUsd)],
    ]
    for (const [why, seed] of cases) {
      const { env, db, prompts } = envFor()
      seed(db)
      expect(await warmRefusal(env), why).toBe(why)
      const u = await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))
      expect(u, why).toMatchObject({ did: 'none', refused: why, next: 0, done: false })
      const c = await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, SAMPLE)
      expect(c, why).toMatchObject({ did: 'none', refused: why, next: 0 })
      expect(prompts, why).toHaveLength(0)
      // nothing left held: the next run takes the same part and texts at once
      expect((db.prepare('SELECT count(*) AS n FROM anylang_pending').get() as { n: number }).n, why).toBe(0)
    }
    const old = envFor({ noLayer: true })
    expect(await warmRefusal(old.env)).toBe('no_table')
    // under every line: it goes
    expect(await warmRefusal(envFor().env)).toBeNull()
  })
  it('each call counted as any other (the layer’s day, its alert line unchanged, the month) and under the warm-up’s day and total', async () => {
    const { env, db } = envFor()
    db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run(riyadhDay(), 'anylang', cfg.dailyBudgetUsd * cfg.alertAt - 0.0001)
    const logs: string[] = []
    const log = console.log
    console.log = (s: string) => void logs.push(String(s))
    try {
      await record(env, cfg.translateModel, { in: 10_000, out: 10_000 }, WARM_SCOPE)
      await record(env, cfg.reviewModel, { in: 10_000, out: 10_000 }, WARM_SCOPE)
    } finally {
      console.log = log
    }
    const rows = db.prepare('SELECT day, scope, calls, usd, alerted FROM spend_daily ORDER BY scope, day').all() as { day: string; scope: string; calls: number; usd: number; alerted: string | null }[]
    const layer = rows.find((r) => r.scope === 'anylang')!
    const day = rows.find((r) => r.scope === WARM_SCOPE && r.day === riyadhDay())!
    const total = rows.find((r) => r.scope === WARM_SCOPE && r.day === 'total')!
    expect(layer.calls).toBe(2)
    expect(layer.alerted).toBeTruthy()
    expect(logs.filter((l) => l.includes('"evt":"anylang_spend_alert"'))).toHaveLength(1)
    expect(day.calls).toBe(2)
    expect(total.calls).toBe(2)
    expect(day.alerted).toBeNull()
    expect(total.usd).toBeCloseTo(layer.usd - (cfg.dailyBudgetUsd * cfg.alertAt - 0.0001), 9)
    expect((db.prepare('SELECT llm_calls FROM usage_monthly').get() as { llm_calls: number }).llm_calls).toBe(2)
  })
  it('a call’s rows are written together or not at all: a failed alert line never skips the month; a failed warm-up row leaves no line half counted', async () => {
    const { env, db } = envFor()
    // D1's batch is one transaction; the test adapter's is not, so it is made one here
    const d1 = env.DB as unknown as { batch: (s: { all: () => Promise<unknown> }[]) => Promise<unknown[]> }
    d1.batch = async (stmts) => {
      db.exec('BEGIN')
      try {
        const rs: unknown[] = []
        for (const s of stmts) rs.push(await s.all())
        db.exec('COMMIT')
        return rs
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    }
    const logs: string[] = []
    const log = console.log
    console.log = (s: string) => void logs.push(String(s))
    try {
      // (1) the alert line fails: the day and the month are still counted
      db.exec("CREATE TRIGGER no_alert BEFORE UPDATE OF alerted ON spend_daily BEGIN SELECT RAISE(ABORT, 'alert down'); END;")
      db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run(riyadhDay(), 'anylang', cfg.dailyBudgetUsd * cfg.alertAt)
      await record(env, cfg.translateModel, { in: 1000, out: 1000 }, WARM_SCOPE)
      expect((db.prepare('SELECT llm_calls FROM usage_monthly').get() as { llm_calls: number } | undefined)?.llm_calls).toBe(1)
      expect((db.prepare("SELECT calls FROM spend_daily WHERE day = 'total' AND scope = ?").get(WARM_SCOPE) as { calls: number }).calls).toBe(1)
      db.exec('DROP TRIGGER no_alert')
      // (2) the warm-up's total cannot be written: nothing of this call is counted anywhere, and it is logged
      db.exec(`CREATE TRIGGER no_total BEFORE UPDATE ON spend_daily WHEN NEW.day = 'total' BEGIN SELECT RAISE(ABORT, 'total down'); END;`)
      const before = db.prepare('SELECT day, scope, calls, usd FROM spend_daily ORDER BY day, scope').all()
      await record(env, cfg.translateModel, { in: 1000, out: 1000 }, WARM_SCOPE)
      expect(db.prepare('SELECT day, scope, calls, usd FROM spend_daily ORDER BY day, scope').all()).toEqual(before)
      expect((db.prepare('SELECT llm_calls FROM usage_monthly').get() as { llm_calls: number }).llm_calls).toBe(1)
    } finally {
      console.log = log
    }
    expect(logs.filter((l) => l.includes('"evt":"anylang_spend_record_failed"'))).toHaveLength(2)
  })
})

describe('the warm-up’s units (warm.ts): resumable, idempotent', () => {
  it('the interface: one part a request, kept; a run stopped at the cap goes on where it stopped; nothing made twice', async () => {
    const { env, db, prompts } = envFor()
    const call = () => warmCaller(env, spentRun())
    const a = await uiUnit(env, LANG, 0, call())
    expect(a).toMatchObject({ did: 'ui', part: 0, made: 1, next: 1 })
    const n0 = prompts.length
    expect(n0).toBeGreaterThan(0)
    // the day's share spent: refused at part 1, nothing paid
    db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?) ON CONFLICT(day, scope) DO UPDATE SET usd = excluded.usd').run(riyadhDay(), 'anylang', cfg.warm.dailyUsd)
    expect(await uiUnit(env, LANG, 1, call())).toMatchObject({ did: 'none', refused: 'daily_cap', next: 1 })
    expect(prompts.length).toBe(n0)
    // the next day (the row lowered): a new run from the start skips part 0 and makes part 1
    db.prepare('UPDATE spend_daily SET usd = 0 WHERE scope = ?').run('anylang')
    const b = await uiUnit(env, LANG, 0, call())
    expect(b).toMatchObject({ did: 'ui', part: 1, made: 1, next: 2 })
    const parts = db.prepare('SELECT part FROM anylang_ui WHERE lang = ? AND version = ? ORDER BY part').all(LANG, UI_VERSION) as { part: number }[]
    expect(parts.map((p) => p.part)).toEqual([0, 1])
    // the reviewer names another language: the part is held (six hours, the routes' rule) and skipped by the next run
    say = 'zz'
    expect(await uiUnit(env, LANG, 2, call())).toMatchObject({ did: 'ui', part: 2, made: 0, failed: 1 })
    say = null
    const m = prompts.length
    const c = await uiUnit(env, LANG, 2, call())
    expect(c).toMatchObject({ did: 'ui', part: 3, made: 1, waiting: 1 })
    expect(prompts.length).toBeGreaterThan(m)
  })
  it('the interface: done once every part is kept; then no model is called', async () => {
    const { env, db, prompts } = envFor()
    const ins = db.prepare('INSERT INTO anylang_ui (lang, version, part, strings, stats, created) VALUES (?, ?, ?, ?, ?, ?)')
    for (let p = 0; p < UI_PARTS; p++) ins.run(LANG, UI_VERSION, p, '{}', '{}', 'x')
    expect(await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))).toMatchObject({ did: 'none', done: true, next: UI_PARTS })
    expect(prompts).toHaveLength(0)
  })
  it('the short content: a batch made by method 2 and kept where the routes read it; the reviewer’s English made once for every language', async () => {
    const { env, db, prompts } = envFor()
    const r = await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, SAMPLE)
    expect(r.did).toBe('content')
    expect(r.made).toBe(SAMPLE.length)
    expect(r.done).toBe(true)
    const kept = db.prepare('SELECT kind, id, text FROM anylang_text WHERE lang = ?').all(LANG) as { kind: string; id: string; text: string }[]
    expect(kept).toHaveLength(SAMPLE.length)
    // a saying's ayah back in Arabic between « » (content.ts fillSlots); a rich text kept with its slots (rich.ts)
    const saying = kept.find((k) => k.kind === 'salaf')!
    expect(saying.text).toMatch(/«[^»]*[ء-ي][^»]*»/)
    expect(kept.find((k) => k.kind === 'name')!.text).toMatch(/\{Q1\}/)
    const refs = (db.prepare('SELECT count(*) AS n FROM anylang_ref').get() as { n: number }).n
    expect(refs).toBe(SAMPLE.length)
    // again: nothing to make, no call; another language: the references are not made again
    const n = prompts.length
    expect(await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, SAMPLE)).toMatchObject({ did: 'none', done: true })
    expect(prompts.length).toBe(n)
    const other = LISTED_WORLD.find((l) => l.script === 'Latn' && l.code !== LANG)!.code
    say = other
    await contentUnit(env, other, 0, warmCaller(env, spentRun()), reader, SAMPLE)
    expect(prompts.slice(n).filter((p) => p.text.includes('from Arabic into English'))).toHaveLength(0)
  })
  it('the short content: a batch the models fail is held, and the next run skips it (waiting) without paying again', async () => {
    const { env, prompts } = envFor()
    say = 'zz'
    const r = await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, SAMPLE)
    expect(r).toMatchObject({ did: 'content', made: 0, failed: SAMPLE.length })
    say = null
    const n = prompts.length
    expect(await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, SAMPLE)).toMatchObject({ did: 'none', waiting: SAMPLE.length })
    expect(prompts.length).toBe(n)
  })
})

describe('never an ayah’s or a hadith’s own text to a model (CLAUDE.md §1, §4)', () => {
  // an interface string with a narration's words in Arabic (web/src/lessons/tr/source.json#afd856c1), decision 114
  const AR = /\p{Script=Arabic}/u
  const AFD = UI_ROWS.findIndex((r) => r.k === 'afd856c1')
  it('maskArabic: every Arabic-script segment a slot, put back verbatim; a slot lost or doubled is refused', () => {
    expect(UI_ROWS[AFD].en).toContain('«العلي العظيم»')
    const m = maskArabic(UI_ROWS[AFD].en)
    expect(m).toEqual({ masked: 'Some narrations add: «{AR1}».', segs: ['العلي العظيم'] })
    expect(maskArabic('Type a root in Arabic letters, e.g. ر ح م').segs).toEqual(['ر ح م'])
    expect(maskArabic('the Prophet ﷺ and {topic}, then «عربي» or {code}')).toEqual({ masked: 'the Prophet {AR1} and {topic}, then «{AR2}» or {code}', segs: ['ﷺ', 'عربي'] })
    expect(unmaskArabic('X «{AR1}».', m.segs)).toBe('X «العلي العظيم».')
    expect(unmaskArabic('X «».', m.segs)).toBeNull()
    expect(unmaskArabic('X «{AR1}» {AR1}.', m.segs)).toBeNull()
    expect(unmaskArabic('X «{AR1}» {AR2}.', m.segs)).toBeNull()
    // every interface string with Arabic in it has no Arabic left once masked
    for (const r of UI_ROWS.filter((x) => AR.test(x.en))) expect(maskArabic(r.en).masked, r.k).not.toMatch(AR)
  })
  it('the interface part with afd856c1 (the warm-up and the parts route share makePart): its Arabic reaches no model, and comes back intact', async () => {
    const { env, db, prompts } = envFor()
    const part = Math.floor(AFD / cfg.uiPartSize)
    const u = await uiUnit(env, LANG, part, warmCaller(env, spentRun()))
    expect(u).toMatchObject({ did: 'ui', part, made: 1 })
    expect(prompts.length).toBeGreaterThan(0)
    for (const p of prompts) expect(p.text).not.toMatch(AR)
    // the translate prompt carried the slot in its place
    expect(prompts.some((p) => p.text.includes('Some narrations add: «{AR1}».'))).toBe(true)
    const row = db.prepare('SELECT strings FROM anylang_ui WHERE lang = ? AND version = ? AND part = ?').get(LANG, UI_VERSION, part) as { strings: string }
    const got = (JSON.parse(row.strings) as Record<string, Record<string, string>>)['web/src/lessons/tr/source.json']['afd856c1']
    expect(got).toBe('emoS snoitarran dda: «العلي العظيم».')
  })
  it('a translation that loses the Arabic slot is left out (the English stays), never shown without it', async () => {
    const { env, db } = envFor()
    const part = Math.floor(AFD / cfg.uiPartSize)
    const ai = env.AI as unknown as { run: (m: string, i: Record<string, unknown>) => Promise<unknown> }
    const run = ai.run
    // the translator drops {AR1} from every item that has it, both rounds
    ai.run = async (m, i) => {
      const r = (await run(m, i)) as { choices?: { message: { content: string } }[] }
      if (r.choices) r.choices[0].message.content = r.choices[0].message.content.replace(/\{AR\d+\}/g, '')
      return r
    }
    expect(await uiUnit(env, LANG, part, warmCaller(env, spentRun()))).toMatchObject({ did: 'ui', made: 1 })
    const row = db.prepare('SELECT strings FROM anylang_ui WHERE lang = ? AND part = ?').get(LANG, part) as { strings: string }
    expect((JSON.parse(row.strings) as Record<string, Record<string, string>>)['web/src/lessons/tr/source.json']?.['afd856c1']).toBeUndefined()
  })
  it('the probe’s door (local preview only) refuses an interface item with Arabic in it', async () => {
    const { env, prompts } = envFor()
    // the preview's own shape: the AI alone, no D1 and no assets (decision 220 (ب))
    const penv = { AI: env.AI, ANYLANG_PROBE: 'on', ANYLANG_PROBE_TOKEN: 'p'.repeat(16) } as unknown as Env
    const req = new Request('https://x/api/anylang/probe', { method: 'POST', headers: { 'x-probe-token': 'p'.repeat(16) }, body: JSON.stringify({ task: 'translate-ui', target: { code: LANG, english: 'X', script: 'Latn' }, items: [UI_ROWS[AFD].en] }) })
    const r = await handleAnylang(req, penv, new URL(req.url))
    expect(r?.status).toBe(400)
    expect(prompts).toHaveLength(0)
  })
  it('sacredFree: an ayah’s brackets, or a run’s words left in the text, stop it before any call', () => {
    expect(sacredFree('قال {Q1} أي العبادة', [{ t: 'وما خلقت الجن' }])).toBe(true)
    expect(sacredFree('قال ﴿وما خلقت الجن﴾', [])).toBe(false)
    expect(sacredFree('قال {Q1} ثم قال وما خلقت الجن', [{ t: 'وما خلقت الجن' }])).toBe(false)
  })
  it('a whole warm-up of texts with ayat and hadiths inside: no run’s words and no ayah brackets in any prompt', async () => {
    const { env, prompts } = envFor()
    await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, SAMPLE)
    await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))
    expect(prompts.length).toBeGreaterThan(0)
    const runs = SAMPLE.flatMap(RUNS_OF)
    expect(runs.some((r) => r.k === 'ayah') && runs.some((r) => r.k === 'hadith')).toBe(true)
    // the Arabic as the prompts carry it (JSON-escaped text, so compare on the decoded prompt)
    const all = prompts.map((p) => JSON.parse(p.text) as unknown).map((x) => JSON.stringify(x))
    for (const p of all) {
      expect(p).not.toMatch(/[﴿﴾]/)
      for (const r of runs) expect(p.includes(r.t), r.t).toBe(false)
    }
    // and the sayings' ayat: each ﴿…﴾ of the sample's sayings never sent
    for (const it of SAYINGS) {
      const text = (salaf.cards as { n: number; text: string }[]).find((c) => String(c.n) === it.id)!.text
      for (const m of text.matchAll(/﴿([^﴾]+)﴾/g)) for (const p of all) expect(p.includes(m[1]), m[1]).toBe(false)
    }
  })
  it('the warm-up takes no al-Muyassar, passage or full explanation, and only the three phases', async () => {
    const { env } = envFor()
    const post = (body: unknown) => handleWarm(new Request('https://x.test/api/admin/anylang-warm', { method: 'POST', body: JSON.stringify(body) }), env)
    for (const body of [{ lang: LANG, phase: 'muyassar' }, { lang: LANG, phase: 'passage' }, { lang: 'fr', phase: 'ui' }, { lang: LANG, phase: 'ui', at: -1 }]) expect((await post(body)).status, JSON.stringify(body)).toBe(400)
    expect(SHORT_ITEMS.some((x) => (x.kind as string) === 'muyassar' || (x.kind as string) === 'passage')).toBe(false)
  })
})

describe('the warm-up’s route: admin only, its cost and D1 rows in each answer, the real cost by report', () => {
  const req = (body: unknown, token?: string) => new Request('https://x.test/api/admin/anylang-warm', { method: 'POST', body: JSON.stringify(body), headers: token ? { authorization: `Bearer ${token}` } : {} })
  it('404 unless ADMIN_ENABLED is "true"; 401 without the token', async () => {
    const { env } = envFor()
    expect(await handleAdmin(req({ report: true }, 't'.repeat(32)), { ...env, ADMIN_ENABLED: 'false' } as Env, '/api/admin/anylang-warm')).toBeNull()
    expect((await handleAdmin(req({ report: true }), env, '/api/admin/anylang-warm'))!.status).toBe(401)
    expect((await handleAdmin(req({ report: true }, 'x'.repeat(32)), env, '/api/admin/anylang-warm'))!.status).toBe(401)
  })
  it('one unit: its own cost and D1 rows; the report sums the recorded cost', async () => {
    const { env } = envFor()
    const res = await handleAdmin(req({ lang: LANG, phase: 'ui', at: 0 }, 't'.repeat(32)), env, '/api/admin/anylang-warm')
    const j = (await res!.json()) as { ok: boolean; did: string; cost: { usd: number; calls: number }; d1: Meter }
    expect(j).toMatchObject({ ok: true, did: 'ui' })
    expect(j.cost.usd).toBeGreaterThan(0)
    expect(j.d1.rows_written).toBeGreaterThan(0)
    const rep = (await (await handleAdmin(req({ report: true }, 't'.repeat(32)), env, '/api/admin/anylang-warm'))!.json()) as { total: { usd: number; calls: number } }
    expect(rep.total.calls).toBe(j.cost.calls)
    expect(rep.total.usd).toBeCloseTo(j.cost.usd, 4)
    expect((await warmReport(env)).total.calls).toBe(j.cost.calls)
  })
  it('meteredDb sums the rows read and written of every statement', async () => {
    const { env } = envFor()
    const m: Meter = { rows_read: 0, rows_written: 0 }
    const db = meteredDb(env.DB, m)
    await db.prepare("INSERT INTO anylang_ref (kind, id, hash, en, created) VALUES ('salaf', '1', 'h', 'e', 'c')").run()
    expect(await db.prepare('SELECT en FROM anylang_ref WHERE kind = ? AND id = ?').bind('salaf', '1').first('en')).toBe('e')
    await db.batch([db.prepare('SELECT en FROM anylang_ref WHERE kind = ? AND id = ?').bind('salaf', '1')])
    expect(m.rows_read).toBe(2)
  })
})

// ---- the pack: sealed from what is kept, served by key
async function sealed(opts: { chunk?: number } = {}) {
  const t = envFor()
  await uiUnit(t.env, LANG, 0, warmCaller(t.env, spentRun()))
  await contentUnit(t.env, LANG, 0, warmCaller(t.env, spentRun()), reader, SAMPLE)
  const keep = cfg.warm.packChunkChars
  if (opts.chunk) cfg.warm.packChunkChars = opts.chunk
  try {
    const seal = await sealPack(t.env, LANG, reader, SAMPLE)
    return { ...t, seal }
  } finally {
    cfg.warm.packChunkChars = keep
  }
}
const getPack = async (env: Env, q: string) => {
  const url = new URL(`https://x.test/api/anylang/pack?${q}`)
  const res = (await handleAnylang(new Request(url), env, url))!
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

describe('the pack (pack.ts) and GET /api/anylang/pack', () => {
  it('the format: the interface parts kept, the sayings with their quotes, the rich texts with theirs and their mark', async () => {
    const { env, seal } = await sealed()
    const { status, body } = await getPack(env, `lang=${LANG}`)
    expect(status).toBe(200)
    expect(body).toMatchObject({ v: PACK_FORMAT, lang: LANG, version: seal.version, mark: 'machine', label: 'ترجمة آلية', support: supportOf(LANG) })
    const ui = body.ui as { version: string; parts: number; have: Record<string, unknown> }
    expect(ui).toMatchObject({ version: UI_VERSION, parts: UI_PARTS })
    expect(Object.keys(ui.have)).toEqual(['0'])
    expect(Object.keys((body.text as { salaf: object }).salaf).sort()).toEqual(SAYINGS.map((x) => x.id).sort())
    const r = body.rich as Record<string, Record<string, { tr: string; quotes: { text: string }[]; mark: string }>>
    expect(Object.keys(r.names).sort()).toEqual(NAMES.map((x) => x.id).sort())
    for (const d of [...Object.values(r.names), ...Object.values(r.lessons)]) {
      expect(d.mark).toBe('machine')
      expect(d.tr).not.toMatch(/\{Q\d+\}/)
      for (const q of d.quotes) expect(d.tr).toContain(`«${q.text}»`)
    }
    expect(seal.counts).toMatchObject({ salaf: SAYINGS.length, names: NAMES.length, lessons: LESSONS.length })
    // the app's loader takes it whole
    const p = parsePack(body, LANG)!
    expect(p.version).toBe(seal.version)
    expect(Object.keys(p.rich.lessons)).toHaveLength(LESSONS.length)
  })
  it('read by key: the language’s rows by the primary key’s prefix; «same» from one row; a pack in chunks served whole', async () => {
    const { env, sql, seal } = await sealed({ chunk: 5000 })
    expect(seal.chunks).toBeGreaterThan(1)
    sql.length = 0
    const whole = await getPack(env, `lang=${LANG}`)
    expect(whole.body.version).toBe(seal.version)
    expect(sql).toEqual(['SELECT chunk, chunks, version, body FROM anylang_pack WHERE lang = ? ORDER BY chunk'])
    sql.length = 0
    expect((await getPack(env, `lang=${LANG}&have=${seal.version}`)).body).toEqual({ lang: LANG, status: 'same', version: seal.version })
    expect(sql).toEqual(['SELECT version FROM anylang_pack WHERE lang = ? AND chunk = 0'])
    // an older version kept on the device: the pack again
    expect((await getPack(env, `lang=${LANG}&have=old`)).body.version).toBe(seal.version)
  })
  it('sealed again unchanged: the same version; a shorter pack leaves no chunk of the longer one', async () => {
    const { env, db, seal } = await sealed({ chunk: 5000 })
    const keep = cfg.warm.packChunkChars
    cfg.warm.packChunkChars = 10_000_000
    try {
      const again = await sealPack(env, LANG, reader, SAMPLE)
      expect(again.version).toBe(seal.version)
      expect(again.chunks).toBe(1)
    } finally {
      cfg.warm.packChunkChars = keep
    }
    expect((db.prepare('SELECT count(*) AS n FROM anylang_pack WHERE lang = ?').get(LANG) as { n: number }).n).toBe(1)
  })
  it('none sealed, or before migration 0020: 200 «none» (the app asks the parts); not a listed world language: 400', async () => {
    expect((await getPack(envFor().env, `lang=${LANG}`)).body).toEqual({ lang: LANG, status: 'none' })
    expect((await getPack(envFor({ noPacks: true }).env, `lang=${LANG}`)).body).toEqual({ lang: LANG, status: 'none' })
    expect((await getPack(envFor().env, 'lang=fr')).status).toBe(400)
    expect((await getPack(envFor().env, 'lang=xx')).status).toBe(400)
  })
  it('chunks never split a surrogate pair, and join back to the whole', () => {
    const s = 'ab😀cd😀e'
    for (let n = 1; n <= s.length; n++) {
      const c = chunksOf(s, Math.max(2, n))
      expect(c.join('')).toBe(s)
      for (const x of c) expect(/[\ud800-\udbff]$/.test(x)).toBe(false)
    }
  })
})

// ---- the app's side
function store() {
  const data = new Map<string, string>()
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }
}
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const T = 'web/src/i18n#STRINGS'
function samplePack(over: Partial<LangPack> = {}, parts = 2): LangPack {
  const have: LangPack['ui']['have'] = {}
  for (let p = 0; p < parts; p++) have[String(p)] = { [T]: { [`k${p}`]: `x${p}` } }
  return {
    v: 1,
    lang: 'km',
    version: 'v1',
    mark: 'machine',
    label: 'ترجمة آلية',
    support: 'en',
    ui: { version: 'u1', parts: 2, have },
    text: { salaf: { '46': 'ពាក្យ' } },
    rich: {
      names: { '1.meaning.2': { tr: 'ខ «AYAH» ខ', quotes: [{ kind: 'human', text: 'AYAH', source: 'quran:1:1', translator: 'T', lang: 'km' }], mark: 'machine', label: 'ترجمة آلية' } },
      lessons: {},
      adhkar: {},
    },
    ...over,
  }
}

describe('the app’s loader (web/src/anylang/pack-client.ts)', () => {
  it('parsePack: the shape the Worker seals; another language or format refused; a rich text with a slot left or a bare Arabic quote dropped', () => {
    expect(parsePack(samplePack(), 'km')).not.toBeNull()
    expect(parsePack(samplePack(), 'ne')).toBeNull()
    expect(parsePack({ ...samplePack(), v: 2 }, 'km')).toBeNull()
    expect(parsePack({ ...samplePack(), mark: undefined }, 'km')).toBeNull()
    expect(parsePack({ ...samplePack(), ui: { version: 'u1', parts: 2, have: { '7': {} } } }, 'km')).toBeNull()
    const bad = samplePack({
      rich: {
        names: {
          a: { tr: 'x {Q1}', quotes: [], mark: 'machine', label: 'ترجمة آلية' },
          b: { tr: 'x «ع»', quotes: [{ kind: 'arabic', text: 'ع', source: 'quran:1:1', beside: { text: '', source: '', translator: '', lang: '', whole: true } }], mark: 'machine', label: 'ترجمة آلية' },
        },
        lessons: {},
        adhkar: {},
      },
    })
    expect(Object.keys(parsePack(bad, 'km')!.rich.names)).toEqual([])
  })
  it('the pack before any on-demand route: one download, then only the parts it lacks; a whole pack asks no part', async () => {
    const asked: string[] = []
    const getFor = (pack: LangPack) =>
      (async (url: string) => {
        asked.push(url)
        if (url.includes('/api/anylang/pack')) return reply(pack)
        const n = Number(new URL(url, 'https://x.test').searchParams.get('part'))
        return reply({ lang: 'km', version: 'u1', part: n, parts: 3, status: 'made', strings: { [T]: { [`k${n}`]: `y${n}` } } })
      }) as unknown as typeof fetch
    // a whole pack (its 2 of 2 parts): the pack alone
    const s1 = store()
    let drawn = 0
    await fetchWorld('km', () => false, { get: getFor(samplePack()), s: s1, onDraw: () => drawn++ })
    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain('/api/anylang/pack?lang=km')
    expect(drawn).toBe(1)
    expect(Object.keys(readStored('km', s1)!.parts)).toEqual(['0', '1'])
    // a pack with part 0 of 3: the pack first, then parts 1 and 2 alone
    asked.length = 0
    const s2 = store()
    await fetchWorld('km', () => false, { get: getFor(samplePack({ ui: { version: 'u1', parts: 3, have: { '0': { [T]: { k0: 'x0' } } } } }, 1)), s: s2 })
    expect(asked.map((u) => (u.includes('/pack') ? 'pack' : new URL(u, 'https://x.test').searchParams.get('part')))).toEqual(['pack', '1', '2'])
  })
  it('kept for a week with no request; then asked with the version kept, «same» keeps it', async () => {
    const s = store()
    const asked: string[] = []
    const now = 1_000_000_000_000
    applyPack(samplePack(), s, now)
    const get = (async (url: string) => {
      asked.push(url)
      return reply({ lang: 'km', status: 'same', version: 'v1' })
    }) as unknown as typeof fetch
    expect(await fetchPack('km', { get, s, now: now + 1000 })).toBe('kept')
    expect(asked).toHaveLength(0)
    expect(await fetchPack('km', { get, s, now: now + RECHECK_MS + 1 })).toBe('same')
    expect(asked[0]).toContain('have=v1')
    expect(keptPack('km', s)!.checked).toBe(now + RECHECK_MS + 1)
  })
  it('before the deploy (404), none sealed, offline, or not a pack: nothing kept, nothing thrown', async () => {
    for (const r of [reply({ ok: false, error: 'not_found' }, 404), reply({ lang: 'km', status: 'none' }), reply({ hello: 1 })]) {
      const s = store()
      expect(await fetchPack('km', { get: (async () => r.clone()) as unknown as typeof fetch, s })).toBe('none')
      expect(keptPack('km', s)).toBeNull()
      expect(readStored('km', s)).toBeNull()
    }
    const offline = (async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    expect(await fetchPack('km', { get: offline, s: store() })).toBe('none')
  })
  it('the short content read from the pack before its route: a saying and a rich text shown with no request', async () => {
    const no = (async () => {
      throw new Error('no route may be asked')
    }) as unknown as typeof fetch
    applyPack(samplePack(), cacheStorage, Date.now())
    expect(packSalaf('km', '46')).toBe('ពាក្យ')
    expect(keptText('salaf', '46', 'km')).toBe('ពាក្យ')
    expect(await askText('salaf', '46', 'km', no)).toEqual({ status: 'stored', text: 'ពាក្យ' })
    const s = store()
    applyPack(samplePack(), s, Date.now())
    expect(keptRich('names', '1.meaning.2', 'km', 'en', s)?.tr).toBe('ខ «AYAH» ខ')
    expect((await askRich('names', '1.meaning.2', 'km', 'en', no, s)).status).toBe('stored')
    // another support language: its quotes are not the pack's, so the route is asked (and finds it stored, no model)
    expect(packRich('km', 'names', '1.meaning.2', 'fr', s)).toBeNull()
    expect(keptRich('names', '1.meaning.2', 'km', 'fr', s)).toBeNull()
  })
})

describe('the warm-up’s preview (scripts/anylang/warm-preview.jsonc) and next’s config', () => {
  const strip = (s: string) => s.replace(/^\s*\/\/.*$/gm, '')
  it('the AI and next’s own D1 alone, as worker/wrangler.jsonc env.next binds it; admin routes off until the run turns them on', () => {
    const pv = JSON.parse(strip(fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm-preview.jsonc'), 'utf8'))) as { env: Record<string, Record<string, unknown>> }
    const wr = fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')
    const next = pv.env.next
    expect(Object.keys(pv.env)).toEqual(['next'])
    expect(next.ai).toEqual({ binding: 'AI' })
    const d1 = next.d1_databases as { binding: string; database_name: string; database_id: string }[]
    expect(d1).toHaveLength(1)
    expect(d1[0]).toMatchObject({ binding: 'DB', database_name: 'imuslim-next' })
    expect(wr).toContain(`"database_id": "${d1[0].database_id}"`)
    for (const k of ['vectorize', 'durable_objects', 'assets', 'triggers', 'ratelimits']) expect(next[k], k).toBeUndefined()
    expect((next.vars as Record<string, string>).ADMIN_ENABLED).toBe('false')
    // next's public Worker keeps its admin routes closed: env.next's vars say "false"
    const at = wr.indexOf('"next": {')
    const vars = wr.slice(wr.indexOf('"vars":', at)).split('\n')[0]
    expect(at).toBeGreaterThan(0)
    expect(vars).toContain('"ADMIN_ENABLED": "false"')
  })
  it('the driver talks to the local preview alone, and its runner applies no migration', () => {
    const drv = fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm.ts'), 'utf8')
    expect(drv).toContain('http:\\/\\/127\\.0\\.0\\.1')
    const sh = fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm-next.sh'), 'utf8')
    expect(sh).not.toMatch(/migrations apply/)
    expect(sh).not.toMatch(/npx wrangler/)
  })
  it('richMasked: a name’s short meaning with an ayah inside is slotted, its words gone', () => {
    const it = NAMES[0]
    const m = richMasked('name', it.id)!
    expect(m.masked).toMatch(/\{Q1\}/)
    for (const r of RUNS_OF(it)) expect(m.masked.includes(r.t)).toBe(false)
  })
})
