// «اقرأ المزيد» of «اسم من أسماء الله» (Talal 1 Dec 10:33, item 2(3), and item 4): the card stays short, and a sheet
// opens the full paragraph with its source, from the Names books people wrote or translated.
//
//  - Arabic: the paragraphs of al-Saʿdi's «تفسير أسماء الله الحسنى» (shamela.ws book 10090) and of Ibn ʿUthaymin's
//    «القواعد المثلى» (book 8874) that the card already quotes (data/names-quoted.json), each paragraph whole, as the page
//    prints it (the footnote numerals and the footnotes left out, the Quran's words in ﴿﴾ where the edition puts them
//    in braces, as the card's quotes are written), from the pages read by scripts/library/asma-saadi-fetch.mjs.
//  - Other languages: IslamHouse's Names books (category 316851, its written reuse terms in `sources-terms`) whose
//    sections are headed by the Name in Arabic. A section is linked to a card when a Name in its heading is one of the
//    card's names letter for letter (the vowel marks and the tatweel aside, nothing else folded). The book's own words
//    in its language are kept verbatim; a paragraph wholly in Arabic (the book's Arabic original, an ayah or a hadith)
//    is left out (the app shows the Quran and hadith from its own data). The books, their files and the searches are
//    in relay/w1/0072-review-queue/translation-search-<lang>-names-more.md.
//
// Reads data/raw (outside git) and writes data/processed/names-more/<lang>.json (outside git, CLAUDE.md §7: no
// source's whole text in the repository) and data/samples/names-more/<lang>.json (the first 20 cards, for the tests).
//   node scripts/library/names-more-build.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...p) => path.join(ROOT, ...p)
const IH = P('data/raw/staging-1.3/islamhouse-dhikr')
const OUT = P('data/processed/names-more')
const SAMPLE = P('data/samples/names-more')
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

const daily = readJson(P('data/names-daily.json')).entries
/** A Name's letters: the vowel marks, the superscript alif and the tatweel left out; nothing else folded. */
export const letters = (s) => s.replace(/[ً-ْٰـ‌-‏‪-‮]/g, '').trim()
const CARD_OF = new Map()
for (const e of daily) for (const nm of e.names ?? [e.name]) for (const one of letters(nm).split(/\s+/)) if (!CARD_OF.has(one)) CARD_OF.set(one, e.n)
const cardsOfNames = (names) => [...new Set(names.map((x) => CARD_OF.get(letters(x))).filter(Boolean))]

const ARABIC_ONLY = /^[\s؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿0-9٠-٩.,:;!?()\[\]{}«»"'“”\-–—…ـ﴾﴿*/]+$/
const PERSIAN = /[پچژگکی]/
const GLYPH_FONT = /[\u0370-\u03FF\u2200-\u23FF\u2600-\u26FF\u3008-\u300B®]/

// ───────────────────────── Arabic: the card's own quoted paragraphs, whole ─────────────────────────
function shamelaParas(book, page) {
  const file = book === 10090 ? P(`data/raw/shamela-10090/p${page}.html`) : P(`data/raw/shamela-8874/p${page}.html`)
  if (!fs.existsSync(file)) return null
  const html = fs.readFileSync(file, 'utf8')
  const at = html.indexOf('<div class="nass')
  const end = html.indexOf('<hr>', at) > 0 && html.indexOf('<hr>', at) < html.indexOf('</div>', at) ? html.indexOf('<hr>', at) : html.indexOf('</div>', at)
  const body = html.slice(at, end)
  const pageNum = (html.slice(at, at + 200).match(/data-page-num="(\d+)"/) ?? [])[1]
  const out = new Map()
  for (const m of body.matchAll(/<p>(.*?)<\/p>/gs)) {
    const id = (m[1].match(/id="(p\d+)"/) ?? [])[1]
    if (!id) continue
    let t = m[1].replace(/<a [^>]*class="btn_tag[^>]*>.*?<\/a>/gs, '')
    t = t.replace(/<span class="c3">\{(.*?)\}<\/span>/gs, '﴿$1﴾').replace(/<[^>]+>/g, '')
    t = t.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    // The footnote numerals (Eastern Arabic digits glued to a word or before a stop) are the edition's apparatus.
    t = t.replace(/([^\s٠-٩])[٠-٩]+(?=[\s.،:؛"»)\]﴾]|$)/g, '$1').replace(/﴾\s+[٠-٩]+(?=[.،]|$)/g, '﴾').replace(/\s+([.،:])/g, '$1').replace(/\s+/g, ' ').trim()
    out.set(id, t)
  }
  return { paras: out, page: pageNum ? `ص${pageNum}` : '' }
}

function buildArabic() {
  const quoted = readJson(P('data/names-quoted.json')).entries
  const BOOKS = [
    { item: 10090, title: 'تفسير أسماء الله الحسنى', author: ['عبد الرحمن بن ناصر السعدي'], translator: [], publisher: ['المكتبة الشاملة'], url: 'https://shamela.ws/book/10090' },
    { item: 8874, title: 'القواعد المثلى في صفات الله وأسمائه الحسنى', author: ['محمد بن صالح العثيمين'], translator: [], publisher: ['المكتبة الشاملة'], url: 'https://shamela.ws/book/8874' },
  ]
  const sections = {}
  const cards = {}
  const missing = []
  for (const [n, e] of Object.entries(quoted)) {
    const seen = new Set()
    const ids = []
    for (const part of ['meaning', 'easy', 'deep'])
      for (const it of e[part])
        for (const q of it.quotes ?? []) {
          const m = q.url.match(/^https:\/\/shamela\.ws\/book\/(10090|8874)\/(\d+)#(p\d+)$/)
          if (!m) continue
          const key = `${m[1]}-${m[2]}-${m[3]}`
          if (seen.has(key)) continue
          seen.add(key)
          const pg = shamelaParas(Number(m[1]), m[2])
          const t = pg?.paras.get(m[3])
          if (!t) {
            missing.push(`${n} ${q.url}`)
            continue
          }
          sections[key] ??= { book: m[1] === '10090' ? 0 : 1, heading: pg.page, url: q.url, paras: [{ t }] }
          ids.push(key)
        }
    // In the book's order: page, then paragraph.
    ids.sort((a, b) => {
      const [ba, pa, qa] = a.split('-')
      const [bb, pb, qb] = b.split('-')
      return Number(ba) - Number(bb) || Number(pa) - Number(pb) || Number(qa.slice(1)) - Number(qb.slice(1))
    })
    if (ids.length) cards[n] = ids
  }
  return { file: { lang: 'ar', books: BOOKS, sections, cards }, missing }
}

// ───────────────────────── IslamHouse Names books, matched by the Name ─────────────────────────
const fileText = (rel) => fs.readFileSync(path.join(IH, rel), 'utf8').replace(/\r/g, '').split('\n')
const clean = (s) => s.replace(/[‎‏‪-‮]/g, '').replace(/\s+/g, ' ').trim()
/** The Arabic words of a line that are Names («ال…»), split at «،», «و», brackets and dashes. */
const arabicNames = (s) =>
  (s.match(/[ء-يً-ْٰـ]+/g) ?? []).map(letters).filter((w) => w.startsWith('ال') || w === 'الله')

/** PDF text: page furniture out, wrapped lines joined into paragraphs (a short line ending a sentence ends one). */
function pdfParas(lines, junk) {
  const out = []
  let cur = ''
  for (const raw of lines) {
    const l = clean(raw)
    if (!l || /^\[\[page \d+\]\]$/.test(l) || /^\d+$/.test(l) || junk?.test(l)) continue
    cur = cur ? `${cur} ${l}` : l
    if (/[.:。」]$/.test(l) && l.length < 60) {
      out.push(cur)
      cur = ''
    }
  }
  if (cur) out.push(cur)
  return out
}

const IH_BOOKS = [
  {
    lang: 'tl',
    item: 2817067,
    file: 'tl/2817067/tl_asmaa_ulhusna.docx',
    title: 'Ang mga Epekto sa mga Napakakagandang Pangalan ni Allah sa Buhay ko',
    author: ['FATIMA ABUBAKR BASIHI'],
    translator: [],
    publisher: ['Islamic Propagation Office in Rabwah'],
    // Each Name: its Arabic heading «(الرب)», the Arabic original, then the Tagalog: the Name in Latin letters, then its paragraphs.
    sections(lines) {
      const out = []
      let cur = null
      for (const raw of lines) {
        const l = clean(raw)
        if (!l) continue
        if (ARABIC_ONLY.test(l) && /^[)(]/.test(l) && arabicNames(l).length && l.length < 60) {
          cur = { names: arabicNames(l), heading: '', paras: [] }
          out.push(cur)
          continue
        }
        if (!cur || ARABIC_ONLY.test(l)) continue
        if (!cur.heading) cur.heading = l
        else cur.paras.push({ t: l })
      }
      return out
    },
  },
  {
    lang: 'si',
    item: 736004,
    // The heading line is the book's own sentence for the Name («He is Al-Ghafoor (the Most Forgiving)»): text too.
    headingIsText: true,
    file: 'si/736004/si_asmaa_allah_elhosna.doc',
    title: 'මුහ්තසර් අල්-ෆික්හුල් ඉස්ලාම් පිටුව 54 – 65',
    author: ['මුහම්මද් ඉබ්නු ඉබ්‍රාහීම් අත්-තුවයිජිරී'],
    translator: ['මාහිර් රම්ඩීන්'],
    publisher: [],
    // Each Name: a Sinhala line holding the Name in Arabic, then its paragraph(s) until the next such line.
    sections(lines) {
      const out = []
      let cur = null
      let started = false
      for (const raw of lines) {
        const l = clean(raw)
        if (!l) continue
        if (!started && /^الله\s+අල්ලාහ්/.test(l)) started = true
        if (!started) continue
        const names = arabicNames(l)
        if (names.length && l.length < 120 && /[඀-෿]/.test(l)) {
          cur = { names, heading: l, paras: [] }
          out.push(cur)
          continue
        }
        if (cur && !ARABIC_ONLY.test(l)) cur.paras.push({ t: l })
      }
      return out
    },
  },
  {
    lang: 'ja',
    item: 2816969,
    file: 'ja/2816969/ja_asma_alllah_alhusnaa.pdf',
    title: 'アッラーの美名',
    author: ['ムハンマド・ブン・イブラーヒーム・アッ＝トゥワイジリー'],
    translator: ['サイード佐藤'],
    publisher: ['海外ダアワ啓発援助オフィス組織（リヤド市ラブワ地区）'],
    // The Names as the book lists them: «「（الملكアル＝マリク）」 “…” ：…», one Name's entry to the next.
    sections(lines) {
      const text = lines.map(clean).filter((l) => l && !/^\[\[page \d+\]\]$/.test(l) && !/^\d+$/.test(l)).join('')
      const out = []
      const parts = text.split(/(?=「（[؀-ۿ])/)
      for (const p of parts.slice(1)) {
        const head = p.match(/^「（([^）]*)）」/)
        if (!head) continue
        const names = arabicNames(head[1])
        let body = p.slice(head[0].length).replace(/[・\s]+$/, '').trim()
        // Footnote markers (a digit glued after a stop) are the edition's apparatus.
        body = body.replace(/([。）])\d+/g, '$1')
        out.push({ names, heading: head[0], paras: [{ t: body }] })
      }
      return out
    },
  },
  {
    lang: 'fa',
    item: 255829,
    file: 'fa/255829/fa_explanation_of_the_most_beautiful_names_of_allah.doc',
    title: 'شرح اسمای حسنی در پرتو قرآن و سنت',
    author: ['سعيد بن علي بن وهف القحطاني'],
    translator: ['محمد گل گمشادزهی'],
    publisher: ['سایت عقیده www.aqeedeh.com'],
    // «بخش پانزدهم: شرح نامهای نیکوی خداوند»: each Name's heading, the Names alone in Arabic (after the contents).
    sections(lines) {
      const out = []
      let cur = null
      for (let i = 0; i < lines.length; i++) {
        const l = clean(lines[i])
        if (i < 420 || !l) continue
        const names = arabicNames(l)
        if (ARABIC_ONLY.test(l) && !PERSIAN.test(l) && names.length && l.length < 70 && l.split(/[\s،,]+/).filter(Boolean).every((w) => letters(w.replace(/[(),،]/g, '')).startsWith('ال') || w === 'و')) {
          // A heading on the line after another (no body line between: «العزيز، القدير، …» over two lines) is the same one.
          if (cur && !cur.body) cur.names.push(...names)
          else {
            cur = { names, heading: l, paras: [] }
            out.push(cur)
          }
          continue
        }
        if (!cur) continue
        cur.body = true
        if (ARABIC_ONLY.test(l) && !PERSIAN.test(l)) continue
        // The edition's Quran and honorifics in a symbol font («® ⎞≅⎝%», «Ψ», «ρ») cannot be read as letters: the
        // paragraph is left out, never re-lettered by us.
        if (GLYPH_FONT.test(l)) {
          cur.glyphs = (cur.glyphs ?? 0) + 1
          continue
        }
        cur.paras.push({ t: l })
      }
      return out
    },
  },
  {
    lang: 'es',
    item: 2838142,
    file: 'es/2838142/es-este-es-mi-senor.pdf',
    title: 'Este es mi Señor',
    author: [],
    translator: ['Dr.Ahmad Abdo'],
    publisher: [],
    // Each Name's heading: «El Absoluto/ As-Samad/ الصمد» (the contents' lines, with their dots and pages, left out).
    sections(lines) {
      const out = []
      let cur = null
      let buf = []
      const flush = () => {
        if (cur) cur.paras.push(...pdfParas(buf, /^ESTE ES MI SEÑOR$/).filter((t) => !ARABIC_ONLY.test(t)).map((t) => ({ t })))
        buf = []
      }
      for (let i = 0; i < lines.length; i++) {
        const l = clean(lines[i])
        if (i < 300) continue
        if (/\/\s*[؀-ۿ]/.test(l) && !/\.{5}/.test(l)) {
          flush()
          const prev = clean(lines[i - 1] ?? '')
          cur = { names: arabicNames(l), heading: /\/$/.test(prev) ? `${prev} ${l}` : l, paras: [] }
          out.push(cur)
          continue
        }
        // A heading's first line («El Compasivo, el Misericordioso/») stands before the line with the Arabic.
        if (/\/$/.test(l) && /\/\s*[؀-ۿ]/.test(clean(lines[i + 1] ?? ''))) continue
        // A footnote: a number glued to its first word at the foot of a page.
        if (/^\d+[A-ZÁÉÍÓÚ]/.test(l)) continue
        buf.push(lines[i])
      }
      flush()
      return out
    },
  },
]

function itemMeta(lang, item) {
  const m = readJson(path.join(IH, 'MANIFEST.json')).files[`${lang}/${item}`]
  return m ? { url: m.page, file: m.url, sha256: m.sha256, fetched: m.fetched } : null
}

function buildBook(b) {
  const txt = path.join(IH, `${b.file}.txt`)
  if (!fs.existsSync(txt)) return { lang: b.lang, item: b.item, skipped: `no text at ${txt}` }
  const secs = b.sections(fileText(`${b.file}.txt`))
  const meta = itemMeta(b.lang, b.item)
  const sections = {}
  const cards = {}
  const unmatched = []
  secs.forEach((s, i) => {
    const ns = cardsOfNames(s.names)
    if (!ns.length || (!s.paras.length && !b.headingIsText)) {
      unmatched.push({ heading: s.heading.slice(0, 80), names: s.names, why: !ns.length ? 'no card has this Name letter for letter' : 'no paragraph in the language' })
      return
    }
    const id = `${b.item}-${i + 1}`
    sections[id] = { book: 0, heading: s.heading, paras: s.paras.length ? s.paras : [{ t: s.heading }], ...(b.headingIsText ? { headingIsText: true } : {}) }
    for (const n of ns) (cards[n] ??= []).push(id)
  })
  return {
    lang: b.lang,
    file: { lang: b.lang, books: [{ item: b.item, title: b.title, author: b.author, translator: b.translator, publisher: b.publisher, url: meta?.url ?? `https://islamhouse.com/${b.lang}/books/${b.item}/`, fileUrl: meta?.file, sha256: meta?.sha256 }], sections, cards },
    stats: { sections: secs.length, linked: Object.keys(sections).length, cards: Object.keys(cards).length, unmatched },
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fs.mkdirSync(OUT, { recursive: true })
  fs.mkdirSync(SAMPLE, { recursive: true })
  const report = {}
  const write = (lang, file) => {
    fs.writeFileSync(path.join(OUT, `${lang}.json`), JSON.stringify(file) + '\n')
    const keep = Object.keys(file.cards).slice(0, 20)
    const ids = new Set(keep.flatMap((n) => file.cards[n]))
    const sample = { ...file, _about: `The first 20 cards of data/processed/names-more/${lang}.json (CLAUDE.md §7), scripts/library/names-more-build.mjs.`, cards: Object.fromEntries(keep.map((n) => [n, file.cards[n]])), sections: Object.fromEntries([...ids].map((id) => [id, file.sections[id]])) }
    fs.writeFileSync(path.join(SAMPLE, `${lang}.json`), JSON.stringify(sample, null, 1) + '\n')
  }
  const ar = buildArabic()
  write('ar', ar.file)
  report.ar = { cards: Object.keys(ar.file.cards).length, paragraphs: Object.keys(ar.file.sections).length, missing: ar.missing }
  for (const b of IH_BOOKS) {
    const r = buildBook(b)
    if (r.skipped) {
      report[b.lang] = r
      continue
    }
    write(b.lang, r.file)
    report[b.lang] = { item: b.item, ...r.stats }
  }
  fs.writeFileSync(path.join(OUT, 'REPORT.json'), JSON.stringify(report, null, 1) + '\n')
  for (const [l, r] of Object.entries(report)) console.log(l, JSON.stringify({ ...r, unmatched: r.unmatched?.length, missing: r.missing?.length }))
}
