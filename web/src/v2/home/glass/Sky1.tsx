// «السماء الممتدّة ١» (add-on 0072-add255 §3, board PremiumSky): the sky behind the whole page, glass cards over it, the
// paper only inside the day's cards. Its section skins, in their own chunk (glass): the sky base under everything
// (`sky1` backdrop), the hero (the header, the date on the reading's start, the weather and the golden Kaaba of §2.6 on
// its end, rule 3), «الصلاة القادمة» as the glass card with the sun's path (`next-glass-arc`: the Fajr-to-Isha path of
// §2.5 in order B in place of the board's older four-point arc, rules 1 and 2), «اسأل» on glass (`ask-glass`), «يومك»'s
// tiles as glass circles (`tiles-glass`), the Name on its lapis glass panel (`name-lapis`), each card as glass with the
// paper inside (`cards-glass`), and the foot (`footer-glass`). Sizes and colours are the board's
// (relay/w1/0072-review-queue/home-final/local/PremiumSky.local.html), the hero drawn at its 430 and scaled as a whole.
// The sky's colour follows the time (stage A's THEMES, the sky living once): the board's day by day, the stage-A states
// before Fajr, after Maghrib and at night. Behaviour and data live once (MihrabHome, AskCard, YourDay, the day clock).
import { useId, useMemo, useRef, type ReactNode } from 'react'
import { langMeta } from '../../../i18n'
import { useDayLine } from '../../daily/day-clock'
import { TODAY } from '../../daily/strings-today'
import { duration, fill } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { useEidMorning } from '../../occasions-art/look'
import { cardName } from '../yourday/names'
import type { CardId } from '../yourday/model'
import type { YourDaySkin } from '../sections/context'
import { roomTo, useFit } from '../mihrab/fit'
import { KINDS, THEMES, clearOfSun, labelWidth, labelsOf, pathOf, prayerU, sunOf, U0, U1, uOf, xy, type Box, type SkyKey, type Times } from '../mihrab/sunpath'
import { starPts, type PrayerKey } from '../mihrab/geo'
import GEO from '../mihrab/geometry.gen.json'
import { clockOf, Colophon, Framed, type MihrabHeader } from '../mihrab/MihrabHome'
import type { HeroInfo, LookChunk } from '../sections/parts'
import './sky1.css'

/** The hero's height at the board's 430 (the glass flow starts at 470). */
export const SKY1_HB = 470

/** The board's whole-page sky (.skyall), by day; by night the stage-A sky of the hour over its first 556 px, then the
 *  board's own lower stops into the sand. */
const DAY_SKY = '#24508f 0%,#3768ad 9%,#5a87c4 17%,#86a9d6 26%,#b7cbe0 34%,#d9dde0 42%,#e8e2d6 55%,#efe4cf 70%,#f2dfc0 86%,#efd2ab 100%'
const LOWER = '#b7cbe0 34%,#d9dde0 42%,#e8e2d6 55%,#efe4cf 70%,#f2dfc0 86%,#efd2ab 100%'
export const sky1Gradient = (sky: SkyKey) => (sky === 'noon' || sky === 'maghrib' ? DAY_SKY : `${THEMES[sky].sky},${LOWER}`)

function Fit({ className, children, lang, room }: { className: string; children: ReactNode; lang?: string; room?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  // room: a selector of the card whose far edge the text may run to (fit.ts roomTo)
  useFit(r, room ? () => (r.current ? roomTo(r.current, room) : 0) : undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`} lang={lang}>
      {children}
    </span>
  )
}

/** The sky behind the page (the `sky` base of this look): the gradient, the clouds down the page, the warm glow at
 *  its foot, the veil behind the date, and the stars of the hour at night. */
export function Sky1Backdrop({ sky }: { sky: SkyKey }) {
  const T = THEMES[sky]
  const day = sky === 'noon' || sky === 'maghrib'
  const f = day ? undefined : T.cfilter || undefined
  const k = day ? 1 : T.clouds
  const stars = T.stars ? (GEO.stars as Record<string, number[][]>)[T.stars] : []
  return (
    <div className="g1-backdrop" aria-hidden="true" style={{ background: `linear-gradient(180deg,${sky1Gradient(sky)})` }} data-testid="sky1-backdrop" data-sky={sky}>
      {stars.length > 0 && (
        <svg className="g1-stars" width="430" height="556" viewBox="0 0 430 556">
          {stars.map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
          ))}
        </svg>
      )}
      <img className="g1-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 640, left: -130, top: -140, opacity: 0.32 * k, filter: f }} draggable={false} />
      <img className="g1-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 780, left: -260, top: 300, opacity: 0.85 * k, filter: f }} draggable={false} />
      <img className="g1-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 560, left: 90, top: -30, opacity: 0.45 * k, transform: 'scaleX(-1)', filter: f }} draggable={false} />
      <img className="g1-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 700, left: -150, top: 1150, opacity: 0.22 }} draggable={false} />
      <img className="g1-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 720, left: -120, top: 1900, opacity: 0.28, transform: 'scaleX(-1)' }} draggable={false} />
      <img className="g1-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 680, left: -200, top: 2650, opacity: 0.2 }} draggable={false} />
      <div className="g1-foot-glow" />
      <div className="g1-veil" />
    </div>
  )
}

export type Sky1HeroData = {
  header: MihrabHeader
  lang: string
  city: string | null
  /** «٢٧°» and «صحو», each or nothing */
  temp: string | null
  weather: string | null
  hijri: { day: string; month: string; year: string } | null
  gDate: string
  occasion: ReactNode
  kaaba: ReactNode
  kaabaLabel: ReactNode
}

/** The hero (board: the header at 46, the date block at 110 on the start side, the weather and the qibla on the end). */
export function Sky1Hero({ d }: { d: HeroInfo }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [d.lang])
  const h = d.header
  const dir = langMeta(d.lang as never).dir
  return (
    <div className="g1-hero-in" data-testid="sky1-hero">
      <header className="g1-head" dir={dir}>
        <h1 className="g1-brand">
          <span className="wordmark" lang="ar" aria-hidden={d.lang !== 'ar' || undefined}>
            مسلم
          </span>
          {d.lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
        </h1>
        <button type="button" className="g1-lang g1-glass-d" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
          <span ref={btnRef} className="mh-fit">
            {h.langLabel}
          </span>
        </button>
        <button type="button" className="g1-set g1-glass-d" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>
      <div className="g1-top" dir={dir}>
        <div className="g1-row">
          <div className="g1-date" data-testid="mihrab-date">
            {d.city && <p className="g1-city mh-city">{d.city}</p>}
            {d.hijri && (
              <>
                <p className="g1-hday">{d.hijri.day}</p>
                <p className="g1-hmonth">
                  {d.hijri.month} {d.hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
                </p>
              </>
            )}
            <p className="g1-gdate">{d.gDate}</p>
          </div>
          <div className="g1-side">
            {d.temp && <p className="g1-temp">{d.temp}</p>}
            {d.weather && <p className="g1-wx">{d.weather}</p>}
            <div className="g1-medal-at">{d.kaaba}</div>
            {d.kaabaLabel}
          </div>
        </div>
        {d.occasion && <div className="g1-occ">{d.occasion}</div>}
      </div>
    </div>
  )
}

/** The arc's box in the card's 430 × 220 (the board's horizon at 150, its top at 30, from 30 to 400). */
const ARC: Box = { x0: 30, x1: 400, hy: 150, ah: 120 }

/** «الصلاة القادمة» on glass with the sun's path (`next-glass-arc`): the label and the sunan line, the prayer with its
 *  time and «بعد …», then the path from Fajr to Isha (§2.5) in order B, every prayer named on it. */
export function Sky1Next({ lang, times, now, onCity }: { lang: string; times: Times | null; now: Date; onCity: () => void }) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const place = line.place
  const id = useId().replace(/:/g, '')
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  // no line on the wait, nor Dhuhr's sunnahs, on the morning of an Eid announced (occasions-art/look.ts)
  const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false // eslint-disable-line react-hooks/rules-of-hooks
  const title = cardName('nextPrayer', lang as never)
  const full = useMemo(() => pathOf(U0, U1, ARC), [])
  if (!place || !state || !times)
    return (
      <section className="g1-glass g1-next" aria-labelledby="g1-next-h" data-testid="mihrab-next">
        <h2 className="g1-lbl" id="g1-next-h">
          <Fit className="g1-lbl-t">{title}</Fit>
        </h2>
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
      </section>
    )
  const next = state.next.name as PrayerKey
  const when = fill(tt.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), lang as never, tt) })
  const sunan = sunanLine(next, lang as never, false)
  const at = (k: PrayerKey) => clockOf(times[k], lang, place.timeZone)
  const nowU = uOf(times, now)
  const done = nowU > U0 ? pathOf(U0, Math.min(nowU, U1), ARC) : null
  const sun = sunOf(times, now, ARC)
  const labels = clearOfSun(labelsOf(times, nowU, next, false, ARC), sun, sun?.kind === 'dim' ? 6 : 8, (l) => labelWidth(`${tt.prayers[l.k]} ${at(l.k)}`, l.next ? 700 : 600, l.next ? 13 : 12.5), 13, [ARC.x0 - 20, ARC.x1 + 20])
  return (
    <section className="g1-glass g1-next" aria-labelledby="g1-next-h" data-testid="mihrab-next">
      <div className="g1-next-top">
        <h2 className="g1-lbl" id="g1-next-h">
          <Fit className="g1-lbl-t">{title}</Fit>
        </h2>
        {sunan && !eidMorning && <p className="g1-sunan">{sunan.text}</p>}
        {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
        {!eidMorning && (
          <p className="g1-sunan" data-testid="home-prayer-now">
            {nowShortText(state.now, lang as never, place.timeZone)}
          </p>
        )}
      </div>
      <a className="g1-next-main mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
        <span className="g1-next-name mh-next-name">
          <Fit className="g1-next-name-t" room=".g1-next">
            {tt.prayers[next]} {at(next)}
          </Fit>
        </span>{' '}
        <span className="g1-next-in mh-next-in">{when}</span>
      </a>
      {/* order B in every language: Fajr on the left, Isha the last on the right */}
      <svg className="g1-arc" viewBox="0 0 430 220" role="img" aria-label={KINDS.map((k) => `${tt.prayers[k]} ${at(k)}`).join('، ')} style={{ direction: 'ltr' }} data-testid="mihrab-sunpath" data-u={nowU.toFixed(3)}>
        <defs>
          <radialGradient id={`${id}sg`}>
            <stop offset="0" stopColor="#ffe2a8" stopOpacity=".95" />
            <stop offset="1" stopColor="#ffcc80" stopOpacity="0" />
          </radialGradient>
        </defs>
        <line x1="30" y1="150" x2="400" y2="150" stroke="#b8913f" strokeWidth="1" strokeDasharray="2 4" />
        <path d={full.d} fill="none" stroke="#b8913f" strokeWidth="1.4" strokeDasharray="2.5 4.5" strokeLinecap="round" opacity=".8" />
        {done && <path d={done.d} fill="none" stroke="#b8913f" strokeWidth="1.8" strokeLinecap="round" />}
        {KINDS.map((k) => {
          const [x, y] = xy(prayerU(times, k), ARC)
          const isNext = k === next
          return (
            <g key={k} data-prayer={k}>
              {k === 'fajr' ? (
                <polygon points={starPts(x, y, isNext ? 6.4 : 5.4)} fill={isNext ? '#f0b464' : '#fff'} stroke="#b8913f" strokeWidth="1" />
              ) : k === 'isha' ? (
                <g transform={`translate(${(x - 6.5).toFixed(1)} ${(y - 6.5).toFixed(1)}) scale(1.3)`}>
                  <path d="M6.2 .6a4.6 4.6 0 1 0 3.4 7.8A3.7 3.7 0 0 1 6.2 .6z" fill={isNext ? '#f0b464' : '#fff'} stroke="#b8913f" strokeWidth=".8" />
                </g>
              ) : (
                <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={isNext ? 6 : 4.5} fill={isNext ? '#f0b464' : '#fff'} stroke="#b8913f" strokeWidth="1.4" />
              )}
            </g>
          )
        })}
        {/* the sun under the prayers' names (decision 411/5) */}
        {sun?.kind === 'sun' && (
          <g data-testid="mihrab-sun" data-sun="lit">
            <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r="22" fill={`url(#${id}sg)`} />
            <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r="8" fill="#ffd796" />
          </g>
        )}
        {sun?.kind === 'dim' && <circle cx={sun.x.toFixed(1)} cy={sun.y.toFixed(1)} r="6" fill="#ffd9a0" opacity=".6" data-testid="mihrab-sun" data-sun="dim" />}
        {labels.map((l) => (
          <text key={l.k} x={l.x.toFixed(1)} y={l.y.toFixed(1)} textAnchor={l.anchor} fontFamily="var(--mh-plex)" fontWeight={l.next ? 700 : 600} fontSize={l.next ? 13 : 12.5} fill={l.next ? '#9a6a22' : '#1d2433'} stroke="rgba(255,255,255,.75)" strokeWidth="3" paintOrder="stroke" data-label={l.k}>
            {tt.prayers[l.k]} {at(l.k)}
          </text>
        ))}
      </svg>
    </section>
  )
}

/** «اسأل» on glass (`ask-glass`): AskCard as it is; the same tree in the conversation (dormant). */
export function Sky1Ask({ children, dormant }: { children: ReactNode; dormant: boolean }) {
  return (
    <div className={`g1-ask${dormant ? ' is-dormant' : ' g1-glass'}`} data-testid="mihrab-ask">
      {children}
    </div>
  )
}

/** «يومك» framed by this look: the tiles as glass circles, the Name on its lapis glass panel, each card as glass with
 *  its label and the paper inside; the card itself as «يومك» draws it (only the frame changes; add225 §1 kept). */
export function sky1Skin(lang: string, skins: { tiles: string; name: string; cards: string }): YourDaySkin {
  return {
    tiles: skins.tiles === 'tiles-glass' ? 'line' : undefined,
    frame: (id, card) => {
      if (id === 'shortcuts')
        return skins.tiles === 'tiles-glass' ? (
          <section className="g1-tiles" data-testid="mihrab-tiles">
            {card}
          </section>
        ) : (
          card
        )
      if (id === 'name')
        return skins.name === 'name-lapis' ? (
          <Framed className="g1-glass g1-name" testId="mihrab-name">
            {card}
          </Framed>
        ) : (
          card
        )
      if (skins.cards !== 'cards-glass') return card
      return (
        <Framed className="g1-glass g1-card mh-card" cardSkin={id} testId={`mihrab-card-${id}`}>
          <h2 className="g1-lbl">
            <Fit className="g1-lbl-t">{cardName(id as CardId, lang as never)}</Fit>
          </h2>
          <div className="g1-paperin">{card}</div>
        </Framed>
      )
    },
  }
}

/** The foot (`footer-glass`): the disclosure and the marks on the sky's warm end (no band, no rosette). */
export function Sky1Footer({ text }: { text: string }) {
  return (
    <div className="g1-foot">
      <Colophon text={text} />
    </div>
  )
}

/** The chunk's parts for the home (sections/parts.ts). */
export const PARTS: LookChunk['PARTS'] = {
  'sky-page': { kind: 'base', C: Sky1Backdrop },
  'sky1-hero': { kind: 'hero', C: Sky1Hero, height: SKY1_HB, cls: 'g1-hero' },
  'next-glass-arc': { kind: 'next', C: Sky1Next },
  'ask-glass': { kind: 'ask', C: Sky1Ask, band: 'is-glass' },
  'footer-glass': { kind: 'footer', C: Sky1Footer },
}
export const BODY = ['tiles-glass', 'name-lapis', 'cards-glass'] as const
export const bodySkin = sky1Skin
