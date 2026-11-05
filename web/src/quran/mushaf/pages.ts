import { useEffect, useState } from 'react'
import { api } from '../../api/base'
import { checkPrintPage, type QcfWord } from '../qcf-match'
import { acceptedFor } from '../accepted-diffs'
import { loadMushaf } from '../uthmani'
import { verifiedFontBytes, fromHex, sameDigest, sha256 } from './font-verify'
import { type Edition, type EditionKey } from './editions'
import { cdnFontUrl, CDN_NAMES } from './cdn'
import { colourFontsHere, knownColourFonts } from './colour-fonts'
import { FRAME_PATH, NAMES_PATH, packages, QBSML_PATH, extrasOf, type PrintKey } from './packages'
import { toBase64 } from './blob-store'
import { relayout } from './lines-1439'

// A print's page (add-on 0072-add129 §1, §7): its words and glyph codes from our server (GET /api/qf/page/:n, and ?v=1
// for the 1405 print; Quran Foundation's content, never bundled, kept no longer than six days: CLAUDE.md §2 «ك»), or
// from the downloaded package's Content Sync copy (packages.ts), in the print's own page font. A page is drawn only
// when every word on it matches the King Fahd Complex's own Uthmanic word at the same place, letter for letter
// (qcf-match.ts, add65 §4); otherwise the page shows the Complex's text of its ayat in the Complex's font (MushafPage's
// fallback). Nothing here writes or changes a word.
//
// The page fonts (Talal, 5 Nov 2026): none in the app. A downloaded print's fonts come from its package on this device;
// the online preview (and «نص المصحف بلا صفحات» in the 1422 glyphs) loads a page's font from Quran Foundation's
// documented CDN (cdn.ts), checked by its SHA-256 like every other.

export const familyOf = (font: EditionKey, page: number) => `QCF ${font} p${page}`
/** QF's surah-name font (documented with the page fonts): «001 surah» draws al-Fatiha's name as one glyph. */
export const NAMES_FAMILY = 'QCF surah names'
/** The Complex's program's surah-name font and the 1439 header frame (in the 1439 package). */
export const QBSML_FAMILY = 'QCF4 QBSML'
/** QCF4_QBSML: U+F100 + (sura − 1) is the Hafs head name (read by the design from the font, v-wahy README). */
export const qbsmlName = (sura: number) => String.fromCodePoint(0xf100 + sura - 1)

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false

/** The print can be offered on this device: the 1439 print only where colour fonts and their palettes are drawn
 *  (colour-fonts.ts); the others everywhere. */
export const editionOffered = (e: Edition): Promise<boolean> => (e.key === 'v4' ? colourFontsHere() : Promise.resolve(true))
export function useEditionOffered(e: Edition): boolean | undefined {
  const [v, setV] = useState<boolean | undefined>(e.key === 'v4' ? knownColourFonts() : true)
  useEffect(() => {
    let alive = true
    void editionOffered(e).then((ok) => alive && setV(ok))
    return () => {
      alive = false
    }
  }, [e])
  return v
}

const known = new Map<EditionKey, boolean>()
/** The print can be read here: offered on this device, its package downloaded whole (604 of 604 and its other files,
 *  each checked), and its first page draws (its words from the package or the server, matched to the Complex's). */
export async function editionReady(e: Edition): Promise<boolean> {
  if (!(await editionOffered(e))) return false
  const p = packages()
  await p.load()
  const ok = p.view(e.key).status === 'ready' && (await drawPage(e, 1)).ok
  known.set(e.key, ok)
  if (ok) void p.resyncIfDue(e.key)
  return ok
}
/** As last known (undefined before the first answer). */
export const knownReady = (k: EditionKey) => known.get(k)
export function useEditionReady(e: Edition | null): boolean | undefined {
  const [v, setV] = useState<{ k: string; ok: boolean; n: number } | null>(null)
  const [n, setN] = useState(0)
  // Asked again when a package is downloaded or deleted. Not when an open print loses one page's file to a failed check
  // («partial»): that page shows the Complex's text (or its checked file again, online), and the print stays open for
  // this visit; the next opening finds it incomplete, and «المصاحف» offers to finish it.
  useEffect(() => packages().subscribe(() => setN((x) => x + 1)), [])
  const raw = e ? packages().view(e.key).status : null
  const status = raw === 'partial' && known.get(e!.key) ? 'ready' : raw
  useEffect(() => {
    if (!e) return
    let alive = true
    editionReady(e).then((ok) => alive && setV({ k: e.key, ok, n }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e, status])
  if (!e) return false
  if (v && v.k === e.key) return v.ok
  return known.get(e.key)
}

const faces = new Map<string, Promise<boolean>>()
/** Adds a font to the document once, from its checked bytes; true when it has loaded. Null bytes: not added, false
 *  (asked again on a later visit). */
function addFace(family: string, src: () => Promise<ArrayBuffer | null>): Promise<boolean> {
  let p = faces.get(family)
  if (!p) {
    p =
      typeof document === 'undefined' || typeof FontFace === 'undefined'
        ? Promise.resolve(false)
        : src()
            .then((b) => {
              if (b === null) return false
              const face = new FontFace(family, b, { display: 'block' })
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
/** A page font's checked bytes: from its package on this device, else (online) from QF's CDN. */
export async function pageFontBytes(font: EditionKey, page: number): Promise<ArrayBuffer | null> {
  const p = packages()
  const kept = await p.fontBytes(font as PrintKey, page)
  if (kept) return kept
  if (!online()) return null
  const b = await verifiedFontBytes(font, page, cdnFontUrl(font, page))
  // A downloaded print whose copy of this page failed its check (and was marked missing): the checked file goes back.
  if (b && p.view(font as PrintKey).status === 'partial') void p.repair(font as PrintKey, page, b)
  return b
}
/** A page font, only from bytes whose SHA-256 is the app's own manifest entry for that page (font-verify.ts); a
 *  mismatch or a missing entry: false, and the page shows the Complex's text. */
export const loadPageFont = (font: EditionKey, page: number) => addFace(familyOf(font, page), () => pageFontBytes(font, page))
const NAMES_SHA = extrasOf('v2').find((x) => x.path === NAMES_PATH)!.sha256
/** QF's surah-name font: from the 1422 or 1405 package, else (online) from QF's CDN; checked. */
export const loadNamesFont = () =>
  addFace(NAMES_FAMILY, async () => {
    const kept = (await packages().extraBytes('v2', NAMES_PATH)) ?? (await packages().extraBytes('v1', NAMES_PATH))
    if (kept || !online()) return kept
    const r = await fetch(CDN_NAMES).catch(() => null)
    const b = r?.ok ? await r.arrayBuffer().catch(() => null) : null
    const want = fromHex(NAMES_SHA)
    return b && want && sameDigest(await sha256(b), want) ? b : null
  })
/** The 1439 header's surah-name font, from the 1439 package only. */
export const loadQbsml = () => addFace(QBSML_FAMILY, () => packages().extraBytes('v4', QBSML_PATH))
let frame: Promise<string | null> | null = null
/** The 1439 header's frame image, from the 1439 package (a data: URL: the CSP's img-src allows data:). */
export function frameUrl(): Promise<string | null> {
  frame ??= packages()
    .extraBytes('v4', FRAME_PATH)
    .then((b) => (b ? `data:image/png;base64,${toBase64(b)}` : null))
    .then((u) => {
      if (!u) frame = null
      return u
    })
  return frame
}
export function useFrameUrl(on: boolean): string | null {
  const [u, setU] = useState<string | null>(null)
  useEffect(() => {
    if (!on) return
    let alive = true
    void frameUrl().then((x) => alive && setU(x))
    return () => {
      alive = false
    }
  }, [on])
  return u
}

/** Six days, under Quran Foundation's week (§3.1 of their terms; the same six days as the rest of «ك»). */
export const PAGE_KEEP_MS = 6 * 86_400_000
const CACHE = 'mushaf-pages'
const pageApi = (codes: 'v1' | 'v2', page: number) => (codes === 'v1' ? api(`/api/qf/page/${page}?v=1`) : api(`/api/qf/page/${page}`))

type Answer = { page: number; words: QcfWord[]; font: string }
/** The page's words: from the server (kept in the device's cache with the day it came), or, offline, the cached copy
 *  while it is under six days old. */
export async function fetchPageWords(codes: 'v1' | 'v2', page: number, now = Date.now()): Promise<QcfWord[] | null> {
  // A downloaded print's synced copy first (Content Sync, packages.ts): with or without a connection.
  const synced = await packages().pageWords(codes, page).catch(() => null)
  if (synced) return synced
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
      // The Complex's quarter mark «۞», the open tanween, the print's accepted differences on this page (add144 §3,
      // accepted-diffs.ts), and every word and end number (qcf-match.ts checkPrintPage). Drawn: its `draw` words, QF's
      // glyphs numbered as the Complex numbers its words.
      const m = checkPrintPage(words, (s, a) => hafs.suras[s - 1]?.ayat[a - 1]?.words ?? null, (s, a) => !!hafs.suras[s - 1]?.ayat[a - 1]?.hizb, acceptedFor(e.key, page))
      if (!m.ok) return { page, edition: e.key, ok: false, reason: `match ${m.mismatches.slice(0, 2).map((x) => `${x.key}:${x.p}`).join(' ')}` }
      // The 1439 print on its printed lines (add144 §1, lines-1439.ts): the drawn words as checked, each on the line
      // of the print (QUL's 1441 table, checked against standard39-2.pdf); a page whose words do not fit it shows the
      // Complex's text. The other prints keep QF's lines.
      const laid = e.key === 'v4' ? relayout(page, words, m.draw) : m.draw
      if (!laid) return { page, edition: e.key, ok: false, reason: 'lines' }
      return { page, edition: e.key, words: laid, ok: true }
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
  known.clear()
  faces.clear()
  frame = null
}
