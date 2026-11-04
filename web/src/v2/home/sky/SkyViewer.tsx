// «السماء كلها» (improvement 9): the whole sky over the city, full screen, as seen looking up (north up, east left),
// with the same map: pinch, move, double tap, more names as it comes closer, a tap for a card. Opened by zooming out
// of the compass or by its button; closed by «إغلاق» or Esc. No instrument here: only the sky.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../../../../../shared/api'
import { bodies, lstDeg, precessor, type LatLng, type SkyTime } from './engine/astro'
import { clipPath, drawLines, drawMilkyWay, drawMoon, drawStars, type Catalog, type Hit, type View } from './engine/draw'
import type { SkyBundle } from './engine/load'
import { LOOKS, SKY_DIRECTION } from './engine/looks'
import { attachGestures, type Zoom } from './gestures'
import { moonCard, starCard, starLabel, type Card } from './info'
import { SKY_TEXT } from './strings'
import { SkyCard } from './SkyCard'
import { openToday } from '../../daily/Screen'
import { SOURCES_PATH } from '../../sources/place'

/** «المصادر والشكر», where the full credits live (with their Latin names and licences). */
const toSources = () => openToday(SOURCES_PATH)

type Props = { data: SkyBundle; deep: Catalog | null; time: SkyTime; place: LatLng & { timeZone: string }; lang: Lang; offset: number; onClose: () => void }

export default function SkyViewer({ data, deep, time, place, lang, offset, onClose }: Props) {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const L = LOOKS[SKY_DIRECTION][time]
  const cv = useRef<HTMLCanvasElement>(null)
  const pad = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [zoom, setZoom] = useState<Zoom>({ k: 1, ox: 0, oy: 0 })
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  const [card, setCard] = useState<Card | null>(null)
  const zref = useRef(zoom)
  zref.current = zoom
  const hits = useRef<{ hits: Hit[]; moon: { x: number; y: number; r: number } | null }>({ hits: [], moon: null })
  const R = Math.max(120, Math.min(size.w, size.h - 150) / 2 - 28)
  const CX = size.w / 2, CY = 70 + R + 24

  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true })
    const on = () => setSize({ w: innerWidth, h: innerHeight })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.sky-viewer .sky-card') && onClose()
    addEventListener('resize', on)
    document.addEventListener('keydown', esc)
    return () => {
      removeEventListener('resize', on)
      document.removeEventListener('keydown', esc)
    }
  }, [onClose])

  const view = (z: Zoom): View => {
    const at = new Date()
    return { kind: 'zenith', cx: CX, cy: CY, scale: R, lst: lstDeg(at, place.lng), lat: place.lat, k: z.k, ox: z.ox, oy: z.oy, clip: { r: R }, prec: precessor(at) }
  }
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const dpr = Math.min(3, devicePixelRatio || 1)
    c.width = Math.round(size.w * dpr); c.height = Math.round(size.h * dpr)
    c.style.width = `${size.w}px`; c.style.height = `${size.h}px`
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, size.w, size.h)
    const v = view(zoom)
    const b = bodies(new Date(), place)
    g.save(); clipPath(g, v); g.clip()
    const sk = g.createRadialGradient(CX, CY, 0, CX, CY, R)
    sk.addColorStop(0, L.look.sky[0]); sk.addColorStop(1, L.look.sky[1]); g.fillStyle = sk; g.fillRect(CX - R, CY - R, 2 * R, 2 * R)
    g.restore()
    drawMilkyWay(g, v, data.mw, L.look, 1)
    drawLines(g, v, data.cons, L.look, 3)
    let hs = drawStars(g, v, data.stars, L.look, { maglim: Math.max(L.look.star.maglim, 5.5) })
    if (deep && zoom.k > 1.6) hs = hs.concat(drawStars(g, v, deep, L.look, { maglim: Math.min(7, 5.5 + Math.log2(zoom.k) * 1.2) }))
    const moon = drawMoon(g, v, data.moonTex, b, 22, dpr, L.look)
    hits.current = { hits: hs, moon }
    const pd = pad.current
    if (pd) {
      pd.dataset.moon = moon ? `${(moon.x - CX + R).toFixed(1)},${(moon.y - CY + R).toFixed(1)}` : ''
      pd.dataset.stars = hs.slice(0, 6).map((h) => `${(h.x - CX + R).toFixed(1)},${(h.y - CY + R).toFixed(1)}`).join(' ')
    }
    // the horizon ring and its four points
    g.strokeStyle = L.ring.stroke; g.lineWidth = 1.2; g.beginPath(); g.arc(CX, CY, R, 0, Math.PI * 2); g.stroke()
    // names: the brightest at once, more as it comes closer
    const lim = 1.3 + 1.5 * Math.log2(zoom.k)
    g.font = `500 12px 'IBM Plex Sans Arabic', sans-serif`; g.textBaseline = 'middle'; g.lineJoin = 'round'
    const placed: [number, number, number, number][] = []
    for (const h of hs) {
      if (h.mag > lim) continue
      const name = starLabel(h.cat, h.i, data.names, lang)
      if (!name) continue
      const w = g.measureText(name).width, x = h.x + 7, y = h.y - 1
      if (x + w > CX + R || placed.some(([a, bb, cc, d]) => x < cc && x + w > a && y - 9 < d && y + 9 > bb)) continue
      placed.push([x, y - 9, x + w, y + 9])
      g.strokeStyle = 'rgba(4,8,24,0.92)'; g.lineWidth = 3.4; g.strokeText(name, x, y)
      g.fillStyle = '#f3e3b8'; g.fillText(name, x, y)
    }
    if (inner.current) inner.current.style.transform = ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, size, deep, data, time, place.lat, place.lng, lang])

  useEffect(() => {
    const el = pad.current
    if (!el) return
    return attachGestures({
      el,
      centre: () => ({ cx: R, cy: R, r: R }),
      get: () => zref.current,
      live: (z) => {
        const z0 = zref.current, S = z.k / z0.k
        if (inner.current) inner.current.style.transform = `translate(${z.ox - S * z0.ox}px, ${z.oy - S * z0.oy}px) scale(${S})`
      },
      commit: (z) => {
        setCard(null)
        if (inner.current && z.k === zref.current.k && z.ox === zref.current.ox && z.oy === zref.current.oy) inner.current.style.transform = ''
        setZoom(z)
      },
      tap: (px, py) => {
        const x = px + CX - R, y = py + CY - R
        const m = hits.current.moon
        if (m && Math.hypot(x - m.x, y - m.y) <= m.r + 12) return setCard(moonCard(new Date(), place, lang, offset))
        let best: Hit | null = null, bs = Infinity
        for (const h of hits.current.hits) {
          const d = Math.hypot(x - h.x, y - h.y)
          if (d > 18) continue
          if (d + 3 * h.mag < bs) (bs = d + 3 * h.mag), (best = h)
        }
        setCard(best ? starCard(best.cat, best.i, data.names, data.consInfo, { stars: data.srcStars, names: data.names.source, cons: data.consInfo.source ?? '' }, lang) : null)
      },
      wide: () => {},
    })
  }, [CX, CY, R, data, place, lang, offset])

  const pts = [
    [t.points.n, CX, CY - R - 16],
    [t.points.s, CX, CY + R + 16],
    [t.points.e, CX - R - 16, CY],
    [t.points.w, CX + R + 16, CY],
  ] as const
  // on the page itself (a portal): the home's sky block contains its paint, which would hold a fixed overlay inside it
  return createPortal(
    <div className={`sky-viewer t-${time}`} role="dialog" aria-modal="true" aria-label={t.wholeSky} data-testid="sky-viewer" style={{ background: L.page.length ? `linear-gradient(180deg, ${L.page.map(([a, c]) => `${c} ${Math.round(a * 100)}%`).join(', ')})` : undefined }}>
      <div className="sky-viewer-head">
        <h2>{t.wholeSky}</h2>
        <button ref={closeBtn} type="button" className="sky-btn" onClick={onClose} data-testid="sky-viewer-close">
          {t.close}
        </button>
      </div>
      <div ref={inner} className="sky-viewer-inner" style={{ transformOrigin: `${CX}px ${CY}px`, clipPath: `circle(${R}px at ${CX}px ${CY}px)`, WebkitClipPath: `circle(${R}px at ${CX}px ${CY}px)` }} aria-hidden="true">
        <canvas ref={cv} />
      </div>
      <div className="sky-cardinals is-viewer" aria-hidden="true" style={{ ['--lc' as string]: L.ring.label, ['--lb' as string]: L.band ?? 'rgba(9,22,64,0.9)' }}>
        {pts.map(([s, x, y]) => (
          <span key={s} style={{ left: x, top: y }}>
            {s}
          </span>
        ))}
      </div>
      <div ref={pad} className="sky-pad" style={{ left: CX - R, top: CY - R, width: 2 * R, height: 2 * R, borderRadius: '50%' }} tabIndex={0} role="application" aria-label={t.wholeSky} data-testid="sky-viewer-pad" />
      {zoom.k > 1 && (
        <div className="sky-tools is-viewer" style={{ top: CY + R + 34 }}>
          <button type="button" className="sky-btn" onClick={() => setZoom({ k: 1, ox: 0, oy: 0 })}>
            {t.reset}
          </button>
        </div>
      )}
      {card && <SkyCard card={card} close={t.close} source={t.source} allSources={t.allSources} onSources={toSources} onClose={() => setCard(null)} />}
    </div>,
    document.body,
  )
}
