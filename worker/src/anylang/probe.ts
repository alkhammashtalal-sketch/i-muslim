// POST /api/anylang/probe: the model quality test's one door to the models (scripts/anylang/quality-test.mjs, add-on
// 0072-add179 §1), through a local `scripts/wr.sh dev --remote --env v11 -c ../scripts/anylang/probe-preview.jsonc`
// preview only: it answers only while ANYLANG_PROBE is "on" and the request carries ANYLANG_PROBE_TOKEN, two vars
// that preview alone sets (--var); no wrangler.jsonc environment has them (worker/test/anylang-1.3.test.ts), so on
// next, v11 and production the path is a 404 like any unknown one. It builds the prompts here (prompts.ts), never
// takes a prompt from the caller, and calls only the two models of config/anylang.json. Nothing is stored.
import cfg from '../config/anylang.json'
import type { Env } from '../index'
import { runModel } from './models'
import { backMessages, glossaryMessages, translateContentMessages, translateUiMessages, type Target } from './prompts'

type ProbeEnv = Env & { ANYLANG_PROBE?: string; ANYLANG_PROBE_TOKEN?: string }
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

/** Open only in its local preview (decision 220 (ب)): the switch and its token, and a Worker that binds neither D1 nor
 *  static assets, as scripts/anylang/probe-preview.jsonc alone does. Every deployed environment of worker/wrangler.jsonc
 *  binds both (worker/test/anylang-cap35-1.3.test.ts holds that), so there the door stays shut even if the switch and a
 *  token were ever set: its calls would spend outside the layer's lifetime $35. Anything else: shut. */
export const probeOpen = (env: Env, request: Request): boolean => {
  const e = env as ProbeEnv
  const bound = env as unknown as Record<string, unknown>
  if (bound.DB !== undefined || bound.ASSETS !== undefined) return false
  const token = e.ANYLANG_PROBE_TOKEN ?? ''
  return e.ANYLANG_PROBE === 'on' && token.length >= 16 && request.headers.get('x-probe-token') === token
}

export async function handleProbe(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname !== '/api/anylang/probe' || request.method !== 'POST') return null
  if (!probeOpen(env, request)) return null
  const body = (await request.json().catch(() => null)) as { task?: string; model?: string; target?: Target; items?: unknown } | null
  const items = Array.isArray(body?.items) && body!.items.every((x) => typeof x === 'string') ? (body!.items as string[]) : []
  const t = body?.target
  const models = [cfg.translateModel, cfg.reviewModel, ...Object.keys(cfg.prices)]
  const model = body?.model ?? (body?.task === 'back' ? cfg.reviewModel : cfg.translateModel)
  if (!models.includes(model)) return json({ ok: false, error: 'model not allowed' }, 400)
  if (items.length > 80) return json({ ok: false, error: 'too many items' }, 400)
  // an interface string's Arabic never reaches a model (method2.ts masks it on the routes; this door has no mask)
  if (body?.task === 'translate-ui' && items.some((x) => /\p{Script=Arabic}/u.test(x))) return json({ ok: false, error: 'arabic in an interface item' }, 400)
  const target = t && typeof t.code === 'string' && typeof t.english === 'string' && typeof t.script === 'string' ? t : null
  const messages =
    body?.task === 'ping'
      ? [{ role: 'user' as const, content: 'Reply as JSON: {"items": ["ok"]}' }]
      : body?.task === 'back'
        ? backMessages(items)
        : body?.task === 'glossary' && target
          ? glossaryMessages(target)
          : body?.task === 'translate-ui' && target
            ? translateUiMessages(target, items)
            : body?.task === 'translate-content' && target
              ? translateContentMessages(target, items)
              : null
  if (!messages) return json({ ok: false, error: 'bad task' }, 400)
  const r = await runModel(env.AI, model, messages)
  return json(r)
}
