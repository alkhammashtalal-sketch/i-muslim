import { useEffect, useState } from 'react'
import { api } from '../api/base'
import { getQfExtras, knownQfExtras } from './qf-extras'
import { matchPage, type QcfWord } from './qcf-match'
import { loadMushaf } from './uthmani'

// «صفحة» in Quran Foundation's QCF V2 page fonts (add-on 0072-add71 §2): the Madinah Mushaf's own lines, each page in
// its own font (bundled in the app from web/public/qcf/v2, scripts/qf/qcf-fonts.mjs, credited «من Quran Foundation»).
// The words of a page and their glyph codes are QF Content, not bundled: our server gives them (GET /api/qf/page/:n,
// six days of cache) while QF_EXTRAS is on. A page is drawn in QCF only when every word on it matches the King Fahd
// Complex's Uthmanic word letter for letter (qcf-match.ts, add65 §4); otherwise, offline, or with the flag off, the
// page is exactly as before (the Complex's text in its font).

type Index = { font: string; pages: number; bytes: number }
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
/** Adds a page's font to the document once; true when it has loaded. */
export function loadQcfFont(page: number): Promise<boolean> {
  let p = faces.get(page)
  if (!p) {
    p =
      typeof document === 'undefined' || typeof FontFace === 'undefined'
        ? Promise.resolve(false)
        : (() => {
            const face = new FontFace(qcfFamily(page), `url(/qcf/v2/p${page}.woff2) format('woff2')`, { display: 'block' })
            document.fonts.add(face)
            return face.load().then(
              () => true,
              () => false,
            )
          })()
    faces.set(page, p)
  }
  return p
}

export type QcfPage = { page: number; words: QcfWord[] }
const pages = new Map<number, Promise<QcfPage | null>>()
/** A page's words when they match the Complex fully and its font has loaded; null otherwise (and on any failure). */
export function qcfPage(page: number): Promise<QcfPage | null> {
  let p = pages.get(page)
  if (!p) {
    p = (async () => {
      const [ex, fonts] = await Promise.all([getQfExtras(), qcfFontsHere()])
      if (!ex.pages || !fonts) return null
      const r = await fetch(api(`/api/qf/page/${page}`)).catch(() => null)
      if (!r?.ok) return null
      const j = (await r.json().catch(() => null)) as { page?: number; words?: QcfWord[] } | null
      if (j?.page !== page || !Array.isArray(j.words)) return null
      const hafs = await loadMushaf('hafs').catch(() => null)
      if (!hafs) return null
      const m = matchPage(j.words, (s, a) => hafs.suras[s - 1]?.ayat[a - 1]?.words ?? null)
      if (!m.ok) return null
      if (!(await loadQcfFont(page))) return null
      return { page, words: j.words }
    })().catch(() => null)
    // A failure is not kept: the next visit asks again.
    p.then((v) => v || pages.delete(page))
    pages.set(page, p)
  }
  return p
}

/** How long «صفحة» waits for the QCF answer before it shows the Complex's text and keeps it for this visit. */
const WAIT_MS = 1500

/** The QCF pages of a sura's page view: page → its words (matching and loaded); a page absent keeps the Complex's
 *  text. Undefined only while waiting (at most WAIT_MS), so a page never switches from one text to another. With the
 *  fonts not in the build, or the server's answer known to be off, the empty map at once and nothing asked. */
export function useQcfPages(list: number[], on: boolean): Map<number, QcfPage> | undefined {
  const k = on ? list.join(',') : ''
  const settledOff = indexKnown === null || knownQfExtras()?.pages === false
  const [v, setV] = useState<{ k: string; m: Map<number, QcfPage> } | null>(null)
  useEffect(() => {
    if (!k || settledOff) return
    let alive = true
    let done = false
    const finish = (m: Map<number, QcfPage>) => {
      if (!alive || done) return
      done = true
      setV({ k, m })
    }
    const late = setTimeout(() => finish(new Map()), WAIT_MS)
    const ns = k.split(',').map(Number)
    Promise.all([getQfExtras(), qcfFontsHere()]).then(([ex, fonts]) => {
      if (!ex.pages || !fonts) return finish(new Map())
      Promise.all(ns.map((n) => qcfPage(n))).then((rs) => {
        const m = new Map<number, QcfPage>()
        rs.forEach((r) => r && m.set(r.page, r))
        finish(m)
      })
    })
    return () => {
      alive = false
      clearTimeout(late)
    }
  }, [k, settledOff])
  if (!on || settledOff) return EMPTY
  return v && v.k === k ? v.m : undefined
}
const EMPTY = new Map<number, QcfPage>()
