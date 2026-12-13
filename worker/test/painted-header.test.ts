// The painted header's plan (relay/w1/topics/header-safe-area.md, Talal 13 Dec 21:14; web/src/v2/polish/header): with
// the fixed map of what banner2 paints, on five screens (their CSS widths and status areas, portrait; iPad also in
// landscape), nothing painted falls in the status area, in the island's column, under the back button or a button of
// the bar, and the small header's sky is the painting's middle without crescent, sun or roses. The e2e
// (web/e2e/painted-header.spec.ts) measures the same on the drawn page.
import { describe, expect, it } from 'vitest'
import { BAR, BANNER, bigHeight, clearTo, coverOf, EDGE, ICON, ICON_GAP, overlaps, PAINTED, paintedOn, SKY_COLS, skySize, SMALL, titleCentre, type Rect } from '../../web/src/v2/polish/header/header-geometry'

/** CSS width, status area (safe-area-inset-top), the island's or notch's width (0: none) — pt. */
export const SCREENS: { name: string; w: number; safe: number; island: number }[] = [
  { name: 'iPhone 17 Pro Max', w: 440, safe: 62, island: 126 },
  { name: 'iPhone 13 mini', w: 375, safe: 50, island: 162 },
  { name: 'iPhone SE', w: 375, safe: 20, island: 0 },
  { name: 'iPad (10th)', w: 820, safe: 24, island: 0 },
  { name: 'iPad landscape', w: 1180, safe: 24, island: 0 },
  { name: 'Android with a notch (Pixel 7)', w: 412, safe: 48, island: 110 },
]

describe('the map: what banner2 paints', () => {
  it('lies inside the painting, the crescent left and the sun right, the roses only in the lower corners', () => {
    for (const rs of Object.values(PAINTED)) for (const [a, b, c, d] of rs) expect(a >= 0 && b >= 0 && c <= BANNER.w && d <= BANNER.h && a < c && b < d).toBe(true)
    expect(PAINTED.crescent[0][2]).toBeLessThan(BANNER.w / 2)
    expect(PAINTED.sun[0][0]).toBeGreaterThan(BANNER.w / 2)
    for (const [a, b, c] of PAINTED.roses) {
      expect(b).toBeGreaterThanOrEqual(BANNER.h * 0.35)
      expect(a === 0 || c === BANNER.w).toBe(true)
    }
  })
  it('the small header’s columns hold nothing painted', () => {
    for (const rs of Object.values(PAINTED)) for (const r of rs) expect(r[2] <= SKY_COLS[0] || r[0] >= SKY_COLS[1]).toBe(true)
    expect(skySize()).toBeCloseTo(204.5, 1)
  })
})

for (const sc of SCREENS)
  describe(sc.name, () => {
    const hb = bigHeight(sc.w, sc.safe)
    const painted = paintedOn(sc.w, hb)
    const status: Rect = [0, 0, sc.w, sc.safe]
    const island: Rect = [(sc.w - Math.max(sc.island, 1)) / 2, 0, (sc.w + Math.max(sc.island, 1)) / 2, sc.safe + 8]
    // the back button at the bar's start (either side: the language decides), and the pill at its other end
    const bar = sc.safe + (BAR - 44) / 2
    const buttons: Rect[] = [
      [12, bar, 56, bar + 44],
      [sc.w - 56, bar, sc.w - 12, bar + 44],
      [12, bar, 12 + 160, bar + 44],
      [sc.w - 12 - 160, bar, sc.w - 12, bar + 44],
    ]
    it(`big header ${hb} pt: at least the status area plus 176, and the crescent and sun are seen`, () => {
      expect(hb).toBeGreaterThanOrEqual(sc.safe + 176)
      expect(painted.some((p) => p.what === 'crescent')).toBe(true)
      expect(painted.some((p) => p.what === 'sun')).toBe(true)
    })
    it('rule 1: nothing painted in the status area', () => {
      for (const p of painted) expect(overlaps(p.r, status), `${p.what} ${p.r}`).toBe(false)
    })
    it('rule 2: the island’s column empty down to 8 under the status area', () => {
      for (const p of painted) expect(overlaps(p.r, island), `${p.what} ${p.r}`).toBe(false)
    })
    it('rules 6 and 7: no button of the bar over anything painted, nothing above the bar’s line', () => {
      for (const p of painted) {
        expect(p.r[1], p.what).toBeGreaterThanOrEqual(clearTo(sc.safe))
        for (const b of buttons) expect(overlaps(p.r, b), `${p.what} ${p.r} × ${b}`).toBe(false)
      }
    })
    it('rule 4: the title’s row at the painted crescent’s and sun’s height', () => {
      const ty = titleCentre(sc.w, hb)
      const c = painted.find((p) => p.what === 'crescent')!.r
      expect(ty).toBeGreaterThan(c[1])
      expect(ty).toBeLessThan(c[3])
      expect(ty - 24).toBeGreaterThanOrEqual(clearTo(sc.safe) - 8)
    })
    it('rule 5: the small header, the moon and the sun 14 from the title, never within 64 of the edges', () => {
      const title = Math.min(200, sc.w - 2 * (EDGE + ICON + ICON_GAP))
      const x0 = (sc.w - title) / 2 - ICON_GAP - ICON
      const x1 = (sc.w + title) / 2 + ICON_GAP + ICON
      expect(x0).toBeGreaterThanOrEqual(EDGE)
      expect(sc.w - x1).toBeGreaterThanOrEqual(EDGE)
      // its sky: the painting's middle covering the width, nothing painted in it
      const s = (sc.w * skySize()) / 100 / BANNER.w
      const left = BANNER.w / 2 - sc.w / 2 / s
      expect(left).toBeGreaterThanOrEqual(SKY_COLS[0] - 1)
      expect(sc.safe + SMALL).toBeLessThan(hb)
    })
    it('the painting covers the big header from its bottom centre', () => {
      const { s, y0 } = coverOf(sc.w, hb)
      expect(BANNER.w * s).toBeGreaterThanOrEqual(sc.w - 0.01)
      expect(y0 + BANNER.h * s).toBeCloseTo(hb, 5)
    })
  })
