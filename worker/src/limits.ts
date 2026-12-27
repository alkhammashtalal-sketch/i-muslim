// The limits on what costs money (CLAUDE.md §5 steps 1 and 8; reply 0033 §د; reply 0037 §5), in one place:
//   bump                   a per-device daily counter in usage_daily (scope:HMAC of the address and the Riyadh day).
//   newCallRefusal         before every NEW model call (/api/ask and /api/explain; a cached answer, the FAQ, a referral
//                          or an apology never reaches it): the global monthly budget in dollars, then (not for the
//                          evaluation runner) 6 a minute per device through the Rate Limiting binding BURST (not with the
//                          queue of src/queue.ts, where a burst waits its turn), then 60 a day per device (scope «llm»).
//   takeRecording          one /api/transcribe recording against the global monthly cap (20,000).
// Nothing here stores or logs a question or an address: the per-device keys are the daily HMAC of keys.ts.
import limits from './config/limits.json'
import llmConfig from './config/llm.json'
import type { Env } from './index'
import { deviceKey, riyadhDay, riyadhMonth } from './lib/keys.ts'
import { priceOf, type ModelEnv } from './model-swap'

/** Why a new model call is not made: the monthly budget is spent (503), a burst (429), or the day's 60 (429). */
export type NewCallRefusal = 'monthly_cap' | 'burst' | 'answers_limited'

/** Count one request against a per-device daily counter; returns the new count. */
export async function bump(env: Env, salt: string, ip: string, scope: string): Promise<number> {
  const day = riyadhDay()
  const key = `${scope}:${await deviceKey(salt, ip, day)}`
  const row = await env.DB.prepare(
    'INSERT INTO usage_daily (day, ip_hash, count) VALUES (?, ?, 1) ON CONFLICT(day, ip_hash) DO UPDATE SET count = count + 1 RETURNING count',
  )
    .bind(day, key)
    .first<{ count: number }>()
  return row?.count ?? 1
}

/** The configured model's published price: the unit the month's tokens are kept in. */
function basePrice() {
  const p = priceOf(llmConfig.model)
  if (!p) throw new Error(`no price for ${llmConfig.model} in limits.json`)
  return p
}

/** A call's tokens as the month's row keeps them. The row does not say which model took a token, so a dearer model's
 *  (src/model-swap.ts, LLM_MODEL_PRICE) are written as the tokens of the configured model that cost the same, when the
 *  call is made: what was paid stays counted after the model changes back. A cheaper model's count as they are: above
 *  what was paid, never below. */
export function monthTokens(model: string, usage: { in: number; out: number }, env: ModelEnv = {}): { in: number; out: number } {
  const base = basePrice()
  const p = priceOf(model, env) ?? base
  return { in: Math.ceil(usage.in * Math.max(1, p.input / base.input)), out: Math.ceil(usage.out * Math.max(1, p.output / base.output)) }
}

/** Dollars of the month's row (monthTokens) at the configured model's published price (limits.json, with its source). */
export function spentUsd(tokensIn: number, tokensOut: number): number {
  const p = basePrice()
  return (tokensIn * p.input + tokensOut * p.output) / 1_000_000
}

/** True once this Riyadh month's recorded tokens have cost the monthly budget. Read by the month key. */
export async function overBudget(env: Env): Promise<boolean> {
  const row = await env.DB.prepare('SELECT tokens_in, tokens_out FROM usage_monthly WHERE month = ?')
    .bind(riyadhMonth())
    .first<{ tokens_in: number; tokens_out: number }>()
  return spentUsd(row?.tokens_in ?? 0, row?.tokens_out ?? 0) >= limits.monthlyBudgetUsd
}

/** One new answer counted against the device's minute (BURST), and whether it is past the minute's six. */
export async function overBurst(env: Env, request: Request): Promise<boolean> {
  if (!env.BURST) return false
  const key = `llm:${await deviceKey(env.IP_SALT!, request.headers.get('cf-connecting-ip') ?? 'unknown', riyadhDay())}`
  return env.BURST.limit({ key }).then(
    (r) => !r.success,
    () => false,
  )
}

/** Checked right before a new model call; null lets it through. `exempt` (the evaluation runner, only while the admin
 *  routes are open and with the token) skips the per-device limits, never the budget. The burst is checked before the
 *  day's counter, so a call refused for a burst does not use one of the day's 60. Without the BURST binding (tests that
 *  do not give one, or wrangler's top-level configuration, which is frozen) there is no burst limit, and a failure of
 *  the binding lets the call through, as the binding itself is permissive by design; the daily and monthly limits stay. */
export async function newCallRefusal(env: Env, request: Request, exempt = false, burst = true): Promise<NewCallRefusal | null> {
  if (await overBudget(env)) return 'monthly_cap'
  if (exempt) return null
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
  // With the queue (src/queue.ts) a burst waits its turn and is not refused (add-on 0071-add4 §3): `burst` false.
  if (burst && (await overBurst(env, request))) return 'burst'
  if ((await bump(env, env.IP_SALT!, ip, 'llm')) > limits.newAnswersPerDevice) return 'answers_limited'
  return null
}

/** One recording against the global monthly cap, in one statement: counted and true while under the cap; false at the
 *  cap, and then not counted. If the table is missing (migration 0015 not applied yet), true: the per-device daily
 *  limit still holds. */
export async function takeRecording(env: Env): Promise<boolean> {
  try {
    const row = await env.DB.prepare(
      'INSERT INTO recordings_monthly (month, count) VALUES (?, 1) ON CONFLICT(month) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count',
    )
      .bind(riyadhMonth(), limits.monthlyRecordings)
      .first<{ count: number }>()
    return row !== null
  } catch {
    console.log(JSON.stringify({ evt: 'recordings_count_failed' }))
    return true
  }
}
