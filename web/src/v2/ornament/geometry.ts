import type { CSSProperties } from 'react'

// The five pieces' sizes (relay/w1/topics/all-pages-1224.md §1, pages.py): each picture's own pixels and the widest it is
// ever drawn, in points, on a page 440 wide (the largest iPhone). worker/test/art-kit-clear-1224.test.ts holds every one
// of them, and the app's two grounds, to 2.5 pixels a point or more as written here; what a page really draws is measured
// in the browser (web/e2e/art-kit-1224.spec.ts).
export const ART = {
  headpiece: { file: 'web/src/v2/ornament/art/headpiece.webp', px: [1290, 616], pt: 430 },
  divider: { file: 'web/src/v2/ornament/art/divider.webp', px: [690, 148], pt: 228 },
  corner: { file: 'web/src/v2/ornament/art/corner.webp', px: [300, 331], pt: 96 },
  ring: { file: 'web/src/v2/ornament/art/ring.webp', px: [857, 851], pt: 296 },
} as const satisfies Record<string, { file: string; px: readonly [number, number]; pt: number }>

/** A picture's height at a width, by its own ratio, in whole points. */
export const heightAt = (k: keyof typeof ART, w: number = ART[k].pt) => Math.round((w * ART[k].px[1]) / ART[k].px[0])

/** The ring's hole over its width (the picture's clear middle, 641 of its 857 px). */
export const RING_HOLE = 641 / 857

/** The eight-pointed star of pages.py (`starpath`): sixteen points, the outer at R, the inner at R × k, in a 100 box. */
export function starPath(R: number, k: number): string {
  const p: string[] = []
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? R * k : R
    const a = (Math.PI / 8) * i - Math.PI / 2
    p.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`)
  }
  return `M${p.join('L')}Z`
}

// The room each piece takes: everything that places the page's own words, written here and set on the page itself by
// ArtKit.tsx from its first drawing, never in ornament.css, which comes with the pieces. So the page has the same measures
// before the pieces, with them, and without them where they cannot come.
// (Functions where a value is read from ART: a build without the switch then keeps none of them.)
export const dividerRoom = (): CSSProperties => ({ flex: 'none', height: heightAt('divider'), margin: '2px 16px 8px', pointerEvents: 'none' })

/** 8 points from the screen's sides, as the board, inside the pages' own 16; and the picture's box in it. */
export const HEAD_ROOM: CSSProperties = { margin: '0 -8px' }
export const headBox = (): CSSProperties => ({ position: 'relative', maxWidth: ART.headpiece.pt, margin: '0 auto' })
/** Over the headpiece's words, in parts of the picture's width so they hold at any width: below its rail and clear of
 *  its two corners (their ink reaches 14.5% in at that height, less below it), and as tall as its two branches at
 *  least, so nothing after it stands under them. */
export const headIn = (): CSSProperties => ({
  position: 'relative',
  boxSizing: 'border-box',
  minHeight: heightAt('headpiece', Math.min(ART.headpiece.pt, (typeof window === 'undefined' ? 390 : window.innerWidth) - 16)),
  padding: '16% 16% 14px',
  textAlign: 'center',
  textWrap: 'balance',
})

/** Clear of the line above the frame and of the grade under it, as the board. */
export const FRAME_ROOM: CSSProperties = { position: 'relative', margin: '10px 0 8px' }
/** Inside the frame: no letter reaches a corner's rose (44 points down, 22 in; two thirds of it in the small one), and
 *  two corners always stand whole one over the other. */
export const frameIn = (small: boolean): CSSProperties => ({
  position: 'relative',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  minHeight: small ? 150 : 220,
  padding: small ? '30px 22px 26px' : '42px 27px 36px',
  textAlign: 'center',
})
/** On the box a text has of its own, inside the frame: it gives the frame its place, no box inside a box. */
export const UNBOXED: CSSProperties = { margin: 0, padding: 0, border: 0, borderRadius: 0, background: 'none', boxShadow: 'none' }

/** The ring's room: as wide as asked or as its place, as tall as the picture's ratio, its palmettes clear of the words
 *  above it; and what it goes round, in its middle. */
export const ringRoom = (size: number): CSSProperties => ({ position: 'relative', width: size, maxWidth: '100%', margin: '10px auto 4px' })
export const ringTall = (): CSSProperties => ({ display: 'block', paddingTop: `${(100 * ART.ring.px[1]) / ART.ring.px[0]}%` })
export const RING_IN: CSSProperties = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }
/** The tasbih's button in the ring: as large as the ring's hole leaves it, with a breath of the card round it. */
export const IN_RING: CSSProperties = { width: '70%', margin: 0 }

/** The small star's place before a section's name; and the large one's, round a number or an icon. */
export const STAR_MINI: CSSProperties = { position: 'relative', display: 'inline-block', flex: 'none', width: 13, height: 13, marginInlineEnd: 7, verticalAlign: '-1.5px' }
export const starRoom = (size: number): CSSProperties => ({ position: 'relative', display: 'inline-flex', flex: 'none', alignItems: 'center', justifyContent: 'center', width: size, height: size })
