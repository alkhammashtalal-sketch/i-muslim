import type { ReactNode } from 'react'
import art from './art/corner.webp'
import { ART, frameIn, heightAt } from './geometry'
import './ornament.css'

const CORNERS = ['tr', 'tl', 'br', 'bl'] as const

/** (ج) The manuscript's frame round a sacred text: a rose corner at each of the four corners (one picture, mirrored) and
 *  the corners' own two gold rules between them. The frame is as tall as its text, so nothing is cut; `small` for a
 *  short text inside a narrow card. The text is the children, read as without the frame. */
export const TextFrame = ({ children, small = false }: { children: ReactNode; small?: boolean }) => (
  <div className={`ilm-frame${small ? ' is-small' : ''}`} data-testid="ilm-frame">
    <span className="ilm ilm-frame-art" aria-hidden="true">
      <i className="ilm-rules" />
      {CORNERS.map((c) => (
        <img key={c} className={`ilm-corner is-${c}`} src={art} width={ART.corner.pt} height={heightAt('corner')} alt="" decoding="async" draggable={false} />
      ))}
    </span>
    <div className="ilm-frame-in" style={frameIn(small)}>{children}</div>
  </div>
)
