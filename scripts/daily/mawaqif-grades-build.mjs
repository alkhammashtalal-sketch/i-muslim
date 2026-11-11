// «أذكار المواقف» in the reader's language (add-on 0072-add160, CLAUDE.md §1 the first rule, §3.10): for each hadith
// of data/mawaqif.json, the grade and the takhrij of HadeethEnc's row in each language it has one in, verbatim, so the
// situation page and the adhkar page's sections show them beside the Arabic grade and takhrij (which stay as
// data/mawaqif.json has them, letter for letter). A language with no row for a hadith has no entry for it: its reader
// sees the Arabic alone, as before. Nothing is translated here.
// One file per content language (data/served-langs.json), data/mawaqif-grades/<code>.json, loaded by the app only for
// the reader's language (web/src/v2/daily/mawaqif/mawaqif-langs.ts), never in the main bundle.
//   node scripts/daily/mawaqif-grades-build.mjs           → data/mawaqif-grades/*.json (tracked)
//   node scripts/daily/mawaqif-grades-build.mjs --check   → exit 1 when a file differs from what the data gives
// Reads data/processed/hadith.jsonl and hadith_weak.jsonl (outside git); worker/test/adhkar-grade-langs-0072-add160.test.ts
// checks the files against them again when they are there.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x) => path.join(ROOT, ...x)
export const OUT = P('data/mawaqif-grades')
const FILES = [P('data/processed/hadith.jsonl'), P('data/processed/hadith_weak.jsonl')]

const ABOUT =
  'Add-on 0072-add160: the grade and takhrij of HadeethEnc’s row in this language for each hadith of data/mawaqif.json that has one, verbatim (`grade`, `attribution` as the row gives them). Shown beside the Arabic grade and takhrij, which stay as data/mawaqif.json has them. A hadith with no row in this language is not here. Built by scripts/daily/mawaqif-grades-build.mjs from data/processed; checked by worker/test/adhkar-grade-langs-0072-add160.test.ts.'

/** The files as the data gives them: code → { _about, lang, rows: { id: { grade?, attribution? } } }. */
export async function build() {
  const doc = JSON.parse(fs.readFileSync(P('data/mawaqif.json'), 'utf8'))
  const ids = new Set(doc.situations.flatMap((s) => s.stages.flatMap((st) => st.items.map((it) => String(it.hadith)))))
  const served = new Set(JSON.parse(fs.readFileSync(P('data/served-langs.json'), 'utf8')).langs.map((l) => l.code))
  const byLang = new Map()
  for (const file of FILES) {
    if (!fs.existsSync(file)) throw new Error(`${path.relative(ROOT, file)} absent`)
    for await (const line of readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      const id = String(r.id)
      if (r.lang === 'ar' || !ids.has(id) || !served.has(r.lang)) continue
      // a row the app shows: one with its text (the translation of the hadith is shown from the same row)
      if (typeof r.hadeeth !== 'string' || !r.hadeeth.trim()) continue
      const row = {}
      if (typeof r.grade === 'string' && r.grade.trim()) row.grade = r.grade
      if (typeof r.attribution === 'string' && r.attribution.trim()) row.attribution = r.attribution
      if (!row.grade && !row.attribution) continue
      if (!byLang.has(r.lang)) byLang.set(r.lang, new Map())
      byLang.get(r.lang).set(id, row)
    }
  }
  const out = new Map()
  for (const [lang, rows] of [...byLang].sort(([a], [b]) => a.localeCompare(b))) {
    const sorted = Object.fromEntries([...rows].sort(([a], [b]) => Number(a) - Number(b)))
    out.set(lang, { _about: ABOUT, lang, rows: sorted })
  }
  return out
}

const text = (o) => JSON.stringify(o, null, 1) + '\n'

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)
if (isMain) {
  const files = await build()
  if (process.argv.includes('--check')) {
    const bad = []
    for (const [lang, o] of files) {
      const f = path.join(OUT, `${lang}.json`)
      if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text(o)) bad.push(lang)
    }
    for (const f of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) if (!files.has(f.replace(/\.json$/, ''))) bad.push(`extra ${f}`)
    if (bad.length) {
      console.error(`mawaqif-grades: differs: ${bad.join(', ')}`)
      process.exit(1)
    }
    console.log(`mawaqif-grades: ${files.size} languages as the data gives them`)
  } else {
    fs.mkdirSync(OUT, { recursive: true })
    for (const f of fs.readdirSync(OUT)) if (!files.has(f.replace(/\.json$/, ''))) fs.rmSync(path.join(OUT, f))
    let n = 0
    for (const [lang, o] of files) {
      fs.writeFileSync(path.join(OUT, `${lang}.json`), text(o))
      n += Object.keys(o.rows).length
    }
    console.log(`mawaqif-grades: ${files.size} languages, ${n} rows → ${path.relative(ROOT, OUT)}/`)
  }
}
