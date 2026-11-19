// The any-language layer's cost guard (add-on 0072-add179 §1 «التكلفة»):
//   - a daily spend cap for the layer's model calls (anylang.json dailyBudgetUsd, both models at their published
//     prices), in spend_daily by the Riyadh day, read by its key;
//   - the alert line (alertAt of the cap): crossed once a day, it is written on the day's row (`alerted`) and logged as
//     {"evt":"anylang_spend_alert"} in Workers Logs; nothing is sent anywhere from here (how it reaches Talal is his
//     decision: relay/w1/0072-review-queue/anylang-1.3/final-1.3-anylang.md «التنبيه»);
//   - the per-device caps (the daily HMAC of limits.ts bump, scopes «anyui» and «anytext»);
//   - every call also counts in usage_monthly, so the monthly budget of limits.json bounds the layer as well.
// A table missing (the migration not applied yet) makes the guard refuse a new call, never fail the request.
import cfg from '../config/anylang.json'
import limits from '../config/limits.json'
import type { Env } from '../index'
import { bump, overBudget } from '../limits'
import { riyadhDay, riyadhMonth } from '../lib/keys.ts'
import type { Usage } from '../llm'
import { costUsd } from './models'

export const SCOPE = 'anylang'
export type Refusal = 'daily_cap' | 'monthly_cap' | 'device_cap' | 'no_table'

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

/** Record one call: the day's row (and the alert line once), and the month's usage. */
export async function record(env: Env, model: string, usage: Usage): Promise<void> {
  const usd = costUsd(model, usage)
  const day = riyadhDay()
  try {
    const row = await env.DB.prepare(
      `INSERT INTO spend_daily (day, scope, tokens_in, tokens_out, usd, calls) VALUES (?, ?, ?, ?, ?, 1)
       ON CONFLICT(day, scope) DO UPDATE SET tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out, usd = usd + excluded.usd, calls = calls + 1
       RETURNING usd, alerted`,
    )
      .bind(day, SCOPE, usage.in, usage.out, usd)
      .first<{ usd: number; alerted: string | null }>()
    if (row && !row.alerted && row.usd >= cfg.alertAt * cfg.dailyBudgetUsd) {
      const at = new Date().toISOString()
      const won = await env.DB.prepare('UPDATE spend_daily SET alerted = ? WHERE day = ? AND scope = ? AND alerted IS NULL').bind(at, day, SCOPE).run()
      if (won.meta?.changes) console.log(JSON.stringify({ evt: 'anylang_spend_alert', day, usd: Math.round(row.usd * 100) / 100, cap: cfg.dailyBudgetUsd, at: cfg.alertAt }))
    }
    await env.DB.prepare(
      `INSERT INTO usage_monthly (month, llm_calls, tokens_in, tokens_out) VALUES (?, 1, ?, ?)
       ON CONFLICT(month) DO UPDATE SET llm_calls = llm_calls + 1, tokens_in = tokens_in + excluded.tokens_in, tokens_out = tokens_out + excluded.tokens_out`,
    )
      .bind(riyadhMonth(), usage.in, usage.out)
      .run()
  } catch (e) {
    console.log(JSON.stringify({ evt: 'anylang_spend_record_failed', error: String(e instanceof Error ? e.message : e).slice(0, 120) }))
  }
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
