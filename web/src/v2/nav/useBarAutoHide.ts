import { useEffect, useState, type RefObject } from 'react'
import { BAR, barTracker } from './bar-hide'

/** The page's own scrolling column: main#main.scroll, or in the premium design the page itself, .pe («المكتبة»,
 *  «القرّاء»); not «اسأل»'s start screen, whose box keeps the bar's room. A sheet's or a list's own scrolling is not the
 *  page's. */
export function isPageColumn(el: { id?: string; classList?: { contains(c: string): boolean } } | null): boolean {
  const c = el?.classList
  return !!c && ((el!.id === 'main' && c.contains('scroll')) || (c.contains('pe') && !c.contains('ak')))
}

/** Whether the floating bar is hidden now (./bar-hide.ts): the page's own scrolling column (isPageColumn; heard on the
 *  document, so a new page's column needs no new listener),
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
      if (!el || !isPageColumn(el)) return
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
/** By day and by night: the tasbih's «بعد الصلاة» (tasbih-premium.md item 7, «الشريط السفلي لا يغطي بعد الصلاة»), in
 *  its current card and in the premium design's. */
export const COVER_ALWAYS = '.tasbih-after, .tb-after'
/** The air kept between the bar and «بعد الصلاة», px: the card's edge never touching the bar. */
export const COVER_AIR = 8
/** What the bar steps aside for now: the night page's labels only by night. */
export const coverAvoid = (night: boolean) => (night ? `${COVER_AVOID}, ${COVER_ALWAYS}` : COVER_ALWAYS)
/** The event a page sends when a part the bar steps aside for has just been drawn or moved. */
export const COVER_RECHECK = 'muslim:bar-cover'
/** Sends it whenever the element's size changes (the words arriving, a font coming in, a card opening), for as long as
 *  the element is on the page; returns the clean-up. */
export function coverWatch(el: Element | null): () => void {
  if (!el || typeof ResizeObserver !== 'function') return () => {}
  const ro = new ResizeObserver(() => window.dispatchEvent(new Event(COVER_RECHECK)))
  ro.observe(el)
  return () => ro.disconnect()
}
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
      if (!nav || nav.contains(document.activeElement)) return setCover(false)
      // the bar's place where it stands when shown (kept from the last time it was seen there)
      if (!nav.classList.contains('is-hidden')) place = nav.getBoundingClientRect()
      if (!place) return
      const at = place
      const near = { top: at.top - COVER_AIR, bottom: at.bottom + COVER_AIR, left: at.left, right: at.right }
      const hit =
        ('lookNight' in root.dataset &&
          [...document.querySelectorAll<HTMLElement>(COVER_AVOID)].some((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && overlaps(r, at)
          })) ||
        [...document.querySelectorAll<HTMLElement>(COVER_ALWAYS)].some((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && overlaps(r, near)
        })
      setCover(hit)
    }
    const soon = () => (raf ||= requestAnimationFrame(check))
    document.addEventListener('scroll', soon, { capture: true, passive: true })
    window.addEventListener('resize', soon)
    // a page whose covered part comes late (the tasbih's card after its hadiths load) asks to be looked at again
    window.addEventListener(COVER_RECHECK, soon)
    document.fonts?.addEventListener?.('loadingdone', soon)
    const mo = new MutationObserver(soon)
    mo.observe(root, { attributes: true, attributeFilter: ['data-look-night'] })
    const nav = navRef.current
    nav?.addEventListener('focusin', soon)
    nav?.addEventListener('focusout', soon)
    // the bar's place is read where it rests, not mid-slide: looked at again when its move ends
    nav?.addEventListener('transitionend', soon)
    // the page's content arrives after the first paint (the sky, the cards): look again for a few seconds
    const t = [300, 1000, 2500].map((ms) => setTimeout(soon, ms))
    soon()
    return () => {
      document.removeEventListener('scroll', soon, { capture: true })
      window.removeEventListener('resize', soon)
      window.removeEventListener(COVER_RECHECK, soon)
      document.fonts?.removeEventListener?.('loadingdone', soon)
      mo.disconnect()
      nav?.removeEventListener('focusin', soon)
      nav?.removeEventListener('focusout', soon)
      nav?.removeEventListener('transitionend', soon)
      t.forEach(clearTimeout)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [on, navRef])
  return cover
}
