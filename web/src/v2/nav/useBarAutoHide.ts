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
  return on && hidden
}
