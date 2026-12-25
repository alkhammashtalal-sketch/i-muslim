import fs from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'
import { ACCEPTED } from '../../src/quran/accepted-diffs'

// The mushaf prints as packages in tests (Talal, 5 Nov 2026: optional downloads from Quran Foundation's documented
// CDN). Nothing is asked of QF's CDN in a test unless REAL_CDN=1: each request to https://verses.quran.foundation gets
// the same file from web/public/qcf (scripts/qf/mushaf-assets.mjs fetched them there from that CDN, byte for byte; the
// app's SHA-256 manifest checks them as it would the CDN's).
//
// The pages' words are never asked of a server either: ours answers «off» for them since 13 December 2026 (QF_PAGES,
// docs/REMOTE-SWITCHES.md) until the deploy that goes with 1.4.0. They are put together here, in the shape our server
// gives them (worker/src/qf-extras.ts), from what is on this Mac, outside git: QUL's saved layouts of the 1422 and the
// 1405 print (data/sources/qul-layouts: each word's place in its ayah, its kind, its line and its glyph code) and the
// Complex's own words (public/uthmani/hafs.json), with QF's writing where src/quran/accepted-diffs.ts says it differs.
// The reader then checks every page of them as it checks the server's (qcf-match.ts).
const PUB = path.resolve(import.meta.dirname, '../../public')
const LAYOUTS = path.resolve(import.meta.dirname, '../../../data/sources/qul-layouts')
const layoutFile = (codes: 'v1' | 'v2', page: number) => path.join(LAYOUTS, `${codes}-pages/p${page}.html`)
export const fontsHere =
  ['qcf/v4/p604.woff2', 'qcf/v2/p604.woff2', 'qcf/v1/p604.woff2', 'qcf/surah-names-v1.woff2', 'mushaf/nashr/QCF4_QBSML.ttf', 'uthmani/hafs.json'].every((f) => fs.existsSync(path.join(PUB, f))) &&
  (['v1', 'v2'] as const).every((codes) => fs.existsSync(layoutFile(codes, 604)))

export type PageWord = { s: number; a: number; p: number; t: string; c: string; l: number; u: string | null; q: string | null }
let complex: { suras: { ayat: { words: string[] }[] }[] } | null = null
/** The words of an ayah as QF writes them: the Complex's, but for the rows of accepted-diffs.ts (one word for two of
 *  the Complex's, two for one, or one written otherwise). */
function qfWords(sura: number, aya: number): string[] {
  complex ??= JSON.parse(fs.readFileSync(path.join(PUB, 'uthmani/hafs.json'), 'utf8'))
  const own = complex!.suras[sura - 1].ayat[aya - 1].words
  const rows = ACCEPTED.filter((x) => x.print === 'v2' && x.key === `${sura}:${aya}`)
  const out: string[] = []
  for (let i = 0; i < own.length; ) {
    const row = rows.find((x) => x.at === out.length + 1)
    out.push(...(row ? row.qf : [own[i]]))
    i += row ? row.complex.length : 1
  }
  return out
}
const digits = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))
const LINE_OR_WORD = /<div class="line-container" data-line="(\d+)">|<span class="char\s+(?:[\w-]+\s+)*?char-([\w-]+)\s*"\s+id="word-\d+"\s+data-word-id="\d+"\s+data-location="(\d+):(\d+):(\d+)"[^>]*>\s*<a[^>]*>\s*(.*?)\s*<\/a>/gs
/** A page of a print as GET /api/qf/page/:n[?v=1] answers it. */
export function pageWords(codes: 'v1' | 'v2', page: number): PageWord[] {
  const words: PageWord[] = []
  let line = 0
  for (const [, l, t, s, a, p, c] of fs.readFileSync(layoutFile(codes, page), 'utf8').matchAll(LINE_OR_WORD))
    if (l) line = Number(l)
    else words.push({ s: Number(s), a: Number(a), p: Number(p), t, c, l: line, u: null, q: null })
  const of = (w: PageWord) => `${w.s}:${w.a}`
  // «بعد ما» in three ayat (rows 1, 2 and 4 of accepted-diffs.ts): two words on QUL's page, one word of two glyphs in QF's
  for (const row of ACCEPTED.filter((x) => x.print === 'v2' && x.page === page && x.qf.length === 1 && x.complex.length === 2)) {
    const own = words.filter((w) => w.t === 'word' && of(w) === row.key)
    if (own.length === qfWords(own[0].s, own[0].a).length) continue
    const [one, two] = [own[row.at - 1], own[row.at]]
    one.c = `${one.c} ${two.c}`
    words.splice(words.indexOf(two), 1)
    for (const w of words) if (of(w) === row.key && w.p > two.p) w.p--
  }
  for (const w of words) w.u = w.q = w.t === 'end' ? digits(w.a) : (qfWords(w.s, w.a)[w.p - 1] ?? null)
  return words
}

export type Cdn = { urls: string[]; delayMs?: number; swap?: (url: string) => string | null }
/** QF's CDN, from the local copies. `swap`: answer a URL with another local file (an integrity test). */
export async function routeCdn(page: Page, o: Cdn = { urls: [] }) {
  if (process.env.REAL_CDN === '1') {
    page.on('request', (r) => r.url().startsWith('https://verses.quran.foundation/') && o.urls.push(r.url()))
    return o
  }
  await page.route('https://verses.quran.foundation/**', async (r) => {
    const url = r.request().url()
    o.urls.push(url)
    if (o.delayMs) await new Promise((x) => setTimeout(x, o.delayMs))
    const m = url.match(/\/hafs\/(v1|v2)\/woff2\/p(\d+)\.woff2$/) ?? url.match(/\/hafs\/(v4)\/colrv1\/woff2\/p(\d+)\.woff2$/)
    const rel = o.swap?.(url) ?? (m ? `qcf/${m[1]}/p${m[2]}.woff2` : url.endsWith('/surah-names/v1/sura_names.woff2') ? 'qcf/surah-names-v1.woff2' : null)
    if (!rel) return r.fulfill({ status: 404, body: '' })
    return r.fulfill({ status: 200, path: path.join(PUB, rel), headers: { 'content-type': 'font/woff2', 'access-control-allow-origin': '*' } })
  })
  return o
}

/** The pages' words as our server gives them with its pages on: a page's own answer, and the Content Sync route, 'off'
 *  («sync_off») or 'on' (the same rows). A spec that answers one of these itself adds its route after this one. */
export async function routeSync(page: Page, mode: 'off' | 'on') {
  await page.route(/\/api\/qf\/extras$/, (r) => r.fulfill({ json: { reciters: false, pages: true, sync: mode === 'on' } }))
  await page.route(/\/api\/qf\/page\/(\d+)(\?v=1)?$/, (r) => {
    const [, n, v1] = r.request().url().match(/\/page\/(\d+)(\?v=1)?$/)!
    const codes = v1 ? 'v1' : 'v2'
    return r.fulfill({ json: { page: Number(n), words: pageWords(codes, Number(n)), font: codes, source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } })
  })
  await page.route(/\/api\/qf\/mushaf\/(v1|v2)\?from=(\d+)&to=(\d+)$/, (r) => {
    if (mode === 'off') return r.fulfill({ status: 404, json: { ok: false, error: 'sync_off' } })
    const [, codes, from, to] = r.request().url().match(/\/api\/qf\/mushaf\/(v1|v2)\?from=(\d+)&to=(\d+)$/)!
    const pages: Record<string, PageWord[]> = {}
    for (let n = Number(from); n <= Number(to); n++) pages[String(n)] = pageWords(codes as 'v1' | 'v2', n)
    return r.fulfill({ json: { codes, resource: { group: 'mushafs', id: codes === 'v1' ? 2 : 1 }, sync_sequence: null, fetched: new Date().toISOString(), pages } })
  })
}

/** Downloads prints through the app's own package manager (the same code the sheet's button runs). */
export async function installPrints(page: Page, keys: ('v4' | 'v2' | 'v1')[]) {
  return page.evaluate(async (ks) => {
    const m = await import('/src/quran/mushaf/packages.ts')
    for (const k of ks) await m.packages().download(k)
    return ks.map((k) => m.packages().view(k))
  }, keys)
}
