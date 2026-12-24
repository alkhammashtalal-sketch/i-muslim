// The app's small eight-pointed star (the one over the mihrab's tip) before a line of the home, in the place of the character
// «✦»: that one reads as the mark of the AI tools, and beside a number as a plus (the council's second round, 24 December, item 2).
import { G, starPts } from './geo'

const PTS = starPts(0, 0, 5.6)
export const Star8 = () => (
  <svg className="mh-star8" width="11" height="11" viewBox="-6 -6 12 12" aria-hidden="true" focusable="false">
    <polygon points={PTS} fill={G} />
  </svg>
)
