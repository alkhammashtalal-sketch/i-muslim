// The any-language layer's cost guard (add-on 0072-add179 §1 «التكلفة»):
//   - a daily spend cap for the layer's model calls (anylang.json dailyBudgetUsd, both models at their published
//     prices), in spend_daily by the Riyadh day, read by its key;
//   - the alert line (alertAt of the cap): crossed once a day, it is written on the day's row (`alerted`) and logged as
//     {"evt":"anylang_spend_alert"} in Workers Logs; nothing is sent anywhere from here (how it reaches Talal is his
//     decision: relay/w1/0072-review-queue/anylang-1.3/final-1.3-anylang.md «التنبيه»);
//   - the per-device caps (the daily HMAC of limits.ts bump, scopes «anyui» and «anytext»);
//   - every call also counts in usage_monthly, so the monthly budget of limits.json bounds the layer as well;
//   - the one-time warm-up of the language packs (warm.ts, decision 143 (1) and (3)): its calls are recorded as any other
//     (the day's row, so they count in the daily cap and may cross the alert line; the month's usage), and also under the
//     scope «anylang_warm», by day and in one running total (day «total»), so its real cost is read back after the run.
//     It is refused (warmRefusal) at its share of the daily cap, at the month's budget less a reserve for «اسأل», and at
//     its own total ceiling (anylang.json warm).
// A table missing (the migration not applied yet) makes the guard refuse a new call, never fail the request.
import cfg from '../config/anylang.json'
import limits from '../config/limits.json'
import type { Env } from '../index'
import { bump, overBudget, spentUsd } from '../limits'
import { riyadhDay, riyadhMonth } from '../lib/keys.ts'
import type { Usage } from '../llm'
import { costUsd } from './models'

export const SCOPE = 'anylang'
/** The warm-up's own rows in spend_daily: one a Riyadh day, and its running total under the day WARM_TOTAL. */
export const WARM_SCOPE = 'anylang_warm'
export const WARM_TOTAL = 'total'
export type Refusal = 'daily_cap' | 'monthly_cap' | 'device_cap' | 'no_table'
export type WarmRefusal = 'daily_cap' | 'monthly_cap' | 'warm_total' | 'no_table'

export async function spentToday(env: Env): Promise<number | null> {
  try {
    const row = await env.DB.prepare('SELECT usd FROM spend_daily WHERE day = ? AND scope = ?').bind(riyadhDay(), SCOPE).first<{ usd: number }>()
    return row?.usd ?? 0
  } catch {
    return null
  }
}

/** Why a new translation is not made now, or null. `scope`: the per-device counter (anyui, anytext). */
export async function refusal(env: Env, request: Request, scope: 'anyui' | 'anytext'): Promise<Refusal | null> {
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

/** Record one call: the day's row (and the alert line once), and the month's usage. `also`: a second scope the call is
 *  counted under besides (the warm-up's, WARM_SCOPE: its day's row and its running total; never an alert of its own). */
export async function record(env: Env, model: string, usage: Usage, also?: string): Promise<void> {
  const usd = costUsd(model, usage)
  const day = riyadhDay()
  const UPSERT = `INSERT INTO spend_daily (day, scope, tokens_in, tokens_out, usd, calls) VALUES (?, ?, ?, ?, ?, 1)
       ON CONFLICT(day, scope) DO UPDATE SET tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out, usd = usd + excluded.usd, calls = calls + 1`
  try {
    // One batch (one D1 transaction): the layer's day, the month's usage, and the warm-up's day and total are written
    // together or not at all, so no failure can leave one line counted and another not (the month's budget or the
    // warm-up's ceiling behind the day's cap). The alert line after, from the day's row the batch returned.
    const stmts = [
      env.DB.prepare(`${UPSERT}\n       RETURNING usd, alerted`).bind(day, SCOPE, usage.in, usage.out, usd),
      env.DB.prepare(
        `INSERT INTO usage_monthly (month, llm_calls, tokens_in, tokens_out) VALUES (?, 1, ?, ?)
       ON CONFLICT(month) DO UPDATE SET llm_calls = llm_calls + 1, tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out`,
      ).bind(riyadhMonth(), usage.in, usage.out),
    ]
    if (also) for (const d of [day, WARM_TOTAL]) stmts.push(env.DB.prepare(UPSERT).bind(d, also, usage.in, usage.out, usd))
    const rs = await env.DB.batch(stmts)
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

/** Why the warm-up does not make its next unit now, or null (warm.ts; checked before each unit, so a run ends at most one
 *  unit past a line). Every read by its key:
 *    daily_cap    the layer's spend today (readers and warm-up together) has reached the warm-up's share of the daily cap
 *                 (anylang.json warm.dailyUsd, never above dailyBudgetUsd), so readers keep the rest of the day's cap;
 *    monthly_cap  this month's model spend (limits.json, «اسأل» and the layer together) has reached the monthly budget less
 *                 warm.monthReserveUsd, kept for «اسأل»;
 *    warm_total   the warm-up's own running total has reached warm.totalUsd, its ceiling for the whole run;
 *    no_table     migration 0019 is not applied. */
export async function warmRefusal(env: Env): Promise<WarmRefusal | null> {
  const w = cfg.warm
  try {
    const spent = await spentToday(env)
    if (spent === null) return 'no_table'
    if (spent >= Math.min(cfg.dailyBudgetUsd, w.dailyUsd)) return 'daily_cap'
    const month = await env.DB.prepare('SELECT tokens_in, tokens_out FROM usage_monthly WHERE month = ?').bind(riyadhMonth()).first<{ tokens_in: number; tokens_out: number }>()
    if (spentUsd(month?.tokens_in ?? 0, month?.tokens_out ?? 0) >= limits.monthlyBudgetUsd - w.monthReserveUsd) return 'monthly_cap'
    if ((await warmTotal(env)).usd >= w.totalUsd) return 'warm_total'
    return null
  } catch {
    return 'no_table'
  }
}

/** The warm-up's running total (its row under the day WARM_TOTAL), read by its key. */
export async function warmTotal(env: Env): Promise<{ usd: number; calls: number; tokens_in: number; tokens_out: number }> {
  const row = await env.DB.prepare('SELECT usd, calls, tokens_in, tokens_out FROM spend_daily WHERE day = ? AND scope = ?')
    .bind(WARM_TOTAL, WARM_SCOPE)
    .first<{ usd: number; calls: number; tokens_in: number; tokens_out: number }>()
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
