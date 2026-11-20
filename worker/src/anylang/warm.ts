// The one-time warm-up of the language packs (add-on 0072-add210 §1, decision 143 (1) and (3)): every listed world
// language's interface and short content translated and reviewed once, by the layer's own models and its own review
// (method 2: method2.ts translateReviewed, the language's glossary, the checks, the back-translation by the other model),
// kept where the routes keep them (anylang_ui, anylang_text: a reader's request finds them stored and pays nothing), then
// sealed into the language's pack (pack.ts). Nothing paid is run by the code itself: an admin starts it
// (scripts/anylang/warm.mjs through scripts/anylang/warm-next.sh).
//
//   POST /api/admin/anylang-warm  {lang, phase: "ui" | "content" | "seal", at?}   one unit of work, then its answer
//   POST /api/admin/anylang-warm  {report: true}                                  the real cost so far, and the packs
// An admin route (admin.ts): 404 unless ADMIN_ENABLED is "true", and the bearer ADMIN_TOKEN. Next's public Worker keeps
// its admin routes closed; the warm-up runs through a local preview of env next with a one-time token
// (scripts/anylang/warm-preview.jsonc), as the fatwas' index did. No new secret, no new account.
//
// One unit a request, so a request is short and the run is resumable anywhere:
//   ui       the first part from `at` not kept at the current version (ui.ts makePart), one part a request;
//   content  the next short texts from `at` not kept (anylang.json warm.contentBatch a request), with the reviewer's
//            reference English made once for all languages (anylang_ref);
//   seal     the pack from what is kept (any time; a language half done gets a pack of what it has, the app asks the rest).
// The answer gives `next` (the `at` of the next request) and `done`. Idempotent: what is kept is never made again; a text
// or part another request is making, or one the models failed on (held six hours, the routes' rule), is skipped and
// counted as `waiting`, so a later run takes it.
//
// Money (decision 143 (3)): before each unit that calls a model, warmRefusal (spend.ts): the warm-up's share of the
// layer's daily cap, the shared monthly budget less a reserve for «اسأل», and its own total ceiling (anylang.json warm).
// Every call is recorded as any other (spend_daily «anylang» with its alert line, unchanged; usage_monthly) and also under
// «anylang_warm», by day and in a running total: the real cost, read back by {report: true}. Each answer carries its own
// cost and the D1 rows it read and wrote (CLAUDE.md §12).
//
// Never an ayah's or a hadith's own text (CLAUDE.md §1, §4): the interface is the app's English strings; a short text goes
// to a model only as its slotted Arabic (pack.ts richMasked, content.ts withSlots), and only when sacredFree finds no
// run's words and no ayah brackets left in it. Al-Muyassar and the creed passages are not short content and are never
// taken here.
import cfg from '../config/anylang.json'
import type { Env } from '../index'
import { isWorldLang, LISTED_WORLD, supportOf, worldLang } from '../../../shared/world-langs'
import { worldEnglish } from '../../../shared/world-names'
import { carriesAyah, fillSlots, withSlots } from './content'
import { glossaryFor, translateReviewed, type Call } from './method2'
import { costUsd, runModel } from './models'
import { richMasked, salafArabic, sameSlots, sealPack, SHORT_ITEMS, shortKey, storedTexts, type ShortItem } from './pack'
import { itemsOf, translateContentMessages } from './prompts'
import { carriesArabic, d1Reader, fnv, quotesOf, type Reader, type Run } from './rich'
import { dropPending, holdPending, record, takePending, WARM_SCOPE, warmRefusal, warmTotal } from './spend'
import { placeholders } from './text'
import { makePart, UI_PARTS, UI_VERSION, uiKey } from './ui'

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
const EN = { code: 'en', english: 'English', script: 'Latn' }

/** No run's own words and no ayah brackets left in the text a model is given (the last guard before any call). */
export function sacredFree(masked: string, runs: readonly Pick<Run, 't'>[]): boolean {
  if (/[﴿﴾]/.test(masked)) return false
  for (const r of runs) if (r.t && masked.includes(r.t)) return false
  return true
}

/** A short text ready for the model: its slotted Arabic, and what puts its quotes back. Null: not shown in this language
 *  (as the routes: too long, marks that do not pair, a run not where the file says, or a quote with nothing beside it). */
export type Prepared = { item: ShortItem; masked: string; salafQuotes?: string[]; runs?: Run[] }
export async function prepare(item: ShortItem, lang: string, read: Reader): Promise<Prepared | null> {
  if (item.kind === 'salaf') {
    const ar = salafArabic(item.id)
    if (!ar || ar.length > cfg.contentMaxChars) return null
    const s = withSlots(ar, 'salaf')
    if (!s || !sacredFree(s.masked, [])) return null
    return { item, masked: s.masked, salafQuotes: s.quotes }
  }
  const m = richMasked(item.kind, item.id)
  if (!m || !sacredFree(m.masked, m.src.runs)) return null
  if (!(await quotesOf(m.src.runs, lang, supportOf(lang), read))) return null
  return { item, masked: m.masked, runs: m.src.runs }
}

/** Sums the D1 rows each statement read and wrote (CLAUDE.md §12), over the warm-up's own D1. */
export type Meter = { rows_read: number; rows_written: number }
export function meteredDb(db: D1Database, m: Meter): D1Database {
  // D1 gives rows_read and rows_written; where only `changes` is given (a local adapter), the rows changed stand in
  const add = (meta: { rows_read?: number; rows_written?: number; changes?: number } | undefined) => {
    m.rows_read += meta?.rows_read ?? 0
    m.rows_written += meta?.rows_written ?? meta?.changes ?? 0
  }
  const wrap = (st: D1PreparedStatement): D1PreparedStatement =>
    ({
      _inner: st,
      bind: (...a: unknown[]) => wrap(st.bind(...a)),
      async all() {
        const r = await st.all()
        add(r.meta)
        return r
      },
      async run() {
        const r = await st.run()
        add(r.meta)
        return r
      },
      // first() carries no meta in D1: read through all() (the same row), so its rows are counted too
      async first(col?: string) {
        const r = await st.all<Record<string, unknown>>()
        add(r.meta)
        const row = r.results?.[0]
        if (!row) return null
        return col ? (row[col] ?? null) : row
      },
      raw: (...a: unknown[]) => (st.raw as (...x: unknown[]) => unknown)(...a),
    }) as unknown as D1PreparedStatement
  return {
    prepare: (sql: string) => wrap(db.prepare(sql)),
    async batch(stmts: D1PreparedStatement[]) {
      const rs = await db.batch(stmts.map((s) => (s as unknown as { _inner: D1PreparedStatement })._inner ?? s))
      for (const r of rs) add(r.meta)
      return rs
    },
    exec: (q: string) => db.exec(q),
    dump: () => (db as unknown as { dump: () => unknown }).dump(),
    withSession: (...a: unknown[]) => (db as unknown as { withSession: (...x: unknown[]) => unknown }).withSession(...a),
  } as unknown as D1Database
}

export type Unit = {
  did: 'ui' | 'content' | 'seal' | 'none'
  next: number
  done: boolean
  refused?: string
  made?: number
  failed?: number
  skipped?: number
  waiting?: number
  part?: number
  pack?: Awaited<ReturnType<typeof sealPack>>
}

/** The next interface part of `lang` from `at` that is not kept, made now. */
export async function uiUnit(env: Env, lang: string, at: number, call: Call): Promise<Unit> {
  let waiting = 0
  for (let p = at; p < UI_PARTS; p++) {
    const hit = await env.DB.prepare('SELECT part FROM anylang_ui WHERE lang = ? AND version = ? AND part = ?').bind(lang, UI_VERSION, p).first()
    if (hit) continue
    const key = uiKey(lang, p)
    if (!(await takePending(env, key))) {
      waiting++
      continue
    }
    let held = false
    try {
      const refused = await warmRefusal(env)
      if (refused) return { did: 'none', next: p, done: false, refused, waiting }
      const r = await makePart(env, lang, p, call)
      if (!r.ok) {
        held = true
        await holdPending(env, key)
      }
      return { did: 'ui', part: p, made: r.ok ? 1 : 0, failed: r.ok ? 0 : 1, next: p + 1, done: p + 1 >= UI_PARTS, waiting }
    } finally {
      if (!held) await dropPending(env, key)
    }
  }
  return { did: 'none', next: UI_PARTS, done: true, waiting }
}

/** The next short texts of `lang` from `at` that are not kept (at most warm.contentBatch), translated and reviewed now. */
export async function contentUnit(env: Env, lang: string, at: number, call: Call, read: Reader, items: readonly ShortItem[] = SHORT_ITEMS): Promise<Unit> {
  const picked: Prepared[] = []
  let skipped = 0
  let waiting = 0
  let i = at
  const batch = cfg.warm.contentBatch
  while (i < items.length && picked.length < batch) {
    const slice = items.slice(i, i + 25)
    const stored = await storedTexts(env, slice, lang)
    let j = 0
    for (; j < slice.length && picked.length < batch; j++) {
      const it = slice[j]
      const got = stored[j]
      if (got) {
        if (it.kind === 'salaf') continue
        const m = richMasked(it.kind, it.id)
        if (m && sameSlots(got, m.masked)) continue
      }
      const p = await prepare(it, lang, read)
      if (!p) {
        skipped++
        continue
      }
      if (!(await takePending(env, shortKey(it, lang)))) {
        waiting++
        continue
      }
      picked.push(p)
    }
    i += j
  }
  const done = i >= items.length
  if (!picked.length) return { did: 'none', next: i, done, skipped, waiting }
  const finished = new Set<Prepared>()
  const held = new Set<Prepared>()
  try {
    const refused = await warmRefusal(env)
    if (refused) return { did: 'none', next: at, done: false, refused, skipped, waiting }
    // the reviewer's own English of each Arabic: made once for every language, kept by its text's hash
    const refRows = await env.DB.batch(picked.map((p) => env.DB.prepare('SELECT hash, en FROM anylang_ref WHERE kind = ? AND id = ?').bind(p.item.kind, p.item.id)))
    const refs: (string | null)[] = picked.map((p, k) => {
      const r = refRows[k].results?.[0] as { hash: string; en: string } | undefined
      return r && r.hash === fnv(p.masked) ? r.en : null
    })
    const need = picked.map((_, k) => k).filter((k) => !refs[k])
    if (need.length) {
      const r = await call(cfg.reviewModel, translateContentMessages(EN, need.map((k) => picked[k].masked)))
      const got = r.ok ? itemsOf(r.raw, need.length) : null
      for (let j = 0; j < need.length; j++) {
        const k = need[j]
        const en = got?.[j]
        if (!en || placeholders(en).join('|') !== placeholders(picked[k].masked).join('|')) continue
        refs[k] = en
        await env.DB.prepare('INSERT OR REPLACE INTO anylang_ref (kind, id, hash, en, created) VALUES (?, ?, ?, ?, ?)').bind(picked[k].item.kind, picked[k].item.id, fnv(picked[k].masked), en, new Date().toISOString()).run()
      }
    }
    const go = picked.filter((_, k) => refs[k])
    const goRefs = go.map((p) => refs[picked.indexOf(p)])
    let made = 0
    if (go.length) {
      const w = worldLang(lang)!
      const target = { code: w.code, english: worldEnglish(w.code), script: w.script }
      const glossary = await glossaryFor(env, target, call)
      const r = await translateReviewed(env, target, 'content', go.map((p) => p.masked), goRefs, glossary, call)
      for (let k = 0; k < go.length; k++) {
        const p = go[k]
        const out = r.out[k]
        const back = r.back[k] ?? ''
        if (!out || placeholders(out).join('|') !== placeholders(p.masked).join('|')) continue
        let text = out
        if (p.item.kind === 'salaf') text = fillSlots(out, p.salafQuotes ?? [])
        else {
          // the rich routes' own checks (rich.ts): no Arabic carried over untranslated, no ayah's meaning written around its slot
          if (w.script === 'Arab' && carriesArabic(p.masked, out)) continue
          let ayahInside = false
          for (const run of p.runs ?? []) if (run.k === 'ayah' && run.src && carriesAyah(back, (await read.ayah('en', run.src))?.text ?? null)) ayahInside = true
          if (ayahInside) continue
        }
        await env.DB.prepare('INSERT OR REPLACE INTO anylang_text (kind, id, lang, text, back, score, model, reviewer, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(p.item.kind, p.item.id, lang, text, back, r.score[k], cfg.translateModel, cfg.reviewModel, new Date().toISOString())
          .run()
        finished.add(p)
        made++
      }
    }
    // what the models could not make waits six hours, as on the routes
    for (const p of picked)
      if (!finished.has(p)) {
        held.add(p)
        await holdPending(env, shortKey(p.item, lang))
      }
    return { did: 'content', made, failed: picked.length - made, next: i, done, skipped, waiting }
  } finally {
    // a refusal or an error before the models answered leaves nothing held: the next run takes these at once
    for (const p of picked) if (!held.has(p)) await dropPending(env, shortKey(p.item, lang))
  }
}

/** One unit of the warm-up (the route's work; the tests call it with stubbed models). */
export async function warmUnit(env: Env, lang: string, phase: 'ui' | 'content' | 'seal', at: number, call: Call, read: Reader = d1Reader(env), items?: readonly ShortItem[]): Promise<Unit> {
  if (phase === 'ui') return uiUnit(env, lang, at, call)
  if (phase === 'content') return contentUnit(env, lang, at, call, read, items)
  return { did: 'seal', next: 0, done: true, pack: await sealPack(env, lang, read, items) }
}

/** The model caller of the warm-up: method 2's own calls, each recorded under the layer's scope and the warm-up's. */
export function warmCaller(env: Env, spent: { usd: number; calls: number; tokens_in: number; tokens_out: number }): Call {
  return async (model, messages) => {
    const r = await runModel(env.AI, model, messages)
    await record(env, model, r.usage, WARM_SCOPE)
    spent.usd += costUsd(model, r.usage)
    spent.calls++
    spent.tokens_in += r.usage.in
    spent.tokens_out += r.usage.out
    return r
  }
}

/** The real cost so far (the warm-up's rows of spend_daily, by day and in total) and the packs sealed. */
export async function warmReport(env: Env) {
  const total = await warmTotal(env)
  // two small tables, once (rows: the warm-up's days; the packs' first chunks): not on any reader's path
  const days = (await env.DB.prepare("SELECT day, usd, calls, tokens_in, tokens_out FROM spend_daily WHERE scope = ? AND day != 'total' ORDER BY day").bind(WARM_SCOPE).all()).results ?? []
  const packs = (await env.DB.prepare('SELECT lang, version, chunks, bytes, counts, created FROM anylang_pack WHERE chunk = 0 ORDER BY lang').all<{ counts: string }>()).results ?? []
  return {
    total: { ...total, usd: Math.round(total.usd * 10_000) / 10_000 },
    days,
    packs: packs.map((p) => ({ ...p, counts: JSON.parse(p.counts) as unknown })),
    langs: LISTED_WORLD.length,
    ceilings: cfg.warm,
    dailyBudgetUsd: cfg.dailyBudgetUsd,
    refusal: await warmRefusal(env),
  }
}

export async function handleWarm(request: Request, env: Env): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { lang?: unknown; phase?: unknown; at?: unknown; report?: unknown } | null
  const meter: Meter = { rows_read: 0, rows_written: 0 }
  const wenv = { ...env, DB: meteredDb(env.DB, meter) } as Env
  if (body?.report === true) {
    try {
      return json({ ok: true, ...(await warmReport(wenv)), d1: meter })
    } catch (e) {
      return json({ ok: false, error: `report: ${String(e instanceof Error ? e.message : e).slice(0, 160)}` }, 503)
    }
  }
  const lang = body?.lang
  const phase = body?.phase
  const at = body?.at ?? 0
  if (!isWorldLang(lang) || (phase !== 'ui' && phase !== 'content' && phase !== 'seal') || !Number.isInteger(at) || (at as number) < 0) return json({ ok: false, error: 'bad_input' }, 400)
  const spent = { usd: 0, calls: 0, tokens_in: 0, tokens_out: 0 }
  try {
    const unit = await warmUnit(wenv, lang, phase, at as number, warmCaller(wenv, spent))
    return json({ ok: true, lang, phase, ...unit, cost: { ...spent, usd: Math.round(spent.usd * 1e6) / 1e6 }, d1: meter })
  } catch (e) {
    return json({ ok: false, lang, phase, error: String(e instanceof Error ? e.message : e).slice(0, 160), cost: spent, d1: meter }, 500)
  }
}
