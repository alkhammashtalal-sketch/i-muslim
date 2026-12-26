// The face of «القبلة» in «حبر»: the richer dial of the approved board (all-pages-1224/screens/qibla.png, 24 December 2026; the
// council's third round, 11), read only in a build with VITE_THEME_INK=on and VITE_POLISH_QIBLA=on, and only when the reader's style
// is «حبر». It draws and nothing else: the bearing, the heading, the turn (daily/qibla.ts turnBy), the facing and the light tap are the
// page's (QiblaPremium.tsx), and the ornate style keeps its own face (QiblaDial.tsx). Its parts:
//   1 a ring of lapis between two gold lines, with dots and eight-pointed stars in it, and the four sides' letters;
//   2 inside it the lapis with the degrees' ticks and a few small stars, and gold rays from a shamsa: gold beads, white flowers of
//     five petals on lapis, a heart of paper;
//   3 in the heart the degrees («٢٤٤°» from north before the compass runs, then the turn) and under them «من الشمال», «لليمين» or
//     «لليسار», where the language's words are short enough for it: they are said again in the line under the dial;
//   4 a gold arrow to the app's own drawing of the Kaaba (KaabaArt, not drawn here), and the turn as an arc from the top to it;
//   5 facing: the heart in gold with ✓ and «القبلة», and light round the ring; no place yet: no Kaaba, no arrow, no arc.
// What turns with the phone: the ring's dots and stars, the ticks, the small stars, the rays and the shamsa. The letters go round with it
// and stay upright, and so does the Kaaba; the heart and its words are still. The mark covers nothing: no ray, tick or star is drawn
// under it. One point of the drawing is one point of a phone 390 wide.
import { memo, useId, useLayoutEffect, useState, type ReactNode } from 'react'
import { turnBy } from '../../daily/qibla'
import { langMeta, useI18n } from '../../i18n'
import { KaabaArt } from '../../v2/daily/Qibla'
import { fill, num } from '../../v2/daily/format'
import { TODAY } from '../../v2/daily/strings-today'
import { afterFonts, canvas, lettersOf } from '../../v2/ink-centre'
import { QIBLA_PREMIUM_TEXT } from '../../v2/polish/qibla/strings-qibla-premium'

const rad = (d: number) => (d * Math.PI) / 180
const f = (n: number) => n.toFixed(2)
/** A place on the dial, its middle at 0, by its distance and its angle from the top. */
const pol = (r: number, a: number): [number, number] => [r * Math.sin(rad(a)), -r * Math.cos(rad(a))]
/** Degrees between two directions, 0 to 180. */
const apart = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180)

/* From the middle out. */
const HEART = 41
const FLOWERS = 48.8
const BEADS = 58.5
const RAYS = [92, 84, 74]
const KAABA = 105
const SKY = 131
const BAND = 146
const RIM = 162
/** The mark's room on each side of the qibla, in degrees, for what turns under it. */
const CLEAR = 9

const PLEX = "'IBM Plex Sans Arabic', system-ui, sans-serif"
/** The number: where the digits are ٠١٢ or ۰۱۲ in the display face, as every large number of the style, as tall as Plex's elsewhere. */
const NUMBER = { rtl: { size: 30, weight: 600, face: `'Markazi Text', ${PLEX}` }, ltr: { size: 22, weight: 700, face: PLEX } }
/** «°», two fifths of a number as tall as that in Plex, and raised to its top. */
const DEGREE = 9
const LABEL = 13

/** A star of the sky: eight points, all as long (V2_UI_SPEC.md, rule 9: never four). So small, the two squares of the headings' star
 *  are a grain and no star, so these are sharper. */
const star = (x: number, y: number, r: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const [dx, dy] = pol(i % 2 ? r * 0.55 : r, i * 22.5)
    return `${f(x + dx)},${f(y + dy)}`
  }).join(' ')
/** The small stars of the lapis, between the rays' ends and the turn's arc and between it and the ticks: angle, distance, size. */
const STARS: [number, number, number][] = [[19, 113.5, 3.3], [43, 97.5, 2.4], [70, 113.5, 2.8], [98, 97.5, 2.4], [128, 113.5, 3.3], [157, 97.5, 2.4], [173, 113.5, 2.4], [196, 97.5, 2.6], [221, 113.5, 2.6], [248, 113.5, 3.3], [283, 97.5, 2.4], [308, 113.5, 2.8], [334, 97.5, 2.4], [352, 113.5, 2.4]]

const Defs = memo(function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f0d58f" />
        <stop offset="0.45" stopColor="#c9a04e" />
        <stop offset="0.7" stopColor="#a77f33" />
        <stop offset="1" stopColor="#e2c27c" />
      </linearGradient>
      <radialGradient id={`${id}sky`} cx="0.5" cy="0.45" r="0.6">
        <stop offset="0" stopColor="#24509e" />
        <stop offset="0.7" stopColor="#1a4085" />
        <stop offset="1" stopColor="#113066" />
      </radialGradient>
      <radialGradient id={`${id}paper`} cx="0.45" cy="0.4" r="0.7">
        <stop offset="0" stopColor="#f8f1e1" />
        <stop offset="1" stopColor="#e9ddc0" />
      </radialGradient>
      <radialGradient id={`${id}facing`} cx="0.5" cy="0.38" r="0.65">
        <stop offset="0" stopColor="#fbe7ae" />
        <stop offset="1" stopColor="#d4ab52" />
      </radialGradient>
      <clipPath id={`${id}in`}>
        <circle r={SKY} />
      </clipPath>
      <filter id={`${id}light`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
    </defs>
  )
})

/** The ring's gold and lapis, and the lapis inside it with the stone's own grain (the app's ground): still. */
const Ground = memo(function Ground({ id }: { id: string }) {
  const gold = `url(#${id}gold)`
  return (
    <>
      <circle r={RIM} fill={gold} />
      <circle r={RIM - 0.6} fill="none" stroke="#5a4214" strokeWidth="0.8" />
      <circle r={RIM - 4} fill="#13306b" stroke="#5a4214" strokeWidth="0.7" />
      <circle r={SKY + 3} fill={gold} stroke="#5a4214" strokeWidth="0.7" />
      <circle r={SKY + 1.6} fill="none" stroke="#5a4214" strokeWidth="0.6" />
      <circle r={SKY} fill={`url(#${id}sky)`} />
      <image href="/art/lapis3x.webp" x={-SKY} y={-SKY} width={2 * SKY} height={2 * SKY} clipPath={`url(#${id}in)`} opacity="0.35" />
      <circle r={SKY} fill="none" stroke="#5a4214" strokeWidth="0.7" />
    </>
  )
})

/** What turns with the phone, under the letters and the mark. `clear`: the qibla, under whose mark nothing is drawn. */
const Turning = memo(function Turning({ id, clear }: { id: string; clear: number | null }) {
  const gold = `url(#${id}gold)`
  const free = (a: number, by = CLEAR) => clear == null || apart(a, clear) > by
  return (
    <>
      {Array.from({ length: 60 }, (_, i) => i * 6)
        .filter((a) => a % 90 !== 0)
        .map((a) => {
          const [x, y] = pol(BAND, a)
          return a % 30 === 0 ? <polygon key={a} points={star(x, y, 5)} fill={gold} /> : <circle key={a} cx={f(x)} cy={f(y)} r="1.15" fill="#d9b66c" />
        })}
      {Array.from({ length: 72 }, (_, i) => i * 5).map((a) => {
        const big = a % 30 === 0
        const [x1, y1] = pol(SKY - 3, a)
        const [x2, y2] = pol(SKY - (big ? 10.5 : 7), a)
        return <line key={a} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke="#d9b66c" strokeWidth={big ? 1.6 : 0.8} opacity={big ? 1 : 0.6} strokeLinecap="round" />
      })}
      {STARS.filter(([a]) => free(a, 13)).map(([a, r, size]) => {
        const [x, y] = pol(r, a)
        return <polygon key={a} points={star(x, y, size)} fill="#e2c27c" />
      })}
      {Array.from({ length: 48 }, (_, i) => i * 7.5)
        .filter((a) => free(a))
        .map((a) => {
          const kind = a % 30 === 0 ? 0 : a % 15 === 0 ? 1 : 2
          const [x1, y1] = pol(BEADS, a)
          const [x2, y2] = pol(RAYS[kind], a)
          return (
            <g key={a}>
              <line x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke="#d6b062" strokeWidth={kind === 2 ? 0.7 : 1.1} opacity={kind === 2 ? 0.6 : 0.95} />
              {kind === 0 && <circle cx={f(x2)} cy={f(y2)} r="1.6" fill="#e2c27c" />}
            </g>
          )
        })}
      <circle r={BEADS - 1.5} fill={gold} />
      {Array.from({ length: 24 }, (_, i) => {
        const [x, y] = pol(BEADS, i * 15)
        return <circle key={i} cx={f(x)} cy={f(y)} r="5.2" fill={gold} />
      })}
      <circle r={BEADS - 4} fill="#13306b" stroke="#6f531c" strokeWidth="0.6" />
      {Array.from({ length: 12 }, (_, i) => {
        const [x, y] = pol(FLOWERS, i * 30 + 15)
        return (
          <g key={i}>
            {Array.from({ length: 5 }, (_, k) => {
              const [dx, dy] = pol(2.5, k * 72)
              return <circle key={k} cx={f(x + dx)} cy={f(y + dy)} r="2.1" fill="#f3ead6" />
            })}
            <circle cx={f(x)} cy={f(y)} r="1.35" fill="#c99a3e" />
          </g>
        )
      })}
      <circle r={HEART + 2.6} fill={gold} />
    </>
  )
})

/** From the shamsa's beads to the Kaaba's own circle, pointing up. */
const ARROW = 'M0 -57 C6 -63 6.5 -69 2.4 -73.6 L2 -78 L8 -80.4 L0 -89.4 L-8 -80.4 L-2 -78 L-2.4 -73.6 C-6.5 -69 -6 -63 0 -57Z'
const Arrow = memo(function Arrow({ id }: { id: string }) {
  return (
    <>
      <path d={ARROW} fill={`url(#${id}gold)`} stroke="#5a4214" strokeWidth="0.6" strokeLinejoin="round" />
      <circle cy="-66.4" r="2.4" fill="#13306b" stroke="#f1d391" strokeWidth="0.8" />
    </>
  )
})

/** A text's ink about the middle of its line: how far right of it, how far over its baseline, how wide, how tall. */
type Ink = { x: number; y: number; w: number; h: number }
/** Read once for each word (the heading comes many times a second), at four times its size, for the measure is in whole points. */
const READ = new Map<string, Ink>()
const FINE = 4
function inkOf(text: string, size: number, weight: number, face: string, rtl: boolean): Ink {
  const key = `${weight} ${size} ${face} ${rtl} ${text}`
  const had = READ.get(key)
  if (had) return had
  const g = canvas()
  if (!g) return { x: 0, y: size * 0.35, w: text.length * size * 0.5, h: size * 0.7 }
  const font = `${weight} ${size * FINE}px ${face}`
  g.font = font
  g.direction = rtl ? 'rtl' : 'ltr'
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const m = g.measureText(text)
  const k = lettersOf(text, font, rtl ? 'rtl' : 'ltr', m, size * FINE)
  const ink = { x: (k.right - k.left - m.width) / 2 / FINE, y: (k.ascent - k.descent) / 2 / FINE, w: (k.right + k.left) / FINE, h: (k.ascent + k.descent) / FINE }
  READ.set(key, ink)
  return ink
}

export default function DialInk({ bearing, heading, live, aligned }: { bearing: number | null; heading: number; live: boolean; aligned: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  const id = `qi${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const rtl = langMeta(lang).dir === 'rtl'
  // the words are measured once their faces are in, before the first picture where they are in already, and again when one comes
  const [seen, see] = useState(0)
  useLayoutEffect(() => {
    let alive = true
    const again = () => {
      if (!alive) return
      READ.clear()
      see((n) => n + 1)
    }
    afterFonts(again)
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => {
      alive = false
      document.fonts?.removeEventListener?.('loadingdone', again)
    }
  }, [])
  const ink = (text: string, size: number, weight: number, face = PLEX): Ink => (seen ? inkOf(text, size, weight, face, rtl) : { x: 0, y: size * 0.35, w: 0, h: size * 0.7 })

  const ghost = bearing == null
  const h = live ? heading : 0
  // the qibla's angle on the screen, from the top
  const t = ghost ? 0 : turnBy(h, bearing)
  const deg = ghost ? '' : num(Math.round(bearing), lang)
  const [kx, ky] = pol(KAABA, t)
  const arc = ghost || !live || aligned || Math.abs(t) <= 1 ? null : `M0 ${-KAABA} A${KAABA} ${KAABA} 0 0 ${t > 0 ? 1 : 0} ${f(kx)} ${f(ky)}`
  const sides: [number, string][] = [[0, s.compass.n], [90, s.compass.e], [180, s.compass.s], [270, s.compass.w]]

  /** A text with the middle of its ink at a place. */
  const word = (text: string, size: number, weight: number, x: number, y: number, fill: string, face = PLEX, more?: ReactNode) => {
    const i = ink(text, size, weight, face)
    return (
      <text x={f(x - i.x)} y={f(y + i.y)} textAnchor="middle" fontFamily={face} fontWeight={weight} fontSize={size} fill={fill}>
        {text}
        {more}
      </text>
    )
  }
  const heart = () => {
    const n = live ? num(Math.abs(Math.round(t)), lang) : deg
    const label = live ? (t > 0 ? P.sideRight : P.sideLeft) : s.fromNorthShort
    const face = NUMBER[rtl ? 'rtl' : 'ltr']
    const [a, b] = [ink(n, face.size, face.weight, face.face), ink(label, LABEL, 500)]
    const gap = 6
    const half = (a.h + gap + b.h) / 2
    // its lower corners inside the paper; longer words than that are left to the line under the dial
    const fits = Math.hypot(b.w / 2, half) <= HEART - 3
    return (
      <g data-testid="qd-centre">
        <circle r={HEART} fill={`url(#${id}paper)`} stroke="#6f531c" strokeWidth="0.5" />
        {word(n, face.size, face.weight, 0, fits ? a.h / 2 - half : 0, '#1b3466', face.face, (
          <tspan fontFamily={PLEX} fontSize={DEGREE} dy="-8" fill="#7e6230">
            °
          </tspan>
        ))}
        {fits && word(label, LABEL, 500, 0, half - b.h / 2, '#6b5a45')}
      </g>
    )
  }
  return (
    <svg
      className={`dt-compass qd qdi${aligned ? ' is-ok' : ''}${ghost ? ' is-ghost' : ''}`}
      width="336"
      height="348"
      viewBox="-168 -181 336 348"
      role="img"
      aria-label={ghost ? s.compassLabel : `${s.compassLabel}: ${fill(s.fromNorth, { d: deg })}`}
      data-testid="qp-dial-v4"
      data-turn={ghost ? undefined : Math.round(t)}
    >
      <Defs id={id} />
      <path className="qb-top" d="M-7.5 -179H7.5L0 -166.5Z" />
      {aligned && <circle className="qd-glow" r={RIM} fill="none" stroke="#f0cd78" strokeWidth="6" filter={`url(#${id}light)`} opacity=".9" />}
      <Ground id={id} />
      <g transform={`rotate(${f(-h)})`} data-testid="qd-ring">
        <Turning id={id} clear={bearing} />
      </g>
      {sides.map(([a, side]) => {
        const [x, y] = pol(BAND, a - h)
        return <g key={a}>{word(side, 17, 700, x, y, a === 0 ? '#f1d391' : '#f3ead6')}</g>
      })}
      {!ghost && (
        <>
          {arc && <path className="qd-arc" d={arc} fill="none" stroke="#f0cd78" strokeWidth="5" strokeLinecap="round" data-testid="qd-arc" />}
          <g transform={`rotate(${f(t)})`}>
            <Arrow id={id} />
          </g>
          <g transform={`translate(${f(kx)} ${f(ky)}) scale(1.06)`} data-testid="qd-kaaba">
            <KaabaArt id={id} />
          </g>
        </>
      )}
      {ghost ? (
        <circle r={HEART} fill={`url(#${id}paper)`} />
      ) : aligned ? (
        <g data-testid="qd-ok">
          <circle r={HEART} fill={`url(#${id}facing)`} stroke="#6f531c" strokeWidth="0.5" />
          <path d="M-12.5 -8.5l8 8 16.5 -17.5" fill="none" stroke="#1b3466" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
          {word(s.qiblaTitle, 15, 700, 0, 15.5, '#1b3466')}
        </g>
      ) : (
        heart()
      )}
    </svg>
  )
}
