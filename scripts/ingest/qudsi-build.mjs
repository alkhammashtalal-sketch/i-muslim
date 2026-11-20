// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218; decision 231): the list of «الصحيح المسند من الأحاديث
// القدسية» (مصطفى العدوي، دار الصحابة للتراث; shamela.ws/book/9230) from the raw pages that scripts/ingest/qudsi-fetch.mjs
// saved, and its match to HadeethEnc.
//
// Reads data/raw/shamela-qudsi/p<id>.html (outside git) and writes:
//   data/processed/qudsi-1.3.json    every hadith of the book, in its own numbering: the text, the grade and takhrij as
//                                    the page gives them, the footnotes, the page and its link, the HadeethEnc match
//                                    (outside git: the book's whole text, CLAUDE.md §7)
//   data/qudsi-1.3.json              the same list without the texts and footnotes (in git): the number, the grade and
//                                    takhrij, the page, the link, the HadeethEnc id and how it was matched
//   data/samples/qudsi-1.3.sample.json  the first 20 rows whole, with their attribution (CLAUDE.md §7)
//
// The count M is the book's own numbering (add-on 0072-add218 §2: never «نحو 185»): a hadith begins with its number
// («١٢- عَنْ …», or «١٣١ عَنْ …» where the page lost the dash), the numbers run 1…M with no gap and no repeat, and the
// script stops on anything else. The text is the page's words: the HTML marks removed, the spaces joined, the footnote
// markers «(١)» of that page's footnotes taken out of the text (the footnotes are kept apart, in `notes`), and the
// opening number left out (it is `n`). Nothing else is changed: the book's spelling and brackets stay as they are,
// but for two cleanings Talal ordered (add-ons 0072-add224 and 0072-add225 §1):
//   - the honorific Shamela draws with a symbol font, written as words where the page shows which it is: its code
//     point (U+FD41–FD44, the ligatures «رضي الله عنه/عنها/عنهم/عنهما»). The book's 180 saved pages carry none: where
//     the honorific stood, they have a plain «(» (U+0028), and Shamela's colouring span «c2» that starts at it is the
//     colouring of bracketed text (all 397 such spans start with «(»), not a font. So no page shows which honorific it
//     was. Talal's choice (add-on 0072-add227 §2.2): the stray «(» is removed, nothing put in its place (never a
//     guessed honorific), with the space it leaves doubled made one; each row is listed (`removed`, in
//     data/qudsi-1.3.json). The rows where what the check finds is an ayah's bracket (KEEP: 3, 4, 58, 65, 93, each
//     read) keep it as the page has it, listed apart (`kept`);
//   - no space before a mark of punctuation («)) .» → «)).»).
//
// The HadeethEnc match (add-on 0072-add218 §2: «by text and takhrij»): Arabic text with the marks, tatweel, hamza forms
// and punctuation set aside; the share of word 3-grams of the shorter text found in the longer one; and the takhrij:
// the collections al-Adawi names by his symbols against HadeethEnc's attribution. A match needs both; every one is
// listed for the reviewer (relay/w1/0072-review-queue/review-qudsi.md), and data/qudsi-review.json overrides what the
// review decided (`reject` an automatic match, or `accept` one below the bar), each with its reason.
//
//   node scripts/ingest/qudsi-build.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/shamela-qudsi')
const BOOK = 9230
export const BOOK_TITLE = 'الصحيح المسند من الأحاديث القدسية'
export const BOOK_AUTHOR = 'مصطفى العدوي'

const AD = '٠١٢٣٤٥٦٧٨٩'
const toInt = (s) => Number([...s].map((c) => (AD.includes(c) ? AD.indexOf(c) : c)).join(''))
const unescape = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')
/** The honorifics by their code points (Unicode 14: ARABIC LIGATURE RADI ALLAAHU ANH, ANHAA, ANHUM, ANHUMAA). */
export const HONORIFICS = { '\uFD41': 'رضي الله عنه', '\uFD42': 'رضي الله عنها', '\uFD43': 'رضي الله عنهم', '\uFD44': 'رضي الله عنهما' }
const words = (s) => s.replace(/[\uFD41-\uFD44]/g, (c) => ` ${HONORIFICS[c]} `)
const plain = (h) => words(unescape(h.replace(/<[^>]+>/g, ''))).replace(/\s+/g, ' ').trim()
/** No space before a mark of punctuation (add-on 0072-add225 §1). Line breaks between paragraphs stay. */
export const tidy = (t) => t.replace(/[ \t]+([.,،؛:؟!])/g, '$1')
const DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
/** A lone «(» (not one of «((» or «))») where the book's honorific stood (add-on 0072-add224): before «قال», «أن» or
 *  «عن» (the check's own words), or before the narrator's other verbs here («يقول», «يحدث», «حدثه», «رفعه», «سمع») or a
 *  comma, in any vocalisation. Each at its index, with the words before it. */
export function strays(t) {
  const out = []
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== '(' || t[i - 1] === '(' || t[i + 1] === '(') continue
    const next = t.slice(i + 1, i + 24).replace(DIAC, '').replace(/^[\s:]+/, '')
    if (/^(?:[وف]?(?:قال|أن|عن)|يقول|يحدث|حدثه|رفعه|سمع|،)/.test(next)) out.push({ at: i, after: t.slice(0, i).trim().split(/\s+/).slice(-4).join(' ') })
  }
  return out
}

/** The rows whose found «(» are an ayah's own brackets, read one by one (add-on 0072-add227 §2.2): kept as written.
 *  3 and 4 (al-Baqara 284–286 quoted with «قال: قد فعلت» / «نعم» between its parts), 58 (Al Imran 169), 65 and 93. */
export const KEEP = new Set([3, 4, 58, 65, 93])
/** The text without its stray «(» (add-on 0072-add227 §2.2): each one `strays` finds taken out, nothing in its place,
 *  and a space left doubled by it made one. Nothing else changes. */
export function unstray(t) {
  const at = new Set(strays(t).map((x) => x.at))
  if (!at.size) return t
  let out = ''
  for (let i = 0; i < t.length; i++) {
    if (!at.has(i)) {
      out += t[i]
      continue
    }
    // the space before and the space after the bracket would meet: keep one
    if (out.endsWith(' ') && t[i + 1] === ' ') i++
  }
  return out
}

/** One page: its id, its printed number, its paragraphs (before the footnote line) and its footnotes by number. */
export function readPage(html) {
  const m = html.match(/<div class="nass[^"]*" data-page-id="(\d+)" data-page-num="(\d+)">([\s\S]*?)<\/div>\s*<div id="appended_pages"/)
  if (!m) throw new Error('no text block')
  const body = m[3].replace(/<a href="#p\d+" class="btn_tag[\s\S]*?<\/a>/g, '')
  const [main, foot = ''] = body.split('<hr>')
  const paras = [...main.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((x) => plain(x[1])).filter(Boolean)
  const notes = new Map()
  for (const x of foot.matchAll(/<p class="hamesh">([\s\S]*?)<\/p>/g)) {
    // a footnote paragraph may hold more than one note: «(١) … (٢) …»
    const t = plain(x[1])
    const parts = t.split(/(?=\([٠-٩]+\)\s)/)
    for (const p of parts) {
      const k = p.match(/^\(([٠-٩]+)\)\s*([\s\S]*)$/)
      if (k) notes.set(toInt(k[1]), k[2].trim())
      else if (p.trim() && notes.size) {
        const last = [...notes.keys()].pop()
        notes.set(last, `${notes.get(last)} ${p.trim()}`)
      }
    }
  }
  return { id: Number(m[1]), num: Number(m[2]), paras, notes }
}

// al-Adawi's symbols (the usual ones of the takhrij books; each is checked against the collections HadeethEnc names)
export const SYMBOLS = {
  خ: 'البخاري',
  م: 'مسلم',
  د: 'أبو داود',
  ت: 'الترمذي',
  ن: 'النسائي',
  جه: 'ابن ماجه',
  حم: 'أحمد',
  ك: 'الحاكم',
  حب: 'ابن حبان',
  طب: 'الطبراني',
  عبد: 'عبد بن حميد',
  مي: 'الدارمي',
  هق: 'البيهقي',
  خز: 'ابن خزيمة',
}
/** «(خ، م) صحيح»: the takhrij's symbols in brackets, then the grade as written. */
export function gradeLine(t) {
  const m = t.match(/^\(([^()]{1,40})\)\s*(\S[\s\S]*)$/)
  if (!m) return null
  const syms = m[1].split(/[,،]\s*/).map((s) => s.trim())
  // a symbol («خ», «حم», «عبد») or a name written out («أبو نعيم»)
  if (!syms.length || syms.some((s) => s.length > 14 || !/^[ء-ي]+(?: [ء-ي]+){0,2}$/.test(s))) return null
  return { takhrij: `(${m[1]})`, symbols: syms, grade: m[2] }
}

const START = /^([٠-٩]+)\s*(?:[-–]\s*)?(?=\S)/

/** The paragraphs between a hadith's grade line and the next number: the last is the next chapter's heading; before
 *  it, what the book adds to the hadith in its entry (another wording with its own grade line, «وفي حديث أبي ذر …»,
 *  or a narrator's words after it), kept in the book's order as `more`. */
const bare = (t) => normAr(t).replace(/\s+/g, '')
/** A chapter heading: one of the book's contents (its card's list on shamela.ws), or a short line that is neither a
 *  grade line nor a report («قال …», «وفي …», «عن …»). */
const isHeading = (p, toc) => toc.has(bare(p)) || (p.length < 60 && !gradeLine(p) && !/^(?:قَ?ا?لَ?|وَ?فِ?ي|عَ?نْ?)\s/.test(normAr(p)))
function splitBetween(between, last, toc) {
  const paras = [...between]
  const heading = !last && paras.length && isHeading(paras[paras.length - 1], toc) ? paras.pop() : null
  const more = []
  let buf = []
  for (const p of paras) {
    const g = gradeLine(p)
    if (g && buf.length) {
      more.push({ text: buf.join('\n'), takhrij: g.takhrij, grade: g.grade })
      buf = []
    } else buf.push(p)
  }
  if (buf.length) more.push({ text: buf.join('\n') })
  return { heading, more }
}

const digitsAr = (k) => [...String(k)].map((d) => AD[Number(d)]).join('')

export function parseBook(pages, tocTitles = []) {
  const toc = new Set(tocTitles.map(bare))
  const out = []
  const log = []
  let cur = null
  let expect = 1
  let started = false
  let between = []
  let pendingHeading = null
  const close = (last) => {
    if (!cur) return
    if (!cur.grade) throw new Error(`hadith ${cur.n} (page ${cur.page_id}) has no grade line`)
    const { heading, more } = splitBetween(between, last, toc)
    cur.more = last ? [] : more
    if (last) cur.colophon = between
    pendingHeading = heading
    between = []
    out.push(cur)
    cur = null
  }
  for (const pg of pages) {
    for (const raw of pg.paras) {
      const s = raw.match(START)
      // a hadith begins: its number, the next one (the introduction's own list «١- … ٩-» is on pages 2–3)
      if (s && toInt(s[1]) === expect && (started || pg.id >= 4)) {
        const dash = /^[٠-٩]+\s*[-–]/.test(raw)
        if (!dash) log.push(`hadith ${expect}: the page has no dash after the number («${raw.slice(0, 20)}…»)`)
        if (!started) {
          // the introduction (pages 1–3) is not a hadith's: only its last line, the first chapter's heading, is kept
          pendingHeading = between.pop() ?? null
          between = []
        }
        close(false)
        started = true
        cur = { n: expect, heading: pendingHeading, page_id: pg.id, page_num: pg.num, pages: [pg.id], text: [raw.slice(s[0].length).trim()], notes: [], grade: null, takhrij: null, symbols: [] }
        expect++
        continue
      }
      const g = cur && !cur.grade ? gradeLine(raw) : null
      if (g) {
        Object.assign(cur, g)
        continue
      }
      if (cur && !cur.grade) {
        if (!cur.pages.includes(pg.id)) cur.pages.push(pg.id)
        cur.text.push(raw)
      } else between.push(raw)
    }
    // footnote markers «(١)» of this page's footnotes: taken out of the hadith's paragraphs (and of a paragraph after
    // it on the page), the note kept in `notes`
    const used = new Set()
    for (const [k, v] of pg.notes) {
      const mark = `(${digitsAr(k)})`
      const take = (str) => (str.includes(mark) ? str.replace(` ${mark}`, '').replace(mark, '') : null)
      const h = cur && cur.pages.includes(pg.id) ? cur : null
      const prev = out[out.length - 1]
      const owners = [h, prev && (prev.pages.includes(pg.id) || prev.page_id === pg.id) ? prev : null].filter(Boolean)
      for (const o of owners) {
        const i = o.text.findIndex((p) => p.includes(mark))
        if (i >= 0) {
          o.text[i] = take(o.text[i])
          o.notes.push({ page_id: pg.id, k, text: v })
          used.add(k)
          break
        }
      }
      if (!used.has(k)) {
        const i = between.findIndex((p) => p.includes(mark))
        if (i >= 0) {
          between[i] = take(between[i])
          ;(prev ?? cur).notes.push({ page_id: pg.id, k, text: v, in: 'more' })
          used.add(k)
        }
      }
    }
    for (const k of pg.notes.keys()) if (!used.has(k)) log.push(`page ${pg.id}: footnote (${k}) has no marker in a hadith («${pg.notes.get(k).slice(0, 40)}…»)`)
  }
  close(true)
  if (cur) throw new Error('unclosed')
  return { rows: out, log }
}

// ---- HadeethEnc ----
export function normAr(s) {
  return String(s ?? '')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
// The formulas every report shares (the blessing, the Companion's «رضي الله عنه», «عز وجل») are set aside before the
// word 4-grams are taken, and a 4-gram counts only when it is rare among HadeethEnc's rows (in at most 3 of them), so
// that the openings «قال رسول الله …» never make two different hadiths look alike.
const FORMULAS = /صلي الله عليه وسلم|رضي الله عنهما|رضي الله عنها|رضي الله عنه|عز وجل|تبارك وتعالي|سبحانه وتعالي/g
const K = 4
const grams = (s) => {
  const w = normAr(s).replace(FORMULAS, ' ').split(/\s+/).filter(Boolean)
  const out = new Set()
  for (let i = 0; i + K <= w.length; i++) out.add(w.slice(i, i + K).join(' '))
  return out
}
/** The collections an attribution names (HadeethEnc's «متفق عليه» is al-Bukhari and Muslim). */
export function collectionsOf(attr) {
  const a = normAr(attr)
  const got = new Set()
  if (/متفق عليه/.test(a)) got.add('خ').add('م')
  const names = { خ: /البخاري/, م: /مسلم/, د: /ابو داود/, ت: /الترمذي/, ن: /النسايي/, جه: /ابن ماجه/, حم: /احمد/, ك: /الحاكم/, حب: /ابن حبان/, طب: /الطبراني/, مي: /الدارمي/, هق: /البيهقي/, خز: /ابن خزيمه/ }
  for (const [k, re] of Object.entries(names)) if (re.test(a)) got.add(k)
  return got
}

export const MATCH_BAR = { score: 0.4, common: 4 }
export function matchHadeethEnc(rows, he, overrides = {}) {
  const heGrams = he.map((h) => ({ h, g: grams(h.hadeeth), cols: collectionsOf(h.attribution) }))
  const df = new Map()
  for (const x of heGrams) for (const t of x.g) df.set(t, (df.get(t) ?? 0) + 1)
  for (const r of rows) {
    const g = grams([...r.text, ...(r.more ?? []).map((m) => m.text)].join(' '))
    let best = null
    for (const x of heGrams) {
      if (!x.g.size || !g.size) continue
      let common = 0
      for (const t of x.g) if (g.has(t) && df.get(t) <= 3) common++
      if (!common) continue
      // the shorter text's share found in the longer one (HadeethEnc often gives a part, or the book a part)
      const score = common / Math.min(x.g.size, g.size)
      if (!best || score > best.score) best = { x, score, common }
    }
    const cols = best ? [...best.x.cols].filter((c) => r.symbols.includes(c)) : []
    const o = overrides[r.n]
    const auto = !!best && best.score >= MATCH_BAR.score && best.common >= MATCH_BAR.common && cols.length > 0
    const take = o?.decision === 'reject' ? false : o?.decision === 'accept' ? true : auto
    const id = o?.decision === 'accept' && o.id ? o.id : best?.x.h.id
    const hit = take ? he.find((h) => h.id === id) : null
    const sameAsBest = hit && best && hit.id === best.x.h.id
    r.hadeethenc = hit
      ? {
          id: hit.id,
          grade: hit.grade,
          attribution: hit.attribution,
          how:
            o?.decision === 'accept'
              ? `review: ${o.reason}`
              : `text: ${best.common} rare shared word 4-grams, ${(best.score * 100).toFixed(0)}% of the shorter text; takhrij: both name ${cols.map((c) => SYMBOLS[c]).join('، ')}; confirmed by the review`,
          score: sameAsBest ? Number(best.score.toFixed(3)) : null,
        }
      : null
    r.nearest = best ? { id: best.x.h.id, score: Number(best.score.toFixed(3)), common: best.common, shared: cols, attribution: best.x.h.attribution, rejected: o?.decision === 'reject' ? o.reason : undefined } : null
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = fs
    .readdirSync(RAW)
    .filter((f) => /^p\d+\.html$/.test(f))
    .sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)))
  const pages = files.map((f) => readPage(fs.readFileSync(path.join(RAW, f), 'utf8')))
  pages.forEach((p, i) => {
    if (p.id !== i + 1) throw new Error(`page ${i + 1} missing (found ${p.id})`)
  })
  const card = fs.readFileSync(path.join(RAW, 'book.html'), 'utf8')
  const toc = [...card.matchAll(/<a[^>]*href="https:\/\/shamela\.ws\/book\/9230\/\d+[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((x) => plain(x[1])).filter(Boolean)
  const { rows, log } = parseBook(pages, toc)
  const he = []
  for (const f of ['hadith.jsonl', 'hadith_weak.jsonl'])
    for (const line of fs.readFileSync(path.join(ROOT, 'data/processed', f), 'utf8').split('\n'))
      if (line.trim()) {
        const r = JSON.parse(line)
        if (r.lang === 'ar') he.push(r)
      }
  const reviewFile = path.join(ROOT, 'data/qudsi-review.json')
  const overrides = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, 'utf8')).decisions ?? {} : {}
  matchHadeethEnc(rows, he, overrides)
  const fetched = fs.existsSync(path.join(RAW, 'FETCHED_AT.txt')) ? fs.readFileSync(path.join(RAW, 'FETCHED_AT.txt'), 'utf8').trim() : null
  const meta = {
    book: BOOK_TITLE,
    author: BOOK_AUTHOR,
    publisher: 'دار الصحابة للتراث',
    shamela_book: BOOK,
    shamela_author: 1026,
    url: `https://shamela.ws/book/${BOOK}`,
    source: 'ج (shamela.ws), added by Talal 20 November 2026 16:30 (add-on 0072-add218 §2, decision 231)',
    fetched_at: fetched,
    m: rows.length,
    count_rule: "the book's own numbering, 1…M with no gap and no repeat (add-on 0072-add218 §2)",
  }
  // add-on 0072-add227 §2.2: the stray «(» removed, the KEEP rows' ayah brackets kept; what was found, by the words
  // before it (the list in git names no text, CLAUDE.md §7)
  const strayOf = (r) => [
    ...strays(r.text).map((x) => ({ in: 'text', after: x.after })),
    ...(r.more ?? []).flatMap((m, k) => strays(m.text).map((x) => ({ in: `more.${k}`, after: x.after }))),
  ]
  // tidied again: a stray before a colon («هُرَيْرَةَ (: سَمِعْتُ») leaves no space before it (add-on 0072-add225 §1)
  const clean = (n, t) => (KEEP.has(n) ? t : tidy(unstray(t)))
  const found = new Map()
  const full = rows.map((r) => {
    const before = { text: tidy(r.text.join('\n')), more: r.more.map((m) => ({ text: tidy(m.text) })) }
    const st = strayOf(before)
    if (st.length) found.set(r.n, st)
    return {
    n: r.n,
    text: clean(r.n, before.text),
    grade: r.grade,
    takhrij: r.takhrij,
    heading: r.heading,
    page_id: r.page_id,
    page_num: r.page_num,
    pages: r.pages,
    url: `https://shamela.ws/book/${BOOK}/${r.page_id}`,
    more: r.more.length ? r.more.map((m) => ({ ...m, text: clean(r.n, tidy(m.text)) })) : undefined,
    notes: r.notes,
    hadeethenc: r.hadeethenc,
    nearest: r.nearest,
  }
  })
  fs.writeFileSync(path.join(ROOT, 'data/processed/qudsi-1.3.json'), JSON.stringify({ ...meta, rows: full }, null, 1) + '\n')
  // the rows whose stray «(» was removed (`removed`) and the KEEP rows' ayah brackets (`kept`)
  const list = full.map((r) => {
    const st = found.get(r.n) ?? []
    const key = KEEP.has(r.n) ? 'kept' : 'removed'
    return { n: r.n, grade: r.grade, takhrij: r.takhrij, page_num: r.page_num, url: r.url, hadeethenc: r.hadeethenc ? { id: r.hadeethenc.id, how: r.hadeethenc.how } : null, ...(st.length ? { [key]: st } : {}) }
  })
  fs.writeFileSync(
    path.join(ROOT, 'data/qudsi-1.3.json'),
    JSON.stringify({ ...meta, _about: 'The list without the texts (they stay in data/processed/qudsi-1.3.json, outside git, CLAUDE.md §7). Written by scripts/ingest/qudsi-build.mjs.', rows: list }, null, 1) + '\n',
  )
  fs.writeFileSync(
    path.join(ROOT, 'data/samples/qudsi-1.3.sample.json'),
    JSON.stringify({ ...meta, _about: `The first 20 rows of data/processed/qudsi-1.3.json, whole (CLAUDE.md §7), from «${BOOK_TITLE}» لـ${BOOK_AUTHOR}، دار الصحابة للتراث، via al-Maktaba al-Shamila (shamela.ws/book/${BOOK}).`, rows: full.slice(0, 20) }, null, 1) + '\n',
  )
  const matched = full.filter((r) => r.hadeethenc).length
  const gone = list.filter((r) => r.removed)
  const kept = list.filter((r) => r.kept)
  const cps = pages.reduce((a, p) => a + (JSON.stringify([...p.paras, ...p.notes.values()]).match(/رضي الله عنه/g) ?? []).length, 0)
  console.log(`honorifics: «رضي الله عنه…» unvocalised on the pages ${cps} times; the stray «(» removed: ${gone.reduce((a, r) => a + r.removed.length, 0)} in ${gone.length} rows; ayah brackets kept: ${kept.reduce((a, r) => a + r.kept.length, 0)} in rows ${kept.map((r) => r.n).join(', ')}`)
  for (const l of log) console.log(`note: ${l}`)
  console.log(`qudsi: M = ${full.length} (pages ${pages.length}); HadeethEnc matches ${matched}`)
}
