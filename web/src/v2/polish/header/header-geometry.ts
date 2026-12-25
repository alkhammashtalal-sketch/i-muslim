// The painted header's geometry (relay/w1/topics/header-safe-area.md, Talal 13 Dec 21:14: «حط مساحة لكل شيء، خطط لكل
// شيء»), pure, shared by the header (PaintedHeader.tsx), its unit test (worker/test/painted-header.test.ts) and its
// e2e (web/e2e/painted-header.spec.ts):
//   - the fixed position map of what is painted in art/banner2.webp (1800 × 771): the crescent, the sun and the roses of
//     the two lower corners, as rectangles in the painting's pixels (measured from the painting, 20 px cells, with a
//     margin; the stars are sky and not in it);
//   - the big header: the painting covering it, anchored at its bottom centre, as tall as the phone's status area plus
//     176 pt, taller where a wide screen (iPad, landscape) would bring the corners' roses up: nothing painted above the
//     status area plus the bar (56) plus 8, so nothing under the clock, the island or the back button (rules 1, 2, 6, 7);
//   - the title's row at the height of the painted crescent and sun (rule 4);
//   - the small header (118 under the status area): sky only, the middle of the painting, the moon and the sun beside the
//     title, never within 64 of the screen's edges (rule 5).

export const BANNER = { w: 1800, h: 771 } as const

export type Rect = [x0: number, y0: number, x1: number, y1: number]

/** What is painted, in the painting's pixels. */
export const PAINTED: Record<'crescent' | 'sun' | 'roses', Rect[]> = {
  crescent: [[236, 456, 344, 584]],
  sun: [[1444, 448, 1596, 596]],
  roses: [
    // the left corner, from its vine down to the ground
    [0, 290, 90, 460],
    [0, 450, 150, 540],
    [0, 530, 170, 580],
    [0, 570, 270, 660],
    [0, 650, 330, 700],
    [0, 690, 450, 771],
    // the right corner
    [1710, 290, 1800, 460],
    [1650, 450, 1800, 540],
    [1630, 530, 1800, 580],
    [1530, 570, 1800, 660],
    [1470, 650, 1800, 700],
    [1350, 690, 1800, 771],
  ],
}

/** The painting's columns the small header shows: its middle, sky only (no crescent, sun or roses in them). */
export const SKY_COLS = [460, 1340] as const

/** The header's measures, pt: the big one under the status area, the small one, the small one's soft foot
 *  (painted-header.css), the bar, the gap under it, the edge zone of the back button. */
export const BIG = 176
export const SMALL = 118
export const FOOT = 14
export const BAR = 56
export const GAP = 8
export const EDGE = 64
/** The moon and the sun of the small header: their box and their distance from the title. */
export const ICON = 25
export const ICON_GAP = 14

/** The painting covering a box `w` × `h`, anchored at its bottom centre (background-size: cover, position: center bottom). */
export function coverOf(w: number, h: number) {
  const s = Math.max(w / BANNER.w, h / BANNER.h)
  return { s, x0: (w - BANNER.w * s) / 2, y0: h - BANNER.h * s }
}

/** The painted rectangles on the screen for a big header `w` wide and `h` tall, clipped to it. */
export function paintedOn(w: number, h: number, which: (keyof typeof PAINTED)[] = ['crescent', 'sun', 'roses']): { what: string; r: Rect }[] {
  const { s, x0, y0 } = coverOf(w, h)
  const out: { what: string; r: Rect }[] = []
  for (const what of which)
    for (const [a, b, c, d] of PAINTED[what]) {
      const r: Rect = [Math.max(0, x0 + a * s), Math.max(0, y0 + b * s), Math.min(w, x0 + c * s), Math.min(h, y0 + d * s)]
      if (r[2] > r[0] && r[3] > r[1]) out.push({ what, r })
    }
  return out
}

/** The lowest line nothing painted may cross: the status area, the bar and the gap. */
export const clearTo = (safe: number) => safe + BAR + GAP

/** The big header's height for a screen `w` wide with a status area `safe` tall: BIG under the status area, or more
 *  until nothing painted is above clearTo(safe). */
export function bigHeight(w: number, safe: number): number {
  let h = Math.round(safe + BIG)
  while (h < 2000 && paintedOn(w, h).some((p) => p.r[1] < clearTo(safe))) h += 2
  return h
}

/** The title row's centre in the big header: the painted crescent's and sun's middle height (rule 4). */
export function titleCentre(w: number, h: number): number {
  const { s, y0 } = coverOf(w, h)
  const [c] = PAINTED.crescent
  const [u] = PAINTED.sun
  return Math.round(y0 + (((c[1] + c[3]) / 2 + (u[1] + u[3]) / 2) / 2) * s)
}

/** The small header's sky: the painting's middle columns covering `w` (background-size as a percentage of the width). */
export const skySize = () => (BANNER.w / (SKY_COLS[1] - SKY_COLS[0])) * 100

export const overlaps = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
