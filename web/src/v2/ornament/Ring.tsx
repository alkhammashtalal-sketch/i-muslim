import type { ReactNode } from 'react'
import art from './art/ring.webp'
import { ART, heightAt } from './geometry'
import './ornament.css'

/** (د) The lapis ring with its gold palmettes round its children (the tasbih's count, a reciter's photo), which keep
 *  their own touches: the ring takes none. `size`: its width in points, up to the picture's own (ART.ring.pt); in a
 *  narrower place it is as wide as the place. */
export const Ring = ({ children, size = ART.ring.pt }: { children: ReactNode; size?: number }) => (
  <div className="ilm-ring" style={{ width: size }} data-testid="ilm-ring">
    <div className="ilm-ring-in">{children}</div>
    <img className="ilm ilm-ring-art" src={art} width={size} height={heightAt('ring', size)} alt="" aria-hidden="true" decoding="async" draggable={false} />
  </div>
)
