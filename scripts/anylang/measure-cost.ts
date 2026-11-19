// The measured tokens behind the any-language layer's monthly estimate (add-on 0072-add179 §1 «تقدير شهري»): one real
// interface part (the first 60 strings of worker/src/config/anylang-ui-source.json) translated and reviewed in three
// scripts (Latin, Khmer, Ethiopic), and one al-Muyassar text (2:21) and one salaf saying through the content path
// (the reviewer's own English, the translation, the review), in two languages. Through the quality test's preview, at
// one request every 20 s at most. Writes scripts/anylang/cost-measured.json.
//   cd worker && PROBE_URL=http://127.0.0.1:8811 PROBE_TOKEN=<t> npx vite-node ../scripts/anylang/measure-cost.ts
import fs from 'node:fs'
import path from 'node:path'
import source from '../../worker/src/config/anylang-ui-source.json'
import sample from './quality-sample.json'
import world from '../../shared/world-langs.json'
import cfg from '../../worker/src/config/anylang.json'
import { itemsOf } from '../../worker/src/anylang/prompts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const URL_ = process.env.PROBE_URL!
const TOKEN = process.env.PROBE_TOKEN!
let last = 0
type Reply = { ok: boolean; raw?: unknown; usage: { in: number; out: number }; ms: number; model: string; error?: string }
async function probe(body: unknown): Promise<Reply> {
  const wait = last + 20_000 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const r = await fetch(`${URL_}/api/anylang/probe`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-probe-token': TOKEN }, body: JSON.stringify(body), signal: AbortSignal.timeout(150_000) })
  return (await r.json()) as Reply
}
const target = (code: string) => {
  const w = world.langs.find((l) => l.code === code)!
  return { code, english: w.english, script: w.script }
}
const out: Record<string, unknown> = { about: 'scripts/anylang/measure-cost.ts', at: new Date().toISOString(), models: { translate: cfg.translateModel, review: cfg.reviewModel } }
const ui = source.rows.slice(0, cfg.uiPartSize).map((r) => r.en)
const parts: Record<string, unknown> = {}
for (const code of ['wo', 'km', 'ti']) {
  const tr = await probe({ task: 'translate-ui', target: target(code), items: ui })
  const items = tr.ok ? itemsOf(tr.raw, ui.length) : null
  const rv = items ? await probe({ task: 'back', items }) : null
  parts[code] = { chars: ui.join('').length, translate: tr.usage, review: rv?.usage ?? null, ok: !!items && !!rv?.ok, ms: [tr.ms, rv?.ms ?? null] }
  console.log(code, JSON.stringify(parts[code]))
}
out.uiPart = parts
const texts = [sample.content[1].ar, sample.content[4].ar]
const content: Record<string, unknown> = {}
for (const code of ['wo', 'km']) {
  const ref = await probe({ task: 'translate-content', model: cfg.reviewModel, target: { code: 'en', english: 'English', script: 'Latn' }, items: texts })
  const tr = await probe({ task: 'translate-content', target: target(code), items: texts })
  const items = tr.ok ? itemsOf(tr.raw, texts.length) : null
  const rv = items ? await probe({ task: 'back', items }) : null
  content[code] = { texts: texts.length, chars: texts.join('').length, reference: ref.usage, translate: tr.usage, review: rv?.usage ?? null }
  console.log(code, JSON.stringify(content[code]))
}
out.content = content
fs.writeFileSync(path.join(ROOT, 'scripts/anylang/cost-measured.json'), JSON.stringify(out, null, 1) + '\n')
