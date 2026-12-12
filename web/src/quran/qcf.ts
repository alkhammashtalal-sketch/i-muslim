import { useEffect, useState } from 'react'
import { getQfExtras, knownQfExtras } from './qf-extras'
import { matchSura, type QcfWord } from './qcf-match'
import { loadMushaf } from './uthmani'
import { familyOf, fetchPageWords, loadPageFont, visitMemory } from './mushaf/pages'
import { isReady } from './mushaf/packages'
import { getMushafPrefs } from './mushaf/editions'

// «نص المصحف بلا صفحات» in Quran Foundation's QCF V2 glyphs (add-on 0072-add71 §2; Talal, 5 Nov 2026: an additional
// choice, «بخط صفحات طبعة ١٤٢٢هـ» in «المصاحف», off by default, the Complex's own text in its font staying the
// default). The page fonts are not in the app: from the 1422 package when it is on this device, else from QF's
// documented CDN while online (mushaf/pages.ts), each checked by its SHA-256. The words of a page and their glyph
// codes are QF Content, not bundled: our server gives them (GET /api/qf/page/:n, held in this visit's memory only,
// mushaf/pages.ts) while QF_EXTRAS is on, or the package's Content Sync copy. A page is drawn in QCF only when every word on it matches the King Fahd
// Complex's Uthmanic word letter for letter (qcf-match.ts, add65 §4); otherwise, offline without the package, or with
// the flag off, the page is exactly as before (the Complex's text in its font).

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false
/** The choice is on and its fonts can come (the 1422 package here, or a connection). */
export const qcfTextOn = () => getMushafPrefs().qcfText && (isReady('v2') || online())
/** Asked once a few seconds after start, never waited for (App.tsx), so «صفحة» knows before it opens: nothing is
 *  asked unless the choice is on. */
export function prefetchQcf() {
  if (!qcfTextOn()) return
  void getQfExtras()
}

export const qcfFamily = (page: number) => familyOf('v2', page)
/** A page's 1422 font, checked (mushaf/pages.ts); true when it has loaded. */
export const loadQcfFont = (page: number): Promise<boolean> => loadPageFont('v2', page)

export type QcfPage = { page: number; words: QcfWord[] }
const pages = visitMemory<number, Promise<QcfPage | null>>()
/** A page's words (the 1422 package's synced copy, else our server) with its font loaded; null when it cannot be
 *  had. A failed page is asked again on a later visit; an answer is kept for this visit (a day at most, pages.ts). */
export function qcfPage(page: number): Promise<QcfPage | null> {
  let p = pages.get(page)
  if (!p) {
    p = (async () => {
      const words = await fetchPageWords('v2', page)
      if (!words || !(await loadQcfFont(page))) {
        pages.delete(page)
        return null
      }
      return { page, words }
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
  const ready = on && qcfTextOn() && knownQfExtras()?.pages === true
  const [v, setV] = useState<{ k: string; m: Map<number, QcfPage> } | null>(null)
  const [, setAsked] = useState(0)
  useEffect(() => {
    if (!on) return
    if (!ready) {
      // Asked in the background (the choice on only): nothing on the screen waits for it; the Complex's text shows,
      // and the glyphs follow once the server says it has the pages.
      if (qcfTextOn() && knownQfExtras() === null) {
        let alive = true
        void getQfExtras().then((x) => alive && x.pages && setAsked((n) => n + 1))
        return () => {
          alive = false
        }
      }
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
