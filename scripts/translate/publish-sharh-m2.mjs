// Item A2 of 1.3 (decisions-1.3 #78, #79 and #82): publish «معناه», HadeethEnc's Arabic explanation (sharh) and
// benefits translated by method 2, for the rows that passed the independent review and still pass the checker, and
// only those, as the app's static files (web/src/v2/hadith/sharh-m2.ts reads /sharh/{lang}/{hadith}.json; the phone
// apps read the server's copy at /api/sharh/{lang}/{hadith}, shared/app-files.ts). On the pattern of
// publish-muyassar-m2.mjs.
//
//   node scripts/translate/publish-sharh-m2.mjs [--verdicts-dir <dir>] [--reviewed-at YYYY-MM-DD] [--dry-run]
//        [--data data/method2/sharh] [--out web/public/sharh] [--replace <file>] [--as-reviewed <git rev>]
//
// The verdicts: every verdicts<N>-<lang>.jsonl in the folder (default relay/w1/0072-review-queue/sharh-m2-1.3), one
// line per row: { "id": "65361:sharh", "lang": "en", "verdict": "pass" | "fail", … }. A row's latest verdict wins: a
// higher N over a lower one (verdicts2 over verdicts1), and a later line over an earlier one in the same file. Only a
// latest «pass» is published.
// A passing row is published only if it still passes the checker (sharh-check.mjs checkSharhRow: the Arabic of
// data/processed byte for byte, the scope, the hadith's own words kept in Arabic, the ayat by their human translation,
// the glossary, the machine label). With --as-reviewed <rev>, only if the row is also the one the reviewer read: the
// same JSON as in data/method2/sharh/<lang>.json at that git revision.
//
// Written, one file per hadith and language (web/public/sharh/<lang>/<hadith>.json):
//   { hadith, lang, label: "ترجمة آلية", mark: "machine", source: { name: "HadeethEnc", version, url },
//     reviewed_at, reviewer: "independent model review",
//     rows: { sharh?: Row, benefits?: Row } }
//   Row: { id, sentences, breaks, keptMore, arabic }. `arabic` gives, per sentence, the [start, end) of each part kept in
//   Arabic (the hadith's own words, another hadith, an ayah's own letters in a language written in Arabic letters),
//   in the sentence's UTF-16 offsets, with the quotation marks around it, so the screen sets them in Naskh, right to
//   left, inside the line.
// It never deletes a file and never replaces one: a file already there is left as it is and reported. The one exception:
// `--replace <file>` names, one "<lang>/<hadith>" per line (or a JSON list of them), the published files that may be
// rewritten with their rows that pass now; a row the file holds that does not pass now stays as it was (nothing is
// deleted), and only a file that is our own reviewed «معناه» for that hadith and language is rewritten.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { checkSharhRow, sharhContext, SHARH_DIR } from './sharh-check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PASS = new Set(['pass', 'passed', 'ok', 'ناجح', 'نجح'])
export const VERDICTS_DIR = 'relay/w1/0072-review-queue/sharh-m2-1.3'
export const OUT_DIR = 'web/public/sharh'
export const SOURCE_NAME = 'HadeethEnc'
const ID = /^(\d{1,6}):(sharh|benefits)$/

/**
 * The latest verdict of each row, "<id>|<lang>" → { verdict, file }, from the verdict files: { name, text } in any
 * order; a file named verdicts<N>-<lang>.jsonl counts by N, and within a file the later line wins.
 */
export function latestVerdicts(files) {
  const rank = (name) => Number(/^verdicts(\d+)-/.exec(path.basename(name))?.[1] ?? 0)
  const out = new Map()
  for (const f of [...files].sort((a, b) => rank(a.name) - rank(b.name)))
    for (const line of f.text.split('\n')) {
      if (!line.trim()) continue
      const e = JSON.parse(line)
      if (!e || !ID.test(String(e.id ?? '')) || !/^[a-z]{2,3}$/.test(String(e.lang ?? ''))) throw new Error(`${f.name}: a verdict with no «<hadith>:sharh|benefits» id or lang: ${line.slice(0, 80)}`)
      out.set(`${e.id}|${e.lang}`, { verdict: PASS.has(String(e.verdict ?? '').trim().toLowerCase()) ? 'pass' : 'fail', file: path.basename(f.name) })
    }
  return out
}

/** The verdict files of a folder: verdicts<N>-<lang>.jsonl. */
export function readVerdicts(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => /^verdicts\d+-[a-z]{2,3}\.jsonl$/.test(f))
    .map((f) => ({ name: f, text: fs.readFileSync(path.join(dir, f), 'utf8') }))
}

/** The "<lang>/<hadith>" keys of a --replace list: one per line, or a JSON list. */
export function replaceKeys(raw) {
  const t = (raw ?? '').trim()
  const list = t.startsWith('[') ? JSON.parse(t) : t.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean)
  for (const k of list) if (typeof k !== 'string' || !/^[a-z]{2,3}\/\d{1,6}$/.test(k)) throw new Error(`--replace: «${k}» is not <lang>/<hadith>`)
  return new Set(list)
}

/** Languages written in Arabic letters: their own words are Arabic script, so only the declared parts are set apart. */
const ARABIC_SCRIPT = new Set(['ur', 'fa', 'ps', 'ku', 'ug', 'sd'])
/** The quotation marks a kept part stands in (sharh-check.mjs OPEN_Q / CLOSE_Q). */
const OPEN = '«"“„‘「『‹'
const CLOSE = '»"”“’」』›'
const AR_LETTER =/[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/
// A run of Arabic script with what may stand between its words (spaces and the punctuation the kept quotes carry).
const AR_RUN = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿](?:[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿ً-ٰٟ\s:.,،؛؟]*[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿])?/g

/**
 * The parts of each sentence kept in Arabic, as [start, end) offsets: every occurrence of what the row keeps (keptArabic,
 * keptMore, another hadith, and an ayah's own letters given as its `translit` in Arabic letters), longest first; and,
 * in a language not written in Arabic letters, any other run of Arabic script (ﷺ, a glossary form); each with the pair
 * of quotation marks around it. Sorted, merged.
 */
export function arabicSpans(row, lang) {
  const declared = [
    ...(row.keptArabic ?? []),
    ...(row.keptMore ?? []).map((k) => k?.ar),
    ...(row.hadithQuotes ?? []).map((q) => q?.ar),
    ...(row.ayahQuotes ?? []).filter((q) => !q?.whole && typeof q?.translit === 'string' && AR_LETTER.test(q.translit)).map((q) => q.translit),
  ].filter((s) => typeof s === 'string' && s.trim())
  const pieces = [...new Set(declared)].sort((a, b) => b.length - a.length)
  return row.sentences.map((s) => {
    const got = []
    const free = (a, b) => got.every(([x, y]) => b <= x || a >= y)
    for (const p of pieces) for (let at = s.indexOf(p); at >= 0; at = s.indexOf(p, at + p.length)) if (free(at, at + p.length)) got.push([at, at + p.length])
    if (!ARABIC_SCRIPT.has(lang)) for (const m of s.matchAll(AR_RUN)) got.push([m.index, m.index + m[0].length])
    // the quotation marks around a kept part go with it, so they stay at its two ends when it wraps (in a left-to-right
    // line, marks outside the part would sit at the line's ends instead); only a pair, never one alone
    for (const g of got) {
      let a = g[0]
      let b = g[1]
      while (a > 0 && /[\s  ]/.test(s[a - 1])) a--
      while (b < s.length && /[\s  ]/.test(s[b])) b++
      if (a > 0 && OPEN.includes(s[a - 1]) && b < s.length && CLOSE.includes(s[b])) {
        g[0] = a - 1
        g[1] = b + 1
      }
    }
    got.sort((a, b) => a[0] - b[0] || b[1] - a[1])
    const out = []
    for (const [a, b] of got) {
      const last = out[out.length - 1]
      if (last && a <= last[1]) last[1] = Math.max(last[1], b)
      else out.push([a, b])
    }
    return out
  })
}

/** The row as the app reads it. */
export function publishedRow(row, lang) {
  const sentences = row.sentences.map((s) => s.trim())
  return { id: row.id, sentences, breaks: row.breaks, keptMore: row.keptMore ?? [], arabic: arabicSpans({ ...row, sentences }, lang) }
}

/** Is this file our own reviewed «معناه» for this hadith and language? */
const ours = (old, hadith, lang) => old?.mark === 'machine' && old?.label === 'ترجمة آلية' && old?.source?.name === SOURCE_NAME && old?.hadith === hadith && old?.lang === lang && !!old?.rows

/** The draft file of a language at a git revision, or null. */
function draftAt(rev, lang, dataDir) {
  try {
    const rel = path.relative(ROOT, path.join(dataDir, `${lang}.json`)).split(path.sep).join('/')
    return JSON.parse(execFileSync('git', ['show', `${rev}:${rel}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch {
    return null
  }
}

/**
 * Publish. Returns what was written, replaced, refused and left; writes nothing on a dry run.
 * verdicts: [{ name, text }]; ctxOf(lang) → the checker's context; asReviewed(lang) → the reviewed draft file or null.
 */
export async function publishSharh({ verdicts, dataDir = path.join(ROOT, SHARH_DIR), outDir = path.join(ROOT, OUT_DIR), reviewedAt, dryRun = false, ctxOf = sharhContext, replace = new Set(), asReviewed = null }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewedAt ?? '')) throw new Error('reviewedAt: YYYY-MM-DD')
  const latest = latestVerdicts(verdicts)
  const res = { passed: 0, failed: [], written: [], replaced: [], unchanged: [], exists: [], refused: [], notInData: [], notAsReviewed: [], replaceNotOurs: [], rows: {} }
  const byLang = {}
  for (const [k, v] of latest) {
    const [id, lang] = k.split('|')
    if (v.verdict !== 'pass') {
      res.failed.push(k)
      continue
    }
    res.passed++
    ;(byLang[lang] ??= []).push(id)
  }
  const files = new Map() // "<lang>/<hadith>" → { lang, hadith, version, url, rows: {} }
  for (const [lang, ids] of Object.entries(byLang).sort()) {
    const f = path.join(dataDir, `${lang}.json`)
    const draft = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
    const rows = new Map((draft?.lang === lang && draft?.set === 'sharh' ? draft.rows : []).map((r) => [r.id, r]))
    const reviewed = asReviewed ? asReviewed(lang) : null
    const reviewedRows = reviewed ? new Map((reviewed.rows ?? []).map((r) => [r.id, JSON.stringify(r)])) : null
    const ctx = rows.size ? await ctxOf(lang) : null
    for (const id of ids.sort()) {
      const row = rows.get(id)
      if (!row) {
        res.notInData.push(`${id}|${lang}`)
        continue
      }
      if (asReviewed && reviewedRows?.get(id) !== JSON.stringify(row)) {
        res.notAsReviewed.push(`${id}|${lang}`)
        continue
      }
      const { errors } = await checkSharhRow(row, lang, ctx)
      if (errors.length) {
        res.refused.push({ key: `${id}|${lang}`, errors })
        continue
      }
      const key = `${lang}/${row.hadith}`
      const e = files.get(key) ?? { lang, hadith: row.hadith, version: row.version, url: row.url, rows: {} }
      e.rows[row.field] = publishedRow(row, lang)
      files.set(key, e)
      ;(res.rows[lang] ??= []).push(id)
    }
  }
  for (const [key, e] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const file = path.join(outDir, e.lang, `${e.hadith}.json`)
    const order = (rows) => Object.fromEntries(['sharh', 'benefits'].filter((f) => rows[f]).map((f) => [f, rows[f]]))
    const bodyOf = (rows) =>
      JSON.stringify({ hadith: e.hadith, lang: e.lang, label: 'ترجمة آلية', mark: 'machine', source: { name: SOURCE_NAME, version: e.version, url: e.url }, reviewed_at: reviewedAt, reviewer: 'independent model review', rows: order(rows) }) + '\n'
    if (fs.existsSync(file)) {
      let old = null
      try {
        old = JSON.parse(fs.readFileSync(file, 'utf8'))
      } catch {
        old = null
      }
      const merged = ours(old, e.hadith, e.lang) ? { ...old.rows, ...e.rows } : null
      if (merged && JSON.stringify(order(merged)) === JSON.stringify(order(old.rows)) && old.source?.version === e.version && old.source?.url === e.url) {
        res.unchanged.push(key)
        continue
      }
      if (!replace.has(key)) {
        res.exists.push(key)
        continue
      }
      if (!merged) {
        res.replaceNotOurs.push(key)
        continue
      }
      if (!dryRun) fs.writeFileSync(file, bodyOf(merged))
      res.replaced.push(key)
      continue
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, bodyOf(e.rows), { flag: 'wx' }) // never over an existing file
    }
    res.written.push(key)
  }
  return res
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2)
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined)
  const dataDir = opt('data') ? path.resolve(ROOT, opt('data')) : path.join(ROOT, SHARH_DIR)
  const rev = opt('as-reviewed')
  const r = await publishSharh({
    verdicts: readVerdicts(path.resolve(ROOT, opt('verdicts-dir') ?? VERDICTS_DIR)),
    dataDir,
    outDir: opt('out') ? path.resolve(ROOT, opt('out')) : undefined,
    reviewedAt: opt('reviewed-at') ?? new Date().toISOString().slice(0, 10),
    dryRun: argv.includes('--dry-run'),
    replace: opt('replace') ? replaceKeys(fs.readFileSync(path.resolve(ROOT, opt('replace')), 'utf8')) : new Set(),
    asReviewed: rev ? (lang) => draftAt(rev, lang, dataDir) : null,
  })
  const per = Object.entries(r.rows).map(([l, ids]) => `${l} ${ids.length}`).join(', ')
  console.log(`${argv.includes('--dry-run') ? '(dry run) ' : ''}rows that pass the review and the checker: ${Object.values(r.rows).flat().length} (${per || 'none'}); latest verdict fail: ${r.failed.length}`)
  console.log(`files written ${r.written.length}; replaced (named in --replace) ${r.replaced.length}; unchanged ${r.unchanged.length}; already there and different (left as is) ${r.exists.length}`)
  for (const x of r.refused) console.log(`refused by the checker ${x.key}: ${x.errors.join('; ')}`)
  for (const x of r.notInData) console.log(`passed but not in the data: ${x}`)
  for (const x of r.notAsReviewed) console.log(`passed but changed since ${rev}: ${x} (not the row the reviewer read)`)
  for (const x of r.exists) console.log(`already there, not replaced: ${x}`)
  for (const x of r.replaceNotOurs) console.log(`named in --replace but the file there is not our reviewed «معناه»: ${x} (left as it is)`)
}
