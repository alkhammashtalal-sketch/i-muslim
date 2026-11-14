// «من أقوال السلف» to 365 days (release 1.3, item B7; decision 33 in relay/w1/0072-review-queue/decisions-1.3.md):
// batches of about 60 new sayings, each reviewed independently, then appended in order at the end of
// data/salaf-daily.json, as add-on 0072-add4 §5 ب says: the old order never changes, and the joins are checked (the
// last old card and the first new one, the last new card and the first card of the list).
//
// Every candidate is checked here before it can be appended:
//   - its text is cut from the Shamela page of one of the five books (or, from batch 2, of the four of add166 §3),
//     letter for letter once the edition's diacritics are dropped and the logged fixes (hamza_fixes, app_diacritics,
//     punct_fixes, spelling_fixes) are undone;
//   - its chain is established (decision 33): either every narrator quoted from «تقريب التهذيب» (shamela.ws/book/8609)
//     with his page, or the edition's editor grading that chain in a footnote «إسناده صحيح/حسن», quoted with its page;
//   - no two consecutive days share a sayer or a topic, the joins and the wrap included.
//
//   node scripts/salaf/salaf-batch.mjs <batch.json> --check   check the batch against the list and the cached pages
//   node scripts/salaf/salaf-batch.mjs <batch.json> --append  append it (only after its independent review)
//   node scripts/salaf/salaf-batch.mjs <batch.json> --check --mcp   then each candidate through Shamela's MCP service too, both
//        results side by side (scripts/salaf/shamela-verify.mjs; add-on 0072-add168 §1.4): an extra check, never a replacement
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const DATA = path.join(ROOT, 'data/salaf-daily.json')
/** The pages read from shamela.ws for the batches, cached as they came (data/raw stays outside git). */
export const CACHE = path.join(ROOT, 'data/raw/staging-1.3/salaf/pages')

/** The five books the 26 cards use (CLAUDE.md §2 row ج; add-on 0072-add4), as salaf-build.mjs names them. */
export const BOOKS = {
  8494: { book: 'الزهد', title: 'الزهد', author: 'الإمام أحمد بن حنبل', by: 'للإمام أحمد بن حنبل', died: '241هـ' },
  10495: { book: 'حلية الأولياء وطبقات الأصفياء', title: 'حلية الأولياء', author: 'أبو نعيم الأصبهاني', by: 'لأبي نعيم الأصبهاني', died: '430هـ' },
  12031: { book: 'صفة الصفوة', title: 'صفة الصفوة', author: 'ابن الجوزي', by: 'لابن الجوزي', died: '597هـ' },
  10906: { book: 'سير أعلام النبلاء', title: 'سير أعلام النبلاء', author: 'الذهبي', by: 'للذهبي', died: '748هـ' },
  11363: { book: 'لطائف المعارف', title: 'لطائف المعارف', author: 'ابن رجب الحنبلي', by: 'لابن رجب الحنبلي', died: '795هـ' },
  // add-on 0072-add166 §3 (decision 34): «الزهد» of Ibn al-Mubarak is a fixed source with the same chain rule, and the
  // three like it are studied and enter only what is established. Editions as their Shamela cards state them.
  13028: { book: 'الزهد والرقائق', title: 'الزهد والرقائق', author: 'عبد الله بن المبارك', by: 'لعبد الله بن المبارك', died: '181هـ' },
  21545: { book: 'الزهد', title: 'الزهد', author: 'وكيع بن الجراح', by: 'لوكيع بن الجراح', died: '197هـ' },
  13027: { book: 'الزهد', title: 'الزهد', author: 'هناد بن السري', by: 'لهناد بن السري', died: '243هـ' },
  333: { book: 'المصنف', title: 'المصنف', author: 'ابن أبي شيبة', by: 'لابن أبي شيبة', died: '235هـ' },
  // the same «المصنف» in al-Hut's edition, for a saying whose words al-Shithri's edition breaks with variant marks
  9944: { book: 'المصنف', title: 'المصنف', author: 'ابن أبي شيبة', by: 'لابن أبي شيبة', died: '235هـ' },
}
/** The books of add166 §3, added after the five (their ids, for the batches from batch 2 on). */
export const ADD166_BOOKS = [13028, 21545, 13027, 333, 9944]
/** «تقريب التهذيب» for Ibn Hajar, the book every narrator's grade is quoted from. */
export const TAQRIB = 8609
/** Ibn Hajar's «تعريف أهل التقديس بمراتب الموصوفين بالتدليس» (decision 51): a narrator described with tadlis who
 *  narrates with «عن» or «أنّ» passes when the book puts him in a tier whose concealing the imams tolerated (the first
 *  two), and fails, unless hearing is stated, in a tier they took only with stated hearing (the third on). */
export const TADLIS = 1186
export const TADLIS_TIERS = { الأولى: 'accepted', الثانية: 'accepted', الثالثة: 'hearing', الرابعة: 'hearing', الخامسة: 'hearing' }
const PAGE_URL = /^https:\/\/shamela\.ws\/book\/(\d+)\/(\d+)(?:#(p\d+))?$/
/** The edition's diacritics (fathatan to sukun, and the dagger alif): not shown, and not part of the comparison. */
const DIACRITICS = /[\u064B-\u0652\u0670]/g
/** A narrator's grade in «تقريب التهذيب» that establishes him: ثقة or صدوق (with what Ibn Hajar adds), a Companion,
 *  or Ibn Hajar's words for the greatest (Sa'id ibn al-Musayyib: «أحد العلماء الأثبات الفقهاء الكبار»). */
const ESTABLISHED = /(ثقة|ثقه|صدوق|صحابي|صحابية|له صحبة|أحد العشرة|الأثبات)/
const WEAK = /(ضعيف|متروك|مجهول|مقبول|كذاب|منكر الحديث|لين الحديث|سيء الحفظ|سيىء الحفظ)/

export const stripDiacritics = (s) => s.replace(DIACRITICS, '')

/** The page's text as Shamela gives it (div.nass): the paragraphs by anchor, and the footnotes (p.hamesh). */
export function pageText(html) {
  const m = html.match(/<div class="nass[^"]*" data-page-id="(\d+)" data-page-num="(\d+)">([\s\S]*?)<\/div> <div id="appended_pages">/)
  if (!m) return null
  const body = m[3]
  const paras = {}
  for (const p of body.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    const id = p[1].match(/id="(p\d+)"/)?.[1]
    if (!id) continue
    paras[id] = clean(p[1])
  }
  const hamesh = [...body.matchAll(/<p class="hamesh">([\s\S]*?)<\/p>/g)].map((h) => clean(h[1])).join('\n')
  return { pageId: Number(m[1]), pageNum: Number(m[2]), paras, hamesh }
}
function clean(h) {
  return h
    .replace(/<a href="#p\d+" class="btn_tag[^"]*"[^>]*>[\s\S]*?<\/a>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

/** The cached page for a Shamela URL: data/raw/staging-1.3/salaf/pages/<book>-<page>.html. */
export function cachedPage(url, cache = CACHE) {
  const m = url.match(PAGE_URL)
  if (!m) return null
  const f = path.join(cache, `${m[1]}-${m[2]}.html`)
  if (!fs.existsSync(f)) return null
  return { book: Number(m[1]), page: Number(m[2]), anchor: m[3] ?? null, file: f, ...pageText(fs.readFileSync(f, 'utf8')) }
}

/** The source's words for the card: its text with every logged fix undone, in reverse order. */
export function unfixed(c) {
  let t = c.text
  const fixes = [...(c.hamza_fixes ?? []), ...(c.app_diacritics ?? []).map((d) => ({ from: d.word, to: d.as })), ...(c.punct_fixes ?? []), ...(c.spelling_fixes ?? [])]
  for (const f of fixes.reverse()) {
    if (!t.includes(f.to)) throw new Error(`card ${c.n}: fix «${f.to}» is not in the text`)
    t = t.split(f.to).join(f.from)
  }
  return t
}

/** What is wrong with one candidate, against its cached pages (an empty list when it passes). */
export function checkCandidate(c, cache = CACHE) {
  const err = []
  const b = BOOKS[c.book_id]
  if (!b) err.push(`book ${c.book_id} is not one of the five or of add166 §3`)
  for (const k of ['n', 'topic', 'text', 'attribution', 'attribution_reason', 'sayer', 'book', 'book_title', 'book_id', 'author', 'author_by', 'author_died', 'vol_page', 'url', 'chain'])
    if (c[k] === undefined || c[k] === '') err.push(`no ${k}`)
  if (b && (c.book_title !== b.title || c.author !== b.author || c.author_by !== b.by || c.author_died !== b.died)) err.push('book fields differ from the book')
  if (c.attribution !== 'qala') err.push('attribution is not «qala»')
  if (c.topic && c.topic.split(/\s+/).length > 2) err.push('topic longer than two words')
  if (c.text && c.text.length > 180) err.push('text longer than three lines')
  if (/[\u064B-\u0652\u0670]/.test((c.app_diacritics ?? []).reduce((t, d) => t.split(d.as).join(''), c.text ?? ''))) err.push('edition diacritics in the text')
  const u = new URL(c.url ?? 'http://x')
  if (u.host !== 'shamela.ws') err.push(`url host ${u.host}`)
  if (!PAGE_URL.test(c.url ?? '') || Number(c.url.match(PAGE_URL)[1]) !== c.book_id || !c.url.includes('#p')) err.push('url is not the book page with its paragraph')
  // the text, on its page, in its paragraph
  const pg = c.url ? cachedPage(c.url, cache) : null
  if (!pg) err.push(`page not cached: ${c.url}`)
  else {
    const para = pg.paras[pg.anchor]
    if (!para) err.push(`no paragraph ${pg.anchor}`)
    else {
      let src
      try {
        src = unfixed(c)
      } catch (e) {
        err.push(e.message)
      }
      if (src !== undefined && !stripDiacritics(para).includes(src)) err.push('text is not in its paragraph letter for letter')
      // the report's number in the edition, where the page gives one (al-Zuhd numbers every report)
      const num = stripDiacritics(para).match(/^([٠-٩]+) - /)?.[1]
      if ((num ?? null) !== (c.number ? toArabicDigits(c.number) : null)) err.push(`number ${c.number} ≠ the paragraph's ${num}`)
      if (/[⦗⦘]|\(\d+\)|\([٠-٩]+\)/.test(c.text)) err.push('page break or footnote mark in the text')
    }
    const vp = c.vol_page?.match(/ص(\d+)$/)?.[1]
    if (vp && Number(vp) !== pg.pageNum) err.push(`vol_page ${c.vol_page} ≠ printed page ${pg.pageNum}`)
  }
  // the chain (decision 33)
  const ch = c.chain ?? {}
  if (!ch.isnad) err.push('no isnad')
  const way = ch.way
  if (way === 'taqrib') {
    if (!ch.narrators?.length) err.push('no narrators')
    for (const r of ch.narrators ?? []) {
      if (!r.who || !r.text || !r.ref || !r.url) err.push(`narrator ${r.who}: missing field`)
      const m = r.url?.match(PAGE_URL)
      if (!m || Number(m[1]) !== TAQRIB) err.push(`narrator ${r.who}: not a «تقريب التهذيب» page`)
      // the sayer himself (role «sayer») is quoted to name him, not as a transmitter: in the book, and not weak
      const weak = WEAK.test(r.text ?? '') && !/ثقة|صدوق/.test(r.text ?? '')
      if (weak || (r.role !== 'sayer' && !ESTABLISHED.test(r.text ?? ''))) err.push(`narrator ${r.who}: grade does not establish him`)
      const tp = r.url ? cachedPage(r.url, cache) : null
      if (!tp) err.push(`narrator ${r.who}: page not cached`)
      else if (!Object.values(tp.paras).some((p) => stripDiacritics(p).includes(r.text))) err.push(`narrator ${r.who}: entry not on its page letter for letter`)
      else if (r.ref !== `ص ${toArabicDigits(tp.pageNum)}`) err.push(`narrator ${r.who}: ref ${r.ref} ≠ ص ${toArabicDigits(tp.pageNum)}`)
    }
    // from batch 2: where the edition's editor also grades the report in a footnote of its page (al-Shithri's
    // «المصنف»), his words are quoted beside the Taqrib chain, letter for letter, and only a «صحيح/حسن» grade
    const en = ch.editor_note
    if (en) {
      if (!en.text || !en.by || !en.ref) err.push('editor note: missing field')
      else if (!/^(\([٠-٩]+\) )?(إسناده )?(صحيح|حسن)/.test(en.text)) err.push('editor note does not grade the report «صحيح/حسن»')
      else if (pg && !stripDiacritics(pg.hamesh ?? '').includes(en.text)) err.push('editor note: not in the page footnotes letter for letter')
    }
    // decision 51: each narrator described with tadlis who narrates with «عن» or «أنّ», by his entry and tier in Ibn
    // Hajar's book, both quoted letter for letter from their cached pages
    for (const d of ch.tadlis ?? []) err.push(...tadlisErrors(d, cache))
  } else if (way === 'editor') {
    const g = ch.editor_grade
    if (!g?.text || !g.url || !g.ref || !g.by) err.push('editor grade: missing field')
    else {
      if (!/إسناده (صحيح|حسن)/.test(g.text)) err.push('editor grade is not «إسناده صحيح/حسن»')
      const gp = cachedPage(g.url, cache)
      if (!gp) err.push('editor grade: page not cached')
      else if (!stripDiacritics(gp.hamesh).includes(g.text)) err.push('editor grade: not in the page footnotes letter for letter')
    }
  } else err.push(`chain.way ${way} is neither «taqrib» nor «editor»`)
  return err
}

/** What is wrong with one tadlis entry (decision 51): { who, text, url, ref, tier, tier_text, tier_url, heard? }. */
export function tadlisErrors(d, cache = CACHE) {
  const err = []
  if (!d.who || !d.text || !d.url || !d.ref || !d.tier || !d.tier_text || !d.tier_url) return [`tadlis ${d.who}: missing field`]
  const m = d.url.match(PAGE_URL)
  if (!m || Number(m[1]) !== TADLIS) err.push(`tadlis ${d.who}: not a page of «تعريف أهل التقديس»`)
  const pg = cachedPage(d.url, cache)
  if (!pg) return [...err, `tadlis ${d.who}: page not cached`]
  if (!stripDiacritics(pg.paras[pg.anchor] ?? '').includes(d.text)) err.push(`tadlis ${d.who}: entry not on its page letter for letter`)
  if (d.ref !== `ص ${toArabicDigits(pg.pageNum)}`) err.push(`tadlis ${d.who}: ref ${d.ref} ≠ ص ${toArabicDigits(pg.pageNum)}`)
  // the tier the page sits in (the book's running head, «المرتبة الثانية»), and the book's own words for that tier
  if (!stripDiacritics(pg.hamesh ?? '').includes(`المرتبة ${d.tier}`)) err.push(`tadlis ${d.who}: the page is not in tier ${d.tier}`)
  const tp = cachedPage(d.tier_url, cache)
  if (!tp || !Object.values(tp.paras).some((p) => stripDiacritics(p).includes(d.tier_text))) err.push(`tadlis ${d.who}: tier text not on its page letter for letter`)
  const rule = TADLIS_TIERS[d.tier]
  if (!rule) err.push(`tadlis ${d.who}: unknown tier ${d.tier}`)
  else if (rule === 'hearing' && !d.heard) err.push(`tadlis ${d.who}: tier ${d.tier} is taken only with stated hearing`)
  return err
}

export const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])

/** Consecutive days that share a sayer or a topic, in a list read in its order and wrapped (an empty list when none). */
export function rotationClashes(cards) {
  const out = []
  const key = (c) => c.sayer_key ?? c.sayer
  for (let i = 0; i < cards.length; i++) {
    const a = cards[i]
    const b = cards[(i + 1) % cards.length]
    if (key(a) === key(b)) out.push(`days ${i} and ${(i + 1) % cards.length}: sayer ${key(a)}`)
    if (a.topic === b.topic) out.push(`days ${i} and ${(i + 1) % cards.length}: topic ${a.topic}`)
  }
  return out
}

/** The list with the batch appended in its order: new numbers after every number used so far, days after the last. */
export function appended(data, batch) {
  const used = Math.max(...data.cards.map((c) => c.n), ...(data.replaced ?? []).map((c) => c.n))
  const seen = new Set(data.cards.map((c) => `${c.url}|${c.text}`))
  const cards = [...data.cards]
  batch.candidates.forEach((x, i) => {
    if (seen.has(`${x.url}|${x.text}`)) throw new Error(`candidate ${x.n} is already in the list`)
    // the marfu' check (decisions 41, 42) stays in the batch and its review: its search requests are not links the card shows
    const { source_note, cut_note, marfu_check, ...card } = x
    cards.push({ ...card, n: used + 1 + i, day: data.cards.length + i, ...(cut_note ? { cut_note } : {}) })
  })
  return { ...data, count: cards.length, cards }
}

function main() {
  const mcp = process.argv.includes('--mcp')
  const [file, mode] = process.argv.slice(2).filter((a) => a !== '--mcp')
  if (!file || !['--check', '--append'].includes(mode) || (mcp && mode !== '--check')) throw new Error('usage: node scripts/salaf/salaf-batch.mjs <batch.json> --check [--mcp]|--append')
  const batch = JSON.parse(fs.readFileSync(file, 'utf8'))
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'))
  let bad = 0
  const cached = []
  for (const c of batch.candidates) {
    const e = checkCandidate(c)
    cached.push(e)
    if (e.length) {
      bad++
      console.log(`✗ ${c.n} ${c.sayer}: ${e.join('; ')}`)
    }
  }
  const next = appended(data, batch)
  const clashes = rotationClashes(next.cards)
  for (const x of clashes) console.log(`✗ rotation: ${x}`)
  console.log(`${batch.candidates.length - bad} of ${batch.candidates.length} candidates pass; rotation of ${next.count} days: ${clashes.length ? 'broken' : 'sound'}`)
  // --mcp (add-on 0072-add168 §1.4): the service asked after the cached pages, the two results side by side; a
  // disagreement between them fails the check like any other failure
  if (mcp) return import('./shamela-verify.mjs').then((m) => m.mcpAfterCheck(batch.candidates, cached)).then((ok) => process.exit(bad || clashes.length || !ok ? 1 : 0))
  if (bad || clashes.length) process.exit(1)
  if (mode === '--append') {
    if (!batch.reviewed) throw new Error('the batch has no `reviewed` line: append only after the independent review (decision 33)')
    const note = ` القرار 33 (الإصدار 1.3، ب7): دفعات من نحو 60 قولًا ثابت الإسناد بمراجعة مستقلة لكل دفعة، تُلحق بآخر القائمة (scripts/salaf/salaf-batch.mjs)؛ ولكل قول منها \`chain.way\`: «taqrib» (رجاله بنص «تقريب التهذيب») أو «editor» (حكم محقق الطبعة على إسناده بنصه).`
    if (!next._about.includes('القرار 33')) next._about += note
    fs.writeFileSync(DATA, JSON.stringify(next, null, 1) + '\n')
    console.log(`${DATA}: ${next.count} cards`)
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
