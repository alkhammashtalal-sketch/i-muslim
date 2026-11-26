// The ornament bands end on whole motifs (add-on 0072-add254 §2, Talal 26 November: «ماني حابب أنه يكون مقصوص …
// أبغاه من أول الصفحة لين آخرها يكون خط مكتمل»). A band runs edge to edge of its page or sheet, and its repeat is
// sized so that a whole number of repeats fills that width exactly: neither end cuts a motif. The size changes by a
// uniform scale only (never a stretch), as little as the width allows. Pure functions, tested in
// worker/test/bands-0072-add254.test.ts.

/** band.webp (the board's file, decision 265 (أ) §7): 1800 × 176. It is mirror-symmetric about its middle (x = 900), and
 *  both its middle and its seam fall between two medallions, on the dark ground: so a half tile (900 px of the file) is
 *  a clean step, and the band may end on either. */
export const BAND_FILE = { w: 1800, h: 176 } as const
/** The band's design height on the page (decision 265 (أ) §7). */
export const BAND_H = 16

/** The band's height for a band `width` px wide: the design height, scaled so that a whole number of half tiles fills
 *  the width (with the background drawn from the left edge, the left end is a seam and the right end a seam or a
 *  middle). n half tiles change the height by at most 1/(2n): 14.7 px at 375, 15.3 at 390, 16.8 at 430 and 15.6 on the
 *  iPad's 480 px column (n = 5, 5, 5, 6); the design height below one half tile's width. */
export function bandHeight(width: number, base = BAND_H): number {
  const half = (base * BAND_FILE.w) / BAND_FILE.h / 2
  if (!(width > half)) return base
  const n = Math.max(1, Math.round(width / half))
  return (width / n) * 2 * (BAND_FILE.h / BAND_FILE.w)
}

/** The sheets' gilded band (Tashjir, components/Ornaments.tsx): the vine tile #vineH is 42 × 14, drawn at 0.64. Its
 *  middle (x = 21) is the vine crossing its axis between two small leaves, its flowers 14.5 units away on either side:
 *  the band starts and ends there, at the scale nearest 0.64 that fits a whole number of tiles in the width. */
export const VINE_TILE = 42
export const VINE_SCALE = 0.64
export function vineScale(width: number, base = VINE_SCALE): number {
  const tile = VINE_TILE * base
  if (!(width > tile)) return base
  const n = Math.max(1, Math.round(width / tile))
  return width / (n * VINE_TILE)
}
