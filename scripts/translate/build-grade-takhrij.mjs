// Method 2, set 1 (CLAUDE.md §1 «الطريقة 2»; add-on 0072-add160 §أ2): the hadith's grade and takhrij lines in each of
// the 31 languages other than Arabic, as a phrase dictionary.
//
//   node scripts/translate/build-grade-takhrij.mjs [lang …]
//
// For each language: the hadiths whose HadeethEnc row already gives the grade or the takhrij in the language are
// recorded as human (their ids, `human`), and not translated. Each distinct Arabic grade or takhrij that is still shown
// without a human translation somewhere (a hadith with no such row, «أذكار المواقف» without one in
// data/mawaqif-grades, the fasting calendar, the reminders) gets one row: the Arabic exactly as in our data (`ar`),
// its rendering from the language's glossary by the grammar (`tr`, scripts/translate/grammar.mjs), the glossary
// entries it used, and its back-translation into English from each entry's own back-translation. A line the grammar
// cannot read whole is listed in `untranslated` and stays Arabic alone; nothing is guessed.
//
// Generate once (add-on 0072-add160 §1.4): a row already reviewed (`status: "reviewed"`) with the same Arabic is kept as
// it is; drafts are made again from the glossary. The Arabic grade and takhrij are always shown verbatim; this is the
// marked line beside them (CLAUDE.md §3.10). Nothing here is wired into the interface yet.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { parseGrade, parseTakhrij, render, keptParts } from './grammar.mjs'
import { P, appUses, isHumanField, mawaqifGrades, readHadith, targetLangs } from './sources.mjs'

export const OUT_DIR = P('data/method2/grade-takhrij')
export const rowId = (field, ar) => `${field}:${crypto.createHash('sha1').update(ar).digest('hex').slice(0, 12)}`
export const glossaryOf = (lang) => JSON.parse(fs.readFileSync(P('scripts/translate/glossary', `${lang}.json`), 'utf8'))

/** Every use of a grade or takhrij in the app, per language: needed (no human translation beside it) or human. */
export async function collect(langs) {
  const H = await readHadith(langs)
  const app = appUses()
  const out = {}
  for (const l of langs) {
    const need = new Map() // `${field}\0${ar}` → number of uses with no human translation
    const add = (field, ar) => need.set(`${field}\u0000${ar}`, (need.get(`${field}\u0000${ar}`) ?? 0) + 1)
    const human = { grade: [], takhrij: [], mawaqif: { grade: [], takhrij: [] } }
    for (const [id, a] of H.ar) {
      if (a.grade) H.human[l].grade.has(id) ? human.grade.push(id) : add('grade', a.grade)
      if (a.attribution) H.human[l].takhrij.has(id) ? human.takhrij.push(id) : add('takhrij', a.attribution)
    }
    const mq = mawaqifGrades(l)
    for (const u of app) {
      if (u.mawaqif && u.hadith) {
        const row = mq[u.hadith]
        const trv = u.field === 'grade' ? row?.grade : row?.attribution
        if (isHumanField(l, u.ar, trv ?? '')) {
          human.mawaqif[u.field].push(u.hadith)
          continue
        }
      }
      add(u.field, u.ar)
    }
    human.mawaqif.grade = [...new Set(human.mawaqif.grade)]
    human.mawaqif.takhrij = [...new Set(human.mawaqif.takhrij)]
    out[l] = { need, human }
  }
  return out
}

export function translateOne(field, ar, gl) {
  const ast = (field === 'grade' ? parseGrade : parseTakhrij)(ar)
  if (!ast.ok) return { ok: false, why: ast.why }
  const r = render(ast, gl)
  const b = render(ast, gl, { back: true })
  return { ok: true, tr: r.text, terms: r.terms, back: b.text, kept: keptParts(ar) }
}

async function main() {
  const all = (await targetLangs()).map((l) => l.code)
  const langs = process.argv.slice(2).length ? process.argv.slice(2) : all
  const C = await collect(langs)
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const l of langs) {
    const gl = glossaryOf(l)
    const file = path.join(OUT_DIR, `${l}.json`)
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
    const kept = new Map((old?.rows ?? []).filter((r) => r.status === 'reviewed').map((r) => [r.id, r]))
    const rows = []
    const untranslated = []
    const sorted = [...C[l].need].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    for (const [k, uses] of sorted) {
      const [field, ar] = k.split('\u0000')
      const id = rowId(field, ar)
      const k0 = kept.get(id)
      if (k0 && k0.ar === ar) {
        rows.push({ ...k0, uses })
        continue
      }
      const t = translateOne(field, ar, gl)
      if (!t.ok) {
        untranslated.push({ id, field, ar, uses, why: t.why })
        continue
      }
      rows.push({ id, field, ar, tr: t.tr, glossaryTerms: t.terms, backTranslation: t.back, ...(t.kept.length ? { keptArabic: t.kept } : {}), status: 'draft', reviewer: null, mark: 'machine', uses })
    }
    const out = {
      set: 'grade-takhrij',
      lang: l,
      method: 'method-2',
      about:
        'The grade and takhrij lines (CLAUDE.md §1 الطريقة 2, §3.10; add-on 0072-add160 §أ2). The Arabic is always shown verbatim; `tr` is the marked line «ترجمة آلية» beside it. `human`: the hadiths whose HadeethEnc row (data/processed/hadith.jsonl, same id, this language) gives the grade or the takhrij in this language, shown as they are and not translated; `mawaqif`: the same from data/mawaqif-grades. `rows`: each Arabic grade or takhrij still shown without a human translation, rendered from scripts/translate/glossary/' +
        l +
        '.json by scripts/translate/grammar.mjs (quoted words of the hadith kept in Arabic, `keptArabic`); `uses`: how many times the app shows it with no human translation. `untranslated`: what the grammar cannot read whole; it stays Arabic alone. Checked by scripts/translate/check.mjs.',
      glossary: `scripts/translate/glossary/${l}.json`,
      human: { source: `HadeethEnc (hadeethenc.com), the ${l} row of the same hadith id`, grade: C[l].human.grade, takhrij: C[l].human.takhrij, mawaqif: C[l].human.mawaqif },
      counts: { rows: rows.length, untranslated: untranslated.length, humanGrade: C[l].human.grade.length, humanTakhrij: C[l].human.takhrij.length },
      rows,
      untranslated,
    }
    // each list of strings (hadith ids, glossary terms) on one line, the rows one field a line (readable in review)
    fs.writeFileSync(file, JSON.stringify(out, null, 1).replace(/\[\n\s*("(?:[^"\\\n]|\\.)*",?\s*)+\]/g, (m) => JSON.stringify(JSON.parse(m))) + '\n')
    console.log(`${l}: ${rows.length} rows, ${untranslated.length} left in Arabic, human ${C[l].human.grade.length} grades / ${C[l].human.takhrij.length} takhrij`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
