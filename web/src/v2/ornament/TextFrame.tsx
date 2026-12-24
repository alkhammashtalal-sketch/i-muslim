import art from './art/corner.webp'
import { ART, heightAt } from './geometry'
import { usePicture } from './picture'
import './ornament.css'

const CORNERS = ['tr', 'tl', 'br', 'bl'] as const
const SIDES = ['t', 'b', 'r', 'l'] as const

/** (ج) The manuscript's frame round a sacred text: a rose corner at each of the four corners (one picture, mirrored) and
 *  the corners' own two gold rules between them, seen and gone together. It is as tall as the text's room, so nothing is
 *  cut; `small` for a short text inside a narrow card. Decoration only. */
export function TextFrame({ small = false }: { small?: boolean }) {
  const pic = usePicture()
  if (pic.gone) return null
  return (
    <span className={`ilm ilm-frame-art${small ? ' is-small' : ''}${pic.seen}`} aria-hidden="true">
      {SIDES.map((x) => (
        <i key={x} className={`ilm-rule is-${x}`} />
      ))}
      {CORNERS.map((c) => (
        <img key={c} className={`ilm-corner is-${c}`} src={art} width={ART.corner.pt} height={heightAt('corner')} alt="" decoding="async" draggable={false} {...pic.on} />
      ))}
    </span>
  )
}
