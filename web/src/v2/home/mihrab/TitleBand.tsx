// A section's title as a surah-header band (add-on 0072-add255 §2.7; board HomeFinal2, gen3 codex3's band): the lapis
// lattice, a cream cartouche whose width comes from the measured title (never a fixed width), and the marginal
// palmette at the band's end. The text-in-frame rule (§5): the title shrinks to 85 % at most, then wraps, and the
// cartouche grows with it; never clipped.
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useInk } from '../../use-ink'
import { BAND_INK } from '../../ink-frames-rules8'
import { G, G2, GD, LAP, cartoucheD, palmetteD, starPts } from './geo'
import { Lattice, LapisPattern } from './Hero'
import { FIT_MIN, laidOut, watchFit } from './fit'

/** The cartouche's padding beside the title (the board's «يومك» cartouche is 150 wide for a 45 px title: 105 of ends
 *  and padding). The band runs 28 px in from each side of the page, as on the board's 430. */
const PAD = 106
const MIN_W = 150
const MAX_W = 340

export function cartoucheWidth(titleW: number) {
  return Math.max(MIN_W, Math.min(MAX_W, Math.ceil(titleW + PAD)))
}

export function TitleBand({ title, id, testId }: { title: string; id?: string; testId?: string }) {
  const uid = useId().replace(/:/g, '')
  const h = useRef<HTMLHeadingElement | null>(null)
  // the title centred in its cartouche by its ink (CLAUDE.md §8; ink-frames-rules8.ts): the band's own box watched
  const ink = useInk(true, BAND_INK)
  const hRef = useCallback(
    (el: HTMLHeadingElement | null) => {
      h.current = el
      ink(el)
    },
    [ink],
  )
  const [geo, setGeo] = useState({ cw: MIN_W, hh: 50, fit: 1, wrap: false, W: 430 })
  useLayoutEffect(() => {
    const el = h.current
    if (!el) return
    const measure = () => {
      const W = Math.round(el.parentElement?.clientWidth || 430)
      const span = el.firstElementChild as HTMLElement | null
      // in a hidden frame the title has no width: keep the last geometry until it is shown (watchFit measures it then)
      if (!span || !laidOut(span)) return
      span.style.removeProperty('font-size')
      span.style.whiteSpace = 'nowrap'
      const natural = span.scrollWidth
      const room = Math.min(MAX_W, W - 90) - PAD
      let fit = 1
      let wrap = false
      if (natural > room) {
        fit = Math.max(FIT_MIN, Math.floor((room / natural) * 1000) / 1000)
        wrap = natural * fit > room + 0.5
      }
      span.style.whiteSpace = ''
      const cw = cartoucheWidth(Math.min(room, natural * fit))
      // a wrapped title: the band grows with its lines
      let hh = 50
      if (wrap) {
        span.style.fontSize = `${21 * fit}px`
        span.style.whiteSpace = 'normal'
        hh = Math.max(50, Math.ceil(span.getBoundingClientRect().height + 20))
      }
      setGeo((g) => (g.cw === cw && g.hh === hh && g.fit === fit && g.wrap === wrap && g.W === W ? g : { cw, hh, fit, wrap, W }))
    }
    return watchFit(el, measure)
  }, [title])
  const { cw, hh, W } = geo
  const x0 = W / 2 - cw / 2
  const ch = hh - 14
  return (
    <div className="mh-band-title" style={{ height: hh }} data-testid={testId}>
      <svg className="mh-band-svg" width={W} height={hh + 4} viewBox={`0 -2 ${W} ${hh + 4}`} aria-hidden="true">
        <defs>
          <LapisPattern id={`${uid}l`} w={W} h={hh} />
          <Lattice id={`${uid}g`} line={G2} fill="rgba(226,194,124,.10)" sw={0.7} s={22} />
        </defs>
        <rect x="28" y="0" width={W - 56} height={hh} fill={`url(#${uid}l)`} />
        <rect x="28" y="0" width={W - 56} height={hh} fill={`url(#${uid}g)`} opacity=".85" />
        <rect x="28.8" y=".8" width={W - 57.6} height={hh - 1.6} fill="none" stroke={G} strokeWidth="1.6" />
        <rect x="32" y="4" width={W - 64} height={hh - 8} fill="none" stroke={G2} strokeWidth=".6" />
        <path d={cartoucheD(x0, 7, cw, ch)} fill="#f6ecd2" stroke={G} strokeWidth="1.4" data-frame="" />
        <path d={cartoucheD(x0 + 4, 10, cw - 8, ch - 6)} fill="none" stroke={G2} strokeWidth=".6" />
        {/* the palmette hung on the right margin rule (mihrab.css hides it with the rules: talal-1216 §4) */}
        <g className="mh-band-palm">
          <line x1={W - 28} y1={hh / 2} x2={W - 18} y2={hh / 2} stroke={G} strokeWidth="1.2" />
          <path d={palmetteD(W - 14, hh / 2 + 0.8 - 2 * 0.9, 0.9)} fill={G} stroke={GD} strokeWidth=".6" />
          <circle cx={W - 14} cy={(hh / 2 + 0.8).toFixed(1)} r="4.7" fill={LAP} stroke={G2} strokeWidth=".8" />
          <polygon points={starPts(W - 14, hh / 2 + 0.8, 3.1)} fill={G2} />
        </g>
      </svg>
      <h2 ref={hRef} id={id} className={`mh-band-h${geo.wrap ? ' is-wrap' : ''}`} style={{ ['--fit' as string]: geo.fit, ['--cw' as string]: `${cw}px` }}>
        <span>{title}</span>
      </h2>
    </div>
  )
}
