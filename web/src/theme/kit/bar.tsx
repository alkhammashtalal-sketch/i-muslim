// A thin bar: how much of something is done, the ornament's gold on the hairline's colour (the boards' .bar2). Decoration:
// the words beside it say the same.
import './kit.css'

export const InkBar = ({ value }: { /** 0 to 1. */ value: number }) => (
  <span className="ik-bar" aria-hidden="true">
    <i style={{ width: `${Math.round(100 * Math.max(0, Math.min(1, value)))}%` }} />
  </span>
)
