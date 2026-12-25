import { Suspense, useState, type ComponentType, type ReactNode } from 'react'

// The screens and sheets App.tsx loads when first opened (add-on 0072-add160 §ب12, docs/PERFORMANCE.md): their code is
// a file of the app (the native build's own copy, or the service worker's precache on the web), never the network, so
// none of it is waited for before the first screen.

/** A sheet loaded on demand: mounted once `open` is first true (its file loading meanwhile), then kept mounted as
 *  before, so it opens, closes and keeps its state as it did when it was mounted at start. */
export function OnceOpened({ open, children }: { open: boolean; children: ReactNode }) {
  const [seen, setSeen] = useState(open)
  if (open && !seen) setSeen(true)
  return seen ? <Suspense fallback={null}>{children}</Suspense> : null
}

/** A file's import that, with no connection, waits for it to come back instead of failing: on the web before the
 *  service worker holds every file (a first visit), a screen opened offline then shows when the connection returns,
 *  never an empty app. The phones read their own copy and never wait. */
export function whenOnline<T>(load: () => Promise<T>): () => Promise<T> {
  return () =>
    load().catch((e: unknown) => {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) throw e
      return new Promise<T>((resolve, reject) => window.addEventListener('online', () => void load().then(resolve, reject), { once: true }))
    })
}

/** An ornament's file: waited for as above, and where it cannot be had (a line that drops, a file gone with an old release) the ornament is
 *  not drawn, and its page stands. Nothing in the app catches an import that fails: the whole page would go with it, the welcome page of a
 *  first visit in Ramadan with it. For decoration alone, that says nothing. */
export function orNothing<T extends { default: ComponentType<never> }>(load: () => Promise<T>): () => Promise<T> {
  return () => whenOnline(load)().catch(() => ({ default: () => null }) as unknown as T)
}

/** How long after the first screen the likeliest next screens' files are read ahead (none of it before). */
export const WARM_AFTER_MS = 4000

/** The library and the daily screens, read ahead once the first screen is up and the page idle, so their first opening
 *  is as quick as before. Only the code is read: nothing is drawn and nothing is fetched from the network. One file after
 *  another, each in an idle moment of its own, the likeliest first: read at once, a slow phone stood still for them all. */
const WARM: (() => Promise<unknown>)[] = [
  () => import('./v2/daily/TodayView'),
  () => import('./v2/daily/mawaqif/Mawaqif'),
  () => import('./quran/Quran'),
  // «ضوء الوقت»'s layers on «هو الله» (add-on 0072-add283), drawn by the name's pages
  () => import('./v2/daily/names/TimeLayers'),
]
export function warmScreens(): () => void {
  let idle = 0
  let t = 0
  let over = false
  const next = (i: number) => {
    if (over || i >= WARM.length) return
    const go = () =>
      void WARM[i]()
        .catch(() => undefined)
        .then(() => next(i + 1))
    if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(go, { timeout: 4000 })
    else t = window.setTimeout(go, i ? 200 : 0)
  }
  t = window.setTimeout(() => next(0), WARM_AFTER_MS)
  return () => {
    over = true
    window.clearTimeout(t)
    if (idle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
  }
}
