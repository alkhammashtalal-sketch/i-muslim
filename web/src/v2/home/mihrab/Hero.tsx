// The hero of «السماء في المحراب» (add-on 0072-add255 §2.1–2.5; board HomeFinal2, gen7 crest_svg 'dawn' swapped, gen5
// merged_sky2 and sunpath2): the header over the lapis, the quiet lobed arch (gen7: Arch(215, 316, 176, 134, 600, 6, 10)),
// the sun on the left and the moon on the right with the gilded lattice round the lit one, the live sky inside the arch
// (time-of-day colour, slow clouds, three ridges), the date block, and the sun path from Fajr to Isha in order B.
// Drawn at the board's 430 × 600 and scaled as a whole to the screen's width; lowered under the safe area so «مسلم»
// sits at least 8 pt below its top inset (the Dynamic Island never covers it).
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import GEO from './geometry.gen.json'
import { Arch, ArchP, G, G2, GD, GL, LAP, bandD, cartoucheD, crescentD, lattice, starPts, sunRays, type LatticeShape } from './geo'
import { BOX, KINDS, THEMES, U0, U1, alt, clearOfSun, labelWidth, labelsOf, pathOf, prayerU, sunOf, uOf, xy, type Box, type SkyKey, type Times } from './sunpath'
import type { PrayerKey } from './geo'
import { moonLit, moonPath } from '../../occasions-art/model'
import { hideStars } from './stars'

export const HB = 600
/** The room above the hero mirrored on the home (mihrab.css, talal-1216 §2), in the hero's units: more than the most the
 *  safe area leaves above it (--mh-extra / --s: about 16 on a 13 mini, 19 on a 17 Pro Max). */
export const ROOM = 40
const APEX = 134
const ARCH = new Arch(215, 316, 176, APEX, HB, 6, 10)
const CUSPED = ARCH.cuspedD()
const ARCH_LINE = ARCH.cuspedD(false)
/** The thin companion, a lobed arch of its own six units out: the old one, the smooth arch moved out, was cut four times by the
 *  lobes (the council, 24 December). */
const ARCH_INNER = new Arch(215, 316, 182, APEX - 8, HB, 6, 10).cuspedD(false)
const SPANDREL = `M0 0 L430 0 L430 ${HB} L0 ${HB} Z ${CUSPED}`
const SUN_C = [44, 166] as const
const MOON_C = [386, 166] as const
const STAR_Y = APEX - 20
const RAYS = sunRays(SUN_C[0], SUN_C[1], 14)
const CRESCENT = crescentD(MOON_C[0], MOON_C[1], 19, false)
const SPARKLES: [number, number, number][] = [
  [372, 212, 2.6], [394, 224, 2], [408, 206, 2.2], [382, 244, 1.6], [404, 250, 1.5],
  [26, 212, 2.6], [48, 224, 2], [62, 206, 2.2], [34, 246, 1.6], [56, 252, 1.5],
]

/** gen3.geo_pattern's tile, as children of a <pattern> 26 wide. `dy`: how far down it begins, so a band cuts it between its rows of
 *  stars (two whole rows; cut through them, what is between the stars was left to be read, a row of crosses: the art critic's survey,
 *  24 December). */
export function Lattice({ id, line, fill, sw, s = 26, dy = 0 }: { id: string; line: string; fill: string; sw: number; s?: number; dy?: number }) {
  const shapes: LatticeShape[] = useMemo(() => lattice(s), [s])
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={s} height={s} patternTransform={dy ? `translate(0 ${dy})` : undefined}>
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

/** The painting's lapis over a box: its seamless tile (public/art/lapis3x.webp, 1152 px) at 384, 3 px a point, as the
 *  style sheets lay it (all-pages-1224 §2; the 1121 × 253 picture stretched over the hero before it was about 7 times its
 *  size). Under the tiles their own mean colour, so an edge between two at a scaled size shows no hairline. */
const TILE = 384
const LapisTiles = ({ w, h }: { w: number; h: number }) => (
  <>
    <rect width={w} height={h} fill="#192e55" />
    {Array.from({ length: Math.ceil(h / TILE) }, (_, r) =>
      Array.from({ length: Math.ceil(w / TILE) }, (_, c) => <image key={`${r}.${c}`} href="/art/lapis3x.webp" x={c * TILE} y={r * TILE} width={TILE} height={TILE} />),
    )}
  </>
)

/** The lapis texture as an SVG pattern (gen3.lapis_pattern: the painting's lapis, the app's own file). */
export const LapisPattern = ({ id, w, h }: { id: string; w: number; h: number }) => (
  <pattern id={id} patternUnits="userSpaceOnUse" width={w} height={h}>
    <LapisTiles w={w} h={h} />
  </pattern>
)

/** The hero's foot on a short screen (the council, 24 December, item 13): `cut` units less between the horizon and the belt,
 *  so what stands under the belt comes over the app's bar; everything above the horizon where it was. The hills and their haze
 *  come up with the foot, and the path under the horizon keeps as much of its depth as leaves Fajr's and Isha's names whole
 *  between the horizon and the belt, six units clear of it (sunpath.ts labelsOf). */
export const heroFoot = (cut: number): Box => (cut > 0 ? { ...BOX, dip: Math.max(0, Math.min(1, (76 - cut) / 33)) } : BOX)

/** The sky inside the arch (gen5.merged_sky2 at HB 600): the gradient, the stars, the warm glow, three drifting clouds,
 *  the soft lapis veil behind the text, the three ridges and the haze into the paper. */
function Sky({ sky, times, now, cut }: { sky: SkyKey; times: Times; now: Date; cut: number }) {
  const T = THEMES[sky]
  const u = uOf(times, now)
  const [sx, sy] = xy(u, heroFoot(cut))
  const [gx, gy] = sky === 'dusk' ? [xy(prayerU(times, 'maghrib'))[0], BOX.hy + 10] : [sx, sy]
  const r = T.ridges
  const id = useId().replace(/:/g, '')
  const stars = T.stars ? (GEO.stars as Record<string, number[][]>)[T.stars] : []
  const cf = T.cfilter ? { filter: T.cfilter } : undefined
  return (
    <div className="mh-sky" aria-hidden="true" style={{ background: `linear-gradient(180deg,${T.sky})` }}>
      {stars.length > 0 && (
        <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs mh-stars">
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
        <g transform={cut ? `translate(0 ${-cut})` : undefined}>
          <path d={GEO.ridges[0]} fill={`url(#${id}a)`} opacity=".85" />
          <path d={GEO.ridges[1]} fill={`url(#${id}b)`} opacity=".8" />
          <path d={GEO.ridges[2]} fill={`url(#${id}c)`} opacity=".75" />
          <rect x="0" y={HB - 40} width="430" height="40" fill={`url(#${id}h)`} />
        </g>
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

/** The halo of the names on the path: soft shades in the sky's own halo colour, as round the date and the city (the council's
 *  second round, item 4), in the place of an outline 3.4 wide, which read as a sticker's. White letters over the pale horizon of
 *  dawn and dusk take a deeper one: with the soft one they were 1.8 to 3.4:1 there, by what stands at the letters' edges. */
type Halo = { shades: readonly number[]; color: string }
const soft = (color: string): Halo => ({ shades: [1.6, 1.6, 5], color })
const deep = (color: string): Halo => ({ shades: [2, 2, 4, 4, 4, 4, 8], color })
const HALO: Record<SkyKey, Halo> = {
  fajr: deep('rgba(10,20,50,.95)'),
  dusk: deep('rgba(20,15,45,.95)'),
  noon: soft(THEMES.noon.halo),
  maghrib: soft(THEMES.maghrib.halo),
  night: soft(THEMES.night.halo),
}
const shadowOf = ({ shades, color }: Halo) => shades.map((r) => `0 0 ${r}px ${color}`).join(', ')

/** WebKit (the iPhone, the iPad, Safari) draws the shadow of a word in an SVG by the phone's own pixels, a third as wide where a
 *  point has three, and of several shades only the last: «العشاء» over the dusk stood there at 1.5 to 1 (the iPhone's pictures of
 *  25 December 2026). There the same shades are a filter's, on a copy of the word that stands under it. */
const WEBKIT = typeof CSS !== 'undefined' && !!CSS.supports?.('font', '-apple-system-body')
function Shades({ id, halo: { shades, color } }: { id: string; halo: Halo }) {
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number)
  return (
    <filter id={id} x="-25%" y="-80%" width="150%" height="260%" colorInterpolationFilters="sRGB">
      {[...new Set(shades)].map((x) => (
        <Fragment key={x}>
          <feGaussianBlur in="SourceAlpha" stdDeviation={x / 2} />
          <feColorMatrix values={`0 0 0 0 ${r / 255} 0 0 0 0 ${g / 255} 0 0 0 0 ${b / 255} 0 0 0 ${a} 0`} result={`s${x * 10}`} />
        </Fragment>
      ))}
      <feMerge>
        {shades.map((x, i) => (
          <feMergeNode key={i} in={`s${x * 10}`} />
        ))}
      </feMerge>
    </filter>
  )
}

/** The sun path (gen5.sunpath2 with labels, ltr: order B in every language). `names` and `times` are the language's. */
function SunPath({ sky, times, now, next, names, at, cut }: { sky: SkyKey; times: Times; now: Date; next: PrayerKey | null; names: Record<PrayerKey, string>; at: Record<PrayerKey, string>; cut: number }) {
  const T = THEMES[sky]
  const night = sky === 'night'
  const id = useId().replace(/:/g, '')
  const nowU = uOf(times, now)
  const b = useMemo(() => heroFoot(cut), [cut])
  const full = useMemo(() => pathOf(U0, U1, b), [b])
  const done = nowU > U0 ? pathOf(U0, Math.min(nowU, U1), b) : null
  const sun = night ? null : sunOf(times, now, b)
  const sunR = sun?.kind === 'dim' ? 8 * 0.75 : sky === 'noon' ? 7 : 8
  const type = (l: { next: boolean }) => (l.next ? { weight: 700, size: 13 } : { weight: 600, size: 12 })
  const labels = clearOfSun(labelsOf(times, nowU, next, night, b), sun, sunR, (l) => labelWidth(`${names[l.k]} ${at[l.k]}`, type(l).weight, type(l).size))
  return (
    <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs mh-path" aria-hidden="true" style={{ overflow: 'visible', direction: 'ltr' }} data-testid="mihrab-sunpath" data-u={nowU.toFixed(3)}>
      <defs>
        <radialGradient id={`${id}sg`}>
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset=".22" stopColor="#ffdc9c" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffb867" stopOpacity="0" />
        </radialGradient>
        {WEBKIT && <Shades id={`${id}hl`} halo={HALO[sky]} />}
      </defs>
      <line x1={BOX.x0} y1={BOX.hy} x2={BOX.x1} y2={BOX.hy} stroke={T.hz} strokeWidth="1" />
      <path d={full.d} fill="none" stroke={T.fut} strokeWidth="1.3" strokeDasharray="2.5 4.5" strokeLinecap="round" />
      {done && <path className="mh-done" d={done.d} fill="none" stroke={T.past} strokeWidth="2" strokeLinecap="round" style={{ strokeDasharray: Math.round(done.length), ['--L' as string]: Math.round(done.length) }} />}
      {KINDS.map((k) => {
        const [x, y] = xy(prayerU(times, k), b)
        return (
          <g key={k} data-prayer={k}>
            {k === next && <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={k === 'isha' || k === 'fajr' ? 7 : 5.2} fill="none" stroke="#ffd98f" strokeWidth="1.8" />}
            {k === 'isha' ? <Crescent x={x} y={y} s={1.15} color={T.dot} /> : k === 'fajr' ? <polygon points={starPts(x, y, 5.2)} fill={T.dot} /> : k !== next ? <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.8" fill={T.dot} /> : null}
          </g>
        )
      })}
      {/* the sun under the prayers' names, as in the other looks (decision 411/5): its glow never washes a letter */}
      {sun?.kind === 'dim' && <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={sunR.toFixed(1)} fill="#ffd9a0" opacity=".6" data-testid="mihrab-sun" data-sun="dim" />}
      {sun?.kind === 'sun' && (
        <g className="mh-sun" data-testid="mihrab-sun" data-sun="lit">
          <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={sky === 'noon' ? 24 : 34} fill={`url(#${id}sg)`} />
          <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={sunR} fill="#fff7e2" />
        </g>
      )}
      {labels.map((l) => {
        const word = { x: l.x.toFixed(1), y: l.y.toFixed(1), textAnchor: l.anchor, fontFamily: 'var(--mh-plex)', fontWeight: type(l).weight, fontSize: type(l).size }
        return (
          <Fragment key={l.k}>
            {WEBKIT && (
              <text {...word} filter={`url(#${id}hl)`} data-halo={l.k}>
                {names[l.k]} {at[l.k]}
              </text>
            )}
            <text {...word} fill={l.next ? T.hi : T.lab} style={WEBKIT ? undefined : { textShadow: shadowOf(HALO[sky]) }} data-label={l.k}>
              {names[l.k]} {at[l.k]}
            </text>
          </Fragment>
        )
      })}
    </svg>
  )
}

/** The mihrab's shape (add-on 0072-add255 §3, «شكل المحراب»): the quiet lobed arch (the default, gen7), the iwan and
 *  the decorated frame (gen6 'iwan' and 'band', boards PremiumMergedIwan and PremiumMerged3). gen6 draws its arches in
 *  the older 556-high hero; here they stand in the approved 600-high hero under the header exactly as gen7 moved the
 *  lobed arch from gen6 to gen7 (apex +60, springing +54: Arch(215, 262, …, 74) → Arch(215, 316, …, 134)), so the
 *  star, the date and the path keep their places in all three. */
export type ArchKind = 'lobed' | 'iwan' | 'band'
/** The header's ornament (add255 §3, «زينة الرأس», board Crest, gen7.crest_svg): «فجر ذهبي» (the default), «مثل
 *  الأيقونة» and «تاج المخطوطة»; the sun on the left and the moon on the right in all three (§2.3, fixed);
 *  the crescent as in the app icon, bulge on the left and open to the right toward the screen edge, never flipped toward
 *  the centre (gen7 crescent_emblem flip=False, Talal 26 Nov 21:20). */
export type CrestKind = 'dawn' | 'icon' | 'crown'

const IWAN = new ArchP(215, 300 + 54, 178, 70 + 60, HB)
const BAND = new ArchP(215, 300 + 54, 172, 76 + 60, HB)
const SHAPES: Record<ArchKind, { spandrel: string; line: string }> = {
  lobed: { spandrel: SPANDREL, line: ARCH_LINE },
  iwan: { spandrel: `M0 0 L430 0 L430 ${HB} L0 ${HB} Z ${IWAN.edgeD()}`, line: IWAN.edgeD(false) },
  band: { spandrel: `M0 0 L430 0 L430 ${HB} L0 ${HB} Z ${BAND.edgeD()}`, line: BAND.edgeD(false) },
}
const IWAN_SHADOW = IWAN.offsetD(9)
const IWAN_INNER = IWAN.offsetD(6)
const BAND_RING = bandD(BAND, 0, 15)
const BAND_O15 = BAND.offsetD(15)
const BAND_O19 = BAND.offsetD(19)
/** gen7 'icon': the gold scattered in the spandrels: round grains (24 December, round 2, item 2), no more four-pointed sparkles. */
const ICON_SPARKLES: [number, number, number][] = [
  [22, 124, 2.6], [96, 138, 2.4], [30, 232, 2.2], [60, 268, 2], [408, 124, 2.6], [334, 138, 2.4], [402, 232, 2.2], [372, 268, 2], [150, 112, 2.2], [280, 112, 2.2],
]
/** gen7 'crown': the title's cartouche and the two medallions (the sun's on the left, the moon's on the right). */
const CROWN = { x: 215 - 75, y: 50, w: 150, h: 48, sun: [42, 168] as const, moon: [388, 168] as const, R: 23 }
const CROWN_RAYS = sunRays(CROWN.sun[0], CROWN.sun[1], 8.5)
const CROWN_CRESCENT = crescentD(CROWN.moon[0], CROWN.moon[1], 12.5, false)

/** gen7.medallion: a lapis disc in a gold ring with a ring of 20 pearls. */
const Medallion = ({ cx, cy, R }: { cx: number; cy: number; R: number }) => (
  <>
    <circle cx={cx} cy={cy} r={R + 9} fill="none" stroke={G2} strokeWidth=".6" />
    {Array.from({ length: 20 }, (_, i) => (
      <circle key={i} cx={(cx + (R + 5) * Math.cos((2 * Math.PI * i) / 20)).toFixed(2)} cy={(cy + (R + 5) * Math.sin((2 * Math.PI * i) / 20)).toFixed(2)} r="1.2" fill={GL} />
    ))}
    <circle cx={cx} cy={cy} r={R} fill="#0f2250" stroke={G} strokeWidth="1.8" />
    <circle cx={cx} cy={cy} r={R - 3.5} fill="none" stroke={G2} strokeWidth=".6" />
  </>
)

/** The frame over the sky (gen7.crest_svg, swapped; gen6.hero_svg for the iwan and the band): the lapis spandrels with
 *  their lattice, the arch's gold line and its companions, the one glint, then the header's ornament. */
function Frame({ day, arch = 'lobed', crest = 'dawn', occ }: { day: boolean; arch?: ArchKind; crest?: CrestKind; occ?: HeroOccasion }) {
  // on an Eid the sun is lit whatever the hour; in Ramadan the moon stands as it is on that day (islamic-art-1224.md)
  const sunLit = day || (import.meta.env.VITE_OCC_LANTERNS === 'on' && !!occ?.eid)
  const moonDay = import.meta.env.VITE_OCC_LANTERNS === 'on' ? occ?.moonDay : undefined
  const id = useId().replace(/:/g, '')
  const [sx, sy] = SUN_C
  const [mx, my] = MOON_C
  const { spandrel, line } = SHAPES[arch]
  return (
    <svg width="430" height={HB} viewBox={`0 0 430 ${HB}`} className="mh-abs mh-frame" aria-hidden="true" data-arch={arch} data-crest={crest}>
      <defs>
        <LapisPattern id={`${id}l`} w={430} h={HB} />
        {arch === 'band' ? (
          <Lattice id={`${id}g`} line="rgba(240,213,143,.85)" fill="rgba(240,213,143,.12)" sw={0.55} s={15} />
        ) : (
          <Lattice id={`${id}g`} line={arch === 'iwan' ? 'rgba(226,194,124,.34)' : 'rgba(226,194,124,.30)'} fill={arch === 'iwan' ? 'rgba(226,194,124,.04)' : 'rgba(226,194,124,.035)'} sw={0.6} />
        )}
        {crest === 'dawn' && <Lattice id={`${id}gb`} line="#f6dc94" fill="rgba(246,220,148,.10)" sw={0.8} />}
        <linearGradient id={`${id}p`} x1="0" x2="1">
          <stop offset="0" stopColor={GD} />
          <stop offset=".3" stopColor={GL} />
          <stop offset=".5" stopColor="#fff0c4" />
          <stop offset=".7" stopColor={GL} />
          <stop offset="1" stopColor={GD} />
        </linearGradient>
        {arch === 'iwan' && (
          <filter id={`${id}sh`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        )}
        {arch === 'band' && (
          <linearGradient id={`${id}sh`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgba(8,18,48,.0)" />
            <stop offset="1" stopColor="rgba(8,18,48,.35)" />
          </linearGradient>
        )}
        {crest === 'dawn' && (
          <>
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
          </>
        )}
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
      <path d={spandrel} fill={`url(#${id}l)`} fillRule="evenodd" />
      {arch === 'band' && <path d={spandrel} fill={`url(#${id}sh)`} fillRule="evenodd" />}
      {arch !== 'band' && <path d={spandrel} fill={`url(#${id}g)`} fillRule="evenodd" />}
      {arch === 'lobed' && (
        <>
          <path d={line} fill="none" stroke={`url(#${id}p)`} strokeWidth="2" />
          <path d={ARCH_INNER} fill="none" stroke={G2} strokeWidth=".6" opacity=".85" />
        </>
      )}
      {arch === 'iwan' && (
        <>
          <path d={IWAN_SHADOW} fill="none" stroke="rgba(3,10,30,.45)" strokeWidth="16" filter={`url(#${id}sh)`} />
          <path d={IWAN_INNER} fill="none" stroke={G2} strokeWidth=".7" opacity=".9" />
          <path d={line} fill="none" stroke={`url(#${id}p)`} strokeWidth="2.2" />
        </>
      )}
      {arch === 'band' && (
        <>
          <path d={BAND_RING} fill="#14295e" />
          <path d={BAND_RING} fill={`url(#${id}g)`} />
          <path d={BAND_O15} fill="none" stroke={G} strokeWidth="1.1" />
          <path d={BAND_O19} fill="none" stroke={G2} strokeWidth=".5" opacity=".8" />
          <path d={line} fill="none" stroke={`url(#${id}p)`} strokeWidth="2" />
        </>
      )}
      <path className="mh-glint" d={line} fill="none" stroke="#fff6da" strokeWidth={arch === 'iwan' ? 2.6 : 2.4} strokeLinecap="round" />
      {crest === 'dawn' && <path d={spandrel} fill={`url(#${id}gb)`} fillRule="evenodd" mask={`url(#${id}mk)`} />}
      {crest === 'crown' && (
        <>
          <path d={cartoucheD(CROWN.x, CROWN.y, CROWN.w, CROWN.h)} fill="#f6ecd2" stroke={G} strokeWidth="1.6" />
          <path d={cartoucheD(CROWN.x + 4, CROWN.y + 4, CROWN.w - 8, CROWN.h - 8)} fill="none" stroke={G2} strokeWidth=".6" />
          <line x1="215" y1={CROWN.y + CROWN.h} x2="215" y2={STAR_Y - 9} stroke={G} strokeWidth="1" />
        </>
      )}
      <polygon points={starPts(215, STAR_Y, 8)} fill={GL} stroke={GD} strokeWidth=".6" />
      {crest === 'crown' ? (
        <>
          <Medallion cx={CROWN.sun[0]} cy={CROWN.sun[1]} R={CROWN.R} />
          <g opacity={sunLit ? 1 : 0.55} data-testid="mihrab-sun-emblem" data-lit={sunLit ? '1' : '0'}>
            {CROWN_RAYS.map((r, i) => (
              <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} stroke={GL} strokeWidth={r.w} strokeLinecap="round" />
            ))}
            <circle cx={CROWN.sun[0]} cy={CROWN.sun[1]} r={8.5} fill={`url(#${id}su)`} stroke={GD} strokeWidth=".8" />
            <circle cx={CROWN.sun[0]} cy={CROWN.sun[1]} r={(8.5 * 0.72).toFixed(2)} fill="none" stroke={GD} strokeWidth=".5" opacity=".7" />
          </g>
          <Medallion cx={CROWN.moon[0]} cy={CROWN.moon[1]} R={CROWN.R} />
          <g opacity={day ? 0.55 : 1} data-testid="mihrab-moon-emblem" data-lit={day ? '0' : '1'}>
            {import.meta.env.VITE_OCC_LANTERNS === 'on' && moonDay ? <MoonPhase day={moonDay} cx={CROWN.moon[0]} cy={CROWN.moon[1]} r={13.5} night={!day} /> : <path d={CROWN_CRESCENT} fill={`url(#${id}mn)`} stroke={GD} strokeWidth=".7" />}
          </g>
        </>
      ) : (
        <>
          {/* the one not lit is seen through: under it its own shape in the lapis, so the lattice does not show in it */}
          {!sunLit && (
            <g data-testid="mihrab-sun-ground">
              {RAYS.map((r, i) => (
                <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} stroke={LAP} strokeWidth={r.w} strokeLinecap="round" />
              ))}
              <circle cx={sx} cy={sy} r={14} fill={LAP} stroke={LAP} strokeWidth=".8" />
            </g>
          )}
          {day &&
            (import.meta.env.VITE_OCC_LANTERNS === 'on' && moonDay ? (
              <circle cx={mx} cy={my} r={21.8} fill={LAP} data-testid="mihrab-moon-ground" />
            ) : (
              <path d={CRESCENT} fill={LAP} stroke={LAP} strokeWidth=".7" data-testid="mihrab-moon-ground" />
            ))}
          <g opacity={sunLit ? 1 : 0.55} data-testid="mihrab-sun-emblem" data-lit={sunLit ? '1' : '0'}>
            {crest === 'dawn' && sunLit && <circle cx={sx} cy={sy} r={(14 * 4.2).toFixed(1)} fill={`url(#${id}sug)`} style={{ mixBlendMode: 'screen' }} />}
            {RAYS.map((r, i) => (
              <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} stroke={GL} strokeWidth={r.w} strokeLinecap="round" />
            ))}
            <circle cx={sx} cy={sy} r={14} fill={`url(#${id}su)`} stroke={GD} strokeWidth=".8" />
            <circle cx={sx} cy={sy} r={(14 * 0.72).toFixed(2)} fill="none" stroke={GD} strokeWidth=".5" opacity=".7" />
          </g>
          <g opacity={import.meta.env.VITE_OCC_LANTERNS === 'on' && moonDay && day ? 0.92 : day ? 0.55 : 1} data-testid="mihrab-moon-emblem" data-lit={day ? '0' : '1'}>
            {crest === 'dawn' && !day && <circle cx={mx} cy={my} r={(19 * 3.8).toFixed(1)} fill={`url(#${id}mng)`} style={{ mixBlendMode: 'screen' }} />}
            {import.meta.env.VITE_OCC_LANTERNS === 'on' && moonDay ? <MoonPhase day={moonDay} cx={MOON_C[0]} cy={MOON_C[1]} r={20.4} night={!day} /> : <path d={CRESCENT} fill={`url(#${id}mn)`} stroke={GD} strokeWidth=".7" />}
          </g>
        </>
      )}
      {crest === 'dawn' &&
        SPARKLES.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={(r * 0.42).toFixed(2)} fill="#fff1c8" opacity=".95" />)}
      {crest === 'icon' &&
        ICON_SPARKLES.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={(r * 0.42).toFixed(2)} fill={GL} opacity=".85" />)}
      {/* the room above the hero on the home (talal-1216 §2, mihrab.css): the frame's top strip, ROOM high, mirrored at
          its top edge. There the frame is the spandrel alone over the whole width (the arch's apex is lower, at 130 or
          more): the lapis (the picture itself, as the pattern lays it from 0 0) and the lattice. Clipped by a clip path,
          which bounds what the engine counts of it (a nested svg's viewport did not: 10 MB more layers on a 13 mini),
          and drawn in the hero's own layer; no <use> copy of the whole frame (its patterns and the crest's mask drawn
          twice for a strip that shows only these two) */}
      <clipPath id={`${id}rc`}>
        <rect width="430" height={ROOM} />
      </clipPath>
      <g className="mh-room" transform="scale(1 -1)" clipPath={`url(#${id}rc)`}>
        <LapisTiles w={430} h={ROOM} />
        {arch !== 'band' && <rect width="430" height={ROOM} fill={`url(#${id}g)`} />}
      </g>
    </svg>
  )
}

/** What an occasion changes in the frame's two emblems (none: the frame as it is). */
export type HeroOccasion = { eid: boolean; moonDay?: number }

/** The moon in Ramadan as it is on the day (the board's disc: its lapis dark part in a gold ring, the lit part gold). */
function MoonPhase({ day, cx, cy, r, night }: { day: number; cx: number; cy: number; r: number; night: boolean }) {
  return (
    <g data-testid="mihrab-moon-phase" data-day={day} data-moon={moonLit(day).toFixed(2)}>
      <circle cx={cx} cy={cy} r={r + 0.9} fill="#1b2a54" stroke={G} strokeWidth="1" />
      <path d={moonPath(day, cx, cy, r)} fill={night ? '#f3d68c' : '#cdae72'} />
    </g>
  )
}

/** The arch's own line by its kind, for what hangs from it (occasions-art/). */
export const archLine = (arch: ArchKind) => SHAPES[arch].line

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
export function Hero({ data, header, date, still, arch = 'lobed', crest = 'dawn', occ, hang, cut = 0 }: { data: HeroData; header: ReactNode; date: ReactNode; still: boolean; arch?: ArchKind; crest?: CrestKind; occ?: HeroOccasion; hang?: (scene: RefObject<HTMLDivElement | null>) => ReactNode; cut?: number }) {
  const box = useRef<HTMLDivElement>(null)
  // the motion of the board (the glint once, the path's drawing and the sun's coming) only on the first open of the home
  useEffect(() => {
    const el = box.current
    if (!el) return
    const t = window.setTimeout(() => el.classList.add('is-drawn'), 4200)
    return () => window.clearTimeout(t)
  }, [])
  // no star beside a letter (hideStars): with each drawing of the hero, and once its faces are in
  useLayoutEffect(() => (box.current ? hideStars(box.current, '.mh-stars circle') : undefined))
  useEffect(() => {
    let on = true
    void document.fonts?.ready?.then(() => on && box.current && hideStars(box.current, '.mh-stars circle'))
    return () => void (on = false)
  }, [])
  return (
    <div ref={box} className={`mh-hero-in${still ? ' is-still' : ''}`} data-sky={data.sky} data-phase={data.day ? 'day' : 'night'} data-testid="mihrab-hero" data-arch={arch} data-crest={crest}>
      <Sky sky={data.sky} times={data.times} now={data.now} cut={cut} />
      <SunPath sky={data.sky} times={data.times} now={data.now} next={data.next} names={data.names} at={data.at} cut={cut} />
      <Frame day={data.day} arch={arch} crest={crest} occ={occ} />
      {hang?.(box)}
      {header}
      {date}
    </div>
  )
}

export { alt }
