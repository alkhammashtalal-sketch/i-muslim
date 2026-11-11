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
// Generate once (add-on 0072-add160 §1.4): a row already reviewed (`status: "reviewed"`) is kept as it is while its
// Arabic and its rendering are unchanged; a row whose rendering changes with the glossary goes back to draft (it needs
// the independent review again). Drafts are made again from the glossary.
//
// The long notes the grammar cannot read whole («ملحوظة: …», «تنبيه: …», a chain of references…) are written once as
// free text (scripts/translate/notes/<lang>.json, Claude Opus, add-on 0072-add163): each rendering names the glossary
// terms it uses as {key} (filled with the language's own rendering, so «البخاري» is the same everywhere; {key|form}
// for one of the term's glossary `forms`, a case or a gender) and the quoted
// words of a hadith as {Q0}, {Q1}… and {X0}… (put back byte for byte from the Arabic, never translated). Its
// back-translation is the English master it follows clause by clause (notes/master.json), with the language's own
// back-translation of each glossary term. Such a row is `how: "free-note"`, draft until the independent review. The Arabic grade and takhrij are always shown verbatim; this is the
// marked line beside them (CLAUDE.md §3.10). Nothing here is wired into the interface yet.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { parseGrade, parseTakhrij, render, keptParts } from './grammar.mjs'
import { glossaryEntries, setOfKey, termsIn } from './check.mjs'
import { P, appUses, isHumanField, mawaqifGrades, readHadith, targetLangs } from './sources.mjs'

const NOTES_DIR = P('scripts/translate/notes')
const readJsonIf = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
export const notesMaster = () => readJsonIf(path.join(NOTES_DIR, 'master.json'))?.rows ?? {}
export const notesOf = (lang) => readJsonIf(path.join(NOTES_DIR, `${lang}.json`))?.rows ?? {}

/** The quoted words of a line the checker holds to be kept as they are (scripts/translate/check.mjs, 4.), in order:
 *  «…», "…", ((…)), and a bracket with Arabic words in it — not a grader's name, a book title, or a reference. */
export const isRefBracket = (q) => /^\((?:\s*(?:ج|ص|ح|رقم|\/|،|:|\d)\s*)+\)$/.test(q)
export function keptQuotes(ar) {
  return [...ar.matchAll(/«[^»]*»|"[^"]*"|\(\([^)]*\)\)|\([^()]*[ء-ي][^()]*\)/g)]
    .map((m) => m[0])
    .filter((q) => !/^\((الألباني|النووي|ابن حجر)\)$/.test(q) && !/^«(الموطأ|القَدَر|القدر)»$/.test(q) && !isRefBracket(q))
}

/** A free note in a language: its placeholders filled from the glossary and the Arabic; null when there is none. */
export function renderNote(field, ar, lang, gl, master = notesMaster(), notes = notesOf(lang)) {
  const id = rowId(field, ar)
  const t = notes[id]
  const m = master[id]
  if (!t || !m) return null
  const quotes = keptQuotes(ar)
  const extra = m.extra ?? []
  for (const x of extra) if (!ar.includes(x)) throw new Error(`notes ${id}: the kept words «${x}» are not in the Arabic`)
  const used = new Set()
  const fill = (s, back) =>
    s.replace(/\{([QX]\d+|[a-z]+(?:\.[\w.]+)?)(?:\|([^}]*))?\}/g, (_, k, form) => {
      if (/^Q\d+$/.test(k)) {
        const q = quotes[Number(k.slice(1))]
        if (q === undefined) throw new Error(`notes ${lang} ${id}: no ${k}`)
        return q
      }
      if (/^X\d+$/.test(k)) {
        const q = extra[Number(k.slice(1))]
        if (q === undefined) throw new Error(`notes ${lang} ${id}: no ${k}`)
        return q
      }
      const e = gl.terms[k]
      if (!e) throw new Error(`notes ${lang} ${id}: no glossary term ${k}`)
      used.add(k)
      if (back) return e.back
      // {key|form}: the term in one of its glossary forms (a case, a gender, a contraction), never a new wording
      if (form !== undefined && form !== e.render && !(e.forms ?? []).includes(form)) throw new Error(`notes ${lang} ${id}: «${form}» is not a form of ${k} in the glossary`)
      return form ?? e.render
    })
  const tr = fill(t, false)
  const backTranslation = fill(m.en, true)
  const left = /\{[^}]*\}/.exec(tr)
  if (left) throw new Error(`notes ${lang} ${id}: placeholder ${left[0]} left`)
  for (const q of quotes) if (!tr.includes(q)) throw new Error(`notes ${lang} ${id}: the quoted ${q} is not kept`)
  return { tr, backTranslation, terms: [...used].sort(), kept: [...quotes, ...extra] }
}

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
    const master = notesMaster()
    const notes = notesOf(l)
    const entries = glossaryEntries(gl).filter((e) => setOfKey(e.key) === 'grade-takhrij')
    const rows = []
    const untranslated = []
    const sorted = [...C[l].need].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    for (const [k, uses] of sorted) {
      const [field, ar] = k.split('\u0000')
      const id = rowId(field, ar)
      const k0 = kept.get(id)
      const t = translateOne(field, ar, gl)
      if (!t.ok) {
        const n = renderNote(field, ar, l, gl, master, notes)
        if (!n) {
          untranslated.push({ id, field, ar, uses, why: t.why })
          continue
        }
        // a free note: the glossary terms the Arabic calls for, and the ones its rendering names
        const glossaryTerms = [...new Set([...termsIn(ar, entries).map((e) => e.key), ...n.terms])].sort()
        if (k0 && k0.ar === ar && k0.tr === n.tr && k0.how === 'free-note') {
          rows.push({ ...k0, uses })
          continue
        }
        rows.push({ id, field, ar, tr: n.tr, glossaryTerms, backTranslation: n.backTranslation, keptArabic: n.kept, how: 'free-note', status: 'draft', reviewer: null, mark: 'machine', uses })
        continue
      }
      // a reviewed row stays reviewed while the glossary renders it the same
      if (k0 && k0.ar === ar && k0.tr === t.tr && k0.backTranslation === t.back) {
        rows.push({ ...k0, uses })
        continue
      }
      rows.push({ id, field, ar, tr: t.tr, glossaryTerms: t.terms, backTranslation: t.back, ...(t.kept.length ? { keptArabic: t.kept } : {}), status: 'draft', reviewer: null, mark: 'machine', uses, ...(k0 ? { changedAfterReview: true } : {}) })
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
      counts: { rows: rows.length, reviewed: rows.filter((r) => r.status === 'reviewed').length, freeNotes: rows.filter((r) => r.how === 'free-note').length, untranslated: untranslated.length, humanGrade: C[l].human.grade.length, humanTakhrij: C[l].human.takhrij.length },
      rows,
      untranslated,
    }
    // each list of strings (hadith ids, glossary terms) on one line, the rows one field a line (readable in review)
    fs.writeFileSync(file, JSON.stringify(out, null, 1).replace(/\[\n\s*("(?:[^"\\\n]|\\.)*",?\s*)+\]/g, (m) => JSON.stringify(JSON.parse(m))) + '\n')
    console.log(`${l}: ${rows.length} rows, ${untranslated.length} left in Arabic, human ${C[l].human.grade.length} grades / ${C[l].human.takhrij.length} takhrij`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
