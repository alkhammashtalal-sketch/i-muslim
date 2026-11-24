// Item A1 (decisions-1.3 #28 (ب)): publish the Muyassar translated by method 2 that passed the independent review, and
// only that, as the app's reviewed static files (web/src/quran/reviewed.ts reads /explain/{lang}/{S}_{A}.json).
//
//   node scripts/translate/publish-muyassar-m2.mjs --verdicts <file> [--reviewed-at YYYY-MM-DD] [--dry-run]
//        [--data data/method2/muyassar] [--out web/public/explain] [--replace <file>]
//
// Verdicts (relay/w1/0072-review-queue/muyassar-m2-1.3/review-brief.md): JSON or JSONL, one entry per (id, lang):
//   { "id": "quran:78:1", "lang": "de", "verdict": "pass" | "fail", "reason": "…" }
//   or { "pass": ["quran:78:1|de", …] }. Anything not "pass" is not published.
// A passing row is published only if it still passes the checker (scripts/translate/check.mjs checkMuyassarRow: the
// Arabic of data/processed byte for byte, the structural guard, the glossary, the human translation of a quoted ayah).
// Written: { id, lang, text, sentences, hadithHuman? (decision 155), label: "reviewed-mt", reviewed_at, reviewer: "independent model review" }.
// It never deletes a file and never replaces one: a file already there is left as it is and reported. The one exception
// (decisions-1.3 #32): `--replace <file>` names, one "quran:S:A|lang" per line (or a JSON list of them), the published
// files that may be overwritten by their corrected row; each is overwritten only if its row passed the review and the
// checker, and only if the file there is our own reviewed Muyassar for that id and language. Nothing else is replaced.
import fs from 'node:fs'
import path from 'node:path'
import { checkMuyassarRow, hadithHumanOf, muyassarContext, MUYASSAR_DIR, MUYASSAR_LANGS } from './check.mjs'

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

/** The "quran:S:A|lang" keys of a --replace list: one per line, or a JSON list. */
export function replaceKeys(raw) {
  const t = (raw ?? '').trim()
  const list = t.startsWith('[') ? JSON.parse(t) : t.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean)
  for (const k of list) if (typeof k !== 'string' || !/^quran:\d{1,3}:\d{1,3}\|[a-z]{2,3}$/.test(k)) throw new Error(`--replace: «${k}» is not quran:S:A|lang`)
  return new Set(list)
}

/** Decision 37 and Talal's open question on 2:237: these ayat are never published, in any language, whatever a verdict says. */
export const HELD_IDS = new Set(['quran:55:13', 'quran:2:237'])

/** add239 §1.1: QuranEnc's own hausa_gummi (1.2.2, the latest) writes «Ƙ» as «¡» in 84 ayat («¡iyãma»). A human Gummi quote that carries
 *  the character is the source's own bytes, never ours to correct and never ours to guess: such a row is held, the rest published.
 *  The same ruling holds «¦», Gummi's broken «Ɗ» («¦ammãni» in 18:23–24, pending.md open item 1). */
export const HELD_CHARS = { ha: /[¡¦]/ }

/** Publish. Returns what was written, replaced, refused and left; writes nothing on a dry run. */
export async function publishMuyassar({ verdicts, dataDir = path.join(ROOT, MUYASSAR_DIR), outDir = path.join(ROOT, 'web/public/explain'), reviewedAt, dryRun = false, ctxOf = muyassarContext, replace = new Set() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewedAt ?? '')) throw new Error('reviewedAt: YYYY-MM-DD')
  const passed = passedKeys(verdicts)
  const res = { written: [], replaced: [], refused: [], exists: [], notInData: [], replaceNotPassed: [...replace].filter((k) => !passed.has(k)), replaceNotOurs: [], held: [] }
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
      if (HELD_IDS.has(id)) {
        res.held.push(`${id}|${lang}`)
        continue
      }
      const row = rows.get(id)
      if (!row) {
        res.notInData.push(`${id}|${lang}`)
        continue
      }
      if (HELD_CHARS[lang]?.test(JSON.stringify(row))) {
        res.held.push(`${id}|${lang}`)
        continue
      }
      const { errors } = await checkMuyassarRow(row, lang, ctx)
      if (errors.length) {
        res.refused.push({ key: `${id}|${lang}`, errors })
        continue
      }
      const [, s, a] = id.split(':')
      const file = path.join(outDir, lang, `${s}_${a}.json`)
      const sentences = row.sentences.map((x) => x.trim())
      // decision 155 (ب): HadeethEnc's human translation of a kept hadith travels with the file, shown beside the Arabic
      const hadithHuman = hadithHumanOf(row).map(({ hadith, lang: hl, ar, text, source, url }) => ({ hadith, lang: hl, ar, text, source, url }))
      const body = JSON.stringify({ id, lang, text: sentences.join(' '), sentences, ...(hadithHuman.length ? { hadithHuman } : {}), label: 'reviewed-mt', reviewed_at: reviewedAt, reviewer: 'independent model review' }) + '\n'
      if (fs.existsSync(file)) {
        if (!replace.has(`${id}|${lang}`)) {
          res.exists.push(path.relative(outDir, file))
          continue
        }
        // named in --replace: only our own reviewed Muyassar file for this id and language is overwritten
        let old = null
        try {
          old = JSON.parse(fs.readFileSync(file, 'utf8'))
        } catch {
          old = null
        }
        if (old?.label !== 'reviewed-mt' || old?.id !== id || old?.lang !== lang) {
          res.replaceNotOurs.push(path.relative(outDir, file))
          continue
        }
        if (!dryRun) fs.writeFileSync(file, body)
        res.replaced.push(path.relative(outDir, file))
        continue
      }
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
    replace: opt('replace') ? replaceKeys(fs.readFileSync(path.resolve(ROOT, opt('replace')), 'utf8')) : new Set(),
  })
  console.log(`${argv.includes('--dry-run') ? '(dry run) ' : ''}written ${r.written.length}; replaced (named in --replace) ${r.replaced.length}; refused by the checker ${r.refused.length}; already there (left as is) ${r.exists.length}; not in the data ${r.notInData.length}`)
  for (const x of r.refused) console.log(`refused ${x.key}: ${x.errors.join('; ')}`)
  for (const x of r.exists) console.log(`already there, not replaced: ${x}`)
  for (const x of r.notInData) console.log(`not in the data: ${x}`)
  for (const x of r.replaceNotPassed) console.log(`named in --replace but not passed by the review: ${x} (left as it is)`)
  for (const x of r.replaceNotOurs) console.log(`named in --replace but the file there is not our reviewed Muyassar: ${x} (left as it is)`)
}
