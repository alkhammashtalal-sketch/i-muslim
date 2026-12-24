import art from './art/divider.webp'
import { ART, heightAt } from './geometry'
import { usePicture } from './picture'
import './ornament.css'

/** (ب) The divider under a list page's title: the lapis rose between two rose branches. Decoration only. */
export function Divider() {
  const pic = usePicture()
  if (pic.gone) return null
  return <img className={`ilm ilm-divider${pic.seen}`} src={art} width={ART.divider.pt} height={heightAt('divider')} alt="" aria-hidden="true" decoding="async" draggable={false} {...pic.on} />
}
