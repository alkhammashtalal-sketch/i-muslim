// When Cloudflare stops a model (review 24 December 2026, «سنة بلا تحديث»). On 20 November 2026 Workers AI retired
// deepseek-v4-flash-0731 with fifteen days' notice; a retired model answers every call with error 5028, and an unknown
// one with 5007 (both read from the live binding on 24 December 2026). So that the app goes on without an update and
// without a deploy, every text model call asks here which model to use:
//   1. LLM_MODEL, a variable of the Worker (the dashboard, or a secret, which no later deploy removes), when it names a
//      model whose price is known: in limits.json or anylang.json, or in LLM_MODEL_PRICE ("input/output" dollars per
//      million tokens, e.g. "0.30/1.20"). Without a price it is not used: the monthly budget is counted by it.
//   2. llm.json "model".
//   3. llm.json "successors", in order: a call refused because its model is gone is made again at once with the next one,
//      and this isolate then goes straight to it for an hour before trying the first again.
// The reviewer (anylang.json reviewModel) has no successor of its own accord: it is the check on what the runtime model
// writes, and a model nobody measured does not become that check by itself. REVIEW_MODEL (a priced model other than the
// runtime one) names another, and when that one is gone the configured reviewer is asked again. No path lets a model
// review itself: where the runtime model is the reviewer too, there is no reviewer (reviewerNow null). Until there is one
// nothing new is made or stored, nothing is paid for, and the reader sees what is stored, else the English.
// The embeddings (bge-m3) have no successor either: another model's vectors do not match the index (docs/REMOTE-SWITCHES.md).
import anylang from './config/anylang.json'
import limits from './config/limits.json'
import llm from './config/llm.json'

export type Price = { input: number; output: number }
export type ModelEnv = { LLM_MODEL?: string; LLM_MODEL_PRICE?: string; REVIEW_MODEL?: string }

// Workers AI allows 20 requests a minute for the runtime model, for the whole account; a request over it fails at once
// with "3021: rate limiting". One retry after this pause absorbs a short burst; no other failure is retried but a model gone.
export const RATE_RETRY_MS = 3_000
/** How long an isolate keeps away from a model it found gone. */
export const GONE_MS = 60 * 60_000

/** True for Workers AI's answers that the model itself is not there: 5028 (deprecated), 5007 (no such model), 3042
 *  (invalid model id). Not a limit, a timeout, no capacity or a bad input: those say nothing about the model. */
export const isGone = (message: string): boolean => /(?:^|[\s:])(?:5028|5007|3042):/.test(message)

const LISTED: Record<string, Price> = { ...anylang.prices, ...limits.llmPriceUsdPerMTokens }

/** The published price of a model: the files', else LLM_MODEL_PRICE for the model LLM_MODEL names. Null: not known. */
export function priceOf(model: string, env?: ModelEnv): Price | null {
  if (LISTED[model]) return LISTED[model]
  if (env?.LLM_MODEL?.trim() !== model) return null
  const m = /^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/.exec(env.LLM_MODEL_PRICE ?? '')
  const price = m && { input: Number(m[1]), output: Number(m[2]) }
  return price && price.input > 0 && price.output > 0 ? price : null
}

const goneUntil = new Map<string, number>()
const isUp = (model: string) => (goneUntil.get(model) ?? 0) <= Date.now()

/** The runtime models in the order they are used. */
function runtimeChain(env: ModelEnv): string[] {
  const asked = env.LLM_MODEL?.trim()
  return [...new Set([...(asked && priceOf(asked, env) ? [asked] : []), llm.model, ...llm.successors])]
}

/** The model that reviews what the runtime model writes, or null: none that is up, priced and other than the runtime one. */
export function reviewerNow(env: ModelEnv): string | null {
  const writer = modelNow(env, llm.model)
  const asked = env.REVIEW_MODEL?.trim()
  return [...(asked && priceOf(asked, env) ? [asked] : []), anylang.reviewModel].find((m) => m !== writer && isUp(m)) ?? null
}

/** True while a text can be written and reviewed: both models up. A failure while this is false is not the text's own. */
export const canReview = (env: ModelEnv): boolean => isUp(modelNow(env, llm.model)) && reviewerNow(env) !== null

/** The model a call for `model` goes to now. A name that is neither the runtime model nor the reviewer (the evaluation
 *  runner's, a probe's) is used as it is. */
export function modelNow(env: ModelEnv, model: string): string {
  if (model === llm.model) {
    const chain = runtimeChain(env)
    return chain.find(isUp) ?? chain[0]
  }
  // with no reviewer the name stays, and models.ts runModel makes no call
  if (model === anylang.reviewModel) return reviewerNow(env) ?? model
  return model
}

/** `used`, called for `model`, was answered as gone: remembered here, and the model to call instead, or null. */
export function nextModel(env: ModelEnv, model: string, used: string): string | null {
  goneUntil.set(used, Date.now() + GONE_MS)
  const next = modelNow(env, model)
  const found = next !== used && isUp(next) ? next : null
  console.log(JSON.stringify({ evt: 'model_gone', model: used, next: found }))
  return found
}

/** For the tests: an isolate that has found nothing gone. */
export const forgetGone = (): void => goneUntil.clear()
