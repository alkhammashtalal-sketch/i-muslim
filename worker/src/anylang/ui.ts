// GET /api/anylang/ui?lang=<code>&part=<n>: a world language's interface, translated once for everyone on its first
// choice (add-on 0072-add179 §1, add-on 0072-add181 §3), by method 2 (method2.ts), part by part
// (config/anylang-ui-source.json in parts of anylang.json uiPartSize), each part kept in D1 (anylang_ui, by its key)
// and on the device (web/src/anylang/ui-pack.ts). Answers, always 200 for a listed language:
//   { lang, version, part, parts, status, strings }
//   status  stored   the part as kept
//           made     made now and kept
//           pending  another reader's request is making it (try again in a moment)
//           capped   a cap is reached (the daily spend, the month's budget, the device's): nothing made; the app shows
//                    the English, with no error
//           failed   the models gave nothing usable this time (the English stays; the part is tried again after
//                    six hours, spend.ts holdPending, so a language they cannot make is not paid for at every launch)
//   strings { "<table id>": { "<dotted key>": "<text>" } }, what passed the review; a missing key reads English.
// 400 for a code that is not a listed world language; the 32 have their own packs.
import cfg from '../config/anylang.json'
import source from '../config/anylang-ui-source.json'
import type { Env } from '../index'
import { isWorldLang, worldLang } from '../../../shared/world-langs'
import { worldEnglish } from '../../../shared/world-names'
import { glossaryFor, translateReviewed, type Call } from './method2'
import { dropPending, holdPending, refusal, takePending } from './spend'

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? 'no-store' : 'no-store' } })

export const UI_VERSION = source.version
export const UI_ROWS = source.rows as readonly { t: string; k: string; en: string }[]
export const UI_PARTS = Math.ceil(UI_ROWS.length / cfg.uiPartSize)
export const partRows = (part: number) => UI_ROWS.slice(part * cfg.uiPartSize, (part + 1) * cfg.uiPartSize)

export type Strings = Record<string, Record<string, string>>

export async function handleUi(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname !== '/api/anylang/ui' || request.method !== 'GET') return null
  const lang = url.searchParams.get('lang') ?? ''
  const part = Number(url.searchParams.get('part') ?? '0')
  if (!isWorldLang(lang) || !Number.isInteger(part) || part < 0 || part >= UI_PARTS) return json({ error: 'bad_input' }, 400)
  const head = { lang, version: UI_VERSION, part, parts: UI_PARTS }
  let row: { strings: string } | null = null
  try {
    row = await env.DB.prepare('SELECT strings FROM anylang_ui WHERE lang = ? AND version = ? AND part = ?').bind(lang, UI_VERSION, part).first<{ strings: string }>()
  } catch {
    // the table is not there yet (migration 0019 not applied): the English, with no error
    return json({ ...head, status: 'capped', strings: {} })
  }
  if (row) return json({ ...head, status: 'stored', strings: JSON.parse(row.strings) as Strings })

  const key = uiKey(lang, part)
  if (!(await takePending(env, key))) return json({ ...head, status: 'pending', strings: {} })
  let held = false
  try {
    const refused = await refusal(env, request, 'anyui')
    if (refused) return json({ ...head, status: 'capped', why: refused, strings: {} })
    const r = await makePart(env, lang, part)
    if (!r.ok) {
      held = true
      await holdPending(env, key)
      return json({ ...head, status: 'failed', why: r.why, strings: {} })
    }
    return json({ ...head, status: 'made', strings: r.strings })
  } finally {
    if (!held) await dropPending(env, key)
  }
}

/** The pending key of a part (shared by the route and the warm-up, warm.ts, so neither pays for what the other makes). */
export const uiKey = (lang: string, part: number) => `ui:${lang}:${UI_VERSION}:${part}`

/** One part made by method 2 and kept in anylang_ui (the route's work after its checks; the warm-up's unit too). The
 *  caller holds the part's pending key and has checked the caps. `call`: the model caller (method2.ts; the warm-up's
 *  records its spend under its own scope too). */
export async function makePart(env: Env, lang: string, part: number, call?: Call): Promise<{ ok: true; strings: Strings } | { ok: false; why: string | null }> {
  const w = worldLang(lang)!
  const target = { code: w.code, english: worldEnglish(w.code), script: w.script }
  const glossary = await glossaryFor(env, target, call)
  const rows = partRows(part)
  const r = await translateReviewed(env, target, 'ui', rows.map((x) => x.en), rows.map((x) => x.en), glossary, call)
  const strings: Strings = {}
  rows.forEach((x, i) => {
    const text = r.out[i]
    if (text) (strings[x.t] ??= {})[x.k] = text
  })
  const ok = r.out.filter(Boolean).length
  if (!ok) return { ok: false, why: r.failed }
  const stats = { asked: rows.length, ok, retried: r.retried, failed: rows.length - ok, ident: r.ident, tokens: r.usage, calls: r.calls }
  await env.DB.prepare('INSERT OR REPLACE INTO anylang_ui (lang, version, part, strings, stats, created) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(lang, UI_VERSION, part, JSON.stringify(strings), JSON.stringify(stats), new Date().toISOString())
    .run()
  return { ok: true, strings }
}
