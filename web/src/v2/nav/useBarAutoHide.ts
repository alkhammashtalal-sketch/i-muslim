import { useEffect, useState, type RefObject } from 'react'
import { BAR, barTracker } from './bar-hide'

/** Whether the floating bar is hidden now (./bar-hide.ts): the page's own scrolling column (main#main.scroll, heard on
 *  the document, so a new page's column needs no new listener; a sheet's or a list's own scrolling is not the page's),
 *  a pause in it, a tap in the top strip or on the header away from its buttons, the focus moving into the bar.
 *  `pageKey` changes with the page: every page starts with the bar shown. `on` false (no bar on this page): nothing is
 *  listened to. The scrolling's bookkeeping stays out of React (bar-hide.ts barTracker): the app renders again only
 *  when the bar hides or comes back, not on each scroll event. */
export function useBarAutoHide(navRef: RefObject<HTMLElement | null>, on: boolean, pageKey: string): boolean {
  const [hidden, setHidden] = useState(false)
  const covering = useNightCover(navRef, on)
  const [{ step: dispatch }] = useState(() => barTracker(setHidden))
  useEffect(() => dispatch({ kind: 'reset' }), [pageKey, on, dispatch])
  useEffect(() => {
    if (!on) return
    let idle = 0
    const onScroll = (e: Event) => {
      const el = e.target as HTMLElement | null
      if (!el || el.id !== 'main' || !el.classList?.contains('scroll')) return
      dispatch({ kind: 'scroll', y: el.scrollTop, max: el.scrollHeight - el.clientHeight })
      clearTimeout(idle)
      idle = window.setTimeout(() => dispatch({ kind: 'idle' }), BAR.idleMs)
    }
    // The top strip: the safe area's top (the status bar, measured once by a probe) and BAR.topStrip under it.
    let safeTop = 0
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;top:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top)'
    document.body.appendChild(probe)
    safeTop = parseFloat(getComputedStyle(probe).paddingTop) || 0
    probe.remove()
    // A tap in the top strip, or on the page's header where nothing is to be pressed (its title, its background).
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null
      const onHeader = !!t?.closest?.('header') && !t.closest('button, a, input, select, textarea, [role="button"], [role="link"]')
      if (e.clientY <= safeTop + BAR.topStrip || onHeader) dispatch({ kind: 'top-tap' })
    }
    const nav = navRef.current
    const onFocus = () => dispatch({ kind: 'focus' })
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    document.addEventListener('pointerdown', onDown, { capture: true, passive: true })
    nav?.addEventListener('focusin', onFocus)
    return () => {
      clearTimeout(idle)
      document.removeEventListener('scroll', onScroll, { capture: true })
      document.removeEventListener('pointerdown', onDown, { capture: true })
      nav?.removeEventListener('focusin', onFocus)
    }
  }, [on, navRef, dispatch])
  return on && (hidden || covering)
}

/** On the night page (decision 265 (أ) §9, the NightHome board): the bar never covers the circles' labels or «كل
 *  الاختصارات». While one of them stands where the bar stands, the bar steps aside (as it does on scrolling down) and
 *  comes back as soon as they move out of its place; the focus moving into the bar keeps it shown. */
export const COVER_AVOID = '.sc-shortcuts.is-ringed .sc-label, .yd-alltiles'
/** Whether a box overlaps the bar's place (pure; tested). */
export const overlaps = (a: { top: number; bottom: number; left: number; right: number }, b: { top: number; bottom: number; left: number; right: number }) =>
  a.top < b.bottom && a.bottom > b.top && a.left < b.right && a.right > b.left
function useNightCover(navRef: RefObject<HTMLElement | null>, on: boolean): boolean {
  const [cover, setCover] = useState(false)
  useEffect(() => {
    if (!on) return setCover(false)
    const root = document.documentElement
    let place: DOMRect | null = null
    let raf = 0
    const check = () => {
      raf = 0
      const nav = navRef.current
      if (!nav || !('lookNight' in root.dataset) || nav.contains(document.activeElement)) return setCover(false)
      // the bar's place where it stands when shown (kept from the last time it was seen there)
      if (!nav.classList.contains('is-hidden')) place = nav.getBoundingClientRect()
      if (!place) return
      const hit = [...document.querySelectorAll<HTMLElement>(COVER_AVOID)].some((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && overlaps(r, place!)
      })
      setCover(hit)
    }
    const soon = () => (raf ||= requestAnimationFrame(check))
    document.addEventListener('scroll', soon, { capture: true, passive: true })
    window.addEventListener('resize', soon)
    const mo = new MutationObserver(soon)
    mo.observe(root, { attributes: true, attributeFilter: ['data-look-night'] })
    const nav = navRef.current
    nav?.addEventListener('focusin', soon)
    nav?.addEventListener('focusout', soon)
    // the page's content arrives after the first paint (the sky, the cards): look again for a few seconds
    const t = [300, 1000, 2500].map((ms) => setTimeout(soon, ms))
    soon()
    return () => {
      document.removeEventListener('scroll', soon, { capture: true })
      window.removeEventListener('resize', soon)
      mo.disconnect()
      nav?.removeEventListener('focusin', soon)
      nav?.removeEventListener('focusout', soon)
      t.forEach(clearTimeout)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [on, navRef])
  return cover
}
