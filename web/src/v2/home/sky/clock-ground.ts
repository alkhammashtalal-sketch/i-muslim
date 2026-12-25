// The phone's clock over a sky that is drawn (web/e2e/clock-1225.spec.ts, 25 December 2026). The app's own words over it are
// white with a shadow and a veil of their own; the phone's letters have neither, and a photographed dawn is light at its top
// (white 2.3 to 1 there, black 8.4). So their ink is read from the drawing itself once it is done, as the browser will show
// it: made small, with what the style sheet paints over it, the light on the left and on the right of each 8 px down it.
import { platform } from '../../../native/platform'
import type { Ground } from '../../../native/status-bar'
import { EVEN, lightOf } from '../mihrab/under-clock'

/** A drawing (the lowest first) and where the screen's left edge stands in it, px. */
export type Drawn = { canvas: HTMLCanvasElement | null; x?: number }
/** The light of the left and of the right third, STEP px after STEP px from the drawing's top. */
export type Lights = readonly (readonly [number, number])[]
const STEP = 8
const COLS = 24

/** A layer of the style sheet over the drawing (a veil, a fade), from its own computed gradient. */
function paint(g: CanvasRenderingContext2D, el: HTMLElement) {
  const image = getComputedStyle(el).backgroundImage
  const round = image.startsWith('radial-gradient(closest-side')
  if (!round && !image.startsWith('linear-gradient(')) return
  const gr = round ? g.createRadialGradient(0, 0, 0, 0, 0, 1) : g.createLinearGradient(0, 0, 0, 1)
  const stops = [...image.matchAll(/(rgba?\([^)]*\))(?:\s+([\d.]+)%)?/g)]
  stops.forEach((m, i) => gr.addColorStop(m[2] ? parseFloat(m[2]) / 100 : i / Math.max(1, stops.length - 1), m[1]))
  const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = el
  g.save()
  g.fillStyle = gr
  if (round) (g.translate(x + w / 2, y + h / 2), g.scale(w / 2, h / 2), g.fillRect(-1, -1, 2, 2))
  else (g.translate(x, y), g.scale(w, h), g.fillRect(0, 0, 1, 1))
  g.restore()
}

/** The drawings' light down a screen `W` px wide, for `H` px; empty in the browser (no clock there) and where it cannot be read. */
export function lightsOf(drawn: readonly Drawn[], over: readonly (HTMLElement | null)[], W: number, H: number): Lights {
  if (platform() === 'web') return []
  try {
    const rows = Math.ceil(H / STEP)
    const small = document.createElement('canvas')
    small.width = COLS
    small.height = rows
    const g = small.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.scale(COLS / W, 1 / STEP)
    for (const { canvas: c, x = 0 } of drawn) {
      if (!c?.width) continue
      const k = c.width / (parseFloat(c.style.width) || c.width)
      g.drawImage(c, x * k, 0, W * k, H * k, 0, 0, W, H)
    }
    for (const el of over) if (el) paint(g, el)
    const d = g.getImageData(0, 0, COLS, rows).data
    const third = (row: number, from: number) => {
      let s = 0
      for (let i = from; i < from + COLS / 3; i++) s += lightOf([0, 1, 2].map((n) => d[(row * COLS + i) * 4 + n]) as [number, number, number])
      return s / (COLS / 3)
    }
    return Array.from({ length: rows }, (_, r) => [third(r, 0), third(r, (COLS / 3) * 2)] as const)
  } catch {
    return [] // a lost canvas: the page's own ink is said
  }
}

/** Which letters read `y` px down it on both sides: those whose worse side is the better; null where it is not known. */
export function groundAt(lights: Lights, y: number): Ground | null {
  if (!lights.length) return null
  const [a, b] = lights[Math.max(0, Math.min(lights.length - 1, Math.floor(y / STEP)))]
  return (a + 0.05) * (b + 0.05) < (EVEN + 0.05) ** 2 ? 'night' : 'paper'
}
