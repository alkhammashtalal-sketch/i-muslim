// «ماذا لو أُوقف النموذج المثبّت؟» (relay/w1/topics/final-review-1224.md أ2): Workers AI's own words for a retired model
// (5028) and an unknown one (5007), read from the live binding on 24 December 2026, and what the Worker does with them.
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runModel } from '../src/anylang/models'
import anylang from '../src/config/anylang.json'
import limits from '../src/config/limits.json'
import llm from '../src/config/llm.json'
import type { Env } from '../src/index'
import { spentUsd } from '../src/limits'
import { callLlm, listModels } from '../src/llm'
import { forgetGone, GONE_MS, isGone, modelNow, priceOf } from '../src/model-swap'
import { SqliteD1 } from './d1-sqlite'

const FIRST = llm.model
const NEXT = llm.successors[0]
const RETIRED = `5028: ${FIRST} was deprecated on 2027-05-30. See the model catalog for alternatives: https://developers.cloudflare.com/workers-ai/models/`
const UNKNOWN = `5007: No such model ${FIRST} or task`

type Call = { model: string; input: Record<string, unknown> }
/** An environment whose AI answers for every model but those in `dead`, which fail with their message. */
function envWith(dead: Record<string, string>, vars: Record<string, string> = {}, calls: Call[] = []): Env {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE usage_monthly (month TEXT PRIMARY KEY, llm_calls INTEGER NOT NULL DEFAULT 0, tokens_in INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0)')
  const AI = {
    run: async (model: string, input: Record<string, unknown>) => {
      calls.push({ model, input })
      if (dead[model]) throw new Error(dead[model])
      if (model.startsWith('@cf/openai/gpt-oss')) return { output: [{ type: 'message', content: [{ type: 'output_text', text: '```json\n{"level":"A"}\n```' }] }], usage: { input_tokens: 5, output_tokens: 2 } }
      return { choices: [{ finish_reason: 'stop', message: { content: '{"level":"A"}' } }], usage: { prompt_tokens: 5, completion_tokens: 2 } }
    },
  }
  return { DB: new SqliteD1(db) as unknown as D1Database, AI, LLM_MODE: 'live', ...vars } as unknown as Env
}
const ask = (env: Env) => callLlm(env, [{ role: 'system', content: 's' }, { role: 'user', content: 'q' }], ['quran:5:6'], 'ar', 200)

beforeEach(() => {
  forgetGone()
  vi.useRealTimers()
  vi.spyOn(console, 'log').mockImplementation(() => undefined)
})

describe('the runtime model is stopped', () => {
  it.each([RETIRED, UNKNOWN])('the question is answered by the successor in the same request: %s', async (message) => {
    const calls: Call[] = []
    const env = envWith({ [FIRST]: message }, {}, calls)
    const r = await ask(env)
    expect(calls.map((c) => c.model)).toEqual([FIRST, NEXT])
    expect(r).toMatchObject({ raw: { level: 'A' }, model: NEXT })
    expect(calls[1].input).toEqual(calls[0].input) // the same request, the same rules (temperature 0, JSON, no reasoning)
    expect(console.log).toHaveBeenCalledWith(JSON.stringify({ evt: 'model_gone', model: FIRST, next: NEXT }))
  })

  it('the next question goes straight to the successor, and after an hour the first is tried again', async () => {
    const calls: Call[] = []
    const env = envWith({ [FIRST]: RETIRED }, {}, calls)
    await ask(env)
    calls.length = 0
    await ask(env)
    expect(calls.map((c) => c.model)).toEqual([NEXT])
    vi.useFakeTimers({ now: Date.now() + GONE_MS + 1, toFake: ['Date'] })
    calls.length = 0
    await ask(env)
    expect(calls.map((c) => c.model)).toEqual([FIRST, NEXT])
  })

  it('the translation layer changes with it and says which model wrote', async () => {
    const calls: Call[] = []
    const env = envWith({ [FIRST]: RETIRED }, {}, calls)
    const r = await runModel(env, anylang.translateModel, [{ role: 'user', content: 'q' }])
    expect(r).toMatchObject({ ok: true, model: NEXT })
    expect(modelNow(env, anylang.translateModel)).toBe(NEXT)
    expect(calls.map((c) => c.model)).toEqual([FIRST, NEXT])
  })

  it('all of them gone: one failure, no loop, and the caller abstains as before', async () => {
    const calls: Call[] = []
    const r = await ask(envWith({ [FIRST]: RETIRED, [NEXT]: UNKNOWN }, {}, calls))
    expect(calls.map((c) => c.model)).toEqual([FIRST, NEXT])
    expect(r.raw).toBeNull()
    expect(r.error).toMatch(/^ai_error: 5007/)
  })

  it('a limit, a timeout, no capacity or a bad input changes nothing', async () => {
    for (const m of ['3040: Capacity temporarily exceeded, please try again.', '3036: You have used up your daily free allocation of 10,000 neurons', '5004: Invalid data type', 'timeout', 'request 15028 failed']) {
      expect(isGone(m), m).toBe(false)
    }
    const calls: Call[] = []
    await ask(envWith({ [FIRST]: '3040: Capacity temporarily exceeded' }, {}, calls))
    expect(calls.map((c) => c.model)).toEqual([FIRST])
  })
})

describe('another model named from the server, without a deploy of the code', () => {
  it('LLM_MODEL with a known price is used first; when it is gone the configured model answers', async () => {
    const calls: Call[] = []
    expect((await ask(envWith({}, { LLM_MODEL: NEXT }, calls))).model).toBe(NEXT)
    expect(calls.map((c) => c.model)).toEqual([NEXT])
    calls.length = 0
    expect((await ask(envWith({ [NEXT]: RETIRED }, { LLM_MODEL: NEXT }, calls))).model).toBe(FIRST)
  })

  it('a model of another family gets its own request and its reply is read', async () => {
    const calls: Call[] = []
    const r = await ask(envWith({}, { LLM_MODEL: '@cf/openai/gpt-oss-120b' }, calls))
    expect(r).toMatchObject({ raw: { level: 'A' }, usage: { in: 5, out: 2 }, model: '@cf/openai/gpt-oss-120b' })
    expect(calls[0].input).toHaveProperty('instructions', 's')
  })

  it('a model with no known price is not used; LLM_MODEL_PRICE makes it usable and counts it', () => {
    const name = '@cf/deepseek-ai/deepseek-v5'
    expect(modelNow({ LLM_MODEL: name }, FIRST)).toBe(FIRST)
    for (const bad of ['', '0/0', '0.3', 'free', '-1/2']) expect(modelNow({ LLM_MODEL: name, LLM_MODEL_PRICE: bad }, FIRST), bad).toBe(FIRST)
    const env = { LLM_MODEL: name, LLM_MODEL_PRICE: '0.60 / 2.40' }
    expect(modelNow(env, FIRST)).toBe(name)
    expect(spentUsd(1_000_000, 1_000_000, env)).toBeCloseTo(3)
    expect(spentUsd(1_000_000, 1_000_000)).toBeCloseTo(1.5)
    // a cheaper one never makes the month look cheaper than the configured price
    expect(spentUsd(1_000_000, 1_000_000, { LLM_MODEL: name, LLM_MODEL_PRICE: '0.01/0.01' })).toBeCloseTo(1.5)
  })

  it('the reviewer changes only by REVIEW_MODEL, never to the model it reviews', () => {
    const reviewer = anylang.reviewModel
    expect(modelNow({}, reviewer)).toBe(reviewer)
    expect(modelNow({ REVIEW_MODEL: '@cf/google/gemma-4-26b-a4b-it' }, reviewer)).toBe('@cf/google/gemma-4-26b-a4b-it')
    expect(modelNow({ REVIEW_MODEL: FIRST }, reviewer)).toBe(reviewer)
    expect(modelNow({ REVIEW_MODEL: '@cf/x/unpriced' }, reviewer)).toBe(reviewer)
  })
})

it('every successor has a price in both files, is not the first model, and is what the health check reports', async () => {
  expect(llm.successors.length).toBeGreaterThan(0)
  for (const m of llm.successors) {
    expect(m).not.toBe(FIRST)
    expect(limits.llmPriceUsdPerMTokens).toHaveProperty([m])
    expect(anylang.prices).toHaveProperty([m])
    expect(priceOf(m)).not.toBeNull()
  }
  expect(await listModels(envWith({ [FIRST]: RETIRED }))).toMatchObject({ ok: true, models: [NEXT] })
})
