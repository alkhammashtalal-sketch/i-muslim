// «ضوء الوقت» on «هو الله» (add-on 0072-add283, Talal 4 Dec 11:06; CLAUDE.md §8): the layers of time-light.ts and
// paper-light.ts as elements, for the name's page (NameCard.tsx) and the open card's pages in «يومك» (NameWCard.tsx).
// Decoration only: aria-hidden, nothing to press, no text. Read lazily (with time-light.css) after the first screen, the
// size budget's way (worker/test/budget-0072-add160.test.ts; lazy-screens.tsx warms it up): until then the page is as
// it was, nothing waits for it.
// - The sky: SkyLight over the header (HeadLight).
// - By day the board's warm light over the paper (premium.py plight); by night the sky: the lapis, SkyLight's night,
//   and the widget's stars (sky-stars.ts) clear of every text, box and control as they stand.
// - `sticky`: the light held to the screen (a screen high), as the board's page is a screen, for a card longer than one;
//   else it fills its own box (a page of the widget's size).
// - The scale is the box's width over the board's page (328); the stars' over the widget board's 380 where asked.
// - Nothing moves: a new time is simply there.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { skyLightLayers, type Layer, type Light } from './time-light'
import { PAGE_BOARD, PAGE_STAR_SEED, paperLightLayers } from './paper-light'
import { pageStars, placeStars, starPath, STAR_GOLD, STAR_HEART, STAR_HEART_RATIO, type SkyClear, type SkyStar } from './sky-stars'
import './time-light.css'
import { watchCardInk } from './name-card-ink'

/** «ضوء الوقت» on the sky (add-on 0072-add283): SkyLight's layers (time-light.ts) over the painting's lapis and its
 *  stars, at the header's own scale (its width over the widget board's 380) and size. Above the shamsa's picture and
 *  under the name and every line; kept off the shamsa's ornament by a mask round it (time-light.css), so the name's disc
 *  keeps its ground in every light, as the board draws the medallion whole over the lit sky. */
export function HeadLight({ light, rtl }: { light: Light; rtl: boolean }) {
  const first = useRef<HTMLSpanElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const head = first.current?.parentElement
    if (!head) return
    const place = () => {
      const r = head.getBoundingClientRect()
      if (!(r.width > 0 && r.height > 0)) return
      // the shamsa's centre and half side in the header, for the mask that keeps the light off its ornament
      const sh = head.querySelector<HTMLElement>('.nc-shamsa')?.getBoundingClientRect()
      if (sh && sh.width > 0) {
        head.style.setProperty('--nc-shx', `${(sh.left + sh.width / 2 - r.left).toFixed(1)}px`)
        head.style.setProperty('--nc-shy', `${(sh.top + sh.height / 2 - r.top).toFixed(1)}px`)
        head.style.setProperty('--nc-shr', `${(sh.width / 2).toFixed(1)}px`)
      }
      setBox((b) => (b && Math.abs(b.w - r.width) < 0.5 && Math.abs(b.h - r.height) < 0.5 ? b : { w: r.width, h: r.height }))
    }
    place()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    ro?.observe(head)
    return () => ro?.disconnect()
  }, [])
  const s = box ? box.w / 380 : 1
  const layers = skyLightLayers(light, s, rtl, box ?? undefined)
  return (
    <>
      {layers.map((l, i) => (
        <span key={`${light}${i}`} ref={i === 0 ? first : undefined} className="nc-hl" style={{ background: l.background, mixBlendMode: l.blend }} aria-hidden="true" data-testid="name-head-light" />
      ))}
    </>
  )
}

/** The sky as a layer: the painting's starless lapis (add-on 0072-add53) as its seamless tile, 3 px a point (all-pages-1224 §2). */
export const SKY_GROUND: Layer = { background: "#0f1f45 url('/art/lapis3x.webp') center / 384px", blend: 'normal' }

/** The layers of a page at a time: by night (`ground`: with the sky itself under SkyLight's night), by day the paper's. */
export function pageLayers(light: Light, k: number, rtl: boolean, ground: boolean): Layer[] {
  if (light === 'night') return [...(ground ? [SKY_GROUND] : []), ...skyLightLayers('night', 1, rtl)]
  return paperLightLayers(light, k, rtl)
}

/** The page's light: its layers under the text of its parent (which carries `position` and the stacking: see
 *  time-light.css). `ground`: draw the night's sky too (where the parent's own background is the paper). */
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
  // The «هو الله» card's framed texts centred by their ink (name-card-ink.ts; CLAUDE.md §8, Talal 4 Dec 13:20): started
  // here, with this part every card draws and reads lazily, so none of it is read before the first screen (the size
  // budget, worker/test/budget-0072-add160.test.ts); the card is this layer's parent. On an open page of «يومك» (the
  // layer's parent `.wc-page`), its verses' room for their ink (item shahid140).
  useEffect(() => {
    const card = first.current?.parentElement
    return card?.matches('.nc, .wc-page') ? watchCardInk(card) : undefined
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
 *  of `whole`, kept clear entire, e.g. a header with stars of its own); placed again when the parent changes size.
 *  A page's text scrolls, so its stars stand over the first text and in the two edges alone, 10 px from every letter
 *  (sky-stars.ts pageStars; the council of 24 Dec 2026, item 1); and none in the column of the title of the page's fixed head
 *  (`.ph-title`), under which the page passes: a star came up beside its letters. A card of «يومك» gives its `scale` and keeps the
 *  widget's own stars. */
export function PageStars({ seed = PAGE_STAR_SEED, scale, whole }: { seed?: number; scale?: (w: number) => number; whole?: string }) {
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
      const card = scaleRef.current
      // the lines as their letters stand (a paragraph's box is wider than its ink)
      const letters: SkyClear[] = []
      if (!card) {
        const line = document.createRange()
        const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent!.trim()) continue
          line.selectNodeContents(n)
          for (const r of line.getClientRects()) if (r.width > 0 && r.height > 0) letters.push({ x: (r.left - r0.left) / w, y: (r.top - r0.top) / h, w: r.width / w, h: r.height / h })
        }
      }
      const top = h * Math.min(1, ...letters.map((c) => c.y))
      const title = card ? undefined : box.parentElement?.querySelector('.ph-title')?.getBoundingClientRect()
      if (title?.width) letters.push({ x: (title.left - r0.left) / w, y: 0, w: title.width / w, h: 1 })
      const placed = card ? placeStars(w, h, card(w), clear, seed) : pageStars(w, h, 1, clear, letters, top, seed)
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

/** In «حبر» the night of an inner page is its gradient alone (the council of 24 Dec 2026, second list, item 5), so a page that style has
 *  not drawn yet lays no star either; the home and the welcome keep theirs (theme/ink-runtime.ts, `data-ink-home`). */
const gradientAlone = () => {
  const root = document.documentElement
  return root.dataset.style === 'ink' && !root.hasAttribute('data-ink-home')
}

/** The one entry the pages read lazily (time-layers-lazy.tsx): the header's sky light, the page's light, or its stars. */
export default function TimeLayer(p: ({ part: 'head' } & Parameters<typeof HeadLight>[0]) | ({ part: 'paper' } & Parameters<typeof PaperLight>[0]) | ({ part: 'stars' } & Parameters<typeof PageStars>[0])) {
  if (import.meta.env.VITE_THEME_INK === 'on' && p.part === 'stars' && gradientAlone()) return null
  return p.part === 'head' ? <HeadLight {...p} /> : p.part === 'paper' ? <PaperLight {...p} /> : <PageStars {...p} />
}
