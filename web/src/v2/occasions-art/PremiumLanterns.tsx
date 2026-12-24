// The two lanterns of the premium Ramadan page (polish/times/RamadanPremium.tsx), which keeps its form (islamic-art-
// 1224.md «الصفحات»; ramadan-page.ts): hung from its first card's upper edge, one at each side of the words beside the
// painting, over the countdown's box, by the same rule (8 points from every text, no text moved). Read lazily in a build
// with VITE_OCC_LANTERNS=on only; drawn while the occasions engine shows Ramadan and «مظهر المناسبات» is on.
import { useLayoutEffect, useRef, useState } from 'react'
import { useDaySky } from '../daily/day-clock'
import { lightOf } from '../home/wcard/wcard-model'
import Hangings from './Hangings'
import { useOccasionArt } from './look'
import { SETS, type Pairs } from './model'

/** The card's upper edge, inside its gold frame. */
const EDGE = 4
const edge = () => EDGE

export default function PremiumLanterns() {
  const art = useOccasionArt()
  const night = lightOf(useDaySky().state) === 'night'
  const mark = useRef<HTMLSpanElement>(null)
  const card = useRef<HTMLElement | null>(null)
  const [pairs, setPairs] = useState<Pairs | null>(null)
  useLayoutEffect(() => {
    const el = mark.current?.parentElement ?? null
    card.current = el
    const words = el?.querySelector<HTMLElement>('.tp-rtx')
    if (!el || !words) return
    const lay = () => {
      const o = el.getBoundingClientRect()
      const w = words.getBoundingClientRect()
      const count = words.querySelector('.rm-count')?.getBoundingClientRect()
      const next: Pairs = {
        inner: { art: SETS.ramadan.inner, x: [w.left - o.left + 12, w.right - o.left - 12], top: [EDGE, EDGE], bottom: Math.min(96, (count ? count.top : w.bottom) - o.top - 6) },
        outer: null,
      }
      setPairs((p) => (JSON.stringify(p) === JSON.stringify(next) ? p : next))
    }
    lay()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(lay)
    ro.observe(el)
    ro.observe(words)
    return () => ro.disconnect()
  }, [])
  return (
    <>
      <span ref={mark} hidden />
      {pairs && art?.set === 'ramadan' && <Hangings art={art} scene={card} edge={edge} pairs={pairs} day="" night={night} />}
    </>
  )
}
