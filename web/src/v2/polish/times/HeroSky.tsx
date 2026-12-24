// The «الصلاة القادمة» card (relay/w1/topics/times-premium.md, addendum 22:30): the new widget A's sky without its slots
// (widget-manuscript.md (ز); gen_rtl.py hero(), the shots hero-day.png and hero-night.png), drawn here in SVG on the
// board's own 728 × 330 units and scaled to the card's width:
//   - by night the lapis with its slanted haze, the two layers of stars clear of the heading, the gold-leaf crescent
//     (ms-moon) in its wide halo at the end side, and the path dotted from end to end;
//   - by day the sky warming at the horizon, the past solid and softly glowing, the rest dotted, and the gold-leaf sun
//     (ms-sun) in its halo at now;
//   - the next prayer's ring with its glow and its dot; a spark at Fajr, a crescent at Isha, stars between;
//   - the words over it at the start side: «الصلاة القادمة», the prayer's name (39, by night cream to gold), and «the
//     time · بعد …» (15); the path keeps to the lower third, never under them.
// The opening's one motion (motion-premium.md): the sun runs along the path to now once, the gold past growing with it,
// in the tokens' slow duration (200 ms, CLAUDE.md §11); with «تقليل الحركة» it is in its place at once.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MOTION, reduced } from '../../motion/tokens'
import { BOARD, crescentD, keepClear, nightStars, openingAt, pathD, pathPoint, sparkPoints, star8Points, type Box4, type HeroSky as Sky } from './hero-model'
import moon from './art/ms-moon.png'
import sun from './art/ms-sun.png'

/** The card's line: the time, «in …», and what parts the two numbers (arabic-marks.ts countSepOf). */
export type HeroLine = { at: string; until: string; sep: string }
type Props = { sky: Sky; rtl: boolean; label: string; name: string; line: HeroLine; testId?: string }

const ms = (d: Date) => d.getTime()

/** The opening's progress, 0 → 1 once, on the first draw. */
function useOpening(run: boolean): number {
  const [u, setU] = useState(() => (run && !reduced() ? 0 : 1))
  useEffect(() => {
    if (u >= 1) return
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / MOTION.slow)
      setU(k)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
    // once, when the card mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return u
}

/** The words' lines as they stand in this language and at this size, 10 px wider on every side, in the board's units: the
 *  night's stars keep out of them (the council of 24 Dec 2026, item 1; the board's own heading is narrower than «٥:٠٧ ص،
 *  بعد ٧ ساعات و٢٩ دقيقة»). */
function useWords(night: boolean, text: string) {
  const card = useRef<HTMLElement>(null)
  const [lines, setLines] = useState<Box4[]>([])
  useLayoutEffect(() => {
    const el = card.current
    const svg = el?.querySelector('.tp-sky')
    if (!night || !el || !svg) return
    const measure = () => {
      const s = svg.getBoundingClientRect()
      if (!(s.width > 0)) return
      const k = BOARD.w / s.width
      const line = document.createRange()
      setLines(
        [...el.querySelectorAll('.tp-hero-words p')].flatMap((p) => {
          line.selectNodeContents(p)
          return [...line.getClientRects()].map((b): Box4 => [(b.left - s.left - 10) * k, (b.top - s.top - 10) * k, (b.right - s.left + 10) * k, (b.bottom - s.top + 10) * k])
        }),
      )
    }
    measure()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    let alive = true
    void document.fonts?.ready.then(() => alive && measure())
    return () => {
      alive = false
      ro?.disconnect()
    }
  }, [night, text])
  return { card, clear: (o: { x: number; y: number; r: number }) => !lines.some(([a, b, c, d]) => o.x + o.r > a && o.x - o.r < c && o.y + o.r > b && o.y - o.r < d) }
}

export function HeroSky({ sky, rtl, label, name, line, testId = 'times-hero' }: Props) {
  const u = useOpening(!sky.night)
  const { pastTo, sunAt } = openingAt(sky, u)
  const T = sky.path
  const g = BOARD
  const keep = keepClear(rtl)
  const stars = useMemo(() => (sky.night ? nightStars(rtl) : null), [sky.night, rtl])
  const { card, clear } = useWords(sky.night, `${label}${name}${line.at}${line.until}`)
  const five = [T.fajr, T.dhuhr, T.asr, T.maghrib, T.isha].map(ms)
  const dot = sky.night ? '#f4e3b5' : '#fff8e6'
  const ring = '#f1d391'
  const sunP = sunAt != null ? pathPoint(sunAt, T, rtl) : null
  const id = sky.night ? 'n' : 'd'
  return (
    <section ref={card} className={`tp-hero${sky.night ? ' is-night' : ' is-day'}`} data-testid={testId} data-night={sky.night ? '' : undefined} data-next={sky.next} data-open={u < 1 ? '' : undefined}>
      <svg className="tp-sky" viewBox={`0 0 ${g.w} ${g.h}`} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMax meet">
        <defs>
          <radialGradient id={`tp-haze-${id}`} cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#9fb4ff" stopOpacity=".22" />
            <stop offset="1" stopColor="#9fb4ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`tp-mglow-${id}`}>
            <stop offset="0" stopColor="#f4e3b5" stopOpacity=".35" />
            <stop offset="1" stopColor="#f4e3b5" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`tp-mglow2-${id}`}>
            <stop offset="0" stopColor="#fff0c4" stopOpacity=".55" />
            <stop offset=".45" stopColor="#f4e3b5" stopOpacity=".18" />
            <stop offset="1" stopColor="#f4e3b5" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`tp-sglow2-${id}`}>
            <stop offset="0" stopColor="#fff2c0" stopOpacity=".95" />
            <stop offset=".35" stopColor="#ffe29a" stopOpacity=".45" />
            <stop offset="1" stopColor="#ffe29a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`tp-ringglow-${id}`}>
            <stop offset=".55" stopColor="#f1d391" stopOpacity="0" />
            <stop offset=".75" stopColor="#f1d391" stopOpacity=".45" />
            <stop offset="1" stopColor="#f1d391" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`tp-horizon-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity="0" />
            <stop offset="1" stopColor="#ffd9a0" stopOpacity=".38" />
          </linearGradient>
          <filter id={`tp-soft-${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {sky.night && stars ? (
          <>
            <ellipse cx="300" cy="110" rx="330" ry="80" fill={`url(#tp-haze-${id})`} transform="rotate(-12 300 110)" />
            {stars.sparks.filter(clear).map((s, i) => (
              <g key={`s${i}`}>
                <polygon points={sparkPoints(s.x, s.y, s.r)} fill="#f4e3b5" opacity={s.op} />
                {s.r > 5 && <circle cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={(s.r * 2).toFixed(1)} fill={`url(#tp-mglow-${id})`} opacity=".5" />}
              </g>
            ))}
            {stars.dots.filter(clear).map((d, i) => (
              <circle key={`d${i}`} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r={d.r} fill="#fff3d0" opacity={d.op} />
            ))}
            <circle cx={keep.moonAt.x} cy={keep.moonAt.y} r="62" fill={`url(#tp-mglow2-${id})`} />
            <image href={moon} x={keep.moonAt.x - 18} y={keep.moonAt.y - 24} width="38" height="47" data-testid="tp-moon" />
            <line x1="30" y1={g.hz} x2="698" y2={g.hz} stroke="#e8dcbc" strokeWidth="1" opacity=".35" />
            <path d={pathD(five[0], five[4], T, rtl)} fill="none" stroke="rgba(241,211,145,.78)" strokeWidth="2.2" strokeDasharray="2 7" strokeLinecap="round" data-testid="tp-path-future" />
          </>
        ) : (
          <>
            <rect x="0" y={g.hz - 90} width={g.w} height="124" fill={`url(#tp-horizon-${id})`} />
            <line x1="30" y1={g.hz} x2="698" y2={g.hz} stroke="#fff8e6" strokeWidth="1" opacity=".7" />
            <g filter={`url(#tp-soft-${id})`}>
              <path d={pathD(five[0], pastTo!, T, rtl)} fill="none" stroke="#fff3cf" strokeWidth="3" strokeLinecap="round" data-testid="tp-path-past" />
              <path d={pathD(pastTo!, five[4], T, rtl)} fill="none" stroke="rgba(255,248,230,.85)" strokeWidth="2.2" strokeDasharray="2 7" strokeLinecap="round" data-testid="tp-path-future" />
            </g>
          </>
        )}
        {five.map((t, i) => {
          const p = pathPoint(t, T, rtl)
          const x = p.x.toFixed(1)
          const y = p.y.toFixed(1)
          if (i === sky.next)
            return (
              <g key={i} data-testid="tp-ring" data-x={x} data-y={y}>
                <circle cx={x} cy={y} r="20" fill={`url(#tp-ringglow-${id})`} />
                <circle cx={x} cy={y} r="9" fill="rgba(20,40,90,.35)" stroke={ring} strokeWidth="2.4" />
                <circle cx={x} cy={y} r="2.6" fill={ring} />
              </g>
            )
          if (i === 0) return <polygon key={i} points={sparkPoints(p.x, p.y, 8)} fill={dot} />
          if (i === 4) return <path key={i} d={crescentD(p.x, p.y, 7)} fill={dot} />
          return <polygon key={i} points={star8Points(p.x, p.y, 5.5)} fill={dot} />
        })}
        {sunP && (
          <g data-testid="tp-sun" data-x={sunP.x.toFixed(1)} data-y={sunP.y.toFixed(1)}>
            <circle cx={sunP.x.toFixed(1)} cy={sunP.y.toFixed(1)} r="50" fill={`url(#tp-sglow2-${id})`} />
            <image href={sun} x={(sunP.x - 23).toFixed(1)} y={(sunP.y - 23).toFixed(1)} width="46" height="46" />
          </g>
        )}
      </svg>
      <div className="tp-hero-words">
        <p className="tp-hero-label">{label}</p>
        <p className="tp-hero-name" data-testid="times-hero-name">
          {name}
        </p>
        <p className="tp-hero-line" data-testid="times-hero-line">
          {line.at}
          {line.sep}
          {line.until}
        </p>
      </div>
    </section>
  )
}
