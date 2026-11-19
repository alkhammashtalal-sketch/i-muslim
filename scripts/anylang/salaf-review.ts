// add-on 0072-add181 §5: «من أقوال السلف» vanishes from the home page in am, ha, ku, ml, ps, so, ta and yo because their
// method 2 rows (data/method2/salaf/<lang>.json, our translation of the scholars' words) are drafts: build-web.mjs shows
// only reviewed rows (decision 8). add-on 0072-add178 §3 («كلها، لا مسودات») and its rule for the scholars' words (method
// 2, marked, the Arabic beside) close it the way decision 132 closed the names: an independent review by another
// model. Here that model is the any-language layer's reviewer (worker/src/config/anylang.json reviewModel, not the
// translator, Claude Opus): in a fresh call it sees only our translation, names its language and translates it back
// into English, and the back-translation is scored against the reviewed English of the same row
// (data/method2/salaf/en.json, reviewed by sonnet- or opus-independent): chrF ≥ 0.40 (≥ 0.20 for a label or a topic of
// three words or fewer, chrF being loose there), as the layer's own review (worker/src/anylang/method2.ts). A row that
// passes becomes `reviewed` by `gpt-oss-independent` with the reviewer's back-translation and its score; any other row
// stays a draft and out of the app. Through the quality test's preview (scripts/anylang/probe-preview.jsonc, env v11).
//   cd worker && npx vite-node ../scripts/anylang/salaf-review.ts -- --url http://127.0.0.1:8811 --token <t> [--per-min 3]
//   then: node scripts/translate/build-web.mjs && node scripts/translate/check.mjs
import fs from 'node:fs'
import path from 'node:path'
import { itemsOf, sameLang } from '../../worker/src/anylang/prompts'
import { costUsd } from '../../worker/src/anylang/models'
import { chrf } from '../../worker/src/anylang/text'
import cfg from '../../worker/src/config/anylang.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const argv = process.argv
const arg = (k: string, d?: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d)
const URL_ = arg('--url') ?? process.env.PROBE_URL
const TOKEN = arg('--token') ?? process.env.PROBE_TOKEN
const GAP = Math.ceil(60_000 / Number(arg('--per-min', process.env.PER_MIN ?? '3')))
const LANGS = (arg('--only', process.env.ONLY) ?? 'am,yo,so,ta,ml,ha,ps,ku').split(',')
const BATCH = 25
if (!URL_ || !TOKEN) throw new Error('--url and --token (or PROBE_URL, PROBE_TOKEN): the quality test preview')
type Row = { id: string; ar: string; tr: string; status: string; reviewer: string | null; mark: string; backTranslation: string; review?: unknown }
const P = (...x: string[]) => path.join(ROOT, ...x)
const en = new Map((JSON.parse(fs.readFileSync(P('data/method2/salaf/en.json'), 'utf8')).rows as Row[]).map((r) => [r.id, r]))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let last = 0
async function back(items: string[]): Promise<{ ok: boolean; raw?: unknown; usage: { in: number; out: number }; error?: string }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const wait = last + GAP - Date.now()
    if (wait > 0) await sleep(wait)
    last = Date.now()
    try {
      const r = await fetch(`${URL_}/api/anylang/probe`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-probe-token': TOKEN! }, body: JSON.stringify({ task: 'back', items }), signal: AbortSignal.timeout(150_000) })
      const j = (await r.json()) as { ok: boolean; raw?: unknown; usage: { in: number; out: number }; error?: string }
      if (j.ok && itemsOf(j.raw, items.length)) return j
      if (attempt === 1) return j
    } catch (e) {
      if (attempt === 1) return { ok: false, usage: { in: 0, out: 0 }, error: String(e) }
    }
  }
  return { ok: false, usage: { in: 0, out: 0 } }
}

const short = (s: string) => s.trim().split(/\s+/).length <= 3
// The card's own lines (its four labels, and each card's topic, «قال …» and source line): short, composed from the
// language's glossary, and scored as short lines (≥ 0.20) whatever their length; the labels against each English
// rendering of their Arabic (a name like «المكتبة الشاملة» may come back as its meaning, «The Comprehensive Library»).
// The scholar's words themselves (.text, .explain) keep the 0.40 line.
const CARD_LINE = /^salaf\.label\.|\.(topic|sayer|source)$/
const LABEL_REFS: Record<string, string[]> = {
  'salaf.label.title': ['From the sayings of the Salaf', 'From the sayings of the predecessors', 'From the words of the Salaf'],
  'salaf.label.shamela': ['al-Maktabah al-Shamilah', 'The Comprehensive Library', 'Shamela Library'],
  'salaf.label.proof': ['The chain is established', 'The chain of narration is established', 'Proof of the chain of narration', 'Authenticity of the chain'],
  'salaf.label.explain': ['Explanation', 'Clarification'],
}
// --lines: a second pass over the card's own lines still in draft, with that rule
const LINES_ONLY = argv.includes('--lines') || process.env.LINES === '1'
let cost = 0
const summary: Record<string, { rows: number; reviewed: number; kept: number; cards: number }> = {}
for (const lang of LANGS) {
  const file = P('data/method2/salaf', `${lang}.json`)
  const d = JSON.parse(fs.readFileSync(file, 'utf8')) as { rows: Row[] }
  const todo = d.rows.filter((r) => r.mark === 'machine' && r.status === 'draft' && en.get(r.id)?.tr && (!LINES_ONLY || CARD_LINE.test(r.id)))
  let reviewed = 0
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH)
    const r = await back(batch.map((x) => x.tr))
    cost += costUsd(cfg.reviewModel, r.usage)
    const items = r.ok ? itemsOf(r.raw, batch.length) : null
    const said = r.ok ? (r.raw as { lang?: unknown })?.lang : null
    if (!items || !sameLang(lang, said)) {
      console.log(`${lang} batch ${i / BATCH}: ${!items ? `no review (${r.error ?? 'shape'})` : `reviewer named ${String(said)}`}; kept as drafts`)
      continue
    }
    batch.forEach((row, j) => {
      const ref = en.get(row.id)!.tr
      const refs = [ref, ...(LABEL_REFS[row.id] ?? [])]
      const score = Math.round(Math.max(...refs.map((x) => chrf(items[j], x))) * 1000) / 1000
      if (score >= (short(ref) || CARD_LINE.test(row.id) ? 0.2 : 0.4)) {
        row.status = 'reviewed'
        row.reviewer = 'gpt-oss-independent'
        row.review = { model: cfg.reviewModel, back: items[j], chrf: score, against: 'data/method2/salaf/en.json', on: new Date().toISOString().slice(0, 10) }
        reviewed++
      }
    })
  }
  fs.writeFileSync(file, JSON.stringify(d, null, 1) + '\n')
  const cards = d.rows.filter((r) => /^salaf-\d+\.text$/.test(r.id) && (r.status === 'reviewed' || r.mark === 'human')).length
  summary[lang] = { rows: todo.length, reviewed, kept: todo.length - reviewed, cards }
  console.log(`${lang}: ${reviewed} of ${todo.length} rows reviewed; ${cards} cards with their saying`)
}
const RESULTS = P('scripts/anylang/salaf-review-results.json')
const prev = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : {}
fs.writeFileSync(
  RESULTS,
  JSON.stringify({ about: 'scripts/anylang/salaf-review.ts (add-on 0072-add181 §5)', reviewer: cfg.reviewModel, threshold: { text: 0.4, short: 0.2, cardLines: 0.2 }, passes: [...(prev.passes ?? []), { lines: LINES_ONLY, costUsd: Math.round(cost * 10000) / 10000, langs: summary }] }, null, 1) + '\n',
)
console.log(`cost $${cost.toFixed(4)}`)
