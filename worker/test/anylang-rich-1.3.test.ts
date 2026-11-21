// The explanations with an ayah or a hadith inside, in a world language on request (decision 143 of 1.3; add-on 0072-add178
// §3.4, §3.5, §3.7; worker/src/anylang/rich.ts): the names, the lessons and the adhkar. On a D1 of node:sqlite with the
// models stubbed (no model is called): the runs stay Arabic and never reach the model, a whole ayah in the reader's human
// translation, the support language's human text beside a kept run, the caps, a stored hit read by its key, and nothing
// shown without its label.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import cfg from '../src/config/anylang.json'
import rich from '../src/config/anylang-rich.json'
import disputed from '../../data/disputed-views.json'
import mawaqif from '../../data/mawaqif.json'
import { handleAnylang } from '../src/anylang/routes'
import { fillRich, fnv, maskRuns, nameArabic, quoteOf, richSource, carriesArabic, MARK, WHOLE_HADITH_MAX, type Reader, type Run } from '../src/anylang/rich'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl')) && fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl'))

describe('config/anylang-rich.json (scripts/anylang/rich-build.mjs)', () => {
  it('FNV-1a as the build writes it', () => {
    expect(fnv('')).toBe('811c9dc5')
    expect(fnv('a')).toBe('e40c292c')
  })
  it('every name unit is the card’s Arabic now (its hash), and every run stands in its text in order', () => {
    const names = rich.name as Record<string, { h: string; runs: Run[] }>
    expect(Object.keys(names).length).toBeGreaterThan(1000)
    for (const [id, e] of Object.entries(names)) {
      const ar = nameArabic(id)
      expect(ar && fnv(ar), id).toBe(e.h)
      expect(maskRuns(ar!, e.runs), id).not.toBeNull()
    }
    for (const kind of ['lesson', 'dhikr'] as const)
      for (const [id, e] of Object.entries(rich[kind] as Record<string, { ar: string; runs: Run[] }>)) expect(maskRuns(e.ar, e.runs), id).not.toBeNull()
  })
  it('the lessons’ views and the adhkar’s notes are today’s texts', () => {
    const lesson = rich.lesson as Record<string, { ar: string }>
    for (const p of disputed.places)
      p.views.forEach((v, i) => {
        expect(lesson[`view:${fnv(p.key)}:${i}:quote`]?.ar).toBe(v.quote)
        expect(lesson[`view:${fnv(p.key)}:${i}:ruling`]?.ar).toBe(v.ruling)
      })
    for (const s of mawaqif.situations)
      s.stages.flatMap((st) => st.items as { note?: string }[]).forEach((it, i) => it.note && expect((rich.dhikr as Record<string, { ar: string }>)[`mq:${s.id}-${i}:note`]?.ar).toBe(it.note))
  })
  it('a name’s runs carry the reviewed human span in en, id and tr where the review passed one', () => {
    const r = (rich.name as Record<string, { runs: Run[] }>)['1.deep.6'].runs[0]
    expect(r).toMatchObject({ t: 'فَادْعُوهُ بِهَا', k: 'ayah', src: 'quran:7:180', whole: false })
    expect(r.spans?.find((x) => x.l === 'en')).toEqual({ l: 'en', text: 'so invoke Him by them', source: 'quran:7:180', translator: 'Sahih International' })
    // id: since add232 §3 the reviewed Indonesian here is QuranEnc indonesian_saadi's sentence (source saadi:7:180), not the ayah's meaning, so the builder leaves it out of this ayah run
    expect(r.spans?.map((x) => x.l)).toEqual(['en', 'tr'])
  })
  it('the lessons’ prophetic words the finder misses are forced, with no source where our data has none', () => {
    const lesson = rich.lesson as Record<string, { runs: Run[] }>
    // compared by canonical order of the vowel marks (the source writes shadda before damma)
    expect(lesson['binbaz:25335:152-416'].runs.map((r) => [r.t.normalize('NFD'), r.src])).toEqual([
      ['صلُّوا كما رأيتُموني أُصلي'.normalize('NFD'), 'hadith:3059'],
      ['ربِّ اغفر لي'.normalize('NFD'), 'hadith:65104'],
    ])
    expect(lesson['view:387c1a9a:1:quote'].runs[0]).toMatchObject({ t: 'يحركها يدعو بها', src: null })
  })
  it.runIf(PROCESSED)('up to date with its sources (the run finder on data/processed)', () => {
    expect(() => execFileSync('node', ['scripts/anylang/rich-build.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' })).not.toThrow()
  })
})

const reader = (ayah: Record<string, string>, hadith: Record<string, string>): Reader => ({
  ayah: async (lang, id) => (ayah[`${lang}|${id}`] ? { text: ayah[`${lang}|${id}`], translator: `T-${lang}` } : null),
  hadith: async (lang, id) => (hadith[`${lang}|${id}`] ? { text: hadith[`${lang}|${id}`], translator: 'HadeethEnc' } : null),
})

describe('the quotes (rich.ts quoteOf): never translated, never without a meaning beside', () => {
  const part: Run = { t: 'فَادْعُوهُ بِهَا', k: 'ayah', src: 'quran:7:180', whole: false, spans: [{ l: 'en', text: 'so invoke Him by them', source: 'quran:7:180', translator: 'Sahih International' }] }
  const whole: Run = { t: 'بسم الله الرحمن الرحيم', k: 'ayah', src: 'quran:1:1', whole: true }
  const hadith: Run = { t: 'ربِّ اغفر لي', k: 'hadith', src: 'hadith:65104', whole: false }
  it('a whole ayah in the reader’s own human translation, inside the sentence', async () => {
    const q = await quoteOf(whole, 'ceb', 'ceb', reader({ 'ceb|quran:1:1': 'Sa ngalan sa Allah' }, {}))
    expect(q).toEqual({ kind: 'human', text: 'Sa ngalan sa Allah', source: 'quran:1:1', translator: 'T-ceb', lang: 'ceb' })
  })
  it('no human translation in the reader’s language: the Arabic stays, the support language’s beside', async () => {
    const q = await quoteOf(whole, 'af', 'fr', reader({ 'fr|quran:1:1': 'Au nom d’Allah' }, {}))
    expect(q).toMatchObject({ kind: 'arabic', text: 'بسم الله الرحمن الرحيم', beside: { text: 'Au nom d’Allah', lang: 'fr', whole: true } })
  })
  it('a part of an ayah: the reviewed span in the support language, else its whole ayah there, else the English span', async () => {
    expect(await quoteOf(part, 'af', 'en', reader({}, {}))).toMatchObject({ kind: 'arabic', text: 'فَادْعُوهُ بِهَا', beside: { text: 'so invoke Him by them', lang: 'en', whole: false } })
    expect(await quoteOf(part, 'mg', 'fr', reader({ 'fr|quran:7:180': 'C’est à Allah …' }, {}))).toMatchObject({ beside: { text: 'C’est à Allah …', lang: 'fr', whole: true } })
    expect(await quoteOf(part, 'mg', 'fr', reader({}, {}))).toMatchObject({ beside: { text: 'so invoke Him by them', lang: 'en' } })
  })
  it('a hadith (decision 135 (ب)): HadeethEnc in the support language, whole only when short, else the English', async () => {
    expect(await quoteOf(hadith, 'mg', 'fr', reader({}, { 'fr|65104': 'Seigneur, pardonne-moi' }))).toMatchObject({ kind: 'arabic', beside: { text: 'Seigneur, pardonne-moi', lang: 'fr', whole: true, translator: 'HadeethEnc' } })
    const long = 'x'.repeat(WHOLE_HADITH_MAX + 1)
    expect(await quoteOf(hadith, 'mg', 'fr', reader({}, { 'fr|65104': long, 'en|65104': 'My Lord, forgive me' }))).toMatchObject({ beside: { text: 'My Lord, forgive me', lang: 'en' } })
  })
  it('nothing to stand beside it, or no source of ours: no quote, so the text is not shown (decision 145)', async () => {
    expect(await quoteOf(hadith, 'mg', 'fr', reader({}, {}))).toBeNull()
    expect(await quoteOf({ t: 'يحركها يدعو بها', k: 'hadith', src: null, whole: false }, 'af', 'en', reader({}, {}))).toBeNull()
  })
  it('slots in, the quotes back between « »; three Arabic words carried over are caught in an Arabic-script language', () => {
    const src = richSource('lesson', 'binbaz:10166:928-950')!
    expect(maskRuns(src.ar, src.runs)).toBe('{Q1}')
    expect(fillRich('Say {Q1}.', [{ kind: 'arabic', text: 'بسم الله', source: 'quran:1:1', beside: { text: 'x', source: 'quran:1:1', translator: 't', lang: 'en', whole: true } }])).toBe('Say «بسم الله».')
    expect(carriesArabic('قال الصواب أنها تبطل {Q1}', 'گفت الصواب أنها تبطل {Q1}')).toBe(true)
    expect(carriesArabic('قال الصواب أنها تبطل {Q1}', 'گفت درست این است {Q1}')).toBe(false)
  })
})

// A D1 of node:sqlite with the tables the routes read, and the models stubbed by their prompt.
// `warmFirst`: the warm-up has not passed phases 1 and 2 (anylang.json onDemandLong holds the long texts, as 1.deep.6);
// by default it has (migration 0021's row «*»/«short»), so the routes' own rules are tested here.
function envFor(opts: { noTable?: boolean; spent?: number; warmFirst?: boolean } = {}) {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE usage_daily (day TEXT, ip_hash TEXT, count INTEGER, PRIMARY KEY (day, ip_hash)); CREATE TABLE usage_monthly (month TEXT PRIMARY KEY, llm_calls INTEGER, tokens_in INTEGER, tokens_out INTEGER);')
  db.exec('CREATE TABLE passages (id TEXT PRIMARY KEY, text TEXT, text_en TEXT, extra TEXT)')
  db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0005_ayah_translations.sql'), 'utf8'))
  db.exec('CREATE TABLE hadiths (id TEXT NOT NULL, lang TEXT NOT NULL, text TEXT NOT NULL, PRIMARY KEY (id, lang))')
  if (!opts.noTable) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0019_anylang.sql'), 'utf8'))
  if (!opts.noTable) db.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations/0021_anylang_cap.sql'), 'utf8'))
  if (!opts.noTable && !opts.warmFirst) db.prepare("INSERT INTO anylang_warm_done (lang, phase, at) VALUES ('*', 'short', 'x')").run()
  db.prepare('INSERT INTO passages (id, text_en) VALUES (?, ?)').run('quran:1:1', 'In the name of Allah, the Entirely Merciful, the Especially Merciful.')
  db.prepare('INSERT INTO passages (id, text_en) VALUES (?, ?)').run('quran:7:180', 'And to Allah belong the best names, so invoke Him by them.')
  db.prepare('INSERT INTO ayah_translations (lang, sura, aya, text, translator) VALUES (?, ?, ?, ?, ?)').run('ceb', 1, 1, 'Sa ngalan sa Allah[1], ang Labing Madagayaon', 'Rowwad (QuranEnc cebuano_rwwad)')
  db.prepare('INSERT INTO hadiths (id, lang, text) VALUES (?, ?, ?)').run('3059', 'en', 'Pray as you have seen me praying.')
  db.prepare('INSERT INTO hadiths (id, lang, text) VALUES (?, ?, ?)').run('65104', 'en', 'The Prophet used to say between the two prostrations: My Lord, forgive me; my Lord, forgive me.')
  if (opts.spent) db.prepare('INSERT INTO spend_daily (day, scope, usd) VALUES (?, ?, ?)').run(new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10), 'anylang', opts.spent)
  const calls: { model: string; prompt: string }[] = []
  const numbered = (s: string) => [...s.matchAll(/^\d+\. (.*)$/gm)].map((m) => m[1])
  const flip = (s: string) => s.replace(/\{[A-Za-z0-9_]+\}|[A-Za-z]+/g, (w) => (w.startsWith('{') ? w : [...w].reverse().join('')))
  // the stub reviewer's English of an Arabic item: a sentence with the item's slots
  const english = (item: string) => ['Allah is the One every need is brought to', ...(item.match(/\{Q\d+\}/g) ?? [])].join(' ')
  const ai = {
    run: async (model: string, input: Record<string, unknown>) => {
      const system = String(input.instructions ?? ((input.messages as { role: string; content: string }[]) ?? []).find((m) => m.role === 'system')?.content ?? '')
      const user = String(input.input ?? ((input.messages as { role: string; content: string }[]) ?? []).find((m) => m.role === 'user')?.content ?? '')
      calls.push({ model, prompt: `${system}\n${user}` })
      const items = numbered(user)
      const usage = { prompt_tokens: 100, completion_tokens: 100, input_tokens: 100, output_tokens: 100 }
      if (model === cfg.reviewModel && system.includes('Arabic into English')) return { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ items: items.map(english) }) }] }], usage }
      if (model === cfg.translateModel) {
        const glossary = system.includes('glossary')
        return { choices: [{ message: { content: JSON.stringify({ items: items.map((x) => (glossary ? flip(x.replace(/ \(.*\)$/, '')) : flip(english(x)))) }) } }], usage }
      }
      return { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ lang: LANG, name: 'x', items: items.map(flip) }) }] }], usage }
    },
  }
  const env = { DB: new SqliteD1(db), AI: ai, IP_SALT: 'salt' } as unknown as Env
  return { env, db, calls }
}
const LANG = 'ceb'
const post = async (env: Env, route: string, body: unknown, ip = '192.0.2.1') => {
  const url = new URL(`https://x.test/api/anylang/${route}`)
  const res = (await handleAnylang(new Request(url, { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': ip } }), env, url))!
  return { status: res.status, body: (await res.json()) as { status: string; tr?: string; quotes?: { kind: string; text: string; beside?: { text: string; lang: string; translator: string } }[]; mark?: string; label?: string; why?: string; support?: string } }
}

/** What every route must do, on one of its ids with a run and one without a source. */
function routeCases(route: 'names' | 'lessons' | 'adhkar', id: string, runText: string | null, bad: string) {
  describe(`POST /api/anylang/${route}`, () => {
    it('400: an id that is not one of ours, a language of the 32 or Arabic, an unknown code', async () => {
      const { env } = envFor()
      for (const body of [{ id: bad, lang: LANG }, { id, lang: 'fr' }, { id, lang: 'ar' }, { id, lang: 'xx' }, { id: 'quran:2:255', lang: LANG }]) expect((await post(env, route, body)).status, JSON.stringify(body)).toBe(400)
    })
    it('made once by the two models with its runs as slots the model never sees; kept; then read by its key with no model', async () => {
      const { env, calls, db } = envFor()
      const first = await post(env, route, { id, lang: LANG, support: 'en' })
      expect(first.body.status).toBe('made')
      expect(calls.map((c) => c.model)).toContain(cfg.reviewModel)
      if (runText) for (const c of calls) expect(c.prompt.includes(runText), `${c.model} saw the run`).toBe(false)
      const kind = { names: 'name', lessons: 'lesson', adhkar: 'dhikr' }[route]
      const row = db.prepare('SELECT text, back, model, reviewer FROM anylang_text WHERE kind = ? AND id = ? AND lang = ?').get(kind, id, LANG) as { text: string; model: string; reviewer: string }
      expect(row).toMatchObject({ model: cfg.translateModel, reviewer: cfg.reviewModel })
      if (runText) expect(row.text).toContain('{Q1}')
      const n = calls.length
      const again = await post(env, route, { id, lang: LANG, support: 'en' })
      expect(again.body).toMatchObject({ status: 'stored', tr: first.body.tr })
      expect(calls.length).toBe(n)
    })
    it('nothing shown without its label: the mark, and beside every kept Arabic run its language and translator', async () => {
      const { env } = envFor()
      const r = (await post(env, route, { id, lang: LANG, support: 'en' })).body
      expect(r.tr).toBeTruthy()
      expect({ mark: r.mark, label: r.label }).toEqual(MARK)
      for (const q of r.quotes ?? []) {
        expect(r.tr).toContain(`«${q.text}»`)
        if (q.kind === 'arabic') expect(q.beside?.text && q.beside.lang && q.beside.translator, q.text).toBeTruthy()
      }
      if (runText) expect(r.tr).toContain(`«${runText}»`)
    })
    it('at the daily cap, or before migration 0019: 200 «capped», no model, nothing shown', async () => {
      const capped = envFor({ spent: cfg.dailyBudgetUsd })
      expect((await post(capped.env, route, { id, lang: LANG })).body).toMatchObject({ status: 'capped', why: 'daily_cap' })
      expect(capped.calls).toHaveLength(0)
      const old = envFor({ noTable: true })
      const r = await post(old.env, route, { id, lang: LANG })
      expect(r.status).toBe(200)
      expect(r.body.status).toBe('capped')
      expect(r.body.tr).toBeUndefined()
      expect(old.calls).toHaveLength(0)
    })
  })
}
routeCases('names', '1.deep.6', 'فَادْعُوهُ بِهَا', '1.deeper.6')
routeCases('lessons', 'binbaz:21090:135-343', richSource('lesson', 'binbaz:21090:135-343')!.runs[0].t, 'binbaz:x')
routeCases('adhkar', 'mq:crescent-0:note', null, 'mq:crescent-0')

describe('the rules each route shares', () => {
  it('a whole ayah in the reader’s human translation (ceb, QuranEnc), its footnote mark out; the support language beside the rest', async () => {
    const { env } = envFor()
    const r = (await post(env, 'lessons', { id: 'binbaz:10166:928-950', lang: LANG })).body
    expect(r.support).toBe('ceb')
    expect(r.quotes?.[0]).toMatchObject({ kind: 'human', text: 'Sa ngalan sa Allah, ang Labing Madagayaon', lang: 'ceb' })
    expect(r.tr).toContain('«Sa ngalan sa Allah, ang Labing Madagayaon»')
  })
  it('a text with a hadith our data has no human text of: unavailable, and no model is paid for it', async () => {
    const { env, calls } = envFor()
    expect((await post(env, 'lessons', { id: 'view:387c1a9a:1:quote', lang: LANG, support: 'en' })).body.status).toBe('unavailable')
    // a run whose only human text is in no language here: the same
    expect((await post(env, 'lessons', { id: 'binbaz:9934:424-620', lang: LANG, support: 'en' })).body.status).toBe('unavailable')
    expect(calls).toHaveLength(0)
  })
  it('the device’s cap: past contentPerDevice new texts in a day, «capped» with device_cap, the stored still read', async () => {
    const { env, db } = envFor()
    const made = await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })
    expect(made.body.status).toBe('made')
    db.prepare('UPDATE usage_daily SET count = ?').run(cfg.contentPerDevice + 1)
    expect((await post(env, 'adhkar', { id: 'mq:crescent-0:note', lang: LANG })).body).toMatchObject({ status: 'capped', why: 'device_cap' })
    expect((await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })).body.status).toBe('stored')
  })
  it('one stored translation serves every support language: the quotes change, the words around them do not', async () => {
    const { env, db } = envFor()
    const en = (await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })).body
    const tr = (await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'tr' })).body
    expect(tr.status).toBe('stored')
    expect(en.quotes?.[0].beside?.text).toBe('so invoke Him by them')
    expect(tr.quotes?.[0].beside).toMatchObject({ text: 'O halde O’na bunlarla dua edin', lang: 'tr' })
    expect(tr.tr!.replace(/«[^»]*»/g, '')).toBe(en.tr!.replace(/«[^»]*»/g, ''))
  })
  it('a stored text whose slots are no longer the text’s is made again', async () => {
    const { env, db } = envFor()
    db.prepare("INSERT INTO anylang_text (kind, id, lang, text, model, reviewer, created) VALUES ('name', '1.deep.6', ?, 'old words with no slot', 'm', 'r', 'x')").run(LANG)
    expect((await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })).body.status).toBe('made')
  })
  it('the reviewer names another language: nothing kept or shown (failed), and the key waits before anyone pays again', async () => {
    const { env, db } = envFor()
    // the reviewer's back-translation names Zulu for a Cebuano text
    const ai = (env as unknown as { AI: { run: (m: string, i: Record<string, unknown>) => Promise<unknown> } }).AI
    const run = ai.run
    ai.run = async (m, i) => {
      const out = (await run(m, i)) as { output?: { content: { text: string }[] }[] }
      if (m === cfg.reviewModel && out.output && !String(i.instructions).includes('Arabic into English')) {
        const j = JSON.parse(out.output[0].content[0].text) as { lang: string }
        j.lang = 'zu'
        out.output[0].content[0].text = JSON.stringify(j)
      }
      return out
    }
    const first = await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })
    expect(first.body.status).toBe('failed')
    expect(first.body.tr).toBeUndefined()
    expect(db.prepare('SELECT count(*) AS n FROM anylang_text').get()).toEqual({ n: 0 })
    expect((await post(env, 'names', { id: '1.deep.6', lang: LANG, support: 'en' })).body.status).toBe('pending')
  })
})
