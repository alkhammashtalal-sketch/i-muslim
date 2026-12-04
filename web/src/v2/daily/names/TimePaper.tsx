// «ضوء الوقت» on the paper of «هو الله» (add-on 0072-add283, Talal 4 Dec 11:06; CLAUDE.md §8): the layers of
// time-light.ts as elements under the text, for the name's page (NameCard.tsx) and the open card's pages in «يومك»
// (NameWCard.tsx). Decoration only: aria-hidden, nothing to press, no text.
// - By day the board's warm light over the paper (premium.py plight); by night the sky: the lapis, SkyLight's night,
//   and the widget's stars (sky-stars.ts) clear of every text, box and control as they stand.
// - `sticky`: the light held to the screen (a screen high), as the board's page is a screen, for a card longer than one;
//   else it fills its own box (a page of the widget's size).
// - The scale is the box's width over the board's page (328); the stars' over the widget board's 380 where asked.
// - Nothing moves: a new time is simply there.
import { useLayoutEffect, useRef, useState } from 'react'
import { PAGE_BOARD, paperLightLayers, skyLightLayers, type Layer, type Light } from './time-light'
import { placeStars, starPath, STAR_GOLD, STAR_HEART, STAR_HEART_RATIO, type SkyClear, type SkyStar } from './sky-stars'
// its rules are in name-card.css (the first screen's one style sheet: worker/test/budget-0072-add160.test.ts)

/** The sky as a layer: the painting's starless lapis drawn once as cover, never tiled (add-on 0072-add53). */
export const SKY_GROUND: Layer = { background: "#0f1f45 url('/art/sky-lapis.png') center / cover no-repeat", blend: 'normal' }

/** The layers of a page at a time: by night (`ground`: with the sky itself under SkyLight's night), by day the paper's. */
export function pageLayers(light: Light, k: number, rtl: boolean, ground: boolean): Layer[] {
  if (light === 'night') return [...(ground ? [SKY_GROUND] : []), ...skyLightLayers('night', 1, rtl)]
  return paperLightLayers(light, k, rtl)
}

/** The page's light: its layers under the text of its parent (which carries `position` and the stacking: see
 *  time-paper.css). `ground`: draw the night's sky too (where the parent's own background is the paper). */
export function PaperLight({ light, rtl, sticky = false, ground = false }: { light: Light; rtl: boolean; sticky?: boolean; ground?: boolean }) {
  const first = useRef<HTMLSpanElement>(null)
  const [k, setK] = useState(1)
  useLayoutEffect(() => {
    const box = first.current?.parentElement
    if (!box) return
    const place = () => {
      const w = box.getBoundingClientRect().width
      if (w > 0) setK((x) => (Math.abs(x - w / PAGE_BOARD) < 0.002 ? x : w / PAGE_BOARD))
    }
    place()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    ro?.observe(box)
    return () => ro?.disconnect()
  }, [])
  const layers = pageLayers(light, k, rtl, ground)
  // one empty layer keeps the measure when the time has none (Dhuhr on the paper)
  const shown: Layer[] = layers.length ? layers : [{ background: 'none', blend: 'normal' }]
  return (
    <>
      {shown.map((l, i) => (
        <span
          key={`${light}${i}`}
          ref={i === 0 ? first : undefined}
          className={`tl-pl${sticky ? ' is-sticky' : ''}`}
          style={{ background: l.background, mixBlendMode: l.blend }}
          aria-hidden="true"
          data-testid="time-paper-light"
          data-light={light}
        />
      ))}
    </>
  )
}

/** What the stars keep clear of: every element with its own text, and these boxes, rules and controls. */
const BOXES = 'a, button, summary, img, audio, svg:not(.tl-stars), .nc-div, .nc-quote-box, .tool-text, .nc-fold, .nc-khilaf, .nc-pair, .nb, .nd-made, .wc-pill, .wc-badge, .wc-dots, .wc-rule'

/** The night page's stars (the board's npage night): the widget's stars over the parent, clear of what is on it (and
 *  of `whole`, kept clear entire, e.g. a header with stars of its own); placed again when the parent changes size. */
export function PageStars({ seed, scale, whole }: { seed: number; scale?: (w: number) => number; whole?: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const [stars, setStars] = useState<{ w: number; h: number; d: string; hearts: SkyStar[] } | null>(null)
  const scaleRef = useRef(scale)
  scaleRef.current = scale
  useLayoutEffect(() => {
    const box = svg.current?.parentElement
    if (!box) return
    const place = () => {
      const r0 = box.getBoundingClientRect()
      const w = r0.width
      const h = r0.height
      if (!(w > 0 && h > 0)) return
      const clear: SkyClear[] = []
      const add = (el: Element) => {
        const r = el.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) clear.push({ x: (r.left - r0.left) / w, y: (r.top - r0.top) / h, w: r.width / w, h: r.height / h })
      }
      if (whole) box.querySelectorAll(whole).forEach(add)
      box.querySelectorAll('*').forEach((el) => {
        if (el.closest('.tl-stars, .tl-pl') || (whole && el.closest(whole))) return
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
        if (own || el.matches(BOXES)) add(el)
      })
      const placed = placeStars(w, h, scaleRef.current?.(w) ?? 1, clear, seed)
      setStars({ w, h, d: placed.map(starPath).join(''), hearts: placed })
    }
    place()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    ro?.observe(box)
    let alive = true
    void document.fonts?.ready.then(() => alive && place())
    return () => {
      alive = false
      ro?.disconnect()
    }
  }, [seed, whole])
  return (
    <svg ref={svg} className="tl-stars" aria-hidden="true" focusable="false" viewBox={stars ? `0 0 ${stars.w} ${stars.h}` : undefined} data-testid="time-paper-stars" data-count={stars?.hearts.length ?? 0}>
      {stars && (
        <>
          <path d={stars.d} fill={STAR_GOLD} />
          {stars.hearts.map((x, i) => (
            <circle key={i} cx={x.x.toFixed(2)} cy={x.y.toFixed(2)} r={(x.r * STAR_HEART_RATIO).toFixed(2)} fill={STAR_HEART} />
          ))}
        </>
      )}
    </svg>
  )
}
