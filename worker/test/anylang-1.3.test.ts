// The any-language layer (add-on 0072-add179 §1, add-on 0072-add181): the world list, method 2's checks, the routes on a
// D1 of node:sqlite with the models stubbed (no model is called), the caps, and the probe closed everywhere but its
// preview. The model quality test itself runs against the models (scripts/anylang/quality-test.ts), not here.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { LANG_REGISTRY } from '../../shared/langs'
import { isWorldLang, LISTED_WORLD, PAID_WORLD, WORLD_LANGS as APP_LANGS, scriptShare, supportOf, tierOf, type WorldLangFull } from '../../shared/world-langs'
import full from '../../shared/world-langs.json'
import appFile from '../../shared/world-langs-app.json'
import { WORLD_NAMES } from '../../shared/world-names'

const WORLD_LANGS = full.langs as readonly WorldLangFull[]
import served from '../../data/served-langs.json'
import cfg from '../src/config/anylang.json'
import source from '../src/config/anylang-ui-source.json'
import { checkItem, chrf, placeholders } from '../src/anylang/text'
import { itemsOf, sameLang, BASE_TERMS } from '../src/anylang/prompts'
import { inputFor, jsonIn, replyText, replyUsage } from '../src/anylang/models'
import { handleAnylang } from '../src/anylang/routes'
import { carriesAyah, fillSlots, withSlots } from '../src/anylang/content'
import { termsKept } from '../src/anylang/method2'
import { UI_PARTS, partRows } from '../src/anylang/ui'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SERVED = new Set(served.langs.map((l) => l.code))

describe('the world list (shared/world-langs.json)', () => {
  it('the 32 first, «مراجَعة», in the registry order, then the others', () => {
    expect(WORLD_LANGS.slice(0, 32).map((l) => l.code)).toEqual(LANG_REGISTRY.map((l) => l.code))
    expect(WORLD_LANGS.slice(0, 32).every((l) => l.tier === 'reviewed' && l.listed)).toBe(true)
    expect(WORLD_LANGS.slice(32).every((l) => l.tier !== 'reviewed')).toBe(true)
  })
  it('real ISO 639 codes only: two or three small letters, no region or script, each once; no Latin-script Uzbek as a language', () => {
    const codes = WORLD_LANGS.map((l) => l.code)
    expect(new Set(codes).size).toBe(codes.length)
    for (const c of codes) expect(c, c).toMatch(/^[a-z]{2,3}$/)
    expect(codes).not.toContain('uzb')
    // the add179 ten-language test's languages are on the list (sw-KE is Swahili, sw)
    for (const c of ['sw', 'wo', 'ti', 'ne', 'km', 'mg', 'kk', 'is', 'qu', 'to']) expect(codes, c).toContain(c)
  })
  it('the tier by the sources: A QuranEnc and HadeethEnc, B QuranEnc alone, C neither', () => {
    for (const l of WORLD_LANGS.slice(32)) {
      const want = l.quranenc && l.hadeethenc ? 'A' : l.quranenc ? 'B' : 'C'
      expect(l.tier, l.code).toBe(want)
    }
    // a code the reader cannot choose reads «أي لغة»; a listed one its own tier
    for (const l of APP_LANGS) expect(tierOf(l.code), l.code).toBe(l.tier)
    expect(tierOf('xx')).toBe('C')
  })
  it('the support language has a human translation of the meanings in the app; the language itself where it has one', () => {
    for (const l of WORLD_LANGS) {
      expect(SERVED.has(l.support), `${l.code} → ${l.support}`).toBe(true)
      if (SERVED.has(l.code)) expect(l.support, l.code).toBe(l.code)
    }
    expect(WORLD_LANGS.find((l) => l.code === 'ti')?.support).toBe('am')
    expect(WORLD_LANGS.find((l) => l.code === 'qu')?.support).toBe('es')
    expect(WORLD_LANGS.find((l) => l.code === 'to')?.support).toBe('en')
    expect(supportOf('xx')).toBe('en')
  })
  it('the direction follows the script; the digits are CLDR’s for the code', () => {
    const RTL = new Set(['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Syrc', 'Adlm', 'Rohg'])
    for (const l of WORLD_LANGS.slice(32)) expect(l.dir, l.code).toBe(RTL.has(l.script) ? 'rtl' : 'ltr')
    expect(WORLD_LANGS.find((l) => l.code === 'ne')?.numbering).toBe('deva')
    expect(WORLD_LANGS.find((l) => l.code === 'my')?.numbering).toBe('mymr')
  })
  it('listed beyond the 32 only when the model quality test passed it, or with the English interface (add216); the app’s file holds the listed ones alone', () => {
    for (const l of WORLD_LANGS.slice(32)) expect(l.listed, l.code).toBe(l.quality?.pass === true || l.englishUi)
    expect(APP_LANGS.map((l) => l.code)).toEqual(WORLD_LANGS.filter((l) => l.listed).map((l) => l.code))
    // the app's file holds what the first screen needs; the names apart (world-names.json), for each language it holds
    expect(appFile.langs.length).toBe(APP_LANGS.length)
    for (const l of WORLD_LANGS.filter((x) => x.listed)) {
      expect(WORLD_NAMES[l.code], l.code).toEqual([l.english, l.ar])
      const a = APP_LANGS.find((x) => x.code === l.code)!
      expect({ tag: a.tag, dir: a.dir, numbering: a.numbering, script: a.script, support: a.support, tier: a.tier, ih: a.islamhouse, eui: a.englishUi }, l.code).toEqual({ tag: l.tag, dir: l.dir, numbering: l.numbering, script: l.script, support: l.support, tier: l.tier, ih: !!l.islamhouse, eui: l.englishUi })
    }
    for (const l of LISTED_WORLD) expect(isWorldLang(l.code)).toBe(true)
    expect(isWorldLang('ar')).toBe(false)
    expect(isWorldLang('en')).toBe(false)
  })
})

describe('method 2’s checks (worker/src/anylang/text.ts)', () => {
  it('chrF: the same text 1, a near one high, another low', () => {
    expect(chrf('Choose your language', 'Choose your language')).toBeCloseTo(1, 5)
    expect(chrf('Choose a language', 'Choose your language')).toBeGreaterThan(0.5)
    expect(chrf('Prayer times', 'Report a mistake')).toBeLessThan(0.3)
  })
  it('placeholders kept, the script, no Arabic inside, not the English left', () => {
    expect(placeholders('{n} minutes until {city}')).toEqual(['{city}', '{n}'])
    expect(checkItem('Dakika {n}', { src: '{n} minutes', script: 'Latn', lang: 'sw' })).toBeNull()
    expect(checkItem('Dakika', { src: '{n} minutes', script: 'Latn', lang: 'sw' })).toBe('placeholders')
    expect(checkItem('ជ្រើសរើសភាសា', { src: 'Choose your language', script: 'Khmr', lang: 'km' })).toBeNull()
    expect(checkItem('Choose your language', { src: 'Choose your language', script: 'Khmr', lang: 'km' })).toBe('script')
    expect(checkItem('Saa za sala za kila siku za wiki الله', { src: 'Prayer times', script: 'Latn', lang: 'sw' })).toBe('arabic_inside')
    expect(checkItem('Report a mistake in this translation', { src: 'Report a mistake in this translation', english: 'Report a mistake in this translation', script: 'Latn', lang: 'to' })).toBe('english_left')
    expect(scriptShare('نماز', 'Arab')).toBe(1)
  })
  it('the glossary’s names come back in their form', () => {
    const g = [{ term: 'Allah', form: 'Allah' }, { term: 'Quran', form: 'Kurani' }]
    expect(termsKept('The Quran is from Allah', 'Kurani ni kutoka kwa Allah', g)).toBe(true)
    expect(termsKept('The Quran is from Allah', 'Kitabu ni kutoka kwa Allah', g)).toBe(false)
    expect(BASE_TERMS.length).toBeGreaterThanOrEqual(20)
  })
  it('the reviewer’s language code: the same language under its other codes', () => {
    expect(sameLang('qu', 'quz')).toBe(true)
    expect(sameLang('sw', 'sw-KE')).toBe(true)
    expect(sameLang('ku', 'ckb')).toBe(true)
    expect(sameLang('brh', 'ps')).toBe(false)
    expect(itemsOf({ items: ['1. a', 'b'] }, 2)).toEqual(['a', 'b'])
    expect(itemsOf({ items: ['a'] }, 2)).toBeNull()
  })
  it('both reply shapes of Workers AI and the JSON inside them', () => {
    expect(replyText({ choices: [{ message: { content: '{"items":[]}' } }] })).toBe('{"items":[]}')
    expect(replyText({ output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: '{"a":1}' }] }] })).toBe('{"a":1}')
    expect(replyUsage({ usage: { input_tokens: 5, output_tokens: 7 } })).toEqual({ in: 5, out: 7 })
    expect(jsonIn('```json\n{"x": 2}\n```')).toEqual({ x: 2 })
    expect(inputFor('@cf/openai/gpt-oss-120b', [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }], 10)).toMatchObject({ instructions: 's', input: 'u' })
    expect(inputFor(cfg.translateModel, [{ role: 'user', content: 'u' }], 10)).toMatchObject({ chat_template_kwargs: { thinking: false } })
  })
})

describe('the ayah and the hadith are never translated (content.ts)', () => {
  it('an ayah and a quotation inside an explanation become slots, and come back in Arabic', () => {
    const t = 'قال تعالى: {وما خلقت الجن والإنس إلا ليعبدون} أي: للعبادة. وفي الحديث «الدين النصيحة».'
    const s = withSlots(t, 'muyassar')!
    expect(s.masked).toBe('قال تعالى: {Q1} أي: للعبادة. وفي الحديث {Q2}.')
    expect(fillSlots('He said: {Q1} meaning worship. {Q2}.', s.quotes)).toBe('He said: «وما خلقت الجن والإنس إلا ليعبدون» meaning worship. «الدين النصيحة».')
    // a scholar's own quoted words are his, translated; an ayah inside them is not
    expect(withSlots('قال: «اعمل» ﴿وتبتل إليه﴾', 'salaf')!.masked).toBe('قال: «اعمل» {Q1}')
    // marks that do not pair: nothing is translated
    expect(withSlots('قال «الدين', 'passage')).toBeNull()
  })
  it('a back-translation that carries six words of the ayah’s English meaning is refused', () => {
    const en = 'And I did not create the jinn and mankind except to worship Me.'
    expect(carriesAyah('He says I did not create the jinn and mankind except for worship', en)).toBe(true)
    expect(carriesAyah('The purpose of creation is worship of Allah alone', en)).toBe(false)
  })
})

// A D1 of node:sqlite with the usage tables and migration 0019, and the models stubbed by their prompt.
function envFor(opts: { ai?: (model: string, input: Record<string, unknown>) => unknown; noTable?: boolean; spent?: number } = {}) {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE usage_daily (day TEXT, ip_hash TEXT, count INTEGER, PRIMARY KEY (day, ip_hash)); CREATE TABLE usage_monthly (month TEXT PRIMARY KEY, llm_calls INTEGER, tokens_in INTEGER, tokens_out INTEGER);')
  db.exec('CREATE TABLE passages (id TEXT PRIMARY KEY, text TEXT, text_en TEXT, extra TEXT)')
  if (!opts.noTable) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0019_anylang.sql'), 'utf8'))
  // 0021 ships with 0019 in 1.3: a text's failed attempts are read by its key before any paid call (decision 220 (ج))
  if (!opts.noTable) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0021_anylang_cap.sql'), 'utf8'))
  const calls: string[] = []
  const ai = {
    run: async (model: string, input: Record<string, unknown>) => {
      calls.push(model)
      const r = opts.ai?.(model, input)
      return r ?? { choices: [{ message: { content: '{}' } }], usage: { prompt_tokens: 100, completion_tokens: 100 } }
    },
  }
  const env = { DB: new SqliteD1(db), AI: ai, IP_SALT: 'salt' } as unknown as Env
  if (opts.spent) db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run(new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10), 'anylang', opts.spent)
  return { env, db, calls }
}
const numbered = (s: string) => [...s.matchAll(/^\d+\. (.*)$/gm)].map((m) => m[1])
// Each word's letters backwards, the {slots} kept: the stub's «translation» (Latin letters, not the English), its own
// inverse the stub reviewer's perfect back-translation.
const flip = (s: string) => s.replace(/\{[A-Za-z0-9_]+\}|[A-Za-z]+/g, (w) => (w.startsWith('{') ? w : [...w].reverse().join('')))
/** A stub of both models: the translator flips each item, the reviewer flips it back and names `say`. */
function stubModels(code: string, say = code) {
  return (model: string, input: Record<string, unknown>) => {
    if (model === cfg.translateModel) {
      const user = ((input.messages as { role: string; content: string }[]) ?? []).find((m) => m.role === 'user')!.content
      const items = numbered(user).map((x) => flip(x.replace(/ \(.*\)$/, '')))
      return { choices: [{ message: { content: JSON.stringify({ items }) } }], usage: { prompt_tokens: 1000, completion_tokens: 1500 } }
    }
    const items = numbered(String(input.input)).map(flip)
    return { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ lang: say, name: 'x', items }) }] }], usage: { input_tokens: 1500, output_tokens: 1000 } }
  }
}
const getUi = async (env: Env, q: string) => {
  const url = new URL(`https://x.test/api/anylang/ui?${q}`)
  const res = (await handleAnylang(new Request(url, { headers: { 'cf-connecting-ip': '192.0.2.1' } }), env, url))!
  return { status: res.status, body: (await res.json()) as { status: string; strings: Record<string, Record<string, string>>; parts: number; why?: string } }
}

describe('GET /api/anylang/ui (ui.ts)', () => {
  const lang = PAID_WORLD.find((l) => l.script === 'Latn')?.code
  it('the source: every row a table id, a key and its English; parts of anylang.json uiPartSize', () => {
    expect(source.rows.length).toBeGreaterThan(2000)
    for (const r of source.rows) expect(typeof r.t === 'string' && typeof r.k === 'string' && r.en.trim().length > 0, `${r.t} ${r.k}`).toBe(true)
    expect(UI_PARTS).toBe(Math.ceil(source.rows.length / cfg.uiPartSize))
    expect(partRows(0)[0].t).toBe('web/src/anylang/strings.ts#ANYLANG')
  })
  it('not a listed world language: 400 (the 32 have their own packs)', async () => {
    const { env } = envFor()
    expect((await getUi(env, 'lang=fr&part=0')).status).toBe(400)
    expect((await getUi(env, 'lang=xx&part=0')).status).toBe(400)
  })
  it.runIf(!!lang)('made once by the two models, kept, then read by its key with no model', async () => {
    const { env, calls, db } = envFor({ ai: stubModels(lang!) })
    const first = await getUi(env, `lang=${lang}&part=0`)
    expect(first.body.status).toBe('made')
    const n = calls.length
    expect(calls).toContain(cfg.reviewModel)
    const again = await getUi(env, `lang=${lang}&part=0`)
    expect(again.body.status).toBe('stored')
    expect(again.body.strings).toEqual(first.body.strings)
    expect(calls.length).toBe(n)
    const spend = db.prepare('SELECT usd, calls FROM spend_daily').get() as { usd: number; calls: number }
    expect(spend.calls).toBe(n)
    expect(spend.usd).toBeGreaterThan(0)
  })
  it.runIf(!!lang)('the reviewer names another language: nothing kept, the English stays (failed, 200)', async () => {
    const { env } = envFor({ ai: stubModels(lang!, 'zz') })
    const r = await getUi(env, `lang=${lang}&part=1`)
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('failed')
    // and the part waits hours before anyone pays for it again
    expect((await getUi(env, `lang=${lang}&part=1`)).body.status).toBe('pending')
  })
  it.runIf(!!lang)('at the daily cap, or before migration 0019: 200 «capped», no model', async () => {
    const capped = envFor({ ai: stubModels(lang!), spent: cfg.dailyBudgetUsd })
    expect((await getUi(capped.env, `lang=${lang}&part=0`)).body).toMatchObject({ status: 'capped', why: 'daily_cap' })
    expect(capped.calls).toHaveLength(0)
    const old = envFor({ ai: stubModels(lang!), noTable: true })
    const r = await getUi(old.env, `lang=${lang}&part=0`)
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('capped')
    expect(old.calls).toHaveLength(0)
  })
})

const postText = async (env: Env, body: unknown) => {
  const url = new URL('https://x.test/api/anylang/text')
  const res = (await handleAnylang(new Request(url, { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': '192.0.2.1' } }), env, url))!
  return { status: res.status, body: (await res.json()) as { status: string; text?: string } }
}
describe('POST /api/anylang/text (content.ts)', () => {
  const lang = PAID_WORLD.find((l) => l.script === 'Latn')?.code
  it('refuses the ayah and the hadith themselves, any kind but the three, and a code the reader cannot choose', async () => {
    const { env } = envFor()
    for (const body of [{ kind: 'ayah', id: 'quran:2:255', lang }, { kind: 'hadith', id: '4560', lang }, { kind: 'muyassar', id: 'quran:2:255', lang: 'fr' }, { kind: 'salaf', id: 'x', lang }])
      expect((await postText(env, body)).status, JSON.stringify(body)).toBe(400)
  })
  it.runIf(!!lang)('a saying of the salaf made once from its Arabic (the reviewer’s own English its reference), kept, then read by its key', async () => {
    // the stub reviewer gives its «English» of the Arabic as the flipped Arabic-free text the translator also writes
    const ai = (model: string, input: Record<string, unknown>) => {
      const user = String(input.input ?? ((input.messages as { role: string; content: string }[]) ?? []).find((m) => m.role === 'user')?.content ?? '')
      const items = numbered(user)
      if (model === cfg.reviewModel && String(input.instructions ?? '').includes('Arabic into English'))
        return { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ items: items.map(() => 'Reliance on Allah is the sum of faith') }) }] }], usage: { input_tokens: 10, output_tokens: 10 } }
      if (model === cfg.translateModel) return { choices: [{ message: { content: JSON.stringify({ items: items.map(() => flip('Reliance on Allah is the sum of faith')) }) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } }
      return { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ lang, items: items.map(flip) }) }] }], usage: { input_tokens: 10, output_tokens: 10 } }
    }
    const { env, calls } = envFor({ ai })
    const first = await postText(env, { kind: 'salaf', id: '46', lang })
    expect(first.body.status).toBe('made')
    expect(first.body.text).toBe(flip('Reliance on Allah is the sum of faith'))
    const n = calls.length
    const again = await postText(env, { kind: 'salaf', id: '46', lang })
    expect(again.body).toMatchObject({ status: 'stored', text: first.body.text })
    expect(calls.length).toBe(n)
  })
})

describe('the spend alert (spend.ts)', () => {
  it('logged once a day when the day crosses alertAt of the cap', async () => {
    const { record } = await import('../src/anylang/spend')
    const { env, db } = envFor({ spent: cfg.dailyBudgetUsd * cfg.alertAt - 0.0001 })
    const logs: string[] = []
    const log = console.log
    console.log = (s: string) => void logs.push(String(s))
    try {
      await record(env, cfg.translateModel, { in: 10_000, out: 10_000 })
      await record(env, cfg.translateModel, { in: 10_000, out: 10_000 })
    } finally {
      console.log = log
    }
    expect(logs.filter((l) => l.includes('anylang_spend_alert'))).toHaveLength(1)
    expect((db.prepare('SELECT alerted FROM spend_daily').get() as { alerted: string | null }).alerted).toBeTruthy()
  })
})

describe('the probe (probe.ts): its preview alone', () => {
  it('closed without ANYLANG_PROBE and its token: a 404 like any unknown path', async () => {
    const { env } = envFor()
    const url = new URL('https://x.test/api/anylang/probe')
    expect(await handleAnylang(new Request(url, { method: 'POST', body: '{}' }), env, url)).toBeNull()
  })
  it('no wrangler environment sets it; its preview config binds the AI alone, on env v11', () => {
    const wr = fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')
    expect(wr).not.toMatch(/ANYLANG_PROBE/)
    const pv = fs.readFileSync(path.join(ROOT, 'scripts/anylang/probe-preview.jsonc'), 'utf8')
    expect(pv).toMatch(/"v11"/)
    expect(pv).not.toMatch(/d1_databases|vectorize|durable_objects|"next"/)
  })
})
