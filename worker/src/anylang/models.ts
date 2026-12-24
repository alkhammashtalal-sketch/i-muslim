// One call to a Workers AI text model for the any-language layer (add-on 0072-add179): the runtime model (DeepSeek,
// llm.json) translates, another model reviews (anylang.json reviewModel). The two families answer in two shapes:
// DeepSeek and Gemma as chat completions (choices[0].message.content), gpt-oss as the Responses API (output[] of
// message items with output_text parts). Both shapes are read here, and the JSON inside the reply (a ```json fence
// allowed). Temperature 0, JSON asked for; no retry but the one Workers AI's minute limit (3021) calls for, and the next
// model when Workers AI says this one is gone (src/model-swap.ts). The reply names the model that answered.
import type { ChatMessage, Usage } from '../llm'
import cfg from '../config/anylang.json'
import { isGone, modelNow, nextModel, priceOf, RATE_RETRY_MS, reviewerNow, type ModelEnv } from '../model-swap'

export type ModelReply = { ok: true; raw: unknown; text: string; usage: Usage; ms: number; model: string } | { ok: false; error: string; usage: Usage; ms: number; model: string }

type AiLike = { run: (model: string, input: unknown) => Promise<unknown> }

/** The text of a reply in either shape. */
export function replyText(body: unknown): string | null {
  const b = body as Record<string, unknown> | null
  if (!b) return null
  const choice = (b.choices as { message?: { content?: unknown } }[] | undefined)?.[0]?.message?.content
  if (typeof choice === 'string') return choice
  if (typeof b.response === 'string') return b.response
  if (b.response && typeof b.response === 'object') return JSON.stringify(b.response)
  if (typeof b.output_text === 'string') return b.output_text
  const output = b.output as { type?: string; content?: { type?: string; text?: string }[] }[] | undefined
  if (Array.isArray(output)) {
    const parts = output.filter((o) => o?.type === 'message').flatMap((o) => o.content ?? []).filter((c) => typeof c?.text === 'string')
    if (parts.length) return parts.map((c) => c.text).join('')
  }
  return null
}

export function replyUsage(body: unknown): Usage {
  const u = (body as { usage?: Record<string, number> } | null)?.usage ?? {}
  return { in: u.prompt_tokens ?? u.input_tokens ?? 0, out: u.completion_tokens ?? u.output_tokens ?? 0 }
}

/** The JSON object inside a reply's text (a fence or prose around it allowed), or null. */
export function jsonIn(text: string): unknown {
  const t = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '')
  try {
    return JSON.parse(t)
  } catch {
    const a = t.indexOf('{')
    const z = t.lastIndexOf('}')
    if (a < 0 || z <= a) return null
    try {
      return JSON.parse(t.slice(a, z + 1))
    } catch {
      return null
    }
  }
}

/** The request body each model family takes. */
export function inputFor(model: string, messages: ChatMessage[], maxTokens: number): Record<string, unknown> {
  if (model.startsWith('@cf/openai/gpt-oss')) {
    // The Responses API: the system message as instructions, low reasoning (its reasoning is billed as output).
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n')
    const user = messages.filter((m) => m.role !== 'system').map((m) => m.content).join('\n')
    return { instructions: system, input: user, reasoning: { effort: 'low' }, max_output_tokens: maxTokens, temperature: 0 }
  }
  if (model.startsWith('@cf/deepseek-ai/')) {
    return { messages, temperature: 0, max_completion_tokens: maxTokens, response_format: { type: 'json_object' }, chat_template_kwargs: { thinking: false } }
  }
  return { messages, temperature: 0, max_tokens: maxTokens, response_format: { type: 'json_object' } }
}

/** One call; never throws. */
export async function runModel(env: ModelEnv & { AI: Ai | AiLike }, asked: string, messages: ChatMessage[], maxTokens = cfg.maxTokensPart, timeoutMs = cfg.timeoutMs): Promise<ModelReply> {
  const t0 = Date.now()
  let model = modelNow(env, asked)
  // no model reviews its own words (model-swap.ts): with no other one there is no review, no call and nothing kept
  if (asked === cfg.reviewModel && !reviewerNow(env)) return { ok: false, error: 'no_reviewer', usage: { in: 0, out: 0 }, ms: 0, model }
  let retried = false
  for (;;) {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), timeoutMs)
      })
      const body = await Promise.race([(env.AI as AiLike).run(model, inputFor(model, messages, maxTokens)), timeout])
      const usage = replyUsage(body)
      const text = replyText(body)
      if (text === null) return { ok: false, error: 'no_content', usage, ms: Date.now() - t0, model }
      const raw = jsonIn(text)
      if (raw === null) return { ok: false, error: 'bad_json', usage, ms: Date.now() - t0, model }
      return { ok: true, raw, text, usage, ms: Date.now() - t0, model }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (!retried && message.includes('3021')) {
        retried = true
        await new Promise((r) => setTimeout(r, RATE_RETRY_MS))
        continue
      }
      const next = isGone(message) ? nextModel(env, asked, model) : null
      if (next) {
        model = next
        continue
      }
      return { ok: false, error: message === 'timeout' ? 'timeout' : `ai_error: ${message.slice(0, 160)}`, usage: { in: 0, out: 0 }, ms: Date.now() - t0, model }
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }
  }
}

/** Dollars of a call at the model's published price (anylang.json and limits.json, with their source; model-swap.ts). */
export function costUsd(model: string, usage: Usage, env?: ModelEnv): number {
  const p = priceOf(model, env)
  if (!p) return 0
  return (usage.in * p.input + usage.out * p.output) / 1_000_000
}
