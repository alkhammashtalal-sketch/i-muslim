// «يومك وحفظك» (add-ons 0072-add154, 0072-add163 §٢, 0072-add165 §١): the hadiths the plan's screens quote, copied from
// fixed files as they are, never typed. Writes web/src/v2/wird/wird-hadiths.json, forty.json, state-sources.json and
// pending.json:
//   - taahadu (5907) and adwamuha (66227): the text, grade and attribution in Arabic and in each built language
//     HadeethEnc has them in (data/processed/hadith.jsonl, HadeethEnc v1.7.0; a row whose text is the Arabic's is not
//     a translation and is left out);
//   - sources (65532, 10951, 3449): «المصدر» links of «حالي اليوم», the grade and attribution only (no text on screen);
//   - forty: an-Nawawi's Forty (42), each with its number in the Forty, in two parts (those with both al-Bukhari's and
//     Muslim's numbers, agreed upon, then the rest), each part in the Forty's order:
//       · from HadeethEnc where it has the hadith (FORTY_NUMBER: the series 66510–66541 less Ibn Rajab's additions, and
//         four outside it; matched hadith by hadith with IslamHouse's edition in
//         relay/w1/0072-review-queue/yomak-hifz/verify.md §٧), HadeethEnc's wording winning;
//       · the rest from IslamHouse's Arabic edition (item 5271, its Word file as text by macOS textutil:
//         data/raw/staging-1.3/islamhouse-forty/ar/ar_Forty_Nawawi_Hadith.doc.txt, outside git; fetched by
//         scripts/ingest/islamhouse-forty-fetch.mjs), verbatim and credited: its title, text and takhrij line as the
//         file has them. The file writes two honorifics in the «AGA Arabesque» font, whose glyphs Word's text gives as
//         «τ» and «ρ»: they are written out as the words they draw (HONORIFIC; verify.md §٧);
//   - pending (./pending.json): the khatma's three hadiths and al-Bukhari's number for «تعاهدوا» from Talal's file
//     (data/sources/sunnah-0072/khatma-taahud.json, sunnah.com pages he copied, add-on 0072-add165 §١), and Ibn Rajab's
//     words on hadith 41 («جامع العلوم والحكم») and on the virtuous times («لطائف المعارف»), sliced from the shamela.ws
//     pages kept under data/raw/staging-1.3/shamela-ibn-rajab/ (outside git).
// Each file outside git is read when present; when absent, what was taken from it before is kept from the committed
// JSON (worker/test/wird-0072.test.ts checks it against the file wherever the file is).
//   node scripts/wird/build-hadiths.mjs
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = process.env.HADITH_JSONL ?? path.join(ROOT, 'data/processed/hadith.jsonl')
const OUT = path.join(ROOT, 'web/src/v2/wird/wird-hadiths.json')
const OUT_FORTY = path.join(ROOT, 'web/src/v2/wird/forty.json')
const OUT_SOURCES = path.join(ROOT, 'web/src/v2/wird/state-sources.json')
const OUT_PENDING = path.join(ROOT, 'web/src/v2/wird/pending.json')
/** «أَدْوَمُهَا وَإِنْ قَلَّ»: the five-minute session shows 66227 up to the end of the answer that starts with this word
 *  (the closing «»» after it): a slice of the row, never retyped (add-on 0072-add154 §٣). */
const ADWAMUHA_WORD = 'أَدْوَمُهَا'

export const TAAHADU = '5907'
export const ADWAMUHA = '66227'
export const SOURCES = { travel: '65532', ill: '10951', hayd: '3449' }
/** HadeethEnc's hadiths of the Forty, by their number in it (IslamHouse's edition numbers them; verify.md §٧ matched
 *  each pair by its text). 66535 (41) is in the plan with Ibn Rajab's words on its grade (add-on 0072-add163 §٢.5). The
 *  rest of the series (66536, 66537, 66538, 66541) are Ibn Rajab's additions, not an-Nawawi's 42. */
export const FORTY_NUMBER = {
  '66511': 1, '66512': 3, '66513': 4, '66514': 5, '66515': 6, '66516': 7, '66517': 9, '66518': 10, '66519': 11, '65255': 12,
  '66520': 13, '66521': 17, '4302': 18, '66522': 19, '66523': 20, '66524': 21, '66525': 22, '66526': 23, '66527': 26, '66540': 27,
  '66529': 28, '66530': 29, '66510': 30, '4307': 31, '66531': 32, '66532': 33, '66533': 37, '66534': 38, '4216': 39, '66535': 41,
}
export const FORTY = Object.keys(FORTY_NUMBER)
/** Out of the plan: none, since Ibn Rajab's words on 41 are copied from shamela.ws (add-on 0072-add165 §١). */
export const OUT_OF_PLAN = []
/** IslamHouse's edition of the Forty (item 5271): the numbers HadeethEnc does not have are taken from it. */
export const IH_FORTY = { item: 5271, url: 'https://islamhouse.com/ar/books/5271/' }
const IH_TXT = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-forty/ar/ar_Forty_Nawawi_Hadith.doc.txt')
const IH_MANIFEST = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-forty/MANIFEST.json')
/** The «AGA Arabesque» glyphs of the edition's Word file and the words they draw (verify.md §٧: at each of them in the
 *  thirty hadiths the edition shares with HadeethEnc, HadeethEnc writes these words). */
export const HONORIFIC = { 'τ': 'رضي الله عنه', 'ρ': 'صلى الله عليه وسلم' }
export const TALAL_FILE = 'data/sources/sunnah-0072/khatma-taahud.json'
const SHAMELA = path.join(ROOT, 'data/raw/staging-1.3/shamela-ibn-rajab')
/** Ibn Rajab's words, sliced from shamela.ws's pages as they are (the paragraph's text, its tags removed): the first and
 *  last words of each slice, the book, volume and page in print, and the page with its paragraph. */
export const IBN_RAJAB = {
  hadith41: { file: '10443-1096.html', from: 'تصحيح هذا الحديث', to: 'من وجوه', book: 'جامع العلوم والحكم', volume: 3, page: 1146, url: 'https://shamela.ws/book/10443/1096#p2' },
  times: { file: '11363-169.html', from: 'وإنما ورد النهي', to: 'كما سبق ذكره.', book: 'لطائف المعارف', volume: null, page: 171, url: 'https://shamela.ws/book/11363/169#p3' },
}

/** The built languages and their HadeethEnc code (shared/langs.ts). */
function builtLangs() {
  const src = fs.readFileSync(path.join(ROOT, 'shared/langs.ts'), 'utf8')
  const out = {}
  for (const m of src.matchAll(/\{ code: '([a-z]{2})'[^\n]*?status: 'built'[^\n]*?hadeethenc: (?:'([a-z]{2})'|null)/g)) out[m[1]] = m[2] ?? null
  return out
}

/** The numbers of al-Bukhari's and Muslim's Sahih in a reference field: the first «(N)» after each book's name. */
export function sahihNumbers(reference) {
  const pick = (book) => {
    const at = reference.indexOf(book)
    if (at < 0) return null
    const m = reference.slice(at + book.length).match(/^\s*(?:\([^)]*\/[^)]*\)\s*)?\((\d+)\)/)
    return m ? Number(m[1]) : null
  }
  return { bukhari: pick('صحيح البخاري'), muslim: pick('صحيح مسلم') }
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const committed = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)

/** Talal's file (add-on 0072-add165 §١): the khatma's three hadiths in the order the screen shows them (al-Bukhari 5054,
 *  then Abu Dawud 1394 and al-Tirmidhi 2949) and al-Bukhari's number for «تعاهدوا» (5033): each with its book and
 *  number (from `ref`), text (`matn`), narrator, grade and page as the file has them. */
export const KHATMA_URLS = ['https://sunnah.com/bukhari:5054', 'https://sunnah.com/abudawud:1394', 'https://sunnah.com/tirmidhi:2949']
export const TAAHADU_BUKHARI_URL = 'https://sunnah.com/bukhari:5033'
export function fromTalal(buf) {
  const j = JSON.parse(buf.toString('utf8'))
  const byUrl = new Map(j.hadiths.map((h) => [h.url, h]))
  const quote = (url) => {
    const h = byUrl.get(url)
    if (!h) throw new Error(`${TALAL_FILE}: no hadith at ${url}`)
    const m = h.ref.match(/^(.*\S)\s+(\d+)$/)
    if (!m) throw new Error(`${TALAL_FILE}: no number in «${h.ref}»`)
    return { book: m[1], number: Number(m[2]), text: h.matn, rawi: h.rawi, grade: h.grade, source: h.url }
  }
  const t = quote(TAAHADU_BUKHARI_URL)
  if (t.book !== 'صحيح البخاري') throw new Error(`${TAAHADU_BUKHARI_URL} is not al-Bukhari's`)
  return { khatma: KHATMA_URLS.map(quote), taahaduBukhari: t.number }
}

const ENTITY = { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'", nbsp: ' ' }
const unescape = (t) =>
  t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => (e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITY[e] ?? all))
/** A slice of a shamela.ws page as the page has it: the paragraph holding `from`, its tags removed, from `from` to the
 *  end of `to`. */
export function shamelaSlice(html, { from, to }) {
  const at = html.indexOf('class="nass')
  const end = html.indexOf('</div>', at)
  if (at < 0 || end < 0) throw new Error('no text block on the page')
  const paras = html.slice(at, end).split('</p>').map((p) => unescape(p.replace(/<[^>]+>/g, '')))
  const para = paras.find((p) => p.includes(from))
  if (!para) throw new Error(`«${from}» is not on the page`)
  const i = para.indexOf(from)
  const j = para.indexOf(to, i)
  if (j < 0) throw new Error(`«${to}» is not after «${from}»`)
  return para.slice(i, j + to.length)
}

/** IslamHouse's edition of the Forty from its Word file's text: each hadith by its heading («الحديث الأول» …), its title
 *  (the line after the heading, or on the heading's line), its text and its takhrij line, as the file writes them (each
 *  line's outer spaces and the title's outer quotation marks taken off; the honorifics' glyphs written out). */
export function ihHadiths(txt) {
  const lines = txt.replace(/\f/g, '\n').split('\n')
  const heads = lines.flatMap((l, i) => (/^الحديث ال\S+/.test(l) ? [i] : []))
  const glyphs = (t) => t.replace(/[τρ]/g, (g) => HONORIFIC[g])
  return heads.map((at, k) => {
    const block = lines.slice(at, heads[k + 1] ?? lines.length).map((l) => l.trim())
    const body = block.slice(1).filter((l) => l && !/^PAGE\s+\d+$/.test(l) && l !== 'متن الأربعين النووية')
    const inline = block[0].match(/^الحديث (?:\S+(?: و\S+)?)\s*(".*")\s*$/)
    const title = (inline ? inline[1] : body.shift()).replace(/^"\s*|\s*"$/g, '')
    // the takhrij: the last line, or the end of the text's line from «رَوَاهُ» when the file writes them on one line
    let rest = body.slice()
    let takhrij = rest.pop()
    if (!rest.length) {
      const cut = takhrij.lastIndexOf('رَوَاهُ')
      rest = [takhrij.slice(0, cut).trimEnd()]
      takhrij = takhrij.slice(cut)
    }
    return { n: k + 1, title: glyphs(title), text: glyphs(rest.join('\n')), takhrij: glyphs(takhrij) }
  })
}
/** The al-Bukhari and Muslim numbers the edition's takhrij gives («الْبُخَارِيُّ [رقم:N]», «مُسْلِمٌ [رقم:N]»). */
export function ihNumbers(takhrij) {
  const bare = takhrij.replace(/[ً-ْٰ]/g, '')
  const pick = (w) => {
    const m = bare.match(new RegExp(`${w}\\s*\\[رقم:\\s*(\\d+)\\]`))
    return m ? Number(m[1]) : null
  }
  return { bukhari: pick('البخاري'), muslim: pick('مسلم') }
}

async function main() {
  const langs = builtLangs()
  const want = new Set([TAAHADU, ADWAMUHA, ...Object.values(SOURCES), ...FORTY, ...OUT_OF_PLAN])
  const rows = {} // id → lang → row
  const rl = readline.createInterface({ input: fs.createReadStream(SRC, 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) {
    const m = line.match(/"id":"(\d+)"/)
    if (!m || !want.has(m[1])) continue
    const r = JSON.parse(line)
    ;(rows[r.id] ??= {})[r.lang] = r
  }
  const ar = (id) => {
    const r = rows[id]?.ar
    if (!r) throw new Error(`hadith ${id}: no Arabic row in ${SRC}`)
    return r
  }
  /** Each built language's own row, when it is a translation (its text is not the Arabic's). */
  const translated = (id, fields) => {
    const out = {}
    for (const [code, he] of Object.entries(langs)) {
      if (code === 'ar' || !he) continue
      const r = rows[id]?.[he]
      if (!r || r.hadeeth === ar(id).hadeeth || r.title === ar(id).title) continue
      out[code] = Object.fromEntries(fields.map((f) => [f, r[f]]))
    }
    return out
  }
  const quote = (id) => {
    const r = ar(id)
    return { id, text: r.hadeeth, grade: r.grade, attribution: r.attribution, ...sahihNumbers(r.reference), tr: translated(id, ['hadeeth', 'grade', 'attribution']) }
  }
  const source = (id) => {
    const r = ar(id)
    return { id, grade: r.grade, attribution: r.attribution, ...sahihNumbers(r.reference), tr: translated(id, ['grade', 'attribution']) }
  }
  const fromHe = FORTY.map((id) => {
    const r = ar(id)
    if (!['sahih', 'hasan'].includes(r.class)) throw new Error(`hadith ${id}: class ${r.class} is not sahih or hasan`)
    const n = sahihNumbers(r.reference)
    return { id, n: FORTY_NUMBER[id], part: n.bukhari && n.muslim ? 'agreed' : 'others', title: r.title, text: r.hadeeth, grade: r.grade, attribution: r.attribution, ...n, tr: translated(id, ['title', 'grade', 'attribution']) }
  })
  // the numbers HadeethEnc does not have, from IslamHouse's edition (or, without its file here, as written before)
  const taken = new Set(Object.values(FORTY_NUMBER))
  let fromIh
  if (fs.existsSync(IH_TXT)) {
    const all = ihHadiths(fs.readFileSync(IH_TXT, 'utf8'))
    if (all.length < 42) throw new Error(`${IH_TXT}: ${all.length} hadiths, fewer than 42`)
    const file = committed(IH_MANIFEST)?.files.find((f) => f.type === 'DOC')
    fromIh = all
      .filter((h) => h.n <= 42 && !taken.has(h.n))
      .map((h) => {
        const n = ihNumbers(h.takhrij)
        return {
          id: `ih${IH_FORTY.item}-${h.n}`,
          n: h.n,
          part: n.bukhari && n.muslim ? 'agreed' : 'others',
          title: h.title,
          text: h.text,
          // the edition prints no grade of its own: its takhrij line is shown as written (with a grade where it has one)
          grade: '',
          attribution: h.takhrij,
          ...n,
          tr: {},
          source: { name: 'IslamHouse.com', url: IH_FORTY.url, file: file ? path.basename(new URL(file.url).pathname) : null, updated: file?.updated_at ?? null, sha256: file?.sha256 ?? null },
        }
      })
  } else {
    fromIh = (committed(OUT_FORTY)?.forty ?? []).filter((f) => f.source)
  }
  const forty = [...fromHe, ...fromIh]
  forty.sort((a, b) => (a.part === b.part ? a.n - b.n : a.part === 'agreed' ? -1 : 1))
  if (forty.length !== 42 || new Set(forty.map((f) => f.n)).size !== 42) throw new Error(`the Forty: ${forty.length} hadiths`)

  // the registered slots: Talal's file and Ibn Rajab's words (or, without them here, as written before)
  const before = committed(OUT_PENDING)
  const talal = path.join(ROOT, TALAL_FILE)
  const fromFile = fs.existsSync(talal)
    ? (() => {
        const buf = fs.readFileSync(talal)
        return { file: TALAL_FILE, sha256: sha256(buf), ...fromTalal(buf) }
      })()
    : { file: before.file, sha256: before.sha256, khatma: before.khatma, taahaduBukhari: before.taahaduBukhari }
  const rajab = (key) => {
    const spec = IBN_RAJAB[key]
    const f = path.join(SHAMELA, spec.file)
    if (!fs.existsSync(f)) return (key === 'hadith41' ? before?.hadith41?.ibnRajab : before?.ibnRajab) ?? null
    return { text: shamelaSlice(fs.readFileSync(f, 'utf8'), spec), author: 'ابن رجب', book: spec.book, volume: spec.volume, page: spec.page, url: spec.url }
  }
  const pending = {
    ...fromFile,
    why: "add-on 0072-add165 §١: the khatma's hadiths and al-Bukhari's number for «تعاهدوا» from Talal's file (sunnah.com pages he copied); Ibn Rajab's words from shamela.ws, letter for letter",
    fortyTotal: 42,
    hadith41: { id: '66535', n: 41, ibnRajab: rajab('hadith41') },
    ibnRajab: rajab('times'),
  }

  const out = {
    _about:
      "scripts/wird/build-hadiths.mjs: the hadiths of «يومك وحفظك» copied as they are from data/processed/hadith.jsonl (HadeethEnc v1.7.0) and, for the numbers of an-Nawawi's Forty HadeethEnc does not have, from IslamHouse.com's edition (item 5271); checked by worker/test/wird-0072.test.ts. The khatma's hadiths and Ibn Rajab's words are in ./pending.json.",
    version: ar(TAAHADU).version,
    taahadu: quote(TAAHADU),
    adwamuha: (() => {
      const q = quote(ADWAMUHA)
      const word = q.text.indexOf(ADWAMUHA_WORD)
      const end = word < 0 ? -1 : q.text.indexOf('»', word)
      if (end < 0) throw new Error('66227: the answer «أدومها وإن قل» is not in the row')
      return { ...q, cut: q.text.slice(0, end + 1) }
    })(),
    fortyIds: forty.map((f) => f.id),
    outOfPlan: OUT_OF_PLAN,
  }
  fs.writeFileSync(OUT, JSON.stringify(out) + '\n')
  // The registered slots, in a small file of their own (the khatma's page reads it in the main bundle).
  fs.writeFileSync(OUT_PENDING, JSON.stringify(pending, null, 1) + '\n')
  // «حالي اليوم»'s links in a small file of their own («أهدافي» reads them; the rest is in the plan's chunk).
  fs.writeFileSync(OUT_SOURCES, JSON.stringify({ _about: out._about, version: out.version, sources: Object.fromEntries(Object.entries(SOURCES).map(([k, id]) => [k, source(id)])) }) + '\n')
  // The Forty in a file of its own, read only when its screen opens.
  fs.writeFileSync(OUT_FORTY, JSON.stringify({ _about: out._about, version: out.version, forty }) + '\n')
  for (const f of [OUT, OUT_SOURCES, OUT_FORTY, OUT_PENDING]) console.log(`${path.relative(ROOT, f)}: ${fs.statSync(f).size} bytes`)
  console.log(`${forty.length} of the Forty: ${fromHe.length} from HadeethEnc, ${fromIh.length} from IslamHouse (${forty.filter((f) => f.part === 'agreed').length} agreed upon)`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
