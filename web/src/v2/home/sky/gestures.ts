// «سماء» improvement 9: the map's gestures inside the instrument's window: two fingers to zoom about their middle,
// one finger to move once zoomed, a double tap to zoom ×2 there (or back from far in), a tap to ask what is there,
// the keyboard (+ − arrows Esc) and a pinch on a trackpad (wheel with ctrl). While a gesture runs only `live` is
// called (the app moves the drawn canvas by a CSS transform, 60 fps); when it ends `commit` (the app draws again at the
// new zoom, the fainter stars and more names). Zooming out under 0.85 asks for the whole sky instead.
export type Zoom = { k: number; ox: number; oy: number }
export const K_MIN = 1, K_MAX = 8, K_WIDE = 0.85

/** The zoom about a screen point (px, py) that stays where it is; c is the window's centre. */
export function zoomAbout(z: Zoom, k: number, px: number, py: number, cx: number, cy: number): Zoom {
  const kk = Math.max(K_WIDE - 0.15, Math.min(K_MAX, k))
  return { k: kk, ox: px - cx - (kk * (px - cx - z.ox)) / z.k, oy: py - cy - (kk * (py - cy - z.oy)) / z.k }
}
/** Within bounds: no zoom under 1 stays (back to the compass), and the window never shows past its sky. */
export function settle(z: Zoom, r: number): Zoom {
  if (z.k <= 1.02) return { k: 1, ox: 0, oy: 0 }
  const m = (z.k - 1) * r
  return { k: Math.min(K_MAX, z.k), ox: Math.max(-m, Math.min(m, z.ox)), oy: Math.max(-m, Math.min(m, z.oy)) }
}

type Opts = {
  el: HTMLElement
  /** the window's centre and radius in the element's own coordinates */
  centre: () => { cx: number; cy: number; r: number }
  get: () => Zoom
  live: (z: Zoom) => void
  commit: (z: Zoom) => void
  tap: (x: number, y: number) => void
  wide: () => void
}
export function attachGestures(o: Opts): () => void {
  const pts = new Map<number, { x: number; y: number }>()
  let start: { z: Zoom; d: number; mx: number; my: number; x: number; y: number; t: number } | null = null
  let cur: Zoom = o.get()
  let moved = false
  let lastTap = { t: 0, x: 0, y: 0 }
  let tapTimer: ReturnType<typeof setTimeout> | null = null
  const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
    // in the element's own pixels: the sky may be drawn smaller on a small phone (or receding), by a scale
    const b = o.el.getBoundingClientRect()
    const k = o.el.offsetWidth > 0 ? b.width / o.el.offsetWidth : 1
    return { x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k }
  }
  const setTouch = () => (o.el.style.touchAction = o.get().k > 1 ? 'none' : 'pan-y')
  const begin = () => {
    const z = o.get()
    const p = [...pts.values()]
    if (p.length >= 2) {
      const [a, b] = p
      start = { z, d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x: 0, y: 0, t: performance.now() }
    } else if (p.length === 1) start = { z, d: 0, mx: p[0].x, my: p[0].y, x: p[0].x, y: p[0].y, t: performance.now() }
    cur = z
  }
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    o.el.setPointerCapture?.(e.pointerId)
    pts.set(e.pointerId, local(e))
    if (pts.size === 1) moved = false
    begin()
  }
  const move = (e: PointerEvent) => {
    if (!pts.has(e.pointerId) || !start) return
    pts.set(e.pointerId, local(e))
    const { cx, cy } = o.centre()
    const p = [...pts.values()]
    if (p.length >= 2) {
      const [a, b] = p
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
      const z = zoomAbout(start.z, (start.z.k * d) / Math.max(1, start.d), start.mx, start.my, cx, cy)
      cur = { k: z.k, ox: z.ox + (mx - start.mx), oy: z.oy + (my - start.my) }
      moved = true
      e.preventDefault()
      o.live(cur)
    } else if (start.z.k > 1) {
      const dx = p[0].x - start.mx, dy = p[0].y - start.my
      if (Math.hypot(dx, dy) > 4) moved = true
      if (moved) {
        cur = { k: start.z.k, ox: start.z.ox + dx, oy: start.z.oy + dy }
        e.preventDefault()
        o.live(cur)
      }
    } else if (Math.hypot(p[0].x - start.mx, p[0].y - start.my) > 8) moved = true
  }
  const finish = (z: Zoom) => {
    const { r } = o.centre()
    if (z.k < K_WIDE) {
      o.commit({ k: 1, ox: 0, oy: 0 })
      o.wide()
    } else o.commit(settle(z, r))
    setTouch()
  }
  const up = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return
    const p = pts.get(e.pointerId)!
    pts.delete(e.pointerId)
    const wasStart = start
    if (pts.size > 0) return begin()
    start = null
    if (moved) return finish(cur)
    // a tap: a second one soon after and near is a double tap (zoom ×2 there, or back from 4 and more)
    if (!wasStart || performance.now() - wasStart.t > 500) return
    const now = performance.now()
    if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 28) {
      if (tapTimer) clearTimeout(tapTimer)
      tapTimer = null
      lastTap = { t: 0, x: 0, y: 0 }
      const { cx, cy } = o.centre()
      const z = o.get()
      finish(z.k >= 4 ? { k: 1, ox: 0, oy: 0 } : zoomAbout(z, z.k * 2, p.x, p.y, cx, cy))
      return
    }
    lastTap = { t: now, x: p.x, y: p.y }
    tapTimer = setTimeout(() => {
      tapTimer = null
      o.tap(p.x, p.y)
    }, 260)
  }
  const cancel = (e: PointerEvent) => {
    pts.delete(e.pointerId)
    if (!pts.size && start) {
      start = null
      if (moved) finish(cur)
    }
  }
  const wheel = (e: WheelEvent) => {
    if (!e.ctrlKey) return // a plain wheel scrolls the page
    e.preventDefault()
    const { cx, cy } = o.centre()
    const p = local(e)
    const z = zoomAbout(o.get(), o.get().k * Math.exp(-e.deltaY * 0.01), p.x, p.y, cx, cy)
    finish(z)
  }
  const key = (e: KeyboardEvent) => {
    const { cx, cy, r } = o.centre()
    const z = o.get()
    const step = r * 0.2
    let n: Zoom | null = null
    if (e.key === '+' || e.key === '=') n = zoomAbout(z, z.k * 1.5, cx, cy, cx, cy)
    else if (e.key === '-' || e.key === '_') n = zoomAbout(z, z.k / 1.5, cx, cy, cx, cy)
    else if (e.key === 'Escape' && z.k > 1) n = { k: 1, ox: 0, oy: 0 }
    else if (z.k > 1 && e.key.startsWith('Arrow')) {
      const d = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key] ?? [0, 0]
      n = { k: z.k, ox: z.ox + d[0], oy: z.oy + d[1] }
    }
    if (n) {
      e.preventDefault()
      finish(n)
    }
  }
  setTouch()
  o.el.addEventListener('pointerdown', down)
  o.el.addEventListener('pointermove', move, { passive: false })
  o.el.addEventListener('pointerup', up)
  o.el.addEventListener('pointercancel', cancel)
  o.el.addEventListener('wheel', wheel, { passive: false })
  o.el.addEventListener('keydown', key)
  return () => {
    if (tapTimer) clearTimeout(tapTimer)
    o.el.removeEventListener('pointerdown', down)
    o.el.removeEventListener('pointermove', move)
    o.el.removeEventListener('pointerup', up)
    o.el.removeEventListener('pointercancel', cancel)
    o.el.removeEventListener('wheel', wheel)
    o.el.removeEventListener('keydown', key)
  }
}
