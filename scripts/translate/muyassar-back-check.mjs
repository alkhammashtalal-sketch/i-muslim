#!/usr/bin/env node
// Decisions 66, 198 (a), 221 (ج) and 223 (هـ): the back-translation of a human quote in the Muyassar of method 2.
//   - A whole-ayah quote (a humanQuotes entry of kind 'ayah' with no `span`) has for its back Sahih International's English of that
//     ayah, word for word, labelled as Sahih («[S:A, in the Sahih International translation]», decisions 66 and 68). A whole ayah
//     quoted in a changed order is still whole (223 (أ)).
//   - A partial quote (`span`) has for its back English of the human translator's own words, labelled as his (Jalandhry, Nasr,
//     Basmeih, Rowwad, Gummi …), never Sahih's: cutting a human translation is not allowed, and the back is not shown (198 (a)).
// The back field is internal (the published files carry no back); the check only reports. It stands alone, outside check.mjs.
//
//   node scripts/translate/muyassar-back-check.mjs [--json <file>] [lang …]     (exit 1 when a fault is found)
//
// How a back is read. A label is a bracket or parenthesis that holds the ayah's reference («[2:22, translation of the meaning, Nasr]»,
// «(Surah al-Inshiqaq 84:21)»; Sahih's own text holds no digits, so its «[all]» brackets are never labels). Its group is the back text
// from the previous label (or the start) to it. Words are compared lower-cased, punctuation and quote marks set aside.
//   Whole fault: no group for the ayah is labelled Sahih and ends with Sahih's words of that ayah ('no label', 'Sahih's text, not
//   labelled Sahih', 'labelled Sahih, not Sahih's text', 'neither Sahih's text nor labelled Sahih').
//   Partial fault: a group of an ayah quoted only in part is labelled Sahih ('labelled Sahih'); or a quoted stretch of the back
//   («“…”», «"…"», «[…] (… S:A)», or the words just before a label with no quote marks) of SAHIH_MIN_WORDS words or more is a run of
//   Sahih's words of an ayah quoted in part in the row ('Sahih's text'). A stretch that is that ayah's whole Sahih text, for an
//   ayah the row also quotes whole, is the whole quote's back and no fault.
import fs from 'node:fs'
import { humanMeaning, MUYASSAR_DIR } from './check.mjs'
import { P } from './sources.mjs'

/** A shorter run of Sahih's words is a coincidence of plain English («while you know»), not a copy. */
export const SAHIH_MIN_WORDS = 4
export const SAHIH_LABEL = /Sahih International/i
/** The label the decision-66 back carries. */
export const sahihLabel = (ref) => `[${ref}, in the Sahih International translation]`

const LABEL_RE = /\[[^[\]]*?\b(\d{1,3}):(\d{1,3})\b[^[\]]*\]|\([^()]*?\b(\d{1,3}):(\d{1,3})\b[^()]*\)/g

/** English words, lower-cased; curly apostrophes as straight; quote marks, dashes and brackets set aside. */
export const wordSpans = (s) =>
  [...String(s ?? '').toLowerCase().replace(/[’‘ʼ`]/g, "'").matchAll(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu)].map((m) => ({ w: m[0], start: m.index, end: m.index + m[0].length }))
export const enWords = (s) => wordSpans(s).map((x) => x.w)

/** Where `needle` (words) starts inside `hay` (words), or -1. */
export function indexOfWords(hay, needle) {
  if (!needle.length || needle.length > hay.length) return -1
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer
    return i
  }
  return -1
}
export const endsWithWords = (hay, needle) => needle.length > 0 && needle.length <= hay.length && needle.every((w, j) => hay[hay.length - needle.length + j] === w)

/** The labels of a back, each with its group: { ref, text, start, end, segStart, sahih }. */
export function labelsOf(back) {
  const out = []
  let prev = 0
  for (const m of String(back ?? '').matchAll(LABEL_RE)) {
    const ref = m[1] ? `${m[1]}:${m[2]}` : `${m[3]}:${m[4]}`
    out.push({ ref, text: m[0], start: m.index, end: m.index + m[0].length, segStart: prev, sahih: SAHIH_LABEL.test(m[0]), paren: m[0].startsWith('(') })
    prev = m.index + m[0].length
  }
  return out
}
export const groupText = (back, l) => back.slice(l.segStart, l.start)

/** The quoted stretches of a back: «“…”», «"…"», «[…]» before a parenthesised label; each { text, start, end }. */
export function quotedStretches(back) {
  const out = []
  const b = String(back ?? '')
  for (const re of [/“([^“”]+)”/g, /"([^"]+)"/g]) for (const m of b.matchAll(re)) out.push({ text: m[1], start: m.index, end: m.index + m[0].length })
  for (const m of b.matchAll(/\[([^[\]]+)\]\s*(?=\([^()]*\d{1,3}:\d{1,3}[^()]*\))/g)) out.push({ text: m[1], start: m.index, end: m.index + m[0].length })
  return out
}

/** The words just before an unquoted label: the longest tail of its group that is a run of `sahihW`. */
function sahihTail(groupW, sahihW) {
  let n = 0
  for (let k = 1; k <= groupW.length; k++) {
    if (indexOfWords(sahihW, groupW.slice(groupW.length - k)) < 0) break
    n = k
  }
  return n
}

export const sahihOfData = (ref) => {
  const [sura, aya] = ref.split(':').map(Number)
  return humanMeaning('en', { kind: 'ayah', sourceKey: 'sahih_international', sura, aya })
}

/** The faults of one row. `sahihOf(ref)` gives Sahih International's text of an ayah. */
export function checkBackRow(row, sahihOf = sahihOfData) {
  const back = String(row?.backTranslation ?? '')
  const quotes = (row?.humanQuotes ?? []).filter((q) => q && q.kind === 'ayah' && q.ref)
  const whole = []
  const partial = []
  if (!quotes.length) return { whole, partial }
  const labels = labelsOf(back)
  const wholeRefs = new Set(quotes.filter((q) => !q.span).map((q) => q.ref))
  const partRefs = new Set(quotes.filter((q) => q.span).map((q) => q.ref))
  const wholeGroups = new Set()
  for (const ref of wholeRefs) {
    const sahihW = enWords(sahihOf(ref))
    const groups = labels.filter((l) => l.ref === ref)
    const good = groups.find((l) => l.sahih && sahihW.length && endsWithWords(enWords(groupText(back, l)), sahihW))
    if (good) {
      wholeGroups.add(good)
      continue
    }
    const q = quotes.find((x) => x.ref === ref && !x.span)
    const textOk = groups.find((l) => sahihW.length && endsWithWords(enWords(groupText(back, l)), sahihW))
    const reason = !groups.length ? 'no label' : textOk ? 'Sahih\'s text, not labelled Sahih' : groups.some((l) => l.sahih) ? "labelled Sahih, not Sahih's text" : "neither Sahih's text nor labelled Sahih"
    const g = textOk ?? groups.find((l) => l.sahih) ?? groups[0]
    whole.push({ id: row.id, ref, reason, quote: q.text, label: g?.text ?? '', back: g ? back.slice(Math.max(g.segStart, g.start - 400), g.end).trim() : '' })
  }
  const seen = new Set()
  for (const l of labels) {
    if (!partRefs.has(l.ref) || !l.sahih || wholeGroups.has(l)) continue
    // an ayah quoted whole and in part: a Sahih group that is not the whole quote's back belongs to the part
    seen.add(`${l.start}`)
    partial.push({ id: row.id, ref: l.ref, reason: 'labelled Sahih', label: l.text, at: l.start, back: back.slice(Math.max(l.segStart, l.start - 400), l.end).trim() })
  }
  // Sahih's words copied as the back of a part: quoted stretches, and the tail before an unquoted label
  const stretches = quotedStretches(back)
  for (const l of labels) {
    if (!partRefs.has(l.ref) || l.sahih || l.paren) continue
    if (stretches.some((s) => s.start >= l.segStart && s.end <= l.start)) continue
    const spans = wordSpans(groupText(back, l))
    const n = sahihTail(spans.map((x) => x.w), enWords(sahihOf(l.ref)))
    if (n < SAHIH_MIN_WORDS) continue
    const st = l.segStart + spans[spans.length - n].start
    const en = l.segStart + spans[spans.length - 1].end
    stretches.push({ text: back.slice(st, en), start: st, end: en, tail: true })
  }
  for (const s of stretches) {
    const sw = enWords(s.text)
    if (sw.length < SAHIH_MIN_WORDS) continue
    // the label of the stretch's group: its own ayah is tried first
    const lab = labels.find((l) => l.start >= s.end - 1 && l.segStart <= s.start)
    if (lab && (seen.has(`${lab.start}`) || wholeGroups.has(lab))) continue // counted as labelled Sahih, or a whole quote's back
    const order = lab && partRefs.has(lab.ref) ? [lab.ref, ...[...partRefs].filter((r) => r !== lab.ref)] : [...partRefs]
    for (const ref of order) {
      const sahihW = enWords(sahihOf(ref))
      if (indexOfWords(sahihW, sw) < 0) continue
      if (wholeRefs.has(ref) && sw.length === sahihW.length) continue // the whole quote's own back
      // `ref` is the quote's (its label's); `sahihRef` the ayah whose Sahih text the stretch is, when another
      partial.push({ id: row.id, ref: lab && partRefs.has(lab.ref) ? lab.ref : ref, ...(lab && lab.ref !== ref ? { sahihRef: ref } : {}), reason: "Sahih's text", stretch: s.text.trim(), words: sw.length, label: lab?.text ?? '', at: s.start })
      break
    }
  }
  return { whole, partial }
}

/** The rows of a language's file, or [] when it has none. */
export function rowsOfLang(lang, dir = P(MUYASSAR_DIR)) {
  const f = `${dir}/${lang}.json`
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).rows ?? [] : []
}

export function checkBackLang(lang, { rows = rowsOfLang(lang), sahihOf = sahihOfData } = {}) {
  const res = { lang, rows: rows.length, wholeQuotes: 0, partQuotes: 0, whole: [], partial: [] }
  for (const r of rows) {
    for (const q of r.humanQuotes ?? []) if (q?.kind === 'ayah') q.span ? res.partQuotes++ : res.wholeQuotes++
    const { whole, partial } = checkBackRow(r, sahihOf)
    res.whole.push(...whole)
    res.partial.push(...partial)
  }
  return res
}

export function langsWithRows(dir = P(MUYASSAR_DIR)) {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[a-z]{2,3}\.json$/.test(f)).map((f) => f.replace('.json', '')).sort() : []
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2)
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined)
  const skip = new Set([opt('json')].filter(Boolean))
  const langs = argv.filter((a) => !a.startsWith('--') && !skip.has(a))
  const results = (langs.length ? langs : langsWithRows()).map((l) => checkBackLang(l))
  for (const r of results)
    console.log(`${r.lang}: ${r.rows} rows, ${r.wholeQuotes} whole-ayah quotes, ${r.partQuotes} partial; whole with a back not Sahih's ${r.whole.length}; partial with Sahih's back ${r.partial.length}`)
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(results, null, 1) + '\n')
  if (results.some((r) => r.whole.length || r.partial.length)) process.exitCode = 1
}
