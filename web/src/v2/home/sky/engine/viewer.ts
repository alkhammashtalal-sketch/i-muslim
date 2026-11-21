// The full sky viewer (release 1.3.1, add-on 0072-add236 §4): the pure part. The view state (azimuth, height of the
// middle of the screen, field of view), its projection over the existing Braun horizon view (draw.ts horizonXY), the
// drag and zoom arithmetic, the viewer's own clock (a time offset from now), the Sun's altitude to the day state, and
// the label picker. No DOM here; tested in worker/test/sky-viewer-1.3.1.test.ts.
import { norm360, R2D, D2R, type PlanetId } from './astro'
import { horizonInverse, horizonXY, type View } from './draw'

export const FOV_MIN = 12, FOV_MAX = 100, ALT_MIN = -12, ALT_MAX = 90
export type ViewState = { az: number; alt: number; fov: number }
/** The opening view: facing the equator (south in the north), the horizon low, 100° across (the board's frame 02). */
export const viewOpening = (lat: number): ViewState => ({ az: lat >= 0 ? 180 : 0, alt: 28, fov: FOV_MAX })
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
/** Pixels per radian along the horizon for a screen `w` wide that shows `fov` degrees of azimuth. */
export const scaleOf = (w: number, fov: number) => w / (fov * D2R)
/** A state held inside its bounds: zoom 12–100°, the middle of the screen from −12° to the zenith. */
export const viewClamp = (s: ViewState): ViewState => ({ az: norm360(s.az), alt: clamp(s.alt, ALT_MIN, ALT_MAX), fov: clamp(s.fov, FOV_MIN, FOV_MAX) })

/** The draw.ts view for a viewer of `w`×`h` px: Braun's projection about the screen's middle, `east` +1 right of the
 *  azimuth in right-to-left reading, −1 in left-to-right (as fullView). */
export function projectViewer(s: ViewState, w: number, h: number, east: 1 | -1, lst: number, lat: number, prec: View['prec']): View {
  const scale = scaleOf(w, s.fov)
  return { kind: 'horizon', cx: w / 2, cy: h / 2, scale, lst, lat, k: 1, ox: 0, oy: 0, clip: { x: 0, y: 0, w, h }, prec, az0: s.az, hz: h / 2 + 2 * scale * Math.tan((s.alt * D2R) / 2), east }
}
/** A point of the sky (altitude, azimuth) → the screen, through the view (no zoom or shift: they live in the state). */
export function viewerXY(v: View, alt: number, az: number): [number, number] {
  const [dx, dy] = horizonXY(v, alt, az)
  return [v.cx + dx, v.cy + dy]
}
/** The screen → the sky (altitude, azimuth). */
export const viewerSky = (v: View, x: number, y: number) => horizonInverse(v, x - v.cx, y - v.cy)

/** The finger moved by (dx, dy) px: the sky follows it (dragging right shows what was to the left, dragging down what
 *  is higher). */
export function dragBy(s: ViewState, dx: number, dy: number, w: number, east: 1 | -1): ViewState {
  const sc = scaleOf(w, s.fov)
  const t = Math.tan((s.alt * D2R) / 2) + dy / (2 * sc)
  return viewClamp({ ...s, az: s.az + (east * dx) / sc * R2D, alt: 2 * Math.atan(t) * R2D })
}
/** Zoom by a factor (>1 closer) about the middle, the field of view held to 12–100°. */
export const zoomBy = (s: ViewState, f: number): ViewState => viewClamp({ ...s, fov: s.fov / f })
/** The azimuth's name from its degrees, for the heading chip (8 directions; the words come from the strings). */
export const COMPASS8 = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const
export const compass8 = (az: number) => COMPASS8[Math.round(norm360(az) / 45) % 8]

// ---- The viewer's clock: now plus an offset in minutes; the track covers 24 h around now, the day arrows move whole days.
export const TRACK_HOURS = 12 // each side of now
export const offsetClamp = (min: number) => clamp(Math.round(min), -400 * 1440, 400 * 1440)
export const viewerTime = (now: number, offsetMin: number) => new Date(now + offsetMin * 60_000)
/** The track's position 0–1 (0 the start of the range, in the reading direction) of an offset within ±12 h of `centreMin`. */
export const trackFrac = (offsetMin: number, centreMin: number) => clamp((offsetMin - centreMin + TRACK_HOURS * 60) / (2 * TRACK_HOURS * 60), 0, 1)
export const trackOffset = (frac: number, centreMin: number) => Math.round(centreMin - TRACK_HOURS * 60 + clamp(frac, 0, 1) * 2 * TRACK_HOURS * 60)

/** The day state from the Sun's altitude: 0 the full night, 1 the full day; the twilight between −18° and 0°… the stars
 *  have all gone by −2° in the sky's own blue, so the fade of the stars runs −12° → −2°. */
export const dayness = (sunAlt: number) => clamp((sunAlt + 12) / 12, 0, 1)
export const starFade = (sunAlt: number) => 1 - dayness(sunAlt)

// ---- The labels: planets first, then stars by brightness; none overlap, none on an avoid zone or outside the box.
export type LabelCand = { id: string; x: number; y: number; w: number; h: number; rank: number; /** other places to try, in order, when the first is taken */ alts?: { x: number; y: number }[] }
export type Box = { x: number; y: number; w: number; h: number }
const hit = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
/** The labels that fit, in the order given by `rank` (lowest first); `box` bounds them, `avoid` are the zones the
 *  controls and chips stand on. A label's box is its (x, y) top-left, w × h; when it does not fit, its `alts` are
 *  tried in turn (the other side of the star); each id is placed once. */
export function pickLabels(cands: LabelCand[], box: Box, avoid: Box[]): LabelCand[] {
  const out: LabelCand[] = []
  for (const c of [...cands].sort((a, b) => a.rank - b.rank)) {
    for (const at of [{ x: c.x, y: c.y }, ...(c.alts ?? [])]) {
      const r = { x: at.x, y: at.y, w: c.w, h: c.h }
      if (r.x < box.x || r.y < box.y || r.x + r.w > box.x + box.w || r.y + r.h > box.y + box.h) continue
      if (avoid.some((a) => hit(r, a)) || out.some((o) => hit(r, o))) continue
      out.push({ ...c, x: at.x, y: at.y })
      break
    }
  }
  return out
}
export type { PlanetId }
