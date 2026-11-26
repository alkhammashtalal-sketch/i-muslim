// The hero of «السماء في المحراب» (add-on 0072-add255 §2.1–2.5; board HomeFinal2, gen7 crest_svg 'dawn' swapped, gen5
// merged_sky2 and sunpath2): the header over the lapis, the quiet lobed arch (gen7: Arch(215, 316, 176, 134, 600, 6, 10)),
// the sun on the left and the moon on the right with the gilded lattice round the lit one, the live sky inside the arch
// (time-of-day colour, slow clouds, three ridges), the date block, and the sun path from Fajr to Isha in order B.
// Drawn at the board's 430 × 600 and scaled as a whole to the screen's width; lowered under the safe area so «مسلم»
// sits at least 8 pt below its top inset (the Dynamic Island never covers it).
import { useEffect, useId, useMemo, useRef, type ReactNode } from 'react'
import GEO from './geometry.gen.json'
import { Arch, G2, GD, GL, crescentD, lattice, sparklePts, starPts, sunRays, type LatticeShape } from './geo'
import { BOX, KINDS, THEMES, U0, U1, alt, labelsOf, pathOf, prayerU, sunOf, uOf, xy, type SkyKey, type Times } from './sunpath'
import type { PrayerKey } from './geo'

export const HB = 600
const APEX = 134
const ARCH = new Arch(215, 316, 176, APEX, HB, 6, 10)
const CUSPED = ARCH.cuspedD()
const ARCH_LINE = ARCH.cuspedD(false)
const ARCH_INNER = ARCH.offsetD(ARCH.depth + 6)
const SPANDREL = `M0 0 L430 0 L430 ${HB} L0 ${HB} Z ${CUSPED}`
const SUN_C = [44, 166] as const
const MOON_C = [386, 166] as const
const STAR_Y = APEX - 20
const RAYS = sunRays(SUN_C[0], SUN_C[1], 14)
const CRESCENT = crescentD(MOON_C[0], MOON_C[1], 19, true)
const SPARKLES: [number, number, number][] = [
  [372, 212, 2.6], [394, 224, 2], [408, 206, 2.2], [382, 244, 1.6], [404, 250, 1.5],
  [26, 212, 2.6], [48, 224, 2], [62, 206, 2.2], [34, 246, 1.6], [56, 252, 1.5],
]

/** gen3.geo_pattern's tile, as children of a <pattern> 26 wide. */
export function Lattice({ id, line, fill, sw, s = 26 }: { id: string; line: string; fill: string; sw: number; s?: number }) {
  const shapes: LatticeShape[] = useMemo(() => lattice(s), [s])
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={s} height={s}>
      {shapes.map((x, i) =>
        x.kind === 'star' ? (
          <polygon key={i} points={x.points} fill={fill} stroke={line} strokeWidth={sw} />
        ) : x.kind === 'cross' ? (
          <polygon key={i} points={x.points} fill={line} opacity=".55" />
        ) : (
          <circle key={i} cx={x.cx} cy={x.cy} r={x.r} fill={line} />
        ),
      )}
    </pattern>
  )
}

/** The lapis texture as an SVG pattern (gen3.lapis_pattern: the painting's lapis, the app's own file). */
export const LapisPattern = ({ id, w, h }: { id: string; w: number; h: number }) => (
  <pattern id={id} patternUnits="userSpaceOnUse" width={w} height={h}>
    <image href="/art/sky-lapis.png" width={w} height={h} preserveAspectRatio="xMidYMid slice" />
  </pattern>
)

/** The sky inside the arch (gen5.merged_sky2 at HB 600): the gradient, the stars, the warm glow, three drifting clouds,
 *  the soft lapis veil behind the text, the three ridges and the haze into the paper. */
function Sky({ sky, times, now }: { sky: SkyKey; times: Times; now: Date }) {
  const T = THEMES[sky]
  const u = uOf(times, now)
  const [sx, sy] = xy(u)
  const [gx, gy] = sky === 'dusk' ? [xy(prayerU(times, 'maghrib'))[0], BOX.hy + 10] : [sx, sy]
  const r = T.ridges
  const id = useId().replace(/:/g, '')
  const stars = T.stars ? (GEO.stars as Record<string, number[][]>)[T.stars] : []
  const cf = T.cfilter ? { filter: T.cfilter } : undefined
  return (
    <div className="mh-sky" aria-hidden="true" style={{ background: `linear-gradient(180deg,${T.sky})` }}>
      {stars.length > 0 && (
        <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs">
          {stars.map(([x, y, rr, o], i) => (
            <circle key={i} cx={x} cy={y} r={rr} fill="#fff" opacity={o} />
          ))}
        </svg>
      )}
      <div className="mh-glow" style={{ left: Math.round(gx - 240), top: Math.round(gy - 240), background: `radial-gradient(closest-side,${T.glow},rgba(255,196,120,0))` }} />
      <div className="mh-cloud mh-dr3" style={{ left: -150, top: -110 }}>
        <img src="/sky/cloud-alto.webp" alt="" style={{ width: 660, opacity: +(0.28 * T.clouds).toFixed(2), ...cf }} draggable={false} />
      </div>
      <div className="mh-cloud mh-dr1" style={{ left: 90, top: 40 }}>
        <img src="/sky/cloud-wisp.webp" alt="" style={{ width: 560, opacity: +(0.36 * T.clouds).toFixed(2), transform: 'scaleX(-1)', ...cf }} draggable={false} />
      </div>
      <div className="mh-cloud mh-dr2" style={{ left: -250, top: 250 }}>
        <img src="/sky/cloud-wisp.webp" alt="" style={{ width: 760, opacity: +(0.55 * T.clouds).toFixed(2), filter: T.cfilter || 'sepia(.35) saturate(1.5) hue-rotate(-12deg) brightness(1.04)' }} draggable={false} />
      </div>
      <div className="mh-veil" />
      <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs">
        <defs>
          <linearGradient id={`${id}a`} x1="0" x2="1">
            <stop offset="0" stopColor={r[0]} />
            <stop offset=".5" stopColor={r[1]} />
            <stop offset="1" stopColor={r[2]} />
          </linearGradient>
          <linearGradient id={`${id}b`} x1="0" x2="1">
            <stop offset="0" stopColor={r[3]} />
            <stop offset=".5" stopColor={r[4]} />
            <stop offset="1" stopColor={r[5]} />
          </linearGradient>
          <linearGradient id={`${id}c`} x1="0" x2="1">
            <stop offset="0" stopColor={r[6]} />
            <stop offset=".5" stopColor={r[7]} />
            <stop offset="1" stopColor={r[8]} />
          </linearGradient>
          <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={T.haze} stopOpacity="0" />
            <stop offset="1" stopColor={T.haze} stopOpacity=".9" />
          </linearGradient>
        </defs>
        <path d={GEO.ridges[0]} fill={`url(#${id}a)`} opacity=".85" />
        <path d={GEO.ridges[1]} fill={`url(#${id}b)`} opacity=".8" />
        <path d={GEO.ridges[2]} fill={`url(#${id}c)`} opacity=".75" />
        <rect x="0" y={HB - 40} width="430" height="40" fill={`url(#${id}h)`} />
      </svg>
    </div>
  )
}

/** gen5.crescent: the small Isha crescent on the path. */
const Crescent = ({ x, y, s, color }: { x: number; y: number; s: number; color: string }) => (
  <g transform={`translate(${(x - 5 * s).toFixed(1)} ${(y - 5 * s).toFixed(1)}) scale(${s})`}>
    <path d="M6.2 .6a4.6 4.6 0 1 0 3.4 7.8A3.7 3.7 0 0 1 6.2 .6z" fill={color} />
  </g>
)

/** The sun path (gen5.sunpath2 with labels, ltr: order B in every language). `names` and `times` are the language's. */
function SunPath({ sky, times, now, next, names, at }: { sky: SkyKey; times: Times; now: Date; next: PrayerKey | null; names: Record<PrayerKey, string>; at: Record<PrayerKey, string> }) {
  const T = THEMES[sky]
  const night = sky === 'night'
  const id = useId().replace(/:/g, '')
  const nowU = uOf(times, now)
  const full = useMemo(() => pathOf(U0, U1), [])
  const done = nowU > U0 ? pathOf(U0, Math.min(nowU, U1)) : null
  const sun = night ? null : sunOf(times, now)
  const labels = labelsOf(times, nowU, next, night)
  return (
    <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs mh-path" aria-hidden="true" style={{ overflow: 'visible', direction: 'ltr' }} data-testid="mihrab-sunpath" data-u={nowU.toFixed(3)}>
      <defs>
        <radialGradient id={`${id}sg`}>
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset=".22" stopColor="#ffdc9c" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffb867" stopOpacity="0" />
        </radialGradient>
      </defs>
      <line x1={BOX.x0} y1={BOX.hy} x2={BOX.x1} y2={BOX.hy} stroke={T.hz} strokeWidth="1" />
      <path d={full.d} fill="none" stroke={T.fut} strokeWidth="1.3" strokeDasharray="2.5 4.5" strokeLinecap="round" />
      {done && <path className="mh-done" d={done.d} fill="none" stroke={T.past} strokeWidth="2" strokeLinecap="round" style={{ strokeDasharray: Math.round(done.length), ['--L' as string]: Math.round(done.length) }} />}
      {KINDS.map((k) => {
        const [x, y] = xy(prayerU(times, k))
        return (
          <g key={k} data-prayer={k}>
            {k === next && <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={k === 'isha' || k === 'fajr' ? 7 : 5.2} fill="none" stroke="#ffd98f" strokeWidth="1.8" />}
            {k === 'isha' ? <Crescent x={x} y={y} s={1.15} color={T.dot} /> : k === 'fajr' ? <polygon points={sparklePts(x, y, 5.2, 0.28)} fill={T.dot} /> : k !== next ? <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.8" fill={T.dot} /> : null}
          </g>
        )
      })}
      {labels.map((l) => (
        <text key={l.k} x={l.x.toFixed(1)} y={l.y.toFixed(1)} textAnchor={l.anchor} fontFamily="var(--mh-plex)" fontWeight={l.next ? 700 : 600} fontSize={l.next ? 13 : 12} fill={l.next ? T.hi : T.lab} stroke={T.halo} strokeWidth="3.4" paintOrder="stroke" data-label={l.k}>
          {names[l.k]} {at[l.k]}
        </text>
      ))}
      {sun?.kind === 'dim' && <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={(8 * 0.75).toFixed(1)} fill="#ffd9a0" opacity=".6" data-testid="mihrab-sun" data-sun="dim" />}
      {sun?.kind === 'sun' && (
        <g className="mh-sun" data-testid="mihrab-sun" data-sun="lit">
          <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={sky === 'noon' ? 24 : 34} fill={`url(#${id}sg)`} />
          <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={sky === 'noon' ? 7 : 8} fill="#fff7e2" />
        </g>
      )}
    </svg>
  )
}

/** The frame over the sky (gen7.crest_svg 'dawn', swapped): the lapis spandrels with the faint lattice, the gilded
 *  lattice round the lit one, the arch's gold line, its hairline, the one glint, the star, the sun and the moon. */
function Frame({ day }: { day: boolean }) {
  const id = useId().replace(/:/g, '')
  const [sx, sy] = SUN_C
  const [mx, my] = MOON_C
  return (
    <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs" aria-hidden="true">
      <defs>
        <LapisPattern id={`${id}l`} w={430} h={HB} />
        <Lattice id={`${id}g`} line="rgba(226,194,124,.30)" fill="rgba(226,194,124,.035)" sw={0.6} />
        <Lattice id={`${id}gb`} line="#f6dc94" fill="rgba(246,220,148,.10)" sw={0.8} />
        <linearGradient id={`${id}p`} x1="0" x2="1">
          <stop offset="0" stopColor={GD} />
          <stop offset=".3" stopColor={GL} />
          <stop offset=".5" stopColor="#fff0c4" />
          <stop offset=".7" stopColor={GL} />
          <stop offset="1" stopColor={GD} />
        </linearGradient>
        <radialGradient id={`${id}ms`} gradientUnits="userSpaceOnUse" cx={sx} cy={sy} r={day ? 170 : 90}>
          <stop offset="0" stopColor="#fff" stopOpacity={day ? 1 : 0.5} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}mm`} gradientUnits="userSpaceOnUse" cx={mx} cy={my} r={day ? 110 : 170}>
          <stop offset="0" stopColor="#fff" stopOpacity={day ? 0.45 : 1} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}mk`}>
          <rect width="430" height={HB} fill="#000" />
          <rect width="430" height={HB} fill={`url(#${id}ms)`} />
          <rect width="430" height={HB} fill={`url(#${id}mm)`} />
        </mask>
        <radialGradient id={`${id}su`} cx=".42" cy=".38" r=".7">
          <stop offset="0" stopColor="#fff2c8" />
          <stop offset=".55" stopColor="#e8c77e" />
          <stop offset="1" stopColor="#b8913f" />
        </radialGradient>
        <radialGradient id={`${id}sug`}>
          <stop offset="0" stopColor="#c88a30" stopOpacity=".55" />
          <stop offset="1" stopColor="#c88a30" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}mn`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0c4" />
          <stop offset=".6" stopColor="#e2c27c" />
          <stop offset="1" stopColor="#a8812f" />
        </linearGradient>
        <radialGradient id={`${id}mng`}>
          <stop offset="0" stopColor="#a89060" stopOpacity=".5" />
          <stop offset="1" stopColor="#a89060" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={SPANDREL} fill={`url(#${id}l)`} fillRule="evenodd" />
      <path d={SPANDREL} fill={`url(#${id}g)`} fillRule="evenodd" />
      <path d={ARCH_LINE} fill="none" stroke={`url(#${id}p)`} strokeWidth="2" />
      <path d={ARCH_INNER} fill="none" stroke={G2} strokeWidth=".6" opacity=".85" />
      <path className="mh-glint" d={ARCH_LINE} fill="none" stroke="#fff6da" strokeWidth="2.4" strokeLinecap="round" />
      <path d={SPANDREL} fill={`url(#${id}gb)`} fillRule="evenodd" mask={`url(#${id}mk)`} />
      <polygon points={starPts(215, STAR_Y, 8)} fill={GL} stroke={GD} strokeWidth=".6" />
      <g opacity={day ? 1 : 0.55} data-testid="mihrab-sun-emblem" data-lit={day ? '1' : '0'}>
        {day && <circle cx={sx} cy={sy} r={(14 * 4.2).toFixed(1)} fill={`url(#${id}sug)`} style={{ mixBlendMode: 'screen' }} />}
        {RAYS.map((r, i) => (
          <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} stroke={GL} strokeWidth={r.w} strokeLinecap="round" />
        ))}
        <circle cx={sx} cy={sy} r={14} fill={`url(#${id}su)`} stroke={GD} strokeWidth=".8" />
        <circle cx={sx} cy={sy} r={(14 * 0.72).toFixed(2)} fill="none" stroke={GD} strokeWidth=".5" opacity=".7" />
      </g>
      <g opacity={day ? 0.55 : 1} data-testid="mihrab-moon-emblem" data-lit={day ? '0' : '1'}>
        {!day && <circle cx={mx} cy={my} r={(19 * 3.8).toFixed(1)} fill={`url(#${id}mng)`} style={{ mixBlendMode: 'screen' }} />}
        <path d={CRESCENT} fill={`url(#${id}mn)`} stroke={GD} strokeWidth=".7" />
      </g>
      {SPARKLES.map(([x, y, r], i) => (
        <polygon key={i} points={sparklePts(x, y, r)} fill="#fff1c8" opacity=".95" />
      ))}
    </svg>
  )
}

export type HeroData = {
  sky: SkyKey
  day: boolean
  times: Times
  now: Date
  next: PrayerKey | null
  names: Record<PrayerKey, string>
  at: Record<PrayerKey, string>
}

/** The hero at the board's size, scaled to the width by its parent (MihrabHome sets --s). */
export function Hero({ data, header, date, still }: { data: HeroData; header: ReactNode; date: ReactNode; still: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  // the motion of the board (the glint once, the path's drawing and the sun's coming) only on the first open of the home
  useEffect(() => {
    const el = box.current
    if (!el) return
    const t = window.setTimeout(() => el.classList.add('is-drawn'), 4200)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div ref={box} className={`mh-hero-in${still ? ' is-still' : ''}`} data-sky={data.sky} data-phase={data.day ? 'day' : 'night'} data-testid="mihrab-hero">
      <Sky sky={data.sky} times={data.times} now={data.now} />
      <SunPath sky={data.sky} times={data.times} now={data.now} next={data.next} names={data.names} at={data.at} />
      <Frame day={data.day} />
      {header}
      {date}
    </div>
  )
}

export { alt }
