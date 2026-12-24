import art from './art/headpiece.webp'
import { ART, heightAt } from './geometry'
import { usePicture } from './picture'
import './ornament.css'

/** (أ) The rose headpiece behind a page's opening words, which stand centred in its clear middle; a longer text goes on
 *  under it, never cut. Decoration only: the words and their room are the page's (ArtKit.tsx). */
export function Headpiece() {
  const pic = usePicture()
  if (pic.gone) return null
  return <img className={`ilm ilm-head-art${pic.seen}`} src={art} width={ART.headpiece.pt} height={heightAt('headpiece')} alt="" aria-hidden="true" decoding="async" draggable={false} {...pic.on} />
}
