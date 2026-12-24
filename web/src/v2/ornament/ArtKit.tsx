// The pieces as the pages take them (relay/w1/topics/all-pages-1224.md §1), in a build with VITE_ART_KIT=on only. Every
// page asks the switch itself where it draws one (`import.meta.env.VITE_ART_KIT === 'on' && …`, as VITE_POLISH_G1,
// polish/flag.ts), so off, the branch is dead code, the pieces' file, style sheet and pictures are not in the build, and
// the page is as it was.
// The page never waits for a piece and never falls with one: its words stand in the piece's room from the first drawing
// (geometry.ts, set here as the page's own styles), and the drawing is laid in that room when its file has come. No
// Suspense, no lazy(): a file that cannot come (no connection; a new release that took the old file away) leaves the
// words as they stand, in the same place (web/e2e/art-kit-1224.spec.ts cuts it, delays it, and looks).
import { useEffect, useState, type ReactNode } from 'react'
import { ART, dividerRoom, FRAME_ROOM, frameIn, headBox, HEAD_ROOM, headIn, RING_IN, ringRoom, ringTall, STAR_MINI, starRoom } from './geometry'

// What a page sets on its own box where a piece takes that box's place.
export { IN_RING, UNBOXED } from './geometry'

const load = import.meta.env.VITE_ART_KIT === 'on' ? () => import('./index') : null
type Pieces = typeof import('./index')
let pieces: Pieces | null = null
let asked: Promise<Pieces | null> | null = null

/** The pieces' file, asked for once while the app is open, by the first page that shows one; null where it cannot come.
 *  Once, for all of them: the build's loader waits for a file's style sheet the first time alone, so a second asking
 *  would get the pieces before their style sheet, or without it where it was cut, and lay them among the words. */
const read = () => (asked ??= load ? load().then((m) => (pieces = m), () => null) : Promise.resolve(null))

/** The pieces, at once on every page after the first that has them; null until they come. */
function usePieces(): Pieces | null {
  const [got, set] = useState(pieces)
  useEffect(() => {
    if (got) return
    let here = true
    void read().then((m) => here && m && set(m))
    return () => {
      here = false
    }
  }, [got])
  return got
}

/** (ب) Under a list page's title. */
export function ArtDivider() {
  const p = usePieces()
  return (
    <div aria-hidden="true" style={dividerRoom()} data-testid="ilm-divider">
      {p && <p.Divider />}
    </div>
  )
}

/** (أ) Round a page's opening words. `bare`: the words alone, with no piece and no room of its own, in the same boxes, so
 *  that a page whose opening words get the piece later (the prayer times, when the first city is set) keeps its own
 *  buttons as they are, and the focus on the one just pressed. */
export function ArtHeadpiece({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const p = usePieces()
  return (
    <div style={bare ? undefined : HEAD_ROOM} data-testid={bare ? undefined : 'ilm-headpiece'}>
      <div style={bare ? undefined : headBox()}>
        {p && !bare && <p.Headpiece />}
        <div style={bare ? undefined : headIn()}>{children}</div>
      </div>
    </div>
  )
}

/** (ج) Round a sacred text. A text with a box of its own gives the frame its place: UNBOXED on that box (geometry.ts). */
export function ArtFrame({ children, small = false }: { children: ReactNode; small?: boolean }) {
  const p = usePieces()
  return (
    <div style={FRAME_ROOM} data-testid="ilm-frame">
      {p && <p.TextFrame small={small} />}
      <div style={frameIn(small)}>{children}</div>
    </div>
  )
}

/** (د) Round the tasbih's count or a reciter's photo. */
export function ArtRing({ children, size = ART.ring.pt }: { children: ReactNode; size?: number }) {
  const p = usePieces()
  return (
    <div style={ringRoom(size)} data-testid="ilm-ring">
      <span aria-hidden="true" style={ringTall()} />
      <div style={RING_IN}>{children}</div>
      {p && <p.Ring size={size} />}
    </div>
  )
}

/** (هـ) The star before a section's name, or round a number. */
export function ArtStar({ children, size = 52, now = false }: { children?: ReactNode; size?: number; now?: boolean }) {
  const p = usePieces()
  if (children === undefined)
    return (
      <span aria-hidden="true" style={STAR_MINI} data-testid="ilm-star">
        {p && <p.Star />}
      </span>
    )
  return (
    <span style={starRoom(size)} data-testid="ilm-star">
      {p && <p.Star size={size} now={now} />}
      <span style={{ position: 'relative' }}>{children}</span>
    </span>
  )
}
