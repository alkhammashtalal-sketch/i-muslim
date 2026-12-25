// The new compass face (relay/w1/topics/qibla-premium.md, addendum 15 Dec 02:05; approved by Talal 01:39), behind
// VITE_POLISH_QIBLA with the premium screen: the board's compass2 (design-audit/qibla/compass2.py, one SVG, viewBox
// 0 0 360 372) with its very values, in React. The October dial (v2/daily/Qibla.tsx Compass, DialArt) stays, chosen
// back with VITE_QIBLA_DIAL=october (QiblaPremium.tsx); every rule of daily/qibla.ts, the heading and the light tap
// are untouched: this draws only.
//   1 the ring: lapis in a radial gradient, a gold rim 2.4 and a thin line inside; ticks every 5°, every 30° longer and
//     gold, turning with the phone (rotate(−heading));
//   2 the letters and numbers always upright: their place turns, never the glyph; north gold, the others cream, Amiri
//     21; the numbers every 30° small;
//   3 a faint geometric star (two squares and a circle) at about 0.2, turning with the ring;
//   4 the fixed gold triangle at the top: where the phone points;
//   5 the qibla on the ring: the app's own KaabaArt (no new drawing), a faint dashed line to it from the middle;
//   6 the turn: a gold arc 7 wide on radius 158 from the triangle to the Kaaba, the way of turnBy; gone on facing;
//   7 the middle: a paper disc with |turnBy| («٣٠°», Plex 40 bold) and «لليمين» or «لليسار»; facing (|turn| < 5), a
//     glowing gold disc with a lapis ✓ and «القبلة», and a gold glow round the ring;
//   8 no place: the dial faint (its parent), no Kaaba and no arc;
//   10 «تقليل الحركة»: no glow fading in (qibla-premium.css), the arc follows without a transition.
// Before the compass runs (no reading yet) the ring stands north up, the Kaaba on the bearing and the middle the
// bearing «٢٤٤° من الشمال», as the October dial's middle.
import { memo, useId } from 'react'
import { turnBy } from '../../../daily/qibla'
import { useI18n } from '../../../i18n'
import { KaabaArt } from '../../daily/Qibla'
import { fill, num } from '../../daily/format'
import { TODAY } from '../../daily/strings-today'
import { useInk } from '../../in-style'
import { QIBLA_PREMIUM_TEXT } from './strings-qibla-premium'

const C = 180
/** The centre disc's words raised to the middle of the disc by their ink (CLAUDE.md §8; the review of 15 Dec measured
 *  both groups about 9 units low): the degrees and the side while turning, ✓ and «القبلة» on facing. */
const UP_TURN = 9
const UP_OK = 9
const rad = (d: number) => (d * Math.PI) / 180
const pol = (r: number, a: number): [number, number] => [C + r * Math.sin(rad(a)), C - r * Math.cos(rad(a))]
const f = (n: number) => n.toFixed(2)
/** «حبر» (the review of 25 Dec): the mark covers nothing. Within so many degrees of it a number of the ring is not drawn, and a
 *  side's letter stands this far from the middle, inside the mark. */
const UNDER = 14
const LETTER_IN = 110
const PLEX = 'IBM Plex Sans Arabic'
const AMIRI = 'Amiri Arabic, Amiri, serif'

/** The ticks and the star: drawn once, turned as a whole. */
const Ring = memo(function Ring() {
  const ticks = []
  for (let a = 0; a < 360; a += 5) {
    const big = a % 30 === 0
    const [x1, y1] = pol(166, a)
    const [x2, y2] = pol(166 - (big ? 13 : 7), a)
    ticks.push(<line key={a} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke={big ? '#e9c877' : '#cdbf9e'} strokeOpacity={big ? 1 : 0.55} strokeWidth={big ? 1.8 : 0.9} />)
  }
  const sq = (r: number, ang: number) =>
    [0, 1, 2, 3]
      .map((k) => pol(r, ang + k * 90))
      .map(([x, y]) => `${f(x)},${f(y)}`)
      .join(' ')
  return (
    <>
      {ticks}
      <polygon points={sq(104, 0)} fill="none" stroke="#7d97cc" strokeOpacity="0.22" strokeWidth="1.1" />
      <polygon points={sq(104, 45)} fill="none" stroke="#7d97cc" strokeOpacity="0.22" strokeWidth="1.1" />
      <circle cx={C} cy={C} r="104" fill="none" stroke="#7d97cc" strokeOpacity="0.18" />
    </>
  )
})

export function QiblaDial({ bearing, heading, live, aligned }: { bearing: number | null; heading: number; live: boolean; aligned: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  const id = `qd${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const ghost = bearing == null
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const ink = import.meta.env.VITE_THEME_INK === 'on' ? useInk() : false
  const under = (a: number, by = UNDER) => bearing != null && Math.abs(((a - bearing + 540) % 360) - 180) < by
  const h = live ? heading : 0
  // the qibla's angle on the screen, from the top
  const t = ghost ? 0 : turnBy(h, bearing)
  const deg = ghost ? '' : num(Math.round(bearing), lang)
  const labels = s.compass
  const gold = `url(#${id}gold)`
  const [mx, my] = pol(158, t)
  // in «حبر» its line ends before a side's letter that stands in its way
  const [lx, ly] = pol(import.meta.env.VITE_THEME_INK === 'on' && ink && [0, 90, 180, 270].some((a) => under(a, 9)) ? LETTER_IN - 18 : 150, t)
  const arc = (() => {
    if (ghost || !live || aligned || Math.abs(t) <= 1) return null
    const [sx, sy] = pol(158, 0)
    return `M${f(sx)} ${f(sy)} A158 158 0 ${Math.abs(t) > 180 ? 1 : 0} ${t > 0 ? 1 : 0} ${f(mx)} ${f(my)}`
  })()
  return (
    <svg
      className={`dt-compass qd${aligned ? ' dt-compass-aligned is-ok' : ''}${ghost ? ' is-ghost' : ''}`}
      width="360"
      height="372"
      viewBox="0 0 360 372"
      role="img"
      aria-label={ghost ? s.compassLabel : `${s.compassLabel}: ${fill(s.fromNorth, { d: deg })}`}
      data-testid="qp-dial-v4"
      data-turn={ghost ? undefined : Math.round(t)}
    >
      <defs>
        <radialGradient id={`${id}bz`} cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#2a4c8f" />
          <stop offset="1" stopColor="#132a55" />
        </radialGradient>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc95" />
          <stop offset=".5" stopColor="#d9b45c" />
          <stop offset="1" stopColor="#b8903f" />
        </linearGradient>
        <radialGradient id={`${id}pp`} cx="50%" cy="38%" r="65%">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#efe1bf" />
        </radialGradient>
        <radialGradient id={`${id}gg`} cx="50%" cy="38%" r="65%">
          <stop offset="0" stopColor="#fbe7ae" />
          <stop offset="1" stopColor="#d4ab52" />
        </radialGradient>
        <filter id={`${id}gl`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <g transform="translate(0 12)">
        <circle cx={C} cy={C} r="174" fill={`url(#${id}bz)`} />
        {aligned && <circle className="qd-glow" cx={C} cy={C} r="174" fill="none" stroke="#f0cd78" strokeWidth="6" filter={`url(#${id}gl)`} opacity=".9" />}
        <circle cx={C} cy={C} r="174" fill="none" stroke={gold} strokeWidth="2.4" />
        <circle cx={C} cy={C} r="168" fill="none" stroke="#c9a24a" strokeOpacity=".45" strokeWidth=".8" />
        <g transform={`rotate(${f(-h)} ${C} ${C})`} data-testid="qd-ring">
          <Ring />
        </g>
        {Array.from({ length: 12 }, (_, k) => {
          const a = k * 30
          if (import.meta.env.VITE_THEME_INK === 'on' && ink && a % 90 !== 0 && under(a)) return null
          const [x, y] = pol(import.meta.env.VITE_THEME_INK === 'on' && ink && under(a) ? LETTER_IN : 138, a - h)
          if (a % 90 === 0) {
            const lab = a === 0 ? labels.n : a === 90 ? labels.e : a === 180 ? labels.s : labels.w
            return (
              <text key={a} x={f(x)} y={f(y + 7)} textAnchor="middle" fontFamily={AMIRI} fontWeight="700" fontSize="21" fill={a === 0 ? '#f4d27e' : '#efe5cf'}>
                {lab}
              </text>
            )
          }
          return (
            <text key={a} x={f(x)} y={f(y + 4)} textAnchor="middle" fontFamily={PLEX} fontSize="11" fill="#b9b3cc">
              {num(a, lang)}
            </text>
          )
        })}
        {!ghost && (
          <>
            <line x1={C} y1={C} x2={f(lx)} y2={f(ly)} stroke="#e9c877" strokeOpacity=".35" strokeWidth="1.2" strokeDasharray="3 5" />
            {arc && <path className="qd-arc" d={arc} fill="none" stroke="#f0cd78" strokeWidth="7" strokeLinecap="round" opacity=".95" data-testid="qd-arc" />}
            <g transform={`translate(${f(mx)} ${f(my)}) scale(1.17)`} data-testid="qd-kaaba">
              <KaabaArt id={id} />
            </g>
          </>
        )}
        <path d={`M${C - 9} -6 L${C + 9} -6 L${C} 10 z`} fill={gold} stroke="#8a6420" strokeWidth=".6" />
        {ghost ? (
          <circle cx={C} cy={C} r="66" fill={`url(#${id}pp)`} opacity=".9" />
        ) : aligned ? (
          <g data-testid="qd-ok">
            <circle className="qd-glow" cx={C} cy={C} r="70" fill="#f0cd78" opacity=".55" filter={`url(#${id}gl)`} />
            <circle cx={C} cy={C} r="66" fill={`url(#${id}gg)`} stroke="#fff4d6" strokeWidth="2" />
            <circle cx={C} cy={C} r="59" fill="none" stroke="#8a6420" strokeOpacity=".5" />
            <path className="qd-ink" d={`M${C - 17} ${C - 6 - UP_OK} l11 11 l22 -24`} fill="none" stroke="#1b3463" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <text className="qd-ink" x={C} y={C + 36 - UP_OK} textAnchor="middle" fontFamily={AMIRI} fontWeight="700" fontSize="17" fill="#1b3463">
              {s.qiblaTitle}
            </text>
          </g>
        ) : (
          <g data-testid="qd-centre">
            <circle cx={C} cy={C} r="66" fill={`url(#${id}pp)`} stroke={gold} strokeWidth="2.4" />
            <circle cx={C} cy={C} r="59" fill="none" stroke="#c9a24a" strokeOpacity=".6" />
            <text className="qd-ink" x={C} y={C + 10 - UP_TURN} textAnchor="middle" fontFamily={PLEX} fontWeight="700" fontSize="40" fill="#1b3463">
              {live ? num(Math.abs(Math.round(t)), lang) : deg}°
            </text>
            <text className="qd-ink" x={C} y={C + 34 - UP_TURN} textAnchor="middle" fontFamily={PLEX} fontWeight="600" fontSize="14" fill="#7a5718">
              {live ? (t > 0 ? P.sideRight : P.sideLeft) : s.fromNorthShort}
            </text>
          </g>
        )}
      </g>
    </svg>
  )
}
