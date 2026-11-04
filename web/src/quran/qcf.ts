import { useEffect, useState } from 'react'
import { api } from '../api/base'
import { getQfExtras, knownQfExtras } from './qf-extras'
import { matchSura, type QcfWord } from './qcf-match'
import { loadMushaf } from './uthmani'
import { verifiedFontBytes } from './mushaf/font-verify'

// «صفحة» in Quran Foundation's QCF V2 page fonts (add-on 0072-add71 §2): the Madinah Mushaf's own lines, each page in
// its own font (bundled in the app from web/public/qcf/v2, scripts/qf/qcf-fonts.mjs, credited «من Quran Foundation»).
// The words of a page and their glyph codes are QF Content, not bundled: our server gives them (GET /api/qf/page/:n,
// six days of cache) while QF_EXTRAS is on. A page is drawn in QCF only when every word on it matches the King Fahd
// Complex's Uthmanic word letter for letter (qcf-match.ts, add65 §4); otherwise, offline, or with the flag off, the
// page is exactly as before (the Complex's text in its font).

type Index = { font: string; pages: number; bytes: number }
/** The fonts are in this build (vite.config.ts); `typeof` keeps the module loadable where the define has not run. */
export const QCF_IN_BUILD: boolean = typeof __QCF_FONTS__ === 'boolean' ? __QCF_FONTS__ : false
/** Asked once a few seconds after start, never waited for (App.tsx), so «صفحة» knows before it opens: nothing is
 *  asked when the fonts are not in this build. */
export function prefetchQcf() {
  if (!QCF_IN_BUILD) return
  void getQfExtras()
  void qcfFontsHere()
}
let index: Promise<Index | null> | null = null
let indexKnown: Index | null | undefined
/** The fonts are in this build (web/public/qcf/index.json answers as JSON). */
export function qcfFontsHere(): Promise<Index | null> {
  index ??= fetch('/qcf/index.json').then(
    async (r) => (indexKnown = r.ok && /json/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as Index) : null),
    () => (indexKnown = null),
  )
  return index
}

export const qcfFamily = (page: number) => `QCF2 p${page}`
const faces = new Map<number, Promise<boolean>>()
/** Adds a page's font to the document once, from bytes whose SHA-256 is the app's own manifest entry for that page
 *  (mushaf/font-verify.ts); true when it has loaded. A mismatch or a missing entry: false, the Complex's text. */
export function loadQcfFont(page: number): Promise<boolean> {
  let p = faces.get(page)
  if (!p) {
    p =
      typeof document === 'undefined' || typeof FontFace === 'undefined'
        ? Promise.resolve(false)
        : verifiedFontBytes('v2', page, `/qcf/v2/p${page}.woff2`)
            .then((bytes) => {
              if (!bytes) return false
              const face = new FontFace(qcfFamily(page), bytes, { display: 'block' })
              document.fonts.add(face)
              return face.load().then(() => true)
            })
            .catch(() => false)
    faces.set(page, p)
  }
  return p
}

export type QcfPage = { page: number; words: QcfWord[] }
const pages = new Map<number, Promise<QcfPage | null>>()
/** A page's words from our server with its font loaded; null when it cannot be had. A failed request is asked again
 *  on a later visit; an answer is kept for this visit (the server's copy is under their week). */
export function qcfPage(page: number): Promise<QcfPage | null> {
  let p = pages.get(page)
  if (!p) {
    p = (async () => {
      const r = await fetch(api(`/api/qf/page/${page}`)).catch(() => null)
      if (!r?.ok) {
        pages.delete(page)
        return null
      }
      const j = (await r.json().catch(() => null)) as { page?: number; words?: QcfWord[] } | null
      if (j?.page !== page || !Array.isArray(j.words)) return null
      if (!(await loadQcfFont(page))) return null
      return { page, words: j.words }
    })().catch(() => null)
    pages.set(page, p)
  }
  return p
}

/** How long «صفحة» waits for the QCF answer, once the server is known to have the pages on, before it shows the
 *  Complex's text and keeps it for this visit. */
const WAIT_MS = 1500

/** The QCF pages of a sura's page view: all of the sura's pages, or none (the Complex's text, as before). All of them
 *  only when the whole sura matches the Complex letter for letter over its pages (matchSura): an ayah split across two
 *  pages is drawn once, and nothing is mixed. Nothing waits unless the server is already known to have the pages on
 *  (an earlier answer this visit) and the fonts are in the build; otherwise the map is empty at once, and the answer
 *  is asked in the background for the next sura opened. Undefined only while waiting, at most WAIT_MS. */
export function useQcfPages(list: number[], sura: number, count: number, on: boolean): Map<number, QcfPage> | undefined {
  const k = on ? `${sura}|${list.join(',')}` : ''
  const ready = on && QCF_IN_BUILD && knownQfExtras()?.pages === true && !!indexKnown
  const [v, setV] = useState<{ k: string; m: Map<number, QcfPage> } | null>(null)
  useEffect(() => {
    if (!on) return
    if (!ready) {
      // Asked once, in the background (fonts in the build only): nothing on the screen waits for it.
      prefetchQcf()
      return
    }
    let alive = true
    let done = false
    const finish = (m: Map<number, QcfPage>) => {
      if (!alive || done) return
      done = true
      setV({ k, m })
    }
    const late = setTimeout(() => finish(new Map()), WAIT_MS)
    const ns = k.split('|')[1].split(',').map(Number)
    Promise.all([Promise.all(ns.map((n) => qcfPage(n))), loadMushaf('hafs').catch(() => null)]).then(([rs, hafs]) => {
      if (!hafs || rs.some((r) => !r)) return finish(new Map())
      const all = rs.flatMap((r) => r!.words)
      const m = matchSura(all, sura, count, (s, a) => hafs.suras[s - 1]?.ayat[a - 1]?.words ?? null)
      finish(m.ok ? new Map(rs.map((r) => [r!.page, r!])) : new Map())
    })
    return () => {
      alive = false
      clearTimeout(late)
    }
  }, [k, on, ready, sura, count])
  if (!ready) return EMPTY
  return v && v.k === k ? v.m : undefined
}
const EMPTY = new Map<number, QcfPage>()
