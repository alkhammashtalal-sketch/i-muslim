// Method 2: the checker of the stored translations (CLAUDE.md §1 «الطريقة 2»; add-on 0072-add160 §أ2, §أ5).
//
//   node scripts/translate/check.mjs [--quiet] [--muyassar | --sharh] [lang …]
//   (with no flag: the two sets below, the Muyassar (A1) and the sharh (A2, scripts/translate/sharh-check.mjs))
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
import { meaningExcluded } from '../index/meaning-exclusions.mjs'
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

let quranTextCache = null
/** The ayah's text in data/processed/quran.jsonl (KSU, source أ), or null. */
function quranText(sura, aya) {
  if (!quranTextCache) {
    quranTextCache = new Map()
    for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l); quranTextCache.set(`${r.sura}:${r.aya}`, r.text) }
  }
  return quranTextCache.get(`${sura}:${aya}`) ?? null
}

/** decisions-1.3 #48 and #62: a saying that quotes part of an ayah gives it neither by a cut of a human translation nor
 *  by a translation of ours. In a language written in Latin letters: the quoted words in transliteration, in
 *  parentheses. In any other: the quoted words in Arabic, byte for byte a part of the ayah's text in
 *  data/processed/quran.jsonl (whole words), inside quotation marks. Either way with its reference in the same
 *  sentence. The errors of a row's `partialAyahQuotes` ({ sura, aya, ar, form, text, refText }). */
export function partialAyahQuoteErrors(lang, row, ayahText = quranText) {
  const out = []
  const END = /[.!?。！？।۔؟።]/
  const asciiDigits = (s) => s.replace(/\p{Nd}/gu, (d) => { let cp = d.codePointAt(0), n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(cp - 1))) cp--, n++; return String(n) })
  const quoted = [...(row.ar ?? '').matchAll(/﴿([^﴾]*)﴾/g)].map((m) => letters(m[1]))
  for (const q of row.partialAyahQuotes ?? []) {
    const ayah = ayahText(q.sura, q.aya) ?? ''
    const at = q.ar ? ayah.indexOf(q.ar) : -1
    const edge = (i) => i < 0 || i >= ayah.length || /\s/.test(ayah[i])
    if (at < 0 || q.ar.length >= ayah.length || !edge(at - 1) || !edge(at + q.ar.length)) out.push(`«${q.ar}» is not a part of ${q.sura}:${q.aya} in data/processed/quran.jsonl, whole words, byte for byte`)
    if (!quoted.includes(letters(q.ar ?? ''))) out.push(`«${q.ar}» is not the ayah the Arabic quotes`)
    const arabic = NON_LATIN.has(lang)
    if (q.form !== (arabic ? 'arabic' : 'transliteration')) out.push(`the quoted words of ${q.sura}:${q.aya} are ${arabic ? 'in Arabic' : 'in transliteration'} in ${lang} (form ${q.form})`)
    if (!arabic && !/^[A-Za-z][A-Za-z' -]*$/.test(q.text ?? '')) out.push(`the transliteration of ${q.sura}:${q.aya} is not in plain Latin letters`)
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const m = arabic ? new RegExp(`[“”«»"„「『]${esc(q.ar ?? '')}[“”«»"」』]`).exec(row.tr) : new RegExp(esc(`(${q.text})`)).exec(row.tr)
    if (!m) {
      out.push(arabic ? `the Arabic of ${q.sura}:${q.aya} is not in the translation inside quotation marks` : `(${q.text}) is not in the translation`)
      continue
    }
    const from = row.tr.slice(0, m.index).search(new RegExp(`${END.source}[^${END.source.slice(1, -1)}]*$`))
    const tail = row.tr.slice(m.index + m[0].length).search(END)
    const sentence = row.tr.slice(from < 0 ? 0 : from + 1, tail < 0 ? row.tr.length : m.index + m[0].length + tail)
    if (!q.refText || !sentence.includes(q.refText) || !asciiDigits(q.refText).includes(String(q.aya))) out.push(`the reference of ${q.sura}:${q.aya} is not in the sentence of its quoted words`)
  }
  return out
}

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
        if (/﴿/.test(row.ar) && !(row.humanQuotes ?? []).some((q) => q.kind === 'ayah') && !(row.arabicKeptQuotes ?? []).length && !(row.partialAyahQuotes ?? []).length) err(`${lang} set 2 ${row.id}: a quoted ayah with no human translation and not kept in Arabic`)
        for (const e of partialAyahQuoteErrors(lang, row)) err(`${lang} set 2 ${row.id}: ${e}`)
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
export function humanMeaning(lang, q) {
  if (q.kind !== 'ayah') return ''
  if (!meaningCache) {
    meaningCache = new Map()
    for (const f of MEANING_FILES) {
      if (!fs.existsSync(P(f))) continue
      for (const l of fs.readFileSync(P(f), 'utf8').split('\n')) {
        if (!l.includes('"sura":')) continue
        const r = JSON.parse(l)
        // a meaning the app hides (shared/meaning-exclusions.json, decisions-1.3 #202 (ب)) is no quote of its ayah
        if (meaningExcluded(r)) continue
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

/** decisions-1.3 #47: the exclamation and sentence-length guards are on our own words, not on a verbatim human quote
 *  (the translator's text, given with its reference): the text with each human quote taken out. One small function, so
 *  every set of method 2 (the Muyassar's humanQuotes, the sharh's ayahQuotes) reads the exemption the same way. */
export function withoutHumanQuotes(text, quotes) {
  let t = String(text ?? '')
  for (const q of quotes ?? []) {
    const s = typeof q === 'string' ? q : q?.text
    if (s) t = t.split(s).join(' ')
  }
  return t
}

// --- Item A1 (decisions-1.3 #28): al-Tafsir al-Muyassar translated by method 2, data/method2/muyassar/<lang>.json ---
// Each row: { id, ar, sentences, text, backSentences, backTranslation, glossaryTerms, termExceptions?, mark, label,
// status, reviewer }. Checked:
//   1. `ar` is the Muyassar of the ayah in data/processed/quran.jsonl, byte for byte; the ayah is in the batch's scope;
//   2. the structural guard of the reviewed Muyassar (worker/src/explain.ts alignedCheck): one sentence per Arabic
//      sentence (split after . ؛ ؟ !), none empty, each between a third and three times its Arabic sentence's length;
//      the whole text between MUYASSAR_RATIO times the Arabic; in the language's script (Urdu: at least 80% Arabic
//      script and no Latin letter at all; Malay, German, Portuguese: at least 80% Latin); no four consecutive words of
//      the ayah's Arabic; sharing six words with its Sahih International meaning is a warning;
//   3. every glossary term (the glossary's `muyassar` section) found in the Arabic is rendered by its form, unless the
//      row names it in `termExceptions` with the reason; `glossaryTerms` lists exactly the terms rendered;
//   4. an ayah the Muyassar quotes ({…}) is never translated: `humanQuotes` gives it by the human translation of its
//      meaning in our data (the source the app shows for the language), verbatim and found there;
//   5. no exclamation mark; a back-translation to English sentence by sentence; marked machine «ترجمة آلية», a draft
//      with no reviewer (or reviewed with one);
//   6. a hadith the Muyassar quotes by its words (decisions-1.3 #31: 68:42) is never translated: it stays in Arabic,
//      byte for byte the Muyassar's own words, inside quotation marks, with its reference (`hadithQuotes`: { kind:
//      "hadith", ar, source: "HadeethEnc", hadith, url }, the hadith in our data). That Arabic is the only Arabic a
//      Latin-script row may carry (ﷺ aside); the script share and the glossary are read without it. A Muyassar that
//      says «رواه البخاري / مسلم» with no hadithQuotes is an error.
//      Decision 155 (ب): where HadeethEnc has a human translation of that hadith in the language, the row may give its
//      matching span beside the Arabic (`hadithHuman`: { kind: "hadith-human", hadith, lang, ar, text, source, url }), verbatim
//      from that hadith's text in data/processed/hadith.jsonl, with its page in the language; a missing one is a warning.
/** Decision 147: the seven languages of the 1.2 era whose published Muyassar files translate the ayah's words (bn, en, es, fr, hi, id, tr).
 *  A named list, never a rule: method 2 reaches them only for the ayat BACKLOG_144 names (muyassar-scope.mjs), never for a new batch. */
export const MUYASSAR_BACKLOG_LANGS = ['bn', 'en', 'es', 'fr', 'hi', 'id', 'tr']
export const MUYASSAR_LANGS = ['ms', 'de', 'pt', 'ur', 'ha', 'so', 'yo', 'am', 'ru', 'sw', ...MUYASSAR_BACKLOG_LANGS]
/** The languages whose script is not Latin that the Muyassar covers: the ayah's words stay as Arabic bytes (decision 62), no Latin letter
 *  in the text (a hadith's reference aside), the language's own script is the body of the text. */
export const MUYASSAR_NON_LATIN = { ur: /\p{Script=Arabic}/gu, bn: /[\p{Script=Bengali}]/gu, hi: /[\p{Script=Devanagari}]/gu, ru: /[\p{Script=Cyrillic}]/gu }
export const MUYASSAR_DIR = 'data/method2/muyassar'
/** The whole translation against the whole Arabic, in characters (Arabic is written without its vowels). */
export const MUYASSAR_RATIO = { ms: [0.8, 2.6], de: [0.8, 2.6], pt: [0.8, 2.6], ur: [0.7, 2.2], ha: [0.8, 2.6], so: [0.8, 2.6], yo: [0.8, 2.6], am: [0.5, 1.8], ru: [0.7, 2.6], sw: [0.8, 2.6], bn: [0.7, 2.6], en: [0.8, 2.6], es: [0.8, 2.6], fr: [0.8, 2.6], hi: [0.7, 2.6], id: [0.8, 2.6], tr: [0.7, 2.6] }
/** al-Muyassar in sentences, as the app's guard splits it (worker/src/explain.ts splitSentences). */
export const splitSentences = (text) => text.split(/(?<=[.؛؟!])\s+/u).map((s) => s.trim()).filter(Boolean)

/** The hadith the Muyassar quotes and the row keeps in Arabic (decisions-1.3 #31), as the row names them. */
export const hadithQuotesOf = (row) => (Array.isArray(row?.hadithQuotes) ? row.hadithQuotes.filter((q) => typeof q?.ar === 'string' && q.ar) : [])
/** A text without the kept hadith: each quote, and each of its sentences where a sentence boundary cuts it. */
export function withoutHadith(text, quotes) {
  let t = text ?? ''
  for (const q of quotes) for (const piece of [q.ar, ...splitSentences(q.ar)]) t = t.split(piece).join(' ')
  return t
}
/** HadeethEnc's page of a hadith (as build-salaf.mjs writes it): the Arabic page, the quote being Arabic. */
export const hadeethencUrl = (id) => `https://hadeethenc.com/ar/browse/hadith/${id}`
let hadithIdsCache = null
function hadithIdsInData() {
  if (hadithIdsCache) return hadithIdsCache
  const f = P('data/processed/hadith.jsonl')
  hadithIdsCache = new Set()
  if (fs.existsSync(f)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/"lang":"ar","version":"[^"]*","id":"(\d+)"/g)) hadithIdsCache.add(m[1])
  return hadithIdsCache
}

/** Decision 155 (ب): HadeethEnc's own human translation of a hadith in `lang` (data/processed/hadith.jsonl, the row's `hadeeth`),
 *  or null. The file is read once, and only the rows of the hadith the Muyassar drafts keep in Arabic (plus those asked for)
 *  are parsed. */
const humanHadithCache = new Map()
let humanHadithWanted = null
export function humanHadithText(id, lang) {
  const key = `${id}|${lang}`
  if (humanHadithCache.has(key)) return humanHadithCache.get(key)
  const f = P('data/processed/hadith.jsonl')
  if (!fs.existsSync(f)) return null
  if (!humanHadithWanted) {
    humanHadithWanted = new Set()
    const dir = P(MUYASSAR_DIR)
    for (const n of fs.existsSync(dir) ? fs.readdirSync(dir) : [])
      if (n.endsWith('.json')) for (const m of fs.readFileSync(path.join(dir, n), 'utf8').matchAll(/"hadith": "(\d+)"/g)) humanHadithWanted.add(m[1])
  }
  humanHadithWanted.add(String(id))
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = /^\{"lang":"([a-z]+)","version":"[^"]*","id":"(\d+)"/.exec(l)
    if (!m || !humanHadithWanted.has(m[2])) continue
    humanHadithCache.set(`${m[2]}|${m[1]}`, JSON.parse(l).hadeeth ?? null)
  }
  for (const w of humanHadithWanted) for (const lg of ['ms', 'de', 'pt', 'ur', 'ha', 'so', 'yo', 'am', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'tr']) if (!humanHadithCache.has(`${w}|${lg}`)) humanHadithCache.set(`${w}|${lg}`, null)
  return humanHadithCache.get(key) ?? null
}
/** HadeethEnc's page of a hadith in the reader's language (decision 155: the human translation's own page). */
export const hadeethencLangUrl = (lang, id) => `https://hadeethenc.com/${lang}/browse/hadith/${id}`
/** `hadithHuman` of a row: the entries that are well formed objects. */
export const hadithHumanOf = (row) => (Array.isArray(row?.hadithHuman) ? row.hadithHuman.filter((h) => h && typeof h.text === 'string' && h.text) : [])

/** The glossary's Muyassar terms as termOccurrences reads them. */
export const muyassarEntries = (gl) =>
  Object.entries(gl.muyassar?.terms ?? {})
    .map(([key, t]) => ({ key, kind: 'term', forms: [t.ar, ...(t.arForms ?? [])], render: t.render, alt: t.forms ?? [] }))
    .sort((a, b) => Math.max(...b.forms.map((f) => stripMarks(f).length)) - Math.max(...a.forms.map((f) => stripMarks(f).length)))

/** The terms the Arabic calls for: [{ keys, rendered }] per occurrence, given the translation. */
export function muyassarTerms(ar, text, entries) {
  return termOccurrences(ar, entries).map((occ) => ({ keys: occ.map((e) => e.key), rendered: occ.filter((e) => hasRendering(text, e)).map((e) => e.key) }))
}
/** `glossaryTerms` of a row: the terms found in the Arabic and rendered in the translation, sorted. */
export const muyassarGlossaryTerms = (ar, text, entries) => [...new Set(muyassarTerms(ar, text, entries).flatMap((o) => o.rendered))].sort()

let quranScanCache = null
/** Decision 156: the Quran's 6-word runs, loaded once (muyassar-quran-scan.mjs). */
async function loadQuranScan() {
  quranScanCache ??= (await import('./muyassar-quran-scan.mjs')).loadQuran()
  return quranScanCache
}

let normalizeArabicFn = null
async function normalizer() {
  normalizeArabicFn ??= (await import(new URL('../../worker/src/lib/normalize.ts', import.meta.url).href)).normalizeArabic
  return normalizeArabicFn
}
const words = (s) => s.toLowerCase().replace(/[[\]]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)

/** A translator's footnote mark in a QuranEnc translation of the meanings: «[1]». */
export const FOOTNOTE_MARK = /\[\d+\]/
/** decisions-1.3 #74: a human translation of an ayah as the app shows it with its footnote marks taken off. The rule is
 *  the app's own, byte for byte (web/src/v2/cards/decks.ts meaningOf, add-on 0072-add115 §3): a mark before a comma or a
 *  stop goes with the spaces about it («چاہے[1] ،» → «چاہے،»), every other mark with the spaces before it. The footnote
 *  is not in the text (QuranEnc gives it in a field of its own, folded under the meaning in the reader), and the
 *  translator's own words in parentheses stay. A text with no mark is returned as it is. */
export const shownMeaning = (t) => String(t ?? '').replace(/\s*\[\d+\]\s*(?=[،,.۔])/g, '').replace(/\s*\[\d+\]/g, '')

/** Decision 160: a part of a human translation that carries footnote marks is accepted when the span has no mark in it
 *  and does not stop at one (in the raw text the span is followed by a mark, the spaces before it aside): it says what the
 *  ayah says there, and the mark refers to a footnote, not to the ayah's text. The whole of the shown form is accepted
 *  as before (decision 74); a span cut right before a mark, or with a mark inside, is refused.
 *  Review 20–21 (the edge cases of the rule, measured on Gummi's 1,123 marks): a span also stops at a mark when only
 *  punctuation or quote marks stand between («laushi,[1]», «zãmani.[1]», «jinkiri."[1]»: 105, 66 and 21 of Gummi's
 *  marks stand after such a sign); it starts at one when the mark is written against the word the span begins with
 *  («gani [1]daga», 49 marks); and a span cut inside a word («daidait» of «daidaita[1]») is no part of the text. */
const STOPS_AT_MARK = /^[\s"'“”‘’«»،,.;:!?؟۔]*\[\d+\]/u
export function partOfMarked(raw, span) {
  if (!span || FOOTNOTE_MARK.test(span)) return false
  for (let at = raw.indexOf(span); at >= 0; at = raw.indexOf(span, at + 1)) {
    const before = raw.slice(0, at)
    const after = raw.slice(at + span.length)
    if (STOPS_AT_MARK.test(after) || /\[\d+\]$/.test(before)) continue
    if (/[\p{L}\p{M}\p{N}]$/u.test(before) || /^[\p{L}\p{M}\p{N}]/u.test(after) || /^'\p{L}/u.test(after)) continue
    return true
  }
  return false
}

/** Decision 163: each `humanQuotes` entry names the Arabic it says, in `ar`: whole words of the ayah it quotes, side by side in it, the whole ayah for a quote
 *  of the whole ayah as the app shows it. The scan (muyassar-quran-scan.mjs) then reads a run of the Muyassar as quoted only when `ar` covers it, not
 *  because the ayah has it. What `ar` says of the human words is the reviewer's to read: no machine tells which Arabic a German span translates.
 *  `edge` (a span's, optional) is the one word beside `ar` in the ayah that serves the Muyassar's own clause («شيء» of 15:86, «أولئك» of 57:19, triage §1.4):
 *  it is left outside the span, declared, and the reviewer reads it. The Hausa file (another branch, the Gummi quotes) is given its `ar` when that branch is
 *  merged here: AR_PENDING_LANGS. Returns the errors. */
export const AR_PENDING_LANGS = []
export function humanQuoteArErrors(q, lang, shown, ayah) {
  const out = []
  const ref = `${q.sura}:${q.aya}`
  const has = typeof q.ar === 'string' && q.ar.trim()
  if (!has) return AR_PENDING_LANGS.includes(lang) ? out : [`the human quote of ${ref} has no \`ar\`: the Arabic words of the run it says, whole words of the ayah (decision 163)`]
  if (q.edge !== undefined && (typeof q.edge !== 'string' || arWords(q.edge).length !== 1 || q.span !== true)) out.push(`the human quote of ${ref}: \`edge\` is one Arabic word, and only a span (span: true) declares one`)
  if (!ayah) return out
  const f = (t) => arWords(t).map(foldWord)
  const aw = f(ayah)
  const w = f(q.ar)
  const at = (() => {
    for (let i = 0; i + w.length <= aw.length; i++) if (w.every((x, k) => aw[i + k] === x)) return i
    return -1
  })()
  if (at < 0) out.push(`the human quote of ${ref}: \`ar\` «${q.ar.slice(0, 40)}» is not whole consecutive words of the ayah (decision 163)`)
  else {
    if (q.span !== true && shown === q.text && w.length !== aw.length) out.push(`the human quote of ${ref} is the whole ayah as the app shows it: its \`ar\` is the whole ayah (decision 163)`)
    if (q.edge && arWords(q.edge).length === 1) {
      const e = f(q.edge)[0]
      if (aw[at - 1] !== e && aw[at + w.length] !== e) out.push(`the human quote of ${ref}: \`edge\` «${q.edge}» is not the word beside \`ar\` in the ayah`)
    }
  }
  return out
}

/** Decision 47: the humanQuotes whose text is the human translation in our data byte for byte (the whole entry; or, decision 156, a verbatim
 *  span of it that the entry marks `span: true`: the matching span of another sura's ayah that the Muyassar repeats; an unmarked excerpt is not exempt) and that carry their reference in the translation: only these are exempt from the exclamation mark and the
 *  sentence-length guards, which are about our own writing. Decision 74: the whole entry as the app shows it, its
 *  footnote marks off (shownMeaning); for a translation with no mark that is the data's text itself. */
/** Review 32: a span marked `span: true` is exempt only when it has at least this many words. The exempt text is cut from the
 *  whole sentence wherever it stands, so a one-word span («!», «esses!») would carry our own exclamation marks and length
 *  away with it. The spans of decision 156 are the human rendering of a run of six Arabic words or more (five words at the least). */
export const SPAN_MIN_WORDS = 3
const spanWords = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean).length
export function exemptQuoteSpans(row, lang, ctx) {
  const meaning = ctx.meaning ?? humanMeaning
  const text = Array.isArray(row?.sentences) ? row.sentences.map((s) => String(s).trim()).join(' ') : ''
  return (Array.isArray(row?.humanQuotes) ? row.humanQuotes : []).filter(
    (q) => q?.kind === 'ayah' && typeof q.text === 'string' && q.text && typeof q.ref === 'string' && q.ref && q.sura > 0 && q.aya > 0 && (q.span === true ? spanWords(q.text) >= SPAN_MIN_WORDS && shownMeaning(meaning(lang, q)).includes(q.text) : shownMeaning(meaning(lang, q)) === q.text) && text.includes(q.text) && text.includes(q.ref),
  )
}

/** The ayah's text of a "S:A" in data/processed/quran.jsonl, or null (ctx.ayahText, when given, stands in for the data). */
const ayahTextOf = (ctx, ref) => {
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(String(ref ?? ''))
  if (!m) return null
  return ctx?.ayahText ? ctx.ayahText(ref) ?? null : quranText(Number(m[1]), Number(m[2]))
}
/** Diacritics set aside, nothing else (the letters, hamza forms included, stay as they are). */
export const unmark = (s) => String(s ?? '').replace(/[\p{Mn}ـ]/gu, '')
export const arWords = (s) => unmark(s).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
/** The folds of ayahWordsOf on one unmarked word (decisions 71, 76, 89, 141 and review 18), exported for the hadith-wording scan (decision 154). */
export const foldWord = (w) => w.replace(/ة/g, 'ه').replace(/سماوات/g, 'سموات').replace(/ؤو/g, 'ءو').replace(/داوود/g, 'داود').replace(/[إا]سرائيل/g, 'اسرائيل')
/** decisions-1.3 #48/#62: the ayah's own words that a span of the Muyassar gives, or null. The span must be whole words
 *  of the ayah, word by word with the diacritics (and the Muyassar's punctuation) set aside, and a strict part of it.
 *  Returns the ayah's bytes for those words, as data/processed/quran.jsonl writes them. */
export function ayahWordsOf(span, ayah) {
  // decision 71: «ة» and «ه» are one letter here (the Muyassar writes «درجه» for the ayah's «درجة»); decision 76: «سموات» and
  // «سماوات» are one word. These two are folded in the words themselves.
  // decision 89: the hamza's seat: «يقرؤون» (on the waw) and the ayah's «يَقْرَءُونَ» (on the line) are one word. The two seats
  // «ؤ» and «ء» are folded in the words themselves, at matching only; everything else must be identical, and the bytes
  // returned stay the ayah's. Other seats (أ إ ئ) are not folded.
  // Review 14: only before the long «و» («ؤو» = «ءو»: يقرؤون/يقرءون، رؤوس/رءوس، جاؤوا/جاءوا), where the two are spellings of
  // one sound. Before any other letter the seat is the case ending: «أولياؤهم» (nominative) is not «أولياءهم» (accusative),
  // nor «جزاؤه» «جزاءه», nor «أهواؤهم» «أهواءهم»; those stay two words.
  // Review 18 (as decision 77: a spelling added by name after measurement): the name «داود» (the Muyassar) and the ayah's
  // «دَاوُودَ» (two waws) are one word, at matching only; the bytes returned stay the ayah's. Measured on the four files: it
  // brings out ms 6:84 alone (the six names «داود وسليمان وأيوب ويوسف وموسى وهارون»).
  // Decision 141 §2 (as 77, a spelling added by name): the Muyassar's «اسرائيل» (5:32, no hamza) and the ayah's «إِسْرَائِيلَ» are one word,
  // at matching only; the bytes returned stay the ayah's.
  const fold = foldWord
  // decision 77: the dropped final «ي» (يهديني/يهدين, عبادي/عباد) and the tanween alif (فوج/فوجًا) make no second word. Each is
  // read by its mark, so that a final «ي» or «ا» that is a word of its own stays a difference (review 12: «قال» is not the
  // ayah's dual «قالا», nor «إن» its «إني»/«إنا», «ولهما» its «ولهم», «إذا» its «إذ»):
  //  - a final «ي» on one word only: the word without it ends in a kasra (the ayah's «يَهْدِينِ», «عِبَادِ», «قَوْمِ»);
  //  - a final «ا» on one word only: the ayah's word carries tanween («فَوْجًا» for «فوج», «رُسُلٌ» for the Muyassar's «رسلا»).
  // Any other spelling difference stays a difference (بارك/بورك are two words).
  // decision 99: the open taa of the Mushaf's spelling («كَلِمَتُ», «رَحْمَتَ», «نِعْمَتَ», «سُنَّتُ», «امْرَأَتُ») and the
  // Muyassar's «كلمة», «رحمة»: two words that differ only by a final «ة» on one and a final «ت» on the other are one word, at
  // matching only; the bytes returned stay the ayah's. Read on the written letters (diacritics aside), so that a final
  // «ه» (a pronoun: «كلمه») is not taken for «ة», and «كلمات» (a plural) stays another word.
  const kasraEnd = (raw) => (/\p{Mn}*$/u.exec(String(raw).replace(/[^\p{L}\p{M}]+$/u, ''))?.[0] ?? '').includes('ِ')
  const lastLetter = (raw) => unmark(raw).replace(/[^\p{L}]+$/u, '').slice(-1)
  const openTaa = (t, w) => {
    const a = lastLetter(t.raw)
    const b = lastLetter(w.raw)
    return ((a === 'ة' && b === 'ت') || (a === 'ت' && b === 'ة')) && t.w.length === w.w.length && t.w.length > 1 && t.w.slice(0, -1) === w.w.slice(0, -1)
  }
  const same = (t, w) =>
    t.w === w.w ||
    (t.w === w.w + 'ي' && kasraEnd(w.raw)) ||
    (w.w === t.w + 'ي' && kasraEnd(t.raw)) ||
    ((t.w === w.w + 'ا' || w.w === t.w + 'ا') && /[ً-ٍ]/.test(t.raw)) ||
    openTaa(t, w)
  const want = [...String(span ?? '').matchAll(/\S+/g)].flatMap((m) =>
    m[0].split(/[^\p{L}\p{M}\p{N}]+/u).filter((p) => unmark(p)).map((p) => ({ raw: p, w: fold(unmark(p)) })),
  )
  const toks = [...String(ayah ?? '').matchAll(/\S+/g)].map((m) => ({ raw: m[0], at: m.index, end: m.index + m[0].length, w: fold(arWords(m[0]).join(' ')) })).filter((t) => t.w)
  if (!want.length) return null
  // decision 107: «أن لا» (two words) and «ألّا» (one word, the nun assimilated into the lam) are one word at matching only,
  // either way round (the ayah's «أَن لَّا تَعْبُدُوا» for the Muyassar's «ألا تعبدوا», 11:26; the ayah's «أَلَّا تَحْزَنِي» for
  // the Muyassar's «أن لا تحزني», 19:24), with the same «و»/«ف» before both when there is one («وَأَن لَّا» for «وألا»). The
  // bytes returned stay the ayah's. The one-word side is the assimilated «ألّا» only: a shadda on its lam, or no mark on the
  // lam at all (the Muyassar's unvowelled «ألا»). So the opening particle «أَلَا» (a fatha on the lam, no shadda: «أَلَا إِنَّ
  // أَوْلِيَاءَ اللَّهِ») is never «أن لا», and «إلا» (another letter) never either.
  const anOf = (t) => /^([وف]?)أن$/.exec(t?.w ?? '')?.[1]
  const allaOf = (t) => {
    const m = /^([وف]?)ألا$/.exec(t?.w ?? '')
    if (!m) return undefined
    const lam = /ل(\p{Mn}*)/u.exec(String(t.raw))?.[1] ?? ''
    return lam === '' || lam.includes('\u0651') ? m[1] : undefined
  }
  const anLa = (two, next, one) => {
    const p = anOf(two)
    return p !== undefined && next?.w === 'لا' && allaOf(one) === p
  }
  // Review 44–46 (33:50, as decision 92 in «معناه»): the «و» or «ف» at the head of the span's FIRST word only, on either side.
  // The Muyassar moves the ayah's conjunction onto its own clause («وأبحنا لك الزواج من بنات عمك» for the ayah's «وَبَنَاتِ
  // عَمِّكَ»), or puts its own before the ayah's word («ضرره وكفره ولا يزيد» for «كُفْرُهُ وَلَا يَزِيدُ», 35:39); the word is the
  // ayah's either way. What is left must be two letters or more. Inside the span, «و» and «ف» stay differences.
  const headConj = (t, w) => [t.w, w.w].some((a, k) => { const b = k ? t.w : w.w; return /^[وف]/.test(a) && a.length >= 3 && a.slice(1) === b })
  // the end (exclusive) in toks of a match of want[j..] from toks[i], or -1
  const from = (i, j) => {
    if (j === want.length) return i
    if (i >= toks.length) return -1
    if (j === 0 && headConj(toks[i], want[0])) {
      const e = from(i + 1, 1)
      if (e >= 0) return e
    }
    if (same(toks[i], want[j])) {
      const e = from(i + 1, j + 1)
      if (e >= 0) return e
    }
    if (anLa(toks[i], toks[i + 1], want[j])) {
      const e = from(i + 2, j + 1)
      if (e >= 0) return e
    }
    if (anLa(want[j], want[j + 1], toks[i])) {
      const e = from(i + 1, j + 2)
      if (e >= 0) return e
    }
    return -1
  }
  for (let i = 0; i < toks.length; i++) {
    const e = from(i, 0)
    // a strict part of the ayah: not every one of its words
    if (e >= 0 && e - i < toks.length) return ayah.slice(toks[i].at, toks[e - 1].end)
  }
  return null
}
/** A quote the Muyassar marks with no reference: its spans in «…», "…" or “…”. */
const markedSpans = (ar) => [...String(ar ?? '').matchAll(/«([^»]+)»|"([^"]+)"|“([^”]+)”/g)].map((m) => (m[1] ?? m[2] ?? m[3]).trim())

/** decisions-1.3 #48 and #62 in the Muyassar: a quote of PART of an ayah is never translated. Each entry of
 *  `row.partialQuotes` names one:
 *   - "S:A" for a quote the Muyassar braces with its reference ({… (S:A)} or ﴿… (S:A)﴾), a strict part of that ayah
 *     (the form of batches 4–6; the translation is reviewed, not read here);
 *   - "S:A" for a quote the Muyassar marks in «…» or "…" with no reference (27:30's basmala);
 *   - { ref: "S:A", ar } for the ayah's words the Muyassar gives with no mark at all (the row names the span, `ar`, byte
 *     for byte the Muyassar's own words, whole words); { ref, ar, at: n } when the quote is the n-th whole-word
 *     occurrence of `ar` in the Muyassar, not the first (review 16).
 *  In the last two, the span must be whole words of the named ayah (diacritics aside) and a strict part of it; and the
 *  translation's sentence that carries it must give it in parentheses in transliteration (a Latin-script language), or as
 *  the ayah's Arabic words byte for byte from data/processed/quran.jsonl inside parentheses or quotation marks (Urdu,
 *  decision 62). Those bytes, and only those, are then set aside from the four-word rule.
 *  Returns { braced: how many braced quotes are given so, errors, exempt: the ayah bytes kept in the translation }. */
export async function partialQuotesOf(row, lang, ctx = {}) {
  const out = { braced: 0, errors: [], exempt: [] }
  const list = row?.partialQuotes
  if (list === undefined) return out
  if (!Array.isArray(list)) return (out.errors.push('partialQuotes: a list of "S:A" or { ref, ar }'), out)
  const ar = String(row.ar ?? '')
  const arS = splitSentences(ar)
  const sentences = Array.isArray(row.sentences) ? row.sentences.map(String) : []
  const braces = [...ar.matchAll(/\{[^}]*\}|﴿[^﴾]*﴾/g)].map((x) => x[0])
  const arabic = lang === 'ur' || NON_LATIN.has(lang)
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const entry of list) {
    const named = entry && typeof entry === 'object'
    const ref = named ? entry.ref : entry
    const ayah = ayahTextOf(ctx, ref)
    if (!ayah) {
      out.errors.push(`partialQuotes: ${JSON.stringify(entry)} names no ayah in data/processed/quran.jsonl`)
      continue
    }
    if (!named && braces.length) {
      const norm = await normalizer()
      const a = norm(ayah)
      const braced = braces.some((qt) => {
        const m = /\((\d+:\d+)\)/.exec(qt)
        if (!m || m[1] !== ref) return false
        const body = norm(qt.replace(/\(\d+:\d+\)/, '').replace(/[{}﴿﴾]/g, ''))
        return body.length > 0 && body.length < a.length && a.includes(body)
      })
      if (braced) {
        out.braced++
        continue
      }
    }
    let span = null
    let spanAt = -1
    let words = null
    if (named) {
      const s = typeof entry.ar === 'string' ? entry.ar : ''
      const edge = (i) => i < 0 || i >= ar.length || !/[\p{L}\p{M}]/u.test(ar[i])
      // decision 107: the first occurrence that stands as whole words, not the first run of its letters (ms 67:3: «من» is
      // first found inside «الرحمن», and only its second occurrence is the word)
      let at = s ? ar.indexOf(s) : -1
      while (at >= 0 && !(edge(at - 1) && edge(at + s.length))) at = ar.indexOf(s, at + 1)
      // review 16: `at` (1-based) names which whole-word occurrence is the quote, when the Muyassar repeats the words
      // (12:66 «قال» twice, 24:59 «يبيِّن الله» twice) and the quote is not the first; absent, the first
      if (entry.at !== undefined && !(Number.isInteger(entry.at) && entry.at >= 1)) {
        out.errors.push(`partialQuotes ${ref}: at must be a whole number from 1 (which occurrence of «${s}»)`)
        continue
      }
      for (let n = 1; n < (entry.at ?? 1) && at >= 0; n++) {
        at = ar.indexOf(s, at + 1)
        while (at >= 0 && !(edge(at - 1) && edge(at + s.length))) at = ar.indexOf(s, at + 1)
      }
      if (at < 0) {
        out.errors.push(entry.at > 1 ? `partialQuotes ${ref}: «${s}» does not stand ${entry.at} times as whole words in the Muyassar` : `partialQuotes ${ref}: «${s}» is not the Muyassar's own words, whole words, byte for byte`)
        continue
      }
      span = s
      spanAt = at
      words = ayahWordsOf(s, ayah)
    } else
      for (const s of markedSpans(ar)) {
        words = ayahWordsOf(s, ayah)
        if (words) {
          span = s
          break
        }
      }
    if (!words) {
      out.errors.push(`partialQuotes: each must be the "S:A" of a quote that is a strict part of that ayah (${ref}: no quoted span of the Muyassar is whole words of it)`)
      continue
    }
    // the Arabic sentence that holds the span: by where the span stands (a one-word span may be found inside an earlier word)
    const at = spanAt >= 0 ? spanAt : ar.indexOf(span)
    let i = -1
    for (let k = 0, pos = 0; k < arS.length; k++) {
      const st = ar.indexOf(arS[k], pos)
      if (st < 0) break
      if (st <= at) i = k
      pos = st + arS[k].length
    }
    if (i < 0 || !arS[i].includes(span)) i = arS.findIndex((s) => s.includes(span))
    const where = sentences.length === arS.length && i >= 0 ? sentences[i] : sentences.join(' ')
    if (arabic) {
      const m = new RegExp(`[(“”«»"]${esc(words)}[)“”«»"]`).exec(where)
      if (!m) out.errors.push(`partialQuotes ${ref}: the ayah's Arabic words «${words}» are not in the translation byte for byte, in parentheses or quotation marks (decision 62)`)
      else out.exempt.push(words)
    } else if (!/\('?[A-Za-z][A-Za-z' -]*\)/.test(where)) out.errors.push(`partialQuotes ${ref}: the quoted words are not in the translation in parentheses, in transliteration (decision 48)`)
  }
  return out
}

/** The errors (and warnings) of one row. ctx: { gl, source(id) → Arabic Muyassar, ayah(id) → { ar, en }, scope: Set | null }. */
export async function checkMuyassarRow(row, lang, ctx) {
  const errors = []
  const warnings = []
  const where = `${lang} muyassar ${row?.id}`
  const err = (m) => errors.push(`${where}: ${m}`)
  const m = /^quran:(\d{1,3}):(\d{1,3})$/.exec(row?.id ?? '')
  if (!m) return { errors: [`${where}: not an ayah id`], warnings }
  const src = ctx.source(row.id)
  if (typeof src !== 'string') err('no Muyassar for this ayah in data/processed/quran.jsonl')
  else if (row.ar !== src) err('the Arabic is not the Muyassar of data/processed/quran.jsonl byte for byte')
  if (ctx.scope && !ctx.scope.has(row.id)) err('not in the batch for this language (scripts/translate/muyassar-scope.mjs)')
  const arS = splitSentences(row.ar ?? '')
  const list = row.sentences
  if (!Array.isArray(list) || !list.every((s) => typeof s === 'string')) return { errors: [...errors, `${where}: no sentences`], warnings }
  // 2. the structural guard
  if (list.length !== arS.length) err(`count_mismatch: ${list.length} for ${arS.length} Arabic sentences`)
  else
    for (let i = 0; i < list.length; i++) {
      const t = list[i].trim()
      if (!t) err(`empty_sentence: ${i + 1}`)
      else {
        // decision 47: a verbatim human translation of a quoted ayah with its reference is not our writing: it is cut
        // from the sentence (and the quoted ayah from the Arabic sentence) before the length guard reads them
        const cut = exemptQuoteSpans(row, lang, ctx).filter((q) => t.includes(q.text))
        const tt = cut.length ? cut.reduce((a, q) => a.split(q.text).join(' '), t).trim() : t
        const aa = cut.length ? arS[i].replace(/\{[^}]*\}|﴿[^﴾]*﴾/g, ' ').trim() : arS[i]
        if (cut.length && !aa) continue
        if (tt.length > 3 * aa.length || tt.length < aa.length / 3) err(`length_ratio: sentence ${i + 1} (${tt.length} for ${aa.length})`)
      }
    }
  const text = list.map((s) => s.trim()).join(' ')
  if (row.text !== text) err('text is not its sentences joined by a space')
  // 6. a hadith quoted by its words: kept in Arabic, the Muyassar's own words, with its reference
  const hq6 = hadithQuotesOf(row)
  if (row.hadithQuotes !== undefined && (!Array.isArray(row.hadithQuotes) || hq6.length !== row.hadithQuotes.length)) err('hadithQuotes: [{ kind: "hadith", ar, source, hadith, url }]')
  for (const q of hq6) {
    if (q.kind !== 'hadith' || q.source !== 'HadeethEnc' || !/^\d+$/.test(String(q.hadith ?? ''))) err('a hadithQuotes entry is { kind: "hadith", ar, source: "HadeethEnc", hadith, url }')
    if (!(row.ar ?? '').includes(q.ar)) err('the kept hadith is not the Muyassar\'s Arabic byte for byte')
    if (!text.includes(`"${q.ar}"`)) err('the kept hadith is not in the translation byte for byte, inside quotation marks')
    if (q.url !== hadeethencUrl(q.hadith) || !text.includes(q.url) || !text.includes(`HadeethEnc ${q.hadith}`)) err(`the kept hadith carries no reference «HadeethEnc ${q.hadith}» and ${hadeethencUrl(q.hadith)}`)
    if (hadithIdsInData().size && !hadithIdsInData().has(String(q.hadith))) err(`HadeethEnc ${q.hadith} is not in data/processed/hadith.jsonl`)
  }
  // decision 155 (ب): HadeethEnc's human translation of a kept hadith, in the reader's language, shown beside the Arabic
  // wording: its span verbatim, with its reference. It is never in the sentences (the Muyassar's own words stay ours).
  const hh = hadithHumanOf(row)
  if (row.hadithHuman !== undefined && (!Array.isArray(row.hadithHuman) || hh.length !== row.hadithHuman.length)) err('hadithHuman: [{ kind: "hadith-human", hadith, lang, ar, text, source: "HadeethEnc", url }]')
  const humanOf = ctx.humanHadith ?? humanHadithText
  for (const h of hh) {
    const label = `hadithHuman ${h.hadith ?? ''}`
    if (h.kind !== 'hadith-human' || h.source !== 'HadeethEnc' || !/^\d+$/.test(String(h.hadith ?? '')) || typeof h.ar !== 'string' || typeof h.lang !== 'string') {
      err('a hadithHuman entry is { kind: "hadith-human", hadith, lang, ar, text, source: "HadeethEnc", url }')
      continue
    }
    if (h.lang !== lang) err(`${label}: the language is ${h.lang}, the row's is ${lang}`)
    if (!hq6.some((q) => q.ar === h.ar && String(q.hadith) === String(h.hadith))) err(`${label}: «${h.ar.slice(0, 30)}» is not a kept hadith of this row (hadithQuotes) with that hadith number`)
    if (h.url !== hadeethencLangUrl(h.lang, h.hadith)) err(`${label}: the reference is ${hadeethencLangUrl(h.lang, h.hadith)}`)
    if (text.includes(h.text)) err(`${label}: the human translation is shown beside the Arabic, not inside the sentences`)
    if (h.text.trim().split(/\s+/).length < 2) err(`${label}: a span of at least two words`)
    const src = humanOf(h.hadith, h.lang)
    if (!src) err(`${label}: HadeethEnc has no human translation of this hadith in ${h.lang} in data/processed/hadith.jsonl`)
    else if (!src.includes(h.text)) err(`${label}: «${h.text.slice(0, 40)}» is not in HadeethEnc ${h.hadith}'s ${h.lang} text, verbatim`)
  }
  for (const q of hq6) if (!hh.some((h) => h.ar === q.ar && String(h.hadith) === String(q.hadith)) && humanOf(q.hadith, lang)) warnings.push(`${where}: HadeethEnc ${q.hadith} has a human translation in ${lang}: give its matching span in hadithHuman (decision 155)`)
  if (/رواه (البخاري|مسلم)|متفق عليه/.test(row.ar ?? '') && !hq6.length) err('the Muyassar quotes a hadith: it stays in Arabic with its reference (hadithQuotes), never translated')
  // decision 154: the Prophet's wording with no «رواه»: a run of four or more words of a HadeethEnc hadith (not an ayah's) that the
  // text gives translated is an error in a new or changed row, and a warning (a list, scripts/translate/muyassar-hadith-scan.mjs)
  // in a row that is already published as it is
  const scan = ctx.hadithScan ? await ctx.hadithScan() : null
  if (scan) {
    const { translatedRuns } = await import('./muyassar-hadith-scan.mjs')
    const pub = ctx.publishedText?.(row.id)
    const { runs, unused } = translatedRuns({ id: row.id, ar: row.ar, text, hadithExceptions: row.hadithExceptions }, scan.idx, scan.quran, scan)
    for (const u of unused) err(`hadithExceptions «${u}» excuses no run of a hadith's wording (or names no reason)`)
    for (const r of runs) {
      const msg = `a hadith's wording «${r.words.join(' ')}» (HadeethEnc ${r.ids.join(', ')}) is translated: it stays in Arabic with its reference (hadithQuotes), never translated (decision 154)`
      if (pub === text) warnings.push(`${where}: ${msg} [published]`)
      else err(msg)
    }
  }
  // decision 156: six or more words of the Muyassar's Arabic that are an ayah's wording in another sura, with no quote marker, are
  // still the ayah's wording: quoted, never translated. An error in a new or changed row, a warning in a published one as it is.
  const qscan = ctx.quranScan ? await ctx.quranScan() : null
  if (qscan) {
    const { rowRuns } = await import('./muyassar-quran-scan.mjs')
    const pub = ctx.publishedText?.(row.id)
    for (const r of rowRuns({ id: row.id, ar: row.ar, text, partialQuotes: row.partialQuotes, humanQuotes: row.humanQuotes }, qscan)) {
      const msg = `«${r.words.join(' ')}» (${r.words.length} words) is also ayah wording of ${r.refs.join(', ')}: with no quote marker it is still the ayah's wording, quoted, never translated (decision 156)`
      if (pub === text) warnings.push(`${where}: ${msg} [published]`)
      else err(msg)
    }
  }
  // decision 177: six or more words of the explained ayah's own wording, or of the four ayat on each side, that the row does not declare
  // (humanQuotes `ar`, partialQuotes, hadithQuotes, hadithExceptions, the Arabic bytes kept): a warning, with the language, the ayah, the run
  // and whether the file is published (muyassar-own-scan.mjs)
  if (qscan?.ayahText) {
    const { ownAyahRuns } = await import('./muyassar-own-scan.mjs')
    const pub = ctx.publishedText?.(row.id)
    for (const r of ownAyahRuns({ id: row.id, ar: row.ar, text, partialQuotes: row.partialQuotes, humanQuotes: row.humanQuotes, hadithQuotes: row.hadithQuotes, hadithExceptions: row.hadithExceptions }, qscan))
      warnings.push(`${where}: «${r.words.join(' ')}» (${r.words.length} words) is wording of ${r.refs.join(', ')} with no declared quote: quoted, never translated (decision 177) [${pub === text ? 'published' : 'not published'}]`)
  }
  const arOut = withoutHadith(row.ar, hq6)
  const [lo, hi] = MUYASSAR_RATIO[lang] ?? [0.5, 3]
  // decision 47: the whole-text length ratio is the same length guard, read without the exempt quotes (and the quoted Arabic)
  const exemptRatio = exemptQuoteSpans(row, lang, ctx)
  const ratioText = exemptRatio.reduce((a, q) => a.split(q.text).join(' '), text).trim()
  const ratioAr = exemptRatio.length ? (row.ar ?? '').replace(/\{[^}]*\}|﴿[^﴾]*﴾/g, ' ').trim() : (row.ar ?? '')
  const ratio = (exemptRatio.length ? ratioText.length : text.length) / Math.max(1, ratioAr.length)
  if (ratio < lo || ratio > hi) err(`length ratio ${ratio.toFixed(2)} outside ${lo}–${hi}`)
  const textOut = withoutHadith(text, hq6)
  const letters = (textOut.match(/\p{L}/gu) ?? []).length || 1
  const share = (re) => (textOut.match(re) ?? []).length / letters
  if (lang === 'ur') {
    if (share(/\p{Script=Arabic}/gu) < 0.8) err('not_target_language: under 80% Arabic script')
    // review 30: no Latin letter but a hadith's reference (HadeethEnc N and its URL), as bn and hi (decision 147) — the
    // first Urdu rows to keep a hadith's wording (decision 154: 4:154, 26:221, 53:12–13)
    const latin = hq6.reduce((a, q) => a.split(q.url).join(' ').split(`HadeethEnc ${q.hadith}`).join(' '), text).match(/[A-Za-zÀ-ɏ]+/g)
    if (latin) err(`Latin letters in Urdu: ${latin.slice(0, 5).join(' ')}`)
    if (/[٪٬]/.test(text)) err('odd_marks U+066A/U+066C')
  } else if (lang === 'am') {
    // Amharic is written in Ethiopic script: at least 80% of the letters, the ayah's Arabic words kept in quotation
    // marks or parentheses (decision 62, as Urdu) set aside, and no Latin letter at all
    // (a hadith's Latin reference, add239 §1.2, is not the translator's own writing: it is set aside as in bn and hi)
    const noRefAm = hq6.reduce((a, q) => a.split(q.url).join(' ').split(`HadeethEnc ${q.hadith}`).join(' '), textOut)
    const own = (noRefAm.replace(/\p{Script=Arabic}+/gu, ' ').match(/\p{L}/gu) ?? []).length || 1
    if ((noRefAm.match(/\p{Script=Ethiopic}/gu) ?? []).length / own < 0.8) err('not_target_language: under 80% Ethiopic script')
    // add239 §1.2: a Latin source reference is allowed when it stands in the translation itself and names a hadith the row keeps
    // (hadithQuotes: «HadeethEnc N» and its URL, as ur/bn/hi); every other Latin letter is an error, the Amharic script is written instead
    const latin = hq6.reduce((a, q) => a.split(q.url).join(' ').split(`HadeethEnc ${q.hadith}`).join(' '), text).match(/[A-Za-zÀ-ɏ]+/g)
    if (latin) err(`Latin letters in Amharic: ${latin.slice(0, 5).join(' ')}`)
  } else if (lang in MUYASSAR_NON_LATIN) {
    // decision 147: Bengali and Hindi as Urdu. The ayah's words kept byte for byte are Arabic script (decision 62) and the
    // body is the language's own script; no Latin letter, except a hadith's reference (HadeethEnc N and its URL), which is Latin
    const noRef = hq6.reduce((a, q) => a.split(q.url).join(' ').split(`HadeethEnc ${q.hadith}`).join(' '), textOut)
    const own = (noRef.match(MUYASSAR_NON_LATIN[lang]) ?? []).length
    const all = (noRef.match(/[\p{L}\p{M}]/gu) ?? []).filter((c) => !/\p{Script=Arabic}/u.test(c)).length || 1
    if (own / all < 0.8) err(`not_target_language: under 80% ${lang === 'bn' ? 'Bengali' : lang === 'ru' ? 'Cyrillic' : 'Devanagari'} script`)
    const latin = noRef.match(/[A-Za-zÀ-ɏ]+/g)
    if (latin) err(`Latin letters in ${lang}: ${latin.slice(0, 5).join(' ')}`)
  } else if (share(/\p{Script=Latin}/gu) < 0.8) err('not_target_language: under 80% Latin script')
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text)) err('wrong_script')
  const ay = ctx.ayah?.(row.id)
  // the ayah, and any ayah the Muyassar quotes: no four consecutive words of them (the Arabic is never carried over)
  const protectedTexts = [ay?.ar, ...[...(row.ar ?? '').matchAll(/\{([^}]*)\}|﴿([^﴾]*)﴾/g)].map((x) => x[1] ?? x[2])].filter(Boolean)
  // decisions-1.3 #48/#62: a declared partial quote kept as the ayah's Arabic words byte for byte (Urdu) is set aside, and
  // nothing else: the four-word rule stands for every word not so declared
  const pq = await partialQuotesOf(row, lang, ctx)
  if (protectedTexts.length) {
    const norm = await normalizer()
    // read word by word: a quotation mark or a bracket against a word does not hide it
    const bare = (s) => norm(s).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
    const out4 = ` ${bare(pq.exempt.reduce((a, w) => a.split(w).join(' '), text))} `
    outer: for (const p of protectedTexts) {
      const w = bare(p).split(' ').filter(Boolean)
      for (let i = 0; i + 4 <= w.length; i++)
        if (out4.includes(` ${w.slice(i, i + 4).join(' ')} `)) {
          err('copies_protected_text: four words of an ayah')
          break outer
        }
    }
  }
  if (ay?.en) {
    const mine = ` ${words(text).join(' ')} `
    const w = words(ay.en)
    for (let i = 0; i + 6 <= w.length; i++)
      if (mine.includes(` ${w.slice(i, i + 6).join(' ')} `)) {
        warnings.push(`${where}: shares six words with the Sahih International meaning: «${w.slice(i, i + 6).join(' ')}»`)
        break
      }
  }
  // 3. the glossary
  const entries = muyassarEntries(ctx.gl)
  if (!entries.length) err(`the glossary of ${lang} has no muyassar section`)
  const exc = row.termExceptions ?? {}
  const found = muyassarTerms(arOut, textOut, entries)
  for (const o of found)
    if (!o.rendered.length && !o.keys.some((k) => typeof exc[k] === 'string' && exc[k].trim()))
      err(`«${ctx.gl.muyassar.terms[o.keys[0]].ar}» is not rendered by the glossary's «${o.keys.map((k) => ctx.gl.muyassar.terms[k].render).join('» or «')}» (${o.keys.join(', ')}); or name it in termExceptions with the reason`)
  for (const k of Object.keys(exc)) if (!found.some((o) => o.keys.includes(k))) err(`termExceptions names ${k}, which the Arabic does not have`)
  const want = muyassarGlossaryTerms(arOut, textOut, entries)
  if (JSON.stringify([...(row.glossaryTerms ?? [])].sort()) !== JSON.stringify(want)) err(`glossaryTerms should be ${JSON.stringify(want)}`)
  // an ayah the Muyassar quotes ({…} or ﴿…﴾) is never translated: it is given by the human translation of its meaning
  // in our data (the source the app shows for the language), verbatim, with its reference
  const quoted = [...(row.ar ?? '').matchAll(/\{[^}]*\}|﴿[^﴾]*﴾/g)].map((x) => x[0])
  const hq = row.humanQuotes ?? []
  // decision 48: a quote of only PART of an ayah is written by its transliteration in parentheses (no human translation is cut,
  // no ayah word is translated); the checker verifies each named ref is a strict part of the ayah it names (partialQuotesOf)
  for (const e of pq.errors) err(e)
  if (quoted.length && hq.filter((q) => q.kind === 'ayah').length + pq.braced < quoted.length) err(`the Muyassar quotes ${quoted.length} ayah(s); each is given by its human translation in humanQuotes`)
  const meaning = ctx.meaning ?? humanMeaning
  for (const q of hq) {
    if (q.kind !== 'ayah' || !q.text || !q.sourceKey || !(q.sura > 0) || !(q.aya > 0)) err('a humanQuotes entry is { kind: "ayah", sura, aya, ref, sourceKey, source, text }')
    else {
      if (!text.includes(q.text)) err(`the human translation of ${q.ref} is not in the translation verbatim`)
      // decision 74: compared with the translation as the app shows it (its footnote marks off). A translation that
      // carries a mark is quoted whole in that form: not with the mark left in, and not cut before it (decision 48)
      const raw = meaning(lang, q)
      const shown = shownMeaning(raw)
      if (FOOTNOTE_MARK.test(q.text)) err(`the human translation of ${q.ref} keeps a footnote mark «[n]»: it is quoted as the app shows it, the mark off (decision 74)`)
      else if (FOOTNOTE_MARK.test(raw) && q.text !== shown && !partOfMarked(raw, q.text)) err(`«${q.text.slice(0, 40)}» is not the whole of ${q.sourceKey} ${q.sura}:${q.aya} as the app shows it, its footnote marks off (decisions 48 and 74)`)
      else if (!shown.includes(q.text)) err(`«${q.text.slice(0, 40)}» is not in ${q.sourceKey} ${q.sura}:${q.aya} in our data`)
      for (const e of humanQuoteArErrors(q, lang, shown, ayahTextOf(ctx, `${q.sura}:${q.aya}`))) err(e)
    }
  }
  // review 34 (ms 3:168): every ayah reference in a bracket of the text («[Ali 'Imran 3:168, terjemahan makna Basmeih]», «[5:33]») is
  // a quote the row declares, in humanQuotes or partialQuotes. A cited span with no entry is checked by nothing: not its words
  // against the human translation, not its `ar` by the scan
  const declared = new Set([...hq.map((q) => q?.ref), ...(Array.isArray(row.partialQuotes) ? row.partialQuotes.map((e) => (e && typeof e === 'object' ? e.ref : e)) : [])])
  for (const b of text.matchAll(/\[[^\]]*\]/g))
    for (const m of b[0].matchAll(/\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?/g))
      if (!declared.has(m[0])) err(`the text cites ${m[0]} in «${b[0].slice(0, 60)}», and no humanQuotes or partialQuotes entry declares that quote (review 34)`)
  // 4. the rest
  // decision 47: the exempt quote's own marks are the human translator's, not ours; everything outside it is checked
  const exempt = exemptQuoteSpans(row, lang, ctx)
  const ownWords = (s) => exempt.reduce((a, q) => a.split(q.text).join(' '), s)
  if (list.some((s) => /[!¡！]/.test(ownWords(s))) || (row.backSentences ?? []).some((s) => /[!¡！]/.test(s))) err('an exclamation mark')
  if (!Array.isArray(row.backSentences) || row.backSentences.length !== list.length || row.backSentences.some((s) => typeof s !== 'string' || !s.trim()))
    err('backSentences: one English back-translation per sentence')
  else if (row.backTranslation !== row.backSentences.map((s) => s.trim()).join(' ')) err('backTranslation is not its backSentences joined')
  else if (/[\p{Script=Arabic}]/u.test(row.backTranslation.replace(/ﷺ/g, ''))) err('the back-translation has Arabic letters (it is English; ﷺ aside)')
  if (row.mark !== 'machine' || row.label !== 'ترجمة آلية') err('not marked machine «ترجمة آلية»')
  if (row.status === 'draft' ? row.reviewer !== null : row.status === 'reviewed' ? !row.reviewer : true) err(`status ${row.status} with reviewer ${row.reviewer}`)
  return { errors, warnings }
}

let hadithScanCache = null
/** The hadith index of the scan (decision 154), read once and only when a row is checked. */
export function loadHadithScan() {
  hadithScanCache ??= import('./muyassar-hadith-scan.mjs').then((m) => m.loadIndexes())
  return hadithScanCache
}

/** The context from our data: the Muyassar and the ayah of each id, the glossary, the batch. */
export async function muyassarContext(lang) {
  const byId = new Map()
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    byId.set(r.id, r)
  }
  const { scopeOf } = await import('./muyassar-scope.mjs')
  const s = await scopeOf(lang)
  const published = (id) => {
    const m = /^quran:(\d+):(\d+)$/.exec(id)
    const f = m && P(`web/public/explain/${lang}/${m[1]}_${m[2]}.json`)
    return f && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).text : null
  }
  return { gl: glossaryOf(lang), publishedText: published, hadithScan: loadHadithScan, quranScan: loadQuranScan, source: (id) => byId.get(id)?.muyassar ?? null, ayah: (id) => (byId.has(id) ? { ar: byId.get(id).text, en: byId.get(id).text_en } : null), scope: new Set([...s.ids, ...s.alreadyReviewed]) }
}

/** Check data/method2/muyassar/<lang>.json for each language that has one. */
export async function checkMuyassar({ quiet = false, only = null, dir = P(MUYASSAR_DIR) } = {}) {
  const errors = []
  const warnings = []
  const stats = {}
  // review 30: the named common phrases of the hadith-wording scan (decision 154) each carry a run and a reason
  const { commonErrors } = await import('./muyassar-hadith-scan.mjs')
  errors.push(...commonErrors((await loadHadithScan()).commonList))
  for (const lang of MUYASSAR_LANGS.filter((l) => !only || only.includes(l))) {
    const f = path.join(dir, `${lang}.json`)
    if (!fs.existsSync(f)) continue
    const d = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (d.lang !== lang || d.set !== 'muyassar') errors.push(`${lang} muyassar: file header`)
    const ctx = await muyassarContext(lang)
    const seen = new Set()
    let last = [0, 0]
    for (const row of d.rows) {
      if (seen.has(row.id)) errors.push(`${lang} muyassar: duplicate ${row.id}`)
      seen.add(row.id)
      const at = (row.id.match(/\d+/g) ?? []).map(Number)
      if (at[0] < last[0] || (at[0] === last[0] && at[1] <= last[1])) errors.push(`${lang} muyassar ${row.id}: not in Mushaf order`)
      last = at
      const r = await checkMuyassarRow(row, lang, ctx)
      errors.push(...r.errors)
      warnings.push(...r.warnings)
    }
    stats[lang] = { rows: d.rows.length, planned: ctx.scope.size }
  }
  if (!quiet) {
    for (const e of errors.slice(0, 60)) console.log('ERROR', e)
    if (errors.length > 60) console.log(`… and ${errors.length - 60} more`)
    for (const w of warnings.slice(0, 20)) console.log('warning', w)
    console.log(errors.length ? `muyassar: ${errors.length} errors` : `muyassar ok: ${Object.entries(stats).map(([l, s]) => `${l} ${s.rows}/${s.planned}`).join(', ') || 'no file yet'}${warnings.length ? ` (${warnings.length} warnings)` : ''}`)
  }
  return { errors, warnings, stats }
}

// The run is not awaited at the top level: scripts/translate/sharh-check.mjs imports this module, and a top-level await
// here would hold its evaluation open while that import waits for it.
async function main() {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const quiet = process.argv.includes('--quiet')
  if (process.argv.includes('--sharh')) {
    const { checkSharh } = await import('./sharh-check.mjs')
    const { errors } = await checkSharh({ quiet, only: only.length ? only : null })
    return errors.length ? 1 : 0
  }
  if (process.argv.includes('--muyassar')) {
    const { errors } = await checkMuyassar({ quiet, only: only.length ? only : null })
    return errors.length ? 1 : 0
  }
  const { errors } = await check({ quiet, only: only.length ? only : null })
  const mu = await checkMuyassar({ quiet, only: only.length ? only : null })
  const sh = await (await import('./sharh-check.mjs')).checkSharh({ quiet, only: only.length ? only : null })
  return errors.length || mu.errors.length || sh.errors.length ? 1 : 0
}
if (import.meta.url === `file://${process.argv[1]}`) main().then((code) => process.exit(code), (e) => (console.error(e), process.exit(1)))
