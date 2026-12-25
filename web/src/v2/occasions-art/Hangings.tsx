// The ornaments themselves («معلّقات», islamic-art-1224.md): lanterns in Ramadan, stars on the two Eids, hung from an arch
// in the scene that draws them (the home's hero, the Ramadan page's mihrab). Decoration only: aria-hidden, no pointer, out
// of the layout, every picture's size written; read lazily, and its pictures with it, only while an occasion is shown.
//   - Room: each pair as large as the texts allow (model.ts place), measured from the letters drawn (clearance.ts), again
//     when the texts, the language or the width change. No text moves for an ornament.
//   - Motion (occ-art.css): transform and opacity alone. The lamps light one after another (1.2 s), then sway 1.7° and
//     glow; every animation has a finite count and is at rest within 20 s. Paused off the screen and with the app behind
//     (watchPaused); none with reduced motion or low power (the sky's own useStill). No canvas, no timer, no frame loop.
import { useEffect, useMemo, useRef, useState, type AnimationEvent, type CSSProperties, type RefObject } from 'react'
import { useStill } from '../home/sky/full/states'
import { usePicture } from '../ornament/picture'
import { keepOf, safeTop } from './clearance'
import { firstGlitter } from './look'
import { GAP, homePairs, place, sparks, type ArtKey, type Hang, type OccasionArt, type Pairs, type Spark } from './model'
import adha1 from './art/adha1.webp'
import adha2 from './art/adha2.webp'
import fitr1 from './art/fitr1.webp'
import fitr2 from './art/fitr2.webp'
import lamp2 from './art/lamp2.webp'
import lamp3 from './art/lamp3.webp'
import './occ-art.css'

const SRC: Record<ArtKey, string> = { lamp2, lamp3, fitr1, fitr2, adha1, adha2 }

/** Paused while the scene is off the screen or the app is behind: the class is set on the element itself, no render.
 *  Everything it hears is let go with it. */
export function watchPaused(el: HTMLElement, doc: Document = document): () => void {
  let seen = true
  const push = () => el.classList.toggle('is-paused', !seen || doc.visibilityState !== 'visible')
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => ((seen = l[l.length - 1]?.isIntersecting ?? true), push())) : null
  io?.observe(el)
  doc.addEventListener('visibilitychange', push)
  push()
  return () => {
    io?.disconnect()
    doc.removeEventListener('visibilitychange', push)
  }
}

const px = (n: number) => `${n.toFixed(1)}px`

/** One ornament: its picture and its light are seen together once the picture has come whole, and neither where it cannot (no
 *  connection on the web, a file gone with an old release): never a light in the air with no lamp (ornament/picture.ts). */
function Hung({ h, i, src }: { h: Hang; i: number; src: string }) {
  const pic = usePicture()
  if (pic.gone) return null
  return (
    <span className={`oa-hang${pic.seen}`} data-art={h.art} data-at={h.at} data-side={h.side} style={{ left: px(h.x - h.w / 2), top: px(h.top), width: px(h.w), height: px(h.h), '--i': i, '--glow': px(h.w * 3) } as CSSProperties}>
      <i className="oa-glow" />
      <img src={src} alt="" width={Math.round(h.w)} height={Math.round(h.h)} loading="lazy" decoding="async" draggable={false} {...pic.on} />
    </span>
  )
}

/** `scene`: the box the ornaments are drawn in, `scale` how much it is scaled on the screen; `edge` its arch's upper edge
 *  and `pairs` where they hang (none: the home's places); `day` the local day, for the Eid's gold once a day; `foot` how
 *  far that gold may fall (`gold`: whether it falls here at all); `src` a scene's own picture of an ornament, of the same outline. */
export default function Hangings({ art, scene, scale = 1, edge, pairs, src, day, foot = 560, night = false, gold: falls = true }: { art: OccasionArt; scene: RefObject<HTMLElement | null>; scale?: number; edge: (x: number) => number; pairs?: Pairs; src?: Partial<Record<ArtKey, string>>; day: string; foot?: number; night?: boolean; gold?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const at = useMemo(() => pairs ?? homePairs(art.set, edge), [pairs, art.set, edge])
  const [hangs, setHangs] = useState<Hang[]>([])
  const [gold, setGold] = useState<Spark[] | null>(null)
  const eid = art.set !== 'ramadan'
  // reduced motion, the data saver, or a battery low and not charging where the web view tells it: hung still, no gold
  const still = useStill()
  const stillNow = useRef(still)
  useEffect(() => void (stillNow.current = still), [still])

  // (an effect, not a layout effect: the scene's own ref, an ancestor's, is set after a child's layout effects run)
  useEffect(() => {
    const el = scene.current
    if (!el) return
    let last = ''
    let raf = 0
    const lay = () => {
      const keep = keepOf(el, el, scale)
      // the phone's clock and the island: the whole of the safe area's top, across the screen
      const top = el.getBoundingClientRect().top + (el.closest('.scroll, .dt-screen')?.scrollTop ?? 0)
      keep.push({ x0: -1e3, y0: -1e3, x1: 1e4, y1: (safeTop() - top) / scale })
      const next = place(at, keep, GAP / scale)
      const sig = JSON.stringify(next.map((h) => [h.art, h.side, Math.round(h.h * 10)]))
      if (sig !== last) {
        last = sig
        setHangs(next)
      }
      return keep
    }
    const later = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(lay)
    }
    lay()
    const mo = typeof MutationObserver === 'function' ? new MutationObserver((l) => l.some((m) => !(m.target instanceof Element ? m.target : m.target.parentElement)?.closest('.oa')) && later()) : null
    mo?.observe(el, { childList: true, subtree: true, characterData: true })
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null
    ro?.observe(el)
    let alive = true
    void document.fonts?.ready?.then(() => {
      if (!alive) return
      const keep = lay()
      if (falls && eid && !stillNow.current && document.visibilityState === 'visible' && firstGlitter(`${art.set}:${day}`)) setGold(sparks(edge, keep, GAP / scale, foot))
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      mo?.disconnect()
      ro?.disconnect()
    }
  }, [scene, scale, at, eid, art.set, day, edge, foot, falls])

  useEffect(() => (root.current ? watchPaused(root.current) : undefined), [])

  const done = (e: AnimationEvent) => e.animationName === 'oa-life' && setGold(null)
  return (
    <div ref={root} className={`oa${still ? ' is-still' : ''}${night ? ' is-night' : ''}${art.lastTen ? ' is-last-ten' : ''}`} data-set={art.set} data-decor="" data-testid="occ-hangings" aria-hidden="true">
      {hangs.map((h, i) => (
        <Hung key={`${h.art}-${h.side}`} h={h} i={i} src={src?.[h.art] ?? SRC[h.art]} />
      ))}
      {gold && !still && (
        <span className="oa-gold" onAnimationEnd={done} data-testid="occ-glitter">
          {gold.map((s, i) => (
            <i key={i} style={{ left: px(s.x - s.s), top: px(s.y - s.s), width: px(s.s * 2), height: px(s.s * 2), animationDelay: `${s.delay}ms`, '--dx': px(s.dx), '--dy': px(s.dy) } as CSSProperties} />
          ))}
        </span>
      )}
    </div>
  )
}
