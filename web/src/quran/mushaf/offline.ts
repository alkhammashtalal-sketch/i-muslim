import { useEffect, useState, useSyncExternalStore } from 'react'
import { fontOrigin, fontUrl, fetchPageWords, PAGE_KEEP_MS } from './pages'
import type { Edition, EditionKey } from './editions'
import { checkFontBytes, FONT_CACHE } from './font-verify'

// The whole mushaf offline (add-on 0072-add130 §1.7): one button per print, its size written before it downloads.
// What is kept: the print's 604 page fonts (Quran Foundation allows caching and bundling them for the app: Developer
// Terms §3.1) in the service worker's own cache «qcf-fonts», and each page's words from our server, renewed every six
// days while online (their content is never kept a week: pages.ts). Nothing is downloaded without the press. Each font
// is kept only when its SHA-256 is the app's own entry for its page, and checked again each time it is used
// (font-verify.ts).

const FONTS = FONT_CACHE
type Sizes = { bytes: Record<EditionKey, number>; names: number }
let sizes: Promise<Sizes | null> | null = null
/** Each print's bytes (its 604 page fonts), as the build measured them (web/public/qcf/editions.json). */
export function editionSizes(): Promise<Sizes | null> {
  sizes ??= fetch(`${fontOrigin()}/qcf/editions.json`).then(
    async (r) => (r.ok && /json/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as Sizes) : null),
    () => null,
  )
  return sizes
}
export function useEditionBytes(k: EditionKey): number | null {
  const [b, setB] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    editionSizes().then((s) => alive && setB(s?.bytes[k] ?? null))
    return () => {
      alive = false
    }
  }, [k])
  return b
}

export type OfflineState = { job: { edition: EditionKey; done: number } | null; have: Partial<Record<EditionKey, number>>; failed: EditionKey | null }
let state: OfflineState = { job: null, have: {}, failed: null }
const listeners = new Set<() => void>()
const set = (s: OfflineState) => {
  state = s
  for (const f of listeners) f()
}
export function useOffline(): OfflineState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => state,
    () => state,
  )
}

/** How many of the print's page fonts are on this device. */
export async function countKept(e: Edition): Promise<number> {
  if (typeof caches === 'undefined') return 0
  const c = await caches.open(FONTS)
  let n = 0
  for (let p = 1; p <= 604; p++) if (await c.match(fontUrl(e.font, p))) n++
  set({ ...state, have: { ...state.have, [e.key]: n } })
  return n
}

let stopFlag = false
/** Downloads the print, page by page, one request at a time (and its words, kept six days). */
export async function downloadEdition(e: Edition): Promise<void> {
  if (state.job || typeof caches === 'undefined') return
  stopFlag = false
  set({ ...state, job: { edition: e.key, done: 0 }, failed: null })
  try {
    const c = await caches.open(FONTS)
    for (let p = 1; p <= 604; p++) {
      if (stopFlag) break
      const url = fontUrl(e.font, p)
      // A copy kept before (an earlier or stopped download) is checked too; one that fails is fetched again.
      const kept = await c.match(url)
      if (!kept || !(await checkFontBytes(e.font, p, await kept.arrayBuffer().catch(() => null)))) {
        const r = await fetch(url)
        if (!r.ok) throw new Error(`font ${p}: ${r.status}`)
        // Kept only when its SHA-256 is the app's own entry for the page (font-verify.ts); else the download stops
        // as failed, and nothing unchecked is kept.
        const bytes = await checkFontBytes(e.font, p, await r.arrayBuffer())
        if (!bytes) {
          await c.delete(url)
          throw new Error(`font ${p}: not the expected file`)
        }
        await c.put(url, new Response(bytes, { headers: { 'content-type': 'font/woff2' } }))
      }
      await fetchPageWords(e.codes, p)
      set({ ...state, job: { edition: e.key, done: p } })
    }
    const done = (state.job as OfflineState['job'])?.done ?? 0
    set({ ...state, job: null, have: { ...state.have, [e.key]: stopFlag ? done : 604 } })
  } catch {
    set({ ...state, job: null, failed: e.key })
  }
}
export const stopDownload = () => {
  stopFlag = true
}
/** Removes the print's fonts from this device (the words go by themselves after six days). */
export async function deleteEdition(e: Edition): Promise<void> {
  if (typeof caches === 'undefined') return
  const c = await caches.open(FONTS)
  for (let p = 1; p <= 604; p++) await c.delete(fontUrl(e.font, p))
  set({ ...state, have: { ...state.have, [e.key]: 0 } })
}
export const WORDS_RENEW_MS = PAGE_KEEP_MS

/** A size in MB, one decimal, in the interface's digits. */
export const mb = (bytes: number, lang: string) => `${(bytes / 1e6).toLocaleString(lang === 'ar' ? 'ar-u-nu-arab' : lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} ${lang === 'ar' ? 'م.ب' : 'MB'}`
