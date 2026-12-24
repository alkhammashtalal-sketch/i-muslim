// What «السماء الممتدّة ٢» and «٣» share (add-on 0072-add255 §3, boards PremiumSky2 and PremiumSky3), in their shared
// chunk (arc): the sky behind the whole page (`sky-page2`, `sky-page3`), the hero with the big arc over the three
// ridges (the Fajr-to-Isha path of §2.5 in order B in place of the boards' older four-point arc, rules 1 and 2),
// «اسأل» as the glass bar (`ask-glass-bar`, with its suggested question under it in ٣: `ask-glass-chip`), «يومك»'s tiles
// as glass squircles in their glass panel (`tiles-squircle`), the Name on its lapis panel (`name-lapis-2`) and the cards
// as glass with the paper inside, stacked like pages (`cards-glass-stack`). Sizes and colours are the boards'
// (relay/w1/0072-review-queue/home-final/local/PremiumSky2.local.html and PremiumSky3.local.html). The sky's colour
// follows the time (stage A's THEMES, the sky living once): the boards' day by day, the stage-A states otherwise.
// Motion (٣ only, as its board and the default look): the path draws itself (2.4 s) and the sun comes (1.1 s), the
// clouds drift (90–200 s); none with reduced motion.
import { useId, useMemo, useRef, type ReactNode } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { SUGGESTIONS } from '../../../config/suggestions'
import { cardName } from '../yourday/names'
import type { CardId } from '../yourday/model'
import type { YourDaySkin } from '../sections/context'
import { TODAY } from '../../daily/strings-today'
import { useFit } from '../mihrab/fit'
import { KINDS, THEMES, clearOfSun, labelWidth, labelsOf, pathOf, prayerU, sunOf, U0, U1, uOf, xy, type Box, type SkyKey } from '../mihrab/sunpath'
import { countSepOf } from '../../daily/arabic-marks'
import { starPts } from '../mihrab/geo'
import { Framed } from '../mihrab/MihrabHome'
import type { AskProps, HeroInfo, LookChunk } from '../sections/parts'
import GEO from './arc.gen.json'
import STARS from '../mihrab/geometry.gen.json'
import './arc.css'

export type V = 2 | 3

function Fit({ className, children }: { className: string; children: ReactNode }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`}>
      {children}
    </span>
  )
}

const DAY: Record<V, string> = {
  2: '#1f4a8a 0,#3264a8 160px,#5585c2 300px,#7fa5d4 440px,#a9c0da 560px,#d6dce2 700px,#e6e3dc 1100px,#efe5d2 2000px,#f1dfc2 2800px,#eed0a6 100%',
  3: '#1b3a78 0,#2a5397 110px,#4d77b6 230px,#7f9ccb 330px,#aab3d0 405px,#d4bcc2 470px,#efc7a4 535px,#f6d6b0 590px,#f3e2cb 660px,#efe6d6 1100px,#f1e4cc 2000px,#f0dcbc 2800px,#edd0a6 100%',
}
const LOWER: Record<V, string> = {
  2: '#d6dce2 700px,#e6e3dc 1100px,#efe5d2 2000px,#f1dfc2 2800px,#eed0a6 100%',
  3: '#f3e2cb 660px,#efe6d6 1100px,#f1e4cc 2000px,#f0dcbc 2800px,#edd0a6 100%',
}
const isDay = (sky: SkyKey) => sky === 'noon' || sky === 'maghrib'
/** The page's sky: the board's by day; at other hours the stage-A sky of the hour over the hero, then the board's lower
 *  stops into the sand. */
export const arcGradient = (v: V, sky: SkyKey) => (isDay(sky) ? DAY[v] : `${THEMES[sky].sky},${LOWER[v]}`)

/** The sky behind the page (the boards' .skyall, the clouds down the page, the warm glow at the foot). */
export function ArcBackdrop({ sky, v }: { sky: SkyKey; v: V }) {
  const T = THEMES[sky]
  const day = isDay(sky)
  const f = day ? undefined : T.cfilter || undefined
  const k = day ? 1 : T.clouds
  const stars = T.stars ? (STARS.stars as Record<string, number[][]>)[T.stars] : []
  return (
    <div className={`g2-backdrop is-v${v}`} aria-hidden="true" style={{ background: `linear-gradient(180deg,${arcGradient(v, sky)})` }} data-testid="arc-backdrop" data-sky={sky}>
      {stars.length > 0 && (
        <svg className="g2-stars" width="430" height="556" viewBox="0 0 430 556">
          {stars.map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
          ))}
        </svg>
      )}
      {v === 2 ? (
        <>
          <img className="g2-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 660, left: -140, top: -120, opacity: 0.3 * k, filter: f }} draggable={false} />
          <img className="g2-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 760, left: -250, top: 260, opacity: 0.7 * k, filter: f }} draggable={false} />
          <img className="g2-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 560, left: 90, top: 10, opacity: 0.4 * k, transform: 'scaleX(-1)', filter: f }} draggable={false} />
          <img className="g2-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 700, left: -150, top: 1300, opacity: 0.2 }} draggable={false} />
          <img className="g2-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 720, left: -120, top: 2100, opacity: 0.26, transform: 'scaleX(-1)' }} draggable={false} />
          <div className="g2-veil is-v2" />
        </>
      ) : (
        <>
          {day && <div className="g2-warm" />}
          <div className="g2-dw g2-dr3" style={{ left: -150, top: -130 }}>
            <img src="/sky/cloud-alto.webp" alt="" style={{ width: 680, opacity: 0.28 * k, filter: f }} draggable={false} />
          </div>
          <div className="g2-dw g2-dr1" style={{ left: 80, top: 0 }}>
            <img src="/sky/cloud-wisp.webp" alt="" style={{ width: 580, opacity: 0.38 * k, transform: 'scaleX(-1)', filter: f }} draggable={false} />
          </div>
          <div className="g2-dw g2-dr2" style={{ left: -260, top: 270 }}>
            <img src="/sky/cloud-wisp.webp" alt="" style={{ width: 780, opacity: 0.62 * k, filter: f ?? 'sepia(.35) saturate(1.5) hue-rotate(-12deg) brightness(1.04)' }} draggable={false} />
          </div>
          <div className="g2-dw g2-dr1" style={{ left: 120, top: 430 }}>
            <img src="/sky/cloud-alto.webp" alt="" style={{ width: 520, opacity: 0.3 * k, filter: f ?? 'sepia(.5) saturate(1.6) hue-rotate(-18deg)' }} draggable={false} />
          </div>
          <div className="g2-veil is-v3" />
          <div className="g2-dw g2-dr3" style={{ left: -150, top: 1320 }}>
            <img src="/sky/cloud-alto.webp" alt="" style={{ width: 700, opacity: 0.18 }} draggable={false} />
          </div>
          <div className="g2-dw g2-dr2" style={{ left: -120, top: 2140 }}>
            <img src="/sky/cloud-wisp.webp" alt="" style={{ width: 720, opacity: 0.22, transform: 'scaleX(-1)' }} draggable={false} />
          </div>
        </>
      )}
      <div className="g2-foot-glow" />
    </div>
  )
}

export const ARC_HB: Record<V, number> = { 2: 648, 3: 652 }
/** The arc's box at 430 (the boards' horizon where Maghrib sits, Dhuhr 126.5 above it; from 30 to 400 as their ends). */
const BOX: Record<V, Box> = { 2: { x0: 30, x1: 400, hy: 566.5, ah: 126.5 }, 3: { x0: 30, x1: 400, hy: 536.5, ah: 126.5 } }
/** The boards' ridges' fills (٣: the three gradients of its own). */
const R3 = [
  ['#d6b2a8', '#b7a9be', '#a6abc6'],
  ['#b08f98', '#8f8aa8', '#8189aa'],
  ['#8d6f82', '#6e6c8e', '#626d90'],
]

/** The hero (the header, the date, the arc over the ridges). */
export function ArcHero({ d, v, first = false }: { d: HeroInfo; v: V; first?: boolean }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [d.lang])
  const id = useId().replace(/:/g, '')
  const h = d.header
  const dir = langMeta(d.lang as never).dir
  const H = ARC_HB[v]
  const b = BOX[v]
  const t = d.times
  const tt = TODAY[d.lang as keyof typeof TODAY] ?? TODAY.en
  const full = useMemo(() => pathOf(U0, U1, b), [b])
  const nowU = t ? uOf(t, d.now) : 0
  const done = t && nowU > U0 ? pathOf(U0, Math.min(nowU, U1), b) : null
  const sun = t ? sunOf(t, d.now, b) : null
  const labels = t
    ? clearOfSun(labelsOf(t, nowU, d.next, d.sky === 'night', b), sun, sun?.kind === 'dim' ? 6 : v === 3 ? 9.5 : 8, (l) => labelWidth(`${tt.prayers[l.k]} ${d.at[l.k]}`, 700, 12.5), 12.5, [b.x0 - 20, b.x1 + 20])
    : []
  const top = [d.city, d.weather && d.temp ? `${d.weather} ${d.temp}` : d.weather].filter(Boolean).join(countSepOf(d.lang))
  const ridges = (v === 2 ? GEO.sky2Ridges : GEO.sky3Ridges) as [string, string, number][]
  const ridgeEls = (
    <>
      {v === 3 && (
        <defs>
          {R3.map((c, i) => (
            <linearGradient key={i} id={`${id}r${i}`} x1="0" x2="1">
              <stop offset="0" stopColor={c[0]} />
              <stop offset=".5" stopColor={c[1]} />
              <stop offset="1" stopColor={c[2]} />
            </linearGradient>
          ))}
          <linearGradient id={`${id}hz`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3e2cb" stopOpacity="0" />
            <stop offset=".7" stopColor="#f3e2cb" stopOpacity=".92" />
            <stop offset="1" stopColor="#f3e2cb" />
          </linearGradient>
          <radialGradient id={`${id}rim`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(67 534) scale(230 90)">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity=".75" />
            <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
          </radialGradient>
        </defs>
      )}
      {v === 2 && (
        <defs>
          <linearGradient id={`${id}hz`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e9dcc8" stopOpacity="0" />
            <stop offset="1" stopColor="#cdd6e0" />
          </linearGradient>
        </defs>
      )}
      {v === 3 && isDay(d.sky) && <rect x="0" y="400" width="430" height="260" fill={`url(#${id}rim)`} />}
      {ridges.map(([dd, fillC, o], i) => (
        <path key={i} d={dd} fill={v === 3 ? `url(#${id}r${i})` : fillC} opacity={o} />
      ))}
      <rect x="0" y={v === 3 ? 606 : 590} width="430" height={v === 3 ? 54 : 50} fill={`url(#${id}hz)`} />
    </>
  )
  const dark = (y: number) => v === 3 && y > b.hy - 40 && isDay(d.sky)
  const sunEl = (
    <>
      {sun?.kind === 'sun' && (
        <g className={v === 3 ? 'g2-sun' : undefined} data-testid="mihrab-sun" data-sun="lit">
          <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={v === 3 ? 42 : 34} fill={`url(#${id}sg)`} />
          <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r={v === 3 ? 9.5 : 8} fill="#fff7e2" />
        </g>
      )}
      {sun?.kind === 'dim' && <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r="6" fill="#ffd9a0" opacity=".6" data-testid="mihrab-sun" data-sun="dim" />}
    </>
  )
  const path = t && (
    <svg className="g2-arc" width="430" height={H} viewBox={`0 0 430 ${H}`} aria-hidden="true" style={{ direction: 'ltr' }} data-testid="mihrab-sunpath" data-u={nowU.toFixed(3)}>
      <defs>
        <radialGradient id={`${id}sg`}>
          <stop offset="0" stopColor={v === 3 ? '#fff6dc' : '#fff1cf'} />
          <stop offset={v === 3 ? '.22' : '.25'} stopColor={v === 3 ? '#ffdc9c' : '#ffd58f'} stopOpacity={v === 3 ? 0.9 : 0.85} />
          <stop offset="1" stopColor={v === 3 ? '#ffb867' : '#ffb860'} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={full.d} fill="none" stroke={v === 3 ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.55)'} strokeWidth="1.2" strokeDasharray="3 5" />
      {done && (
        <path className={v === 3 ? 'g2-done' : undefined} d={done.d} fill="none" stroke={v === 3 ? '#ffe7b4' : 'rgba(255,236,190,.95)'} strokeWidth={v === 3 ? 2 : 1.8} strokeLinecap="round" style={v === 3 ? { strokeDasharray: Math.round(done.length), ['--L' as string]: Math.round(done.length) } : undefined} />
      )}
      {KINDS.map((k) => {
        const [x, y] = xy(prayerU(t, k), b)
        const nx = k === d.next
        if (k === 'fajr') return <polygon key={k} points={starPts(x, y, nx ? 6.4 : 5.4)} fill={nx ? '#ffcf8a' : 'rgba(255,255,255,.92)'} stroke="#fff" strokeWidth="1" data-prayer={k} />
        if (k === 'isha')
          return (
            <g key={k} transform={`translate(${(x - 6.5).toFixed(1)} ${(y - 6.5).toFixed(1)}) scale(1.3)`} data-prayer={k}>
              <path d="M6.2 .6a4.6 4.6 0 1 0 3.4 7.8A3.7 3.7 0 0 1 6.2 .6z" fill={nx ? '#ffcf8a' : 'rgba(255,255,255,.92)'} />
            </g>
          )
        return <circle key={k} cx={x.toFixed(1)} cy={y.toFixed(1)} r={nx ? 6.5 : 4.5} fill={nx ? '#ffcf8a' : 'rgba(255,255,255,.9)'} stroke="#fff" strokeWidth="1.5" data-prayer={k} />
      })}
      {/* decision 411/5: the sun under the prayers' names (they are read over its glow, never covered by it); over them
          only in build 34's form (`first`) */}
      {!first && sunEl}
      {labels.map((l) => (
        <text key={l.k} x={l.x.toFixed(1)} y={l.y.toFixed(1)} textAnchor={l.anchor} fontFamily="var(--mh-plex)" fontWeight="700" fontSize="12.5" fill={dark(l.y) ? '#2a3350' : '#fff'} stroke={dark(l.y) ? 'rgba(255,244,228,.85)' : v === 3 ? 'rgba(40,35,80,.55)' : 'rgba(15,35,80,.6)'} strokeWidth={v === 3 ? 3.5 : 3} paintOrder="stroke" data-label={l.k}>
          {tt.prayers[l.k]} {d.at[l.k]}
        </text>
      ))}
      {first && sunEl}
    </svg>
  )
  return (
    <div className={`g2-hero-in is-v${v}${d.still ? ' is-still' : ''}`} style={{ height: H }} data-testid={`sky${v}-hero`}>
      {/* the ridges under the path in both (٢'s board drew them over its older arc, whose ends stayed above them; the
          Fajr-to-Isha path's ends sit below the horizon, rule 2, so their marks and names stay in front) */}
      <svg className="g2-ridges" width="430" height={H} viewBox={`0 0 430 ${H}`} aria-hidden="true">
        {ridgeEls}
      </svg>
      {path}
      <header className={`g2-head is-v${v}`} dir={dir}>
        <h1 className="g2-brand">
          <span className="wordmark" lang="ar" aria-hidden={d.lang !== 'ar' || undefined}>
            مسلم
          </span>
          {d.lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
        </h1>
        <div className="g2-btns">
          <button type="button" className="g2-lang g2-glass-d" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
            <span ref={btnRef} className="mh-fit">
              {h.langLabel}
            </span>
          </button>
          <button type="button" className="g2-set g2-glass-d" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </button>
        </div>
      </header>
      <div className={`g2-date is-v${v}`} data-testid="mihrab-date" dir={dir}>
        {top && <p className="g2-city mh-city">{top}</p>}
        {d.hijri && (
          <>
            <p className="g2-hday">{d.hijri.day}</p>
            <p className="g2-hmonth">
              {d.hijri.month} {d.hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
            </p>
          </>
        )}
        <p className="g2-gdate">{d.gDate}</p>
      </div>
    </div>
  )
}

/** «اسأل» as the glass bar: AskCard as it is, its field and its two round buttons in one capsule, the note under it;
 *  in ٣ the suggested question beside the note. */
export function AskBar({ children, dormant, onAsk, chip }: AskProps & { chip: boolean }) {
  const { lang } = useI18n()
  const q = chip ? SUGGESTIONS[lang]?.[0] : undefined
  return (
    <div className={`g2-ask${dormant ? ' is-dormant' : ''}${chip ? ' has-chip' : ''}`} data-testid="mihrab-ask">
      {children}
      {!dormant && q && onAsk && (
        <button type="button" className="g2-chip" onClick={() => onAsk(q)} data-testid="mihrab-ask-chip">
          <Fit className="g2-chip-t">{q}</Fit>
        </button>
      )}
    </div>
  )
}
export const AskBar2 = (p: AskProps) => <AskBar {...p} chip={false} />
export const AskBar3 = (p: AskProps) => <AskBar {...p} chip />

/** The Name on its lapis panel (the boards' 30/32 px radius, the stars of ٢, the warm glow; ٣'s veil by CSS). */
function NamePanel({ children }: { children: ReactNode }) {
  const stars = GEO.sky2NameStars as number[][]
  const sparkles = GEO.sky2NameSparkles as [string, number][]
  return (
    <Framed className="g2-name" testId="mihrab-name">
      <svg className="g2-name-stars" viewBox="0 0 394 360" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
        {stars.map(([x, y, r, o], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
        ))}
        {sparkles.map(([dd, o], i) => (
          <path key={i} d={dd} fill="#fff" opacity={o} />
        ))}
      </svg>
      <div className="g2-name-veil" aria-hidden="true" data-decor="" />
      <div className="g2-name-glow" aria-hidden="true" data-decor="" />
      <div className="g2-name-in">{children}</div>
    </Framed>
  )
}

/** The first form of the glass cards (build 34's, two pages drawn under each card), kept as a choice (decision 411/5). */
export const STACK_FIRST = 'cards-glass-stack-first'

/** «يومك» framed by these looks: the squircles in their glass panel, the Name on its lapis panel, each card as glass
 *  with the paper inside and two pages under it; the card itself as «يومك» draws it (add225 §1 kept). */
export function arcSkin(lang: string, skins: { tiles: string; name: string; cards: string }): YourDaySkin {
  return {
    tiles: skins.tiles === 'tiles-squircle' ? 'line' : undefined,
    frame: (id, card) => {
      if (id === 'shortcuts')
        return skins.tiles === 'tiles-squircle' ? (
          <section className="g2-tiles g2-glass" data-testid="mihrab-tiles">
            {card}
          </section>
        ) : (
          card
        )
      if (id === 'name') return skins.name === 'name-lapis-2' ? <NamePanel>{card}</NamePanel> : card
      if (skins.cards !== 'cards-glass-stack' && skins.cards !== STACK_FIRST) return card
      // add-on 0072-add265's rule on «السماء الممتدّة ٢ و٣» (decision 411/5, Talal 1 December 03:03): no card under a card.
      // The two pages under each card are drawn only by the first form, kept as the choice «… · الأصلي»
      // (`cards-glass-stack-first`); the looks' own skin is the glass card alone.
      const pages = skins.cards === STACK_FIRST
      return (
        <Framed className="g2-stack mh-card" cardSkin={id} testId={`mihrab-card-${id}`}>
          {pages && <span className="g2-page is-2" aria-hidden="true" />}
          {pages && <span className="g2-page is-1" aria-hidden="true" />}
          <div className="g2-glass g2-card">
            <span className="g2-hair" aria-hidden="true" />
            <h2 className="g2-lbl">
              <svg className="g2-lbl-star" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <polygon points={starPts(12, 12, 11)} fill="#b8913f" />
              </svg>
              <Fit className="g2-lbl-t">{cardName(id as CardId, lang as never)}</Fit>
            </h2>
            <div className="g2-paperin">{card}</div>
          </div>
        </Framed>
      )
    },
  }
}

/** The parts both looks share (registry chunk `arc`). */
export const PARTS: LookChunk['PARTS'] = {
  'ask-glass-bar': { kind: 'ask', C: AskBar2, band: 'is-arc' },
  'ask-glass-chip': { kind: 'ask', C: AskBar3, band: 'is-arc' },
}
export const BODY = ['tiles-squircle', 'name-lapis-2', 'cards-glass-stack', STACK_FIRST] as const
export const bodySkin = arcSkin
