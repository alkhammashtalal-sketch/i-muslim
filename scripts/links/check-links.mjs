// The app-wide link check (add-on 0072-add157 §2.4: «فحص آلي لكل رابط في التطبيق كله … تقرير بالمكسور، وإصلاحه قبل
// الإصدار، واختبار يمنع عودته»). It gathers every link the app shows — the data files (data/*.json: the names, the salaf,
// the named fatwas, the disputed views, the sources page), the lessons' data, and the links written in web/src and the
// Worker's config — with the quote attached to each where there is one, and the HadeethEnc page of every hadith id the
// data names. Then, live, it opens each link (HTTP 200 after redirects, ≤ 2 requests a second per host, one at a time
// per host) and, where a quote is attached, checks the page holds the quoted words (letters only: diacritics, tatweel,
// punctuation and the hamza's seat folded, so an edition's marks do not count as a difference). binothaimeen.net pages
// are drawn in the browser, so their text is read from the site's own API for the lesson id in the link. A binbaz.org.sa
// fatwa link must land on the same fatwa number (the number alone, without its slug, opens another fatwa).
// The result is kept in data/link-snapshot.json (status, final URL, and per quote whether it was found, by its hash); the
// unit test (worker/test/links-157.test.ts) holds the gathered links to it, so a new link not yet checked, or one found
// broken, fails the tests. Live mode is behind LINKS_LIVE=1 in the test, or --live here.
//
//   node scripts/links/check-links.mjs                 cached: the gathered links against the snapshot; exit 1 if any fails
//   node scripts/links/check-links.mjs --live [--write] [--report <file.md>] [--only <host>] [--new]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const SNAPSHOT = path.join(ROOT, 'data/link-snapshot.json')
export const USER_AGENT = 'Mozilla/5.0 (compatible; muslim-app-linkcheck/1.0; at most 2 req/s per host)'

// Links in the code that the app never shows a person (namespaces, placeholders, the app's own hosts, build tools and
// the APIs the server or the app calls for data): not part of this check.
const SKIP = [
  /^https?:\/\/(localhost|127\.0\.0\.1)/,
  /\.invalid\b/,
  /^https?:\/\/www\.w3\.org\//,
  /^https?:\/\/[^/]*\.workers\.dev/,
  /^https?:\/\/(api|shekhapi|shekhcp)\./,
  /^https?:\/\/[^/]*\/api\//,
  /^https?:\/\/((air-quality-)?api\.open-meteo\.com|download\.geonames\.org|nominatim\.)/,
  /\$\{/,
  /\{[A-Z_]+\}/, // a path template the code fills ({PAGE})
  /…/,
  /^https:\/\/verses\.quran\.foundation(\/fonts\/|\/?$)/, // the origin of the page fonts the reader loads, not a link it shows
  /^https:\/\/download\.quranicaudio\.com\/?$/, // an audio origin in the Worker's config, not a link it shows
  /^https?:\/\/(www\.)?google\.com\/maps/,
  /^https?:\/\/maps\.apple\.com/,
]
// A link in prose or code: up to a space, a quote or a bracket, keeping a balanced (…) inside it (Wikimedia's file names).
const URL_RE = /https?:\/\/(?:[^\s"'<>`()[\]\\]|\([^\s"'<>`()]*\))+/g
// Sites that answer an automated client with 403 whatever it asks (a bot wall, not a missing page): their links are
// kept as «opened by hand», never passed as checked, and reported apart (no request is dressed up as a browser).
export const BLOCKING = new Set(['sunnah.com', 'dorar.net', 'collections.si.edu', 'www.si.edu', 'www.metmuseum.org'])
const MEDIA = /\.(mp3|m4a|ogg|wav|woff2?|ttf|otf|png|jpe?g|webp|gif|svg|pdf|zip|json)(\?|#|$)/i

/** A link as the source wrote it, trimmed of what can follow it in prose or code. */
export function cleanUrl(u) {
  let x = u.replace(/&amp;/g, '&')
  for (;;) {
    const y = x.replace(/[\]}>.,;:'"\\»«]+$/, '')
    const z = y.endsWith(')') && (y.match(/\(/g) ?? []).length < (y.match(/\)/g) ?? []).length ? y.slice(0, -1) : y
    if (z === x) return x
    x = z
  }
}

export const shouldCheck = (u) => /^https?:\/\//.test(u) && !SKIP.some((re) => re.test(u))

/** Letters and digits only: the quote and the page compared on what is written, not on an edition's marks. */
export function fold(t) {
  return String(t)
    .normalize('NFC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') // diacritics, Quranic marks, tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ؤ]/g, 'و')
    .replace(/[ئ]/g, 'ي')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ء/g, '')
    .replace(/[٠-٩]+/g, '') // a printed page's number inside the text (shamela's «٢٢٠»), dropped on both sides
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLowerCase()
}
export const quoteKey = (q) => crypto.createHash('sha256').update(fold(q), 'utf8').digest('hex').slice(0, 16)

// ---- gathering ----

// (not hadeethenc.com: the app reads a hadith's text from our data by id; a line beside its link is our own label)
const QUOTE_HOSTS = /^https:\/\/(shamela\.ws|binbaz\.org\.sa|binothaimeen\.net|(www\.)?alifta\.gov\.sa|sunnah\.com)\//

function walkJson(o, visit) {
  if (Array.isArray(o)) return o.forEach((x) => walkJson(x, visit))
  if (!o || typeof o !== 'object') return
  visit(o)
  for (const v of Object.values(o)) walkJson(v, visit)
}

function listFiles(dir, re, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue
      listFiles(p, re, out)
    } else if (re.test(e.name) && !/\.(test|spec)\.[jt]sx?$/.test(e.name)) out.push(p)
  }
  return out
}

/** A fatwa's answer as a quote: its first words (the named fatwas are shown whole; a stretch of them is enough to know
 *  the page is the fatwa). */
const answerQuote = (a) => String(a).replace(/[\uE000-\uF8FF]/g, ' ').split(/\n/).map((x) => x.trim()).find((x) => fold(x).length >= 24)?.slice(0, 160) ?? null

/**
 * Every link the app shows, with its quotes and where it was found: { url, quotes: string[], from: string[] }.
 * `root` is the repository (a test may pass a fixture tree).
 */
export function collectLinks(root = ROOT) {
  const links = new Map()
  const add = (url, from, quote) => {
    url = cleanUrl(url)
    if (!shouldCheck(url)) return
    const l = links.get(url) ?? { url, quotes: [], from: [] }
    if (!l.from.includes(from)) l.from.push(from)
    if (quote && QUOTE_HOSTS.test(url) && fold(quote).length >= 6 && !l.quotes.includes(quote)) l.quotes.push(quote)
    links.set(url, l)
  }
  const rel = (p) => path.relative(root, p)
  const hadithIds = new Set()

  // 1. the data files: every url, and the quote beside it (quote, text; a fatwa's answer)
  for (const f of listFiles(path.join(root, 'data'), /\.json$/).filter((p) => path.dirname(p) === path.join(root, 'data'))) {
    if (path.basename(f) === 'link-snapshot.json') continue
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    walkJson(j, (o) => {
      if (typeof o.url === 'string') {
        const qs = [o.quote, o.text].filter((x) => typeof x === 'string')
        if (typeof o.answer === 'string') qs.push(answerQuote(o.answer))
        if (!qs.length) add(o.url, rel(f))
        for (const q of qs) add(o.url, rel(f), q)
      }
      for (const k of ['hadith_id', 'hadith']) if (typeof o[k] === 'string' && /^\d{3,6}$/.test(o[k])) hadithIds.add(o[k])
    })
    // links in prose fields
    for (const m of fs.readFileSync(f, 'utf8').matchAll(URL_RE)) add(m[0], rel(f))
  }
  // 1b. Hisn al-Muslim from IslamHouse (decision 15 of 1.3): the book's page each language's credit line links
  for (const f of listFiles(path.join(root, 'data/hisn-meanings'), /\.json$/)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (typeof j.source?.url === 'string') add(j.source.url, rel(f))
  }
  // add-on 0072-add269: the second editions (data/hisn-meanings-2) and the other books of adhkar (data/dhikr-books)
  for (const f of listFiles(path.join(root, 'data/hisn-meanings-2'), /\.json$/)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (typeof j.source?.url === 'string') add(j.source.url, rel(f))
  }
  // Talal, 1 Dec 2026 10:33: Hisn al-Muslim from its author's own site, binwahaf.com (data/hisn-meanings-bw)
  for (const f of listFiles(path.join(root, 'data/hisn-meanings-bw'), /\.json$/)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (typeof j.source?.url === 'string') add(j.source.url, rel(f))
  }
  for (const f of listFiles(path.join(root, 'data/dhikr-books'), /\.json$/)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    for (const s of Object.values(j.sources ?? {})) if (typeof s?.url === 'string') add(s.url, rel(f))
  }
  // 2. the lessons' data: Ibn Baz's words with their links, and the HadeethEnc rows each lesson shows
  for (const f of listFiles(path.join(root, 'web/src/lessons'), /\.json$/)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    walkJson(j, (o) => {
      if (typeof o.url === 'string') add(o.url, rel(f), typeof o.text === 'string' ? o.text : null)
    })
    if (j.hadith && typeof j.hadith === 'object') for (const id of Object.keys(j.hadith)) if (/^\d{3,6}$/.test(id)) hadithIds.add(id)
  }
  // 3. links written in the app's code and the Worker's config
  // (links-down.json is this check's own output, not a link the app shows)
  for (const f of [...listFiles(path.join(root, 'web/src'), /\.(tsx?|jsx?|json)$/), ...listFiles(path.join(root, 'worker/src/config'), /\.json$/)]) {
    if (path.basename(f) === 'links-down.json') continue
    for (const m of fs.readFileSync(f, 'utf8').matchAll(URL_RE)) add(m[0], rel(f))
  }
  // 4. the HadeethEnc page of each hadith the data names (the app links /ar/browse/hadith/<id>, web/src/v2/daily/api.ts)
  for (const id of [...hadithIds].sort((a, b) => a - b)) add(`https://hadeethenc.com/ar/browse/hadith/${id}`, 'hadith ids in data')
  return [...links.values()].sort((a, b) => (a.url < b.url ? -1 : 1))
}

// ---- checking ----

const htmlText = (s) =>
  s
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')

/** The site's own text for a link whose page is drawn in the browser (binothaimeen.net: the lesson id at its end). */
export function apiFor(url) {
  const m = url.match(/^https:\/\/binothaimeen\.net\/ar\/voice_library\/lessonDetails\/[^?#]*\/([0-9a-f-]{36})(?:[?#]|$)/)
  if (m) return `https://shekhapi.binothaimeen.net/lessons/audios/show/${m[1]}/0/1?getManySectionsWithAllParent=categories_tree&getAllPaths=1`
  return null
}

/** The live fetcher: { status, final, text } (text only for pages, never a media file's body). */
export async function liveFetch(url, { timeoutMs = 30000 } = {}) {
  const media = MEDIA.test(url)
  const go = async (method, extra = {}) => {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), timeoutMs)
    try {
      return await fetch(url, { method, redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': USER_AGENT, ...extra } })
    } finally {
      clearTimeout(timer)
    }
  }
  let res = media ? await go('HEAD') : await go('GET')
  if (media && (res.status === 405 || res.status === 403 || res.status === 501)) res = await go('GET', { Range: 'bytes=0-0' })
  const out = { status: res.status === 206 ? 200 : res.status, final: res.url }
  if (!media && res.ok) out.text = await res.text()
  else if (res.body) await res.body.cancel().catch(() => {})
  return out
}

const host = (u) => new URL(u).host

/**
 * Checks `links` ({ url, quotes }) with `fetcher(url) → { status, final, text }`, one request at a time per host and at
 * most one each `gapMs` per host (500 ms: two a second). Returns { [url]: { status, ok, final?, quotes?, error? } }.
 */
export async function checkLinks(links, { fetcher = liveFetch, gapMs = 500, log = () => {} } = {}) {
  const byHost = new Map()
  for (const l of links) {
    const h = host(l.url)
    byHost.set(h, [...(byHost.get(h) ?? []), l])
  }
  const last = new Map()
  const polite = async (u) => {
    const h = host(u)
    const wait = (last.get(h) ?? 0) + gapMs - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    last.set(h, Date.now())
    try {
      return await fetcher(u)
    } finally {
      last.set(h, Date.now())
    }
  }
  const results = {}
  await Promise.all(
    [...byHost.values()].map(async (list) => {
      for (const l of list) {
        const r = { status: 0, ok: false }
        try {
          const got = await polite(l.url)
          r.status = got.status
          if (got.final && got.final !== l.url) r.final = got.final
          r.ok = got.status === 200
          if ((got.status === 403 || got.status === 429) && BLOCKING.has(host(l.url))) {
            r.blocked = true
            r.error = 'the site answers automated clients with 403: opened by hand'
            results[l.url] = r
            log(l.url, r)
            continue
          }
          const bb = l.url.match(/^https:\/\/binbaz\.org\.sa\/fatwas\/(\d+)\//)
          if (r.ok && bb && got.final && !new RegExp(`/fatwas/${bb[1]}/`).test(got.final)) {
            r.ok = false
            r.error = `lands on another fatwa: ${got.final}`
          }
          if (l.quotes.length) {
            let text = got.text ?? ''
            const api = apiFor(l.url)
            if (api) {
              const a = await polite(api)
              if (a.status !== 200) throw new Error(`site API ${a.status} for ${api}`)
              const d = JSON.parse(a.text).data
              text = `${d?.title?.ar ?? ''} ${d?.objective?.content?.ar ?? ''}`
            }
            let page = fold(htmlText(text))
            // a quote that runs on to the book's next page on shamela.ws (its reference gives two pages, «ص219–220»)
            const sh = l.url.match(/^https:\/\/shamela\.ws\/book\/(\d+)\/(\d+)/)
            if (sh && l.quotes.some((q) => !page.includes(fold(q)))) {
              const next = await polite(`https://shamela.ws/book/${sh[1]}/${Number(sh[2]) + 1}`).catch(() => null)
              if (next?.status === 200) page += fold(htmlText(next.text ?? ''))
            }
            r.quotes = {}
            for (const q of l.quotes) r.quotes[quoteKey(q)] = page.includes(fold(q))
            if (Object.values(r.quotes).some((x) => !x)) {
              r.ok = false
              r.error = r.error ?? 'quote not on the page'
            }
          }
        } catch (e) {
          r.ok = false
          r.error = String(e?.message ?? e)
        }
        results[l.url] = r
        log(l.url, r)
      }
    }),
  )
  return results
}

/** The gathered links against a snapshot: [{ url, why }] for each link missing from it, failed in it, or whose quote
 *  it has not seen found. */
export function problemsAgainst(links, snapshot) {
  const out = []
  for (const l of links) {
    const r = snapshot.links?.[l.url]
    if (snapshot.held?.[l.url]) continue // reported to Talal, not changed (CLAUDE.md §2: a source link that does not open is asked about, never replaced)
    if (!r) out.push({ url: l.url, why: 'not checked yet (run: node scripts/links/check-links.mjs --live --write)', from: l.from })
    else if (r.blocked && BLOCKING.has(host(l.url))) continue // opened by hand (BLOCKING), reported apart
    else if (!r.ok) out.push({ url: l.url, why: r.error ?? `HTTP ${r.status}`, from: l.from })
    else for (const q of l.quotes) if (r.quotes?.[quoteKey(q)] !== true) out.push({ url: l.url, why: `quote not seen on the page: «${q.slice(0, 60)}»`, from: l.from })
  }
  return out
}

/** The links the app hides while they fail (decision 5 of decisions-1.3: hidden, not replaced): every link of the
 *  snapshot whose last check was not HTTP 200 and was not a bot wall (`blocked`). Written beside the snapshot on --write
 *  to web/src/config/links-down.json, so a link comes back by itself on the first check that finds it open again. */
export const LINKS_DOWN = path.join(ROOT, 'web/src/config/links-down.json')
export function downOf(snapshot) {
  return {
    about: 'Written by scripts/links/check-links.mjs --live --write from data/link-snapshot.json: the links whose last check failed (not a bot wall). The app hides a link here and shows it again when a check finds it open (decision 5, relay/w1/0072-review-queue/decisions-1.3.md). Held equal to the snapshot by worker/test/links-down-d5.test.ts.',
    checked: snapshot.checked ?? null,
    down: Object.entries(snapshot.links ?? {})
      .filter(([, r]) => !r.ok && !r.blocked)
      .map(([u]) => u)
      .sort(),
  }
}

export function readSnapshot(file = SNAPSHOT) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { links: {} }
}

function report(links, results, file) {
  const bad = links.filter((l) => !results[l.url]?.ok && !results[l.url]?.blocked)
  const hosts = new Map()
  for (const l of links) {
    const h = host(l.url)
    const x = hosts.get(h) ?? { all: 0, bad: 0, quotes: 0 }
    x.all++
    x.quotes += l.quotes.length
    if (!results[l.url]?.ok && !results[l.url]?.blocked) x.bad++
    hosts.set(h, x)
  }
  const lines = [
    '# فحص الروابط (الملحق 0072-add157 §2.4)',
    '',
    `- **التاريخ:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (UTC).`,
    `- **الروابط:** ${links.length}، منها ${links.filter((l) => l.quotes.length).length} معها نص يُطابَق (${links.reduce((n, l) => n + l.quotes.length, 0)} نصًّا).`,
    `- **المكسور أو غير المطابق:** ${bad.length}.`,
    '- **الطريقة:** `node scripts/links/check-links.mjs --live --write --report <هذا الملف>`، طلبان في الثانية على الأكثر لكل موقع.',
    '',
    '## حسب الموقع',
    '',
    '| الموقع | الروابط | معها نص | المكسور |',
    '| --- | --- | --- | --- |',
    ...[...hosts.entries()].sort((a, b) => b[1].all - a[1].all).map(([h, x]) => `| ${h} | ${x.all} | ${x.quotes} | ${x.bad} |`),
    '',
    '## لم يُفحص آليًا (يُفتح باليد)',
    '',
    'مواقع تردّ على كل عميل آلي بـ403 أو 429 (جدار حماية، لا صفحة مفقودة). لم نتنكّر بمتصفح لتجاوزه؛ تُفتح هذه باليد.',
    '',
    ...(links.filter((l) => results[l.url]?.blocked).map((l) => `- ${l.url} (${results[l.url].status})`)),
    '',
    '## المكسور',
    '',
    ...(bad.length
      ? ['| الرابط | الحال | أين |', '| --- | --- | --- |', ...bad.map((l) => `| ${l.url} | ${results[l.url]?.error ?? `HTTP ${results[l.url]?.status}`} | ${l.from.slice(0, 3).join('، ')} |`)]
      : ['لا شيء.']),
    '',
  ]
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, lines.join('\n'))
}

async function main() {
  const args = process.argv.slice(2)
  const live = args.includes('--live')
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
  // --new: only the links the snapshot has not checked yet (add-on 0072-add279), merged into it as --only is
  const fresh = args.includes('--new') ? readSnapshot().links ?? {} : null
  const links = collectLinks().filter((l) => (!only || host(l.url) === only) && (!fresh || !fresh[l.url]))
  if (!live) {
    const problems = problemsAgainst(links, readSnapshot())
    for (const p of problems) console.log(`${p.url}\n  ${p.why}\n  in ${p.from.join(', ')}`)
    console.log(`${links.length} links, ${problems.length} problems`)
    process.exit(problems.length ? 1 : 0)
  }
  console.log(`${links.length} links on ${new Set(links.map((l) => host(l.url))).size} hosts`)
  let n = 0
  const results = await checkLinks(links, { log: (u, r) => !r.ok && console.log(`✗ ${u} ${r.error ?? r.status}`) || (++n % 50 === 0 && console.log(`… ${n}`)) })
  if (args.includes('--write')) {
    const snap = readSnapshot()
    snap.about = 'The app-wide link check (add-on 0072-add157 §2.4; scripts/links/check-links.mjs): each link the app shows, its HTTP status after redirects, the final URL when it moved, and for each quote attached to it (by the first 16 hex digits of the SHA-256 of its folded letters) whether the page holds it. Written by --live --write; read by worker/test/links-157.test.ts.'
    snap.checked = new Date().toISOString().slice(0, 10)
    snap.links = only || fresh ? { ...snap.links, ...results } : results
    const sorted = Object.fromEntries(Object.entries(snap.links).sort(([a], [b]) => (a < b ? -1 : 1)))
    const written = { about: snap.about, checked: snap.checked, held: snap.held ?? {}, links: sorted }
    fs.writeFileSync(SNAPSHOT, JSON.stringify(written, null, 1) + '\n')
    fs.writeFileSync(LINKS_DOWN, JSON.stringify(downOf(written), null, 1) + '\n')
  }
  if (args.includes('--report')) report(links, results, path.resolve(args[args.indexOf('--report') + 1]))
  const bad = Object.values(results).filter((r) => !r.ok && !r.blocked).length
  console.log(`${links.length} links, ${bad} broken or without their quote`)
  process.exit(bad ? 1 : 0)
}

if (import.meta.url === `file://${process.argv[1]}`) main()
