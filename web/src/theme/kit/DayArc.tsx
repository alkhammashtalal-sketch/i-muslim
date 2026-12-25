// «قوس اليوم» drawn (day-arc.ts): the way gone in the ornament's gold (lit by night), the way to come dotted and faint, the
// marks between, the Sun or the crescent now, the two ends named under the horizon and the next prayer's name by its mark
// in the text gold. A picture of what the page says in words beside it, so hidden from readers; still, nothing in it moves.
import { arcPath, arcPoint, arcRound, ARC, CRESCENT, labelAt, MOON_GAP, type ArcKey, type DayArc } from './day-arc'
import './kit.css'

type Props = {
  arc: DayArc
  rtl: boolean
  /** The next prayer, its name in the text gold where the arc has it. */
  next: ArcKey
  nameOf: (k: ArcKey) => string
  /** The way and its two ends alone, no horizon and no name: for a page that writes in the arc itself, and the two ends with
   *  their times under it («رمضان»). */
  bare?: boolean
}

const pct = (v: number) => `${(v * 100).toFixed(2)}%`

export function InkDayArc({ arc, rtl, next, nameOf, bare = false }: Props) {
  const g = ARC
  const now = arcPoint(arc.now, rtl)
  const mark = arc.marks.find((m) => m.key === next && !m.past)
  const at = mark && labelAt(mark.f, arc.now, rtl)
  const end = (f: 0 | 1) => arcPoint(f, rtl)
  const { gone, rest } = arcRound(arc.now, arc.night ? MOON_GAP : 0, rtl)
  // its light ends at the crescent's too: the round end of a 9 wide stroke is 4.5 more
  const glow = arc.night ? arcRound(arc.now, MOON_GAP + 4.5, rtl).gone : null
  // a mark the crescent stands on is under it, not in its opening
  const clear = (f: number) => {
    const p = arcPoint(f, rtl)
    return !arc.night || Math.hypot(p.x - now.x, p.y - now.y) >= 13
  }
  return (
    <div className={`ik-arc${arc.night ? ' is-night' : ''}`} aria-hidden="true" data-testid="ik-arc" data-night={arc.night ? '' : undefined} data-now={arc.now.toFixed(4)}>
      <div className="ik-arc-box">
        <svg viewBox={`0 0 ${g.w} ${g.h}`} focusable="false">
          {!bare && <path className="ik-arc-line" d={`M6 ${g.cy}H${g.w - 6}`} />}
          {rest && <path className="ik-arc-rest" d={arcPath(rest[0], rest[1], rtl)} />}
          {glow && <path className="ik-arc-glow" d={arcPath(glow[0], glow[1], rtl)} />}
          {gone && <path className="ik-arc-gone" d={arcPath(gone[0], gone[1], rtl)} />}
          {arc.marks.filter((m) => clear(m.f)).map((m) => {
            const p = arcPoint(m.f, rtl)
            return <circle key={m.key} className={m.past ? 'ik-arc-dot is-past' : 'ik-arc-dot'} cx={p.x} cy={p.y} r="3.2" data-mark={m.key} />
          })}
          {clear(0) && <circle className="ik-arc-dot is-past" cx={end(0).x} cy={end(0).y} r="3.6" />}
          {clear(1) && <circle className="ik-arc-dot is-end" cx={end(1).x} cy={end(1).y} r="3.6" />}
          <circle className="ik-arc-halo" cx={now.x} cy={now.y} r={arc.night ? 16 : 15} />
          {arc.night ? <path className="ik-arc-now" d={CRESCENT} transform={`translate(${now.x.toFixed(2)} ${now.y.toFixed(2)})`} /> : <circle className="ik-arc-now" cx={now.x} cy={now.y} r="7.5" />}
        </svg>
        {at && !bare && (
          <span className={`ik-arc-name is-next${at.under ? ' is-under' : ''}`} style={{ left: pct(at.x), top: pct(at.y) }}>
            {nameOf(mark.key)}
          </span>
        )}
      </div>
      {!bare && (
        <div className="ik-arc-ends">
          <span>{nameOf(arc.from)}</span>
          <span className={arc.to === next ? 'is-next' : undefined}>{nameOf(arc.to)}</span>
        </div>
      )}
    </div>
  )
}
