// Our Worker's read routes answered in the e2e specs from the rows its D1 is loaded from (data/processed, outside git),
// in the Worker's own shapes, so a spec runs on vite dev or a preview with no server and no network:
//   GET /api/hadith/:id?lang=xx       { ar, tr? }              worker/src/hadith.ts toHadith
//   GET /api/passage/quran:S:A[?with=katheer] PassageResponse   worker/src/passage.ts getPassage (its ayahTafsir; Ibn
//                                                               Kathir from data/processed/tafsir-katheer.sql, D1's load)
//   GET /api/sura/:n, GET /api/suras  SuraResponse, SuraSummary worker/src/reader.ts getSura, listSuras
//   GET /api/quarters                 Quarter[] (240)           worker/src/quarters.ts getQuarters (its positions, its cut)
//   GET /api/adhkar/:category?lang=xx { category, items }       worker/src/adhkar.ts handleAdhkar (its rules and data)
//   GET /api/starter/:step/stories    StoriesResponse           worker/src/starter.ts (buildStories over the rows)
//   GET /api/qudsi/today?lang=xx      QudsiDay                  worker/src/qudsi.ts (qudsiRoute, from the samples)
// Every text is the row's as stored (no text is written here); a route the rows cannot answer gets the Worker's 404.
// Without data/processed (GitHub's runners) workerRoutes routes nothing and the server under test answers, as before;
// a spec that reads the rows itself skips there (HAVE_ROWS). PROCESSED_DIR names another folder of the rows (a worktree
// has none of its own). A spec that tests a gesture and not the content may ask for `samples`: without the rows, the
// routes answer from the repository's own test samples (data/samples, the same rows' format, 20 ayat and 19 hadiths),
// and a route the samples cannot answer gets the Worker's 404, so such a spec runs with no server at all.
import fs from 'node:fs'
import path from 'node:path'
import type { Page, Route } from '@playwright/test'
import { ayahTafsir, htmlParagraphs, KATHEER_NAME, katheerUrl } from '../../../worker/src/passage'
import type { Quarter } from '../../../worker/src/quarters'
import meta from '../../src/v2/reading/quran-meta.json' with { type: 'json' }
import { ADHKAR_CATEGORIES, highlightFor, MAX, strip, type HighlightEntry } from '../../../worker/src/adhkar-rules'
import { buildStories, entryFor, type StoryRow } from '../../../worker/src/starter-rules'
import { narratorLine } from '../../../worker/src/qudsi-text'
import categories from '../../../worker/src/config/hadith-categories.json' with { type: 'json' }
import counts from '../../../data/adhkar-counts.json' with { type: 'json' }
import highlights from '../../../data/adhkar-highlights.json' with { type: 'json' }
import split from '../../../data/adhkar-split.json' with { type: 'json' }
import starterFile from '../../../data/starter-stories.json' with { type: 'json' }

const PROCESSED = process.env.PROCESSED_DIR || path.resolve(import.meta.dirname, '../../../data/processed')
const SAMPLES = path.resolve(import.meta.dirname, '../../../data/samples')
export const HAVE_ROWS = fs.existsSync(path.join(PROCESSED, 'hadith.jsonl')) && fs.existsSync(path.join(PROCESSED, 'quran.jsonl'))
/** The rows answered from: data/processed, else (a spec that asked for them) data/samples. */
let fromSamples = false
const HADITH_ROWS = () => (fromSamples ? path.join(SAMPLES, 'hadith.sample.jsonl') : path.join(PROCESSED, 'hadith.jsonl'))
const QURAN_ROWS = () => (fromSamples ? path.join(SAMPLES, 'quran.sample.jsonl') : path.join(PROCESSED, 'quran.jsonl'))

type Row = Record<string, unknown>

// hadith.jsonl is 300 MB: indexed once by (id, lang) to each line's place, a row parsed when asked for.
let hadithBuf: Buffer | null = null
let hadithAt: Map<string, [number, number]> | null = null
function hadithIndex() {
  if (hadithAt) return hadithAt
  hadithBuf = fs.readFileSync(HADITH_ROWS())
  hadithAt = new Map()
  let at = 0
  while (at < hadithBuf.length) {
    let nl = hadithBuf.indexOf(10, at)
    if (nl < 0) nl = hadithBuf.length
    const head = hadithBuf.toString('latin1', at, Math.min(nl, at + 160))
    const lang = head.match(/"lang": ?"([a-z]{2,3})"/)?.[1]
    const id = head.match(/"id": ?"(\d+)"/)?.[1]
    if (lang && id) hadithAt.set(`${id}:${lang}`, [at, nl])
    at = nl + 1
  }
  return hadithAt
}
/** A HadeethEnc row as data/processed/hadith.jsonl has it (the row D1 holds). */
export function hadithRow(id: string, lang: string): Row | undefined {
  const at = hadithIndex().get(`${id}:${lang}`)
  return at ? (JSON.parse(hadithBuf!.toString('utf8', at[0], at[1])) as Row) : undefined
}
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
/** A row as GET /api/hadith/:id sends it (worker/src/hadith.ts toHadith; D1's `text` and `intro` are the file's
 *  `hadeeth` and `hadeeth_intro`). */
export const hadithOut = (r: Row) => ({
  id: r.id, lang: r.lang, title: r.title, text: r.hadeeth, intro: r.hadeeth_intro, attribution: r.attribution, grade: r.grade, explanation: r.explanation,
  hints: list<string>(r.hints).filter((h) => typeof h === 'string' && h.trim()),
  words: list<{ word: string }>(r.words_meanings).filter((w) => w && typeof w.word === 'string'),
  reference: r.reference, categories: list<string | number>(r.categories).map(String), class: r.class, tier: r.tier, version: r.version,
  mawquf: r.mawquf === true || r.mawquf === 1,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
/** GET /api/hadith/:id?lang=xx: the Arabic row and, outside Arabic, the language's row where HadeethEnc has it. */
export function hadithPair(id: string, lang = 'ar') {
  const ar = hadithRow(id, 'ar')
  if (!ar) return null
  const tr = lang !== 'ar' ? hadithRow(id, lang) : undefined
  return { ar: hadithOut(ar), ...(tr ? { tr: hadithOut(tr) } : {}) }
}

let quran: Row[] | null = null
const ayat = () => (quran ??= fs.readFileSync(QURAN_ROWS(), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Row))
const ayah = (s: number, a: number) => ayat().find((r) => Number(r.sura) === s && Number(r.aya) === a)
const suraAyat = (n: number) => ayat().filter((r) => Number(r.sura) === n)
const hasBasmala = (n: number) => n !== 1 && n !== 9

/** GET /api/suras. */
export function surasOut() {
  const out: { n: number; name: string; ayat: number; page: number }[] = []
  for (const r of ayat()) {
    const n = Number(r.sura)
    const last = out[out.length - 1]
    if (last?.n === n) last.ayat++
    else out.push({ n, name: String(r.sura_name), ayat: 1, page: Number(r.page) })
  }
  return out
}
/** GET /api/sura/:n[?en=1] (the meaning in another language, ?ml=, is not in these rows: none is sent). */
export function suraOut(n: number, withEn = false) {
  const rows = suraAyat(n)
  if (!rows.length) return null
  return {
    n, name: String(rows[0].sura_name), basmala: hasBasmala(n) ? String(ayah(1, 1)!.text) : null,
    ayat: rows.map((r) => ({ aya: Number(r.aya), id: r.id, text: r.text, page: Number(r.page), ...(withEn ? { text_en: r.text_en } : {}) })),
  }
}
// web/src/v2/reading/meta.ts firstWords, which the Worker's quarters use: that module imports its JSON without the
// attribute Node asks for, so the specs cannot load it; the same lines here (up to the first mark a reader may stop at, else
// the whole ayah).
function firstWords(text: string): { cut: string; more: boolean } {
  const tokens = text.trim().split(/\s+/)
  const stop = tokens.findIndex((t) => /[\u06d6\u06d7\u06d8\u06da\u06db]/.test(t))
  const n = stop < 0 ? tokens.length : stop + 1
  return { cut: tokens.slice(0, n).join(' '), more: n < tokens.length }
}
/** GET /api/quarters: each quarter's opening words cut from its ayah's row, as worker/src/quarters.ts cuts them. */
export function quartersOut(): Quarter[] {
  return (meta.quarters as [number, number][]).flatMap(([sura, aya], q) => {
    const r = ayah(sura, aya)
    if (!r) return []
    const w = firstWords(String(r.text))
    return [{ q, sura, aya, page: Number(r.page), first: w.cut, more: w.more }]
  })
}
// Ibn Kathir as tafsir_books holds it: data/processed/tafsir-katheer.sql, one row a line ('katheer', S, A, '<p>…</p>').
let katheer: Map<string, string> | null = null
function katheerOf(s: number, a: number, suraName: string) {
  if (!katheer) {
    katheer = new Map()
    const f = path.join(PROCESSED, 'tafsir-katheer.sql')
    if (fs.existsSync(f))
      for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
        const m = l.match(/^\('katheer', (\d+), (\d+), '([\s\S]*)'\)[,;]?$/)
        if (m) katheer.set(`${m[1]}:${m[2]}`, m[3].replace(/''/g, "'"))
      }
  }
  const paragraphs = htmlParagraphs(katheer.get(`${s}:${a}`) ?? '')
  if (!paragraphs.length) return []
  return [{ key: 'katheer', name: KATHEER_NAME, text: paragraphs.join('\n\n'), paragraphs, ref: `${KATHEER_NAME} – ${suraName}: ${a}`, url: katheerUrl(s, a) }]
}

/** GET /api/passage/quran:S:A[?with=katheer]: the ayah, two ayat around it, al-Muyassar and al-Saʿdi, and Ibn Kathir when asked. */
export function passageOut(id: string, opts: { katheer?: boolean } = {}) {
  const m = id.match(/^quran:(\d{1,3}):(\d{1,3})$/)
  if (!m) return null
  const [s, a] = [Number(m[1]), Number(m[2])]
  const r = ayah(s, a)
  if (!r) return null
  const ctx = (x: Row) => ({ id: x.id, text: x.text, ...(x.text_en ? { text_en: x.text_en } : {}), ref: x.ref })
  const near = suraAyat(s).filter((x) => Math.abs(Number(x.aya) - a) <= 2)
  const suraName = String(r.sura_name)
  return {
    id: r.id, kind: 'ayah', text: r.text, ...(r.text_en ? { text_en: r.text_en } : {}), ref: r.ref, url: r.url, verified: true,
    before: near.filter((x) => Number(x.aya) < a).map(ctx),
    after: near.filter((x) => Number(x.aya) > a).map(ctx),
    tafsir: [...ayahTafsir({ aya: a, url: String(r.url) } as Parameters<typeof ayahTafsir>[0], r, suraName), ...(opts.katheer ? katheerOf(s, a, suraName) : [])],
    ayah: { sura: s, aya: a, page: Number(r.page), suraName, suraAyat: suraAyat(s).length, ...(typeof r.url_en === 'string' ? { urlEn: r.url_en } : {}) },
  }
}

const ADHKAR_LANGS = new Set(['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az'])
const ENTRIES = new Map((highlights.highlights as HighlightEntry[]).map((h) => [h.id, h]))
/** GET /api/adhkar/:category?lang=xx: the category's sahih and hasan hadiths, with the reviewed highlights and counts. */
export function adhkarOut(cat: string, lang = 'ar') {
  const c = ADHKAR_CATEGORIES.find((x) => x.id === cat)
  if (!c) return null
  const tl = ADHKAR_LANGS.has(lang) ? lang : null
  hadithIndex()
  const ids = [...hadithAt!.keys()]
    .filter((k) => k.endsWith(':ar'))
    .map((k) => k.slice(0, -3))
    .map((id) => hadithRow(id, 'ar')!)
    .filter((r) => list<string | number>(r.categories).map(String).includes(c.id) && ['1', '2', '3'].includes(String(r.tier)))
    // hadith_categories' key (category, id), read in its order, as text
    .sort((x, y) => String(x.id).localeCompare(String(y.id)))
    .slice(0, MAX)
  // add-on 0072-add279 §3: the split's hadiths of other categories, served with 301's (worker/src/adhkar.ts ADHKAR_EXTRA)
  if (c.id === split.category)
    for (const x of split.items as { id: string; extra?: boolean }[]) {
      const r = x.extra ? hadithRow(x.id, 'ar') : undefined
      if (r && ['1', '2', '3'].includes(String(r.tier)) && !ids.some((y) => String(y.id) === x.id)) ids.push(r)
    }
  const items = ids
    .map((ar) => {
      const tr = tl ? hadithRow(String(ar.id), tl) : undefined
      const text = String(ar.hadeeth)
      const plain = strip(text)
      const n = counts.counts.find((x) => x.id === ar.id && plain.includes(strip(x.evidence)))
      return {
        id: String(ar.id), title: ar.title, text, grade: ar.grade, attribution: ar.attribution, tier: String(ar.tier), version: ar.version,
        highlights: highlightFor(text, ENTRIES.get(String(ar.id))).segments,
        count: n ? { n: n.count, evidence: n.evidence } : null,
        ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
      }
    })
    .sort((a, b) => a.tier.localeCompare(b.tier) || Number(a.id) - Number(b.id))
  return { category: c.id, items }
}

/** GET /api/adhkar/hadith/:id?lang=xx: one sahih or hasan hadith and its translation (worker/src/adhkar.ts handleToolHadith). */
export function toolHadithOut(id: string, lang = 'ar') {
  const ar = hadithRow(id, 'ar')
  if (!ar || !['1', '2', '3'].includes(String(ar.tier))) return null
  const tr = ADHKAR_LANGS.has(lang) ? hadithRow(id, lang) : undefined
  return {
    id: String(ar.id), title: ar.title, text: ar.hadeeth, grade: ar.grade, attribution: ar.attribution, tier: String(ar.tier), version: ar.version,
    ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
  }
}

const TITLES = (categories as { titles: Record<string, string> }).titles
const storyRow = (r: Row | undefined): StoryRow | undefined =>
  r ? { id: String(r.id), lang: String(r.lang), title: (r.title as string) ?? null, grade: (r.grade as string) ?? null, attribution: (r.attribution as string) ?? null, tier: String(r.tier), class: String(r.class), categories: list<string | number>(r.categories).map(String), mawquf: r.mawquf === true || r.mawquf === 1 } : undefined
/** GET /api/starter/:step/stories?lang=xx: Talal's file (data/starter-stories.json), or `file`, over the rows. */
export function starterOut(step: string, lang = 'ar', file: unknown = starterFile) {
  const entry = entryFor(file, step)
  if (!entry) return { step, stories: [], chapters: [] }
  const pairs = entry.stories.map((id) => ({ ar: storyRow(hadithRow(id, 'ar')), tr: lang !== 'ar' ? storyRow(hadithRow(id, lang)) : undefined }))
  return buildStories(step, entry, pairs, TITLES)
}

const notFound = (r: Route) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } })
const send = (r: Route, body: unknown) => (body ? r.fulfill({ json: body }) : notFound(r))

/** The routes on the page (each only where the spec has not routed it itself: a later page.route takes precedence). */
export async function workerRoutes(page: Page, only: ('hadith' | 'passage' | 'sura' | 'adhkar' | 'starter')[] = ['hadith', 'passage', 'sura', 'adhkar', 'starter'], o: { samples?: boolean } = {}) {
  if (!HAVE_ROWS) {
    if (!o.samples) return
    fromSamples = true
  }
  const want = new Set(only)
  if (want.has('hadith'))
    await page.route(/\/api\/hadith\/[^/?]+(\/(quiz|same-topic))?(\?|$)/, (r) => {
      const u = new URL(r.request().url())
      const [, , , id, sub] = u.pathname.split('/')
      if (sub === 'quiz') return r.fulfill({ json: { id, lang: u.searchParams.get('lang') ?? 'ar', questions: [] } })
      if (sub === 'same-topic') return r.fulfill({ json: { items: [] } })
      return send(r, hadithPair(id, u.searchParams.get('lang') ?? 'ar'))
    })
  if (want.has('passage'))
    await page.route(/\/api\/passage\/[^/?]+(\?|$)/, (r) => {
      const u = new URL(r.request().url())
      return send(r, passageOut(decodeURIComponent(u.pathname.split('/').pop()!), { katheer: (u.searchParams.get('with') ?? '').split(',').includes('katheer') }))
    })
  if (want.has('sura')) {
    await page.route(/\/api\/suras(\?|$)/, (r) => r.fulfill({ json: surasOut() }))
    await page.route(/\/api\/quarters(\?|$)/, (r) => r.fulfill({ json: quartersOut() }))
    await page.route(/\/api\/sura\/\d{1,3}(\?|$)/, (r) => {
      const u = new URL(r.request().url())
      return send(r, suraOut(Number(u.pathname.split('/').pop()), u.searchParams.get('en') === '1'))
    })
  }
  if (want.has('adhkar')) {
    await page.route(/\/api\/adhkar\/\d{1,4}(\?|$)/, (r) => {
      const u = new URL(r.request().url())
      return send(r, adhkarOut(u.pathname.split('/').pop()!, u.searchParams.get('lang') ?? 'ar'))
    })
    await page.route(/\/api\/adhkar\/hadith\/\d{1,7}(\?|$)/, (r) => {
      const u = new URL(r.request().url())
      return send(r, toolHadithOut(u.pathname.split('/').pop()!, u.searchParams.get('lang') ?? 'ar'))
    })
  }
  if (want.has('starter'))
    await page.route(/\/api\/starter\/[a-z]{2,20}\/stories(\?|$)/, (r) => {
      const u = new URL(r.request().url())
      return r.fulfill({ json: starterOut(u.pathname.split('/')[3], u.searchParams.get('lang') ?? 'ar') })
    })
}

/** GET /api/qudsi/today?lang=xx, «الحديث القدسي لليوم», where neither the app has its files of the days (web/public/qudsi,
 *  written from data/processed, outside git) nor the server under test the route (the gate's is an older build, and its
 *  404 is an error in the console of every page with the card): a hadith of the repository's samples with HadeethEnc's own
 *  translation stands in the book's place, as stored and in the Worker's shape. A language the samples have no translation
 *  in gets the Worker's «no card today». With the app's own files the route is never asked. */
export async function qudsiRoute(page: Page) {
  const rows = fs.readFileSync(path.join(SAMPLES, 'hadith.sample.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Row)
  const of = (lang: string) => rows.find((r) => r.id === '4196' && r.lang === lang)
  const ar = hadithOut(of('ar')!)
  await page.route(/\/api\/qudsi\/today(\?|$)/, (r) => {
    const lang = new URL(r.request().url()).searchParams.get('lang') ?? 'ar'
    const tr = lang === 'ar' ? undefined : of(lang)
    const day = new Date().toISOString().slice(0, 10)
    if (lang !== 'ar' && !tr) return r.fulfill({ json: { day, m: 1, n: null, item: null, he: null } })
    const item = { n: 1, text: ar.text, grade: ar.grade, takhrij: ar.attribution, narrator: narratorLine(String(ar.text)), more: [] }
    return r.fulfill({ json: { day, m: 1, n: 1, item, he: { ar, ...(tr ? { tr: hadithOut(tr) } : {}) } } })
  })
}
