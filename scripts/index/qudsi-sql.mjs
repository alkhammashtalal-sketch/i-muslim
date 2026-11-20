// data/processed/qudsi-1.3.json (scripts/ingest/qudsi-build.mjs) → data/processed/qudsi.sql, the rows of `qudsi`
// (migration 0022), and worker/src/config/qudsi-day.json, the day's rule: M, the epoch and, for each language other
// than Arabic, the book's numbers the reader can understand in it (add-on 0072-add177 §2, the standing rule for a
// hadith with no human translation): HadeethEnc's own row of the matched hadith with its text in the language
// (data/processed/hadith.jsonl, the rows D1 holds), or our reviewed «معناه» of it (web/public/sharh/<lang>/<id>.json).
// A hadith with neither is never shown outside Arabic, never its Arabic alone.
//   node scripts/index/qudsi-sql.mjs
//   (cd worker && bash ../scripts/wr.sh d1 migrations apply imuslim-next --remote --env next)
//   (cd worker && bash ../scripts/wr.sh d1 execute imuslim-next --remote --env next --file ../data/processed/qudsi.sql)
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = process.env.DATA_DIR ?? path.join(ROOT, 'data')
const book = JSON.parse(fs.readFileSync(path.join(DATA, 'processed/qudsi-1.3.json'), 'utf8'))
const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const COLS = ['n', 'text', 'grade', 'takhrij', 'more', 'page_id', 'page_num', 'url', 'he_id']
const sql = book.rows.map((r) => {
  const row = { ...r, more: r.more?.length ? JSON.stringify(r.more) : null, he_id: r.hadeethenc?.id ?? null }
  return `INSERT INTO qudsi (${COLS.join(', ')}) VALUES (${COLS.map((c) => q(row[c])).join(', ')}) ON CONFLICT(n) DO UPDATE SET ${COLS.slice(1)
    .map((c) => `${c} = excluded.${c}`)
    .join(', ')};`
})
fs.writeFileSync(path.join(DATA, 'processed/qudsi.sql'), sql.join('\n') + '\n')

// the languages: the app's 32 (shared/langs.ts), Arabic aside
const LANGS = (fs.readFileSync(path.join(ROOT, 'shared/langs.ts'), 'utf8').match(/\{ code: '([a-z]{2})'/g) ?? []).map((m) => m.slice(9, 11)).filter((l) => l !== 'ar')
const ids = new Set(book.rows.map((r) => r.hadeethenc?.id).filter(Boolean))
const has = new Set()
for (const line of fs.readFileSync(path.join(DATA, 'processed/hadith.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (ids.has(r.id) && r.lang !== 'ar' && String(r.hadeeth ?? '').trim()) has.add(`${r.id}:${r.lang}`)
}
const m2 = (lang, id) => {
  const f = path.join(ROOT, `web/public/sharh/${lang}/${id}.json`)
  if (!fs.existsSync(f)) return false
  const r = JSON.parse(fs.readFileSync(f, 'utf8'))
  return r.label === 'ترجمة آلية' && r.mark === 'machine' && (r.rows?.sharh?.sentences ?? []).some((x) => String(x).trim())
}
const langs = {}
const human = {}
const byM2 = {}
for (const lang of LANGS) {
  langs[lang] = []
  human[lang] = 0
  byM2[lang] = []
  for (const r of book.rows) {
    const id = r.hadeethenc?.id
    if (!id) continue
    if (has.has(`${id}:${lang}`)) {
      langs[lang].push(r.n)
      human[lang]++
    } else if (m2(lang, id)) {
      langs[lang].push(r.n)
      byM2[lang].push(r.n)
    }
  }
}
const cfg = {
  _about:
    "«الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218): M is the book's own count; the day's number is (the Riyadh day − epoch) mod M + 1 in Arabic; in another language the day takes, in order, the numbers of `langs[lang]` (the cycle repeating over them), the hadiths the reader understands in it. Written by scripts/index/qudsi-sql.mjs; worker/src/qudsi.ts reads it.",
  book: book.book,
  author: book.author,
  url: book.url,
  m: book.rows.length,
  epoch: '2026-11-21',
  human,
  langs,
  m2: Object.fromEntries(Object.entries(byM2).filter(([, v]) => v.length)),
}
fs.writeFileSync(path.join(ROOT, 'worker/src/config/qudsi-day.json'), JSON.stringify(cfg, null, 1) + '\n')
console.log(`${book.rows.length} rows → ${path.join(DATA, 'processed/qudsi.sql')}; human translation per language: ${JSON.stringify(human)}`)
