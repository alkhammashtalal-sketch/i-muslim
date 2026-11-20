// The any-language layer's lifetime cap of $35 and its order of spending (add-on 0072-add211 §2 as corrected by add212
// §1; worker/src/anylang/spend.ts, warm.ts, ref.ts, ui.ts; migration 0021). On a D1 of node:sqlite with the models
// stubbed (no model is called, nothing paid):
//   - one lifetime total for the warm-up and every on-demand route, and no model call once it reaches $35, in the
//     warm-up and in each route (ui, text, names, lessons, adhkar), which then answer as at the daily cap;
//   - the order switch (anylang.json onDemandLong): the long texts wait for the warm-up's phases 1 and 2;
//   - the daily $3 and the monthly $50 still working, and «اسأل» untouched by the lifetime cap;
//   - nothing translated paid for twice: the interface's strings across versions, the reviewer's reference across
//     languages and between the warm-up and the routes, the glossary once a language;
//   - the report: the lifetime total and what is uncovered, by language and by phase.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import cfg from '../src/config/anylang.json'
import limits from '../src/config/limits.json'
import rich from '../src/config/anylang-rich.json'
import { LISTED_WORLD } from '../../shared/world-langs'
import { handleAnylang } from '../src/anylang/routes'
import { SHORT_ITEMS, type ShortItem } from '../src/anylang/pack'
import { contentUnit, handleWarm, markPassed, phaseWhole, prepare, uiUnit, warmCaller, warmReport, warmUnit } from '../src/anylang/warm'
import { isLongText, LIFE_SCOPE, lifetimeReached, paidCall, record, refusal, warmRefusal, warmShortDone, WARM_SCOPE } from '../src/anylang/spend'
import { richSource, type Reader } from '../src/anylang/rich'
import { UI_PARTS, UI_ROWS, UI_VERSION, partRows } from '../src/anylang/ui'
import { reviewExplanation } from '../src/explain'
import { newCallRefusal, overBudget } from '../src/limits'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANG = 'ceb'
const riyadhDay = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
const riyadhMonth = () => riyadhDay().slice(0, 7)
const mig = (f: string) => fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8')

// ---- the models stubbed by their prompt (as anylang-packs-1.3.test.ts): a «translation» is each word's letters
// backwards, the reviewer's back-translation its inverse and names `say`; the reviewer's own English of an Arabic text a
// fixed sentence with the text's slots. Each call 1,000 tokens in and out.
let say: string = LANG
afterEach(() => {
  say = LANG
  cfg.onDemandLong = 'after_warm'
})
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
  if (model === cfg.reviewModel) return resp({ lang: say, name: 'x', items: items.map(flip) })
  if (sys.includes('from Arabic into')) return chat({ items: items.map((x) => flip(refOf(x))) })
  return chat({ items: items.map((x) => flip(x.replace(/ \(.*\)$/, ''))) })
}

// ---- a D1 with the tables the routes read, migrations 0019, 0020 and 0021, and the human texts the quotes need
function envFor(opts: { noCap?: boolean } = {}) {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE usage_daily (day TEXT, ip_hash TEXT, count INTEGER, PRIMARY KEY (day, ip_hash)); CREATE TABLE usage_monthly (month TEXT PRIMARY KEY, llm_calls INTEGER, tokens_in INTEGER, tokens_out INTEGER);')
  db.exec('CREATE TABLE passages (id TEXT PRIMARY KEY, text TEXT, text_en TEXT, extra TEXT)')
  db.exec(mig('0005_ayah_translations.sql'))
  db.exec('CREATE TABLE hadiths (id TEXT NOT NULL, lang TEXT NOT NULL, text TEXT NOT NULL, PRIMARY KEY (id, lang))')
  db.exec(mig('0019_anylang.sql'))
  db.exec(mig('0020_anylang_packs.sql'))
  if (!opts.noCap) db.exec(mig('0021_anylang_cap.sql'))
  const ins = db.prepare('INSERT INTO passages (id, text, text_en, extra) VALUES (?, ?, ?, ?)')
  ins.run('quran:1:1', 'بسم الله الرحمن الرحيم', 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', JSON.stringify({ muyassar: 'سورة الفاتحة سميت هذه السورة بالفاتحة لأنه يفتتح بها القرآن العظيم' }))
  ins.run('quran:7:180', 'ولله الأسماء الحسنى فادعوه بها', 'And to Allah belong the best names, so invoke Him by them.', '{}')
  ins.run('aqeedah:usul:001', 'اعلم رحمك الله أنه يجب علينا تعلم أربع مسائل', null, '{}')
  db.prepare('INSERT INTO hadiths (id, lang, text) VALUES (?, ?, ?)').run('3059', 'en', 'Pray as you have seen me praying.')
  db.prepare('INSERT INTO hadiths (id, lang, text) VALUES (?, ?, ?)').run('65104', 'en', 'The Prophet used to say between the two prostrations: My Lord, forgive me; my Lord, forgive me.')
  const prompts: { model: string; text: string }[] = []
  const ai = {
    run: async (model: string, input: Record<string, unknown>) => {
      prompts.push({ model, text: JSON.stringify(input) })
      return stub(model, input)
    },
  }
  const env = { DB: new SqliteD1(db), AI: ai, IP_SALT: 'salt' } as unknown as Env
  return { env, db, prompts }
}
const lifeRow = (db: DatabaseSync) => db.prepare('SELECT usd, calls FROM spend_daily WHERE day = ? AND scope = ?').get('total', LIFE_SCOPE) as { usd: number; calls: number } | undefined
const setLife = (db: DatabaseSync, usd: number) =>
  db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?) ON CONFLICT(day, scope) DO UPDATE SET usd = excluded.usd').run('total', LIFE_SCOPE, usd)
const setShortDone = (db: DatabaseSync) => db.prepare("INSERT OR IGNORE INTO anylang_warm_done (lang, phase, at) VALUES ('*', 'short', 'x')").run()
const setUiDone = (db: DatabaseSync) => db.prepare("INSERT OR IGNORE INTO anylang_warm_done (lang, phase, at) VALUES ('*', 'ui', 'x')").run()
const reqHead = { 'cf-connecting-ip': '192.0.2.1' }
const ask = async (env: Env, route: string, body?: unknown, q = '') => {
  const url = new URL(`https://x.test/api/anylang/${route}${q}`)
  const init: RequestInit = body === undefined ? { headers: reqHead } : { method: 'POST', body: JSON.stringify(body), headers: reqHead }
  const res = (await handleAnylang(new Request(url, init), env, url))!
  return { status: res.status, body: (await res.json()) as { status: string; why?: string; text?: string; tr?: string; strings?: Record<string, Record<string, string>> } }
}
const reader: Reader = {
  ayah: async (lang, id) => ({ text: `AYAH ${id} in ${lang}`, translator: 'Translator' }),
  hadith: async (lang, id) => ({ text: `HADITH ${id} in ${lang}`, translator: 'HadeethEnc' }),
}
const spentRun = () => ({ usd: 0, calls: 0, tokens_in: 0, tokens_out: 0 })

// one request of each on-demand route: [route, body or query, a long text?]
const SHORT_NAME = Object.entries(rich.name as Record<string, { runs: unknown[] }>).find(([id, e]) => /^\d{1,2}\.meaning\.\d{1,2}$/.test(id) && !e.runs.length && richSource('name', id))![0]
const LESSON = 'binbaz:21090:135-343'
const ROUTES: { name: string; route: string; body?: unknown; q?: string; long: boolean }[] = [
  { name: 'ui', route: 'ui', q: `?lang=${LANG}&part=0`, long: false },
  { name: 'text salaf', route: 'text', body: { kind: 'salaf', id: '46', lang: LANG }, long: false },
  { name: 'text muyassar', route: 'text', body: { kind: 'muyassar', id: 'quran:1:1', lang: LANG }, long: true },
  { name: 'text passage', route: 'text', body: { kind: 'passage', id: 'aqeedah:usul:001', lang: LANG }, long: true },
  { name: 'names short meaning', route: 'names', body: { id: SHORT_NAME, lang: LANG, support: 'en' }, long: false },
  { name: 'names full explanation', route: 'names', body: { id: '1.deep.6', lang: LANG, support: 'en' }, long: true },
  { name: 'lessons', route: 'lessons', body: { id: LESSON, lang: LANG, support: 'en' }, long: false },
  { name: 'adhkar', route: 'adhkar', body: { id: 'mq:crescent-0:note', lang: LANG, support: 'en' }, long: false },
]
const call = (env: Env, r: (typeof ROUTES)[number]) => ask(env, r.route, r.body, r.q)

describe('the lifetime cap (anylang.json lifetimeUsd): add211 §2, add212 §1', () => {
  it('$35, an extra line beside the daily $3 and the monthly $50; the warm-up’s own $25 gone, its $40 monthly line kept; the order «after_warm» by default', () => {
    expect(cfg.lifetimeUsd).toBe(35)
    // decision 220 (أ): refused from $34.50, so the total passes $35 only with more than 50 calls under way at once
    expect(cfg.lifetimeMarginUsd).toBe(0.5)
    expect(cfg.dailyBudgetUsd).toBe(3)
    expect(limits.monthlyBudgetUsd).toBe(50)
    expect(limits.monthlyBudgetUsd - cfg.warm.monthReserveUsd).toBe(40)
    expect('totalUsd' in cfg.warm).toBe(false)
    expect(cfg.onDemandLong).toBe('after_warm')
  })
  it('every route made ready works below the cap: each a model call, each counted in the one lifetime total', async () => {
    const { env, db, prompts } = envFor()
    setShortDone(db)
    for (const r of ROUTES) expect((await call(env, r)).body.status, r.name).toBe('made')
    const life = lifeRow(db)!
    expect(life.calls).toBe(prompts.length)
    expect(life.usd).toBeGreaterThan(0)
    // and the warm-up's calls add to the same total
    const before = life.calls
    await uiUnit(env, LANG, 1, warmCaller(env, spentRun()))
    expect(lifeRow(db)!.calls).toBe(prompts.length)
    expect(lifeRow(db)!.calls).toBeGreaterThan(before)
  })
  it('at $35 every on-demand route answers 200 «capped» (lifetime_cap) with no model call; what is stored is still served', async () => {
    const { env, db, prompts } = envFor()
    setShortDone(db)
    // the salaf saying made and kept first
    expect((await call(env, ROUTES[1])).body.status).toBe('made')
    const n = prompts.length
    setLife(db, cfg.lifetimeUsd)
    for (const r of ROUTES.filter((x) => x !== ROUTES[1])) {
      const got = await call(env, r)
      expect(got.status, r.name).toBe(200)
      expect(got.body, r.name).toMatchObject({ status: 'capped', why: 'lifetime_cap' })
      expect(got.body.tr ?? got.body.text, r.name).toBeUndefined()
    }
    expect((await call(env, ROUTES[1])).body.status).toBe('stored')
    expect(prompts.length).toBe(n)
    // the device counters are not used for a request the cap refuses
    expect(db.prepare('SELECT count(*) AS n FROM usage_daily').get()).toEqual({ n: 2 })
    // nothing held: the keys are free (a later word from Talal would find them at once)
    expect(db.prepare('SELECT count(*) AS n FROM anylang_pending').get()).toEqual({ n: 0 })
  })
  it('refused from $35 less the margin, never above: the last call cannot carry the total past $35', async () => {
    const { env, db } = envFor()
    setLife(db, cfg.lifetimeUsd - cfg.lifetimeMarginUsd)
    expect(await lifetimeReached(env)).toBe(true)
    setLife(db, cfg.lifetimeUsd - cfg.lifetimeMarginUsd - 0.01)
    expect(await lifetimeReached(env)).toBe(false)
    // one call costs far less than the margin (the most one call can cost: maxTokensPart out at the dearer price, and as much in)
    const dearest = Math.max(...Object.values(cfg.prices).map((p) => p.output + p.input))
    expect((cfg.maxTokensPart * dearest) / 1e6).toBeLessThan(cfg.lifetimeMarginUsd)
  })
  it('in the warm-up: refused before each unit (lifetime_cap), no model called, nothing held', async () => {
    const { env, db, prompts } = envFor()
    setLife(db, cfg.lifetimeUsd)
    expect(await warmRefusal(env)).toBe('lifetime_cap')
    expect(await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))).toMatchObject({ did: 'none', refused: 'lifetime_cap' })
    const items = SHORT_ITEMS.filter((it) => it.kind === 'salaf').slice(0, 3)
    expect(await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, items)).toMatchObject({ did: 'none', refused: 'lifetime_cap' })
    expect(prompts).toHaveLength(0)
    expect(db.prepare('SELECT count(*) AS n FROM anylang_pending').get()).toEqual({ n: 0 })
  })
  it('in the warm-up: the cap reached in the middle of a unit stops the very next call (paidCall)', async () => {
    const { env, db, prompts } = envFor()
    // the unit starts under the line; its first call carries the total over it
    setLife(db, cfg.lifetimeUsd - cfg.lifetimeMarginUsd - 0.0001)
    const u = await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))
    expect(u.did).toBe('ui')
    expect(prompts).toHaveLength(1)
    expect(lifeRow(db)!.usd).toBeLessThan(cfg.lifetimeUsd)
    // paidCall itself: no call at the cap
    expect(await paidCall(env, cfg.translateModel, [{ role: 'user', content: 'x' }])).toMatchObject({ ok: false, error: 'lifetime_cap', usage: { in: 0, out: 0 } })
    expect(prompts).toHaveLength(1)
  })
  it('permanent: no statement in the Worker lowers, resets or deletes a spend row', () => {
    const src = fs
      .readdirSync(path.join(ROOT, 'worker/src'), { recursive: true })
      .map(String)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => fs.readFileSync(path.join(ROOT, 'worker/src', f), 'utf8'))
      .join('\n')
    expect(src).not.toMatch(/DELETE\s+FROM\s+spend_daily/i)
    expect(src).not.toMatch(/UPDATE\s+spend_daily\s+SET\s+(?!alerted)/i)
    expect(src).not.toMatch(/INSERT\s+OR\s+REPLACE\s+INTO\s+spend_daily/i)
  })
  it('before the tables (migration 0019 not applied): refused, never a model call', async () => {
    const db = new DatabaseSync(':memory:')
    const env = { DB: new SqliteD1(db), AI: { run: async () => expect.fail('no model may be called') } } as unknown as Env
    expect(await lifetimeReached(env)).toBe(true)
    expect(await paidCall(env, cfg.translateModel, [])).toMatchObject({ ok: false, error: 'lifetime_cap' })
  })
})

describe('the order of spending (anylang.json onDemandLong): phases 1 and 2 first, then the long texts', () => {
  it('isLongText: al-Muyassar, the passages and the names’ full explanation; none of the warm-up’s short texts', () => {
    for (const it of SHORT_ITEMS) expect(isLongText(it.kind, it.id), `${it.kind}:${it.id}`).toBe(false)
    expect(isLongText('muyassar', 'quran:2:255')).toBe(true)
    expect(isLongText('passage', 'aqeedah:usul:001')).toBe(true)
    expect(isLongText('name', '1.deep.6')).toBe(true)
    expect(isLongText('name', '1.easy.0')).toBe(true)
    expect(isLongText('name', '1.meaning.2.basis')).toBe(true)
    expect(isLongText('name', '1.meaning.2')).toBe(false)
    // every name id the route takes is one of the two
    for (const id of Object.keys(rich.name)) expect(isLongText('name', id) !== SHORT_ITEMS.some((x) => x.kind === 'name' && x.id === id), id).toBe(true)
  })
  it('«after_warm», phases not passed: the long texts «capped» (warm_first) with no model call; the short ones and the interface go', async () => {
    const { env, prompts } = envFor()
    for (const r of ROUTES.filter((x) => x.long)) {
      const n = prompts.length
      expect((await call(env, r)).body, r.name).toMatchObject({ status: 'capped', why: 'warm_first' })
      expect(prompts.length, r.name).toBe(n)
    }
    for (const r of ROUTES.filter((x) => !x.long)) expect((await call(env, r)).body.status, r.name).toBe('made')
  })
  it('«after_warm», phases passed for every language: the long texts go', async () => {
    const { env, db } = envFor()
    setShortDone(db)
    for (const r of ROUTES.filter((x) => x.long)) expect((await call(env, r)).body.status, r.name).toBe('made')
  })
  it('«open»: the long texts go at once, within the caps', async () => {
    const { env, db } = envFor()
    cfg.onDemandLong = 'open'
    for (const r of ROUTES.filter((x) => x.long)) expect((await call(env, r)).body.status, r.name).toBe('made')
    // and the lifetime cap still holds them
    setLife(db, cfg.lifetimeUsd)
    expect((await ask(env, 'text', { kind: 'muyassar', id: 'quran:1:1', lang: 'hil' })).body).toMatchObject({ status: 'capped', why: 'lifetime_cap' })
  })
  it('before migration 0021: the long texts wait (the switch’s default); a text whose failures cannot be read is not paid for; the interface goes', async () => {
    const { env, prompts } = envFor({ noCap: true })
    expect((await call(env, ROUTES[2])).body).toMatchObject({ status: 'capped' })
    expect((await call(env, ROUTES[1])).body).toMatchObject({ status: 'capped', why: 'no_table' })
    expect(prompts).toHaveLength(0)
    expect((await call(env, ROUTES[0])).body.status).toBe('made')
  })
  it('the warm-up marks a phase run to its end; the row «*»/«short» only once every listed language has passed both', async () => {
    const { env, db } = envFor()
    // the interface of LANG kept whole: its unit says done, and the phase is marked
    const put = db.prepare('INSERT INTO anylang_ui (lang, version, part, strings, stats, created) VALUES (?, ?, ?, ?, ?, ?)')
    for (let p = 0; p < UI_PARTS; p++) put.run(LANG, UI_VERSION, p, '{}', '{}', 'x')
    expect(await warmUnit(env, LANG, 'ui', 0, warmCaller(env, spentRun()), reader)).toMatchObject({ done: true })
    expect(db.prepare('SELECT phase FROM anylang_warm_done WHERE lang = ?').all(LANG)).toEqual([{ phase: 'ui' }])
    // a refused unit marks nothing
    setLife(db, cfg.lifetimeUsd)
    setUiDone(db)
    const items: ShortItem[] = [{ kind: 'salaf', id: '46' }]
    expect(await warmUnit(env, LANG, 'content', 0, warmCaller(env, spentRun()), reader, items)).toMatchObject({ refused: 'lifetime_cap' })
    expect(db.prepare("SELECT count(*) AS n FROM anylang_warm_done WHERE phase = 'content'").get()).toEqual({ n: 0 })
    setLife(db, 0)
    // every language but the last: not yet
    const codes = LISTED_WORLD.map((l) => l.code)
    for (const c of codes) await markPassed(env, c, 'ui')
    for (const c of codes.slice(0, -1)) await markPassed(env, c, 'content')
    expect(await warmShortDone(env)).toBe(false)
    expect((await refusal(env, new Request('https://x.test', { headers: reqHead }), 'anytext', true))).toBe('warm_first')
    await markPassed(env, codes.at(-1)!, 'content')
    expect(await warmShortDone(env)).toBe(true)
    expect(await refusal(env, new Request('https://x.test', { headers: reqHead }), 'anytext', true)).toBeNull()
  })
})

describe('the daily $3 and the monthly $50 still hold; «اسأل» is not part of the $35', () => {
  it('the routes at the month’s $50 (limits.json): «capped» monthly_cap, no model; the warm-up at its $40 line', async () => {
    const { env, db, prompts } = envFor()
    setShortDone(db)
    db.prepare('INSERT INTO usage_monthly (month, llm_calls, tokens_in, tokens_out) VALUES (?, 1, 0, ?)').run(riyadhMonth(), Math.ceil((limits.monthlyBudgetUsd * 1e6) / 1.2))
    for (const r of ROUTES) expect((await call(env, r)).body, r.name).toMatchObject({ status: 'capped', why: 'monthly_cap' })
    expect(prompts).toHaveLength(0)
    db.prepare('UPDATE usage_monthly SET tokens_out = ?').run(Math.ceil(((limits.monthlyBudgetUsd - cfg.warm.monthReserveUsd) * 1e6) / 1.2))
    expect(await warmRefusal(env)).toBe('monthly_cap')
  })
  it('the routes at the day’s $3: «capped» daily_cap, as before', async () => {
    const { env, db, prompts } = envFor()
    db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run(riyadhDay(), 'anylang', cfg.dailyBudgetUsd)
    expect((await call(env, ROUTES[0])).body).toMatchObject({ status: 'capped', why: 'daily_cap' })
    expect(prompts).toHaveLength(0)
  })
  it('«اسأل»: the lifetime total never refuses it, only the month’s $50 does; it never imports the layer’s money', async () => {
    const { env, db } = envFor()
    setLife(db, cfg.lifetimeUsd + 10)
    const req = new Request('https://x.test/api/ask', { method: 'POST', headers: reqHead })
    expect(await overBudget(env)).toBe(false)
    expect(await newCallRefusal(env, req)).toBeNull()
    db.prepare('INSERT INTO usage_monthly (month, llm_calls, tokens_in, tokens_out) VALUES (?, 1, 0, ?)').run(riyadhMonth(), Math.ceil((limits.monthlyBudgetUsd * 1e6) / 1.2))
    expect(await newCallRefusal(env, req)).toBe('monthly_cap')
    const askSrc = fs.readFileSync(path.join(ROOT, 'worker/src/ask.ts'), 'utf8')
    expect(askSrc).not.toMatch(/from '\.\/anylang\/spend'/)
  })
  it('«اشرح لي بلغتي»’s review: counted in the day and the month as before, not in the lifetime total', async () => {
    const { env, db } = envFor()
    await reviewExplanation(env, 'ewS', LANG, null)
    expect((db.prepare('SELECT calls FROM spend_daily WHERE day = ? AND scope = ?').get(riyadhDay(), 'anylang') as { calls: number }).calls).toBe(1)
    expect(lifeRow(db)).toBeUndefined()
    expect((db.prepare('SELECT llm_calls FROM usage_monthly').get() as { llm_calls: number }).llm_calls).toBe(1)
    // the layer's own calls are counted there
    await record(env, cfg.translateModel, { in: 10, out: 10 })
    expect(lifeRow(db)!.calls).toBe(1)
  })
})

describe('nothing translated is paid for twice (add212 §1)', () => {
  // the strings of part 0 the first request kept, and those it left out (the stub's «translation» of a palindrome such as
  // «Level: {tier}» reads as the English left as it is, so the check refuses it)
  const keptOf = (strings: Record<string, Record<string, string>> | undefined) => partRows(0).filter((r) => strings?.[r.t]?.[r.k] !== undefined)
  const translated = (ps: { model: string; text: string }[]) =>
    ps.filter((p) => p.model === cfg.translateModel && !p.text.includes('You build the glossary')).flatMap((p) => numbered((JSON.parse(p.text) as { messages: { content: string }[] }).messages[1].content))
  it('the interface: a part made again for a new version takes every string kept; only what was never kept goes to a model', async () => {
    const { env, db, prompts } = envFor()
    const first = await ask(env, 'ui', undefined, `?lang=${LANG}&part=0`)
    expect(first.body.status).toBe('made')
    const kept = keptOf(first.body.strings)
    const left = partRows(0).filter((r) => !kept.includes(r))
    expect(kept.length).toBeGreaterThan(50)
    const n = prompts.length
    expect((db.prepare('SELECT count(*) AS n FROM anylang_ui_str WHERE lang = ?').get(LANG) as { n: number }).n).toBe(new Set(kept.map((r) => r.en)).size)
    // a new version of the interface (the part row gone, as a new `version` would leave it): made from the kept strings
    db.prepare('DELETE FROM anylang_ui').run()
    const again = await ask(env, 'ui', undefined, `?lang=${LANG}&part=0`)
    expect(again.body).toMatchObject({ status: 'made', strings: first.body.strings })
    // no kept string sent again; the glossary not made again
    expect(new Set(translated(prompts.slice(n)))).toEqual(new Set(left.map((r) => r.en)))
    expect(prompts.slice(n).filter((p) => p.text.includes('You build the glossary'))).toHaveLength(0)
    const stats = JSON.parse((db.prepare('SELECT stats FROM anylang_ui').get() as { stats: string }).stats) as { reused: number }
    expect(stats.reused).toBe(kept.length)
  })
  it('the interface: only a changed string is paid for; the glossary is made once a language', async () => {
    const { env, db, prompts } = envFor()
    await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))
    await uiUnit(env, LANG, 1, warmCaller(env, spentRun()))
    expect(prompts.filter((p) => p.text.includes('You build the glossary'))).toHaveLength(1)
    // one string of part 0 forgotten (as if its English had changed): the part again pays for that string, and for the
    // strings never kept, alone
    const left = partRows(0).filter((r) => !keptOf(JSON.parse((db.prepare('SELECT strings FROM anylang_ui WHERE part = 0').get() as { strings: string }).strings)).includes(r))
    expect(keptOf(JSON.parse((db.prepare('SELECT strings FROM anylang_ui WHERE part = 0').get() as { strings: string }).strings))).toContain(partRows(0)[0])
    db.prepare('DELETE FROM anylang_ui').run()
    db.prepare('DELETE FROM anylang_ui_str WHERE lang = ? AND en = ?').run(LANG, partRows(0)[0].en)
    const n = prompts.length
    await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))
    const made = prompts.slice(n)
    expect(made.filter((p) => p.text.includes('You build the glossary'))).toHaveLength(0)
    expect(new Set(translated(made))).toEqual(new Set([partRows(0)[0].en, ...left.map((r) => r.en)]))
  })
  it('the reviewer’s reference: made once for a text, read by every other language and by the warm-up', async () => {
    const { env, db, prompts } = envFor()
    setShortDone(db)
    const refs = () => prompts.filter((p) => p.text.includes('from Arabic into English')).length
    expect((await ask(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })).body.status).toBe('made')
    expect(refs()).toBe(1)
    say = 'hil'
    expect((await ask(env, 'names', { id: '1.deep.6', lang: 'hil', support: 'en' })).body.status).toBe('made')
    expect((await ask(env, 'text', { kind: 'muyassar', id: 'quran:1:1', lang: 'hil' })).body.status).toBe('made')
    say = 'ilo'
    expect((await ask(env, 'text', { kind: 'muyassar', id: 'quran:1:1', lang: 'ilo' })).body.status).toBe('made')
    expect(refs()).toBe(2)
    // a short text the warm-up took: its reference is read by the route in another language
    say = LANG
    await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, [{ kind: 'salaf', id: '46' }])
    const r = refs()
    say = 'hil'
    expect((await ask(env, 'text', { kind: 'salaf', id: '46', lang: 'hil' })).body.status).toBe('made')
    expect(refs()).toBe(r)
  })
  it('every route and the warm-up read what is kept before any call: a second request, or a second run, calls nothing', async () => {
    const { env, db, prompts } = envFor()
    setShortDone(db)
    for (const r of ROUTES) expect((await call(env, r)).body.status, r.name).toBe('made')
    const n = prompts.length
    for (const r of ROUTES) expect((await call(env, r)).body.status, r.name).toBe('stored')
    expect(prompts.length).toBe(n)
    // the warm-up over what the routes made: nothing to make
    expect(await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))).toMatchObject({ did: 'ui', part: 1 })
    const m = prompts.length
    const items: ShortItem[] = [{ kind: 'salaf', id: '46' }, { kind: 'name', id: SHORT_NAME }, { kind: 'dhikr', id: 'mq:crescent-0:note' }]
    expect(await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, items)).toMatchObject({ did: 'none', done: true })
    expect(prompts.length).toBe(m)
  })
})

describe('the report (warm.ts warmReport, warm-next.sh --report): the real cost and what is uncovered', () => {
  it('the lifetime total and what remains of the $35; uncovered by phase and by language; where each phase was passed', async () => {
    const { env, db } = envFor()
    await uiUnit(env, LANG, 0, warmCaller(env, spentRun()))
    await contentUnit(env, LANG, 0, warmCaller(env, spentRun()), reader, [{ kind: 'salaf', id: '46' }])
    setShortDone(db)
    expect((await ask(env, 'text', { kind: 'muyassar', id: 'quran:1:1', lang: LANG })).body.status).toBe('made')
    await markPassed(env, LANG, 'ui')
    const rep = await warmReport(env)
    const life = lifeRow(db)!
    expect(rep.lifetime).toMatchObject({ capUsd: 35, calls: life.calls, refused: false })
    expect(rep.lifetime.usd).toBeCloseTo(life.usd, 4)
    expect(rep.lifetime.remainingUsd).toBeCloseTo(35 - life.usd, 4)
    // the warm-up's own share is less than the whole: the route's call is in the lifetime total alone
    expect(rep.total.calls).toBeLessThan(life.calls)
    const mine = rep.uncovered.byLang.find((x) => x.lang === LANG)!
    expect(mine.ui.partsMissing).toBe(UI_PARTS - 1)
    const ok = (JSON.parse((db.prepare('SELECT stats FROM anylang_ui WHERE lang = ? AND part = 0').get(LANG) as { stats: string }).stats) as { ok: number }).ok
    expect(mine.ui.stringsMissing).toBe(UI_ROWS.length - ok)
    expect(mine.short).toMatchObject({ missing: SHORT_ITEMS.length - 1, of: SHORT_ITEMS.length, have: { salaf: 1, names: 0, lessons: 0, adhkar: 0 } })
    expect(mine.long.have).toEqual({ muyassar: 1, passage: 0, names: 0 })
    expect(mine.passed.ui).toBeTruthy()
    expect(mine.passed.content).toBeNull()
    expect(rep.uncovered.byLang).toHaveLength(LISTED_WORLD.length)
    expect(rep.uncovered.byPhase.ui.partsMissing).toBe(LISTED_WORLD.length * UI_PARTS - 1)
    expect(rep.uncovered.byPhase.short.textsMissing).toBe(LISTED_WORLD.length * SHORT_ITEMS.length - 1)
    expect(rep.order).toMatchObject({ onDemandLong: 'after_warm', phases1and2Passed: 'x' })
    // at the cap the report says so
    setLife(db, cfg.lifetimeUsd)
    expect((await warmReport(env)).lifetime).toMatchObject({ refused: true, remainingUsd: 0 })
  })
  it('the driver names the lifetime refusal and prints the lifetime total and the uncovered phases', () => {
    const drv = fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm.ts'), 'utf8')
    expect(drv).toContain('lifetime_cap:')
    expect(drv).not.toMatch(/warm_total|totalUsd/)
    expect(drv).toContain('realCostSoFar: (report as Record<string, unknown>).lifetime')
    expect(drv).toContain('byPhase')
    const sh = fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm-next.sh'), 'utf8')
    expect(sh).toContain('0021_anylang_cap')
  })
})

// every call in this file was the stub's: the warm-up's scope is part of the lifetime total, never apart from it
describe('one total, one place', () => {
  it('a warm-up call is in the warm-up’s total and in the lifetime total; a route’s call in the lifetime total alone', async () => {
    const { env, db } = envFor()
    await record(env, cfg.translateModel, { in: 1000, out: 1000 }, WARM_SCOPE)
    await record(env, cfg.reviewModel, { in: 1000, out: 1000 })
    const warm = db.prepare('SELECT calls, usd FROM spend_daily WHERE day = ? AND scope = ?').get('total', WARM_SCOPE) as { calls: number; usd: number }
    expect(warm.calls).toBe(1)
    expect(lifeRow(db)!.calls).toBe(2)
    expect(lifeRow(db)!.usd).toBeGreaterThan(warm.usd)
  })
})

// The independent review of d77d2d9c4 (decision 219 (ج)): what it found, held here.
describe('review: a phase is passed only when it is whole, and no paid call escapes the total', () => {
  it('the interface: a part the models failed, or one another request holds, leaves the phase unmarked; marked once every part is kept', async () => {
    const { env, db } = envFor()
    const put = db.prepare('INSERT INTO anylang_ui (lang, version, part, strings, stats, created) VALUES (?, ?, ?, ?, ?, ?)')
    for (let p = 0; p < UI_PARTS - 1; p++) put.run(LANG, UI_VERSION, p, '{}', '{}', 'x')
    // the last part fails (the reviewer names another language): the walk reaches its end, but the phase is not whole
    say = 'xx'
    expect(await warmUnit(env, LANG, 'ui', UI_PARTS - 1, warmCaller(env, spentRun()), reader)).toMatchObject({ did: 'ui', made: 0, done: true })
    expect(db.prepare('SELECT phase FROM anylang_warm_done WHERE lang = ?').all(LANG)).toEqual([])
    // the part held by another request (or still held after the failure): skipped as waiting, still not whole
    expect(await warmUnit(env, LANG, 'ui', 0, warmCaller(env, spentRun()), reader)).toMatchObject({ done: true, waiting: 1 })
    expect(db.prepare('SELECT phase FROM anylang_warm_done WHERE lang = ?').all(LANG)).toEqual([])
    // made at last: marked
    say = LANG
    db.prepare('DELETE FROM anylang_pending').run()
    expect(await warmUnit(env, LANG, 'ui', UI_PARTS - 1, warmCaller(env, spentRun()), reader)).toMatchObject({ did: 'ui', made: 1, done: true })
    expect(db.prepare('SELECT phase FROM anylang_warm_done WHERE lang = ?').all(LANG)).toEqual([{ phase: 'ui' }])
  })
  it('the short content: a text the models failed leaves the phase unmarked; a text the language cannot show does not hold it', async () => {
    const { env, db } = envFor()
    // a reader with no human text: a rich text with an ayah or hadith run cannot be shown, so it is not the warm-up's
    const none: Reader = { ayah: async () => null, hadith: async () => null }
    let unshown: ShortItem | undefined
    for (const it of SHORT_ITEMS.filter((x) => x.kind !== 'salaf')) if (!(await prepare(it, LANG, none))) { unshown = it; break }
    expect(unshown).toBeTruthy()
    const items: ShortItem[] = [{ kind: 'salaf', id: '46' }, unshown!]
    setUiDone(db)
    say = 'xx'
    expect(await warmUnit(env, LANG, 'content', 0, warmCaller(env, spentRun()), none, items)).toMatchObject({ did: 'content', made: 0, done: true, skipped: 1 })
    expect(db.prepare('SELECT phase FROM anylang_warm_done WHERE lang = ?').all(LANG)).toEqual([])
    say = LANG
    db.prepare('DELETE FROM anylang_pending').run()
    expect(await warmUnit(env, LANG, 'content', 0, warmCaller(env, spentRun()), none, items)).toMatchObject({ did: 'content', made: 1, done: true, skipped: 1 })
    expect(db.prepare('SELECT phase FROM anylang_warm_done WHERE lang = ?').all(LANG)).toEqual([{ phase: 'content' }])
  })
  it('a call the Worker stopped waiting for (timeout) is counted at its ceiling: Workers AI may still run and bill it', async () => {
    const { env, db } = envFor()
    const was = cfg.timeoutMs
    cfg.timeoutMs = 20
    try {
      const hung = { ...env, AI: { run: () => new Promise(() => undefined) } } as unknown as Env
      const r = await paidCall(hung, cfg.translateModel, [{ role: 'user', content: 'x'.repeat(400) }])
      expect(r).toMatchObject({ ok: false, error: 'timeout' })
      const life = lifeRow(db)!
      expect(life.calls).toBe(1)
      const price = (cfg.prices as Record<string, { input: number; output: number }>)[cfg.translateModel]
      expect(life.usd).toBeGreaterThanOrEqual((cfg.maxTokensPart * price.output) / 1e6)
    } finally {
      cfg.timeoutMs = was
    }
  })
  it('a record that fails once is written again: the total never misses a call for one failed batch', async () => {
    const { env, db } = envFor()
    let fails = 1
    const inner = env.DB
    const flaky = {
      prepare: (q: string) => inner.prepare(q),
      batch: (s: D1PreparedStatement[]) => (fails-- > 0 ? Promise.reject(new Error('D1_ERROR: network')) : inner.batch(s)),
    } as unknown as D1Database
    await record({ ...env, DB: flaky } as Env, cfg.translateModel, { in: 1000, out: 1000 })
    expect(lifeRow(db)?.calls).toBe(1)
  })
})

// Decision 220 (20 Nov 14:55), on the review's points: (أ) the margin, (ب) the probe, (ج) two attempts, (و) the order.
describe('decision 220', () => {
  it('(أ) refused from $34.50', async () => {
    const { env, db } = envFor()
    setLife(db, 34.5)
    expect(await lifetimeReached(env)).toBe(true)
    setLife(db, 34.49)
    expect(await lifetimeReached(env)).toBe(false)
  })
  it('(ب) the probe refuses on a Worker with D1 or static assets (every deployed environment), even with its switch and token', async () => {
    const token = 'p'.repeat(32)
    const runs: string[] = []
    const ai = { run: async (m: string) => (runs.push(m), { choices: [{ message: { content: '{"items":["ok"]}' } }], usage: {} }) }
    const req = () => new Request('https://x.test/api/anylang/probe', { method: 'POST', body: JSON.stringify({ task: 'ping' }), headers: { 'x-probe-token': token } })
    const url = new URL('https://x.test/api/anylang/probe')
    const vars = { AI: ai, ANYLANG_PROBE: 'on', ANYLANG_PROBE_TOKEN: token }
    const { env } = envFor()
    for (const e of [{ ...vars, DB: env.DB }, { ...vars, ASSETS: { fetch: async () => new Response('') } }, { ...vars, DB: env.DB, ASSETS: {} }])
      expect(await handleAnylang(req(), e as unknown as Env, url)).toBeNull()
    expect(runs).toHaveLength(0)
    // its local preview (the AI alone, scripts/anylang/probe-preview.jsonc): open
    const res = await handleAnylang(req(), vars as unknown as Env, url)
    expect(res?.status).toBe(200)
    expect(runs).toHaveLength(1)
    // the signal holds: every environment of the Worker binds D1 and static assets; the preview binds neither
    const wr = fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')
    const envs = 1 + (wr.match(/^    "[a-z0-9]+": \{/gm) ?? []).length
    expect(envs).toBeGreaterThanOrEqual(3)
    expect((wr.match(/"d1_databases"/g) ?? []).length).toBe(envs)
    expect((wr.match(/"assets"/g) ?? []).length).toBe(envs)
    const pv = fs.readFileSync(path.join(ROOT, 'scripts/anylang/probe-preview.jsonc'), 'utf8')
    expect(pv).not.toMatch(/"d1_databases"|"assets"/)
  })
  it('(ج) a text the models fail twice on request is not paid for again: «unavailable», no model, the state by its key', async () => {
    const { env, db, prompts } = envFor()
    setShortDone(db)
    for (const r of [ROUTES[1], ROUTES[2], ROUTES[4], ROUTES[5]]) {
      say = 'xx'
      expect((await call(env, r)).body.status, r.name).toBe('failed')
      db.prepare('DELETE FROM anylang_pending').run() // the six hours gone
      expect((await call(env, r)).body.status, r.name).toBe('failed')
      db.prepare('DELETE FROM anylang_pending').run()
      say = LANG
      const n = prompts.length
      expect((await call(env, r)).body, r.name).toMatchObject({ status: 'unavailable', why: 'failed_twice' })
      expect(prompts.length, r.name).toBe(n)
    }
    expect(db.prepare('SELECT key, n FROM anylang_failed ORDER BY key').all().map((x) => (x as { n: number }).n)).toEqual([2, 2, 2, 2])
  })
  it('(ج) a short text held so is Claude Code’s work: the warm-up skips it, and it does not hold the phase', async () => {
    const { env, db, prompts } = envFor()
    setUiDone(db)
    const items: ShortItem[] = [{ kind: 'salaf', id: '46' }]
    db.prepare('INSERT INTO anylang_failed (key, n, at) VALUES (?, 2, ?)').run(`text:salaf:46:${LANG}`, 'x')
    expect(await warmUnit(env, LANG, 'content', 0, warmCaller(env, spentRun()), reader, items)).toMatchObject({ did: 'none', done: true, skipped: 1 })
    expect(prompts).toHaveLength(0)
    expect(await phaseWhole(env, LANG, 'content', reader, items)).toBe(true)
  })
  it('(و) no short content before the interface is passed in every listed language: refused «ui_first», no model', async () => {
    const { env, db, prompts } = envFor()
    const items: ShortItem[] = [{ kind: 'salaf', id: '46' }]
    expect(await warmUnit(env, LANG, 'content', 0, warmCaller(env, spentRun()), reader, items)).toMatchObject({ did: 'none', refused: 'ui_first' })
    const res = await handleWarm(new Request('https://x.test/api/admin/anylang-warm', { method: 'POST', body: JSON.stringify({ lang: LANG, phase: 'content', at: 0 }) }), env)
    expect(await res.json()).toMatchObject({ ok: true, refused: 'ui_first' })
    expect(prompts).toHaveLength(0)
    // every language's interface passed: the row «*»/«ui» is written, read by its key, and the content goes
    const codes = LISTED_WORLD.map((l) => l.code)
    for (const c of codes.slice(0, -1)) await markPassed(env, c, 'ui')
    expect(db.prepare("SELECT lang FROM anylang_warm_done WHERE lang = '*' AND phase = 'ui'").all()).toEqual([])
    await markPassed(env, codes.at(-1)!, 'ui')
    expect(db.prepare("SELECT lang FROM anylang_warm_done WHERE lang = '*' AND phase = 'ui'").all()).toEqual([{ lang: '*' }])
    expect(await warmUnit(env, LANG, 'content', 0, warmCaller(env, spentRun()), reader, items)).toMatchObject({ did: 'content', made: 1 })
    // and the driver says what to do
    const drv = fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm.ts'), 'utf8')
    expect(drv).toMatch(/ui_first:/)
    const sh = fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm-next.sh'), 'utf8')
    expect(sh).toMatch(/ui_first/)
  })
})
