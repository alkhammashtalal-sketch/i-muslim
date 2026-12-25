// The two stars of an Eid's own page in the premium design (polish/times/OccasionPremium.tsx), at the sides of its title in the painted
// head, as the two lanterns in the Ramadan premium page's card (PremiumLanterns.tsx): by the same rule, eight points from every
// text and button and under the phone's clock. Their chains come out of the painted sky (occ-art.css), and as the page is
// scrolled and the head shrinks they fade with its painting. Read lazily in a build with VITE_OCC_LANTERNS=on only; drawn while the
// occasions engine shows this Eid and «مظهر المناسبات» is on: an Eid over at its Maghrib, or called off, hangs nothing.
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDaySky } from '../daily/day-clock'
import { lightOf } from '../home/wcard/wcard-model'
import { safeTop } from './clearance'
import Hangings from './Hangings'
import { useOccasionArt } from './look'
import { ART, GAP, SETS, type Pairs } from './model'

/** A star's picture is as high as this at the most, and no lower than 7 tenths of it; its star's middle at this of its height. */
const MOST = 112
const LEAST = 0.7
const MIDDLE = 0.755
/** What the painting itself holds at the title's sides: the crescent and the sun, from each edge. */
const PAINTED = 34
const none = () => 0

export default function PremiumStars({ eid }: { eid: 'eidFitr' | 'eidAdha' }) {
  const art = useOccasionArt()
  const night = lightOf(useDaySky().state) === 'night'
  const mark = useRef<HTMLSpanElement>(null)
  const head = useRef<HTMLElement | null>(null)
  const [pairs, setPairs] = useState<Pairs | null>(null)
  useLayoutEffect(() => {
    const el = mark.current?.closest('.pe')?.querySelector<HTMLElement>('.ph') ?? null
    head.current = el
    const title = el?.querySelector<HTMLElement>('.ph-title')
    if (!el || !title) return
    const { w, h } = ART[SETS[eid].inner]
    const lay = () => {
      // (at the head's full height only: shrunk by the scroll, its title is elsewhere, and the stars are not seen)
      if (parseFloat(el.style.getPropertyValue('--ph-k')) > 0) return
      // (nor while the title comes in from the side as the page opens (premium-empty.css pe-in): read then, the stars stayed some
      // 23 px to one side of it, one of them against its letters, or found no room and never came)
      if (getComputedStyle(title).transform !== 'none') return
      const o = el.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(title)
      const t = range.getBoundingClientRect()
      const side = Math.min(t.left - o.left, o.right - t.right) - PAINTED - 2 * GAP
      const high = Math.min(MOST, (side * h) / w)
      if (high < MOST * LEAST) return setPairs(null)
      const wide = (high * w) / h
      const top = Math.max(safeTop() + GAP, (t.top + t.bottom) / 2 - o.top - MIDDLE * high)
      const next: Pairs = { inner: { art: SETS[eid].inner, x: [t.left - o.left - GAP - 3 - wide / 2, t.right - o.left + GAP + 3 + wide / 2], top: [top, top], bottom: top + high }, outer: null }
      setPairs((p) => (JSON.stringify(p) === JSON.stringify(next) ? p : next))
    }
    lay()
    const stands = () => requestAnimationFrame(lay)
    title.addEventListener('animationend', stands)
    title.addEventListener('animationcancel', stands)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(lay) : null
    ro?.observe(el)
    ro?.observe(title)
    return () => {
      title.removeEventListener('animationend', stands)
      title.removeEventListener('animationcancel', stands)
      ro?.disconnect()
    }
  }, [eid])
  return (
    <>
      <span ref={mark} hidden />
      {pairs && art?.set === eid && head.current && createPortal(<Hangings art={art} scene={head} edge={none} pairs={pairs} day="" night={night} gold={false} />, head.current)}
    </>
  )
}
