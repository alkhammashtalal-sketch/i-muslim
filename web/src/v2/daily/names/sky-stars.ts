// The painted sky's stars (add-on 0072-add53, Talal's word of 31 October): small sharp gold stars drawn in code over
// the painting's starless lapis (/art/lapis3x.webp, its seamless tile), as the date card's sky. The same steps as
// the widgets' SkyStarField (web/ios/App/MuslimWidgets/Theme.swift) and WidgetPainter.java's skyStars, so one box gets
// the same stars on every platform: a seeded mulberry32, then darts kept when the star is whole inside the box (12 px
// in from its edge, past the frame), clear of the text and the shamsa, and apart from the other stars.

export type SkyClear = { x: number; y: number; w: number; h: number; oval?: boolean }
export type SkyStar = { x: number; y: number; r: number }

/** Radii in CSS px (the widgets' board points) and how often each comes: most small, a few larger. */
export const STAR_SIZES: ReadonlyArray<readonly [number, number]> = [
  [3.2, 0.4],
  [4.2, 0.75],
  [5.2, 0.93],
  [6.4, 1],
]

/** The date card's gold and the light at a star's heart. */
export const STAR_GOLD = '#d4ad5e'
export const STAR_HEART = '#f4e3b5'
/** The heart's radius over the star's, one number on the three platforms (worker/test/sky-stars-0072.test.ts): 0.12,
 * inside the waist (0.15), so the star reads gold as the date card's, not cream (add-on 0072-add55). */
export const STAR_HEART_RATIO = 0.12

function mulberry32(seed: number): () => number {
  let a = (Math.imul(seed >>> 0, 0x9e3779b9) + 0x6d2b79f5) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0
    t = (t ^ ((t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0)) >>> 0
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Whether a star at (px, py) of radius r touches a clear place (unit box of a w × h box), with `pad` round it. */
function hits(c: SkyClear, px: number, py: number, r: number, w: number, h: number, pad: number): boolean {
  const x0 = c.x * w
  const y0 = c.y * h
  const x1 = (c.x + c.w) * w
  const y1 = (c.y + c.h) * h
  if (c.oval) {
    const rx = (x1 - x0) / 2 + r + pad
    const ry = (y1 - y0) / 2 + r + pad
    const dx = (px - (x0 + x1) / 2) / rx
    const dy = (py - (y0 + y1) / 2) / ry
    return dx * dx + dy * dy < 1
  }
  return px > x0 - r - pad && px < x1 + r + pad && py > y0 - r - pad && py < y1 + r + pad
}

/** The stars of a w × h box at scale s (1 on the web), none closer than 12·s + r to an edge. */
export function placeStars(w: number, h: number, s: number, clear: SkyClear[], seed: number): SkyStar[] {
  if (!(w > 0 && h > 0 && s > 0)) return []
  const next = mulberry32(seed)
  const margin = 12 * s
  const target = Math.min(40, Math.max(1, Math.round((w * h) / (2600 * s * s))))
  const stars: SkyStar[] = []
  for (let i = 0; i < target * 60 && stars.length < target; i++) {
    const u = next()
    const r = (STAR_SIZES.find(([, p]) => u < p)?.[0] ?? 3.2) * s
    const px = margin + r + next() * Math.max(0, w - 2 * (margin + r))
    const py = margin + r + next() * Math.max(0, h - 2 * (margin + r))
    if (w - 2 * (margin + r) <= 0 || h - 2 * (margin + r) <= 0) continue
    if (clear.some((c) => hits(c, px, py, r, w, h, 3 * s))) continue
    if (stars.some((o) => Math.hypot(o.x - px, o.y - py) < 26 * s + o.r + r)) continue
    stars.push({ x: px, y: py, r })
  }
  return stars
}

/** The first and the last 5 % of a page's width: the one place a star may stand beside text that scrolls. */
export const STAR_EDGE = 0.05
/** How far such a star stays from a letter: one on the rāʾ of «ربِّ» read as a zāy (the council of 24 Dec 2026, item 1). */
export const STAR_LETTER = 10

/** The stars of a page whose text scrolls: those placed over its first text (`top`, px) as they were, and under it one at
 *  most in each 150 px of the two edges, whole in the edge; none within STAR_LETTER of a line of `letters`. */
export function pageStars(w: number, h: number, s: number, clear: SkyClear[], letters: SkyClear[], top: number, seed: number): SkyStar[] {
  if (!(w > 0 && h > 0 && s > 0)) return []
  const free = (x: number, y: number, r: number) => !letters.some((c) => hits(c, x, y, r, w, h, STAR_LETTER)) && !clear.some((c) => hits(c, x, y, r, w, h, 3 * s))
  const stars = placeStars(w, h, s, clear, seed).filter((o) => o.y + o.r + STAR_LETTER <= top && free(o.x, o.y, o.r))
  const next = mulberry32(seed + 1)
  const step = 150 * s
  for (let y0 = Math.max(0, Math.min(top, h)); y0 < h; y0 += step)
    for (const last of [false, true]) {
      const u = next()
      const r = Math.min((STAR_SIZES.find(([, p]) => u < p)?.[0] ?? 3.2) * s, (w * STAR_EDGE) / 3)
      const room = w * STAR_EDGE - 2 * r
      // a few tries in its own length of the edge: beside a gap in the text there is room, beside a full line none
      for (let k = 0; k < 8; k++) {
        const x = r + (0.35 + 0.65 * next()) * room
        const y = y0 + next() * step
        const px = last ? w - x : x
        if (y < r + 2 * s || y + r + 12 * s > h || !free(px, y, r)) continue
        stars.push({ x: px, y, r })
        break
      }
    }
  return stars
}

/** One star's outline: eight sharp rays, the four on the axes a little the longer, a full waist: with the four between half as
 *  long and a fine waist, a small star was seen as a «+» (the art critic, 24 December 2026). */
export function starPath({ x, y, r }: SkyStar): string {
  const pts: string[] = []
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2
    const len = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.72 : r * 0.24
    pts.push(`${(x + len * Math.cos(a)).toFixed(2)} ${(y + len * Math.sin(a)).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}
