// The ornament bands from the screen's edge to its edge on the iPad, the content in the column (Talal's decision 4,
// 26 November 23:03: «شريط الزخرفة في الآيباد من حافة الشاشة للحافة والمحتوى في العمود»). Wherever the page is a
// column narrower than the screen (the iPad, a wide window), the gaps beside the column are measured here, as
// --bleed-l and --bleed-r on the root (px), with data-bleed set. The home's scroll then reaches out by as much (its
// content box, the column's, unchanged), and each band goes out with it (app.css, mihrab.css, sky-full.css).
// Where the app's side panel stands beside the column (1000 px and wider), the gap on its side ends at the panel's inner
// edge: the band never crosses the panel's text (the coordinator's follow-up, 27 November).
// On a phone the column is the screen: nothing is set, and nothing changes (0 px against the phone references).
import { useLayoutEffect, type RefObject } from 'react'
import { bandHeight } from './band-fit'

export type Bleed = { l: number; r: number }
type Box = { left: number; right: number }

/** The gaps on each side of a column whose box runs from `left` to `right` on a screen `vw` wide (whole px; a gap under
 *  one px is none). `panel`, the side panel's box where it shows: on its side the gap ends at its inner edge. */
export function bleedOf(left: number, right: number, vw: number, panel?: Box | null): Bleed | null {
  let l = left
  let r = vw - right
  if (panel && panel.right > panel.left) {
    if (panel.left >= right) r = panel.left - right
    else if (panel.right <= left) l = left - panel.right
  }
  // down, never up: at an odd width (a phone unfolded, 673) each gap is a half px over, and two of them rounded up made the home a px
  // wider than the screen, so it moved sideways under a finger
  const px = (n: number) => Math.max(0, Math.floor(n + 0.01))
  const b = { l: px(l), r: px(r) }
  return b.l + b.r >= 1 ? b : null
}

/** The root's bleed, as set by watchBleed (null on a phone), for an element on the home's scroll (null elsewhere: a
 *  look's preview in a sheet keeps its bands in its own frame). */
export function currentBleed(el: Element): Bleed | null {
  const root = document.documentElement
  if (!root.hasAttribute('data-bleed') || !el.closest('.scroll.is-home')) return null
  const cs = getComputedStyle(root)
  return { l: parseFloat(cs.getPropertyValue('--bleed-l')) || 0, r: parseFloat(cs.getPropertyValue('--bleed-r')) || 0 }
}

export const BLEED_EVENT = 'muslim:bleed'

/** An iPhone app's scene wider than tall: iPhone Duo's inner display, open (add-on 0072-add260 §2.3: 951 × 669 pt on the
 *  iOS 27.1 simulator, the status bar on the right). The app is portrait-only, so no other iPhone has one; not the iPad,
 *  not Android, not a browser (`cap`: Capacitor's platform, 'ios' in the iPhone app). Measured on the scene itself, not on
 *  screen.width (which the simulator leaves at the outer display's 466 × 678 when it opens). */
export const wideIPhoneScene = (w: number, h: number, ua: string, cap: string | undefined): boolean =>
  cap === 'ios' && /\biPhone\b/.test(ua) && w > h

const capPlatform = (): string | undefined =>
  (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.()

/** Measures `col` against the screen (and the side panel beside it) on every resize; returns the stop. */
export function watchBleed(col: HTMLElement): () => void {
  const root = document.documentElement
  let last = ''
  const run = () => {
    // data-wide-scene (app.css): the column's side safe areas belong to the screen's edges there (add260 §2.3)
    const wide = wideIPhoneScene(root.clientWidth, root.clientHeight, navigator.userAgent, capPlatform())
    if (wide !== root.hasAttribute('data-wide-scene')) root.toggleAttribute('data-wide-scene', wide)
    const r = col.getBoundingClientRect()
    // from the page's own edge, not the window's: a wide window made narrow (a phone folded, a tablet turned) finds the home still out by
    // the gaps it had, so the page is wider than the screen, and in a right-to-left one that moves it all aside by the old gap: measured from
    // the window, the old gap was found again and never let go (28 December)
    const x = root.getBoundingClientRect().left
    const aside = col.parentElement?.querySelector<HTMLElement>(':scope > .aside')
    const p = aside && getComputedStyle(aside).display !== 'none' ? aside.getBoundingClientRect() : null
    const b = r.width > 0 ? bleedOf(r.left - x, r.right - x, root.clientWidth, p && p.width > 0 ? { left: p.left - x, right: p.right - x } : null) : null
    const key = b ? `${b.l},${b.r}` : ''
    if (key === last) return
    last = key
    if (b) {
      root.style.setProperty('--bleed-l', `${b.l}px`)
      root.style.setProperty('--bleed-r', `${b.r}px`)
      root.setAttribute('data-bleed', '')
    } else {
      root.style.removeProperty('--bleed-l')
      root.style.removeProperty('--bleed-r')
      root.removeAttribute('data-bleed')
    }
    window.dispatchEvent(new Event(BLEED_EVENT))
  }
  run()
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
  ro?.observe(col)
  ro?.observe(root)
  window.addEventListener('resize', run)
  return () => {
    ro?.disconnect()
    window.removeEventListener('resize', run)
    root.style.removeProperty('--bleed-l')
    root.style.removeProperty('--bleed-r')
    root.removeAttribute('data-bleed')
    root.removeAttribute('data-wide-scene')
  }
}

/** A band.webp band that runs out with the page where it bleeds: its height (--band-h on the element) is the one at
 *  which a whole number of half tiles fills its width (band-fit.ts), from `base` (--band-base), its height on a phone;
 *  with no bleed both properties are removed and the band is drawn exactly as before. */
export function useBleedBand(ref: RefObject<HTMLElement | null>, base: number) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const w = el.getBoundingClientRect().width
      if (currentBleed(el) && w > 0) {
        el.style.setProperty('--band-h', `${bandHeight(w, base).toFixed(3)}px`)
        el.style.setProperty('--band-base', `${base.toFixed(3)}px`)
      } else {
        el.style.removeProperty('--band-h')
        el.style.removeProperty('--band-base')
      }
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    window.addEventListener(BLEED_EVENT, fit)
    return () => {
      ro?.disconnect()
      window.removeEventListener(BLEED_EVENT, fit)
    }
  }, [ref, base])
}
