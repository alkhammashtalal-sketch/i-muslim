// Load HadeethEnc into D1 (migration 0008): data/processed/hadith.jsonl (sahih and hasan) and hadith_weak.jsonl
// (weak, mawdu, mixed), as one SQL file of multi-row INSERT OR REPLACE statements, and the categories of the Arabic
// rows. seq numbers the Arabic rows fit for the card of the day (0..N-1, by numeric id): tier 1, the grade exactly
// «صحيح» with no qualifier, not mawquf (reply 0031-add14), and from chapters that suit every reader (reply 0031-add16
// §1): at least one of its categories under root 3 «العقيدة» or root 5 «الفضائل والآداب» of HadeethEnc's tree. A
// hadith whose categories all lie under roots 4 «الفقه وأصوله», 7 «السيرة والتاريخ», 2 or 6 is excluded, and one
// under neither set (e.g. root 1 «القرآن الكريم وعلومه» alone) is not accepted either; both are counted. The roots are
// the saved response of https://hadeethenc.com/api/v1/categories/roots/?language=ar (data/raw/hadeethenc/ar/_lists/
// roots.json), the parents those of data/raw/hadeethenc/categories-list-ar.json. N, the rule, the roots and every
// category id under root 3 or 5 go to worker/src/config/hadith-day.json, which the worker checks too (dayEligible).
// Migration 0009 adds `mawquf`. Migration 0013 adds `quiz`: «تأكد من فهمك» (reply 0033 §أ2), the questions of each
// (id, lang) row, computed here by scripts/index/hadith-quiz.mjs (its rules are written there) and written with the row.
//   node scripts/index/load-hadith.mjs
//   cd worker && npx wrangler d1 execute imuslim-next --remote --env next --file ../data/processed/hadith.sql
// For a D1 already loaded, data/processed/hadith-day.sql renumbers seq alone (reply 0031-add16 §1): it clears the old
// seq of the Arabic tier-1 rows through the (lang, tier, seq) index, then sets each new seq by primary key (id, lang).
//   cd worker && npx wrangler d1 execute imuslim-next --remote --env next --file ../data/processed/hadith-day.sql
// Likewise data/processed/hadith-quiz.sql fills `quiz` alone, by primary key, without reloading the rows (after 0013):
//   cd worker && npx wrangler d1 execute imuslim-next --remote --env next --file ../data/processed/hadith-quiz.sql
// The rows of some languages alone (reply 0033-add2 §2: the 21 languages fetched after the ten), for a D1 that has
// the others: data/processed/hadith-langs.sql, with no other file written.
//   node scripts/index/load-hadith.mjs --langs fa,ps,ug,…
//   cd worker && bash ../scripts/wr.sh d1 execute imuslim-next --remote --env next --file ../data/processed/hadith-langs.sql
// --out <name> writes those rows to data/processed/<name> instead, so an earlier hadith-langs.sql stays as it was
// (add-on 0072-add158 §1.6: the nine later languages, data/processed/hadith-langs-158.sql).
import fs from 'node:fs'
import path from 'node:path'
import { buildQuizzes } from './hadith-quiz.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = path.join(ROOT, 'data/processed')
const RAW = path.join(ROOT, 'data/raw/hadeethenc')
const read = (f) => (fs.existsSync(path.join(P, f)) ? fs.readFileSync(path.join(P, f), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
// Add-on 0072-add216 §1: the six languages of ADD216 (scripts/ingest/lib/hadeethenc-langs.mjs) are built into files of
// their own (hadeethenc-build.mjs --add216) and read here with the rest; their rows go to next by
//   node scripts/index/load-hadith.mjs --langs ak,ln,mos,om,rn,yao --out hadith-langs-add216.sql
// Add-on 0072-add269: the eleven served languages of ADD269 the same way (hadeethenc-build.mjs --add269):
//   node scripts/index/load-hadith.mjs --langs gu,kn,lt,mk,nl,pa,ro,rw,sq,sv,tg --out hadith-langs-add269.sql
const rows = [...read('hadith.jsonl'), ...read('hadith_weak.jsonl'), ...read('hadith-add216.jsonl'), ...read('hadith_weak-add216.jsonl'), ...read('hadith-add269.jsonl'), ...read('hadith_weak-add269.jsonl')]
// --langs fa,ps,…: only those languages' rows, to data/processed/hadith-langs.sql (their quizzes computed as always,
// from every row); hadith.sql, hadith-day.sql, hadith-quiz.sql and hadith-day.json are left as they are.
const argv = process.argv.slice(2)
const ONLY = argv.includes('--langs') ? new Set(String(argv[argv.indexOf('--langs') + 1] ?? '').split(',').filter(Boolean)) : null
if (ONLY && !ONLY.size) throw new Error('--langs needs a list, e.g. --langs fa,ps')
const OUT_NAME = argv.includes('--out') ? String(argv[argv.indexOf('--out') + 1] ?? '') : 'hadith-langs.sql'
if (!/^[\w.-]+\.sql$/.test(OUT_NAME)) throw new Error(`--out needs a file name ending in .sql, not «${OUT_NAME}»`)
const q = (s) => (s == null ? 'NULL' : `'${(typeof s === 'object' ? JSON.stringify(s) : String(s)).replace(/'/g, "''")}'`)
const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.startsWith('[') ? JSON.parse(v) : [])

// HadeethEnc's roots and category tree (reply 0031-add16 §1). The script stops if a root's title is not the one the
// rule names, so a renumbering on their side cannot change the rule silently.
const ROOTS_URL = 'https://hadeethenc.com/api/v1/categories/roots/?language=ar'
const ACCEPT = { 3: 'العقيدة', 5: 'الفضائل والآداب' }
const EXCLUDE = { 4: 'الفقه وأصوله', 7: 'السيرة والتاريخ', 2: 'الحديث وعلومه', 6: 'الدعوة والحسبة' }
const roots = JSON.parse(fs.readFileSync(path.join(RAW, 'ar/_lists/roots.json'), 'utf8'))
for (const [id, title] of Object.entries({ ...ACCEPT, ...EXCLUDE })) {
  const r = roots.find((x) => String(x.id) === id)
  if (r?.title !== title || r.parent_id != null) throw new Error(`root ${id} is «${r?.title}» in roots.json, not «${title}»`)
}
const tree = JSON.parse(fs.readFileSync(path.join(RAW, 'categories-list-ar.json'), 'utf8'))
const parent = new Map(tree.map((c) => [String(c.id), c.parent_id == null ? null : String(c.parent_id)]))
/** The root of a category (null when the category is not in the tree). */
const rootOf = (id) => {
  let x = String(id)
  for (let i = 0; i < 20 && x != null; i++) {
    if (!parent.has(x)) return null
    const up = parent.get(x)
    if (up == null) return x
    x = up
  }
  throw new Error(`category ${id}: no root within 20 steps`)
}
const acceptedCats = [...parent.keys()].filter((c) => rootOf(c) in ACCEPT).sort((a, b) => Number(a) - Number(b))

const base = rows.filter((r) => r.lang === 'ar' && r.tier === '1' && String(r.grade ?? '').trim() === 'صحيح' && !r.mawquf)
const kind = (r) => {
  const rs = list(r.categories).map(rootOf)
  if (rs.some((x) => x in ACCEPT)) return 'accepted'
  if (rs.length && rs.every((x) => x in EXCLUDE)) return 'excluded'
  return 'neither'
}
const kinds = { accepted: [], excluded: [], neither: [] }
for (const r of base) kinds[kind(r)].push(r)
const day = kinds.accepted.sort((a, b) => Number(a.id) - Number(b.id))
const seq = new Map(day.map((r, i) => [r.id, i]))
// Add-on 0072-add115 §1: the day never shows a hadith longer than one post of cards holds at the default size. Every
// day hadith up to DAY_MAX_CHARS letters (with their marks) goes on 18 cards or fewer, with its cover and closing card,
// in the builder's first design «المخطوطة» on the post (3:4), as web/e2e/v2-0072-cards-final.spec.ts measures; the
// shortest over it measured 5,393. The worker gives such a seq's day to another (worker/src/hadith.ts daySeq).
const DAY_MAX_CHARS = 5392
const longSeq = day.filter((r) => String(r.hadeeth ?? '').length > DAY_MAX_CHARS).map((r) => seq.get(r.id))
// Add-on 0072-add155 §4.1 (rule 10): the day's hadiths whose shown wording is not the two Sahihs' (or that carry a
// narration from another book), by id in worker/src/config/hadith-day-exclude.json. They keep their seq, so the other
// days keep theirs, and the worker gives their day to another as it does for the long ones.
const EXCLUDE_IDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/hadith-day-exclude.json'), 'utf8')).ids.map((x) => x.id)
const excludeSeq = EXCLUDE_IDS.filter((id) => seq.has(id)).map((id) => seq.get(id)).sort((a, b) => a - b)
// «تأكد من فهمك» (reply 0033 §أ2): every row's questions, by the same roots.
const { quizzes, stats: quizStats } = buildQuizzes(rows, rootOf)
const quizOf = (r) => quizzes.get(`${r.id}|${r.lang}`) ?? null
const out = []
const cols = 'id, lang, title, text, intro, attribution, grade, explanation, hints, words_meanings, reference, text_ar, grade_ar, attribution_ar, categories, class, tier, version, seq, mawquf, quiz'
// D1 refuses a statement over 100 KB (SQLITE_TOOBIG): rows are grouped up to 80 KB per INSERT.
const tuple = (r) =>
  `(${[
    q(r.id), q(r.lang), q(r.title), q(r.hadeeth), q(r.hadeeth_intro), q(r.attribution), q(r.grade), q(r.explanation), q(r.hints), q(r.words_meanings), q(r.reference),
    q(r.hadeeth_ar), q(r.grade_ar), q(r.attribution_ar), q(r.categories), q(r.class), q(r.tier), q(r.version), r.lang === 'ar' && seq.has(r.id) ? seq.get(r.id) : 'NULL', r.mawquf ? 1 : 0,
    q(quizOf(r)),
  ].join(', ')})`
let batch = []
let size = 0
const flush = () => {
  if (batch.length) out.push(`INSERT OR REPLACE INTO hadiths (${cols}) VALUES\n${batch.join(',\n')};`)
  batch = []
  size = 0
}
for (const r of ONLY ? rows.filter((x) => ONLY.has(x.lang)) : rows) {
  const t = tuple(r)
  const bytes = Buffer.byteLength(t)
  if (bytes > 95_000) throw new Error(`hadith ${r.id} ${r.lang} alone is ${bytes} bytes`)
  if (size + bytes > 80_000) flush()
  batch.push(t)
  size += bytes
}
flush()
if (ONLY) {
  // The rows of the languages asked for, alone (reply 0033-add2 §2): the same statements, nothing else written.
  const file = path.join(P, OUT_NAME)
  fs.writeFileSync(file, out.join('\n') + '\n')
  const n = {}
  for (const r of rows) if (ONLY.has(r.lang)) n[r.lang] = (n[r.lang] ?? 0) + 1
  console.log(
    `${OUT_NAME}: ${Object.values(n).reduce((a, b) => a + b, 0)} rows ${JSON.stringify(n)}; ${out.length} statements, ` +
      `${(fs.statSync(file).size / 1e6).toFixed(1)} MB, the largest ${Math.max(...out.map((s) => Buffer.byteLength(s)))} bytes`,
  )
  console.log('| lang | rows | with benefits | with a quiz | questions | dropped | tier X | none kept |')
  for (const [lang, s] of Object.entries(quizStats)) if (ONLY.has(lang)) console.log(`| ${lang} | ${s.rows} | ${s.withHints} | ${s.quizzes} | ${s.questions} | ${s.dropped} | ${s.tierX} | ${s.noQuiz} |`)
  process.exit(0)
}
const cats = []
for (const r of rows.filter((x) => x.lang === 'ar')) for (const c of list(r.categories)) cats.push(`(${q(String(c))}, ${q(r.id)}, ${q(r.tier)})`)
for (let i = 0; i < cats.length; i += 200) out.push(`INSERT OR REPLACE INTO hadith_categories (category, id, tier) VALUES\n${cats.slice(i, i + 200).join(',\n')};`)
fs.writeFileSync(path.join(P, 'hadith.sql'), out.join('\n') + '\n')

// The seq renumbering alone (reply 0031-add16 §1). `seq >= 0` reads the (lang, tier, seq) index; each new seq is set
// through the primary key (id IN … AND lang = 'ar'), 250 rows a statement, every statement far under 80 KB.
const renumber = [`UPDATE hadiths SET seq = NULL WHERE lang = 'ar' AND tier = '1' AND seq >= 0;`]
for (let i = 0; i < day.length; i += 250) {
  const part = day.slice(i, i + 250)
  renumber.push(`UPDATE hadiths SET seq = CASE id ${part.map((r) => `WHEN ${q(r.id)} THEN ${seq.get(r.id)}`).join(' ')} END WHERE lang = 'ar' AND id IN (${part.map((r) => q(r.id)).join(', ')});`)
}
for (const s of renumber) if (Buffer.byteLength(s) > 80_000) throw new Error(`a seq statement is ${Buffer.byteLength(s)} bytes`)
fs.writeFileSync(path.join(P, 'hadith-day.sql'), renumber.join('\n') + '\n')

// The quiz column alone (reply 0033 §أ2), every statement by primary key: one UPDATE per row that has a quiz, and the
// rows without one set to NULL by (lang, id IN …), 250 ids a statement, so a quiz that no longer holds is cleared.
const quizSql = []
const noQuiz = new Map()
for (const r of rows) {
  const z = quizOf(r)
  if (z) quizSql.push(`UPDATE hadiths SET quiz = ${q(z)} WHERE id = ${q(r.id)} AND lang = ${q(r.lang)};`)
  else noQuiz.set(r.lang, [...(noQuiz.get(r.lang) ?? []), r.id])
}
for (const [lang, ids] of noQuiz)
  for (let i = 0; i < ids.length; i += 250) quizSql.push(`UPDATE hadiths SET quiz = NULL WHERE lang = ${q(lang)} AND id IN (${ids.slice(i, i + 250).map(q).join(', ')});`)
for (const s of quizSql) if (Buffer.byteLength(s) > 80_000) throw new Error(`a quiz statement is ${Buffer.byteLength(s)} bytes`)
fs.writeFileSync(path.join(P, 'hadith-quiz.sql'), quizSql.join('\n') + '\n')

fs.writeFileSync(
  path.join(ROOT, 'worker/src/config/hadith-day.json'),
  JSON.stringify(
    {
      tier1_ar: day.length,
      rule: 'tier 1, grade exactly «صحيح», not mawquf (reply 0031-add14); and at least one category under root 3 «العقيدة» or root 5 «الفضائل والآداب» of HadeethEnc (reply 0031-add16 §1). A hadith whose categories all lie under roots 4, 7, 2 or 6 is excluded; one under neither set is not accepted.',
      roots_source: ROOTS_URL,
      roots: { accepted: ACCEPT, excluded: EXCLUDE },
      counts: { base: base.length, accepted: day.length, excluded: kinds.excluded.length, neither: kinds.neither.length },
      categories: acceptedCats,
      max_chars: DAY_MAX_CHARS,
      long_seq: longSeq,
      exclude_seq: excludeSeq,
    },
    null,
    1,
  ) + '\n',
)
const byLang = {}
for (const r of rows) byLang[r.lang] = (byLang[r.lang] ?? 0) + 1
console.log(
  `${rows.length} rows ${JSON.stringify(byLang)}; ${cats.length} category links; ${(fs.statSync(path.join(P, 'hadith.sql')).size / 1e6).toFixed(1)} MB; ` +
    `the day: ${base.length} tier-1 «صحيح» not mawquf → ${day.length} accepted (roots 3, 5), ${kinds.excluded.length} excluded (roots 4, 7, 2, 6 only), ${kinds.neither.length} under neither; ` +
    `${acceptedCats.length} accepted categories; hadith-day.sql ${renumber.length} statements, the largest ${Math.max(...renumber.map((s) => Buffer.byteLength(s)))} bytes`,
)
// «تأكد من فهمك»: per language, the rows with benefits, those given a quiz, their questions and the questions dropped
// (fewer than three valid wrong options); tier X are the rows weak, mawdu or mixed in their Arabic row or their own (no quiz).
console.log(
  `quiz: ${quizzes.size} rows, ${Object.values(quizStats).reduce((a, s) => a + s.questions, 0)} questions; hadith-quiz.sql ${quizSql.length} statements, ` +
    `${(fs.statSync(path.join(P, 'hadith-quiz.sql')).size / 1e6).toFixed(1)} MB, the largest ${Math.max(...quizSql.map((s) => Buffer.byteLength(s)))} bytes`,
)
console.log('| lang | rows | with benefits | with a quiz | questions | dropped | tier X | none kept |')
for (const [lang, s] of Object.entries(quizStats)) console.log(`| ${lang} | ${s.rows} | ${s.withHints} | ${s.quizzes} | ${s.questions} | ${s.dropped} | ${s.tierX} | ${s.noQuiz} |`)
