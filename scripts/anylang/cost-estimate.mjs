// The any-language layer's monthly estimate (add-on 0072-add179 §1 «تقدير شهري لـ100 و1,000 و10,000 مستخدم»), from the
// tokens measured on the models (scripts/anylang/cost-measured.json) and the published prices (worker/src/config/
// anylang.json, read 19 November 2026: DeepSeek V4.1 Flash $0.30 / $1.20 per M input / output tokens; gpt-oss-120b, the
// reviewer, $0.35 / $0.75). Every assumption is named in ASSUME and printed with the result.
//   node scripts/anylang/cost-estimate.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/anylang/cost-measured.json'), 'utf8'))
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/anylang.json'), 'utf8'))
const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/anylang-ui-source.json'), 'utf8'))
const P = cfg.prices
const usd = (model, u) => (u.in * P[model].input + u.out * P[model].output) / 1e6
const T = cfg.translateModel
const R = cfg.reviewModel
const chars = src.rows.reduce((a, r) => a + r.en.length, 0)
const parts = Math.ceil(src.rows.length / cfg.uiPartSize)
// A part's prompt (the instructions) does not grow with the strings: measured once, the rest scales with the characters.
const OVER_T = 380
const OVER_R = 150
function uiLanguage(code) {
  const p = m.uiPart[code]
  const k = chars / p.chars
  const tr = { in: parts * OVER_T + (p.translate.in - OVER_T) * k, out: p.translate.out * k }
  const rv = { in: parts * OVER_R + (p.review.in - OVER_R) * k, out: p.review.out * k }
  // the glossary (two small calls) and the second round for the strings that fail (15% measured as the worst share)
  return (usd(T, tr) + usd(R, rv)) * 1.15 + 0.002
}
function contentItem(code) {
  const c = m.content[code]
  return (usd(R, c.reference) + usd(T, c.translate) + usd(R, c.review)) / c.texts
}
const ui = { latin: uiLanguage('wo'), khmer: uiLanguage('km'), ethiopic: uiLanguage('ti') }
const uiAvg = 0.55 * ui.latin + 0.45 * ((ui.khmer + ui.ethiopic) / 2)
const item = { latin: contentItem('wo'), khmer: contentItem('km') }
const itemAvg = 0.55 * item.latin + 0.45 * item.khmer
// «اشرح لي بلغتي» in a world language: the runtime model's one explanation (~650 in, ~260 out, as measured for
// /api/explain), and the reviewer's back-translation of it.
const explain = usd(T, { in: 650, out: 260 }) + usd(R, { in: 420, out: 450 })
const ASSUME = {
  worldShare: 'readers who choose a world language beyond the 32: 15%',
  languages: 'distinct world languages chosen: 8 for 100 users, 30 for 1,000, 80 for 10,000 (of the listed ones)',
  content: 'new texts a world-language reader asks to see in the language (al-Muyassar, a saying, a passage): 10 a month; of them new to the store (not yet made for another reader of the language): 100% at 100 users, 80% at 1,000, 60% at 10,000',
  explain: '«اشرح لي بلغتي» in a world language: 5 a month a reader, new to the cache in the same shares',
  mix: '55% of the languages in Latin letters, 45% in another script (measured on Wolof, Khmer and Tigrinya)',
  ask: '«اسأل» costs what it costs in any language (its one call, limits.json monthly budget): not counted here',
}
const rows = [
  [100, 8, 1],
  [1000, 30, 0.8],
  [10000, 80, 0.6],
].map(([users, langs, fresh]) => {
  const w = users * 0.15
  const first = langs * uiAvg
  const content = w * 10 * fresh * itemAvg
  const exp = w * 5 * fresh * explain
  return { users, worldReaders: w, languages: langs, uiOnce: first, content, explain: exp, firstMonth: first + content + exp, laterMonth: content + exp }
})
const out = { ui, uiAvg, item, itemAvg, explain, chars, parts, assume: ASSUME, rows }
fs.writeFileSync(path.join(ROOT, 'scripts/anylang/cost-estimate.json'), JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify(out, null, 1))
