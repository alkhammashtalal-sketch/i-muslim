// The hero's foot (the council, 24 December, item 13 and the second round's first). The app's bar covered what the page says
// first under the belt: on a phone under 700 points high (an SE) the occasion's name with its count or greeting; and on every
// phone, on a day with the line of the next occasion, that line pushed the next prayer's name under the bar. The sky between the
// horizon and the belt gives way by what brings it over the bar, FOOT_MOST units at the most (Hero.tsx heroFoot), and nothing
// else is made smaller. A day with no line keeps the sky whole, and an occasion's lines take only the few points they may lack
// between them (occasions-art/occ-air.ts).
import { useLayoutEffect, useState, type RefObject } from 'react'
import { afterFonts, inkBox } from '../../ink-centre'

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

/** The foot for a day with a line: what brings `name` (the next prayer's name, its letters' foot) over the bar. On a short
 *  screen, where the most would not, what brings the line itself over it. `y`: their feet on the page with the hero whole. Pure. */
export function footFor(y: { line: number; name: number | null }, bar: number, s: number, short: boolean): number {
  const lack = (foot: number, air: number) => foot + air - bar
  if (y.name !== null && (!short || lack(y.name, 4) <= FOOT_MOST * s)) return footOf(lack(y.name, 4), s)
  return footOf(lack(y.line, 8), s)
}

/** The foot on a day of no occasion. An occasion's own is told by occ-air.ts (`set`). `on`: the mihrab's hero, on the page
 *  itself and not in a preview. */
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
      const line = [...page.querySelectorAll('.mh-body-top > .mh-occ, .mh-body-top > .mh-occ-note')].pop()
      const name = page.querySelector<HTMLElement>('.mh-next-name')
      const ink = name && (inkBox(name) ?? name.getBoundingClientRect())
      set((was) => {
        if (!line) return 0
        const whole = scrolled(page) + was * s
        return footFor({ line: line.getBoundingClientRect().bottom + whole, name: ink ? ink.bottom + whole : null }, barTop(page), s, window.innerHeight < SHORT)
      })
    }
    run()
    afterFonts(run)
    window.addEventListener('resize', run)
    // the next prayer's name, another at each prayer
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    const name = page.querySelector('.mh-next-name')
    if (name) ro?.observe(name)
    return () => {
      alive = false
      ro?.disconnect()
      window.removeEventListener('resize', run)
    }
  }, [hero, on, occasion, s, key])
  return [on ? cut : 0, set]
}
