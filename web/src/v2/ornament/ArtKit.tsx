// The pieces as the pages take them (relay/w1/topics/all-pages-1224.md §1), in a build with VITE_ART_KIT=on only. Every
// page asks the switch itself where it draws one (`import.meta.env.VITE_ART_KIT === 'on' && …`, as VITE_POLISH_G1,
// polish/flag.ts), so off, the branch is dead code, the pieces' file, style sheet and pictures are not in the build, and
// the page is as it was. The pieces are read with the page that shows them; until they come their room is kept and the
// words inside them stand in it.
import { lazy, Suspense, type ComponentProps, type ReactNode } from 'react'
import { ART, frameIn, headIn, heightAt } from './geometry'
import type { Star as StarPiece } from './Star'

const Divider = import.meta.env.VITE_ART_KIT === 'on' ? lazy(() => import('./index').then((m) => ({ default: m.Divider }))) : null
const Headpiece = import.meta.env.VITE_ART_KIT === 'on' ? lazy(() => import('./index').then((m) => ({ default: m.Headpiece }))) : null
const TextFrame = import.meta.env.VITE_ART_KIT === 'on' ? lazy(() => import('./index').then((m) => ({ default: m.TextFrame }))) : null
const Ring = import.meta.env.VITE_ART_KIT === 'on' ? lazy(() => import('./index').then((m) => ({ default: m.Ring }))) : null
const Star = import.meta.env.VITE_ART_KIT === 'on' ? lazy(() => import('./index').then((m) => ({ default: m.Star }))) : null

/** (ب) Under a list page's title. */
export const ArtDivider = () =>
  Divider && (
    <div aria-hidden="true" style={{ flex: 'none', height: heightAt('divider'), margin: '2px 16px 8px', pointerEvents: 'none' }}>
      <Suspense fallback={null}>
        <Divider />
      </Suspense>
    </div>
  )

/** (أ) Round a page's opening words. */
export const ArtHeadpiece = ({ children }: { children: ReactNode }) =>
  Headpiece && (
    <Suspense
      fallback={
        <div style={{ margin: '0 -8px' }}>
          <div style={{ maxWidth: ART.headpiece.pt, margin: '0 auto' }}>
            <div style={headIn()}>{children}</div>
          </div>
        </div>
      }
    >
      <Headpiece>{children}</Headpiece>
    </Suspense>
  )

/** (ج) Round a sacred text. */
export const ArtFrame = ({ children, small = false }: { children: ReactNode; small?: boolean }) =>
  TextFrame && (
    <Suspense fallback={<div style={{ ...frameIn(small), margin: '10px 0 8px', textAlign: 'center' }}>{children}</div>}>
      <TextFrame small={small}>{children}</TextFrame>
    </Suspense>
  )

/** (د) Round the tasbih's count or a reciter's photo. */
export const ArtRing = ({ children, size = ART.ring.pt }: { children: ReactNode; size?: number }) =>
  Ring && (
    <Suspense fallback={<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: heightAt('ring', size), margin: '10px auto 4px' }}>{children}</div>}>
      <Ring size={size}>{children}</Ring>
    </Suspense>
  )

/** (هـ) The star before a section's name, or round a number. */
export const ArtStar = (p: ComponentProps<typeof StarPiece>) =>
  Star && (
    <Suspense fallback={p.children ?? <span aria-hidden="true" style={{ display: 'inline-block', width: 13, height: 13 }} />}>
      <Star {...p} />
    </Suspense>
  )
