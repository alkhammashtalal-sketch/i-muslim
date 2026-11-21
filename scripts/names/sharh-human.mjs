// 1.3.1 (add-on 0072-add232 §3, add234 §2.4): where an approved human translation of the SAME Arabic text exists, the card's
// explanation takes it instead of ours (CLAUDE.md §1, rule 5). Here: al-Sa'di's «تيسير الكريم الرحمن» translated by QuranEnc
// (data/processed/saadi-translations.jsonl, from QuranEnc urdu_saadi, persian_saadi, russian_saadi, indonesian_saadi,
// swahili_saadi, turkish_saadi, chinese_saadi, under QuranEnc's seven conditions: shown as it is, with the translator's version
// and the link, never edited).
//
//   node scripts/names/sharh-human.mjs cands <lang>            for each Arabic text of the book in the cards: the ayah, the
//                                                              numbered sentences of QuranEnc's block, and the best window by
//                                                              overlap with our machine translation (a pointer, not a verdict)
//   node scripts/names/sharh-human.mjs apply <lang> <map.json> map: { "<textId>": [from, to] | null } sentence numbers of the
//                                                              block (1-based); the human text is cut verbatim at sentence ends
//
// «Matched by Arabic text first»: the human text is chosen by reading the Arabic of the item against the sentences of the
// translation of the same ayah; a text whose Arabic is part of a sentence, or that the translation does not carry sentence by
// sentence, stays ours (nothing is cut inside a sentence, nothing is joined by us). An item taken is marked `human`, no longer
// «ترجمة آلية».
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFile, textId, writeFile } from './sharh-check.mjs'
import { SADI_KEYS, SADI_LANGS, SADI_BOOK, HUMAN_LABEL, sadiRecords, sentencesOfBlock, hasLatin } from './sharh-human-lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
const cmd = process.argv[2]
const lang = process.argv[3]
const LATIN = /[A-Za-zÀ-ɏ]/
const NON_LATIN = new Set(['ur', 'fa', 'zh', 'ru'])

const grams = (s, n = lang === 'zh' ? 2 : 3) => {
  const t = s.toLowerCase().replace(/[«»"'’‘“”()\[\]﴿﴾.,;:!?؟،۔。、：；，\-–—\s]/g, '')
  const g = new Map()
  for (let i = 0; i + n <= t.length; i++) g.set(t.slice(i, i + n), (g.get(t.slice(i, i + n)) ?? 0) + 1)
  return g
}
/** Overlap of two n-gram bags: { f, r (the share of a found in b), p (the share of b that is in a) }. */
const overlap = (a, b) => {
  let inter = 0, na = 0, nb = 0
  for (const v of a.values()) na += v
  for (const v of b.values()) nb += v
  for (const [k, v] of a) inter += Math.min(v, b.get(k) ?? 0)
  return na && nb ? { f: (2 * inter) / (na + nb), r: inter / na, p: inter / nb } : { f: 0, r: 0, p: 0 }
}
const f1 = (a, b) => overlap(a, b).f

/** The unique texts of the book in a language's file: textId -> { ar, url, sura, aya, units: [ref to the item or basis] }. */
export function sadiTexts(d) {
  const m = new Map()
  for (const row of d.rows) for (const it of row.items) for (const u of [it, it.basis]) {
    if (!u || u.book !== SADI_BOOK) continue
    const mm = /sura(\d+)-aya(\d+)/.exec(u.url)
    if (!mm) continue
    const id = textId(u.ar)
    if (!m.has(id)) m.set(id, { id, ar: u.ar, sura: +mm[1], aya: +mm[2], units: [] })
    m.get(id).units.push({ it, u, isBasis: u !== it })
  }
  return m
}

if (cmd === 'cands-json') {
  const out = {}
  const texts = sadiTexts(readFile(lang))
  for (const t of texts.values()) {
    const rec = sadiRecords().get(`${lang}|${t.sura}|${t.aya}`)
    if (!rec) continue
    const ss = sentencesOfBlock(rec.text)
    const A = grams(t.units[0].u.machineTr ?? t.units[0].u.tr).constructor === Map ? grams((t.units[0].u.machineTr ?? t.units[0].u.tr).replace(/[«»]/g, '')) : null
    let best = { f: 0 }
    for (let i = 0; i < ss.length; i++) for (let j = i; j < Math.min(ss.length, i + 6); j++) {
      const o = overlap(A, grams(ss.slice(i, j + 1).join(' ')))
      if (o.f > best.f) best = { ...o, i: i + 1, j: j + 1 }
    }
    out[t.id] = best
  }
  console.log(JSON.stringify(out))
}
if (cmd === 'cands') {
  const d = readFile(lang)
  const texts = sadiTexts(d)
  const byAyah = new Map()
  for (const t of texts.values()) { const k = `${t.sura}:${t.aya}`; (byAyah.get(k) ?? byAyah.set(k, []).get(k)).push(t) }
  for (const [k, ts] of byAyah) {
    const rec = sadiRecords().get(`${lang}|${k.replace(':', '|')}`)
    if (!rec) { console.log(`\n##### ${k} NO BLOCK`); continue }
    const ss = sentencesOfBlock(rec.text)
    console.log(`\n##### ${k} (block ${rec.from}-${rec.to}, ${ss.length} sentences)`)
    const cut = (s, n) => (s.length > n ? s.slice(0, n) + '…' : s)
    for (const t of ts) {
      const A = grams(t.units[0].u.tr.replace(/[«»]/g, ''))
      let best = { sc: 0, i: 0, j: 0 }
      for (let i = 0; i < ss.length; i++) for (let j = i; j < Math.min(ss.length, i + 6); j++) {
        const sc = f1(A, grams(ss.slice(i, j + 1).join(' ')))
        if (sc > best.sc) best = { sc, i, j }
      }
      const ov = overlap(A, grams(ss.slice(best.i, best.j + 1).join(' ')))
      console.log(`-- ${t.id} f=${ov.f.toFixed(2)} r=${ov.r.toFixed(2)} p=${ov.p.toFixed(2)} AR: ${t.ar}`)
      if (best.sc < 0.12) { console.log('   (no candidate)'); continue }
      if (NON_LATIN.has(lang) && ss.slice(best.i, best.j + 1).some((x) => LATIN.test(x))) { console.log('   (window has Latin letters: stays ours)'); continue }
      if (best.i > 0) console.log(`   ${best.i}. ${cut(ss[best.i - 1], 90)}`)
      for (let x = best.i; x <= best.j; x++) console.log(`   >${x + 1}. ${LATIN.test(ss[x]) && NON_LATIN.has(lang) ? '[LATIN] ' : ''}${ss[x]}`)
      if (best.j + 1 < ss.length) console.log(`   ${best.j + 2}. ${cut(ss[best.j + 1], 90)}`)
    }
  }
}

/** The unit (an item or a basis) with the human text of sentences from..to of its ayah's block. */
export function takeHuman(l, u, t, from, to, rec) {
  const ss = sentencesOfBlock(rec.text)
  const text = ss.slice(from - 1, to).join(' ')
  const key = SADI_KEYS[l]
  u.tr = `«${text}»`
  u.quotes = [{ kind: 'human', text, source: `saadi:${t.sura}:${t.aya}`, translator: `QuranEnc ${key} ${rec.version}` }]
  u.human = { key, version: rec.version, date: rec.date, sura: t.sura, aya: t.aya, from, to, url: rec.url }
}

if (cmd === 'apply') {
  const d = readFile(lang)
  const map = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'))
  const texts = sadiTexts(d)
  let items = 0, bases = 0
  const bad = []
  for (const [id, win] of Object.entries(map)) {
    if (!win) continue
    const t = texts.get(id)
    const rec = t && sadiRecords().get(`${lang}|${t.sura}|${t.aya}`)
    const ss = rec ? sentencesOfBlock(rec.text) : []
    if (!t || !rec || !(win[0] >= 1 && win[1] >= win[0] && win[1] <= ss.length)) { bad.push(id); continue }
    if (hasLatin(lang, ss.slice(win[0] - 1, win[1]).join(' '))) { bad.push(`${id} (Latin letters)`); continue }
    // a window ends where a sentence ends (QuranEnc's line wraps are not sentence ends)
    if (/[,،:;؛\-–]$/u.test(ss[win[1] - 1])) { bad.push(`${id} (the window ends inside a sentence: «…${ss[win[1] - 1].slice(-20)}»)`); continue }
    for (const x of t.units) {
      // the machine text it replaces stays in the item for the record
      x.u.machineTr ??= x.u.tr
      x.u.machineQuotes ??= x.u.quotes
      takeHuman(lang, x.u, t, win[0], win[1], rec)
      if (x.isBasis) bases++
      else {
        const it = x.it
        it.mark = 'human'
        it.label = HUMAN_LABEL
        it.translator = `QuranEnc ${SADI_KEYS[lang]} ${rec.version}`
        it.status = 'reviewed'
        it.reviewer = 'a human translation (QuranEnc), taken as it is'
        delete it.back
        delete it.translatorBack
        delete it.review
        items++
      }
    }
  }
  if (bad.length) { console.error(`refused: ${bad.join(', ')}`); process.exit(1) }
  writeFile(lang, d)
  console.log(`${lang}: ${items} item(s) and ${bases} basis text(s) now QuranEnc's ${SADI_KEYS[lang]}`)
}

// band <lang> <cands.json> <lo> <hi>: the texts whose best window overlaps min(r, p) in [lo, hi), compact, for reading
if (cmd === 'band') {
  const c = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'))
  const [lo, hi] = [Number(process.argv[5]), Number(process.argv[6])]
  const texts = sadiTexts(readFile(lang))
  const cut = (x, n) => (x.length > n ? x.slice(0, n) + '…' : x)
  const after = process.argv[7]
  let on = !after
  for (const [id, v] of Object.entries(c)) {
    if (!on) { on = id === after; continue }
    const m = Math.min(v.r ?? 0, v.p ?? 0)
    if (!(m >= lo && m < hi)) continue
    const t = texts.get(id)
    const ss = sentencesOfBlock(sadiRecords().get(`${lang}|${t.sura}|${t.aya}`).text)
    console.log(`${id} ${v.i}-${v.j} (r${v.r.toFixed(2)} p${v.p.toFixed(2)}) AR: ${cut(t.ar, 110)}`)
    for (let x = v.i; x <= v.j; x++) console.log(`   ${x}. ${hasLatin(lang, ss[x - 1]) ? '[LATIN] ' : ''}${cut(ss[x - 1], 170)}`)
    if (v.j < ss.length) console.log(`   (+${v.j + 1}. ${cut(ss[v.j], 50)})`)
  }
}

// qawaid <lang> <spec.json>: «القواعد المثلى» of Ibn Uthaymin, IslamHouse's translation of it, for the items that carry its Arabic
// (the book's text, extracted to data/raw/staging-1.3/islamhouse-names/<file>): spec { book, file, texts: { "<the item's Arabic>":
// { from, until|to } } } cuts the passage from the marker `from` to just before `until` (or through `to`), verbatim.
if (cmd === 'qawaid') {
  const d = readFile(lang)
  const spec = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'))[lang]
  const book = fs.readFileSync(P('data/raw/staging-1.3/islamhouse-names', spec.file), 'utf8')
  const norm = (t) => t.replace(/\s+/g, ' ').trim()
  const full = norm(book)
  let n = 0
  const left = new Set(Object.keys(spec.texts))
  for (const row of d.rows) for (const it of row.items) for (const u of [it, it.basis]) {
    const w = u && spec.texts[u.ar]
    if (!w) continue
    const a = full.indexOf(norm(w.from))
    const b = w.until ? full.indexOf(norm(w.until), a + 1) : full.indexOf(norm(w.to), a) + norm(w.to).length
    if (a < 0 || b <= a) { console.error(`not found: ${w.from}`); process.exit(1) }
    const text = full.slice(a, b).trim()
    u.machineTr ??= u.tr
    u.machineQuotes ??= u.quotes
    u.tr = `«${text}»`
    u.quotes = [{ kind: 'human', text, source: `qawaid:${spec.book.id}`, translator: `IslamHouse ${spec.book.id}: ${spec.book.translator}` }]
    u.human = { kind: 'islamhouse', id: spec.book.id, title: spec.book.title, translator: spec.book.translator, year: spec.book.year, url: spec.book.url, file: spec.file }
    left.delete(u.ar)
    if (u === it) {
      it.mark = 'human'
      it.label = HUMAN_LABEL
      it.translator = `IslamHouse ${spec.book.id}: ${spec.book.translator}`
      it.status = 'reviewed'
      it.reviewer = 'a human translation (IslamHouse), taken as it is'
      delete it.back
      delete it.translatorBack
      delete it.review
    }
    n++
  }
  if (left.size) { console.error(`texts not on the cards: ${[...left].join(' | ')}`); process.exit(1) }
  writeFile(lang, d)
  console.log(`${lang}: ${n} unit(s) now IslamHouse ${spec.book.id}`)
}
