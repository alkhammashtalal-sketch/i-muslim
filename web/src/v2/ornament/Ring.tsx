import art from './art/ring.webp'
import { ART, heightAt } from './geometry'
import { usePicture } from './picture'
import './ornament.css'

/** (د) The lapis ring with its gold palmettes over what stands in its room (the tasbih's count, a reciter's photo), which
 *  keeps its own touches: the ring takes none. `size`: its width in points, up to the picture's own (ART.ring.pt); in a
 *  narrower place it is as wide as the place. */
export function Ring({ size = ART.ring.pt }: { size?: number }) {
  const pic = usePicture()
  if (pic.gone) return null
  return <img className={`ilm ilm-ring-art${pic.seen}`} src={art} width={size} height={heightAt('ring', size)} alt="" aria-hidden="true" decoding="async" draggable={false} {...pic.on} />
}
