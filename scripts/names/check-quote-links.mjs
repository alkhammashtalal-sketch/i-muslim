// Add-on 0072-add157 §1.5: every link the names cards show is opened (HTTP 200) and its page is checked to hold the
// quoted words, before the quote is published. Gentle: one request at a time, a pause between two requests to the
// same host (≥1.1 s), read-only, the pages are not kept (only the result is written).
//   node scripts/names/check-quote-links.mjs [--only <url-substring>] [--out data/names-links.json]
// What it checks (`pairsOf`, shared with worker/test/names-links-157.test.ts through the record it writes):
//   • data/names-quoted.json: each sentence's `quote` on its `url` (the new readings, add157 §1.2);
//   • data/names-enriched.json: each quote's `text` on its `url`, and an `origin` on its own;
//   • data/names-daily.json: what a reading quotes from al-Tabari, on his quran.ksu.edu.sa page of the ayah it names,
//     and from Ibn ʿUthaymin, on the page of his list in «القواعد المثلى» (shamela.ws/book/8874/20); and a card's
//     `pair`, al-Saʿdi's words that pair المعطي and المانع (add-on 0072-add158 §1.4).
// A quote matches when, diacritics, punctuation and the forms of alif, ya and ta marbuta set aside, it is a part of
// the page's text; a quote cut with «…» matches part by part, in order. The record: data/names-links.json, one row per
// (url, quote) with the HTTP status and `found`. The script exits 1 when a row fails; the test refuses a quote whose
// row is missing or failed, so a broken link is not published.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const arg = (k) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? process.argv[i + 1] : null
}
const OUT = path.join(ROOT, arg('--out') ?? 'data/names-links.json')
const ONLY = arg('--only')
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'))

/** The comparison form: no diacritics or tatweel, one alif, ya and ha for ى and ة, letters and digits only. */
export function fold(s) {
  return s
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
/** Every part of the quote (cut at «…» or «...»), in order, in the page text (both folded). */
export function holds(page, quote) {
  let at = 0
  for (const part of quote.split(/…|\.\.\./).map(fold).filter(Boolean)) {
    const i = page.indexOf(part, at)
    if (i < 0) return false
    at = i + part.length
  }
  return true
}
const pageUrl = (u) => u.replace(/#.*$/, '')

/** The (url, quote) pairs the names data shows. */
export function pairsOf(root = ROOT) {
  const r = (f) => (fs.existsSync(path.join(root, f)) ? JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')) : null)
  const out = []
  const quoted = r('data/names-quoted.json')
  for (const [n, e] of Object.entries(quoted?.entries ?? {}))
    for (const sec of ['meaning', 'easy', 'deep'])
      for (const s of e[sec] ?? []) for (const q of s.quotes ?? []) out.push({ url: q.url, quote: q.text, where: `quoted ${n} ${sec}` })
  const enriched = r('data/names-enriched.json')
  for (const [n, e] of Object.entries(enriched?.entries ?? {}))
    for (const sec of ['meaning', 'salaf'])
      for (const q of e[sec] ?? []) {
        out.push({ url: q.url, quote: q.text, where: `enriched ${n} ${sec}` })
        // An `origin` is a pointer («وأصله في …»), not a quote: its page must hold the words the quote cites «…».
        if (q.origin) out.push({ url: q.origin.url, quote: q.text.match(/«([^»]+)»/)?.[1] ?? q.text, where: `enriched ${n} ${sec} origin` })
      }
  const daily = r('data/names-daily.json')
  for (const e of daily?.entries ?? []) {
    // Al-Saʿdi's words that pair المعطي and المانع (add-on 0072-add158 §1.4, scripts/names/add158-pair.mjs).
    if (e.pair) out.push({ url: e.pair.quote.url, quote: e.pair.quote.text, where: `daily ${e.n} pair` })
    const texts = [e.readings.meaning, e.readings.easy, ...e.readings.deep]
    for (const t of texts)
      for (const s of t.split(/(?<=[.!؟])\s+/)) {
        // Ibn ʿUthaymin's words in a reading are from his list in «القواعد المثلى» (add-on 0072-add157 §1).
        if (s.includes('ابن عثيمين'))
          for (const m of s.matchAll(/«([^»]+)»/g))
            if (!/^القواعد المثلى$/.test(m[1])) out.push({ url: 'https://shamela.ws/book/8874/20', quote: m[1], where: `daily ${e.n} uthaymin` })
        if (!s.includes('الطبري')) continue
        const linked = [...s.matchAll(/\|quran:(\d+):(\d+)\}\}/g)].map((m) => [m[1], m[2]])
        const all = [...t.matchAll(/\|quran:(\d+):(\d+)\}\}/g)].map((m) => [m[1], m[2]])
        const [sura, aya] = linked[0] ?? all[0] ?? (e.ayah ? e.ayah.split(':').slice(1) : [])
        for (const m of s.matchAll(/«([^»]+)»/g))
          out.push({ url: `https://quran.ksu.edu.sa/tafseer/tabary/sura${sura}-aya${aya}.html`, quote: m[1], where: `daily ${e.n} tabari` })
      }
  }
  return out
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lastAt = new Map()
async function fetchText(url) {
  const host = new URL(url).host
  const wait = (lastAt.get(host) ?? 0) + 1100 - Date.now()
  if (wait > 0) await sleep(wait)
  lastAt.set(host, Date.now())
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (names link check, i-muslim)' }, redirect: 'follow' })
    const html = await res.text()
    const text = html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
    return { status: res.status, page: fold(text) }
  } catch (e) {
    return { status: 0, page: '', error: String(e) }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pairs = pairsOf().filter((p) => !ONLY || p.url.includes(ONLY))
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).links : []
  const pages = new Map()
  const rows = []
  for (const p of pairs) {
    const u = pageUrl(p.url)
    if (!pages.has(u)) pages.set(u, await fetchText(u))
    const g = pages.get(u)
    rows.push({ url: p.url, quote: p.quote, status: g.status, found: g.status === 200 && holds(g.page, p.quote) })
  }
  const key = (x) => `${x.url}\u0000${x.quote}`
  const merged = new Map(old.map((x) => [key(x), x]))
  for (const x of rows) merged.set(key(x), x)
  const want = new Set(pairsOf().map(key))
  const links = [...merged.values()].filter((x) => want.has(key(x))).sort((a, b) => key(a).localeCompare(key(b)))
  const day = new Date().toISOString().slice(0, 10)
  fs.writeFileSync(
    OUT,
    JSON.stringify(
      {
        _about:
          'The names cards\' links, opened and checked by scripts/names/check-quote-links.mjs (add-on 0072-add157 §1.5): each (url, quote) the names data shows, the HTTP status and whether the page holds the quoted words. worker/test/names-links-157.test.ts refuses a quote without a passing row.',
        checked: day,
        links,
      },
      null,
      1,
    ) + '\n',
  )
  const bad = rows.filter((x) => !x.found)
  console.log(`pages ${pages.size}, quotes ${rows.length}, failed ${bad.length}`)
  for (const b of bad) console.log(`FAIL ${b.status} ${b.url} «${b.quote.slice(0, 60)}…»`)
  process.exit(bad.length ? 1 : 0)
}
