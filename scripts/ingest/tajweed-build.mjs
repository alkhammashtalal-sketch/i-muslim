// The tajweed lessons' data (add-ons 0072-add122 §3, 0072-add127 §3-§4, 0072-add147 §4), from the files
// tajweed-fetch.mjs saved in data/raw/tajweed/ (outside git). Nothing is typed in, reworded or normalised: every text
// is a paragraph of the source page with its tags removed and its entities decoded, and carries its reference (book,
// page id, printed page, paragraph anchor, URL).
//  - [ج] shamela.ws 9632, «تحفة الأطفال والغلمان في تجويد القرآن»: the book's card, its title page, and its ten
//    sections as its own table of contents lists them. Each section: its heading as printed on the page, its verses
//    (a paragraph with « ... » between the two halves) and al-Dabbaa's notes (the page's footer, p.hamesh), each note
//    under the paragraph whose marker «(١)» it carries on the same page.
//  - IslamHouse (human translations only, add127 §4): each inventory book's title and contributors as its page writes
//    them, and its link.
// The script stops on anything it cannot read as described (a page without its text block, a heading the table of
// contents does not name, a note without its marker): CLAUDE.md §2, nothing is guessed.
//
// Writes data/processed/tajweed-tuhfa.json (the whole), data/samples/tajweed-tuhfa.sample.jsonl (up to 20 items,
// CLAUDE.md §7) and web/public/tajweed/tuhfa.json (the lesson page's data; outside git like web/public/qul).
//
//   node scripts/ingest/tajweed-build.mjs            (--if-raw: do nothing when data/raw/tajweed is absent)
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { ISLAMHOUSE_BOOKS, SHAMELA_TUHFA } from './tajweed-sources.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
export const RAW = path.join(ROOT, 'data/raw/tajweed')
export const SHAMELA_DIR = path.join(RAW, `shamela-${SHAMELA_TUHFA.bookId}`)
export const IH_DIR = path.join(RAW, 'islamhouse')
const OUT = path.join(ROOT, 'data/processed/tajweed-tuhfa.json')
const SAMPLE = path.join(ROOT, 'data/samples/tajweed-tuhfa.sample.jsonl')
const APP = path.join(ROOT, 'web/public/tajweed/tuhfa.json')

const BOOK = SHAMELA_TUHFA.bookId
const BOOK_URL = `https://shamela.ws/book/${BOOK}`

/** HTML entities as shamela writes them (scripts/ingest/shamela-build.mjs). */
export const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, '&')
/** A paragraph's text: shamela's copy button removed, tags removed, entities decoded, the ends trimmed. */
export const textOf = (h) => decode(h.replace(/<a [^>]*class="btn_tag[^"]*"[^>]*>.*?<\/a>/gs, '').replace(/<[^>]+>/g, '')).trim()

/** A footnote marker as the page prints it: Arabic-Indic digits in brackets, «(١)». */
export const MARKER = /\(([٠-٩]+)\)/g
/** The two halves of a verse, as shamela separates them. */
export const HALVES = ' ... '

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const manifestOf = (dir) =>
  Object.fromEntries(
    fs
      .readFileSync(path.join(dir, 'manifest.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
      .map((r) => [r.file, r]),
  )

/** One shamela page: its id, printed number, paragraphs (anchor, text) and footer notes (marker, text). */
export function parsePage(html) {
  const m = html.match(/<div class="nass[^"]*" data-page-id="(\d+)" data-page-num="([^"]*)">([\s\S]*?)<div id="appended_pages"/)
  if (!m) throw new Error('STOP: no text block (div.nass) on the page')
  const [main, foot = ''] = m[3].split('<hr>')
  const paras = [...main.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((p) => {
    const anchor = p[1].match(/<span[^>]*\bid="(p\d+)"/)?.[1]
    if (!anchor) throw new Error(`STOP: a paragraph without its anchor on page ${m[1]}`)
    return { anchor, text: textOf(p[1]) }
  })
  const notes = []
  for (const f of foot.matchAll(/<p class="hamesh">([\s\S]*?)<\/p>/g))
    for (const piece of f[1].split(/<br\s*\/?>/)) {
      const text = textOf(piece)
      if (!text) continue
      const mk = text.match(/^\(([٠-٩]+)\) /)
      if (!mk) throw new Error(`STOP: a note without its marker on page ${m[1]}: ${text.slice(0, 40)}`)
      notes.push({ marker: mk[1], text })
    }
  return { pageId: +m[1], page: m[2], paras, notes }
}

/** The book's card (الكتاب، المؤلف، علّق عليها…) and table of contents, as the book's index page writes them. */
export function parseIndex(html) {
  const at = html.indexOf('بطاقة الكتاب وفهرس الموضوعات')
  if (at < 0) throw new Error('STOP: no book card on the index page')
  const card = html.slice(at).match(/<div style="line-height: 1.8;">([\s\S]*?)<\/div>/)
  if (!card) throw new Error('STOP: the book card has no text')
  const lines = card[1].split(/<br\s*\/?>/).map(textOf).filter(Boolean)
  const toc = [...html.slice(html.indexOf('betaka-index')).matchAll(new RegExp(`href="${BOOK_URL}/(\\d+)">([^<]*)</a>`, 'g'))].map((x) => ({
    pageId: +x[1],
    title: decode(x[2]).trim(),
  }))
  return { lines, toc }
}

/** Letters only: the vowel marks, tatweel and brackets out, for matching a printed heading to its TOC line. */
export const bare = (s) =>
  s
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(MARKER, '')
    .replace(/[[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const ref = (pg, anchor) => ({
  book: BOOK,
  page_id: pg.pageId,
  page: pg.page,
  anchor,
  url: `${BOOK_URL}/${pg.pageId}${anchor ? `#${anchor}` : ''}`,
})

export function buildTuhfa() {
  const man = manifestOf(SHAMELA_DIR)
  const index = parseIndex(fs.readFileSync(path.join(SHAMELA_DIR, 'index.html'), 'utf8'))
  const ids = Object.keys(man)
    .filter((f) => /^\d+\.html$/.test(f))
    .map((f) => +f.slice(0, -5))
    .sort((a, b) => a - b)
  const pages = ids.map((id) => {
    const buf = fs.readFileSync(path.join(SHAMELA_DIR, `${id}.html`))
    if (sha(buf) !== man[`${id}.html`].sha256) throw new Error(`STOP: ${id}.html is not the file fetched (SHA-256)`)
    return parsePage(buf.toString('utf8'))
  })
  const [titlePage, ...body] = pages
  const sections = []
  const toc = [...index.toc]
  let cur = null
  let n = 0
  for (const pg of body) {
    const used = new Set()
    for (const p of pg.paras) {
      const isVerse = p.text.includes(HALVES)
      if (isVerse && p.text.split(HALVES).length !== 2) throw new Error(`STOP: a verse with more than two halves: ${pg.pageId}#${p.anchor}`)
      if (!isVerse) {
        // a heading: the next line of the table of contents, on the same page
        const t = toc.shift()
        if (!t || t.pageId !== pg.pageId || bare(p.text) !== bare(t.title))
          throw new Error(`STOP: the heading «${p.text}» (page ${pg.pageId}) is not the table of contents' next line «${t?.title}» (page ${t?.pageId})`)
        cur = { id: `s${String(sections.length + 1).padStart(2, '0')}`, toc_title: t.title, items: [] }
        sections.push(cur)
      }
      if (!cur) throw new Error(`STOP: a verse before the first heading: ${pg.pageId}#${p.anchor}`)
      const markers = [...p.text.matchAll(MARKER)].map((x) => x[1])
      cur.items.push({ id: `tuhfa:${pg.pageId}:${p.anchor}`, kind: isVerse ? 'verse' : 'heading', text: p.text, ref: ref(pg, p.anchor), notes: markers })
      // al-Dabbaa's note for each marker, right under its paragraph
      for (const mk of markers) {
        const note = pg.notes.find((x) => x.marker === mk)
        if (!note) throw new Error(`STOP: marker (${mk}) on ${pg.pageId}#${p.anchor} has no note on its page`)
        used.add(mk)
        cur.items.push({ id: `tuhfa:${pg.pageId}:n${mk}`, kind: 'note', marker: mk, text: note.text, ref: ref(pg, null), of: `tuhfa:${pg.pageId}:${p.anchor}` })
        n++
      }
    }
    const left = pg.notes.filter((x) => !used.has(x.marker))
    if (left.length) throw new Error(`STOP: notes on page ${pg.pageId} with no marker in its text: ${left.map((x) => x.marker)}`)
  }
  if (toc.length) throw new Error(`STOP: table of contents lines with no heading: ${toc.map((t) => t.title)}`)
  return {
    book: {
      source: 'shamela.ws',
      book_id: BOOK,
      url: BOOK_URL,
      card: index.lines,
      card_ref: { book: BOOK, url: BOOK_URL },
      title_page: titlePage.paras.map((p) => ({ id: `tuhfa:${titlePage.pageId}:${p.anchor}`, kind: 'title', text: p.text, ref: ref(titlePage, p.anchor) })),
      pages: ids.map((id) => ({ page_id: id, url: man[`${id}.html`].url, sha256: man[`${id}.html`].sha256, fetched: man[`${id}.html`].fetched })),
      index: { url: man['index.html'].url, sha256: man['index.html'].sha256, fetched: man['index.html'].fetched },
    },
    sections,
    counts: { sections: sections.length, verses: sections.flatMap((s) => s.items).filter((i) => i.kind === 'verse').length, notes: n },
  }
}

/** An IslamHouse text as the page shows it: tags removed, entities decoded, white space collapsed as a browser does. */
export const shown = (h) => decode(h.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()

/** An IslamHouse book page: its title (h1) and its labelled contributor and source lines, as the page writes them. */
export function parseIslamHouse(html) {
  const title = html.match(/<h1[^>]*>\s*<b>([\s\S]*?)<\/b>/)?.[1]
  if (!title) throw new Error('STOP: no title (h1) on the IslamHouse page')
  const lines = []
  // «Author:», «Translation:», «Reviewing:»… each followed by its linked names
  for (const m of html.matchAll(/<span class="fw-bolder">([^<]+)<\/span>((?:\s*<a [^>]*auther_link[^>]*>[\s\S]*?<\/a>)+)/g))
    lines.push({ label: shown(m[1]), names: [...m[2].matchAll(/<a [^>]*>([\s\S]*?)<img/g)].map((x) => shown(x[1])), kind: 'contributor' })
  // «Sources»: the heading after the reference icon, then its linked names
  const src = html.match(/alt="reference">\s*([^<]+?)\s*<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div>/)
  if (src) lines.push({ label: shown(src[1]), names: [...src[2].matchAll(/<a [^>]*>([\s\S]*?)<img/g)].map((x) => shown(x[1])), kind: 'sources' })
  return { title: shown(title), lines }
}

export function buildIslamHouse() {
  const man = manifestOf(IH_DIR)
  return ISLAMHOUSE_BOOKS.map((b) => {
    const file = `${b.lang}-${b.id}.html`
    const buf = fs.readFileSync(path.join(IH_DIR, file))
    if (sha(buf) !== man[file].sha256) throw new Error(`STOP: ${file} is not the file fetched (SHA-256)`)
    const page = parseIslamHouse(buf.toString('utf8'))
    return { lang: b.lang, id: b.id, kind: b.kind, url: man[file].url, ...page, sha256: man[file].sha256, fetched: man[file].fetched }
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // the kill switch (add-on 0072-add148): a build with VITE_TAJWEED_LESSONS=0 carries none of the lessons' data
  if (process.env.VITE_TAJWEED_LESSONS === '0') {
    fs.rmSync(path.dirname(APP), { recursive: true, force: true })
    console.log('tajweed: VITE_TAJWEED_LESSONS=0, the lessons are off; web/public/tajweed removed')
    process.exit(0)
  }
  if (process.argv.includes('--if-raw') && !fs.existsSync(path.join(SHAMELA_DIR, 'manifest.jsonl'))) process.exit(0)
  const tuhfa = buildTuhfa()
  const islamhouse = buildIslamHouse()
  const all = { built: new Date().toISOString(), ...tuhfa, islamhouse }
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, JSON.stringify(all, null, 1) + '\n')
  fs.mkdirSync(path.dirname(APP), { recursive: true })
  fs.writeFileSync(APP, JSON.stringify(all) + '\n')
  // the sample: the first section's items, up to 20 (CLAUDE.md §7)
  const items = tuhfa.sections.flatMap((s) => s.items.map((i) => ({ section: s.id, ...i }))).slice(0, 20)
  fs.mkdirSync(path.dirname(SAMPLE), { recursive: true })
  fs.writeFileSync(SAMPLE, items.map((i) => JSON.stringify(i)).join('\n') + '\n')
  console.log(`tuhfa: ${tuhfa.counts.sections} sections, ${tuhfa.counts.verses} verses, ${tuhfa.counts.notes} notes; islamhouse: ${islamhouse.length} books`)
  console.log(`→ ${path.relative(ROOT, OUT)}, ${path.relative(ROOT, APP)}, ${path.relative(ROOT, SAMPLE)} (${items.length} items)`)
}
