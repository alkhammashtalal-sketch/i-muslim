// The any-language layer's cost guard (add-on 0072-add179 §1 «التكلفة»):
//   - a daily spend cap for the layer's model calls (anylang.json dailyBudgetUsd, both models at their published
//     prices), in spend_daily by the Riyadh day, read by its key;
//   - the alert line (alertAt of the cap): crossed once a day, it is written on the day's row (`alerted`) and logged as
//     {"evt":"anylang_spend_alert"} in Workers Logs; nothing is sent anywhere from here (how it reaches Talal is his
//     decision: relay/w1/0072-review-queue/anylang-1.3/final-1.3-anylang.md «التنبيه»);
//   - the per-device caps (the daily HMAC of limits.ts bump, scopes «anyui» and «anytext»);
//   - every call also counts in usage_monthly, so the monthly budget of limits.json bounds the layer as well;
//   - the one-time warm-up of the language packs (warm.ts, decision 143 (1) and (3)): its calls are recorded as any other
//     (the day's row, so they count in the daily cap and may cross the alert line; the month's usage; the lifetime total),
//     and also under the scope «anylang_warm», by day and in one running total (day «total»), so its own real cost is read
//     back after the run. It is refused (warmRefusal) at the layer's lifetime cap, at its share of the daily cap, and at
//     the month's budget less a reserve for «اسأل» (anylang.json warm);
//   - the layer's lifetime cap (add-on 0072-add211 §2, add212 §1: $35, anylang.json lifetimeUsd): every paid call of the
//     layer, the warm-up's and the on-demand routes', is added to one running total (scope «anylang_life», day «total»),
//     and none is made once that total has reached the cap (less lifetimeMarginUsd): checked before each request or unit
//     (refusal, warmRefusal) and again right before each model call (paidCall). Permanent: nothing here lowers or resets
//     the total. «اسأل» (/api/ask) is not part of this cap: it stays inside the $50 monthly budget of limits.json, and so
//     does «اشرح لي بلغتي» (/api/explain), whose review call is recorded in the layer's day but not in the lifetime total;
//   - the order of spending (anylang.json onDemandLong «after_warm»): the on-demand long texts (isLongText) wait until
//     the warm-up has passed the interface and the short content of every listed language (warmShortDone).
// A table missing (the migration not applied yet) makes the guard refuse a new call, never fail the request.
import cfg from '../config/anylang.json'
import limits from '../config/limits.json'
import type { Env } from '../index'
import { bump, monthTokens, overBudget, spentUsd } from '../limits'
import { canReview } from '../model-swap'
import { riyadhDay, riyadhMonth } from '../lib/keys.ts'
import type { ChatMessage, Usage } from '../llm'
import { costUsd, runModel, type ModelReply } from './models'

export const SCOPE = 'anylang'
/** The warm-up's own rows in spend_daily: one a Riyadh day, and its running total under the day WARM_TOTAL. */
export const WARM_SCOPE = 'anylang_warm'
export const WARM_TOTAL = 'total'
/** The layer's lifetime total: one row of spend_daily (day WARM_TOTAL), every paid call of the layer added to it. */
export const LIFE_SCOPE = 'anylang_life'
export type Refusal = 'no_reviewer' | 'lifetime_cap' | 'warm_first' | 'daily_cap' | 'monthly_cap' | 'device_cap' | 'no_table'
export type WarmRefusal = 'no_reviewer' | 'lifetime_cap' | 'daily_cap' | 'monthly_cap' | 'no_table'
export type Total = { usd: number; calls: number; tokens_in: number; tokens_out: number }

/** The on-demand long texts (decision 143 (2)): al-Muyassar, the creed passages, and the names' full explanation (their
 *  «easy» and «deep» tiers, and a short meaning's basis). Everything else the routes make (the interface, the salaf
 *  sayings, the names' short meanings, the lessons, the adhkar's notes) is what the warm-up makes in its phases 1 and 2
 *  (pack.ts SHORT_ITEMS; worker/test/anylang-cap35-1.3.test.ts holds the two lists to each other). */
export const isLongText = (kind: string, id: string): boolean =>
  kind === 'muyassar' || kind === 'passage' || (kind === 'name' && !/^\d{1,2}\.meaning\.\d{1,2}$/.test(id))

const TOTAL_SQL = 'SELECT usd, calls, tokens_in, tokens_out FROM spend_daily WHERE day = ? AND scope = ?'
/** The layer's lifetime total, read by its key. Throws when the table is not there (callers refuse then). */
export async function lifetimeTotal(env: Env): Promise<Total> {
  const row = await env.DB.prepare(TOTAL_SQL).bind(WARM_TOTAL, LIFE_SCOPE).first<Total>()
  return row ?? { usd: 0, calls: 0, tokens_in: 0, tokens_out: 0 }
}
/** True once the lifetime total has reached the cap (less the margin), or when it cannot be read: no new paid call. */
export async function lifetimeReached(env: Env): Promise<boolean> {
  try {
    return (await lifetimeTotal(env)).usd + cfg.lifetimeMarginUsd >= cfg.lifetimeUsd
  } catch {
    return true
  }
}

/** True once the warm-up has passed phases 1 and 2 for every listed language (its row «*»/«short», migration 0021, read
 *  by its key). False when the row or the table is not there. */
export async function warmShortDone(env: Env): Promise<boolean> {
  try {
    return !!(await env.DB.prepare('SELECT at FROM anylang_warm_done WHERE lang = ? AND phase = ?').bind('*', 'short').first())
  } catch {
    return false
  }
}

/** An on-demand text gets two paid attempts (decision 220 (ج)); after its second failure it is held for good, never
 *  paid for again: Claude Code's work (add212 §1). The state by the text's pending key (anylang_failed, migration 0021). */
export const FAIL_LIMIT = 2
/** The failed attempts of `key`, read by its key. Throws when the table is not there. */
export async function failures(env: Env, key: string): Promise<number> {
  const r = await env.DB.prepare('SELECT n FROM anylang_failed WHERE key = ?').bind(key).first<{ n: number }>()
  return r?.n ?? 0
}
/** Why `key` is not paid for again, or null: «failed_twice» once it has failed FAIL_LIMIT times; «no_table» when that
 *  cannot be read (migration 0021 not applied), so no paid call either way. */
export async function failedOut(env: Env, key: string): Promise<'failed_twice' | 'no_table' | null> {
  try {
    return (await failures(env, key)) >= FAIL_LIMIT ? 'failed_twice' : null
  } catch {
    return 'no_table'
  }
}
/** One more failed attempt of `key` (it only grows; nothing lowers or deletes it). Not when Cloudflare has stopped the
 *  model that writes or the one that reviews (model-swap.ts canReview): that says nothing about the text, and it waits
 *  for the next reviewer instead of being held for good. */
export async function noteFailed(env: Env, key: string): Promise<void> {
  if (!canReview(env)) return
  await env.DB.prepare('INSERT INTO anylang_failed (key, n, at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET n = n + 1, at = excluded.at')
    .bind(key, new Date().toISOString())
    .run()
    .catch(() => undefined)
}

/** One paid call of the layer: refused with no call once the lifetime total has reached the cap (read right before the
 *  call, by its key), else made and recorded (`also`: the warm-up's scope). Every model call of the layer goes through
 *  here (method2.ts, content.ts, rich.ts, warm.ts), so none can pass the cap. */
export async function paidCall(env: Env, model: string, messages: ChatMessage[], also?: string): Promise<ModelReply> {
  if (await lifetimeReached(env)) return { ok: false, error: 'lifetime_cap', usage: { in: 0, out: 0 }, ms: 0, model }
  const r = await runModel(env, model, messages)
  // a call the Worker stopped waiting for (timeout) may still be run, and billed, by Workers AI with no usage seen here:
  // counted at its ceiling (each character of the prompt a token in, maxTokensPart out), so the total errs above what was
  // paid, never below
  const usage = !r.ok && r.error === 'timeout' ? { in: messages.reduce((a, m) => a + m.content.length, 0), out: cfg.maxTokensPart } : r.usage
  await record(env, r.model, usage, also)
  return { ...r, usage }
}

export async function spentToday(env: Env): Promise<number | null> {
  try {
    const row = await env.DB.prepare('SELECT usd FROM spend_daily WHERE day = ? AND scope = ?').bind(riyadhDay(), SCOPE).first<{ usd: number }>()
    return row?.usd ?? 0
  } catch {
    return null
  }
}

/** Why a new translation is not made now, or null. `scope`: the per-device counter (anyui, anytext). `long`: an on-demand
 *  long text (isLongText), held while anylang.json onDemandLong is «after_warm» and the warm-up has not passed its phases
 *  1 and 2. The lifetime cap first: it is permanent, and no device counter is used for a request it refuses. «no_reviewer»:
 *  Cloudflare has stopped the model that writes or the one that reviews, or one model would be both (model-swap.ts). */
export async function refusal(env: Env, request: Request, scope: 'anyui' | 'anytext', long = false): Promise<Refusal | null> {
  if (await lifetimeReached(env)) return 'lifetime_cap'
  if (!canReview(env)) return 'no_reviewer'
  if (long && cfg.onDemandLong !== 'open' && !(await warmShortDone(env))) return 'warm_first'
  const spent = await spentToday(env)
  if (spent === null) return 'no_table'
  if (spent >= cfg.dailyBudgetUsd) return 'daily_cap'
  try {
    if (await overBudget(env)) return 'monthly_cap'
  } catch {
    return 'no_table'
  }
  if (!env.IP_SALT) return 'device_cap'
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
  const cap = scope === 'anyui' ? cfg.uiPartsPerDevice : cfg.contentPerDevice
  if ((await bump(env, env.IP_SALT, ip, scope)) > cap) return 'device_cap'
  // and the app-wide daily request ceiling of limits.json, as /api/ask and /api/explain
  if ((await bump(env, env.IP_SALT, ip, 'ask')) > limits.dailyPerDevice) return 'device_cap'
  return null
}

/** Record one call: the day's row (and the alert line once), the month's usage, and the layer's lifetime total. `also`: a
 *  second scope the call is counted under besides (the warm-up's, WARM_SCOPE: its day's row and its running total; never
 *  an alert of its own). `layer` false: a call that is not the layer's own (/api/explain's review of a world language's
 *  explanation), counted in the day and the month as before but not in the lifetime total. */
export async function record(env: Env, model: string, usage: Usage, also?: string, layer = true): Promise<void> {
  const usd = costUsd(model, usage, env)
  const month = monthTokens(model, usage, env)
  const day = riyadhDay()
  const UPSERT = `INSERT INTO spend_daily (day, scope, tokens_in, tokens_out, usd, calls) VALUES (?, ?, ?, ?, ?, 1)
       ON CONFLICT(day, scope) DO UPDATE SET tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out, usd = usd + excluded.usd, calls = calls + 1`
  try {
    // One batch (one D1 transaction): the layer's day, the month's usage, the lifetime total, and the warm-up's day and
    // total are written together or not at all, so no failure can leave one line counted and another not (the month's
    // budget or the lifetime cap behind the day's cap). The alert line after, from the day's row the batch returned.
    const stmts = [
      env.DB.prepare(`${UPSERT}\n       RETURNING usd, alerted`).bind(day, SCOPE, usage.in, usage.out, usd),
      env.DB.prepare(
        `INSERT INTO usage_monthly (month, llm_calls, tokens_in, tokens_out) VALUES (?, 1, ?, ?)
       ON CONFLICT(month) DO UPDATE SET llm_calls = llm_calls + 1, tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out`,
      ).bind(riyadhMonth(), month.in, month.out),
    ]
    if (layer) stmts.push(env.DB.prepare(UPSERT).bind(WARM_TOTAL, LIFE_SCOPE, usage.in, usage.out, usd))
    if (also) for (const d of [day, WARM_TOTAL]) stmts.push(env.DB.prepare(UPSERT).bind(d, also, usage.in, usage.out, usd))
    // written again once if the batch fails (the call is paid already): a failure that hid a commit counts it twice,
    // which errs above the cap's total, never below
    const rs = await env.DB.batch(stmts).catch(() => env.DB.batch(stmts))
    const row = rs[0]?.results?.[0] as { usd: number; alerted: string | null } | undefined
    if (row && !row.alerted && row.usd >= cfg.alertAt * cfg.dailyBudgetUsd) {
      const at = new Date().toISOString()
      const won = await env.DB.prepare('UPDATE spend_daily SET alerted = ? WHERE day = ? AND scope = ? AND alerted IS NULL').bind(at, day, SCOPE).run()
      if (won.meta?.changes) console.log(JSON.stringify({ evt: 'anylang_spend_alert', day, usd: Math.round(row.usd * 100) / 100, cap: cfg.dailyBudgetUsd, at: cfg.alertAt }))
    }
  } catch (e) {
    console.log(JSON.stringify({ evt: 'anylang_spend_record_failed', error: String(e instanceof Error ? e.message : e).slice(0, 120) }))
  }
}

/** Why the warm-up does not make its next unit now, or null (warm.ts; checked before each unit, and the lifetime cap again
 *  before each call, paidCall). Every read by its key:
 *    lifetime_cap the layer's lifetime total has reached anylang.json lifetimeUsd ($35, less the margin): permanent;
 *    daily_cap    the layer's spend today (readers and warm-up together) has reached the warm-up's share of the daily cap
 *                 (anylang.json warm.dailyUsd, never above dailyBudgetUsd), so readers keep the rest of the day's cap;
 *    monthly_cap  this month's model spend (limits.json, «اسأل» and the layer together) has reached the monthly budget less
 *                 warm.monthReserveUsd ($50 less $10: a $40 line), so «اسأل» keeps its $10;
 *    no_table     migration 0019 is not applied. */
export async function warmRefusal(env: Env): Promise<WarmRefusal | null> {
  const w = cfg.warm
  try {
    const spent = await spentToday(env)
    if (spent === null) return 'no_table'
    if ((await lifetimeTotal(env)).usd + cfg.lifetimeMarginUsd >= cfg.lifetimeUsd) return 'lifetime_cap'
    if (!canReview(env)) return 'no_reviewer'
    if (spent >= Math.min(cfg.dailyBudgetUsd, w.dailyUsd)) return 'daily_cap'
    const month = await env.DB.prepare('SELECT tokens_in, tokens_out FROM usage_monthly WHERE month = ?').bind(riyadhMonth()).first<{ tokens_in: number; tokens_out: number }>()
    if (spentUsd(month?.tokens_in ?? 0, month?.tokens_out ?? 0) >= limits.monthlyBudgetUsd - w.monthReserveUsd) return 'monthly_cap'
    return null
  } catch {
    return 'no_table'
  }
}

/** The warm-up's own running total (its row under the day WARM_TOTAL), read by its key: part of the lifetime total. */
export async function warmTotal(env: Env): Promise<Total> {
  const row = await env.DB.prepare(TOTAL_SQL).bind(WARM_TOTAL, WARM_SCOPE).first<Total>()
  return row ?? { usd: 0, calls: 0, tokens_in: 0, tokens_out: 0 }
}

/** A translation under way: true when this caller takes it (no other one started in the last 3 minutes). */
export async function takePending(env: Env, key: string, now = Date.now()): Promise<boolean> {
  try {
    const r = await env.DB.prepare('INSERT INTO anylang_pending (key, at) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET at = excluded.at WHERE anylang_pending.at < ?')
      .bind(key, now, now - 180_000)
      .run()
    return (r.meta?.changes ?? 0) > 0
  } catch {
    return false
  }
}
/** After a translation the models could not make: the same key waits `hours` before anyone pays for it again. */
export async function holdPending(env: Env, key: string, hours = 6, now = Date.now()): Promise<void> {
  await env.DB.prepare('INSERT OR REPLACE INTO anylang_pending (key, at) VALUES (?, ?)').bind(key, now + hours * 3600_000).run().catch(() => undefined)
}
export async function dropPending(env: Env, key: string): Promise<void> {
  await env.DB.prepare('DELETE FROM anylang_pending WHERE key = ?').bind(key).run().catch(() => undefined)
}
