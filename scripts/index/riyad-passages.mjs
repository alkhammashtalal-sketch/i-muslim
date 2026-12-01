// «رياض الصالحين» as a hadith source of «اسأل» (decision 420 §5): the book's hadiths as passages, ready for the
// coordinator to load on next. Nothing is sent anywhere: this writes files only.
//
//   node scripts/index/riyad-passages.mjs [--measure]
//
// Which hadiths: the edition's hadiths in al-Bukhari's or Muslim's Sahih by an-Nawawi's own words or HadeethEnc's
// attribution (data/processed/riyad-book, scripts/ingest/riyad-book-build.py; never the editor's takhrij), not weak,
// and not already a passage of «اسأل» as a
// HadeethEnc hadith (the edition hadiths whose Arabic is a HadeethEnc row are left to that row: one passage per hadith).
// The passage (worker/src/hadith-index.ts's shape, kind 'hadith', id riyad:<n>):
//   text        the hadith's own paragraph as the edition prints it (an-Nawawi's attribution at its end), byte for byte;
//   text_en     the English book's translation of the same hadith (IslamHouse 290639), verbatim, where it is proved;
//   ref         «رياض الصالحين – <the chapter's title> – <n>» (CLAUDE.md §3 rule 1: the book, the chapter, the number);
//   url         the edition's page on IslamHouse;
//   extra       { riyad, bab, attribution: HadeethEnc's where it has one (none: the passages leave out the hadiths it has),
//               class 'sahih', tier '3' (after HadeethEnc's tiers 1–2 in the answer's order) }.
// Writes data/processed/riyad-book/riyad-passages.sql (passages, hadith_fts, hadith_en_fts; each FTS row written and
// replaced by the passage's rowid, looked up by its primary key, CLAUDE.md §12) and riyad-passages.ids.json (the ids for
// POST /api/admin/riyad-index, which embeds each passage's embed_text from D1 into imuslim-next-hadiths).
// --measure: the keyword-only proxy of relay/w1/0072-review-queue/riyad/ask-measure.json (see measure() below).
import fs from 'node:fs'
import path from 'node:path'
import { ftsIndexText, tokenize } from '../../worker/src/lib/normalize.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const DIR = path.join(P, 'riyad-book')
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
const book = read('riyad-book-ar.json')
const en = fs.existsSync(path.join(DIR, 'riyad-book-en.json')) ? read('riyad-book-en.json') : { rows: {} }
const EMBED_MAX = 4000

export const firstPara = (t) => t.split('\n')[0]
export const eligible = (h) => !h.weak && !!h.sahihayn && !(h.he && h.he.length)

const passages = Object.values(book.hadiths)
  .filter(eligible)
  .sort((a, b) => a.n - b.n)
  .map((h) => {
    const bab = book.babs[h.bab - 1]
    const text = firstPara(h.text)
    const textEn = en.rows[String(h.n)] ?? null
    return {
      id: `riyad:${h.n}`,
      source: 'islamhouse',
      kind: 'hadith',
      ref: `رياض الصالحين – ${bab.title} – ${h.n}`,
      url: book.source.url,
      text,
      text_en: textEn,
      text_search: ftsIndexText(text),
      embed_text: [bab.title, text, textEn].filter(Boolean).join('\n').slice(0, EMBED_MAX),
      extra: JSON.stringify({ riyad: h.n, bab: h.bab, attribution: h.attribution ?? null, class: 'sahih', tier: '3' }),
    }
  })

const q = (s) => (s === null || s === undefined ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`)
const sql = ['-- «رياض الصالحين» passages for «اسأل» (decision 420 §5), built by scripts/index/riyad-passages.mjs. Not loaded by this script.']
for (const p of passages) {
  sql.push(
    `INSERT INTO passages (id, source, kind, ref, url, text, text_en, text_search, embed_text, extra) VALUES (${[p.id, p.source, p.kind, p.ref, p.url, p.text, p.text_en, p.text_search, p.embed_text, p.extra].map(q).join(', ')}) ON CONFLICT(id) DO UPDATE SET source = excluded.source, kind = excluded.kind, ref = excluded.ref, url = excluded.url, text = excluded.text, text_en = excluded.text_en, text_search = excluded.text_search, embed_text = excluded.embed_text, extra = excluded.extra, indexed_at = datetime('now');`,
    `DELETE FROM hadith_fts WHERE rowid = (SELECT rowid FROM passages WHERE id = ${q(p.id)});`,
    `INSERT INTO hadith_fts (rowid, id, text_search) SELECT rowid, id, text_search FROM passages WHERE id = ${q(p.id)};`,
    `DELETE FROM hadith_en_fts WHERE rowid = (SELECT rowid FROM passages WHERE id = ${q(p.id)});`,
    ...(p.text_en ? [`INSERT INTO hadith_en_fts (rowid, id, text_en) SELECT rowid, id, text_en FROM passages WHERE id = ${q(p.id)};`] : []),
  )
}
fs.writeFileSync(path.join(DIR, 'riyad-passages.sql'), sql.join('\n') + '\n')
fs.writeFileSync(path.join(DIR, 'riyad-passages.ids.json'), JSON.stringify(passages.map((p) => p.id)))
const all = Object.values(book.hadiths)
console.log(
  JSON.stringify({
    hadiths: all.length,
    weak: all.filter((h) => h.weak).length,
    inSahihayn: all.filter((h) => h.sahihayn && !h.weak).length,
    alreadyHadeethEnc: all.filter((h) => h.sahihayn && !h.weak && h.he?.length).length,
    passages: passages.length,
    withEnglish: passages.filter((p) => p.text_en).length,
    sqlStatements: sql.length - 1,
  }),
)

// --measure: a local proxy, keyword retrieval only (no vectors: bge-m3 runs on Workers AI, and nothing is sent). For each
// Arabic question of eval/hadith-retrieval.v1.jsonl and eval/questions.v1.jsonl, BM25 over the hadith passages the
// answers have today (HadeethEnc's retrievable Arabic rows) and over the same with the Riyad passages; reported: the
// gold hits in the top 5 before and after (a Riyad passage counts for gold only through its HadeethEnc ids, so it never
// does: those are left out), how many questions get a Riyad passage into their top 5, and those passages' ids, for a
// reader to judge. The real measure is eval/run-retrieval.mjs on next once the coordinator has loaded them.
if (process.argv.includes('--measure')) {
  const rows = []
  for (const line of fs.readFileSync(path.join(P, 'hadith.jsonl'), 'utf8').split('\n')) {
    if (!line.includes('"lang": "ar"') && !line.includes('"lang":"ar"')) continue
    const r = JSON.parse(line)
    if (r.lang === 'ar' && (r.class === 'sahih' || r.class === 'hasan') && ['1', '2', '3'].includes(String(r.tier)) && !r.mawquf)
      rows.push({ id: `hadith:${r.id}`, terms: ftsIndexText([r.title, r.hadeeth ?? r.text].filter(Boolean).join('\n')).split(' ') })
  }
  const riyad = passages.map((p) => ({ id: p.id, terms: p.text_search.split(' ') }))
  const bm25 = (docs) => {
    const N = docs.length
    const df = new Map()
    let total = 0
    for (const d of docs) {
      total += d.terms.length
      for (const t of new Set(d.terms)) df.set(t, (df.get(t) ?? 0) + 1)
    }
    const avg = total / N
    return (qterms, k = 5) =>
      docs
        .map((d) => {
          const tf = new Map()
          for (const t of d.terms) tf.set(t, (tf.get(t) ?? 0) + 1)
          let s = 0
          for (const t of qterms) {
            const f = tf.get(t)
            if (!f) continue
            const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5))
            s += (idf * f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (d.terms.length / avg)))
          }
          return { id: d.id, s }
        })
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, k)
  }
  const before = bm25(rows)
  const after = bm25([...rows, ...riyad])
  const qs = ['eval/hadith-retrieval.v1.jsonl', 'eval/questions.v1.jsonl'].flatMap((f) =>
    fs
      .readFileSync(path.join(ROOT, f), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .filter((x) => x.lang === 'ar' && x.expected_behavior === 'answer')
      .map((x) => ({ ...x, set: path.basename(f) })),
  )
  const out = { questions: qs.length, goldBefore: 0, goldAfter: 0, withGold: 0, riyadInTop5: 0, rows: [] }
  for (const x of qs) {
    const terms = [...new Set(ftsIndexText(x.q).split(' ').filter((t) => t.length > 2))]
    const b = before(terms)
    const a = after(terms)
    const gold = (x.gold ?? []).filter((g) => g.startsWith('hadith:'))
    if (gold.length) {
      out.withGold++
      if (b.some((r) => gold.includes(r.id))) out.goldBefore++
      if (a.some((r) => gold.includes(r.id))) out.goldAfter++
    }
    const ry = a.filter((r) => r.id.startsWith('riyad:'))
    if (ry.length) out.riyadInTop5++
    out.rows.push({ id: x.id, set: x.set, q: x.q, gold, top5Before: b.map((r) => r.id), top5After: a.map((r) => r.id), riyad: ry.map((r) => ({ id: r.id, text: passages.find((p) => p.id === r.id).text.slice(0, 160) })) })
  }
  fs.mkdirSync(path.join(ROOT, 'relay/w1/0072-review-queue/riyad'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'relay/w1/0072-review-queue/riyad/ask-measure.json'), JSON.stringify(out, null, 1))
  console.log(JSON.stringify({ questions: out.questions, withGold: out.withGold, goldHit5Before: out.goldBefore, goldHit5After: out.goldAfter, questionsWithRiyadInTop5: out.riyadInTop5 }))
}
void tokenize
