import { useEffect, useState } from 'react'
import { api, API_BASE } from '../../api/base'
import { QCF_IN_BUILD } from '../qcf'
import { checkPrintPage, type QcfWord } from '../qcf-match'
import { getQfExtras } from '../qf-extras'
import { loadMushaf } from '../uthmani'
import { verifiedFontBytes } from './font-verify'
import { type Edition, type EditionKey } from './editions'

// A print's page (add-on 0072-add129 §1, §7): its words and glyph codes from our server (GET /api/qf/page/:n, and ?v=1
// for the 1405 print; Quran Foundation's content, never bundled, kept no longer than six days: CLAUDE.md §2 «ك»), in
// the print's own page font. A page is drawn only when every word on it matches the King Fahd Complex's own Uthmanic
// word at the same place, letter for letter (qcf-match.ts, add65 §4); otherwise the page shows the Complex's text of
// its ayat in the Complex's font (MushafPage's fallback). Nothing here writes or changes a word.

/** Where the page fonts are: inside this build (the web app), or on our server for a build without them (the phone
 *  apps, whose bundle leaves them out unless QCF_IN_APP=1: vite.config.ts). */
export const fontOrigin = () => (QCF_IN_BUILD ? '' : API_BASE)
export const fontUrl = (font: EditionKey, page: number) => `${fontOrigin()}/qcf/${font}/p${page}.woff2`
export const familyOf = (font: EditionKey, page: number) => `QCF ${font} p${page}`
/** QF's surah-name font (documented with the page fonts): «001 surah» draws al-Fatiha's name as one glyph. */
export const NAMES_FAMILY = 'QCF surah names'
/** The Complex's program's surah-name font and the 1439 header frame (scripts/qf/mushaf-assets.mjs). */
export const QBSML_FAMILY = 'QCF4 QBSML'
export const NASHR_FRAME = '/mushaf/nashr/hafs-souraframe.png'
/** QCF4_QBSML: U+F100 + (sura − 1) is the Hafs head name (read by the design from the font, v-wahy README). */
export const qbsmlName = (sura: number) => String.fromCodePoint(0xf100 + sura - 1)

type FontIndex = { pages: number; bytes: number }
const indexes = new Map<EditionKey, Promise<FontIndex | null>>()
/** The print's font index (its 604 files and their bytes), or null when its fonts are not here. */
export function fontIndex(font: EditionKey): Promise<FontIndex | null> {
  let p = indexes.get(font)
  if (!p) {
    p = fetch(`${fontOrigin()}/qcf/${font}/index.json`).then(
      async (r) => (r.ok && /json/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as FontIndex) : null),
      () => null,
    )
    indexes.set(font, p)
  }
  return p
}

/** The colour font's palettes (`font-palette`) are drawn by this browser: without them the 1439 print's glyphs would
 *  show neither its plain nor its tajweed palette as chosen (older WebViews, such as Android 10's 74). */
export const palettesHere = () => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('font-palette', 'dark')

const known = new Map<EditionKey, boolean>()
/** The print can be drawn here: its fonts are here, the server has the pages on, and (1439) palettes are drawn. */
export async function editionReady(e: Edition): Promise<boolean> {
  if (e.key === 'v4' && !palettesHere()) return false
  const [idx, extras] = await Promise.all([fontIndex(e.font), getQfExtras()])
  // Offline (no answer from the server), a print downloaded on this device still opens (its words kept six days).
  // And its first page draws (the server answers this print's codes: an older server has no 1405 codes).
  const ok = !!idx && (extras.pages || (await pageKept(e.codes, 1))) && (await drawPage(e, 1)).ok
  known.set(e.key, ok)
  return ok
}
/** As last known (undefined before the first answer). */
export const knownReady = (k: EditionKey) => known.get(k)
export function useEditionReady(e: Edition | null): boolean | undefined {
  const [v, setV] = useState<{ k: string; ok: boolean } | null>(null)
  useEffect(() => {
    if (!e) return
    let alive = true
    editionReady(e).then((ok) => alive && setV({ k: e.key, ok }))
    return () => {
      alive = false
    }
  }, [e])
  if (!e) return false
  if (v && v.k === e.key) return v.ok
  return known.get(e.key)
}

const faces = new Map<string, Promise<boolean>>()
/** Adds a font to the document once; true when it has loaded. `src` is a URL, or the font's bytes (a page font,
 *  after its check); null bytes: not added, false. */
function addFace(family: string, src: () => Promise<string | ArrayBuffer | null>): Promise<boolean> {
  let p = faces.get(family)
  if (!p) {
    p =
      typeof document === 'undefined' || typeof FontFace === 'undefined'
        ? Promise.resolve(false)
        : src()
            .then((s) => {
              if (s === null) return false
              const face = new FontFace(family, s, { display: 'block' })
              document.fonts.add(face)
              return face.load().then(() => true)
            })
            .catch(() => false)
            .then((ok) => {
              if (!ok) faces.delete(family)
              return ok
            })
    faces.set(family, p)
  }
  return p
}
/** A page font, only from bytes whose SHA-256 is the app's own manifest entry for that page (font-verify.ts); a
 *  mismatch or a missing entry: false, and the page shows the Complex's text. */
export const loadPageFont = (font: EditionKey, page: number) => addFace(familyOf(font, page), () => verifiedFontBytes(font, page, fontUrl(font, page)))
export const loadNamesFont = () => addFace(NAMES_FAMILY, async () => `url(${fontOrigin()}/qcf/surah-names-v1.woff2) format('woff2')`)
export const loadQbsml = () => addFace(QBSML_FAMILY, async () => "url(/mushaf/nashr/QCF4_QBSML.ttf) format('truetype')")

/** Six days, under Quran Foundation's week (§3.1 of their terms; the same six days as the rest of «ك»). */
export const PAGE_KEEP_MS = 6 * 86_400_000
const CACHE = 'mushaf-pages'
const pageApi = (codes: 'v1' | 'v2', page: number) => (codes === 'v1' ? api(`/api/qf/page/${page}?v=1`) : api(`/api/qf/page/${page}`))

type Answer = { page: number; words: QcfWord[]; font: string }
/** The page's words: from the server (kept in the device's cache with the day it came), or, offline, the cached copy
 *  while it is under six days old. */
export async function fetchPageWords(codes: 'v1' | 'v2', page: number, now = Date.now()): Promise<QcfWord[] | null> {
  const url = pageApi(codes, page)
  const want = codes === 'v1' ? 'v1' : 'v2'
  const good = (j: Answer | null) => (j && j.page === page && j.font === want && Array.isArray(j.words) && j.words.length ? j.words : null)
  const r = await fetch(url).catch(() => null)
  if (r?.ok) {
    const j = (await r.json().catch(() => null)) as Answer | null
    const words = good(j)
    if (words) {
      void keep(url, j!, now)
      return words
    }
    // An older server answers ?v=1 with V2's codes: not this print's (its font field says so). Nothing is drawn.
    return null
  }
  return cachedWords(url, now, good)
}
async function keep(url: string, j: Answer, now: number) {
  try {
    if (typeof caches === 'undefined') return
    const c = await caches.open(CACHE)
    await c.put(url, new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json', 'x-kept': String(now) } }))
  } catch {
    // no cache here: the page is asked again next time
  }
}
async function cachedWords(url: string, now: number, good: (j: Answer | null) => QcfWord[] | null): Promise<QcfWord[] | null> {
  try {
    if (typeof caches === 'undefined') return null
    const c = await caches.open(CACHE)
    const hit = await c.match(url)
    if (!hit) return null
    const kept = Number(hit.headers.get('x-kept'))
    if (!(now - kept < PAGE_KEEP_MS)) {
      await c.delete(url)
      return null
    }
    return good((await hit.json().catch(() => null)) as Answer | null)
  } catch {
    return null
  }
}
/** Whether the page's words are kept on this device under six days (the offline download, add130 §1.7). */
export async function pageKept(codes: 'v1' | 'v2', page: number, now = Date.now()): Promise<boolean> {
  return (await cachedWords(pageApi(codes, page), now, (j) => (j ? j.words : null))) !== null
}

export type DrawnPage = { page: number; edition: EditionKey; words: QcfWord[]; ok: true } | { page: number; edition: EditionKey; ok: false; reason: string }
const drawn = new Map<string, Promise<DrawnPage>>()
/** A page of a print, ready to draw (its words matched to the Complex's and its font loaded), or why not. A failed
 *  page is asked again on a later visit. */
export function drawPage(e: Edition, page: number): Promise<DrawnPage> {
  const k = `${e.key}:${page}`
  let p = drawn.get(k)
  if (!p) {
    p = (async (): Promise<DrawnPage> => {
      const [words, hafs, font] = await Promise.all([fetchPageWords(e.codes, page), loadMushaf('hafs').catch(() => null), loadPageFont(e.font, page)])
      if (!words) return { page, edition: e.key, ok: false, reason: 'words' }
      if (!hafs) return { page, edition: e.key, ok: false, reason: 'complex' }
      if (!font) return { page, edition: e.key, ok: false, reason: 'font' }
      // The Complex's quarter mark «۞», the open tanween, and every word and end number (qcf-match.ts checkPrintPage).
      const m = checkPrintPage(words, (s, a) => hafs.suras[s - 1]?.ayat[a - 1]?.words ?? null, (s, a) => !!hafs.suras[s - 1]?.ayat[a - 1]?.hizb)
      if (!m.ok) return { page, edition: e.key, ok: false, reason: `match ${m.mismatches.slice(0, 2).map((x) => `${x.key}:${x.p}`).join(' ')}` }
      return { page, edition: e.key, words, ok: true }
    })().catch(() => ({ page, edition: e.key, ok: false, reason: 'error' }) as DrawnPage)
    p.then((d) => {
      if (!d.ok) drawn.delete(k)
    })
    drawn.set(k, p)
  }
  return p
}
export function useDrawnPage(e: Edition | null, page: number): DrawnPage | undefined {
  const [v, setV] = useState<DrawnPage | undefined>(undefined)
  useEffect(() => {
    if (!e) return
    let alive = true
    drawPage(e, page).then((d) => alive && setV(d))
    return () => {
      alive = false
    }
  }, [e, page])
  return v && v.page === page && v.edition === e?.key ? v : undefined
}

/** For tests. */
export const resetPages = () => {
  drawn.clear()
  indexes.clear()
  known.clear()
}
