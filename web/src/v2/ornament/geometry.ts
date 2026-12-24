import type { CSSProperties } from 'react'

// The five pieces' sizes (relay/w1/topics/all-pages-1224.md §1, pages.py): each picture's own pixels and the widest it is
// ever drawn, in points, on a page 440 wide (the largest iPhone). worker/test/art-kit-clear-1224.test.ts holds every one
// of them, and the app's two grounds, to 2.5 pixels a point or more.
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

// The room each piece takes, written once: the piece draws with it and ArtKit.tsx keeps it while the pieces' file is
// read, so nothing on the page moves when they come.
/** Over the headpiece's words, in parts of the picture's width so they hold at any width: below its rail and clear of
 *  its two corners (their ink reaches 14.5% in at that height, less below it), and as tall as its two branches at
 *  least, so nothing after it stands under them. */
export const headIn = (): CSSProperties => ({
  boxSizing: 'border-box',
  minHeight: heightAt('headpiece', Math.min(ART.headpiece.pt, (typeof window === 'undefined' ? 390 : window.innerWidth) - 16)),
  padding: '16% 16% 14px',
  textAlign: 'center',
})
/** Inside the frame: no letter reaches a corner's rose (44 points down, 22 in; two thirds of it in the small one), and
 *  two corners always stand whole one over the other. */
export const frameIn = (small: boolean): CSSProperties => ({
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  minHeight: small ? 150 : 220,
  padding: small ? '30px 22px 26px' : '42px 27px 36px',
})
