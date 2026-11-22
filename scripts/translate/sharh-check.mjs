// Item A2 of 1.3 (add-on 0072-add160 §أ2; decisions-1.3 #49 (ب)): the checker of «معناه», HadeethEnc's Arabic
// explanation (`sharh`) and benefits (`benefits`) translated by method 2, data/method2/sharh/<lang>.json.
//
//   node scripts/translate/check.mjs --sharh [lang …]
//
// Each row: { id: "<hadith>:<field>", hadith, field, ar, version, url, sentences, breaks, text, backSentences,
// backTranslation, glossaryTerms, keptArabic, ayahQuotes?, hadithQuotes?, otherQuotes?, termExceptions?, mark, label,
// status, reviewer }. Checked (every rule has a failing case in worker/test/sharh-m2-1.3.test.ts):
//   1. `ar` is the field of the Arabic row of data/processed/hadith.jsonl byte for byte (the explanation as a string,
//      the benefits as their list); the hadith and the field are in the language's scope (sharh-scope.mjs);
//   2. one sentence per Arabic sentence (each paragraph, or each benefit, split after . ؛ ؟ ! as splitSentences),
//      `breaks` the first sentence of each paragraph or benefit, `text` rebuilt from them; each sentence between a third
//      and three times its Arabic sentence (CJK: a sixth and twice), the kept Arabic aside; the whole within
//      SHARH_RATIO; a sentence carrying a verbatim human quote is exempt from the length guard (decisions-1.3 #47);
//   3. the language's script: Latin languages at least 80% Latin letters; the others at least 80% letters of their
//      script and no Latin letter but a glossary rendering, a declared transliteration, «HadeethEnc», a link or a
//      reference; no Arabic letter outside the kept Arabic in a language not written in it; and no four consecutive
//      words of the Arabic sentence carried over outside the kept Arabic;
//   4. every term of the glossary's `sharh` section found in the Arabic (outside the kept Arabic) is rendered by its
//      form, or named in `termExceptions` with the reason; `glossaryTerms` lists exactly the terms rendered;
//   5. THE HADITH'S OWN WORDS ARE NEVER TRANSLATED (CLAUDE.md §1, ثابت 3). Per sentence, from the Arabic itself:
//      a. a span inside quotation marks or brackets (« », " ", “ ”, (( )), ( )) whose words all stand, in order, in the
//         explained hadith's Arabic text, or that shares a run of QUOTED_RUN or more of its words with it;
//      b. a run of UNQUOTED_RUN or more consecutive words of the hadith's text with no quotation marks around it
//         (the formulas ﷺ, رضي الله عنه, تعالى, عز وجل … count for nothing in a run);
//      each stays in Arabic, byte for byte, inside quotation marks, in the same sentence of the translation; the row
//      lists them in `keptArabic`, exactly as the checker finds them;
//   6. a quoted ayah ({ }, ﴿ ﴾, or a quoted or unquoted run of the Quran's words: three quoted, UNQUOTED_RUN unquoted)
//      is never translated: the whole ayah by its human translation in our data, verbatim, with its reference S:A;
//      a part of an ayah by its transliteration in brackets with its reference (decision 48); `ayahQuotes`;
//   7. another hadith quoted by its words (a quoted span of OTHER_MIN words or more found in another HadeethEnc
//      Arabic text): kept in Arabic, byte for byte, in quotation marks, with «HadeethEnc N» and its link (decision
//      31); `hadithQuotes`. A quoted span of OTHER_MIN words or more that is none of these is declared by the row in
//      `otherQuotes` with what it is (a scholar's words, a phrase of the explainer) and is translated; a hadith with no
//      number in our data is never declared so: the row is left out (decision 37, the file's `left`);
//   5b. THE ROW'S OWN DECLARATION (decision 79): `keptMore: [{ ar, why }]`, why one of KEPT_WHY (speech: what a speaker in
//      the hadith says; citation: after «قوله/لقوله»; sentence: the hadith's own sentence or its predicate restated).
//      Accepted only if `ar` stands byte for byte in an Arabic sentence and shares a word with the hadith's text (as
//      normWord folds) or follows «قوله/لقوله/وقوله»; it then counts as kept Arabic, like the spans the checker finds;
//      a quote inside it that rule 7 asks to declare is excused only when it is the hadith's own words with one word
//      added or changed (nearOwn); a row more than KEPT_SHARE_MAX Arabic words kept is left out («الشرح يعيد الحديث بلفظه»);
//   5c. REVIEW 14: the hadith's own words with the tense changed (أدار → «يدير الماء على مرفقيه», 8383) or a name between
//      («أن النبي ﷺ احتجم وهو محرم» for «احتجم رسول الله ﷺ وهو محرم», 65634; «لم يكن النبي ﷺ يترك في بيته شيئًا فيه»,
//      66110), which rule 5 does not see (nearRuns: NEAR_RUN words, one by skeleton or a name skipped): each of its words
//      that is neither a name nor LIGHT stands inside kept Arabic (keptMore, why "sentence"), or the row names the span in
//      `notOwn: [{ ar, why }]` (not the hadith's words: the reviewer reads why). An error in NEAR_STRICT (the languages
//      Opus translates under add-on 0072-add238 §2), a warning elsewhere (rows reviewed before review 14);
//   3b. in a language not written in Latin letters, the letters of a part of an ayah declared in `ayahQuotes` (the
//      `translit`, decisions 62 and 78) are exempt from the four-word rule when they are the ayah's own: whole words of
//      it, byte for byte as data/processed/quran.jsonl writes them;
//   8. no exclamation mark in our words (a verbatim human quote and the kept Arabic are exempt: decisions-1.3 #47); a back-translation in
//      English for every sentence (no Arabic in it but the kept Arabic); marked machine «ترجمة آلية», a draft with no
//      reviewer, or reviewed with one.
import fs from 'node:fs'
import path from 'node:path'
import { NON_LATIN, termOccurrences, splitSentences, hadeethencUrl, humanMeaning, withoutHumanQuotes } from './check.mjs'
import { glossaryOf } from './build-grade-takhrij.mjs'
import { P } from './sources.mjs'
import { arabicOf, hadithRows, scopeOf, sharhLangs } from './sharh-scope.mjs'

export const SHARH_DIR = 'data/method2/sharh'
/** A quoted span sharing this many consecutive words with the hadith is the hadith's words (measured: README). */
export const QUOTED_RUN = 3
/** An unquoted run of this many consecutive words of the hadith is the hadith's words (measured: README). */
export const UNQUOTED_RUN = 6
/** A quoted span of this many words or more that is not the explained hadith must be accounted for. */
export const OTHER_MIN = 4
/** An unquoted run of this many words of another hadith is shown to the reviewer (a warning, not an error). */
export const WARN_RUN = 8
/** What a declared quote may be (otherQuotes): a scholar's words, the explainer's own phrase, an Arabic usage or verse
 *  of poetry. Never a hadith or a Companion's report: one with no number in our data leaves the row out (decision 37). */
export const OTHER_KINDS = ['scholar', 'phrase', 'arabic']
/** The whole translation against the whole Arabic, in characters. */
export const SHARH_RATIO = { ja: [0.3, 1.6], zh: [0.2, 1.2], ur: [0.7, 2.2], fa: [0.7, 2.2], th: [0.6, 2.6], hi: [0.7, 2.6], bn: [0.7, 2.6] }
const RATIO_DEFAULT = [0.8, 2.6]
const CJK = new Set(['ja', 'zh'])
/** The script of a language not written in Latin letters, as a Unicode property test. */
const SCRIPT = {
  ur: /\p{Script=Arabic}/gu,
  fa: /\p{Script=Arabic}/gu,
  ru: /\p{Script=Cyrillic}/gu,
  uz: /\p{Script=Cyrillic}/gu,
  hi: /\p{Script=Devanagari}/gu,
  bn: /\p{Script=Bengali}/gu,
  th: /\p{Script=Thai}/gu,
  ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu,
  zh: /\p{Script=Han}/gu,
}
/** What a declared keptMore span may be (decision 79, the reviewer's rules A, B, C). */
export const KEPT_WHY = ['speech', 'citation', 'sentence']
/** A row with more than this share of its Arabic words kept in Arabic is left out: it restates the hadith by its words. */
export const KEPT_SHARE_MAX = 0.5
/** The words after which a span is a citation of the hadith's words, as normWord folds them. Not «كقوله» («as in his
 *  saying»): it brings in another text to compare, an ayah or another hadith, not the explained hadith's words. */
const CITE = new Set(['قوله', 'لقوله', 'وقوله', 'فقوله', 'بقوله'])
// 1.3.1: ps (Pashto) and ku (Sorani) are written in the Arabic script too, so the Arabic-letters rule cannot apply to them
const ARABIC_SCRIPT_LANGS = new Set(['ur', 'fa', 'ps', 'ku'])
/** Quotation marks (the hadith's words and another hadith are kept inside these), and the brackets a transliteration
 *  may take instead (decision 48). */
const OPEN_Q = '«"“„‘「『‹'
const CLOSE_Q = '»"”“’」』›'
const OPEN_B = OPEN_Q + '(['
const CLOSE_B = CLOSE_Q + ')]'

// --- Arabic words ------------------------------------------------------------------------------------------------
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
export const normWord = (w) => w.replace(MARKS, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
const TOKEN = /[ء-غف-يٱ-ۓؐ-ًؚ-ٰٟۖ-ۭـ]+/g
/** The Arabic words of s, normalised (no marks, one alef, ya, ha), with their offsets in s. */
export function tokens(s) {
  const out = []
  for (const m of String(s ?? '').matchAll(TOKEN)) {
    const w = normWord(m[0])
    if (/[ء-ي]/.test(w)) out.push({ w, start: m.index, end: m.index + m[0].length })
  }
  return out
}
/** The formulas that count for nothing in a run of the hadith's words. */
const FORMULAS = ['صلي الله عليه وسلم', 'رضي الله عنه', 'رضي الله عنها', 'رضي الله عنهما', 'رضي الله عنهم', 'عليه السلام', 'عليهم السلام', 'عز وجل', 'سبحانه وتعالي', 'تبارك وتعالي', 'تعالي', 'رحمه الله'].map((f) => f.split(' '))
function weights(toks) {
  const w = toks.map(() => 1)
  for (let i = 0; i < toks.length; i++)
    for (const f of FORMULAS) if (f.every((x, k) => toks[i + k]?.w === x)) for (let k = 0; k < f.length; k++) w[i + k] = 0
  return w
}
const padded = (ws) => ` ${ws.join(' ')} `
/** The first word of a run as the hadith may spell it with a conjunction (decision 92): «أي», «فأي» and «وأي» read alike. Only the first word, only ف or و, only at matching. */
export function conjunctionForms(w) {
  const base = /^[فو]./.test(w) && w.length > 2 ? w.slice(1) : w
  return [...new Set([w, base, `ف${base}`, `و${base}`])]
}
/** Does the padded hadith string HS hold the words ws together, the first word read with or without a leading ف or و? */
export function holdsRun(HS, ws) {
  if (!ws.length) return false
  const rest = ws.slice(1)
  return conjunctionForms(ws[0]).some((f) => HS.includes(padded([f, ...rest])))
}

// --- the indexes: the Quran, and every HadeethEnc Arabic text ----------------------------------------------------
let quranIdx = null
/** The Quran's words in order with their ayah, and a map from three words to where they start. */
export function quranIndex() {
  if (quranIdx) return quranIdx
  const words = []
  const ayat = new Map()
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    const ws = tokens(r.text).map((t) => t.w)
    ayat.set(`${r.sura}:${r.aya}`, { ws, text: r.text, en: r.text_en })
    for (const w of ws) words.push({ w, sura: r.sura, aya: r.aya })
  }
  const tri = new Map()
  for (let i = 0; i + 3 <= words.length; i++) {
    const k = `${words[i].w} ${words[i + 1].w} ${words[i + 2].w}`
    if (!tri.has(k)) tri.set(k, [])
    tri.get(k).push(i)
  }
  quranIdx = { words, ayat, tri }
  return quranIdx
}
/** Where the words ws (three or more) stand together in the Quran: { sura, aya, suraTo, ayaTo } of the first place. */
export function findInQuran(ws) {
  if (ws.length < 3) return null
  const { words, tri } = quranIndex()
  for (const i of tri.get(ws.slice(0, 3).join(' ')) ?? []) {
    if (ws.every((w, k) => words[i + k]?.w === w)) {
      const a = words[i]
      const b = words[i + ws.length - 1]
      return { sura: a.sura, aya: a.aya, suraTo: b.sura, ayaTo: b.aya }
    }
  }
  return null
}

let hadithIdx = null
/** Every Arabic hadith text of data/processed/hadith.jsonl as words: a map from three words to the hadiths that have
 *  them, and from six words to the first hadiths that have them. */
export async function hadithIndex() {
  if (hadithIdx) return hadithIdx
  const { ar } = await hadithRows()
  const texts = new Map()
  const tri = new Map()
  const six = new Map()
  for (const [id, r] of ar) {
    const ws = tokens(r.hadeeth).map((t) => t.w)
    texts.set(id, { ws, s: padded(ws) })
    for (let i = 0; i + 3 <= ws.length; i++) {
      const k = `${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`
      if (!tri.has(k)) tri.set(k, new Set())
      tri.get(k).add(id)
      if (i + 6 <= ws.length) {
        const k6 = ws.slice(i, i + 6).join(' ')
        const l = six.get(k6) ?? []
        if (l.length < 5 && !l.includes(id)) l.push(id)
        six.set(k6, l)
      }
    }
  }
  hadithIdx = { texts, tri, six }
  return hadithIdx
}
/** The HadeethEnc hadiths (other than `but`) whose Arabic text holds the words ws together. */
export function findInHadith(idx, ws, but) {
  if (ws.length < 3) return []
  // start from the rarest three words of the span
  let cand = null
  for (let i = 0; i + 3 <= ws.length; i++) {
    const c = idx.tri.get(`${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`)
    if (!c) return []
    if (!cand || c.size < cand.size) cand = c
  }
  const want = padded(ws)
  const out = []
  for (const id of cand) if (id !== but && idx.texts.get(id).s.includes(want)) out.push(id)
  return out.sort((a, b) => Number(a) - Number(b))
}
/** The HadeethEnc hadiths (other than `but`) sharing a run of `min` words or more with ws: candidates, not a match. */
export function nearHadith(idx, ws, but, min = OTHER_MIN) {
  const hits = new Map()
  for (let i = 0; i + 3 <= ws.length; i++)
    for (const id of idx.tri.get(`${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`) ?? []) if (id !== but) hits.set(id, (hits.get(id) ?? 0) + 1)
  return [...hits.keys()].filter((id) => runIn(ws, idx.texts.get(id).s) >= min).sort((a, b) => Number(a) - Number(b))
}
/** The longest run of the words ws found together in the padded string S. */
function runIn(ws, S) {
  let best = 0
  for (let i = 0; i < ws.length; i++) {
    let L = best
    if (i + L >= ws.length) break
    if (!S.includes(padded(ws.slice(i, i + L + 1)))) continue
    while (i + L < ws.length && S.includes(padded(ws.slice(i, i + L + 1)))) L++
    best = L
  }
  return best
}

// --- the Arabic in sentences ---------------------------------------------------------------------------------------
/** The paragraphs of a field: the explanation's lines, or the benefits one by one. */
export const paragraphsOf = (ar) => (Array.isArray(ar) ? ar.map((h) => h.trim()).filter(Boolean) : String(ar ?? '').split(/\n+/).map((p) => p.trim()).filter(Boolean))
/** A paragraph's sentences with their offsets, exactly as splitSentences splits it. */
function sentencesWithOffsets(p) {
  const out = []
  let at = 0
  for (const m of p.matchAll(/(?<=[.؛؟!])\s+/gu)) {
    out.push([at, m.index])
    at = m.index + m[0].length
  }
  out.push([at, p.length])
  return out.map(([a, b]) => {
    const raw = p.slice(a, b)
    const lead = raw.length - raw.trimStart().length
    const s = raw.trim()
    return { s, start: a + lead, end: a + lead + s.length }
  }).filter((x) => x.s)
}
/** The sentences of a field (flat) and the index of the first sentence of each paragraph. */
export function sentencesOf(ar) {
  const sentences = []
  const breaks = []
  for (const p of paragraphsOf(ar)) {
    breaks.push(sentences.length)
    sentences.push(...splitSentences(p))
  }
  return { sentences, breaks }
}
/** The translation's text as the display shows it: paragraphs of sentences (the explanation), or one per benefit. */
export function rebuildText(field, sentences, breaks) {
  const paras = breaks.map((b, i) => sentences.slice(b, breaks[i + 1] ?? sentences.length).map((s) => s.trim()).join(' '))
  return field === 'benefits' ? paras : paras.join('\n\n')
}

const QUOTE = /﴿([^﴾]+)﴾|\{([^}]+)\}|«([^»]+)»|“([^”]+)”|"([^"\n]+)"|\(\(([^)]+)\)\)|\(([^()]+)\)/g
const AYAH_DELIM = new Set(['﴿', '{'])

/**
 * What the checker requires of each sentence of a field, from the Arabic alone:
 *   kept:    the hadith's own words (rule 5), each a substring of the sentence to keep byte for byte in quotation marks;
 *   ayah:    a quoted ayah (rule 6): { ar, sura, aya, suraTo, ayaTo, whole, located };
 *   hadith:  another hadith quoted (rule 7): { ar, ids };
 *   other:   a quoted span of OTHER_MIN words or more that is none of these: { ar } (declared in otherQuotes);
 *   warn:    an unquoted run of WARN_RUN words of another hadith (for the reviewer's eyes).
 *   unquoted: the same runs as { ar, ids } (ids: the hadiths whose text holds the whole run), which a row may keep in
 *            Arabic with their number by hadithQuotes { …, unquoted: true } (review 13: 66530, a fuller narration of the
 *            explained hadith copied by the commentator word for word, unabridged).
 * `ownText` is the explained hadith's Arabic text (by default the one data/processed holds for hadithId).
 */
export async function analyse(ar, hadithId, ownText = null) {
  const idx = await hadithIndex()
  const HS = ownText != null ? padded(tokens(ownText).map((t) => t.w)) : (idx.texts.get(String(hadithId))?.s ?? '  ')
  const inOwn = (ws) => ws.length > 0 && holdsRun(HS, ws)
  const HW = ownText != null ? tokens(ownText).map((t) => t.w) : (idx.texts.get(String(hadithId))?.ws ?? [])
  const out = []
  for (const p of paragraphsOf(ar)) {
    const sents = sentencesWithOffsets(p)
    const res = sents.map(() => ({ kept: [], ayah: [], hadith: [], other: [], warn: [], unquoted: [], near: [] }))
    const masked = new Array(p.length).fill(false)
    // the quoted spans, cut at the sentence bounds
    for (const m of p.matchAll(QUOTE)) {
      const g = m.slice(1).findIndex((x) => x !== undefined)
      const inner = m[g + 1]
      const delim = m[0][0]
      const innerStart = m.index + m[0].indexOf(inner)
      for (let i = m.index; i < m.index + m[0].length; i++) masked[i] = true
      const toks = tokens(inner)
      if (!toks.length) continue
      const ws = toks.map((t) => t.w)
      const wt = weights(toks)
      const W = wt.reduce((a, b) => a + b, 0)
      const pieces = sents.map((s, si) => {
        const a = Math.max(s.start, innerStart)
        const b = Math.min(s.end, innerStart + inner.length)
        if (a >= b) return null
        const raw = p.slice(a, b)
        const lead = raw.length - raw.trimStart().length
        const piece = raw.trim().replace(/^[.،,؛:]+|[.،,؛:]+$/g, '').trim()
        return piece && tokens(piece).length ? { si, piece, at: a + lead } : null
      }).filter(Boolean)
      const located = findInQuran(ws)
      let kind = 'free'
      let ids = []
      if (AYAH_DELIM.has(delim)) kind = 'ayah'
      else if (inOwn(ws) || maxRun(ws, wt, HS) >= QUOTED_RUN) kind = 'kept'
      else if (located) kind = 'ayah'
      else if (W >= OTHER_MIN && (ids = findInHadith(idx, ws, String(hadithId))).length) kind = 'hadith'
      else if (W >= OTHER_MIN && delim !== '(') kind = 'other'
      if (kind === 'free') continue
      for (const { si, piece } of pieces) {
        const r = res[si]
        if (kind === 'kept') r.kept.push(piece)
        else if (kind === 'ayah') r.ayah.push(ayahOf(piece, located))
        else if (kind === 'hadith') r.hadith.push({ ar: piece, ids })
        else r.other.push({ ar: piece, near: nearHadith(idx, tokens(piece).map((t) => t.w), String(hadithId)).slice(0, 5) })
      }
    }
    // the unquoted runs, sentence by sentence, between the quoted spans
    sents.forEach((s, si) => {
      const segs = []
      let cur = []
      for (const t of tokens(s.s)) {
        const at = s.start + t.start
        if (masked[at]) {
          if (cur.length) segs.push(cur)
          cur = []
        } else cur.push(t)
      }
      if (cur.length) segs.push(cur)
      for (const seg of segs) {
        const wt = weights(seg)
        let i = 0
        while (i < seg.length) {
          let L = 0
          while (i + L < seg.length && holdsRun(HS, seg.slice(i, i + L + 1).map((t) => t.w))) L++
          let a = i
          let b = i + L - 1
          while (a <= b && wt[a] === 0) a++
          while (b >= a && wt[b] === 0) b--
          const W = L ? wt.slice(i, i + L).reduce((x, y) => x + y, 0) : 0
          if (L && W >= UNQUOTED_RUN) {
            res[si].kept.push(s.s.slice(seg[a].start, seg[b].end))
            i += L
            continue
          }
          // an unquoted run of the Quran (three words to start, then as long as it stays in the Quran)
          let Q = 0
          if (i + 3 <= seg.length && findInQuran(seg.slice(i, i + 3).map((t) => t.w))) {
            Q = 3
            while (i + Q < seg.length && findInQuran(seg.slice(i, i + Q + 1).map((t) => t.w))) Q++
          }
          if (Q >= UNQUOTED_RUN) {
            const piece = s.s.slice(seg[i].start, seg[i + Q - 1].end)
            res[si].ayah.push(ayahOf(piece, findInQuran(seg.slice(i, i + Q).map((t) => t.w))))
            i += Q
            continue
          }
          if (i + WARN_RUN <= seg.length) {
            const others = idx.six.get(seg.slice(i, i + 6).map((t) => t.w).join(' ')) ?? []
            let R = 6
            while (others.length && i + R < seg.length && others.some((id) => idx.texts.get(id).s.includes(padded(seg.slice(i, i + R + 1).map((t) => t.w))))) R++
            if (others.length && R >= WARN_RUN && weights(seg.slice(i, i + R)).filter((x) => x).length >= WARN_RUN) {
              const piece = s.s.slice(seg[i].start, seg[i + R - 1].end)
              const w = `${R} words of HadeethEnc ${others.filter((id) => id !== String(hadithId)).slice(0, 3).join(', ')} unquoted: «${piece}»`
              res[si].warn.push(w)
              const run = padded(seg.slice(i, i + R).map((t) => t.w))
              const ids = others.filter((id) => id !== String(hadithId) && idx.texts.get(id).s.includes(run))
              if (ids.length) res[si].unquoted.push({ ar: piece, ids, warn: w })
              i += R
              continue
            }
          }
          i++
        }
      }
      // review 14: the hadith's words with the tense changed or a name between, outside what is kept or quoted already
      // (`ar`: from its first word to its last that is neither a name nor LIGHT, what `next` shows and sharh-fill's
      // @N1@ writes; `words`: [start, end) of each such word in the sentence, each to stand inside kept Arabic)
      const inside = (at, end) => [...res[si].kept, ...res[si].ayah.map((y) => y.ar)].some((k) => {
        for (let p = s.s.indexOf(k); p >= 0; p = s.s.indexOf(k, p + 1)) if (p <= at && end <= p + k.length) return true
        return false
      })
      for (const seg of segs)
        for (const [, , ws] of nearRuns(seg, HW)) {
          const words = ws.map((k) => [seg[k].start, seg[k].end]).filter(([at, end]) => !inside(at, end))
          if (words.length) res[si].near.push({ ar: s.s.slice(seg[ws[0]].start, seg[ws[ws.length - 1]].end), words })
        }
    })
    for (const [si, s] of sents.entries()) out.push({ ar: s.s, ...res[si] })
  }
  return out
}
// --- review 14: the hadith's own words with the tense changed or a name between ------------------------------------
/** The words that name the Prophet or a narrator, which an explainer puts between the hadith's words («أن النبي ﷺ احتجم
 *  وهو محرم» for «احتجم رسول الله ﷺ وهو محرم», 65634) or the hadith has between them; with the formulas, they are
 *  skipped on either side of a near run (never at its ends). */
const PERSON = new Set(['النبي', 'رسول', 'الرسول', 'لرسول', 'برسول', 'ورسول', 'صلي', 'عليه', 'وسلم', 'رضي', 'عنه', 'عنها', 'عنهما', 'عنهم', 'ابن', 'ابو', 'ابي', 'ام', 'بن', 'بنت', 'السلام', 'عز', 'وجل', 'تعالي'])
/** Short words that do not make a run on their own. */
const LIGHT = new Set(['في', 'من', 'علي', 'الي', 'عن', 'ما', 'لا', 'ان', 'او', 'ثم', 'قد', 'لم', 'لن', 'هو', 'هي', 'وهو', 'وهي', 'به', 'له', 'لها', 'فيه', 'فيها', 'الا', 'اذا', 'كان', 'كانت', 'يكن', 'كنا', 'كنت', 'كنتم', 'كنتما', 'كانوا', 'كانا', 'كانتا', 'كن', 'كونوا', 'يكون', 'تكون', 'نكون', 'اكون', 'يكونوا', 'يكونون', 'تكونون', 'و', 'ف', 'ب', 'ل', 'ك', 'هذا', 'هذه', 'ذلك', 'التي', 'الذي', 'قال', 'قالت'])
/** A word's skeleton for a change of tense or person: no leading و/ف, no article, no verb prefix, no long vowels
 *  (أدار and يدير → «در», 8383). Two letters at least, or none. */
export function skeleton(w) {
  let x = w
  if (/^[وف]/.test(x) && x.length > 3) x = x.slice(1)
  if (x.startsWith('ال') && x.length > 3) x = x.slice(2)
  if (/^[ايتن]/.test(x) && x.length > 3) x = x.slice(1)
  x = x.replace(/[اويء]/g, '')
  return x.length >= 2 ? x : ''
}
const light = (w) => LIGHT.has(w) || (/^[وف]/.test(w) && LIGHT.has(w.slice(1)))
const sameWord = (a, b) => a === b || conjunctionForms(a).includes(b)
const nearWord = (a, b) => {
  if (sameWord(a, b)) return 2
  const sa = skeleton(a)
  return sa && sa.length >= 2 && sa === skeleton(b) && !light(a) && !light(b) ? 1 : 0
}
/** NEAR_RUN: the words of the hadith a near run must match (exact or by skeleton), of which NEAR_FULL not light. */
export const NEAR_RUN = 3
export const NEAR_FULL = 2
/**
 * The near runs of the hadith's words in a sentence's tokens (review 14): runs that match the hadith's words in order
 * where a word may change its tense or person (one word by skeleton, the rest exact) or where the Prophet's or a
 * narrator's name (PERSON) stands between the words on either side; at least NEAR_RUN words matched, NEAR_FULL of them
 * not LIGHT, and something near about it (a skeleton match or a skipped name). A plain run of exact words is rule 5b's
 * (UNQUOTED_RUN). Returns [[a, b, words]]: token indexes, first and last matched, and those of the matched words that
 * are neither a name nor LIGHT (the words that must stand inside kept Arabic).
 */
const KIN = new Set(['بن', 'ابن', 'ابو', 'ابي', 'ابا', 'ام', 'بنت'])
/** Which of the words ws are a person's name: PERSON, or next to بن/أبو/أم…, or before «رضي» or «عليه السلام». */
/** The five prayers' names (a list of them is a list of names, 10622: «الظهر، والعصر، والمغرب، والعشاء، وفجر»). */
const PRAYERS = new Set(['الظهر', 'العصر', 'المغرب', 'العشاء', 'الفجر', 'فجر'])
export function nameMask(ws) {
  const m = nameMask0(ws)
  // rule 5c, refinement 1.3.1: «عبد» before a name is a part of it (عبد الله بن رواحة, 4505), and a prayer's name is a name
  for (let k = ws.length - 2; k >= 0; k--) if (!m[k] && /^و?عبد$/.test(ws[k]) && m[k + 1]) m[k] = true
  return m.map((x, k) => x || PRAYERS.has(ws[k]) || (/^[وف]/.test(ws[k]) && PRAYERS.has(ws[k].slice(1))))
}
function nameMask0(ws) {
  return ws.map((w, k) => PERSON.has(w) || (w === 'الله' && ['رسول', 'لرسول', 'برسول', 'ورسول', 'صلي', 'رضي'].includes(ws[k - 1])) || KIN.has(ws[k - 1]) || (KIN.has(ws[k + 1]) && !LIGHT.has(w)) || ws[k + 1] === 'رضي' || (ws[k + 1] === 'عليه' && ws[k + 2] === 'السلام'))
}
export function nearRuns(seg, H) {
  const out = []
  const sm = nameMask(seg.map((t) => t.w))
  const hm = nameMask(H)
  const P = (w, k, side = sm) => side[k]
  let i = 0
  while (i < seg.length) {
    let best = null
    if (!P(null, i))
      for (let j = 0; j < H.length; j++) {
        const m0 = nearWord(seg[i].w, H[j])
        if (!m0) continue
        let a = i
        let b = i
        const words = P(null, i) || light(seg[i].w) ? [] : [i]
        let jj = j + 1
        let ii = i + 1
        let n = P(null, i) ? 0 : 1
        let full = light(seg[i].w) || P(null, i) ? 0 : 1
        let fuzzy = m0 === 1 ? 1 : 0
        let skipped = 0
        while (ii < seg.length && jj < H.length) {
          const m = nearWord(seg[ii].w, H[jj])
          if (m && (m === 2 || fuzzy === 0)) {
            if (m === 1) fuzzy++
            if (!P(null, ii)) n++
            if (!light(seg[ii].w) && !P(null, ii)) (full++, words.push(ii))
            b = ii
            ii++
            jj++
            continue
          }
          // a name between, in the sentence or in the hadith (the formulas and the names alone)
          let si = ii
          while (si < seg.length && P(null, si) && si - ii < 6) si++
          let sj = jj
          while (sj < H.length && P(null, sj, hm) && sj - jj < 6) sj++
          if ((si > ii || sj > jj) && si < seg.length && sj < H.length && nearWord(seg[si].w, H[sj]) === 2) {
            skipped++
            ii = si
            jj = sj
            continue
          }
          break
        }
        if (full >= NEAR_FULL && ((skipped && n >= NEAR_RUN) || (fuzzy && n >= NEAR_RUN + 1)) && (!best || b - a > best[1] - best[0])) best = [a, b, words]
      }
    if (best) {
      out.push(best)
      i = best[1] + 1
    } else i++
  }
  return out
}
/** The longest run of the words ws found together in the hadith string HS, counted by weight. Decision 92 folds the
 *  conjunction on the first word of the quoted span only (i = 0). Review 5: folded at the start of a run inside the
 *  quote, three words were enough to pass another narration as the hadith's own words («…بي، فمن رآني في النوم فقد
 *  رآني» against «من رآني في المنام», 4192; «وفي رواية: …ثم يقومون فيصلون ولا يتوضئون», 8394; «خذ من كل حالم دينارًا»,
 *  64632). Inside the quote the words match as they are. */
export function maxRun(ws, wt, HS) {
  let best = 0
  for (let i = 0; i < ws.length; i++) {
    let L = 0
    const holds = (run) => (i === 0 ? holdsRun(HS, run) : HS.includes(padded(run)))
    while (i + L < ws.length && holds(ws.slice(i, i + L + 1))) L++
    best = Math.max(best, wt.slice(i, i + L).reduce((a, b) => a + b, 0))
  }
  return best
}
/** A quoted ayah: where it is, and whether it is a whole ayah (or whole ayat). */
function ayahOf(piece, located) {
  const ws = tokens(piece).map((t) => t.w)
  const loc = located ?? findInQuran(ws)
  if (!loc) return { ar: piece, located: false, whole: false }
  const q = { sura: loc.sura, aya: loc.aya, ...(loc.suraTo !== loc.sura ? { suraTo: loc.suraTo, ayaTo: loc.ayaTo } : loc.ayaTo !== loc.aya ? { ayaTo: loc.ayaTo } : {}) }
  return { ar: piece, located: true, ...q, whole: (ayahWords(q) ?? []).join(' ') === ws.join(' ') }
}
/** Are the Arabic letters of a declared part of an ayah (`translit`) the ayah's own: whole words of the ayat its reference
 *  names, byte for byte as data/processed/quran.jsonl writes them, marks included (decision 62, as partialQuotesOf in
 *  check.mjs reads it for the Muyassar; decision 76: the letters shown are the ayah's own)? */
function inAyah(q) {
  const range = ayahWords(q)
  const ws = tokens(q.translit).map((t) => t.w)
  if (!(range && ws.length && padded(range).includes(padded(ws)))) return false
  const text = ayahTexts(q)
  const edge = (i) => i < 0 || i >= text.length || !/[\p{L}\p{M}]/u.test(text[i])
  for (let at = text.indexOf(q.translit); at >= 0; at = text.indexOf(q.translit, at + 1)) if (edge(at - 1) && edge(at + q.translit.length)) return true
  return false
}
/** The text of the ayat a quote names, as data/processed/quran.jsonl writes it, one space between ayat. */
function ayahTexts(q) {
  const { ayat } = quranIndex()
  const s2 = q.suraTo ?? q.sura
  const a2 = q.ayaTo ?? q.aya
  const out = []
  for (let s = q.sura, a = q.aya, k = 0; k < 400 && (s < s2 || (s === s2 && a <= a2)); k++) {
    const x = ayat.get(`${s}:${a}`)
    if (!x) ((s += 1), (a = 1))
    else (out.push(x.text), (a += 1))
  }
  return out.join(' ')
}
/** The words of the ayat a quote names, from { sura, aya } to { suraTo, ayaTo } (null when there is none). */
function ayahWords(q) {
  const { ayat } = quranIndex()
  if (!(q?.sura > 0) || !(q?.aya > 0)) return null
  const s2 = q.suraTo ?? q.sura
  const a2 = q.ayaTo ?? q.aya
  let out = []
  for (let s = q.sura, a = q.aya, k = 0; k < 400 && (s < s2 || (s === s2 && a <= a2)); k++) {
    const x = ayat.get(`${s}:${a}`)
    if (!x) ((s += 1), (a = 1))
    else ((out = out.concat(x.ws)), (a += 1))
  }
  return out.length ? out : null
}
/** 6c (the independent review of 710d237d2): a declared part has DECLARED_MIN words or more (or two words that are half
 *  the ayah or more), DECLARED_MAX at most; the gloss's share of the translation is within GLOSS_RATIO of the part's
 *  share of the ayah, and it stands where the part stands (centres within GLOSS_SHIFT of the text's length). */
export const DECLARED_MIN = 3
export const DECLARED_MAX = 8
export const DECLARED_SHARE_MIN = 0.5
export const GLOSS_RATIO = [0.5, 2.2]
export const GLOSS_SHIFT = 0.2
/**
 * 6c: where the words of a declared part stand in the ayat it names, in order, with one word at most left out:
 * { st, end, skipped, n, N } (token indexes in the ayah, end exclusive; the word left out or null; the part's words and
 * the ayah's), the first such place, or null.
 */
export function declaredMatch(q) {
  const range = ayahWords(q)
  const ws = tokens(q?.ar ?? '').map((t) => t.w)
  if (!range || ws.length < 2) return null
  const same = (a, b) => a === b || conjunctionForms(a).includes(b) || conjunctionForms(b).includes(a)
  for (let st = 0; st < range.length; st++) {
    let j = st
    let skipped = null
    let k = 0
    while (k < ws.length && j < range.length) {
      if (same(ws[k], range[j])) (k++, j++)
      else if (skipped === null && k > 0) ((skipped = range[j]), j++)
      else break
    }
    if (k === ws.length) return { st, end: j, skipped, n: ws.length, N: range.length }
  }
  return null
}
/** 6c: are the words of a declared part the words of the ayat it names, in order, with one word at most left out? */
export const declaredInAyah = (q) => declaredMatch(q) !== null
/** The single Arabic words of a glossary (its terms and its sharh terms), normalised: a word a declared part may leave out. */
export function glossaryWords(gl) {
  const out = new Set()
  for (const t of [...Object.values(gl?.terms ?? {}), ...Object.values(gl?.sharh?.terms ?? {})])
    for (const f of [t?.ar, ...(t?.arForms ?? [])]) {
      const ws = tokens(f ?? '').map((x) => x.w)
      if (ws.length === 1) out.add(ws[0])
    }
  return out
}
/**
 * 6c, the review's tightening: the problems of a declared part `q` whose human translation of its ayah is `meaning`, as
 * messages ([] when it is sound): its size, the word it leaves out (الله or a glossary word), and whether its gloss
 * `q.text` covers it (whole words of the translation, a share of it near the part's share of the ayah, where it stands).
 */
export function declaredProblems(q, meaning, glWords = new Set()) {
  const m = declaredMatch(q)
  if (!m) return [`is not the words of ${refOf(q)} in order (one word at most left out)`]
  const out = []
  const covered = m.end - m.st
  if (m.n > DECLARED_MAX) out.push(`has ${m.n} words: a declared part is ${DECLARED_MAX} words at most`)
  if (m.n < DECLARED_MIN && !(m.n >= 2 && covered / m.N >= DECLARED_SHARE_MIN)) out.push(`has ${m.n} words: a declared part is ${DECLARED_MIN} words or more (or half the ayah)`)
  if (m.skipped !== null) {
    const base = conjunctionForms(m.skipped)
    if (!base.some((w) => w === 'الله' || glWords.has(w))) out.push(`leaves out «${m.skipped}», which is neither الله nor a glossary word`)
  }
  const text = typeof q.text === 'string' ? q.text.trim() : ''
  if (!text || !meaning) return out
  const lead = /^\s*(\d+\.\s*)?/.exec(meaning)[0].length
  const L = Math.max(1, meaning.length - lead)
  const word = (c) => c !== undefined && /[\p{L}\p{M}\p{N}‌‍]/u.test(c)
  const at = []
  for (let p = meaning.indexOf(text); p >= 0; p = meaning.indexOf(text, p + 1)) if (!word(meaning[p - 1]) && !word(meaning[p + text.length])) at.push(p)
  if (!at.length) return [...out, `its gloss «${text.slice(0, 40)}» is not whole words of the translation of ${refOf(q)}`]
  const ra = covered / m.N
  const rt = text.length / L
  if (rt / ra < GLOSS_RATIO[0] || rt / ra > GLOSS_RATIO[1]) out.push(`its gloss «${text.slice(0, 40)}» is ${(rt * 100).toFixed(0)}% of the translation for ${(ra * 100).toFixed(0)}% of the ayah: the gloss answers the part, no less and no more`)
  const ca = (m.st + m.end) / 2 / m.N
  const shift = Math.min(...at.map((p) => Math.abs((p - lead + text.length / 2) / L - ca)))
  if (shift > GLOSS_SHIFT) out.push(`its gloss «${text.slice(0, 40)}» does not stand in the translation where the part stands in ${refOf(q)}`)
  return out
}
const refOf = (q) => (q.ayaTo && (q.suraTo ?? q.sura) === q.sura ? `${q.sura}:${q.aya}-${q.ayaTo}` : q.suraTo ? `${q.sura}:${q.aya}-${q.suraTo}:${q.ayaTo}` : `${q.sura}:${q.aya}`)
export { refOf as ayahRef }

// --- what the row declares it keeps (decision 79) ---------------------------------------------------------------------
/**
 * Add a row's `keptMore` to the analysis A (per sentence: { ar, kept, … }). Returns { A, errors }: a new analysis in
 * which each accepted span is kept Arabic in the first sentence that has it (a span the checker found itself and that
 * lies inside it is dropped, and the sentence's kept spans are put in the order they stand). A span is accepted if it
 * stands in the sentence byte for byte and shares a word with `hadithText` or follows «قوله/لقوله/وقوله».
 */
export function applyKeptMore(A, keptMore, hadithText) {
  const errors = []
  if (keptMore == null) return { A, errors }
  if (!Array.isArray(keptMore)) return { A, errors: ['keptMore is a list of { ar, why }'] }
  const own = new Set(tokens(hadithText ?? '').map((t) => t.w))
  const HS = padded(tokens(hadithText ?? '').map((t) => t.w))
  const add = A.map(() => [])
  for (const e of keptMore) {
    const ar = typeof e?.ar === 'string' ? e.ar : ''
    const label = `keptMore «${ar.slice(0, 30)}»`
    if (!ar.trim() || ar !== ar.trim()) {
      errors.push(`${label}: an Arabic span with no outer spaces`)
      continue
    }
    if (!KEPT_WHY.includes(e.why)) {
      errors.push(`${label}: why is one of ${KEPT_WHY.join(' | ')}`)
      continue
    }
    const count = (s, x) => s.split(x).length - 1
    const si = A.findIndex((x, i) => count(x.ar, ar) > add[i].filter((y) => y.ar === ar).length)
    if (si < 0) {
      errors.push(`${label}: not in the Arabic sentences byte for byte`)
      continue
    }
    const ws = tokens(ar).map((t) => t.w)
    if (!ws.length) {
      errors.push(`${label}: no Arabic word`)
      continue
    }
    const at = A[si].ar.indexOf(ar)
    const before = tokens(A[si].ar.slice(0, at)).map((t) => t.w)
    const cited = CITE.has(before[before.length - 1])
    if (!cited && !ws.some((w) => own.has(w))) {
      errors.push(`${label}: shares no word with the hadith's text and does not follow «قوله/لقوله»`)
      continue
    }
    add[si].push({ ar, at })
  }
  const out = A.map((x, i) => {
    if (!add[i].length) return x
    const extra = add[i].map((y) => y.ar)
    const auto = x.kept.filter((k) => !extra.some((y) => y.includes(k)))
    const all = [...new Set([...auto, ...extra])]
    // a quoted span the row declares kept is no longer an "other" quote only when it is the hadith's own words with one
    // word added or changed («اقرأ يا ابن حضير» for «اقرأ ابن حضير»); any other quote (another hadith or report with no
    // number in our data, decision 37) is still to be named in otherQuotes, or the row left out
    const other = x.other.filter((o) => !(extra.some((y) => y.includes(o.ar)) && nearOwn(tokens(o.ar).map((t) => t.w), HS)))
    return { ...x, kept: all.sort((a, b) => x.ar.indexOf(a) - x.ar.indexOf(b)), other }
  })
  return { A: out, errors }
}
/**
 * An unquoted run of WARN_RUN words or more of another hadith, unabridged (analyse's `unquoted`), that the row keeps in
 * Arabic with its number (hadithQuotes { kind: "hadith", ar, source, hadith, url, unquoted: true }) is held to the
 * rule of a quoted one (decision 31; review 13: 66530, a fuller narration of the explained hadith, 4303, copied word for
 * word). An abridged one (66511) is not one run, so it cannot be named, and stays left out (decision 116).
 */
export function withUnquoted(A, hadithQuotes) {
  const hq = Array.isArray(hadithQuotes) ? hadithQuotes : []
  return A.map((x) => {
    const u = (x.unquoted ?? []).filter((y) => hq.some((q) => q?.unquoted === true && q.ar === y.ar))
    if (!u.length) return x
    return { ...x, hadith: [...x.hadith, ...u.map((y) => ({ ar: y.ar, ids: y.ids }))], warn: x.warn.filter((w) => !u.some((y) => y.warn === w)) }
  })
}
/** Are the words ws the hadith's own words (HS, padded) with one word added or one word changed? */
export function nearOwn(ws, HS) {
  if (ws.length < 3) return false
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (let j = 0; j < ws.length; j++) {
    const L = ws.slice(0, j)
    const R = ws.slice(j + 1)
    if (HS.includes(padded([...L, ...R]))) return true
    if (new RegExp(esc(` ${[...L, ''].join(' ')}`) + '\\S+' + esc(`${['', ...R].join(' ')} `)).test(HS)) return true
  }
  return false
}
/** The share of a row's Arabic words kept in Arabic (the hadith's words, declared or found, and other hadiths quoted). */
export function keptShare(A) {
  const n = (l) => l.reduce((k, s) => k + tokens(s).length, 0)
  const all = A.reduce((k, x) => k + tokens(x.ar).length, 0)
  const kept = A.reduce((k, x) => k + n(x.kept) + n(x.hadith.map((y) => y.ar)), 0)
  return all ? kept / all : 0
}

// --- the glossary --------------------------------------------------------------------------------------------------
/** The glossary's sharh terms as termOccurrences reads them, the longest Arabic first. */
export const sharhEntries = (gl) =>
  Object.entries(gl.sharh?.terms ?? {})
    .map(([key, t]) => ({ key, kind: 'term', forms: [t.ar, ...(t.arForms ?? [])], render: t.render, alt: t.forms ?? [] }))
    .sort((a, b) => Math.max(...b.forms.map((f) => normWord(f).length)) - Math.max(...a.forms.map((f) => normWord(f).length)))
const lc = (s) => s.toLocaleLowerCase()
const hasRendering = (tr, e) => [e.render, ...e.alt].some((r) => lc(tr).includes(lc(r)))
export function sharhTerms(ar, text, entries) {
  return termOccurrences(ar, entries).map((occ) => ({ keys: occ.map((e) => e.key), rendered: occ.filter((e) => hasRendering(text, e)).map((e) => e.key) }))
}
export const sharhGlossaryTerms = (ar, text, entries) => [...new Set(sharhTerms(ar, text, entries).flatMap((o) => o.rendered))].sort()

/** A text with each of the parts taken out (each replaced by a space). */
const without = (s, parts) => {
  let t = String(s ?? '')
  // the longest first: a kept span inside a longer one of another sentence («خير من الدنيا وما» in «من الجنة، خير من
  // الدنيا وما», 2967) would otherwise cut the longer one and leave its head as Arabic outside the kept Arabic
  for (const x of [...parts].sort((a, b) => String(b ?? '').length - String(a ?? '').length)) if (x) t = t.split(x).join(' ')
  return t
}
/** Does the text at s[at, at + len) stand inside quotation marks (or, with brackets: true, quotation marks or brackets)? */
function quotedAt(s, at, len, brackets = false) {
  const OPEN = brackets ? OPEN_B : OPEN_Q
  const CLOSE = brackets ? CLOSE_B : CLOSE_Q
  let a = at - 1
  let b = at + len
  while (a >= 0 && s[a] === ' ') a--
  while (b < s.length && /[\s.،,؛:]/.test(s[b]) && !CLOSE.includes(s[b])) b++
  return a >= 0 && OPEN.includes(s[a]) && b < s.length && CLOSE.includes(s[b])
}
/** How many times `piece` stands in `s` inside quotation marks (or, with brackets: true, quotation marks or brackets). */
export function quotedCount(s, piece, brackets = false) {
  let n = 0
  let at = s.indexOf(piece)
  while (at >= 0) {
    if (quotedAt(s, at, piece.length, brackets)) n++
    at = s.indexOf(piece, at + piece.length)
  }
  return n
}
/**
 * Where `piece` stands in the Arabic `s`, read as the checker reads words (no marks; one alef, ya, ha): each as it is
 * spelled in `s` ({ at, sub }), so a second occurrence with other marks is found too. Within words, as the byte search
 * was («مما لا يعنيه» holds «ما لا يعنيه», decision 116: 65255).
 */
function arabicOccurrences(s, piece) {
  const fold = (c) => normWord(c)
  const map = []
  let ns = ''
  for (let i = 0; i < s.length; i++) {
    const f = fold(s[i])
    if (!f) continue
    ns += f
    map.push(i)
  }
  const np = [...piece].map(fold).join('')
  const out = []
  if (!np) return out
  let p = ns.indexOf(np)
  while (p >= 0) {
    const at = map[p]
    let end = map[p + np.length - 1] + 1
    while (end < s.length && !fold(s[end])) end++
    out.push({ at, sub: s.slice(at, end) })
    p = ns.indexOf(np, p + np.length)
  }
  return out
}
/**
 * A kept span that stands twice in the Arabic sentence must stand twice, quoted, in its translation (decision 116: the
 * one occurrence of a repeated span was enough). `kept` is the sentence's kept spans, `ar` its Arabic, `t` its
 * translation. Each occurrence is kept as it is spelled there, so one spelled with other marks counts too.
 * - a span of QUOTED_RUN words or more: every occurrence (decision 114: each is the hadith's wording again);
 * - a shorter one: only an occurrence the commentator himself quotes again («سلوني», «آمين»); a word or two used again in
 *   his own words, unquoted («شحناء», «حتى»), is his speech.
 * A span inside a longer kept span of the sentence is counted outside that one. Returns the spans short:
 * [{ k, need, have }].
 */
export function keptShort(kept, ar, t) {
  const out = []
  for (const k of new Set(kept)) {
    const longer = kept.filter((y) => y !== k && y.length > k.length && y.includes(k))
    const strip = (s) => longer.reduce((u, y) => u.split(y).join('\u0000'), s)
    const A = strip(ar)
    const T = strip(t)
    const short = tokens(k).length < QUOTED_RUN
    const occ = arabicOccurrences(A, k).filter((o) => !short || quotedAt(A, o.at, o.sub.length, true))
    if (occ.length < 2) continue
    const by = new Map()
    for (const o of occ) by.set(o.sub, (by.get(o.sub) ?? 0) + 1)
    let have = 0
    for (const [sub, n] of by) have += Math.min(n, quotedCount(T, sub))
    if (have < occ.length) out.push({ k, need: occ.length, have })
  }
  return out
}
/** Is `piece` in `s` inside quotation marks (or, with brackets: true, quotation marks or brackets), byte for byte? */
export function quotedIn(s, piece, brackets = false) {
  let at = s.indexOf(piece)
  while (at >= 0) {
    if (quotedAt(s, at, piece.length, brackets)) return true
    at = s.indexOf(piece, at + 1)
  }
  return false
}

/** Does the word at [at, end) of the sentence s stand inside one of the spans (wherever each stands in s)? */
function keptAround(s, spans, at, end) {
  return spans.some((k) => {
    for (let p = s.indexOf(k); p >= 0; p = s.indexOf(k, p + 1)) if (p <= at && end <= p + k.length) return true
    return false
  })
}
/** The languages where rule 5c is an error (add-on 0072-add238 §2: Opus translates and reviews them; 1.3.1); elsewhere a
 *  warning, so the rows reviewed before review 14 are listed, not failed. */
export const NEAR_STRICT = new Set(['so', 'yo', 'am', 'ps', 'ml', 'ta', 'ha', 'ff', 'aa', 'ak', 'dag', 'ilp', 'kbd', 'ko', 'lg', 'ln', 'luy', 'mdh', 'mos', 'nqo', 'om', 'rn', 'yao'])
/** A text without the references a kept quote carries (HadeethEnc's number and link, an ayah's S:A): not our words. */
const noRefs = (s) => s.replace(/https?:\/\/\S+/g, ' ').replace(/HadeethEnc \d+/g, ' ').replace(/\[?\d{1,3}:\d{1,3}(-\d{1,3}(:\d{1,3})?)?\]?/g, ' ')

// --- the row -------------------------------------------------------------------------------------------------------
/** The errors and warnings of one row. ctx: { gl, ar(hadith) → Arabic row, scope: Map(hadith → fields) | null,
 *  meaning?(lang, q) → the human translation of an ayah in our data }. */
export async function checkSharhRow(row, lang, ctx) {
  const errors = []
  const warnings = []
  const where = `${lang} sharh ${row?.id}`
  const err = (m) => errors.push(`${where}: ${m}`)
  const m = /^(\d+):(sharh|benefits)$/.exec(row?.id ?? '')
  if (!m) return { errors: [`${where}: not a «<hadith>:sharh|benefits» id`], warnings }
  const [, hadith, field] = m
  if (row.hadith !== hadith || row.field !== field) err('hadith and field do not match the id')
  const a = ctx.ar(hadith)
  const src = arabicOf(a, field)
  if (!src) err(`no ${field} for this hadith in data/processed/hadith.jsonl`)
  else if (JSON.stringify(row.ar) !== JSON.stringify(src)) err('the Arabic is not the HadeethEnc row of data/processed/hadith.jsonl byte for byte')
  if (ctx.scope && !ctx.scope.get(hadith)?.includes(field)) err('not in the scope for this language (scripts/translate/sharh-scope.mjs): a human explanation, a weak hadith, or not shown by the app')
  if (a && (row.version !== a.version || row.url !== hadeethencUrl(hadith))) err(`version and url: HadeethEnc ${a.version}, ${hadeethencUrl(hadith)}`)
  const list = row.sentences
  if (!Array.isArray(list) || !list.every((s) => typeof s === 'string')) return { errors: [...errors, `${where}: no sentences`], warnings }
  const { sentences: arS, breaks } = sentencesOf(row.ar ?? '')
  // 2. structure
  if (list.length !== arS.length) err(`count_mismatch: ${list.length} for ${arS.length} Arabic sentences`)
  if (JSON.stringify(row.breaks) !== JSON.stringify(breaks)) err(`breaks should be ${JSON.stringify(breaks)}`)
  if (JSON.stringify(row.text) !== JSON.stringify(rebuildText(field, list, breaks))) err('text is not its sentences rebuilt by paragraph')
  const A0 = await analyse(row.ar ?? '', hadith, a?.hadeeth ?? null)
  const km = applyKeptMore(A0, row.keptMore, a?.hadeeth ?? null)
  for (const e of km.errors) err(e)
  const A = withUnquoted(km.A, row.hadithQuotes)
  const share = keptShare(A)
  if (share > KEPT_SHARE_MAX) err(`kept_share ${share.toFixed(2)}: more than half of the Arabic words stay in Arabic: leave the row out («الشرح يعيد الحديث بلفظه», decision 79)`)
  else if (share > 0.35) warnings.push(`${where}: ${(share * 100).toFixed(0)}% of the Arabic words are kept in Arabic`)
  const hq = Array.isArray(row.hadithQuotes) ? row.hadithQuotes : []
  const aq = Array.isArray(row.ayahQuotes) ? row.ayahQuotes : []
  const oq = Array.isArray(row.otherQuotes) ? row.otherQuotes : []
  // 6c. a part of an ayah the checker does not find (under its run threshold, or with a word left out: 3232 «قد جعل لكل شيء
  // قدراً» for 65:3 «قد جعل الله لكل شيء قدرا»), declared { ar, sura, aya, whole: false, declared: true, sourceKey, text }:
  // its Arabic kept in quotation marks, beside the part of the language's human translation it answers (the Sonnet
  // crossCheck, 22 Nov 2026). Tightened by the independent review of 710d237d2 (declaredProblems): DECLARED_MIN to
  // DECLARED_MAX words, the word left out only الله or a glossary word, the gloss covering the part (its share of the
  // translation near the part's share of the ayah, where the part stands), one declared part a sentence (a warning beyond)
  const declared = aq.filter((q) => q?.declared === true && !q.whole && typeof q.ar === 'string' && q.ar.trim())
  const declaredAr = declared.map((q) => q.ar)
  const glWords = glossaryWords(ctx.gl)
  const humanTexts = aq.filter((q) => (q.whole || q.declared === true) && typeof q.text === 'string').map((q) => q.text)
  const translits = aq.filter((q) => !q.whole && typeof q.translit === 'string').map((q) => q.translit)
  // 5c. what the row declares is not the hadith's words though near them (review 14): { ar, why }, in a sentence
  const no = row.notOwn ?? []
  const notOwnAt = A.map(() => [])
  if (!Array.isArray(no)) err('notOwn is a list of { ar, why }')
  else
    for (const e of no) {
      const si = typeof e?.ar === 'string' && e.ar.trim() ? A.findIndex((x) => x.ar.includes(e.ar)) : -1
      if (si < 0 || typeof e.why !== 'string' || !e.why.trim()) err(`notOwn «${String(e?.ar).slice(0, 30)}»: an Arabic span of a sentence byte for byte, with why`)
      else if (!A[si].near.some((y) => y.words.some(([at, end]) => keptAround(A[si].ar, [e.ar], at, end)))) err(`notOwn «${e.ar.slice(0, 30)}»: the checker does not ask for it`)
      else notOwnAt[si].push(e.ar)
    }
  const notOwnHere = (i) => notOwnAt[i] ?? []
  // 5. the hadith's own words, kept
  const kept = A.flatMap((x) => x.kept)
  if (JSON.stringify(row.keptArabic ?? []) !== JSON.stringify(kept)) err(`keptArabic should be ${JSON.stringify(kept)}`)
  const n = Math.min(list.length, A.length)
  const [rlo, rhi] = CJK.has(lang) ? [1 / 6, 2] : [1 / 3, 3]
  for (let i = 0; i < n; i++) {
    const t = list[i].trim()
    const x = A[i]
    if (!t) {
      err(`empty_sentence: ${i + 1}`)
      continue
    }
    for (const k of x.kept) if (!quotedIn(t, k)) err(`sentence ${i + 1}: the hadith's own words «${k.slice(0, 50)}» are not kept in Arabic, byte for byte, inside quotation marks`)
    for (const y of keptShort(x.kept, x.ar, t)) err(`sentence ${i + 1}: the hadith's own words «${y.k.slice(0, 50)}» stand ${y.need} times in the Arabic and ${y.have} time(s) in Arabic inside quotation marks in the translation: keep each (decision 116)`)
    // 6. ayat
    for (const y of x.ayah) {
      const q = aq.find((q) => q.ar === y.ar)
      if (!q) {
        err(`sentence ${i + 1}: the quoted ayah «${y.ar.slice(0, 40)}»${y.located ? ` (${refOf(y)})` : ''} has no ayahQuotes entry`)
        continue
      }
      const range = ayahWords(q)
      const ws = tokens(y.ar).map((t) => t.w)
      if (!range) err(`sentence ${i + 1}: ayahQuotes «${y.ar.slice(0, 30)}» names no ayah of the Mushaf ({ sura, aya[, suraTo, ayaTo] })`)
      else if (!padded(range).includes(padded(ws))) {
        if (y.located) err(`sentence ${i + 1}: «${y.ar.slice(0, 30)}» is not in ${refOf(q)} (it is in ${refOf(y)})`)
        else warnings.push(`${where}: sentence ${i + 1}: «${y.ar.slice(0, 30)}» is not found word for word in ${refOf(q)}: the reviewer checks the reference`)
      } else if (Boolean(q.whole) !== (range.join(' ') === ws.join(' '))) err(`sentence ${i + 1}: ${refOf(q)} is quoted ${q.whole ? 'in part: give its transliteration (decision 48)' : 'whole: give its human translation'}`)
      if (!t.includes(refOf(q))) err(`sentence ${i + 1}: no reference ${refOf(q)} for the quoted ayah`)
      if (q.whole) {
        if (!q.text || !q.sourceKey || !t.includes(q.text)) err(`sentence ${i + 1}: the human translation of ${refOf(q)} is not in the sentence verbatim`)
        else if (!(ctx.meaning ?? humanMeaning)(lang, { kind: 'ayah', sura: q.sura, aya: q.aya, sourceKey: q.sourceKey }).includes(q.text)) err(`sentence ${i + 1}: «${q.text.slice(0, 40)}» is not in ${q.sourceKey} ${q.sura}:${q.aya} in our data`)
      } else if (!q.translit || !quotedIn(t, q.translit, true)) err(`sentence ${i + 1}: the part of ${refOf(q)} is not given by its transliteration in brackets or quotation marks`)
    }
    // 6b. an ayah the explained hadith itself quotes, kept in Arabic as its words (3506: 4:1, 59:18), may carry its human
    // translation beside the kept Arabic (the Sonnet crossCheck, 22 Nov 2026): ayahQuotes { ar: the kept span byte for
    // byte, sura, aya, whole: true, kept: true, sourceKey, text }, the whole ayah, its reference and the text verbatim, the text
    // the WHOLE of the language's human translation of the ayah, not a piece of it (the review of 710d237d2)
    for (const q of aq.filter((q) => q?.kept === true && x.kept.includes(q.ar))) {
      const range = ayahWords(q)
      if (!q.whole || !range || range.join(' ') !== tokens(q.ar).map((t) => t.w).join(' ')) err(`sentence ${i + 1}: the kept ayah «${String(q.ar).slice(0, 30)}» is not ${refOf(q)} whole`)
      if (!t.includes(refOf(q))) err(`sentence ${i + 1}: no reference ${refOf(q)} for the kept ayah`)
      if (!q.text || !q.sourceKey || !t.includes(q.text)) err(`sentence ${i + 1}: the human translation of ${refOf(q)} is not in the sentence verbatim`)
      else if ((ctx.meaning ?? humanMeaning)(lang, { kind: 'ayah', sura: q.sura, aya: q.aya, sourceKey: q.sourceKey }) !== q.text) err(`sentence ${i + 1}: «${q.text.slice(0, 40)}» is not the whole of ${q.sourceKey} ${q.sura}:${q.aya} in our data (the kept ayah is whole: so is its translation)`)
    }
    const declaredHere = declared.filter((q) => x.ar.includes(q.ar) && !x.ayah.some((y) => y.ar === q.ar))
    // the review of 710d237d2: one declared part a sentence; more are shown to the reviewer
    if (declaredHere.length > 1) warnings.push(`${where}: sentence ${i + 1}: ${declaredHere.length} declared parts of ayat in one sentence (rule 6c): the reviewer reads each`)
    for (const q of declaredHere) {
      const meaning = q.sourceKey ? (ctx.meaning ?? humanMeaning)(lang, { kind: 'ayah', sura: q.sura, aya: q.aya, sourceKey: q.sourceKey }) : ''
      for (const p of declaredProblems(q, meaning, glWords)) err(`sentence ${i + 1}: the declared part «${q.ar.slice(0, 30)}» ${p}`)
      if (!quotedIn(t, q.ar)) err(`sentence ${i + 1}: the declared part of ${refOf(q)} is not kept in Arabic, byte for byte, inside quotation marks`)
      if (!t.includes(refOf(q))) err(`sentence ${i + 1}: no reference ${refOf(q)} for the declared part`)
      if (!q.text || !q.sourceKey || !t.includes(q.text)) err(`sentence ${i + 1}: the human translation of the part of ${refOf(q)} is not in the sentence verbatim`)
      else if (!meaning.includes(q.text)) err(`sentence ${i + 1}: «${q.text.slice(0, 40)}» is not in ${q.sourceKey} ${q.sura}:${q.aya} in our data`)
    }
    // 7. another hadith, and the other quotes
    for (const y of x.hadith) {
      const q = hq.find((q) => q.ar === y.ar)
      if (!q) err(`sentence ${i + 1}: «${y.ar.slice(0, 40)}» is the text of HadeethEnc ${y.ids.join(' or ')}: keep it in Arabic with its reference (hadithQuotes)`)
      else {
        if (q.kind !== 'hadith' || q.source !== 'HadeethEnc' || !y.ids.includes(String(q.hadith))) err(`sentence ${i + 1}: hadithQuotes for «${y.ar.slice(0, 30)}» is { kind: "hadith", source: "HadeethEnc", hadith: ${y.ids.join(' | ')}, url }`)
        if (!quotedIn(t, q.ar)) err(`sentence ${i + 1}: the quoted hadith is not kept in Arabic, byte for byte, inside quotation marks`)
        if (q.url !== hadeethencUrl(q.hadith) || !t.includes(q.url) || !t.includes(`HadeethEnc ${q.hadith}`)) err(`sentence ${i + 1}: the quoted hadith carries no «HadeethEnc ${q.hadith}» and ${hadeethencUrl(q.hadith)}`)
      }
    }
    for (const y of x.other) {
      const q = oq.find((q) => q.ar === y.ar)
      if (!q || !OTHER_KINDS.includes(q.kind) || typeof q.why !== 'string' || !q.why.trim())
        err(`sentence ${i + 1}: the quote «${y.ar.slice(0, 40)}» is not the explained hadith, an ayah or a hadith in our data: name what it is in otherQuotes ({ ar, kind: ${OTHER_KINDS.join(' | ')}, why }); a hadith or a Companion's report with no number in our data leaves the row out (decision 37)`)
    }
    for (const w of x.warn) warnings.push(`${where}: sentence ${i + 1}: ${w}`)
    // 5c. review 14: the hadith's words with the tense changed or a name between, each word inside kept Arabic
    for (const y of x.near) {
      const out = y.words.filter(([at, end]) => !keptAround(x.ar, [...x.kept, ...notOwnHere(i)], at, end))
      if (!out.length) continue
      const msg = `sentence ${i + 1}: «${y.ar.slice(0, 50)}» is the hadith's own words with the tense changed or a name between (review 14, decision 114): keep «${out.map(([a, b]) => x.ar.slice(a, b)).join('», «')}» in Arabic by keptMore ({ ar, why: "sentence" }), or name the span in notOwn ({ ar, why }) if it is not the hadith's words`
      if (NEAR_STRICT.has(lang)) err(msg)
      else warnings.push(`${where}: ${msg}`)
    }
    // 2. length, the kept Arabic and the human quotes aside (decisions-1.3 #47)
    const humanHere = humanTexts.some((h) => t.includes(h))
    if (!humanHere) {
      const arOut = without(x.ar, [...x.kept, ...x.ayah.map((y) => y.ar), ...x.hadith.map((y) => y.ar)]).replace(/\s+/g, ' ').trim()
      const trOut = noRefs(without(t, [...x.kept, ...x.hadith.map((y) => y.ar), ...translits])).replace(/\s+/g, ' ').trim()
      if (arOut.length >= 12 && (trOut.length > rhi * arOut.length || trOut.length < rlo * arOut.length)) err(`length_ratio: sentence ${i + 1} (${trOut.length} for ${arOut.length})`)
    }
  }
  for (const q of aq) if (!A.some((x) => x.ayah.some((y) => y.ar === q.ar) || (q?.kept === true && x.kept.includes(q.ar)) || (q?.declared === true && !q.whole && x.ar.includes(q.ar)))) err(`ayahQuotes names «${String(q.ar).slice(0, 30)}», which the Arabic does not quote`)
  for (const q of hq) if (!A.some((x) => x.hadith.some((y) => y.ar === q.ar))) err(`hadithQuotes names «${String(q.ar).slice(0, 30)}», which is not another hadith quoted here`)
  for (const q of oq) if (!A.some((x) => x.other.some((y) => y.ar === q.ar))) err(`otherQuotes names «${String(q.ar).slice(0, 30)}», which the checker does not ask for`)
  // the whole
  const keptAll = [...kept, ...hq.map((q) => q.ar), ...declaredAr]
  const textAll = list.map((s) => s.trim()).join(' ')
  const arAll = sentencesOf(row.ar ?? '').sentences.join(' ')
  const [lo, hi] = SHARH_RATIO[lang] ?? RATIO_DEFAULT
  const ratio = noRefs(without(textAll, keptAll)).length / Math.max(1, without(arAll, keptAll).length)
  if (!humanTexts.length && (ratio < lo || ratio > hi)) err(`length ratio ${ratio.toFixed(2)} outside ${lo}–${hi}`)
  // 3. script
  const allowedLatin = new Set([...Object.values(ctx.gl.terms ?? {}), ...Object.values(ctx.gl.sharh?.terms ?? {})].flatMap((t) => [t.render, ...(t.forms ?? [])]).flatMap((r) => String(r).match(/[A-Za-zÀ-ɏ]+/g) ?? []))
  const ours = without(textAll, [...keptAll, ...humanTexts, ...translits]).replace(/https?:\/\/\S+/g, ' ').replace(/HadeethEnc \d+/g, ' ').replace(/ﷺ/g, ' ')
  const letters = (ours.match(/\p{L}/gu) ?? []).length || 1
  if (NON_LATIN.has(lang)) {
    const re = SCRIPT[lang]
    if (re && (ours.match(re) ?? []).length / letters < 0.8) err(`not_target_language: under 80% ${lang} script`)
    const bad = (ours.match(/[A-Za-zÀ-ɏ]+/g) ?? []).filter((w) => !allowedLatin.has(w))
    if (bad.length) err(`Latin letters in ${lang}: ${bad.slice(0, 5).join(' ')}`)
  } else if ((ours.match(/\p{Script=Latin}/gu) ?? []).length / letters < 0.8) err('not_target_language: under 80% Latin script')
  if (!ARABIC_SCRIPT_LANGS.has(lang)) {
    const glossArabic = [...Object.values(ctx.gl.sharh?.terms ?? {})].flatMap((t) => [t.render, ...(t.forms ?? [])]).filter((r) => /\p{Script=Arabic}/u.test(r))
    if (/[ء-ي]/.test(without(ours, glossArabic))) err('Arabic letters outside the kept Arabic: an untranslated part, or a quote the checker does not ask to keep')
  }
  if (lang !== 'ja' && lang !== 'zh' && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(ours)) err('wrong_script')
  for (let i = 0; i < n; i++) {
    // decision 78: in a language not written in Latin letters, the letters of a part of an ayah declared in ayahQuotes
    // (decision 62), when they stand in that ayah's words, are not a carried-over sentence
    const ayahLetters = NON_LATIN.has(lang) ? aq.filter((q) => !q.whole && typeof q.translit === 'string' && /[ء-ي]/.test(q.translit) && inAyah(q)).map((q) => q.translit) : []
    const xs = tokens(without(A[i].ar, [...A[i].kept, ...A[i].hadith.map((y) => y.ar), ...declaredAr])).map((t) => t.w)
    const ts = padded(tokens(without(list[i], [...A[i].kept, ...A[i].hadith.map((y) => y.ar), ...ayahLetters, ...declaredAr])).map((t) => t.w))
    for (let k = 0; k + 4 <= xs.length; k++)
      if (ts.includes(padded(xs.slice(k, k + 4)))) {
        err(`sentence ${i + 1}: four words of the Arabic carried over untranslated outside the kept Arabic: «${xs.slice(k, k + 4).join(' ')}»`)
        break
      }
  }
  // 4. the glossary
  const entries = sharhEntries(ctx.gl)
  if (!entries.length) err(`the glossary of ${lang} has no sharh section`)
  const notTranslated = [...kept, ...A.flatMap((x) => [...x.ayah.map((y) => y.ar), ...x.hadith.map((y) => y.ar)]), ...declaredAr]
  const arOut = without(arS.join(' '), notTranslated)
  const textOut = without(textAll, [...keptAll, ...humanTexts])
  const exc = row.termExceptions ?? {}
  const found = sharhTerms(arOut, textOut, entries)
  for (const o of found)
    if (!o.rendered.length && !o.keys.some((k) => typeof exc[k] === 'string' && exc[k].trim()))
      err(`«${ctx.gl.sharh.terms[o.keys[0]].ar}» is not rendered by the glossary's «${o.keys.map((k) => ctx.gl.sharh.terms[k].render).join('» or «')}» (${o.keys.join(', ')}); or name it in termExceptions with the reason`)
  for (const k of Object.keys(exc)) if (!found.some((o) => o.keys.includes(k))) err(`termExceptions names ${k}, which the Arabic does not have`)
  const want = sharhGlossaryTerms(arOut, textOut, entries)
  if (JSON.stringify([...(row.glossaryTerms ?? [])].sort()) !== JSON.stringify(want)) err(`glossaryTerms should be ${JSON.stringify(want)}`)
  // 8. the rest
  // our words only: the kept Arabic is the source's bytes («فجعلت تخذف!!», 3080), not ours to change
  if ([...list.map((s) => without(withoutHumanQuotes(s, humanTexts), keptAll)), ...(row.backSentences ?? []).map((s) => without(withoutHumanQuotes(String(s), humanTexts), keptAll))].some((s) => /[!¡！]/.test(s))) err('an exclamation mark')
  if (!Array.isArray(row.backSentences) || row.backSentences.length !== list.length || row.backSentences.some((s) => typeof s !== 'string' || !s.trim())) err('backSentences: one English back-translation per sentence')
  else if (row.backTranslation !== row.backSentences.map((s) => s.trim()).join(' ')) err('backTranslation is not its backSentences joined')
  else if (/[ء-ي]/.test(without(row.backTranslation, keptAll).replace(/ﷺ/g, ''))) err('the back-translation has Arabic letters other than the kept Arabic (it is English)')
  if (row.mark !== 'machine' || row.label !== 'ترجمة آلية') err('not marked machine «ترجمة آلية»')
  if (row.status === 'draft' ? row.reviewer !== null : row.status === 'reviewed' ? !row.reviewer : true) err(`status ${row.status} with reviewer ${row.reviewer}`)
  return { errors, warnings }
}

/** The context from our data for a language: the Arabic rows, the glossary, the scope. */
export async function sharhContext(lang) {
  const { ar } = await hadithRows()
  const s = await scopeOf(lang)
  return { gl: glossaryOf(lang), ar: (id) => ar.get(String(id)) ?? null, scope: new Map(s.items.map((it) => [it.id, it.fields])), items: s.items }
}

/** Check data/method2/sharh/<lang>.json for each language that has one. */
export async function checkSharh({ quiet = false, only = null, dir = P(SHARH_DIR) } = {}) {
  const errors = []
  const warnings = []
  const stats = {}
  for (const lang of (await sharhLangs()).filter((l) => !only || only.includes(l))) {
    const f = path.join(dir, `${lang}.json`)
    if (!fs.existsSync(f)) continue
    const d = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (d.lang !== lang || d.set !== 'sharh') errors.push(`${lang} sharh: file header`)
    const ctx = await sharhContext(lang)
    const seen = new Set()
    let last = [0, 0]
    for (const row of d.rows) {
      if (seen.has(row.id)) errors.push(`${lang} sharh: duplicate ${row.id}`)
      seen.add(row.id)
      const at = [Number(row.hadith), row.field === 'sharh' ? 0 : 1]
      if (at[0] < last[0] || (at[0] === last[0] && at[1] <= last[1])) errors.push(`${lang} sharh ${row.id}: not in order (hadith, then sharh before benefits)`)
      last = at
      const r = await checkSharhRow(row, lang, ctx)
      errors.push(...r.errors)
      warnings.push(...r.warnings)
    }
    for (const x of d.left ?? []) {
      if (seen.has(x.id)) errors.push(`${lang} sharh ${x.id}: both a row and left out`)
      const h = String(x.id).split(':')[0]
      if (!ctx.scope.has(h)) errors.push(`${lang} sharh ${x.id}: left out but not in scope`)
      if (typeof x.reason !== 'string' || !x.reason.trim()) errors.push(`${lang} sharh ${x.id}: left out with no reason`)
    }
    stats[lang] = { rows: d.rows.length, left: (d.left ?? []).length, planned: ctx.items.reduce((k, it) => k + it.fields.length, 0) }
  }
  if (!quiet) {
    for (const e of errors.slice(0, 60)) console.log('ERROR', e)
    if (errors.length > 60) console.log(`… and ${errors.length - 60} more`)
    for (const w of warnings.slice(0, 20)) console.log('warning', w)
    console.log(errors.length ? `sharh: ${errors.length} errors` : `sharh ok: ${Object.entries(stats).map(([l, s]) => `${l} ${s.rows}/${s.planned}${s.left ? ` (${s.left} left)` : ''}`).join(', ') || 'no file yet'}${warnings.length ? ` (${warnings.length} warnings)` : ''}`)
  }
  return { errors, warnings, stats }
}
