// Method 2: the checker of the stored translations (CLAUDE.md §1 «الطريقة 2»; add-on 0072-add160 §أ2, §أ5).
//
//   node scripts/translate/check.mjs [--quiet]
//
// For each language and each set (data/method2/grade-takhrij/<lang>.json, data/method2/salaf/<lang>.json):
//   1. the Arabic of every row is byte for byte the Arabic in our data now (a grade or takhrij shown by the app; the
//      salaf card's text, topic and lines as the card composes them);
//   2. every glossary term found in the Arabic is rendered by the glossary's own rendering (or one of its `forms`), and
//      every template the Arabic calls for («رواه», «صححه» …) is among the row's glossary terms; a draft of set 1 is
//      what the glossary renders now;
//   3. no Latin letter in a language not written in Latin letters (Urdu, Persian, Pashto, Kurdish, and the others the
//      language-barrier audit holds), except inside a glossary rendering that has one;
//   4. the parts kept: the quoted words of a hadith (`keptArabic`) stand in the translation byte for byte; a quoted
//      ayah is given by its human translation from our data (`humanQuotes`), never translated;
//   5. every row is marked machine, with its back-translation, a draft with no reviewer or a reviewed row with one;
//      except a saying HadeethEnc gives in a human translation (build-salaf.mjs HUMAN_SAYINGS): its row's own words,
//      verbatim, marked human with its source;
//   6. no saying of set 2 is the text of a hadith: none is inside a HadeethEnc Arabic hadith text (letters only).
// Exit code 1 on any error.
import fs from 'node:fs'
import path from 'node:path'
import { lexicon, stripMarks } from './grammar.mjs'
import { glossaryOf, translateOne, rowId, renderNote, isRefBracket } from './build-grade-takhrij.mjs'
import { HUMAN_SAYINGS, excerpt, readHumanSayings } from './build-salaf.mjs'
import { ARABIC_SCRIPT, P, appUses, readHadith, salafAttribution, salafCards, salafSource, SALAF_LABELS, targetLangs } from './sources.mjs'

/** Not written in Latin letters (scripts/audit/lang-barrier.mjs `nonLatin`). */
export const NON_LATIN = new Set(['ur', 'fa', 'ps', 'ku', 'zh', 'ru', 'uz', 'am', 'ta', 'ml', 'th', 'ja', 'bn', 'hi'])

const AR_LETTER = /[ء-يٮ-ۓۺ-ۿ]/
const PROCLITICS = ['', 'و', 'ف', 'ب', 'ل', 'ك', 'وب', 'ول', 'فب', 'فل']

/** The glossary's set of a key: the salaf card's own terms, or the grade and takhrij lines'. */
export const setOfKey = (key) => (/^(topic|label|s|w)\./.test(key) || /^tpl\.salaf|^tpl\.(volPage|page)$/.test(key) ? 'salaf' : 'grade-takhrij')

/** The glossary entries whose Arabic is in `ar`, longest first, each occurrence masking the shorter ones inside it.
 *  Entries of the same Arabic form are found together: the occurrence is rendered when any of them is. */
export function termOccurrences(ar, entries) {
  let s = stripMarks(ar)
  const found = []
  const byForm = new Map()
  for (const e of entries) for (const f0 of e.forms) byForm.set(stripMarks(f0), [...(byForm.get(stripMarks(f0)) ?? []), e])
  const forms = [...byForm.keys()].sort((a, b) => b.length - a.length)
  for (const f of forms) {
    for (const pre of PROCLITICS) {
      const surface = pre.endsWith('ل') && f.startsWith('ال') ? pre + f.slice(1) : pre + f
      let at = s.indexOf(surface)
      while (at >= 0) {
        const before = s[at - 1]
        const after = s[at + surface.length]
        if (!AR_LETTER.test(before ?? '') && !AR_LETTER.test(after ?? '')) {
          found.push(byForm.get(f))
          s = s.slice(0, at) + '\u0000'.repeat(surface.length) + s.slice(at + surface.length)
        }
        at = s.indexOf(surface, at + 1)
      }
    }
  }
  return found
}
export const termsIn = (ar, entries) => [...new Set(termOccurrences(ar, entries).flat())]

/** The glossary's entries with all their Arabic forms, longest first. */
export function glossaryEntries(gl) {
  const out = []
  for (const [key, t] of Object.entries(gl.terms)) out.push({ key, kind: 'term', forms: [t.ar, ...(t.arForms ?? [])], render: t.render, alt: t.forms ?? [] })
  for (const [key, t] of Object.entries(gl.templates)) if (t.ar) out.push({ key: `tpl.${key}`, kind: 'tpl', forms: t.ar })
  // the longest Arabic first: «صحيح مسلم» before «صحيح» and «مسلم»
  const len = (e) => Math.max(...e.forms.map((f) => stripMarks(f).length))
  return out.sort((a, b) => len(b) - len(a))
}

const lc = (s) => s.toLocaleLowerCase()
const hasRendering = (tr, e) => [e.render, ...e.alt].some((r) => lc(tr).includes(lc(r)))
const latinIn = (s) => s.match(/[A-Za-zÀ-ɏ]+/g) ?? []

function checkRow(lang, set, row, gl, entries, err) {
  const where = `${lang} ${set} ${row.id}`
  if (row.mark !== 'machine') err(`${where}: not marked machine`)
  if (typeof row.tr !== 'string' || !row.tr.trim()) err(`${where}: no translation`)
  if (typeof row.backTranslation !== 'string' || !row.backTranslation.trim()) err(`${where}: no back-translation`)
  if (row.status === 'draft' ? row.reviewer !== null : row.status === 'reviewed' ? !row.reviewer : true) err(`${where}: status ${row.status} with reviewer ${row.reviewer}`)
  if (!Array.isArray(row.glossaryTerms)) err(`${where}: no glossaryTerms`)
  // 2. the glossary's renderings (each set's own terms)
  // the card's own parts are checked where they stand: a topic in the topic line, a label in the labels, a name or a
  // book in the «قال …» and source lines and the quoted explanation; words (w.*) everywhere
  const inPlace = (key) =>
    key.startsWith('topic.') ? row.id.endsWith('.topic') : key.startsWith('label.') ? row.id.startsWith('salaf.label.') : key.startsWith('s.') ? /\.(sayer|source|explain)$/.test(row.id) : true
  for (const occ of termOccurrences(row.ar, entries.filter((e) => setOfKey(e.key) === set && inPlace(e.key)))) {
    const terms = occ.filter((e) => e.kind === 'term')
    const tpls = occ.filter((e) => e.kind === 'tpl')
    if (terms.length && !terms.some((e) => hasRendering(row.tr, e)) && !(set === 'grade-takhrij' && tpls.some((e) => row.glossaryTerms?.includes(e.key))))
      err(`${where}: «${terms[0].forms[0]}» is not rendered by the glossary's «${terms.map((e) => e.render).join('» or «')}» (${terms.map((e) => e.key).join(', ')})`)
    if (!terms.length && tpls.length && set === 'grade-takhrij' && !tpls.some((e) => row.glossaryTerms?.includes(e.key))) err(`${where}: «${tpls[0].forms[0]}» calls for ${[...new Set(tpls.map((e) => e.key))].join(' or ')}, not used`)
  }
  // 3. no Latin in a language not written in it, except what a glossary rendering holds
  if (NON_LATIN.has(lang)) {
    const allowed = new Set(Object.values(gl.terms).flatMap((t) => latinIn(t.render)))
    const bad = latinIn(row.tr).filter((w) => !allowed.has(w))
    if (bad.length) err(`${where}: Latin letters in ${lang}: ${bad.slice(0, 5).join(' ')}`)
  }
  // 4. kept parts
  for (const q of row.keptArabic ?? []) if (!row.tr.includes(q)) err(`${where}: the quoted Arabic ${q} is not kept as it is`)
  for (const m of row.ar.matchAll(/«[^»]*»|"[^"]*"|\(\([^)]*\)\)|\([^()]*[ء-ي][^()]*\)/g))
    if (set === 'grade-takhrij' && !/^\((الألباني|النووي|ابن حجر)\)$/.test(m[0]) && !/^«(الموطأ|القَدَر|القدر)»$/.test(m[0]) && !row.tr.includes(m[0]) && !isRefBracket(m[0]))
      err(`${where}: the quoted ${m[0]} is not kept`)
  // a placeholder of the Arabic stays
  for (const m of row.ar.matchAll(/\{\w+\}/g)) if (!row.tr.includes(m[0])) err(`${where}: placeholder ${m[0]} lost`)
}

/** Letters only, for the «is this a hadith's text» check. */
const letters = (s) => stripMarks(s).replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '')

export async function check({ quiet = false, only = null } = {}) {
  const errors = []
  const err = (m) => errors.push(m)
  const langs = (await targetLangs()).map((l) => l.code).filter((l) => !only || only.includes(l))
  const H = await readHadith([])
  // 1. the Arabic now
  const now = { grade: new Set(), takhrij: new Set() }
  for (const a of H.ar.values()) {
    if (a.grade) now.grade.add(a.grade)
    if (a.attribution) now.takhrij.add(a.attribution)
  }
  for (const u of appUses()) now[u.field].add(u.ar)
  const cards = salafCards()
  const salafAr = new Map()
  for (const c of cards) {
    salafAr.set(`salaf-${c.n}.topic`, c.topic)
    salafAr.set(`salaf-${c.n}.text`, c.text)
    salafAr.set(`salaf-${c.n}.sayer`, salafAttribution(c))
    salafAr.set(`salaf-${c.n}.source`, salafSource(c))
    if (c.explain?.kind === 'quote' && c.explain.by && c.explain.text) salafAr.set(`salaf-${c.n}.explain`, `قال ${c.explain.by}: «${c.explain.text}»`)
  }
  for (const [k, v] of Object.entries(SALAF_LABELS)) salafAr.set(`salaf.label.${k}`, v)
  // 6. the Arabic texts of the hadiths, letters only
  const hadithTexts = []
  for (const f of ['data/processed/hadith.jsonl', 'data/processed/hadith_weak.jsonl']) {
    const rl = (await import('node:readline')).createInterface({ input: fs.createReadStream(P(f)) })
    for await (const l of rl) {
      if (!l.includes('"lang":"ar"')) continue
      const r = JSON.parse(l)
      if (r.lang === 'ar' && r.hadeeth) hadithTexts.push(letters(r.hadeeth))
    }
  }
  const humanRows = readHumanSayings()
  // the human meanings of the ayat (a quoted ayah is given by one of them, never translated)
  const stats = {}
  for (const lang of langs) {
    if (!fs.existsSync(P('scripts/translate/glossary', `${lang}.json`))) {
      err(`${lang}: scripts/translate/glossary/${lang}.json is missing`)
      continue
    }
    const gl = glossaryOf(lang)
    const entries = glossaryEntries(gl)
    const st = (stats[lang] = { gradeTakhrij: 0, untranslated: 0, salaf: 0 })
    // set 1
    const f1 = P('data/method2/grade-takhrij', `${lang}.json`)
    if (!fs.existsSync(f1)) err(`${lang}: ${path.relative(P(), f1)} is missing`)
    else {
      const d = JSON.parse(fs.readFileSync(f1, 'utf8'))
      if (d.lang !== lang || d.set !== 'grade-takhrij') err(`${lang}: set 1 file header`)
      const ids = new Set()
      for (const row of d.rows) {
        st.gradeTakhrij++
        if (ids.has(row.id)) err(`${lang} set 1: duplicate ${row.id}`)
        ids.add(row.id)
        if (!now[row.field]?.has(row.ar)) err(`${lang} set 1 ${row.id}: the Arabic is not in the data now: ${row.ar.slice(0, 60)}`)
        if (row.id !== rowId(row.field, row.ar)) err(`${lang} set 1 ${row.id}: id does not match its Arabic`)
        checkRow(lang, 'grade-takhrij', row, gl, entries, err)
        if (row.how === 'free-note') {
          // a free note (scripts/translate/notes): what its placeholders render now, from the glossary and the Arabic
          let n = null
          try {
            n = renderNote(row.field, row.ar, lang, gl)
          } catch (e) {
            err(`${lang} set 1 ${row.id}: ${e.message}`)
          }
          if (n && (n.tr !== row.tr || n.backTranslation !== row.backTranslation)) err(`${lang} set 1 ${row.id}: the free note is not what notes/${lang}.json renders now (run build-grade-takhrij.mjs)`)
          if (!n && row.status === 'draft') err(`${lang} set 1 ${row.id}: a free note with no entry in scripts/translate/notes`)
        } else if (row.status === 'draft') {
          const t = translateOne(row.field, row.ar, gl)
          if (!t.ok || t.tr !== row.tr || t.back !== row.backTranslation) err(`${lang} set 1 ${row.id}: the draft is not what the glossary renders now (run build-grade-takhrij.mjs)`)
        }
      }
      for (const u of d.untranslated ?? []) {
        st.untranslated++
        if (!now[u.field]?.has(u.ar)) err(`${lang} set 1 untranslated ${u.id}: the Arabic is not in the data now`)
      }
    }
    // set 2
    const f2 = P('data/method2/salaf', `${lang}.json`)
    if (!fs.existsSync(f2)) err(`${lang}: ${path.relative(P(), f2)} is missing`)
    else {
      const d = JSON.parse(fs.readFileSync(f2, 'utf8'))
      if (d.lang !== lang || d.set !== 'salaf') err(`${lang}: set 2 file header`)
      const seen = new Set()
      for (const row of d.rows) {
        st.salaf++
        seen.add(row.id)
        const want = salafAr.get(row.id)
        if (want === undefined) err(`${lang} set 2 ${row.id}: no such text in data/salaf-daily.json`)
        else if (row.ar !== want) err(`${lang} set 2 ${row.id}: the Arabic differs from data/salaf-daily.json`)
        if (row.mark === 'human') {
          // HadeethEnc's own human wording of the saying (build-salaf.mjs HUMAN_SAYINGS): verbatim from its row, attributed
          const hs = row.humanSource
          const span = HUMAN_SAYINGS[row.id.match(/^salaf-(\d+)\./)?.[1]]?.excerpts?.[lang]
          const src = hs?.kind === 'hadeethenc' ? humanRows[hs.hadith]?.[lang] : null
          if (row.status !== 'human' || row.reviewer !== null || !hs || hs.lang !== lang) err(`${lang} set 2 ${row.id}: a human row is status human, with its source in the language`)
          else if (!src || !span || excerpt(src, span) !== row.tr) err(`${lang} set 2 ${row.id}: not HadeethEnc ${hs.hadith}'s ${lang} wording, verbatim`)
          continue
        }
        checkRow(lang, 'salaf', row, gl, entries, err)
        for (const q of row.humanQuotes ?? []) {
          if (!row.tr.includes(q.text)) err(`${lang} set 2 ${row.id}: the human translation of ${q.ref} is not in the translation`)
          if (!humanMeaning(lang, q).includes(q.text)) err(`${lang} set 2 ${row.id}: «${q.text.slice(0, 40)}» is not in ${q.source} ${q.ref} in our data`)
        }
        if (/﴿/.test(row.ar) && !(row.humanQuotes ?? []).some((q) => q.kind === 'ayah') && !(row.arabicKeptQuotes ?? []).length) err(`${lang} set 2 ${row.id}: a quoted ayah with no human translation and not kept in Arabic`)
        for (const q of row.arabicKeptQuotes ?? []) if (!row.tr.includes(q)) err(`${lang} set 2 ${row.id}: the quote kept in Arabic is not there`)
        // 6. not a hadith's text
        if (row.id.endsWith('.text') || row.id.endsWith('.explain')) {
          const L = letters(row.ar.replace(/﴿[^﴾]*﴾/g, ''))
          if (L.length >= 25 && hadithTexts.some((h) => h.includes(L))) err(`${lang} set 2 ${row.id}: this is the text of a hadith in HadeethEnc; it is not machine translated`)
        }
      }
      for (const id of salafAr.keys()) if (!seen.has(id)) err(`${lang} set 2: ${id} has no row`)
    }
  }
  if (!quiet) {
    for (const e of errors.slice(0, 60)) console.log('ERROR', e)
    if (errors.length > 60) console.log(`… and ${errors.length - 60} more`)
    console.log(errors.length ? `${errors.length} errors` : `ok: ${langs.length} languages, ${Object.values(stats).reduce((a, s) => a + s.gradeTakhrij + s.salaf, 0)} rows`)
  }
  return { errors, stats }
}

// --- the human meanings our data holds for an ayah, by the source the app shows for the language -------------------
const MEANING_FILES = ['data/processed/meanings.jsonl', 'data/processed/meanings-add60.jsonl', 'data/processed/meanings-add158.jsonl', 'data/processed/ayah_translations.jsonl']
let meaningCache = null
function humanMeaning(lang, q) {
  if (q.kind !== 'ayah') return ''
  if (!meaningCache) {
    meaningCache = new Map()
    for (const f of MEANING_FILES) {
      if (!fs.existsSync(P(f))) continue
      for (const l of fs.readFileSync(P(f), 'utf8').split('\n')) {
        if (!l.includes('"sura":')) continue
        const r = JSON.parse(l)
        meaningCache.set(`${r.lang}|${r.source_key ?? ''}|${r.sura}:${r.aya}`, r.text)
      }
    }
    for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
      if (!l.trim()) continue
      const r = JSON.parse(l)
      meaningCache.set(`en|sahih_international|${r.sura}:${r.aya}`, r.text_en)
    }
  }
  return meaningCache.get(`${lang}|${q.sourceKey ?? ''}|${q.sura}:${q.aya}`) ?? ''
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const { errors } = await check({ quiet: process.argv.includes('--quiet'), only: only.length ? only : null })
  process.exit(errors.length ? 1 : 0)
}
