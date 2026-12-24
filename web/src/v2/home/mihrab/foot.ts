// The hero's foot on a short screen (the council, 24 December, item 13). On a phone under 700 points high (an SE) the app's bar
// covered what the page says first under the belt: the occasion's name with its count or greeting, and on an ordinary day the
// line of the next occasion. The sky between the horizon and the belt gives way by what brings it over the bar, FOOT_MOST
// units at the most (Hero.tsx heroFoot), and nothing else is made smaller. Where the screen is taller nothing changes, but for
// the few points an occasion's lines may lack between them (occasions-art/occ-air.ts).
import { useLayoutEffect, useState, type RefObject } from 'react'
import { afterFonts } from '../../ink-centre'

/** A screen under this height is short. */
export const SHORT = 700
/** The most the foot gives, in the hero's units: the path's ends then lie along the horizon, their names between it and the
 *  belt (Hero.tsx heroFoot). */
export const FOOT_MOST = 76

/** The top of the app's bar on the screen, with the page at its top. */
export function barTop(page: HTMLElement): number {
  const safe = document.createElement('i')
  safe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:env(safe-area-inset-bottom,0px)'
  page.append(safe)
  const h = safe.getBoundingClientRect().height
  safe.remove()
  return window.innerHeight - h - 22 - (parseFloat(getComputedStyle(page).getPropertyValue('--v2-nav-h')) || 60)
}
/** How far the page's boxes are drawn above where they stand with nothing scrolled. */
export function scrolled(page: HTMLElement): number {
  let y = 0
  for (let p = page.parentElement; p; p = p.parentElement) y += p.scrollTop
  return y
}
/** The units the foot gives for `lack` points at the page's scale. Pure. */
export const footOf = (lack: number, s: number, most = FOOT_MOST) => Math.max(0, Math.min(most, Math.ceil(lack / (s || 1))))

/** The foot on an ordinary day: the next occasion's line over the bar on a short screen. An occasion's own is told by
 *  occ-air.ts (`set`). `on`: the mihrab's hero, on the page itself and not in a preview. */
export function useFoot(hero: RefObject<HTMLElement | null>, on: boolean, occasion: boolean, s: number, key: string): [number, (n: number) => void] {
  const [cut, set] = useState(0)
  useLayoutEffect(() => {
    if (!on) return set(0)
    if (occasion) return
    const page = hero.current?.closest<HTMLElement>('.mh-page')
    if (!page) return
    let alive = true
    const run = () => {
      if (!alive) return
      const line = window.innerHeight < SHORT ? page.querySelector('.mh-body-top > .mh-occ, .mh-body-top > .mh-occ-note') : null
      set((was) => (line ? footOf(line.getBoundingClientRect().bottom + scrolled(page) + was * s + 8 - barTop(page), s) : 0))
    }
    run()
    afterFonts(run)
    window.addEventListener('resize', run)
    return () => {
      alive = false
      window.removeEventListener('resize', run)
    }
  }, [hero, on, occasion, s, key])
  return [on ? cut : 0, set]
}
