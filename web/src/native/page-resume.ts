// After iOS ends the page's process (Talal 16 Dec, relay/w1/topics/talal-1216-review.md §1.3): Capacitor loads the page
// again from nothing, and the reader used to land on the home page where the settings had been. The app's view controller
// (ios/App/App/AppViewController.swift) now covers the reload with the launch screen and tells the new page, before its
// first line runs, how many times this run's page has ended (window.__muslimPageEnded). This file:
//   - keeps, as the reader goes, the open sheet and the scroll of what scrolls (this run's sessionStorage, which the
//     browser keeps across the page's own reloads and drops with the app: nothing outlives the run, nothing is sent);
//   - on a load that follows an ended process (and only then), gives that back once: the route is the reloaded address
//     itself, the sheet is opened again by App.tsx, and the scrolls are put back as their content comes;
//   - says when the page has drawn (window.__muslimDrawn), so the launch screen leaves on a drawn page, not a blank one.
// In a browser, or on a load that follows no ended process, it changes nothing.
// A loop is broken (coordinator's review, 16 Dec): if the process ends again within LOOP_MS of a resume, the screen that
// was given back may be what ends it, so nothing is given back: the home page, still under the launch screen until drawn.

const KEY = 'muslim.pageResume'
const USED = 'muslim.pageResume.used'
const AT = 'muslim.pageResume.at'
/** A second end this soon after a resume: no route, sheet or scroll given back. */
export const LOOP_MS = 60_000

type Kept = { path: string; sheet: string | null; scroll: Record<string, number> }
type W = { __muslimPageEnded?: number; __muslimDrawn?: boolean }
const w = () => (typeof window === 'undefined' ? ({} as W) : (window as unknown as W))
const store = (): Storage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}
const read = (): Kept | null => {
  try {
    const v = JSON.parse(store()?.getItem(KEY) ?? 'null') as Kept | null
    return v && typeof v.path === 'string' && typeof v.scroll === 'object' ? v : null
  } catch {
    return null
  }
}

let kept: Kept = { path: '', sheet: null, scroll: {} }
/** The scrollers moved since the last save: named and read once, in the save, not on every scroll event. */
const moved = new Set<Element>()
let timer: ReturnType<typeof setTimeout> | null = null
const save = () => {
  if (timer) return
  timer = setTimeout(() => {
    timer = null
    for (const el of moved) {
      const n = el.isConnected ? nameOf(el) : null
      if (!n || !(el instanceof HTMLElement)) continue
      // the latest last: the few last scrollers are enough
      delete kept.scroll[n]
      kept.scroll[n] = Math.round(el.scrollTop)
    }
    moved.clear()
    const names = Object.keys(kept.scroll)
    for (const n of names.slice(0, Math.max(0, names.length - 8))) delete kept.scroll[n]
    kept.path = location.pathname + location.search + location.hash
    try {
      store()?.setItem(KEY, JSON.stringify(kept))
    } catch {
      // full or blocked: nothing kept, nothing lost but the return
    }
  }, 250)
}

/** A scroller's name: its test id, else its first class with its place among the elements of that class. */
function nameOf(el: Element): string | null {
  if (!(el instanceof HTMLElement)) return null
  if (el.dataset.testid) return `[data-testid="${el.dataset.testid}"]`
  const c = el.classList[0]
  if (!c) return null
  const all = [...document.getElementsByClassName(c)]
  return `.${CSS.escape(c)}@${all.indexOf(el)}`
}
function find(name: string): HTMLElement | null {
  const at = name.lastIndexOf('@')
  if (name.startsWith('.') && at > 0) return (document.querySelectorAll<HTMLElement>(name.slice(0, at))[Number(name.slice(at + 1))] ?? null)
  return document.querySelector<HTMLElement>(name)
}

let decided: { follows: boolean; kept: Kept | null } | null = null
/** Read once a load: does it follow an ended process not yet resumed, and what was kept then (marked used at once, so a
 *  later reload of the same run, by the app itself, resumes nothing). */
function decide() {
  if (decided) return decided
  const ended = Number(w().__muslimPageEnded ?? 0)
  const s = store()
  const follows = ended > 0 && Number(s?.getItem(USED) ?? 0) < ended
  let loop = false
  if (follows) {
    const last = Number(s?.getItem(AT) ?? 0)
    loop = last > 0 && Date.now() - last < LOOP_MS
    try {
      s?.setItem(USED, String(ended))
      s?.setItem(AT, String(Date.now()))
      if (loop) s?.removeItem(KEY)
    } catch {
      // nothing
    }
    // the loop broken: the home page, read by the router after this (App.tsx asks here first)
    if (loop && typeof history !== 'undefined' && location.pathname + location.search !== '/') history.replaceState(null, '', '/')
  }
  decided = { follows, kept: follows && !loop ? read() : null }
  return decided
}

/** This load follows an ended process: the welcome is not shown again over the screen the reader was on. */
export const followsEnd = (): boolean => decide().follows

/** What was kept before the process ended, on the load that follows it; else null. */
export const resumeAfterEnd = (): Kept | null => decide().kept

/** Starts keeping the scrolls (once, at the start). */
export function keepScrolls() {
  if (typeof document === 'undefined') return
  document.addEventListener(
    'scroll',
    (e) => {
      const el = e.target === document ? document.scrollingElement : (e.target as Element)
      if (!el) return
      moved.add(el)
      save()
    },
    { capture: true, passive: true },
  )
}

/** The open sheet (App.tsx), kept as it changes. */
export function keepSheet(sheet: string | null) {
  kept.sheet = sheet
  save()
}

/** Puts the kept scrolls back as their content comes (each up to `ms`), then says the page has drawn. */
export function restoreScrolls(r: Kept | null, ms = 4000): Promise<void> {
  const left = new Map(Object.entries(r?.scroll ?? {}))
  const end = performance.now() + ms
  return new Promise((done) => {
    const step = () => {
      for (const [n, top] of left) {
        const el = find(n)
        if (!el) continue
        if (el.scrollHeight - el.clientHeight >= top - 1) {
          el.scrollTop = top
          if (Math.abs(el.scrollTop - top) <= 1) left.delete(n)
        }
      }
      if (!left.size || performance.now() > end) return done()
      setTimeout(step, 100)
    }
    step()
  })
}

/** The page's first screen drawn: its home page past its loading (or another page's content), up to `ms`. */
export function pageReady(ms = 4000): Promise<void> {
  const end = performance.now() + ms
  return new Promise((done) => {
    const step = () => {
      const root = document.getElementById('root')
      const loading = document.querySelector('.mh-page.is-loading, [data-testid=mihrab-home].is-loading')
      if ((root?.childElementCount && !loading) || performance.now() > end) return done()
      setTimeout(step, 80)
    }
    step()
  })
}

/** The page has drawn: two frames after `ready` (the launch screen's cover may go; AppViewController.swift). */
export function sayDrawn(ready: Promise<unknown> = Promise.resolve()) {
  void ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => (w().__muslimDrawn = true))))
}

/** For the tests: forget what was kept. */
export function _resetPageResume() {
  kept = { path: '', sheet: null, scroll: {} }
  moved.clear()
  decided = null
}
