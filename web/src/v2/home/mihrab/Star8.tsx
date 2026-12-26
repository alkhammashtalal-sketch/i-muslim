// The app's small eight-pointed star (the one over the mihrab's tip) before a line of the home or between two, in the place of the character
// «✦»: that one reads as the mark of the AI tools, and beside a number as a plus (the council's second round, 24 December, item 2).
import { G, starPts } from './geo'

const PTS = starPts(0, 0, 5.6)
// in a line made smaller to fit its frame (fit.ts --fit) the star and its air go with the words: left whole they put the line two points
// past the frame's room
const fitted = (px: number) => `calc(${px}px * var(--fit, 1))`
export const Star8 = () => (
  <svg width="11" height="11" viewBox="-6 -6 12 12" aria-hidden="true" focusable="false" style={{ display: 'inline-block', verticalAlign: '-1px', width: fitted(11), height: fitted(11), marginInlineEnd: fitted(6) }}>
    <polygon points={PTS} fill={G} />
  </svg>
)
