// «السماء كلها»: the full sky viewer (release 1.3.1, add-on 0072-add236 §4; the board relay/w1/0072-review-queue/
// sky-viewer-board-1.3.1). A portal over the page: the sky on Braun's flat horizon (the engine's own, viewer/draw.ts),
// dragged for azimuth and height, zoomed 12–100° by pinch, wheel, keys and the + / − buttons, with the five planets,
// the Moon and the Sun, the names of stars and planets, a tap for a card, and the time bar under it (hour, day, now)
// whose clock feeds the whole drawing. Reduced motion: no inertia, no fade, the time redraws once on release.
// It is a lazy chunk, opened from the pill under the look «السماء كلها» (SkyFull.tsx).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../../../../../../shared/api'
import { langMeta } from '../../../../i18n'
import { CLOCK_LINE, safeTop } from '../../../../native/safe-top'
import { OVER, useClockOver, type Ground } from '../../../../native/status-bar'
import { gregorianText, num as fnum, timeOf } from '../../../daily/format'
import { openToday } from '../../../daily/Screen'
import { SOURCES_PATH } from '../../../sources/place'
import { groundAt, lightsOf } from '../clock-ground'
import { bodies, lstDeg, planets, precessor } from '../engine/astro'
import type { Catalog } from '../engine/draw'
import { loadDeep, loadFull, loadMilkyWay, type FullBundle } from '../engine/load'
import { FOV_MAX, FOV_MIN, TRACK_HOURS, dayness, dragBy, offsetClamp, projectViewer, trackFrac, trackOffset, viewClamp, viewOpening, viewerTime, zoomBy, type ViewState } from '../engine/viewer'
import { directionName, moonCard, planetCard, starCard, type Card } from '../info'
import { SkyCard } from '../SkyCard'
import { SKY_TEXT, fill } from '../strings'
import { reducedMotion } from '../full/states'
import { drawViewer, type Hits } from './draw'
import '../sky-top.css'
import './viewer.css'

const toSources = () => openToday(SOURCES_PATH)
export type Where = { lat: number; lng: number; timeZone: string }
type Props = { lang: Lang; where: Where; placeName: string; hijriOffset: number; onClose: () => void }

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
)
const D = { plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', close: 'M6 6l12 12M18 6 6 18', left: 'm15 6-6 6 6 6' }

const clampN = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const signed = (lang: Lang, n: number) => (n < 0 ? '−' : '+') + fnum(Math.abs(n), lang)

export default function SkyWhole({ lang, where, placeName, hijriOffset, onClose }: Props) {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const dir = langMeta(lang).dir
  const east: 1 | -1 = dir === 'rtl' ? 1 : -1
  const still = useRef(reducedMotion()).current

  // ---- the data: the home's own files (stars, names, Moon), the band, and the fainter stars once zoomed
  const [data, setData] = useState<FullBundle | null>(null)
  const [mw, setMw] = useState<Awaited<ReturnType<typeof loadMilkyWay>> | null>(null)
  const [deep, setDeep] = useState<Catalog | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    loadFull().then((d) => live && setData(d), () => live && setFailed(true))
    loadMilkyWay().then((m) => live && setMw(m), () => {})
    return () => {
      live = false
    }
  }, [])

  // ---- the view and the clock
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  const [vs, setVs] = useState<ViewState>(() => viewOpening(where.lat))
  const vsRef = useRef(vs)
  vsRef.current = vs
  const [now0] = useState(() => Date.now())
  const [centre, setCentre] = useState(0) // minutes from now to the middle of the track (whole days)
  const [off, setOff] = useState(0) // the clock's offset from now, minutes (drawn)
  const [knob, setKnob] = useState(0) // the same, live under the finger
  const [card, setCard] = useState<Card | null>(null)
  const [moving, setMoving] = useState(false)
  const at = useMemo(() => viewerTime(now0, off), [now0, off])
  const b = useMemo(() => bodies(at, where), [at, where])
  const pl = useMemo(() => planets(at, where), [at, where])
  const day = dayness(b.sun.alt)
  const isDay = day > 0.5
  // the phone's clock: by day in the ink that reads on the sky as it is drawn at the screen's top, wherever it was turned to
  const [dayTop, setDayTop] = useState<Ground>('paper')
  useClockOver(isDay ? dayTop : 'night', OVER.layer)

  useEffect(() => {
    const on = () => setSize({ w: innerWidth, h: innerHeight })
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  useEffect(() => {
    if (vs.fov < 55 && !deep) loadDeep().then(setDeep, () => {})
  }, [vs.fov, deep])

  // ---- drawing
  const root = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const hits = useRef<Hits | null>(null)
  const raf = useRef(0)
  const movingRef = useRef(false)
  const live = useRef({ data, mw, deep, b, pl, at, size, isDay })
  live.current = { data, mw, deep, b, pl, at, size, isDay }
  const avoid = () => {
    const r = root.current
    if (!r) return []
    const out: { x: number; y: number; w: number; h: number }[] = []
    for (const el of r.querySelectorAll<HTMLElement>('[data-avoid]')) {
      const q = el.getBoundingClientRect()
      out.push({ x: q.left - 6, y: q.top - 6, w: q.width + 12, h: q.height + 12 })
    }
    return out
  }
  const paint = useCallback(() => {
    raf.current = 0
    const c = cv.current
    const L = live.current
    if (!c || !L.data) return
    const { w, h } = L.size
    const dpr = Math.min(2.5, devicePixelRatio || 1)
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
      c.style.width = `${w}px`
      c.style.height = `${h}px`
    }
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.direction = 'ltr'
    const s = vsRef.current
    const v = projectViewer(s, w, h, east, lstDeg(L.at, where.lng), where.lat, precessor(L.at))
    hits.current = drawViewer({ g, v, W: w, H: h, dpr, at: L.at, place: where, lang, t, stars: L.data.stars, deep: L.deep, cons: L.data.consInfo, names: L.data.names, moonTex: L.data.moonTex, mw: L.mw, fov: s.fov, moving: movingRef.current, avoid: avoid(), b: L.b, pl: L.pl })
    const r = root.current
    if (r) {
      // where things are, for automation and the page tests (no text is shown)
      const h = hits.current
      r.dataset.labels = String(h.labels.length)
      r.dataset.planets = h.planets.map((p) => `${p.p.id}:${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' ')
      r.dataset.stars = [...h.stars].sort((a, b) => a.mag - b.mag).slice(0, 8).map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' ')
      r.dataset.moon = h.moon ? `${h.moon.x.toFixed(0)},${h.moon.y.toFixed(0)}` : ''
      r.dataset.sun = h.sun ? `${h.sun.x.toFixed(0)},${h.sun.y.toFixed(0)}` : ''
      r.dataset.labelText = h.labels.map((l) => l.id.split('\u0000')[1]).join('|')
      r.dataset.sunAlt = L.b.sun.alt.toFixed(1)
    }
    if (L.isDay && !movingRef.current) setDayTop(groundAt(lightsOf([{ canvas: c }], [], w, 72), safeTop() * CLOCK_LINE) ?? 'paper')
  }, [east, where, lang, t])
  const schedule = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(paint)
  }, [paint])
  useEffect(() => {
    schedule()
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [schedule, vs, data, mw, deep, at, size, card, moving])

  // ---- the heading chip: the azimuth under the middle of the screen, live
  const heading = Math.round(vs.az)
  const facing = fill(t.v.facing, { dir: '\u0000', deg: '\u0001' }).split(/(\u0000|\u0001)/).map((p, k) => (p === '\u0000' ? <b key={k}>{directionName(vs.az, lang)}</b> : p === '\u0001' ? <b key={k}>{fnum(heading, lang)}</b> : p))

  // ---- gestures: one finger drags (inertia ≤ 300 ms unless reduced motion), two pinch, the wheel and the keys zoom
  const pad = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = pad.current
    if (!el) return
    const pts = new Map<number, { x: number; y: number }>()
    let last: { x: number; y: number; t: number } | null = null
    let vel = { x: 0, y: 0 }
    let start: { x: number; y: number; t: number } | null = null
    let pinch0: { d: number; fov: number } | null = null
    let moved = false
    let endTimer: ReturnType<typeof setTimeout> | null = null
    let inertia = 0
    const W = () => live.current.size.w
    const setView = (s: ViewState) => {
      vsRef.current = s
      setVs(s)
      schedule()
    }
    const setMove = (m: boolean) => {
      movingRef.current = m
      setMoving(m)
    }
    const stop = () => {
      cancelAnimationFrame(inertia)
      inertia = 0
    }
    const down = (e: PointerEvent) => {
      el.setPointerCapture?.(e.pointerId)
      stop()
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size === 1) {
        start = { x: e.clientX, y: e.clientY, t: performance.now() }
        last = { x: e.clientX, y: e.clientY, t: performance.now() }
        moved = false
        vel = { x: 0, y: 0 }
      } else if (pts.size === 2) {
        const [a, c] = [...pts.values()]
        pinch0 = { d: Math.hypot(a.x - c.x, a.y - c.y), fov: vsRef.current.fov }
      }
    }
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId)
      if (!p) return
      e.preventDefault()
      if (pts.size >= 2 && pinch0) {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const [a, c] = [...pts.values()]
        const d = Math.hypot(a.x - c.x, a.y - c.y)
        moved = true
        setMove(true)
        setView(viewClamp({ ...vsRef.current, fov: pinch0.fov * (pinch0.d / Math.max(10, d)) }))
        return
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (!moved && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return
      if (!moved) {
        moved = true
        setMove(true)
        if (endTimer) clearTimeout(endTimer)
      }
      const now = performance.now()
      if (last) {
        const dt = Math.max(1, now - last.t)
        vel = { x: 0.7 * vel.x + 0.3 * (dx / dt), y: 0.7 * vel.y + 0.3 * (dy / dt) }
      }
      last = { x: e.clientX, y: e.clientY, t: now }
      setView(dragBy(vsRef.current, dx, dy, W(), east))
    }
    const settle = () => {
      if (endTimer) clearTimeout(endTimer)
      // the names come back 150 ms after the view stops
      endTimer = setTimeout(() => setMove(false), 150)
    }
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return
      pts.delete(e.pointerId)
      if (pts.size > 0) {
        pinch0 = null
        return
      }
      pinch0 = null
      if (!moved) {
        // a tap: what is under the finger (22 px)
        if (start && performance.now() - start.t < 600) tap(e.clientX, e.clientY)
        return
      }
      const speed = Math.hypot(vel.x, vel.y)
      if (still || speed < 0.15 || (last && performance.now() - last.t > 80)) return settle()
      // inertia: 300 ms at most, the speed fading out
      const t0 = performance.now()
      let prev = t0
      const step = (now: number) => {
        const k = 1 - (now - t0) / 300
        if (k <= 0) return settle()
        const dt = now - prev
        prev = now
        setView(dragBy(vsRef.current, vel.x * dt * k, vel.y * dt * k, W(), east))
        inertia = requestAnimationFrame(step)
      }
      inertia = requestAnimationFrame(step)
    }
    const tap = (cx: number, cy: number) => {
      const h = hits.current
      if (!h) return
      const L = live.current
      const hit = (x: number, y: number, r: number) => Math.hypot(cx - x, cy - y) <= Math.max(22, r)
      let best: { d: number; card: () => Card } | null = null
      const offer = (d: number, card: () => Card) => {
        if (!best || d < best.d) best = { d, card }
      }
      for (const p of h.planets) if (hit(p.x, p.y, 0)) offer(Math.hypot(cx - p.x, cy - p.y) - 100, () => planetCard(p.p, lang))
      if (h.moon && hit(h.moon.x, h.moon.y, h.moon.r + 10)) offer(Math.hypot(cx - h.moon.x, cy - h.moon.y) - 100, () => moonCard(L.at, { ...where, lat: where.lat }, lang, hijriOffset))
      for (const s of h.stars) {
        const d = Math.hypot(cx - s.x, cy - s.y)
        if (d <= 22) offer(d + 3 * s.mag, () => starCard(s.cat, s.i, L.data!.names, L.data!.consInfo, { stars: L.data!.srcStars, names: L.data!.names.source, cons: L.data!.consInfo.source ?? '' }, lang))
      }
      setCard(best ? (best as { card: () => Card }).card() : null)
    }
    const cancel = (e: PointerEvent) => {
      pts.delete(e.pointerId)
      if (!pts.size) settle()
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      setMove(true)
      setView(zoomBy(vsRef.current, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))))
      settle()
    }
    const key = (e: KeyboardEvent) => {
      const s = vsRef.current
      const step = Math.max(2, s.fov / 10)
      let n: ViewState | null = null
      if (e.key === '+' || e.key === '=') n = zoomBy(s, 1.4)
      else if (e.key === '-' || e.key === '_') n = zoomBy(s, 1 / 1.4)
      else if (e.key === 'ArrowLeft') n = viewClamp({ ...s, az: s.az - east * step })
      else if (e.key === 'ArrowRight') n = viewClamp({ ...s, az: s.az + east * step })
      else if (e.key === 'ArrowUp') n = viewClamp({ ...s, alt: s.alt + step })
      else if (e.key === 'ArrowDown') n = viewClamp({ ...s, alt: s.alt - step })
      if (n) {
        e.preventDefault()
        setView(n)
      }
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move, { passive: false })
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('keydown', key)
    return () => {
      stop()
      if (endTimer) clearTimeout(endTimer)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('keydown', key)
    }
  }, [east, still, schedule, lang, where, hijriOffset])

  // ---- the time bar
  const setTime = useCallback((m: number, live2 = false) => {
    const v = offsetClamp(m)
    setKnob(v)
    if (!live2) {
      setOff(v)
      setCentre((c) => c + 1440 * Math.round((v - c) / 1440))
    }
  }, [])
  const trackRef = useRef<HTMLDivElement>(null)
  const lastPush = useRef(0)
  const fromPointer = (e: { clientX: number }) => {
    const r = trackRef.current!.getBoundingClientRect()
    let f = (e.clientX - r.left) / r.width
    if (east === 1) f = 1 - f
    return trackOffset(clampN(f, 0, 1), centre)
  }
  const dragging = useRef(false)
  const trackDown = (e: React.PointerEvent) => {
    dragging.current = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setTime(fromPointer(e), true)
    setOff((o) => o)
  }
  const trackMove = (e: React.PointerEvent) => {
    if (!dragging.current) return
    const m = fromPointer(e)
    setKnob(m)
    // the sky redraws at 10 fps while the knob moves, once on release under reduced motion
    const now = performance.now()
    if (!still && now - lastPush.current > 100) {
      lastPush.current = now
      setOff(m)
    }
  }
  const trackUp = (e: React.PointerEvent) => {
    if (!dragging.current) return
    dragging.current = false
    setTime(fromPointer(e))
  }
  const trackKey = (e: React.KeyboardEvent) => {
    const rtl = east === 1
    const keys: Record<string, number> = { ArrowRight: rtl ? -60 : 60, ArrowLeft: rtl ? 60 : -60, ArrowUp: 60, ArrowDown: -60, PageUp: 360, PageDown: -360 }
    if (!(e.key in keys)) return
    e.preventDefault()
    setTime(knob + keys[e.key])
  }
  const hourStep = (n: number) => setTime(knob + 60 * n)
  const dayStep = (n: number) => {
    setCentre((c) => c + 1440 * n)
    setTime(knob + 1440 * n)
  }
  const goNow = () => {
    setCentre(0)
    setTime(0)
  }
  useEffect(() => setKnob(off), [off])

  // the track's colours: the Sun's altitude every 30 min over the 24 h around the centre, start to end
  const trackBg = useMemo(() => {
    const stops: string[] = []
    const n = 48
    for (let i = 0; i <= n; i++) {
      const m = centre - TRACK_HOURS * 60 + (i * 2 * TRACK_HOURS * 60) / n
      const d = dayness(bodies(viewerTime(now0, m), where).sun.alt)
      const c = [24 + (136 - 24) * d, 38 + (192 - 38) * d, 78 + (240 - 78) * d].map(Math.round)
      stops.push(`rgb(${c.join(',')}) ${Math.round((i / n) * 100)}%`)
    }
    return `linear-gradient(to ${east === 1 ? 'left' : 'right'}, ${stops.join(',')})`
  }, [centre, now0, where, east])
  const frac = trackFrac(knob, centre)
  const nowFrac = trackFrac(0, centre)
  // (`left` or `right` by the page's direction: inset-inline-start needs Chrome 87, and the build lowers style sheets alone)
  const start = dir === 'rtl' ? 'right' : 'left'
  const showNow = knob !== 0 || centre !== 0
  const clockAt = viewerTime(now0, knob)
  const timeText = timeOf(clockAt, lang, where.timeZone)
  const dateText = gregorianText(clockAt, lang, { weekday: 'long', day: 'numeric', month: 'long' }, where.timeZone)

  // ---- focus: into the dialog, kept inside it, Esc closes the card and then the viewer
  const closeBtn = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    closeBtn.current?.focus({ preventScroll: true })
  }, [])
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      return card ? setCard(null) : onClose()
    }
    if (e.key !== 'Tab') return
    const f = [...(root.current?.querySelectorAll<HTMLElement>('button, [tabindex="0"], a[href]') ?? [])].filter((x) => !x.hasAttribute('disabled') && x.offsetParent !== null)
    if (!f.length) return
    const first = f[0], lastEl = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) (e.preventDefault(), lastEl.focus())
    else if (!e.shiftKey && document.activeElement === lastEl) (e.preventDefault(), first.focus())
  }

  const zoomIn = () => setVs((s) => viewClamp({ ...s, fov: zoomBy(s, 1.4).fov }))
  const zoomOut = () => setVs((s) => viewClamp({ ...s, fov: zoomBy(s, 1 / 1.4).fov }))
  const reset = () => setVs(viewOpening(where.lat))
  const edge = east === 1 ? 'rtl' : 'ltr'

  return createPortal(
    <div ref={root} className={`sv3 ${isDay ? 'is-day' : 'is-night'}${still ? ' is-still' : ''}`} dir={dir} lang={lang} role="dialog" data-back aria-modal="true" aria-label={t.wholeSky} data-testid="sky-whole" data-az={heading} data-fov={Math.round(vs.fov)} data-moving={moving ? '1' : undefined} onKeyDown={onKey}>
      <canvas ref={cv} className="sv3-canvas" aria-hidden="true" />
      <div ref={pad} className="sv3-pad" tabIndex={0} role="application" aria-label={t.wholeSky} aria-describedby="sv3-hint" data-testid="sky-whole-pad" />
      <div className="sv3-top" data-avoid>
        <button ref={closeBtn} type="button" className="sv3-chip sv3-close" onClick={onClose} data-testid="sky-whole-close">
          <Icon d={D.close} size={18} />
          <span>{t.close}</span>
        </button>
        <p className="sv3-chip sv3-heading" data-testid="sky-whole-heading" aria-live="off">
          <bdi>{facing}</bdi>
        </p>
      </div>
      {!card && !moving && vs.fov >= FOV_MAX - 1 && (
        <p id="sv3-hint" className="sv3-hint" data-testid="sky-whole-hint">
          {t.v.hint}
        </p>
      )}
      {failed && <p className="sv3-hint" role="status">{t.failed}</p>}
      <div className="sv3-tools" data-avoid>
        <button type="button" className="sv3-round" onClick={zoomIn} aria-label={t.v.zoomIn} disabled={vs.fov <= FOV_MIN + 0.01} data-testid="sky-whole-zoom-in">
          <Icon d={D.plus} />
        </button>
        <button type="button" className="sv3-round" onClick={zoomOut} aria-label={t.v.zoomOut} disabled={vs.fov >= FOV_MAX - 0.01} data-testid="sky-whole-zoom-out">
          <Icon d={D.minus} />
        </button>
        <button type="button" className="sv3-round" onClick={reset} aria-label={t.reset} data-testid="sky-whole-reset">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="6" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
        </button>
      </div>
      {!card && (
        <div className="sv3-time" data-avoid data-testid="sky-whole-time">
          <div className="sv3-days">
            <button type="button" className="sv3-round" onClick={() => dayStep(-1)} aria-label={t.v.prevDay} data-testid="sky-whole-prev-day">
              <span className={`sv3-chev ${edge}`}><Icon d={D.left} /></span>
            </button>
            <p className="sv3-date" data-testid="sky-whole-date">{dateText}</p>
            <button type="button" className="sv3-round" onClick={() => dayStep(1)} aria-label={t.v.nextDay} data-testid="sky-whole-next-day">
              <span className={`sv3-chev ${edge} flip`}><Icon d={D.left} /></span>
            </button>
            <button type="button" className="sv3-now" onClick={goNow} disabled={!showNow} data-testid="sky-whole-now">
              {t.v.now}
            </button>
          </div>
          <div className="sv3-clock">
            <p className="sv3-big" data-testid="sky-whole-clock"><bdi>{timeText}</bdi></p>
            <p className="sv3-tz">{fill(t.v.tz, { place: placeName })}</p>
          </div>
          <div className="sv3-scrub">
            <button type="button" className="sv3-step" onClick={() => hourStep(-1)} data-testid="sky-whole-hour-back">
              <bdi>{fill(t.v.hourStep, { n: signed(lang, -1) })}</bdi>
            </button>
            <div
              ref={trackRef}
              className="sv3-track"
              role="slider"
              tabIndex={0}
              aria-label={t.v.timeLabel}
              aria-valuemin={centre - TRACK_HOURS * 60}
              aria-valuemax={centre + TRACK_HOURS * 60}
              aria-valuenow={knob}
              aria-valuetext={`${dateText} ${timeText}`}
              onPointerDown={trackDown}
              onPointerMove={trackMove}
              onPointerUp={trackUp}
              onPointerCancel={trackUp}
              onKeyDown={trackKey}
              data-testid="sky-whole-track"
            >
              <span className="sv3-rail" style={{ background: trackBg }} />
              {nowFrac > 0 && nowFrac < 1 && <span className="sv3-nowtick" style={{ [start]: `${nowFrac * 100}%` }} />}
              <span className="sv3-knob" style={{ [start]: `${frac * 100}%` }} />
            </div>
            <button type="button" className="sv3-step" onClick={() => hourStep(1)} data-testid="sky-whole-hour-fwd">
              <bdi>{fill(t.v.hourStep, { n: signed(lang, 1) })}</bdi>
            </button>
          </div>
        </div>
      )}
      {card && <SkyCard board lang={lang} card={card} close={t.close} source={t.source} allSources={t.allSources} onSources={toSources} onClose={() => setCard(null)} />}
    </div>,
    document.body,
  )
}
