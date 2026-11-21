// Add-on 0072-add178 §3.4 (tier 3 of the Beautiful Names, decision 39): the full explanation of each name in the reader's
// language, by method 2 (CLAUDE.md §1, rule 2), data/method2/names-sharh/<lang>.json. «The explanation» is every item the
// card shows in Arabic beyond the short meaning: the scholar's quotes of «المعنى» and «قراءة أعمق», and the plain sentences of
// «قراءة ميسرة» (with the quote each simplifies shown beside it, `basis`) of data/names-quoted.json (add157). The ayah and
// hadith items of a card are not ours to translate: the screen reads their human text in the reader's language already.
//
//   node scripts/names/sharh-check.mjs [lang …]         check the files (all languages if none)
//   node scripts/names/sharh-check.mjs scope [from to]   the Arabic texts to translate, by card, each with its id and its runs
//   node scripts/names/sharh-check.mjs prefill <lang>    the short-meaning translations already made (names/<lang>.json) for texts here
//   node scripts/names/sharh-check.mjs add <lang> <chunk.json>
//        chunk: { "_translator": "<model>", "_sources": { "<scholar or book in Arabic>": "<its name in the language>" }?,
//                 "<text id>": "<translation, with {1} {2} … where the text's runs go>" , … }
//        The runs (below) are put in by the script, never typed: the human translation of a whole ayah, else the Arabic.
//        A chunk with any fault is refused whole; a name's row is written when all its texts are translated.
//
// A row of a file: { id: "name-<n>.sharh", n, name, items: [ item … ] }; an item: { id: "name-<n>.<tier>.<i>", tier, i, kind:
// "quote"|"simple", ar, scholar, book, ref, url, tr, quotes, basis?, mark, label, translator, status, reviewer, back? } where
// `ar` is the card's Arabic byte for byte, `basis` (a simple item's quote) the same fields without `kind`, and `quotes` the
// runs of three words or more of an ayah or a hadith in `ar` (sharh-runs.mjs, decisions-1.3 #114, #133 rule A):
//   { kind: "human", text, source: "quran:S:A", translator }   a whole ayah in the app's ayah-meaning data, verbatim
//   { kind: "arabic", text, source: "quran:S:A"|"hadith:N" }    kept Arabic, a verbatim span of `ar`
// both between « » in `tr`. Only the words around them are ours; a hadith's words are never translated.
//
// The checks, per item (each has a failing case in worker/test/names-sharh-0072-add178.test.ts):
//   1. `ar`, the scholar, the book, the page and the link are the card's now (a changed card makes the item stale);
//   2. the runs: the quotes are exactly the runs of `ar`, in order; each stands in `tr` between « »; a human quote is a
//      verbatim span of that ayah's text in the language and the run is that whole ayah; an Arabic one is the run itself,
//      inside `ar`; none is translated outside its quote (no Arabic letter outside the quotes in a language not written in
//      Arabic script; in one that is, no three consecutive words of the Arabic carried over);
//   3. the card's own name is written as its pronunciation column writes it, and «الله» as the language's glossary does;
//   4. no Latin letter in a language not written in Latin letters; no «!»; a length in sane proportion to the Arabic;
//   5. machine rows marked «ترجمة آلية», a draft with no reviewer or a reviewed item with its reviewer and `back`;
//   6. the file's `sources` give every scholar and book of the cards in the language.
// Exit code 1 on any fault.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { runsOf, index, tokens } from './sharh-runs.mjs'
import { LANGS, ARABIC_SCRIPT, nameIn, allahIn, readFile as readShort } from './i18n-check.mjs'
import { humanFaults, HUMAN_LABEL } from './sharh-human-lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
export const SHARH_NAMES_DIR = 'data/method2/names-sharh'
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
export { LANGS }
const NON_LATIN = new Set(['ur', 'fa', 'ps', 'ku', 'zh', 'ru', 'uz', 'am', 'ta', 'ml', 'th', 'ja', 'bn', 'hi'])
const AR_LETTER = /[ء-يٱ-ۓۺ-ۿ]/g
const LATIN_LETTER = /[A-Za-zÀ-ɏḀ-ỿ]/
/** The tr/ar length proportion allowed (characters, quotes taken out of both): wide on purpose, it catches a truncated or a
 *  runaway line, not a style. */
export const RATIO = { default: [0.4, 4], zh: [0.1, 1.5], ja: [0.15, 2], th: [0.4, 5], hi: [0.5, 5], bn: [0.5, 5], ur: [0.5, 4], ml: [0.5, 6], ta: [0.5, 6] }
export const TIERS = ['meaning', 'easy', 'deep']
export const textId = (ar) => 't' + createHash('sha1').update(ar).digest('hex').slice(0, 8)

/** The cards' translatable items, from data/names-quoted.json: { names: [{ n, name, items }], texts: Map id -> { id, ar, n } }. */
export function scope() {
  const quoted = readJson(P('data/names-quoted.json')).entries
  const names = []
  const texts = new Map()
  const put = (ar, n) => {
    const id = textId(ar)
    if (!texts.has(id)) texts.set(id, { id, ar, n })
    return id
  }
  const src = (q) => ({ ar: q.text, scholar: q.author ?? '', by: q.by ?? '', book: q.book, ref: q.ref ?? '', url: q.url })
  for (const n of Object.keys(quoted).map(Number).sort((a, b) => a - b)) {
    const e = quoted[String(n)]
    const items = []
    for (const tier of TIERS) {
      ;(e[tier] ?? []).forEach((it, i) => {
        if (it.kind === 'quote') {
          const q = it.quotes[0]
          items.push({ id: `name-${n}.${tier}.${i}`, tier, i, kind: 'quote', ...src(q), tid: put(q.text, n) })
        } else if (it.kind === 'simple') {
          const q = (it.quotes ?? [])[0]
          items.push({ id: `name-${n}.${tier}.${i}`, tier, i, kind: 'simple', ar: it.text, scholar: '', by: '', book: '', ref: '', url: '', tid: put(it.text, n), basis: q ? { ...src(q), tid: put(q.text, n) } : null })
        }
      })
    }
    names.push({ n, name: e.name, items })
  }
  return { names, texts }
}

const runCache = new Map()
export async function runsFor(ar) {
  if (!runCache.has(ar)) runCache.set(ar, await runsOf(ar))
  return runCache.get(ar)
}

/** The language's human text of an ayah, the one the app's ayah-meaning screen shows (CLAUDE.md §4, worker/src/meaning.ts):
 *  en = Sahih International (quran.jsonl `text_en`); a language QuranEnc translates (source ط) = its translation in
 *  data/raw/quranenc/<key> (MANIFEST.json), the footnote marks «[509]» taken out; bn and ms = source أ
 *  (data/processed/ayah_translations.jsonl). The Opus review of batch 1 found id and tr read from the old file (Diyanet, an
 *  older Ministry text) while the app shows QuranEnc's (Rowwad, Ministry 1.0.1). */
let ayahTr = null
let quranEn = null
const QE = new Map()
let qeKeys = null
export async function humanOf(lang, id) {
  if (lang === 'en') {
    if (!quranEn) quranEn = (await index()).ayat
    const a = quranEn.get(id)
    return a?.text_en ? { text: a.text_en.trim(), translator: 'Sahih International' } : null
  }
  if (!qeKeys) {
    qeKeys = new Map()
    const m = P('data/raw/quranenc/MANIFEST.json')
    if (fs.existsSync(m)) for (const [key, v] of Object.entries(readJson(m).keys)) if (!qeKeys.has(v.lang)) qeKeys.set(v.lang, { key, title: v.title, version: v.version })
  }
  const qe = qeKeys.get(lang)
  if (qe) {
    const [, sura, aya] = id.split(':')
    const k = `${lang}|${sura}`
    if (!QE.has(k)) {
      const f = P('data/raw/quranenc', qe.key, `${sura}.json`)
      const rows = fs.existsSync(f) ? readJson(f).result : []
      QE.set(k, new Map(rows.map((r) => [String(r.aya), r])))
    }
    const t = QE.get(k).get(String(aya))?.translation
    return t ? { text: shownOf(t), translator: `${qe.title.replace(/^.*? - /, '')} (QuranEnc ${qe.key} ${qe.version})` } : null
  }
  if (!ayahTr) {
    ayahTr = new Map()
    for (const l of fs.readFileSync(P('data/processed/ayah_translations.jsonl'), 'utf8').split('\n')) {
      if (!l.trim()) continue
      const d = JSON.parse(l)
      ayahTr.set(`${d.lang}|quran:${d.sura}:${d.aya}`, { text: d.text.trim(), translator: d.translator })
    }
  }
  return ayahTr.get(`${lang}|${id}`) ?? null
}

/** The text a human quote is matched against: QuranEnc's translation with its footnote marks «[n]» taken out. */
export const shownOf = (t) => t.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim()

/** QuranEnc's raw row of an ayah in the language ({ translation, footnotes }, the marks in), or null: en, bn and ms read
 *  other sources (humanOf), with no marks. */
export async function rawQuranEnc(lang, id) {
  if (lang === 'en') return null
  if (!(await humanOf(lang, id)) || !qeKeys?.get(lang)) return null
  const [, sura, aya] = id.split(':')
  return QE.get(`${lang}|${sura}`)?.get(String(aya)) ?? null
}

/** A footnote's text by its mark, from QuranEnc's `footnotes` field («[158] Son Repose-Pied, …\n[159] …»). */
export function footnoteText(footnotes, n) {
  const parts = String(footnotes ?? '').split(/\[(\d+)\]/)
  for (let i = 1; i + 1 < parts.length; i += 2) if (parts[i] === String(n)) return parts[i + 1].trim()
  return null
}

/** Decision 164 (ج): the footnote marks of the raw QuranEnc text `raw` that a span of its shown text (shownOf) holds
 *  inside, or ends at (only spaces, punctuation or quote marks between the span's end and the mark). Every place the span
 *  stands in the shown text is looked at. [{ n, at: 'inside'|'end' }], each mark once. */
const GAP = /^[\s\p{P}\p{S}«»“”„‘’"']*$/u
export function marksOfSpan(raw, span) {
  let t = ''
  const marks = []
  const re = /\[(\d+)\]/g
  let last = 0
  for (let m; (m = re.exec(raw)); last = m.index + m[0].length) { t += raw.slice(last, m.index); marks.push({ n: m[1], t: t.length }) }
  t += raw.slice(last)
  // the shown text, built as shownOf builds it, with where each position of `t` lands in it
  const map = new Array(t.length + 1)
  let s = ''
  for (let i = 0; i < t.length; i++) {
    map[i] = s.length
    if (/\s/.test(t[i])) { if (s && s[s.length - 1] !== ' ') s += ' ' } else s += t[i]
  }
  map[t.length] = s.length
  s = s.replace(/ $/, '')
  const out = new Map()
  if (!span) return []
  for (let at = s.indexOf(span); at >= 0; at = s.indexOf(span, at + 1)) {
    const end = at + span.length
    for (const mk of marks) {
      const p = Math.min(map[mk.t], s.length)
      if (p > at && p < end) out.set(mk.n, 'inside')
      else if (p >= end && GAP.test(s.slice(end, p)) && !out.has(mk.n)) out.set(mk.n, 'end')
    }
  }
  return [...out].map(([n, at]) => ({ n, at }))
}

/** Decision 164 (ج): a warning, not a fault, for each human Quran quote of a language's file that holds a footnote mark of
 *  its QuranEnc text or ends at one, with the footnote's text, for the review to judge. `judged` is true when the item's
 *  review names that mark (`review.footnotes`, «S:A [n]»). [{ lang, id, source, n, at, footnote, judged, status }] */
export async function footnoteWarnings(langs = LANGS) {
  const out = []
  for (const lang of langs) {
    const d = readFile(lang)
    if (!d) continue
    for (const row of d.rows) for (const it of row.items) {
      for (const [where, u] of [['item', it], ['basis', it.basis]]) {
        if (!u) continue
        for (const q of u.quotes ?? []) {
          if (q.kind !== 'human' || !String(q.source).startsWith('quran:')) continue
          const raw = await rawQuranEnc(lang, q.source)
          if (!raw) continue
          for (const { n, at } of marksOfSpan(raw.translation, q.text)) {
            const ref = `${q.source.slice(6)} [${n}]`
            out.push({ lang, id: it.id, where, source: q.source, n, at, text: q.text, footnote: footnoteText(raw.footnotes, n), judged: (it.review?.footnotes ?? []).includes(ref), status: failed(it) ? 'fail' : it.status })
          }
        }
      }
    }
  }
  return out
}

/** HadeethEnc's text of a hadith in the language (data/processed/hadith.jsonl, the rows of that language), by id; the ids asked. */
const hadithTexts = new Map()
export async function hadithText(lang, id) {
  const key = `${lang}|${id}`
  if (!hadithTexts.has(key)) {
    if (!hadithTexts.has(`${lang}|*`)) {
      hadithTexts.set(`${lang}|*`, true)
      const { createReadStream } = await import('node:fs')
      const rl = (await import('node:readline')).createInterface({ input: createReadStream(P('data/processed/hadith.jsonl')), crlfDelay: Infinity })
      for await (const l of rl) {
        if (!l.includes(`"lang": "${lang}"`) && !l.includes(`"lang":"${lang}"`)) continue
        const d = JSON.parse(l)
        if (d.lang === lang && d.hadeeth) hadithTexts.set(`${lang}|${d.id}`, d.hadeeth.trim())
      }
    }
    if (!hadithTexts.has(key)) hadithTexts.set(key, null)
  }
  return hadithTexts.get(key)
}

/** The runs of `ar` put into the translation's placeholders: { tr, quotes, faults }. */
export async function expand(lang, ar, draft) {
  const runs = await runsFor(ar)
  const quotes = []
  let tr = draft
  const faults = []
  for (let k = 0; k < runs.length; k++) {
    const r = runs[k]
    const h = r.whole ? await humanOf(lang, r.id) : null
    let q = h ? { kind: 'human', text: h.text, source: r.id, translator: h.translator } : { kind: 'arabic', text: r.text, source: r.kind === 'ayah' ? r.id : `hadith:${r.id}` }
    // a run may be given as {k|<span>} (decisions-1.3 #133 (ب): the words are quoted in their human translation): a verbatim
    // span of HadeethEnc's text of that hadith in the language, or of the ayah's human text in the language
    const m = new RegExp(`\\{${k + 1}\\|([^}]+)\\}`).exec(draft)
    let mark = `{${k + 1}}`
    if (m && r.kind === 'hadith') {
      mark = m[0]
      const span = m[1].trim()
      const alt = /^@(\d+):\s*(.+)$/.exec(span)
      if (alt) {
        // the review of batch 2: the same words in another HadeethEnc hadith (sharh-runs ALSO), a verbatim span of its text in the
        // language; the quote carries that hadith
        const [, hid, s] = alt
        const full = (r.also ?? []).includes(hid) ? await hadithText(lang, hid) : null
        if (!(r.also ?? []).includes(hid)) faults.push(`${mark}: hadith ${hid} is not one that carries these words (sharh-runs ALSO)`)
        else if (!full || !full.includes(s.trim())) faults.push(`${mark}: not a verbatim span of HadeethEnc ${hid} in ${lang}`)
        else q = { kind: 'human', text: s.trim(), source: `hadith:${hid}`, translator: 'HadeethEnc' }
      } else if (span.startsWith('en:')) {
        // decision 135 (ب): no human translation of the hadith's words in the language, so the words stay Arabic between « »
        // and HadeethEnc's English translation of them goes beside, verbatim (the screen labels it the English translation)
        const en = span.slice(3).trim()
        const full = lang === 'en' ? null : await hadithText('en', r.id)
        if (lang === 'en') faults.push(`${mark}: English is the language itself; use {k|span} or leave the run Arabic`)
        else if (!full || !full.includes(en)) faults.push(`${mark}: not a verbatim span of HadeethEnc ${r.id} in English`)
        else q.en = { text: en, source: `hadeethenc:${r.id}`, translator: 'HadeethEnc' }
      } else {
        const full = await hadithText(lang, r.id)
        if (!full || !full.includes(span)) faults.push(`${mark}: not a verbatim span of HadeethEnc ${r.id} in ${lang}`)
        else q = { kind: 'human', text: span, source: `hadith:${r.id}`, translator: 'HadeethEnc' }
      }
    } else if (m) {
      mark = m[0]
      const h = await humanOf(lang, r.id)
      const span = m[1].trim()
      if (!h || !h.text.includes(span)) faults.push(`${mark}: not a verbatim span of the human text of ${r.id} in ${lang}`)
      else q = { kind: 'human', text: span, source: r.id, translator: h.translator, span: true }
    }
    if (!draft.includes(mark)) faults.push(`placeholder ${mark} missing (${r.kind}: ${r.text})`)
    tr = tr.split(mark).join(`«${q.text}»`)
    quotes.push(q)
  }
  if (/\{\d+[|}]/.test(tr)) faults.push('a placeholder that is not a run of the text')
  return { tr, quotes, faults }
}

/** The card's own name and «الله» the Arabic says outside the runs (as whole words). */
/** Texts where the card's own name is a common noun, not the Name (البر والفاجر: the righteous and the sinner, on the card of
 *  «البر»): the name check skips them there. text id -> cards. */
export const COMMON_NOUN = new Map([
  [textId('وهذا يشترك فيه البر، والفاجر، وأهل السماء، وأهل الأرض، والمكلفون، وغيرهم.'), new Set([20])],
  [textId('ثم أخبرهم أن الحكم والتصرف والمشيئة والملك كله لله'), new Set([84])],
  [textId('وهو وتر أي: الله واحد لا شريك له يحب الوتر يعني: يفضله في الأعمال وكثير من الطاعات'), new Set([95])],
  [textId('ويحب الوتر في كثير من الأعمال والطاعات.'), new Set([95])],
  [textId('يحب الوتر يعني: يفضله في الأعمال وكثير من الطاعات'), new Set([95])],
  [textId('الوتر وهو العدد المفرد، مفضَّل في الأعمال وكثير من الطاعات.'), new Set([95])],
  [textId('لأن الحكم لله وحده، فهو الذي يأمر وينهى، ويشرع الشرائع، ويسن الأحكام'), new Set([84])],
  // the review of batch 1: «بصفة الملك»، «معنى الملك»: kingship (al-mulk), the attribute, not the Name
  [textId('الملك وهي صفات العظمة والكبرياء، والقهر، والتدبير، الذي له التصرف المطلق، في الخلق والأمر والجزاء'), new Set([71])],
  [textId('وله من معنى الملك ما يستحقه من الأسماء الحسنى كالعزيز الجبار المتكبر، الحكم، العدل'), new Set([71])],
  // the review of batch 1: «يحب العفو» is pardoning, the act He loves, not the Name
  [textId('وهو تعالى عفو يحب العفو عن عباده، ويحب منهم أن يسعوا بالأسباب التي ينالون بها عفوه من السعي في مرضاته، والإحسان إلى خلقه.'), new Set([47])],
  // the review of batch 1: «ودينه هو الحق»، «وعبادته … هي الحق»: the truth, said of His religion and His worship, not the Name
  [textId('فقوله حق، وفعله حق، ولقاؤه حق، ورسوله حق، وكتبه حق، ودينه هو الحق، وعبادته وحده لا شريك له هي الحق، وكل شيء إليه فهو حق'), new Set([25])],
  [textId('وقوله حق، ووعده حق، ولقاؤه حق، ودينه هو الحق.'), new Set([25])],
  [textId('فقوله حق، وفعله حق، ولقاؤه حق، ورسوله حق، وكتبه حق، ودينه هو الحق'), new Set([25])],
  // the Malay review (decision 152, «اسم الجنس يُكتب كلمةً»): «وقولُك الحقُّ» is «Your word is the truth», said of His word, not
  // the Name; a draft that wrote «(Al-Haqq)» there to please this check made the common noun a Name
  [textId('وقولُك الحقُّ ما قلتَه فهو صدق وحق وعدل، لا يأتيه الباطل من بين يديه، ولا من خلفه'), new Set([25])],
  // the review of batch 1: «وصفه البر» is His attribute al-birr (goodness), the quality the name Al-Barr is from
  [textId('وصفه البر وآثار هذا الوصف جميع النعم الظاهرة، والباطنة، فلا يستغني مخلوق عن إحسانه وبره طرفة عين'), new Set([20])],
  [textId('وصفه البر وآثار هذا الوصف جميع النعم الظاهرة، والباطنة'), new Set([20])],
  // the review of batch 1: «الوكيل» here is any trustee, the rule the scholar then applies to Allah
  [textId('والوكالة التامة لا بد فيها من علم الوكيل، بما كان وكيلا عليه، وإحاطته بتفاصيله، ومن قدرة تامة على ما هو وكيل عليه'), new Set([5])],
])
/** Texts where a glossary person's Arabic is an ordinary word, not the person (add178 decision 157: «عطاء» is Ata, the
 *  scholar, but «من عطاء أو منع» is giving; likewise عطية, شقيق, مجاهد, الخليل): the person check skips that word there.
 *  text id -> the Arabic person entries (`ar` of the glossary) that do not apply in it. */
export const COMMON_PERSON = new Map([
  [textId('وما قدره الله من عطاء أو منع لا راد له'), new Set(['عطاء'])], // 99: giving, not Ata
  [textId('فأجابه الخليل جواب عباد الرحمن عند خطاب الجاهلين، ولم يشتمه، بل صبر، ولم يقابل أباه بما يكره'), new Set(['الخليل'])], // 97: the epithet of Ibrahim, not a scholar's name
])
const FORMULAS = /صلى الله عليه وسلم|رضي الله عنه(?:ا|م|ما)?|صلى الله عليه وآله وسلم|عليه الصلاة والسلام|رحمه الله/g
function namesSaid(arRest0, card) {
  const arRest = arRest0.replace(FORMULAS, ' ') // a pious formula is not a mention of the name «الله»
  const word = (w) => new RegExp(`(^|[^\\u0621-\\u064A])${w}([^\\u0621-\\u064A]|$)`).test(arRest)
  const own = card.name === 'الله' ? [] : card.name === 'القابض الباسط' || card.name === 'المقدم المؤخر' ? card.name.split(' ') : [card.name]
  return { own: own.filter((n) => word(n)), allah: word('الله') }
}

/** The glossary's person names (`name.*` terms of scripts/translate/glossary/<lang>.json): Arabic -> the language's rendering
 *  (the review of batch 1: «ابن عباس» is «Ibn Abbas» as the glossary writes it, not a spelling of ours). */
const personCache = new Map()
export function persons(lang) {
  if (!personCache.has(lang)) {
    const f = P('scripts/translate/glossary', `${lang}.json`)
    const t = fs.existsSync(f) ? readJson(f).terms ?? {} : {}
    // decision 181: every form in `arForms` too («أبي وائل» for «أبو وائل»), each written as the glossary renders the person
    personCache.set(lang, Object.entries(t).filter(([k, v]) => k.startsWith('name.') && v.ar && v.render).flatMap(([, v]) => [...new Set([v.ar, ...(v.arForms ?? [])])].map((f) => [f, v.render])))
  }
  return personCache.get(lang)
}

/** The faults of one translated text (an item or a basis): `unit` { ar, tr, quotes }, the card it belongs to. */
export async function unitFaults(lang, id, unit, card) {
  if (unit.human) return humanFaults(lang, id, unit) // 1.3.1: QuranEnc's human text of the same Arabic, verbatim, not ours
  const f = []
  const tr = typeof unit.tr === 'string' ? unit.tr.trim() : ''
  if (!tr) return [`${id}: empty`]
  const runs = await runsFor(unit.ar)
  const quotes = Array.isArray(unit.quotes) ? unit.quotes : []
  if (quotes.length !== runs.length) f.push(`${id}: ${runs.length} run(s) of an ayah or a hadith in the Arabic, ${quotes.length} quote(s)`)
  let rest = tr
  let arRest = unit.ar
  for (let k = 0; k < runs.length; k++) {
    const r = runs[k]
    const q = quotes[k]
    if (!q) continue
    arRest = arRest.split(r.text).join(' ')
    if (!(typeof q.text === 'string' && q.text.trim() && (q.kind === 'human' || q.kind === 'arabic') && typeof q.source === 'string')) f.push(`${id}: a quote needs its text, its kind (human or arabic) and its source`)
    else if (!tr.includes(`«${q.text}»`)) f.push(`${id}: quote ${k + 1} is not in the translation between « »`)
    else if (q.kind === 'arabic' && (q.text !== r.text || !unit.ar.includes(q.text))) f.push(`${id}: an Arabic quote is not the run of the Arabic sentence`)
    else if (q.kind === 'arabic' && q.en) {
      // decision 135 (ب): the English translation beside a kept Arabic hadith run, a verbatim span of HadeethEnc's English text
      const en = r.kind === 'hadith' && lang !== 'en' ? await hadithText('en', r.id) : null
      if (!en) f.push(`${id}: an English translation beside the Arabic stands only for a hadith run, in a language other than English, with HadeethEnc's English`)
      else if (!(q.en.text && q.en.source === `hadeethenc:${r.id}` && en.includes(q.en.text))) f.push(`${id}: the English translation is not a verbatim span of HadeethEnc ${r.id} in English`)
    }
    else if (q.kind === 'human' && q.source.startsWith('hadith:')) {
      const sid = q.source.slice(7)
      const full = await hadithText(lang, sid)
      if (r.kind !== 'hadith' || (r.id !== sid && !(r.also ?? []).includes(sid))) f.push(`${id}: a human hadith quote stands for the hadith run of its number (or one of its ALSO)`)
      else if (!full || !full.includes(q.text)) f.push(`${id}: the human quote is not a verbatim span of HadeethEnc's text in the language`)
    } else if (q.kind === 'human') {
      const h = await humanOf(lang, q.source)
      if (r.kind !== 'ayah' || r.id !== q.source) f.push(`${id}: a human ayah quote stands for the run of that ayah`)
      else if (!h || !h.text.includes(q.text)) f.push(`${id}: the human quote is not a verbatim span of the ayah's text in the language`)
      else if (r.whole && !q.span && q.text !== h.text) f.push(`${id}: a whole ayah is quoted whole (its human text now: «${h.text}»)`)
      if (!q.translator) f.push(`${id}: a human quote carries its translator`)
    }
    rest = rest.split(`«${q.text}»`).join(' ')
  }
  const said = namesSaid(arRest, card)
  if (COMMON_NOUN.get(textId(unit.ar))?.has(card.n)) said.own = []
  for (const n of said.own) {
    const p = nameIn(lang, n)
    if (!p || !tr.includes(p)) f.push(`${id}: the name «${n}» is not written «${p}»`)
    else rest = rest.split(p).join(' ')
  }
  if (said.allah) {
    const a = allahIn(lang)
    if (a && !tr.includes(a)) f.push(`${id}: «الله» is not the glossary's «${a}»`)
    else if (a) rest = rest.split(a).join(' ')
  }
  const notPerson = COMMON_PERSON.get(textId(unit.ar))
  // a person right after «و», «ف» or «ب» is still the person («وعطاء», «فعكرمة», «بعطاء»): the optional one-letter prefix
  for (const [ar, render] of persons(lang)) {
    if (notPerson?.has(ar)) continue
    if (new RegExp(`(^|[^\\u0621-\\u064A])[وفب]?${ar}${ar === 'علي' ? ' بن ' : '([^\\u0621-\\u064A]|$)'}`).test(arRest) && !tr.includes(render)) f.push(`${id}: the person «${ar}» is not written «${render}» as the glossary writes it`)
    else if (tr.includes(render)) rest = rest.split(render).join(' ')
  }
  if (!ARABIC_SCRIPT.has(lang)) {
    if ((rest.match(AR_LETTER) ?? []).length) f.push(`${id}: Arabic letters outside the quotes`)
  } else {
    const A = new Set()
    const aw = tokens(arRest).map((t) => t.w)
    for (let i = 0; i + 3 <= aw.length; i++) A.add(aw.slice(i, i + 3).join(' '))
    const bw = tokens(rest).map((t) => t.w)
    for (let i = 0; i + 3 <= bw.length; i++) if (A.has(bw.slice(i, i + 3).join(' '))) { f.push(`${id}: three words of the Arabic carried over outside a quote`); break }
  }
  if (NON_LATIN.has(lang) && LATIN_LETTER.test(rest)) f.push(`${id}: Latin letters in a language not written in them`)
  if (/!/.test(rest)) f.push(`${id}: an exclamation mark in our words`)
  const [lo, hi] = RATIO[lang] ?? RATIO.default
  const arLen = arRest.replace(/\s+/g, ' ').trim().length
  const trLen = rest.replace(/\s+/g, ' ').trim().length
  if (arLen > 15) {
    const ratio = trLen / arLen
    if (ratio < lo || ratio > hi) f.push(`${id}: the translation is ${ratio.toFixed(2)} times the Arabic (allowed ${lo}–${hi})`)
  }
  return f
}

/** An item the review failed (`review: { status: "fail", reviewer, reason }`, still a draft): it is never shown, and it waits
 *  for its redraft (`add` replaces it), so its translation is not checked again; the rest of its record is. */
export const failed = (item) => item?.review?.status === 'fail'

/** The faults of one item against its card's item now. */
export async function itemFaults(lang, item, cur, card) {
  const f = []
  const id = item.id
  if (!cur) return [`${id}: no such item on the card`]
  if (item.kind !== cur.kind) f.push(`${id}: the kind is not the card's`)
  for (const k of ['ar', 'scholar', 'book', 'ref', 'url']) if (item[k] !== cur[k]) f.push(`${id}: ${k} is not the card's now (stale)`)
  const fail = failed(item)
  if (fail && !(item.review.reviewer && typeof item.review.reason === 'string' && item.review.reason.trim())) f.push(`${id}: a failed item names its reviewer and its reason`)
  if (fail && item.status === 'reviewed') f.push(`${id}: failed and reviewed at once`)
  if (!fail) f.push(...(await unitFaults(lang, id, item, card)))
  if (cur.kind === 'simple' && cur.basis) {
    const b = item.basis
    if (!b) f.push(`${id}: the quote this sentence simplifies (basis) is missing`)
    else {
      for (const k of ['ar', 'scholar', 'book', 'ref', 'url']) if (b[k] !== cur.basis[k]) f.push(`${id}: basis ${k} is not the card's now (stale)`)
      if (!fail) f.push(...(await unitFaults(lang, `${id} basis`, b, card)))
    }
  }
  if (item.human) {
    // a human text (scripts/names/sharh-human.mjs): marked as one, never «ترجمة آلية», reviewed by being the source's own
    if (item.label !== HUMAN_LABEL || item.mark !== 'human') f.push(`${id}: a human text is marked «${HUMAN_LABEL}», mark human`)
    if (!item.translator || item.status !== 'reviewed' || !item.reviewer) f.push(`${id}: a human text names its translator and stands reviewed as the source's own`)
    return f
  }
  if (item.label !== 'ترجمة آلية') f.push(`${id}: not marked «ترجمة آلية»`)
  if (item.mark !== 'machine') f.push(`${id}: mark is not machine`)
  if (!item.translator) f.push(`${id}: no translator`)
  if (item.status === 'reviewed') {
    if (!item.reviewer) f.push(`${id}: status and reviewer disagree`)
    if (!(typeof item.back === 'string' && item.back.trim())) f.push(`${id}: reviewed with no back-translation`)
  } else if (item.status !== 'draft' || item.reviewer) f.push(`${id}: status and reviewer disagree`)
  return f
}

const fileOf = (lang) => P(SHARH_NAMES_DIR, `${lang}.json`)
export const readFile = (lang) => (fs.existsSync(fileOf(lang)) ? readJson(fileOf(lang)) : null)

export function header(lang) {
  return {
    lang,
    set: 'names-sharh',
    about:
      "The full explanation of each Beautiful Name in the language (add-on 0072-add178 §3.4, decision 39): every scholar's quote and plain sentence the name's card shows in Arabic (data/names-quoted.json, add157), by method 2 (CLAUDE.md §1, rule 2). `ar` is the card's Arabic byte for byte; `tr` the translation, the name written as the names screens pronounce it; a run of three words or more of an ayah or a hadith is never translated by us: a whole ayah is its human translation in the app's ayah-meaning data, verbatim, the rest stays Arabic, both between « » (`quotes`, decisions-1.3 #114, #133). Draft until an independent review by Opus passes the item; shown then marked «ترجمة آلية» with the Arabic beside it (scripts/names/sharh-build.mjs).",
    source: 'data/names-quoted.json (meaning, easy, deep: the items of kind quote and simple)',
    label: 'ترجمة آلية',
    sources: {},
    rows: [],
  }
}
export function writeFile(lang, d) {
  d.rows.sort((a, b) => a.n - b.n)
  fs.mkdirSync(P(SHARH_NAMES_DIR), { recursive: true })
  const f = fileOf(lang)
  const tmp = `${f}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(d, null, 1) + '\n')
  fs.renameSync(tmp, f)
}

/** Every scholar and book the cards name. */
export function sourceNames(sc = scope()) {
  const s = new Set()
  for (const c of sc.names) for (const it of c.items) for (const x of [it, it.basis]) if (x) { if (x.scholar) s.add(x.scholar); if (x.by) s.add(x.by); if (x.book) s.add(x.book) }
  return [...s]
}

export async function checkAll(langs = LANGS) {
  const sc = scope()
  const cards = new Map(sc.names.map((c) => [c.n, c]))
  const faults = []
  for (const lang of langs) {
    const d = readFile(lang)
    if (!d) continue
    for (const s of sourceNames(sc)) if (!d.sources?.[s]) faults.push(`${lang}: no sources entry for «${s}»`)
    const seen = new Set()
    for (const row of d.rows) {
      const card = cards.get(row.n)
      if (seen.has(row.n)) faults.push(`${lang} ${row.id}: twice`)
      seen.add(row.n)
      if (row.id !== `name-${row.n}.sharh`) faults.push(`${lang} ${row.id}: the id is not name-<n>.sharh`)
      if (!card) { faults.push(`${lang} ${row.id}: no such card`); continue }
      const byId = new Map(card.items.map((it) => [it.id, it]))
      const got = new Set()
      for (const it of row.items) {
        if (got.has(it.id)) faults.push(`${lang} ${it.id}: twice`)
        got.add(it.id)
        faults.push(...(await itemFaults(lang, it, byId.get(it.id), card)).map((x) => `${lang} ${x}`))
      }
      for (const id of byId.keys()) if (!got.has(id)) faults.push(`${lang} ${row.id}: item ${id} missing`)
    }
  }
  return faults
}

/** Per-language counts: names, items, quotes human/arabic. */
export function stats(lang) {
  const d = readFile(lang)
  if (!d) return null
  let items = 0, human = 0, arabic = 0, reviewed = 0, fail = 0
  for (const r of d.rows) for (const it of r.items) {
    items++
    if (it.status === 'reviewed') reviewed++
    if (failed(it)) fail++
    for (const q of [...(it.quotes ?? []), ...(it.basis?.quotes ?? [])]) q.kind === 'human' ? human++ : arabic++
  }
  return { names: d.rows.length, items, reviewed, failed: fail, human, arabic }
}

/** The short-meaning translation (names/<lang>.json, a machine row with no quote) of a text that is a card's plain sentence and
 *  has no run: the same sentence, the same translation. */
export async function prefillFor(lang, sc = scope()) {
  const out = {}
  for (const r of readShort(lang)?.rows ?? []) {
    if (r.quotes?.length || r.mark !== 'machine') continue
    for (const c of sc.names) for (const it of c.items) if (it.ar === r.ar && it.kind === 'simple' && !(await runsFor(it.ar)).length) out[it.tid] = r.tr
  }
  return out
}

/** The text with its runs replaced by {1} {2} …, the way a chunk is written. */
function marked(ar, runs) {
  let out = ar
  runs.forEach((r, k) => { out = out.slice(0, r.s) + `{${k + 1}}` + out.slice(r.e) })
  // offsets shift: rebuild from the end
  out = ar
  for (let k = runs.length - 1; k >= 0; k--) out = out.slice(0, runs[k].s) + `{${k + 1}}` + out.slice(runs[k].e)
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, ...args] = process.argv.slice(2)
  if (cmd === 'scope') {
    const sc = scope()
    const from = Number(args[0] ?? 1)
    const to = Number(args[1] ?? 99)
    const names = sc.names.filter((c) => c.n >= from && c.n <= to)
    const done = new Set()
    for (const c of sc.names) if (c.n < from) for (const it of c.items) { done.add(it.tid); if (it.basis) done.add(it.basis.tid) }
    for (const c of names) {
      console.log(`\n=== ${c.n} ${c.name}`)
      for (const it of c.items) for (const x of [it, it.basis]) {
        if (!x || done.has(x.tid)) continue
        done.add(x.tid)
        const runs = await runsFor(x.ar)
        console.log(`${x.tid}\t${marked(x.ar, runs)}${runs.length ? `\t[${runs.map((r, k) => `${k + 1}=${r.kind}${r.whole ? ' WHOLE' : ''}`).join(' ')}]` : ''}`)
      }
    }
  } else if (cmd === 'missing') {
    // the texts of cards from..to that the language's file does not hold yet, with the pivot's runs marked
    const [lang, from, to] = [args[0], Number(args[1]), Number(args[2])]
    const sc = scope()
    const have = new Set()
    for (const r of readFile(lang)?.rows ?? []) for (const it of r.items) { have.add(textId(it.ar)); if (it.basis) have.add(textId(it.basis.ar)) }
    const seen = new Set()
    for (const c of sc.names.filter((x) => x.n >= from && x.n <= to)) for (const it of c.items) for (const x of [it, it.basis]) {
      if (!x || have.has(x.tid) || seen.has(x.tid)) continue
      seen.add(x.tid)
      const runs = await runsFor(x.ar)
      console.log(`${x.tid}\tc${c.n}\t${marked(x.ar, runs)}`)
    }
  } else if (cmd === 'prefill') {
    console.log(JSON.stringify(await prefillFor(args[0]), null, 1))
  } else if (cmd === 'add') {
    const [lang, chunkFile] = args
    if (!LANGS.includes(lang)) throw new Error(`no language ${lang}`)
    const chunk = readJson(chunkFile)
    if (args.includes('--prefill')) for (const [k, v] of Object.entries(await prefillFor(lang))) chunk[k] ??= v
    const translator = chunk._translator
    if (!translator) throw new Error('the chunk names no _translator')
    const sc = scope()
    const d = readFile(lang) ?? header(lang)
    Object.assign(d.sources, chunk._sources ?? {})
    const known = new Map()
    for (const r of d.rows) for (const it of r.items) {
      known.set(textId(it.ar), { tr: it.tr, quotes: it.quotes, translator: it.translator })
      if (it.basis) known.set(textId(it.basis.ar), { tr: it.basis.tr, quotes: it.basis.quotes, translator: it.translator })
    }
    const faults = []
    const fresh = new Set()
    for (const [k, v] of Object.entries(chunk)) {
      if (k.startsWith('_')) continue
      const t = sc.texts.get(k)
      if (!t) { faults.push(`${k}: no such text`); continue }
      const ex = await expand(lang, t.ar, String(Array.isArray(v) ? v[0] : v).trim())
      faults.push(...ex.faults.map((x) => `${k}: ${x}`))
      known.set(k, { tr: ex.tr, quotes: ex.quotes, translator, ...(Array.isArray(v) && v[1] ? { back: String(v[1]).trim() } : {}) })
      fresh.add(k)
    }
    const rows = []
    const waiting = []
    for (const card of sc.names) {
      const need = card.items.flatMap((it) => [it.tid, ...(it.basis ? [it.basis.tid] : [])])
      if (!need.some((t) => fresh.has(t))) continue
      if (!need.every((t) => known.has(t))) { waiting.push(card.n); continue }
      const old = d.rows.find((r) => r.n === card.n)
      // a reviewed item stays as the review passed it; a draft or a failed item is replaced (the redraft of a failed one)
      const keep = new Map((old?.items ?? []).filter((it) => it.status === 'reviewed').map((it) => [it.id, it]))
      const mk = (x) => { const e = known.get(x.tid); return { ar: x.ar, scholar: x.scholar, book: x.book, ref: x.ref, url: x.url, tr: e.tr, quotes: e.quotes } }
      const items = card.items.map((it) => {
        if (keep.has(it.id) && keep.get(it.id).ar === it.ar) return keep.get(it.id)
        const was = old?.items.find((x) => x.id === it.id)
        if (failed(was) && was.ar === it.ar && !fresh.has(it.tid) && !(it.basis && fresh.has(it.basis.tid))) return was
        const e = known.get(it.tid)
        return { id: it.id, tier: it.tier, i: it.i, kind: it.kind, ...mk(it), ...(it.basis ? { basis: mk(it.basis) } : {}), ...(e.back ? { back: e.back } : {}), mark: 'machine', label: 'ترجمة آلية', translator: e.translator ?? translator, status: 'draft', reviewer: null }
      })
      for (const it of items) faults.push(...(await itemFaults(lang, it, card.items.find((x) => x.id === it.id), card)))
      rows.push({ id: `name-${card.n}.sharh`, n: card.n, name: card.name, items })
    }
    if (rows.length) for (const s of sourceNames(sc)) if (!d.sources[s]) faults.push(`no sources entry for «${s}» (_sources in the chunk)`)
    if (faults.length) {
      console.error(faults.join('\n'))
      console.error(`refused: ${faults.length} fault(s), nothing written`)
      process.exit(1)
    }
    d.rows = [...d.rows.filter((r) => !rows.some((x) => x.n === r.n)), ...rows]
    writeFile(lang, d)
    console.log(`${lang}: ${rows.length} name(s) written (${rows.map((r) => r.n).join(',')}), ${d.rows.length} in the file${waiting.length ? `; ${waiting.length} name(s) wait for more texts` : ''}`)
  } else {
    const picked = [cmd, ...args].filter((x) => x && !x.startsWith('--'))
    const langs = picked.length ? picked : LANGS
    const faults = await checkAll(langs)
    for (const lang of langs) {
      const s = stats(lang)
      if (s && !process.argv.includes('--quiet')) console.log(`${lang}: ${s.names} names, ${s.items} items (${s.reviewed} reviewed, ${s.failed} failed), quotes ${s.human} human, ${s.arabic} Arabic`)
    }
    // decision 164 (ج): the quotes holding a footnote mark, or ending at one, are warnings for the review; a judged one names
    // the mark in its review (review.footnotes)
    const warns = await footnoteWarnings(langs)
    const open = warns.filter((w) => !w.judged && w.status !== 'fail')
    if (!process.argv.includes('--quiet') || open.length) {
      for (const w of process.argv.includes('--all-warnings') ? warns : open) console.log(`warning: ${w.lang} ${w.id}${w.where === 'basis' ? ' basis' : ''} ${w.source} [${w.n}] (${w.at === 'end' ? 'ends at the mark' : 'holds the mark'}): «${w.text}» footnote: «${w.footnote ?? '(none)'}»`)
      console.log(`footnote marks (decision 164): ${warns.length} warning(s), ${warns.length - open.length} judged, ${open.length} open`)
    }
    if (faults.length) {
      console.error(faults.join('\n'))
      process.exit(1)
    }
    console.log('names sharh: no fault')
  }
}
