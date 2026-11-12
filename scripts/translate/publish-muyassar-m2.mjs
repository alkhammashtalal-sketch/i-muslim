// Item A1 (decisions-1.3 #28 (ب)): publish the Muyassar translated by method 2 that passed the independent review, and
// only that, as the app's reviewed static files (web/src/quran/reviewed.ts reads /explain/{lang}/{S}_{A}.json).
//
//   node scripts/translate/publish-muyassar-m2.mjs --verdicts <file> [--reviewed-at YYYY-MM-DD] [--dry-run]
//        [--data data/method2/muyassar] [--out web/public/explain]
//
// Verdicts (relay/w1/0072-review-queue/muyassar-m2-1.3/review-brief.md): JSON or JSONL, one entry per (id, lang):
//   { "id": "quran:78:1", "lang": "de", "verdict": "pass" | "fail", "reason": "…" }
//   or { "pass": ["quran:78:1|de", …] }. Anything not "pass" is not published.
// A passing row is published only if it still passes the checker (scripts/translate/check.mjs checkMuyassarRow: the
// Arabic of data/processed byte for byte, the structural guard, the glossary, the human translation of a quoted ayah).
// Written: { id, lang, text, sentences, label: "reviewed-mt", reviewed_at, reviewer: "independent model review" }.
// It never deletes a file and never replaces one: a file already there is left as it is and reported.
import fs from 'node:fs'
import path from 'node:path'
import { checkMuyassarRow, muyassarContext, MUYASSAR_DIR, MUYASSAR_LANGS } from './check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PASS = new Set(['pass', 'passed', 'ok', 'ناجح', 'نجح'])

/** The (id|lang) keys that passed, from the verdicts file's text. */
export function passedKeys(raw) {
  const t = raw.trim()
  let parsed = null
  if (t.startsWith('[') || t.startsWith('{'))
    try {
      parsed = JSON.parse(t)
    } catch {
      parsed = null
    }
  const entries = parsed ?? t.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l))
  const out = new Set()
  if (!Array.isArray(entries) && Array.isArray(entries?.pass)) for (const k of entries.pass) out.add(typeof k === 'string' ? k : `${k.id}|${k.lang}`)
  else for (const e of Array.isArray(entries) ? entries : [entries]) if (e && (e.pass === true || PASS.has(String(e.verdict ?? '').trim().toLowerCase()))) out.add(`${e.id}|${e.lang}`)
  return out
}

/** Publish. Returns what was written, refused and left; writes nothing on a dry run. */
export async function publishMuyassar({ verdicts, dataDir = path.join(ROOT, MUYASSAR_DIR), outDir = path.join(ROOT, 'web/public/explain'), reviewedAt, dryRun = false, ctxOf = muyassarContext }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewedAt ?? '')) throw new Error('reviewedAt: YYYY-MM-DD')
  const passed = passedKeys(verdicts)
  const res = { written: [], refused: [], exists: [], notInData: [] }
  const byLang = {}
  for (const k of passed) {
    const [id, lang] = k.split('|')
    ;(byLang[lang] ??= []).push(id)
  }
  for (const [lang, ids] of Object.entries(byLang)) {
    const f = path.join(dataDir, `${lang}.json`)
    const rows = MUYASSAR_LANGS.includes(lang) && fs.existsSync(f) ? new Map(JSON.parse(fs.readFileSync(f, 'utf8')).rows.map((r) => [r.id, r])) : new Map()
    const ctx = rows.size ? await ctxOf(lang) : null
    for (const id of ids) {
      const row = rows.get(id)
      if (!row) {
        res.notInData.push(`${id}|${lang}`)
        continue
      }
      const { errors } = await checkMuyassarRow(row, lang, ctx)
      if (errors.length) {
        res.refused.push({ key: `${id}|${lang}`, errors })
        continue
      }
      const [, s, a] = id.split(':')
      const file = path.join(outDir, lang, `${s}_${a}.json`)
      if (fs.existsSync(file)) {
        res.exists.push(path.relative(outDir, file))
        continue
      }
      const sentences = row.sentences.map((x) => x.trim())
      const body = JSON.stringify({ id, lang, text: sentences.join(' '), sentences, label: 'reviewed-mt', reviewed_at: reviewedAt, reviewer: 'independent model review' }) + '\n'
      if (!dryRun) {
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, body, { flag: 'wx' }) // never over an existing file
      }
      res.written.push(path.relative(outDir, file))
    }
  }
  return res
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2)
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined)
  const file = opt('verdicts')
  if (!file) throw new Error('--verdicts <file>: the independent review (review-brief.md)')
  const r = await publishMuyassar({
    verdicts: fs.readFileSync(path.resolve(ROOT, file), 'utf8'),
    dataDir: opt('data') ? path.resolve(ROOT, opt('data')) : undefined,
    outDir: opt('out') ? path.resolve(ROOT, opt('out')) : undefined,
    reviewedAt: opt('reviewed-at') ?? new Date().toISOString().slice(0, 10),
    dryRun: argv.includes('--dry-run'),
  })
  console.log(`${argv.includes('--dry-run') ? '(dry run) ' : ''}written ${r.written.length}; refused by the checker ${r.refused.length}; already there (left as is) ${r.exists.length}; not in the data ${r.notInData.length}`)
  for (const x of r.refused) console.log(`refused ${x.key}: ${x.errors.join('; ')}`)
  for (const x of r.exists) console.log(`already there, not replaced: ${x}`)
  for (const x of r.notInData) console.log(`not in the data: ${x}`)
}
