// «حبر» on the page (relay/w1/topics/design-system-ink.md §5; QUEUE 15 Dec 03:45 §2), loaded by main.tsx only in a
// build with VITE_THEME_INK=on. It marks the root with the reader's style (data-style="ornate" | "ink"); with «حبر» it
// loads its style sheets and font (ink-styles.ts) and sets the variant and the time's light (data-ink, data-ink-light),
// the page's color-scheme and theme-color, and the iPhone's status bar. With «مزخرف», the default, nothing on the page
// changes: no style sheet, no attribute a rule reads, the bars as they were.
// The switch looks again only on the app's opening, its return from the background, a move between screens, or a change
// of «نمط التصميم» / «المظهر»: never on a timer, so the page does not change while it is read (ink-engine.ts).
import { dayObject, timesOf } from '../daily/prayer'
import { savedPlace } from '../daily/location'
import { isAndroid, isNative } from '../native/platform'
import { EVENT as NAVIGATE } from '../quran/route'
import { loadPrayerPrefs, prayerOptions } from '../v2/daily/store'
import { createInkSwitch, inkStars, themeColorOf, type DayMoments, type InkState, type Reason, type Ymd } from './ink-engine'
import { loadStylePrefs, onStylePrefs } from './ink-prefs'

let styles: Promise<unknown> | null = null
/** The style sheets and the font, once. */
export const loadInkStyles = () => (styles ??= import('./ink-styles'))

/** The day's moments from the prayer-times engine, as the times page and the home's sky compute them (day-clock.ts). */
export function momentsOn(day: Ymd): DayMoments | null {
  const place = savedPlace()
  if (!place) return null
  try {
    const t = timesOf(dayObject(place, day, prayerOptions(loadPrayerPrefs(place))))
    return { fajr: t.fajr, sunrise: t.sunrise, asr: t.asr, maghrib: t.maghrib }
  } catch {
    return null
  }
}

const SVG = 'http://www.w3.org/2000/svg'
/** The time's light behind every page, with its still stars (ink-components.css .ink-light). */
function lightLayer(): HTMLElement {
  const had = document.querySelector<HTMLElement>('body > .ink-light')
  if (had) return had
  const el = document.createElement('div')
  el.className = 'ink-light'
  el.setAttribute('aria-hidden', 'true')
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('focusable', 'false')
  for (const s of inkStars()) {
    const c = document.createElementNS(SVG, 'circle')
    c.setAttribute('cx', `${s.x}%`)
    c.setAttribute('cy', String(s.y))
    c.setAttribute('r', String(s.r))
    c.setAttribute('fill', '#EEE6D4')
    c.setAttribute('fill-opacity', String(s.o))
    svg.append(c)
  }
  el.append(svg)
  document.body.prepend(el)
  return el
}

/** The page's own meta tags (index.html), as they were, to put back on «مزخرف». */
const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
const ORIGINAL = { theme: meta('theme-color')?.content ?? '#9FC0E8', scheme: meta('color-scheme')?.content ?? 'light' }
let barTouched = false
let waiting: MutationObserver | null = null
/** Once the welcome page has gone (and its own status bar put back, Welcome.tsx), the bar of the page under it. */
function afterWelcome(then: () => void) {
  waiting?.disconnect()
  waiting = new MutationObserver(() => {
    if (document.querySelector('.wl')) return
    waiting?.disconnect()
    waiting = null
    // after the welcome's own clean-up, which sets the bar as it leaves
    window.setTimeout(then, 400)
  })
  waiting.observe(document.body, { childList: true, subtree: true })
}

/** The iPhone's status bar: dark text by day, light by night. The welcome page sets its own while it shows
 *  (Welcome.tsx), and the Android app's bars are its own (native/android/bars.ts): neither is touched here. */
function statusBar(night: boolean | null) {
  if (!isNative() || isAndroid()) return
  if (document.querySelector('.wl')) return afterWelcome(() => statusBar(night))
  if (night === null && !barTouched) return
  barTouched = night !== null
  void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: night ? Style.Dark : Style.Light })).catch(() => undefined)
}

export function applyInk(s: InkState) {
  const root = document.documentElement
  root.dataset.style = s.style
  if (s.style !== 'ink') {
    delete root.dataset.ink
    delete root.dataset.inkLight
    meta('theme-color')?.setAttribute('content', ORIGINAL.theme)
    meta('color-scheme')?.setAttribute('content', ORIGINAL.scheme)
    statusBar(null)
    return
  }
  lightLayer()
  root.dataset.ink = s.variant
  root.dataset.inkLight = s.light
  meta('theme-color')?.setAttribute('content', themeColorOf(s))
  meta('color-scheme')?.setAttribute('content', s.variant === 'night' ? 'dark' : 'light')
  statusBar(s.variant === 'night')
}

let started: ReturnType<typeof createInkSwitch> | null = null

/** Marks the page before the first render (main.tsx waits for it): «حبر»'s sheets first when it is the choice. */
export async function startInk(): Promise<void> {
  if (started) return
  const sw = createInkSwitch({
    now: () => new Date(),
    prefs: loadStylePrefs,
    place: savedPlace,
    moments: momentsOn,
    systemDark: () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches,
    apply: (s) => applyInk(s),
  })
  started = sw
  if (loadStylePrefs().style === 'ink') await loadInkStyles().catch(() => undefined)
  sw.refresh('open')
  const look = (reason: Reason) => () => {
    if (loadStylePrefs().style === 'ink') void loadInkStyles().then(() => sw.refresh(reason), () => sw.refresh(reason))
    else sw.refresh(reason)
  }
  const resume = look('resume')
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && resume())
  document.addEventListener('resume', resume)
  window.addEventListener('pageshow', (e) => e.persisted && resume())
  const moved = look('navigate')
  window.addEventListener(NAVIGATE, moved)
  window.addEventListener('popstate', moved)
  window.addEventListener('hashchange', moved)
  onStylePrefs(look('setting'))
}
