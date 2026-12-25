// What the phone's clock stands on over «يومك», from the grounds the page itself is painted with (status-ground.ts reads
// them): down the scroll, where the letters are to be white and where black. Read from the page and not from a list of
// looks, so a page of the reader's own design («صمّم صفحتك») and a sky that changes with the hour are right by themselves.
// Pure. worker/test/clock-1225.test.ts; on the pixels: web/e2e/clock-1225.spec.ts.
import type { Ground } from '../../../native/status-bar'

/** One ground as the browser has it: its box in the scroll (px), its computed background-color and background-image. */
export type Painted = { top: number; height: number; color: string; image: string }
type Rgb = readonly [number, number, number]
/** From `top` (px down the scroll) on: what the clock stands on, and its colour there. */
export type Span = { top: number; ground: Ground; colour: string }

const COLOUR = /rgba?\(([^)]*)\)/
/** A computed colour; null where more of what is under it shows than of itself. */
function rgbOf(css: string): Rgb | null {
  const n = COLOUR.exec(css)?.[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat)
  return n && n.length >= 3 && !((n[3] ?? 1) < 0.5) ? [n[0], n[1], n[2]] : null
}

/** A vertical gradient's stops (computed: every colour rgb(), a place in px or %), px from its box's top. */
function stopsOf(image: string, height: number): [number, Rgb][] {
  if (!/^linear-gradient\((180deg,|to bottom,|\s*rgb)/.test(image)) return []
  const out: [number, Rgb][] = []
  for (const m of image.matchAll(/(rgba?\([^)]*\))(?:\s+(-?[\d.]+)(px|%))?/g)) {
    const c = rgbOf(m[1])
    if (c) out.push([m[2] === undefined ? NaN : m[3] === '%' ? (parseFloat(m[2]) / 100) * height : parseFloat(m[2]), c])
  }
  if (out.length && Number.isNaN(out[0][0])) out[0][0] = 0
  if (out.length && Number.isNaN(out[out.length - 1][0])) out[out.length - 1][0] = height
  // a stop with no place of its own stands between its neighbours
  for (let i = 1; i < out.length; i++) {
    if (!Number.isNaN(out[i][0])) continue
    let j = i
    while (Number.isNaN(out[j][0])) j++
    out[i][0] = out[i - 1][0] + (out[j][0] - out[i - 1][0]) / (j - i + 1)
  }
  return out
}

/** The ground's colour `y` px down the scroll; null where it is not, or is not opaque. A picture's own flat colour stands
 *  for it (every one of the home's has the colour of its lapis or its paper under it). */
export function colourAt(p: Painted, y: number, stops = stopsOf(p.image, p.height)): Rgb | null {
  if (y < p.top || y >= p.top + p.height) return null
  if (!stops.length) return rgbOf(p.color)
  const at = y - p.top
  const i = stops.findIndex(([s]) => s > at)
  if (i === 0) return stops[0][1]
  if (i < 0) return stops[stops.length - 1][1]
  const [a, from] = stops[i - 1], [b, to] = stops[i]
  const k = b > a ? (at - a) / (b - a) : 1
  return [0, 1, 2].map((n) => from[n] + (to[n] - from[n]) * k) as unknown as Rgb
}

const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
/** A colour's relative luminance. */
export const lightOf = ([r, g, b]: Rgb): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
/** White and black read alike on a ground of this luminance: (1.05) / (l + 0.05) = (l + 0.05) / 0.05. */
export const EVEN = Math.sqrt(1.05 * 0.05) - 0.05
export const groundOf = (c: Rgb): Ground => (lightOf(c) < EVEN ? 'night' : 'paper')
/** Where the middle of the phone's own line stands in the status area (34 of 62 on an iPhone 17 Pro Max, 10 of 20 on an SE). */
export const CLOCK_LINE = 0.55

/** The page from its top down, by the grounds painted on it, the topmost first; empty where none is opaque. */
export function spansOf(grounds: readonly Painted[], height: number, step = 8): Span[] {
  const all = grounds.map((p) => ({ p, stops: stopsOf(p.image, p.height) }))
  const out: Span[] = []
  for (let y = 0; y < height; y += step) {
    let c: Rgb | null = null
    for (const { p, stops } of all) if ((c = colourAt(p, y, stops))) break
    if (!c) continue
    const ground = groundOf(c)
    if (out[out.length - 1]?.ground !== ground) out.push({ top: out.length ? y : 0, ground, colour: `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}` })
  }
  return out
}

/** The span at `y`, the first where the page is pulled down past its top. */
export function spanAt(spans: readonly Span[], y: number): Span | undefined {
  let at = spans[0]
  for (const s of spans) if (s.top <= y) at = s
  return at
}
