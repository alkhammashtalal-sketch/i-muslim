// Read only in a build with VITE_POLISH_G1=on (App.tsx; flag.ts): marks the page (every rule of polish-g1.css is under
// html[data-polish='g1']), puts the fade before the bar (G1 #1), and keeps the batch's new framed texts centred by their
// ink (CLAUDE.md §8, Talal 3 Dec 09:43; ink-nudge.ts, the measure the settings and «أهدافي» use): the days of a goal's
// reminder, now seven in one row, and the tools' one header row. The frames the settings and the goals already watch
// (NUDGE_FRAMES: the text buttons, «استمع», «جرّب الأذان الآن») are not repeated here.
import type { InkAxes } from '../ink-centre'
import './polish-g1.css'

export const POLISH_FRAMES: Record<string, InkAxes> = {
  '.gr-days .dt-chip': 'both',
  '.polish-head .v2-lang-pill': 'both',
  '.polish-head .v2-icon-btn': 'both',
}

/** How far over the bar the fade begins, px; and on the home with its lines set over the bar and nothing scrolled. */
const OVER = 44
const REST = 4

/** The fade before the floating bar (G1 #1): an element of its own on the body, fixed under the bar (z-index 19, the bar
 *  20, the page 1; the welcome, the journey and the sheets above all), as tall as the bar's top from the screen's foot and
 *  16 px more, 44 on the home (polish-g1.css). It is there while the bar is shown and goes when the bar hides (bar-hide.ts) or the page
 *  has none, so App.tsx draws nothing for it. */
function fadeBeforeBar() {
  const fade = document.createElement('div')
  fade.className = 'polish-fade is-hidden'
  fade.setAttribute('aria-hidden', 'true')
  fade.dataset.testid = 'polish-fade'
  const ground = document.createElement('span')
  ground.className = 'polish-ground'
  fade.append(ground)
  document.body.append(fade)
  let nav: HTMLElement | null = null
  /** Over a premium page (`.pe`: «المكتبة», «القرّاء», «اسأل») the fade is that page's own ground: its paper with the light
   *  of the time, or the night's sky (premium-empty.css), as tall as the page and standing on its foot, so the grain and
   *  the light go on under the bar. In the app's pale paper it was a band of another colour there, near white by night.
   *  The light's layers are the page's (TimeLayers.tsx, their style inline), copied when they change; nothing is measured
   *  in a scrolled frame. */
  let laid = ''
  function layGround() {
    const pe = document.querySelector<HTMLElement>('.pe')
    const lights = pe ? [...pe.querySelectorAll<HTMLElement>(':scope > .tl-pl')] : []
    const key = pe ? [innerWidth, pe.dataset.light, ...lights.map((l) => l.getAttribute('style'))].join('|') : ''
    if (key === laid) return
    laid = key
    fade.classList.toggle('on-pe', !!pe)
    if (!pe) return
    // its place in the window without the page's own entrance (a transform): offsets leave it out
    ground.style.left = `${(pe.offsetParent?.getBoundingClientRect().left ?? 0) + pe.offsetLeft}px`
    ground.style.width = `${pe.offsetWidth}px`
    ground.dataset.light = pe.dataset.light ?? ''
    ground.replaceChildren(
      ...lights.map((l) => {
        const c = l.cloneNode() as HTMLElement
        c.className = 'tl-pl'
        c.removeAttribute('data-testid')
        return c
      }),
    )
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => sync()) : null
  // one watch for the page's changes: the bar (its fade), a reminder's days (fitDays) and the tools' header (fitHeads)
  // when they come, go or resize
  function sync() {
    const n = document.querySelector<HTMLElement>('nav.v2-nav')
    if (n !== nav) {
      if (nav) ro?.unobserve(nav)
      nav = n
      if (n) ro?.observe(n)
    }
    fade.classList.toggle('is-hidden', !n || n.classList.contains('is-hidden'))
    fade.classList.toggle('on-paper', !!document.querySelector('.mh-page.is-paper'))
    fade.classList.toggle('at-home', !!document.querySelector('.v2-home, .mh-page'))
    // the fade's two gold rails continue the page's margin rules: none where the page draws none, the default look
    // (talal-1216 §4, mihrab.css) and «المخطوطة المذهّبة» (codex.css). Read from the look's marks, not the computed
    // style: sync runs on the page's mutations, and a style read there forced a second style pass in every scrolled
    // frame (review of 61e442068)
    fade.classList.toggle('no-rails', !!document.querySelector(".mh-page.is-paper[data-look='mihrab'], .mh-page.is-paper[data-hero='codex1-hero']"))
    layGround()
    if (n && n.offsetHeight) fade.style.setProperty('--pg1-bar', `${n.offsetHeight}px`)
    atRest()
    fitDays()
    fitHeads()
  }
  // on the home, on a day whose lines are set over the bar (home/mihrab/foot.ts data-line, an occasion's data-occ), it grows with the
  // first points of the scroll, from REST over the bar to its whole height (polish-g1.css)
  let over = 0
  function atRest(home: Element | null = document.querySelector('.scroll.is-home')) {
    const px = home?.querySelector('.mh-page[data-line], .mh-page[data-occ]') ? Math.min(OVER, REST + Math.max(0, home.scrollTop)) : OVER
    if (px !== over) fade.style.setProperty('--pg1-over', `${(over = px)}px`)
  }
  addEventListener('scroll', (e) => e.target instanceof Element && e.target.matches('.scroll.is-home') && atRest(e.target), { capture: true, passive: true })
  void document.fonts?.ready.then(sync)
  addEventListener('resize', sync)
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'data-light'] })
  sync()
}

/** The days of a goal's reminder (G1 #3): one size for the seven, the largest (up to the sheet's 14.5 px) at which the
 *  longest name sits whole in its tile with 2 px of air each side; under 11 px (a language whose short names are long)
 *  the row goes to two rows of four at 11 px instead of shrinking the words past reading. */
const DAY_MAX = 14.5
const DAY_MIN = 11
function fitDays() {
  for (const row of document.querySelectorAll<HTMLElement>('.gr-days')) {
    const chips = [...row.querySelectorAll<HTMLElement>('.dt-chip')]
    if (chips.length !== 7 || !row.clientWidth) continue
    const cur = parseFloat(getComputedStyle(chips[0]).fontSize) || DAY_MAX
    const range = document.createRange()
    const widest = Math.max(
      ...chips.map((c) => {
        range.selectNodeContents(c)
        return range.getBoundingClientRect().width
      }),
    )
    if (!widest) continue
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0
    const room = (row.clientWidth - 6 * gap) / 7 - 2 - 4
    const fit = (cur * room) / widest
    const two = fit < DAY_MIN
    const size = `${Math.min(DAY_MAX, Math.max(DAY_MIN, Math.floor(fit * 4) / 4))}px`
    if (row.style.getPropertyValue('--pg1-day-fs') !== size) row.style.setProperty('--pg1-day-fs', size)
    row.classList.toggle('pg1-two-rows', two)
  }
}

/** The tools' header row (G1 #6) stays one line of 52 px: when the title does not fit beside the language's name, the
 *  language button shows its globe alone (.ph-tight; its name stays its accessible name). The name's width is kept from
 *  when it showed, so the button gets it back as soon as the title has the room (a wider screen, a shorter title). */
function fitHeads() {
  for (const head of document.querySelectorAll<HTMLElement>('.polish-head')) {
    const title = head.querySelector<HTMLElement>('.ph-title')
    const pill = head.querySelector<HTMLElement>('.v2-lang-pill')
    if (!title || !pill || !title.clientWidth) continue
    const tight = head.classList.contains('ph-tight')
    if (!tight) pill.dataset.full = String(pill.offsetWidth)
    const room = title.clientWidth - (tight ? Number(pill.dataset.full ?? pill.offsetWidth) - pill.offsetWidth : 0)
    head.classList.toggle('ph-tight', title.scrollWidth > room + 0.5)
  }
}

document.documentElement.dataset.polish = 'g1'
fadeBeforeBar()
// the measure itself only lazily, as everywhere in the app (ink134.test.ts: never before the first screen)
void import('../ink-nudge').then((m) => m.watchNudge(document.body, POLISH_FRAMES))
