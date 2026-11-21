// Add-on 0072-add178 §3.4 (tier 3 of the Beautiful Names): what the names screens read for the full explanation in the
// reader's language, per language, never in the main bundle (like data/names-i18n, scripts/names/i18n-build.mjs).
//
//   node scripts/names/sharh-build.mjs           writes data/names-sharh/<lang>.json and data/names-sharh/index.json
//   node scripts/names/sharh-build.mjs --check   exits 1 when the files are not what the sources give now
//
// Only what may be shown: an item of data/method2/names-sharh/<lang>.json with `status: "reviewed"` (an independent review by
// another model passed it, with its reviewer and its back-translation), and only while the checker finds no fault in the
// language's file; drafts stay out, so a card keeps showing the Arabic until its item is reviewed. The file is keyed by the
// card number n, then by `<tier>.<i>`, the position of the item in that tier of data/names-quoted.json (`meaning`, `easy`,
// `deep`), the key the screen already has when it draws the item:
//   names[n]["easy.2"] = { tr, quotes: [{ kind, text, source }], basis?: { tr, quotes } }
// `tr` has its quotes in place between « »: a `human` quote is a whole ayah in the app's ayah-meaning data (with its
// translator in `translator`) or a span of HadeethEnc's text; an `arabic` one is the run kept in Arabic, with `en` (HadeethEnc's
// English translation of those words, verbatim, decision 135 (ب)) beside it where the language has no human translation of them:
// the screen shows it labelled as the English translation. `sources` gives the
// scholars' and books' names in the language, for the line under each item. The screen marks every item «ترجمة آلية» and
// keeps the Arabic beside it.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkAll, LANGS, readFile } from './sharh-check.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
export const OUT_DIR = 'data/names-sharh'
/** The BCP 47 tag of each language (shared/langs.ts), for the screens' lang attribute. */
const TAG = { zh: 'zh-Hans', uz: 'uz-Cyrl', ku: 'ckb', tl: 'fil' }
const quotesOf = (qs) => (qs ?? []).map((q) => ({ kind: q.kind, text: q.text, source: q.source, ...(q.translator ? { translator: q.translator } : {}), ...(q.en ? { en: q.en } : {}) }))

/** An item is not shown where one of its quotes would put Arabic in front of a reader with no meaning of it: a kept Arabic run
 *  (an ayah or a hadith) with neither a human translation in the language nor HadeethEnc's English beside it (decision 135 (ب);
 *  batch 3). The card then keeps today's display for that item. */
export const showable = (it) => [it, it.basis].every((u) => !u || (u.quotes ?? []).every((q) => q.kind !== 'arabic' || q.en))

/** One language's file for the app, or null when no item of it is reviewed. */
export function webOf(lang) {
  const d = readFile(lang)
  if (!d) return null
  const names = {}
  let count = 0
  for (const row of d.rows) {
    const items = {}
    for (const it of row.items) {
      if (it.status !== 'reviewed' || !showable(it)) continue
      items[`${it.tier}.${it.i}`] = { tr: it.tr, ...(it.human ? { human: true } : {}), ...(it.quotes?.length ? { quotes: quotesOf(it.quotes) } : {}), ...(it.basis ? { basis: { tr: it.basis.tr, ...(it.basis.human ? { human: true } : {}), ...(it.basis.quotes?.length ? { quotes: quotesOf(it.basis.quotes) } : {}) } } : {}) }
      count++
    }
    if (Object.keys(items).length) names[row.n] = { complete: Object.keys(items).length === row.items.length, items }
  }
  if (!count) return null
  return { lang, tag: TAG[lang] ?? lang, label: d.label, sources: d.sources, names }
}

export async function buildAll() {
  const faults = await checkAll()
  if (faults.length) throw new Error(`names sharh: the method 2 files have faults; run node scripts/names/sharh-check.mjs\n${faults.slice(0, 20).join('\n')}`)
  const files = {}
  const index = { about: 'The languages whose names screens show the full explanation (tier 3) in the reader’s language, with how many names are complete (scripts/names/sharh-build.mjs).', langs: {} }
  for (const lang of LANGS) {
    const w = webOf(lang)
    if (!w) continue
    files[`${lang}.json`] = w
    index.langs[lang] = { names: Object.keys(w.names).length, complete: Object.values(w.names).filter((n) => n.complete).length }
  }
  files['index.json'] = index
  return files
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const files = await buildAll()
  const dir = P(OUT_DIR)
  const text = (v) => JSON.stringify(v, null, 1) + '\n'
  const existing = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : []
  if (process.argv.includes('--check')) {
    const stale = [...existing.filter((f) => !files[f]), ...Object.keys(files).filter((f) => !fs.existsSync(path.join(dir, f)) || fs.readFileSync(path.join(dir, f), 'utf8') !== text(files[f]))]
    console.log(stale.length ? `names-sharh: stale ${stale.join(', ')}; run node scripts/names/sharh-build.mjs` : 'names-sharh: up to date')
    process.exit(stale.length ? 1 : 0)
  }
  fs.mkdirSync(dir, { recursive: true })
  for (const f of existing) if (!files[f]) fs.unlinkSync(path.join(dir, f))
  for (const [f, v] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text(v))
  console.log(`names-sharh: ${Object.keys(files['index.json'].langs).length} language(s) with a reviewed item`)
}
