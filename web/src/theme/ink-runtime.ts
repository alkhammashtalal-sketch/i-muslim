// «حبر» on the page (relay/w1/topics/design-system-ink.md §5; QUEUE 15 Dec 03:45 §2), loaded by main.tsx only in a
// build with VITE_THEME_INK=on. It marks the root with the reader's style (data-style="ornate" | "ink"); with «حبر» it
// loads its style sheets and font (ink-styles.ts) and sets the variant and the time's light (data-ink, data-ink-light),
// the page's color-scheme and theme-color, and the phone's clock. «حبر» is the default (Talal 15 Dec 10:13 «نفذ 2»);
// with «مزخرف», chosen, nothing on the page changes: no style sheet, no attribute a rule reads, the bars as they were.
// The home and the welcome keep their look in both (atHome below).
// The switch looks again only on the app's opening, its return from the background, a move between screens, or a change
// of «نمط التصميم» / «المظهر»: never on a timer, so the page does not change while it is read (ink-engine.ts).
import { dayObject, timesOf } from '../daily/prayer'
import { savedPlace } from '../daily/location'
import { clockOver, OVER, type Rank } from '../native/status-bar'
import { EVENT as NAVIGATE } from '../quran/route'
import { loadPrayerPrefs, prayerOptions } from '../v2/daily/store'
import { createInkSwitch, themeColorOf, type DayMoments, type InkState, type Reason, type Ymd } from './ink-engine'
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

/** The time's light behind every page (ink-components.css .ink-light): by night its gradient alone. The eighteen still stars
 *  that stood over it read as a letter's dot and as a zero among digits, and once moved off the words as a row under the
 *  phone's own clock: gone (the council of 24 December 2026, second list, item 5). */
function lightLayer() {
  if (document.querySelector('body > .ink-light')) return
  const el = document.createElement('div')
  el.className = 'ink-light'
  el.setAttribute('aria-hidden', 'true')
  document.body.prepend(el)
}

/** The page's own meta tags (index.html), as they were, to put back on «مزخرف». */
const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
const ORIGINAL = { theme: meta('theme-color')?.content ?? '#9FC0E8', scheme: meta('color-scheme')?.content ?? 'light' }
/** The phone's clock (native/status-bar.ts, its one owner): dark letters by day, light by night, under what any page or the
 *  welcome says of its own top; nothing on the home (null), which speaks for itself. While «الإعدادات» or the first opening
 *  covers a page (coverHome), this is what is at the top, over that page's word. */
let clock: { word: ReturnType<typeof clockOver>; rank: Rank } | null = null
/** `page`: the page's own colour, for an Android web view that ends at the bars. */
function statusBar(night: boolean | null, page?: string) {
  const rank = covered ? OVER.layer : OVER.style
  if (clock && (night === null || clock.rank !== rank)) {
    clock.word.drop()
    clock = null
  }
  if (night === null) return
  const ground = night ? 'night' : 'paper'
  const ends = { top: page, bottom: page }
  if (clock) clock.word.to(ground, ends)
  else clock = { word: clockOver(ground, rank, ends), rank }
}

/** The home and the welcome keep their look in both styles (Talal 15 Dec 10:16 «لا خل الرأيسية مثل ما هي»; CLAUDE.md §8's
 *  first-screen lock): the welcome page wherever it shows, and the home («يومك», the path «/» with no screen in its
 *  hash). There the root carries data-ink-home, and every rule of «حبر» but the bottom bar's stands aside
 *  (tokens-ink.css, ink-components.css); the bars and the meta tags are the home's own. */
export const atHome = () => {
  if (covered) return false
  // (the welcome over a reply is the welcome: a question still in review when the app was closed is put back under it, App.tsx)
  if (asked && !document.querySelector('.wl')) return false
  if (welcomeLang && location.pathname !== LANGUAGE) welcomeLang = false
  return !!document.querySelector('.wl') || welcomeLang || (location.pathname === '/' && (location.hash === '' || location.hash === '#'))
}
/** The language picker the welcome opens (App.tsx: «/language» in its place, the welcome back after a choice) is one of
 *  the locked first screens (CLAUDE.md §8: «صفحة الترحيب، واختيار اللغة منها»): the home's look while it shows; opened
 *  from the settings or the header, it is «حبر»'s like any other screen. */
const LANGUAGE = '/language'
let welcomeLang = false
/** «الإعدادات» in «حبر» (theme/settings/skin.tsx) covers the whole screen, the home under it too: what shows is a page of the
 *  style, and the root says so while it is open; the home's mark is back as it closes. */
let covered = false
export function coverHome(on: boolean) {
  covered = on
  const moved = markHome()
  const shown = started?.shown()
  if (!shown) return
  if (moved) applyInk(shown)
  // over a page of the style nothing changes but whose word the clock takes
  else if (shown.style === 'ink') statusBar(shown.variant === 'night', themeColorOf(shown))
}
/** A question asked on the home is answered at the home's own address («/», App.tsx), and what shows is «اسأل», a page of the style
 *  (theme/ask/AskInk.tsx): the home's mark is off while it shows. With it on, every shared rule of «حبر» stood aside there: the texts'
 *  names kept the other look's white pill, too tight for them, and the commentaries' their frames. */
let asked = false
export function askedOnHome(on: boolean) {
  asked = on
  const moved = markHome()
  // a move between screens, though the address stays: in the light of now
  started?.refresh('navigate')
  const shown = started?.shown()
  if (moved && shown) applyInk(shown)
}
function markHome(): boolean {
  const root = document.documentElement
  const home = atHome()
  if (home === root.hasAttribute('data-ink-home')) return false
  root.toggleAttribute('data-ink-home', home)
  return true
}

export function applyInk(s: InkState) {
  const root = document.documentElement
  root.dataset.style = s.style
  if (s.style !== 'ink') {
    delete root.dataset.ink
    delete root.dataset.inkLight
  } else {
    lightLayer()
    root.dataset.ink = s.variant
    root.dataset.inkLight = s.light
  }
  if (s.style !== 'ink' || root.hasAttribute('data-ink-home')) {
    meta('theme-color')?.setAttribute('content', ORIGINAL.theme)
    meta('color-scheme')?.setAttribute('content', ORIGINAL.scheme)
    statusBar(null)
    return
  }
  meta('theme-color')?.setAttribute('content', themeColorOf(s))
  meta('color-scheme')?.setAttribute('content', s.variant === 'night' ? 'dark' : 'light')
  statusBar(s.variant === 'night', themeColorOf(s))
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
  markHome()
  sw.refresh('open')
  // the home's mark moves with the screen (a move, a return, the welcome gone); the shown state is put again only then
  const turn = (reason: Reason) => {
    const moved = markHome()
    sw.refresh(reason)
    const shown = sw.shown()
    if (moved && shown) applyInk(shown)
  }
  const look = (reason: Reason) => () => {
    if (loadStylePrefs().style === 'ink') void loadInkStyles().then(() => turn(reason), () => turn(reason))
    else turn(reason)
  }
  // the welcome over any screen (it shows at each opening, over the home, «#about» or a link's page, and comes after the
  // first render): the root marked home as it appears, that screen's look once it has gone; watched for the whole run
  let welcome = !!document.querySelector('.wl')
  new MutationObserver(() => {
    const now = !!document.querySelector('.wl')
    if (now === welcome) return
    welcome = now
    welcomeLang = !now && location.pathname === LANGUAGE
    look('navigate')()
  }).observe(document.body, { childList: true, subtree: true })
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
