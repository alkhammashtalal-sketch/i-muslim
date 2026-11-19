// The model quality test (add-on 0072-add179 §1: «كل منها يجتاز اختبار جودة النموذج: عينة 20 جملة بترجمة عكسية»).
// For each candidate language of shared/world-langs.json (and a few of the 32 as controls): the fixed sample of
// scripts/anylang/quality-sample.json (12 interface sentences from English, 8 explanation sentences from Arabic)
// translated by the runtime model (config/anylang.json translateModel), then reviewed by another model in a fresh call
// that sees only the translation (reviewModel): it names the language and translates it back into English. Scored:
//   ident     the reviewer names the language asked for (prompts.ts sameLang);
//   checks    each string's checks (text.ts checkItem: placeholders, script, no Arabic inside, not English left);
//   chrF      each back-translation against its English (the source for the interface, the reviewed English for the
//             explanations), 0..1.
// PASS: ident, at least 18 of 20 strings pass their checks, mean chrF ≥ 0.50 and at least 15 of 20 strings ≥ 0.40.
// A failed call (no reply, bad JSON) counts its strings as failed; a failure of the service itself (8004, a timeout) is
// tried once more after the pace; the language is not tried again in the same run.
//
// Through a local preview of the Worker on env v11 (next is frozen), the AI binding alone:
//   cd worker && npx vite-node ../scripts/anylang/quality-test.ts [--controls] [--only xx,yy] [--max-per-min 6]
//            [--resume] [--url http://127.0.0.1:8811 --token <t>]
// Without --url it starts the preview itself (scripts/wr.sh dev --remote --env v11 -c ../scripts/anylang/probe-preview.jsonc
// with a one-time token) and stops it at the end. Paced at --max-per-min requests a minute at most (6 by default: one
// request starts at least 10 s after the one before). Every reply is kept in data/raw/anylang-quality/<day>/ (outside
// git); the summary, with the tokens and their cost, in scripts/anylang/quality-results.json. Then
// node scripts/anylang/world-langs-build.mjs lists the languages that passed.
import { spawn, type ChildProcess } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import cfg from '../../worker/src/config/anylang.json'
import { costUsd } from '../../worker/src/anylang/models'
import { itemsOf, sameLang } from '../../worker/src/anylang/prompts'
import { checkItem, chrf, mean } from '../../worker/src/anylang/text'
import world from '../../shared/world-langs.json'
import sample from './quality-sample.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const arg = (k: string, d?: string) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const flag = (k: string) => process.argv.includes(k)
const DAY = new Date().toISOString().slice(0, 10)
const RAW = path.join(ROOT, 'data/raw/anylang-quality', DAY)
fs.mkdirSync(RAW, { recursive: true })
// --part k/n: this run takes every n-th language from the k-th (two runs side by side, each at its own share of the pace,
// their sum within it), into quality-results.part<k>.json; merged by --merge into quality-results.json.
const PART = arg('--part')?.split('/').map(Number) ?? null
const RESULTS_MAIN = path.join(ROOT, 'scripts/anylang/quality-results.json')
const RESULTS = PART ? path.join(ROOT, `scripts/anylang/quality-results.part${PART[0]}.json`) : RESULTS_MAIN
const PER_MIN = Number(arg('--max-per-min', '6'))
const GAP_MS = Math.ceil(60_000 / Math.min(6, Math.max(1, PER_MIN)))

export const THRESHOLD = { meanChrf: 0.5, itemChrf: 0.4, itemsAbove: 15, checksOk: 18, ident: true }
// The controls: languages of the 32 the test must pass for its line to mean anything (four reviewed, four still in
// draft for method 2), run first with --controls.
const CONTROLS = ['fr', 'sw', 'tr', 'id', 'am', 'yo', 'ha', 'so', 'ps', 'ta']

type Lang = (typeof world.langs)[number]
type Call = { ok: boolean; raw?: unknown; error?: string; usage: { in: number; out: number }; ms: number; model: string }
type LangResult = {
  pass: boolean
  score: number
  why: string | null
  ident: string | null
  checksOk: number
  above: number
  items: { src: string; out: string | null; back: string | null; chrf: number; problem: string | null }[]
  calls: number
  tokens: Record<string, { in: number; out: number }>
  costUsd: number
  model: string
  reviewer: string
  at: string
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let lastStart = 0
let requests = 0
async function probe(base: string, token: string, body: unknown): Promise<Call> {
  // one more try, after the pace, for a failure of the service itself (8004 «Internal server error», a timeout), never for
  // a reply that is there but wrong
  const first = await probeOnce(base, token, body)
  if (first.ok || !/ai_error|timeout|fetch|http_5/.test(first.error ?? '')) return first
  return probeOnce(base, token, body)
}
async function probeOnce(base: string, token: string, body: unknown): Promise<Call> {
  const wait = lastStart + GAP_MS - Date.now()
  if (wait > 0) await sleep(wait)
  lastStart = Date.now()
  requests++
  try {
    const r = await fetch(`${base}/api/anylang/probe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-probe-token': token },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(150_000),
    })
    const j = (await r.json().catch(() => null)) as Call | null
    if (!j) return { ok: false, error: `http_${r.status}`, usage: { in: 0, out: 0 }, ms: 0, model: '' }
    return j
  } catch (e) {
    return { ok: false, error: `fetch: ${String(e instanceof Error ? e.message : e).slice(0, 120)}`, usage: { in: 0, out: 0 }, ms: 0, model: '' }
  }
}

async function startPreview(port: number, token: string): Promise<ChildProcess> {
  const log = fs.openSync(path.join(RAW, 'preview.log'), 'a')
  const child = spawn(
    'bash',
    [path.join(ROOT, 'scripts/wr.sh'), 'dev', '--remote', '--env', 'v11', '-c', '../scripts/anylang/probe-preview.jsonc', '--ip', '127.0.0.1', '--port', String(port), '--var', 'ANYLANG_PROBE:on', '--var', `ANYLANG_PROBE_TOKEN:${token}`, '--show-interactive-dev-session=false'],
    { cwd: path.join(ROOT, 'worker'), stdio: ['ignore', log, log], detached: false },
  )
  for (let i = 0; i < 90; i++) {
    if (child.exitCode !== null) throw new Error(`the preview stopped (see ${path.join(RAW, 'preview.log')})`)
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(4000) })
      if (r.ok) return child
    } catch {
      // not up yet
    }
    await sleep(2000)
  }
  child.kill()
  throw new Error('the preview did not answer /api/health in 180 s')
}

function judge(l: Lang, ui: Call, content: Call, back: Call | null): LangResult {
  const uiSrc = sample.ui
  const ct = sample.content
  const uiOut = ui.ok ? itemsOf(ui.raw, uiSrc.length) : null
  const ctOut = content.ok ? itemsOf(content.raw, ct.length) : null
  const outs = [...(uiOut ?? uiSrc.map(() => null)), ...(ctOut ?? ct.map(() => null))]
  const backItems = back?.ok ? itemsOf(back.raw, outs.length) : null
  const ident = back?.ok ? String((back.raw as { lang?: unknown })?.lang ?? '') : null
  const items = outs.map((out, i) => {
    const isUi = i < uiSrc.length
    const src = isUi ? uiSrc[i] : ct[i - uiSrc.length].ar
    const english = isUi ? uiSrc[i] : ct[i - uiSrc.length].en
    const problem = out === null ? 'no_reply' : checkItem(out, { src: isUi ? src : '', english, script: l.script, lang: l.code })
    const b = backItems?.[i] ?? null
    return { src, out, back: b, chrf: b ? Math.round(chrf(b, english) * 1000) / 1000 : 0, problem }
  })
  const score = Math.round(mean(items.map((x) => x.chrf)) * 1000) / 1000
  const checksOk = items.filter((x) => !x.problem).length
  const above = items.filter((x) => x.chrf >= THRESHOLD.itemChrf).length
  const identOk = sameLang(l.code, ident)
  const why = !ui.ok || !content.ok ? `translate failed: ${ui.error ?? content.error}` : !uiOut || !ctOut ? 'translate: wrong item count' : !back?.ok ? `review failed: ${back?.error ?? 'not run'}` : !backItems ? 'review: wrong item count' : !identOk ? `reviewer named ${ident || 'none'}` : checksOk < THRESHOLD.checksOk ? `checks ${checksOk}/20 (${[...new Set(items.map((x) => x.problem).filter(Boolean))].join(', ')})` : score < THRESHOLD.meanChrf ? `mean chrF ${score}` : above < THRESHOLD.itemsAbove ? `${above}/20 strings at chrF ≥ ${THRESHOLD.itemChrf}` : null
  const tokens: Record<string, { in: number; out: number }> = {}
  let cost = 0
  for (const c of [ui, content, back].filter((x): x is Call => !!x)) {
    const m = c.model || cfg.translateModel
    tokens[m] ??= { in: 0, out: 0 }
    tokens[m].in += c.usage?.in ?? 0
    tokens[m].out += c.usage?.out ?? 0
    cost += costUsd(m, c.usage ?? { in: 0, out: 0 })
  }
  return { pass: why === null, score, why, ident, checksOk, above, items, calls: back ? 3 : 2, tokens, costUsd: Math.round(cost * 1e6) / 1e6, model: cfg.translateModel, reviewer: cfg.reviewModel, at: new Date().toISOString() }
}

async function main() {
  const only = arg('--only')?.split(',')
  if (flag('--merge')) return merge()
  const pool = world.langs.filter((l) => (flag('--controls') ? CONTROLS.includes(l.code) : only ? only.includes(l.code) : l.tier !== 'reviewed')).filter((_, i) => !PART || i % PART[1] === PART[0])
  const prev = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : { langs: {}, controls: {} }
  const main = fs.existsSync(RESULTS_MAIN) ? JSON.parse(fs.readFileSync(RESULTS_MAIN, 'utf8')) : { langs: {}, controls: {} }
  const done = new Set(flag('--resume') ? Object.keys({ ...prev.langs, ...prev.controls, ...main.langs, ...main.controls }) : [])
  let base = arg('--url')
  let token = arg('--token') ?? ''
  let child: ChildProcess | null = null
  if (!base) {
    token = crypto.randomBytes(24).toString('hex')
    const port = Number(arg('--port', '8811'))
    child = await startPreview(port, token)
    base = `http://127.0.0.1:${port}`
    console.log(`preview of env v11 up on ${base}`)
  }
  const t0 = new Date().toISOString()
  try {
    for (const l of pool) {
      if (done.has(l.code)) continue
      const target = { code: l.code, english: l.english, script: l.script }
      const ui = await probe(base, token, { task: 'translate-ui', target, items: sample.ui })
      const content = await probe(base, token, { task: 'translate-content', target, items: sample.content.map((c) => c.ar) })
      const uiOut = ui.ok ? itemsOf(ui.raw, sample.ui.length) : null
      const ctOut = content.ok ? itemsOf(content.raw, sample.content.length) : null
      const back = uiOut && ctOut ? await probe(base, token, { task: 'back', items: [...uiOut, ...ctOut] }) : null
      const res = judge(l, ui, content, back)
      fs.writeFileSync(path.join(RAW, `${l.code}.json`), JSON.stringify({ lang: l.code, ui, content, back, res }, null, 1))
      const cur = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : { langs: {}, controls: {} }
      const slot = CONTROLS.includes(l.code) && l.tier === 'reviewed' ? 'controls' : 'langs'
      cur[slot] ??= {}
      const { items, ...summary } = res
      cur[slot][l.code] = { ...summary, sample: items.slice(0, 2).concat(items.slice(12, 13)).map((x) => ({ out: x.out, back: x.back, chrf: x.chrf })) }
      fs.writeFileSync(RESULTS, JSON.stringify(withTotals(cur, t0), null, 1) + '\n')
      console.log(`${l.code} ${res.pass ? 'PASS' : 'fail'} chrF ${res.score} checks ${res.checksOk}/20 ≥${THRESHOLD.itemChrf}: ${res.above}/20 ident ${res.ident}${res.why ? ` — ${res.why}` : ''} ($${res.costUsd})`)
    }
  } finally {
    child?.kill()
  }
}

/** The part files into quality-results.json (a language in two files: the later run). */
function merge() {
  const main = fs.existsSync(RESULTS_MAIN) ? JSON.parse(fs.readFileSync(RESULTS_MAIN, 'utf8')) : { langs: {}, controls: {} }
  for (const f of fs.readdirSync(path.dirname(RESULTS_MAIN)).filter((x) => /^quality-results\.part\d+\.json$/.test(x))) {
    const p = JSON.parse(fs.readFileSync(path.join(path.dirname(RESULTS_MAIN), f), 'utf8'))
    Object.assign(main.langs, p.langs ?? {})
    Object.assign((main.controls ??= {}), p.controls ?? {})
    main.ran = { ...(main.ran ?? {}), [`requests_${f}`]: p.ran?.requestsThisRun ?? null }
    fs.rmSync(path.join(path.dirname(RESULTS_MAIN), f))
  }
  fs.writeFileSync(RESULTS_MAIN, JSON.stringify(withTotals(main, main.ran?.firstOfThisRun ?? new Date().toISOString()), null, 1) + '\n')
  console.log(JSON.stringify(withTotals(main, '').totals))
}

function withTotals(cur: Record<string, unknown> & { langs: Record<string, LangResult>; controls?: Record<string, LangResult> }, t0: string) {
  const all = [...Object.values(cur.langs), ...Object.values(cur.controls ?? {})]
  const tokens: Record<string, { in: number; out: number }> = {}
  for (const r of all)
    for (const [m, u] of Object.entries(r.tokens ?? {})) {
      tokens[m] ??= { in: 0, out: 0 }
      tokens[m].in += u.in
      tokens[m].out += u.out
    }
  const passed = Object.entries(cur.langs).filter(([, r]) => r.pass).map(([c]) => c)
  return {
    about:
      'scripts/anylang/quality-test.ts (add-on 0072-add179 §1): the fixed 20-string sample (scripts/anylang/quality-sample.json) translated by the runtime model and back-translated by another model in a fresh call; PASS as `threshold`. `controls`: languages of the 32, run to show the line means something. Raw replies in data/raw/anylang-quality/<day>/ (outside git).',
    threshold: THRESHOLD,
    models: { translate: cfg.translateModel, review: cfg.reviewModel, prices: cfg.prices },
    ran: { ...((cur.ran as object) ?? {}), last: new Date().toISOString(), firstOfThisRun: t0, pacePerMinuteMax: Math.min(6, PER_MIN), requestsThisRun: requests },
    totals: {
      tested: Object.keys(cur.langs).length,
      passed: passed.length,
      failed: Object.keys(cur.langs).length - passed.length,
      tokens,
      costUsd: Math.round(all.reduce((a, r) => a + (r.costUsd ?? 0), 0) * 10000) / 10000,
    },
    controls: cur.controls ?? {},
    langs: cur.langs,
  }
}

await main()
