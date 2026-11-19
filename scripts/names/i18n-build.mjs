// Add-on 0072-add177 §3د: what the names screens show under the Arabic name in each language, per language, for the
// app to read with the language (web/src/v2/daily/names/name-i18n.ts), never in the main bundle.
//
//   node scripts/names/i18n-build.mjs           writes data/names-i18n/<lang>.json and data/names-i18n/index.json
//   node scripts/names/i18n-build.mjs --check   exits 1 when the files are not what the sources give now
//
// Only what may be shown: a script's pronunciations once its column is reviewed (data/names-pron.json `review`), and the
// meanings that are human (an IslamHouse book, with its source) or method 2 rows an independent review passed
// (data/method2/names/<lang>.json `status: "reviewed"`); drafts stay out, so a language still in draft keeps today's
// display (the Arabic name alone). Thai is built like the rest (decisions-1.3 #132), marked «ترجمة آلية».
//   pron     the card's and the book's names (as data/names-daily.json and data/names.json write them) → the spelling;
//   meaning  card n → { text } (machine, marked «ترجمة آلية» by the screen) or { text, human: { book, translator, url } };
//   cardOf   each name as the data writes it (a book spelling, a pair's half) → its card n, for the book's list.
// Checked by worker/test/names-i18n-0072-add177.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkAll, LANGS, readFile, scope } from './i18n-check.mjs'
import { NAMES, SCRIPT_OF, pronIn } from './pron.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
export const OUT_DIR = 'data/names-i18n'
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

/** The BCP 47 tag of each language (shared/langs.ts), for the screens' lang attribute. */
const TAG = { zh: 'zh-Hans', uz: 'uz-Cyrl', ku: 'ckb', tl: 'fil' }

/** Each name as the data writes it → its card n. */
export function cardOf() {
  const daily = readJson(P('data/names-daily.json'))
  const out = {}
  for (const e of daily.entries) {
    out[e.name] = e.n
    for (const b of e.names ?? []) out[b] = e.n
    if (e.name.includes(' ')) for (const w of e.name.split(' ')) out[w] ??= e.n
  }
  return out
}

export function webOf(lang, pronFile = readJson(P('data/names-pron.json'))) {
  const script = SCRIPT_OF[lang]
  const reviewed = pronFile.review?.[script]?.status === 'reviewed'
  const pron = reviewed ? Object.fromEntries(NAMES.map((e) => [e.ar, pronIn(e, script)])) : null
  const cards = new Map(scope().map((c) => [c.n, c]))
  const meaning = {}
  for (const r of readFile(lang)?.rows ?? []) {
    if (cards.get(r.n)?.ar !== r.ar) continue
    if (r.mark === 'human') meaning[r.n] = { text: r.tr, human: { book: r.source.book, translator: r.source.translator ?? null, url: r.source.url } }
    else if (r.status === 'reviewed') {
      const ev = (r.quotes ?? []).filter((q) => q.kind === 'evidence')
      meaning[r.n] = { text: r.tr, ...(ev.length ? { evidence: ev.map((q) => ({ text: q.text, source: q.source })) } : {}) }
    }
  }
  if (!pron && !Object.keys(meaning).length) return null
  return { lang, tag: TAG[lang] ?? lang, script, pron, meaning, cardOf: cardOf() }
}

export function buildAll() {
  const faults = checkAll()
  if (faults.length) throw new Error(`names i18n: the method 2 files have faults; run node scripts/names/i18n-check.mjs\n${faults.slice(0, 20).join('\n')}`)
  const pronFile = readJson(P('data/names-pron.json'))
  const files = {}
  const index = { about: 'The languages whose names screens show a pronunciation (`pron`) or a meaning (`meaning`) under the Arabic name (scripts/names/i18n-build.mjs).', pron: [], meaning: [] }
  for (const lang of LANGS) {
    const w = webOf(lang, pronFile)
    if (!w) continue
    files[`${lang}.json`] = w
    if (w.pron) index.pron.push(lang)
    if (Object.keys(w.meaning).length) index.meaning.push(lang)
  }
  files['index.json'] = index
  return files
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const files = buildAll()
  const dir = P(OUT_DIR)
  const text = (v) => JSON.stringify(v, null, 1) + '\n'
  const existing = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : []
  if (process.argv.includes('--check')) {
    const stale = [...existing.filter((f) => !files[f]), ...Object.keys(files).filter((f) => !fs.existsSync(path.join(dir, f)) || fs.readFileSync(path.join(dir, f), 'utf8') !== text(files[f]))]
    console.log(stale.length ? `names-i18n: stale ${stale.join(', ')}; run node scripts/names/i18n-build.mjs` : 'names-i18n: up to date')
    process.exit(stale.length ? 1 : 0)
  }
  fs.mkdirSync(dir, { recursive: true })
  for (const f of existing) if (!files[f]) fs.unlinkSync(path.join(dir, f))
  for (const [f, v] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text(v))
  const idx = files['index.json']
  console.log(`names-i18n: pronunciation in ${idx.pron.length} language(s), meaning in ${idx.meaning.length}`)
}
