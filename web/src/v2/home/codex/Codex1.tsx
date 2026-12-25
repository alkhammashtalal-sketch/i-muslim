// «المخطوطة المذهّبة ١» (add-on 0072-add255 §3, board PremiumCodex): a manuscript folio on paper under a real sky. Its
// section skins, in their own chunk (codex): the hero (the sky over the folio's pointed notch, the header, the date and
// the occasion, and the golden Kaaba of §2.6 in place of the board's compass, rule 3), «الصلاة القادمة» as the gilded
// table (`next-simple`, order B, rule 1), «اسأل» in its double frame (`ask-codex1`), «يومك»'s tiles as lapis shamsas
// (`tiles-shamsa`), the Name in its lapis arch panel (`name-panel`), each day card under its rubric and double rule
// with a star between the sections (`cards-codex1`), and the foot (`footer-codex`). The sizes, colours and paths are
// the board's (relay/w1/0072-review-queue/home-final/local/PremiumCodex.local.html), drawn at its 430 and the hero
// scaled as a whole to the column's width. Behaviour and data live once (MihrabHome, AskCard, YourDay, the day clock).
import { useMemo, useRef, type ReactNode } from 'react'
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
import { useFit } from '../mihrab/fit'
import { KINDS, THEMES, type Times } from '../mihrab/sunpath'
import type { PrayerKey } from '../mihrab/geo'
import { clockOf, Colophon, Framed, type MihrabHeader } from '../mihrab/MihrabHome'
import { skyAt, type HeroInfo, type LookChunk } from '../sections/parts'
import GEO from './codex1.gen.json'
import './codex.css'

/** The hero's height at the board's 430 (the paper's flow starts at 540). */
export const CODEX1_HB = 540

function Fit({ className, children, lang }: { className: string; children: ReactNode; lang?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`} lang={lang}>
      {children}
    </span>
  )
}

export type CodexHeroData = {
  header: MihrabHeader
  lang: string
  /** the city, or nothing */
  city: string | null
  /** «صحو ٢٧°», or nothing */
  weather: string | null
  hijri: { day: string; month: string; year: string } | null
  gDate: string
  occasion: ReactNode
  /** the golden Kaaba (Kaaba.tsx) and its line */
  kaaba: ReactNode
  kaabaLabel: ReactNode
}

/** The hero (board: .sky 520 high, the header at 46, the date at 104, the folio's notch at 430, the medal at 420). */
export function Codex1Hero({ d }: { d: HeroInfo }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [d.lang])
  const h = d.header
  const at = skyAt(d.sky, THEMES)
  const g = [d.gDate, d.weather && d.temp ? `${d.weather} ${d.temp}` : d.weather].filter(Boolean).join(' ✦ ')
  return (
    <div className="cx1-hero-in" data-testid="codex1-hero">
      <div className="cx1-sky" aria-hidden="true" style={at.bg ? { background: at.bg } : undefined} data-sky={d.sky}>
        <img className="cx1-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 640, left: -130, top: -140, ...at.cloud(0.32) }} draggable={false} />
        <img className="cx1-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 780, left: -260, top: 300, ...at.cloud(0.9) }} draggable={false} />
        <img className="cx1-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 520, left: 120, top: -30, ...at.cloud(0.45), transform: 'scaleX(-1)' }} draggable={false} />
        <div className="cx1-veil" />
      </div>
      <header className="cx1-head" dir={langMeta(d.lang as never).dir}>
        <h1 className="cx1-brand">
          <span className="wordmark" lang="ar" aria-hidden={d.lang !== 'ar' || undefined}>
            مسلم
          </span>
          {d.lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
        </h1>
        <button type="button" className="cx1-lang" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
          <span ref={btnRef} className="mh-fit">
            {h.langLabel}
          </span>
        </button>
        <button type="button" className="cx1-set" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>
      <div className="cx1-date" data-testid="mihrab-date" dir={langMeta(d.lang as never).dir}>
        {d.city && <p className="cx1-city mh-city">{d.city}</p>}
        {d.hijri && (
          <>
            <p className="cx1-hday">{d.hijri.day}</p>
            <p className="cx1-hmonth">
              {d.hijri.month} {d.hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
            </p>
          </>
        )}
        <p className="cx1-gdate">{g}</p>
        {d.occasion}
      </div>
      <div className="cx1-folio" aria-hidden="true" />
      <svg className="cx1-folio-lines" width="430" height="120" viewBox="0 0 430 120" aria-hidden="true" focusable="false" fill="none">
        <path d="M0 82 L134 82 C166 82 188 69 202 40 C207 29 211 18 215 9 C219 18 223 29 228 40 C242 69 264 82 296 82 L430 82" stroke="#b8913f" strokeWidth="1.2" />
        <path d="M0 86 L136 86 C168 86 191 73 205 44 C209 35 212 26 215 19 C218 26 221 35 225 44 C239 73 262 86 294 86 L430 86" stroke="#e2c27c" strokeWidth=".8" opacity=".9" />
      </svg>
      <div className="cx1-medal-at">{d.kaaba}</div>
      <div className="cx1-qlabel-at">{d.kaabaLabel}</div>
    </div>
  )
}

/** «الصلاة القادمة» as the gilded table (`next-simple`): the rubric, the prayer and «بعد …», the sunan line, then the
 *  five cells between double gold rules in order B (Fajr on the left), the next one gilded. */
export function Codex1Next({ lang, times, now, onCity }: { lang: string; times: Times | null; now: Date; onCity: () => void }) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const place = line.place
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  // no line on the wait, nor Dhuhr's sunnahs, on the morning of an Eid announced (occasions-art/look.ts)
  const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false // eslint-disable-line react-hooks/rules-of-hooks
  const title = cardName('nextPrayer', lang as never)
  if (!place || !state || !times)
    return (
      <section className="cx1-next" aria-labelledby="cx1-next-h" data-testid="mihrab-next">
        <h2 className="cx-rub" id="cx1-next-h">
          <Fit className="cx-rub-t">{title}</Fit>
        </h2>
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
      </section>
    )
  const next = state.next.name as PrayerKey
  const when = fill(tt.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), lang as never, tt) })
  const sunan = sunanLine(next, lang as never, false)
  return (
    <section className="cx1-next" aria-labelledby="cx1-next-h" data-testid="mihrab-next">
      <h2 className="cx-rub" id="cx1-next-h">
        <Fit className="cx-rub-t">{title}</Fit>
      </h2>
      <a className="cx1-next-main mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
        <span className="cx1-next-name mh-next-name">{tt.prayers[next]}</span> <span className="cx1-next-in mh-next-in">{when}</span>
      </a>
      {sunan && !eidMorning && <p className="cx1-sunan">{sunan.text}</p>}
      {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
      {!eidMorning && (
        <p className="cx1-sunan" data-testid="home-prayer-now">
          {nowShortText(state.now, lang as never, place.timeZone)}
        </p>
      )}
      <div className="cx1-table" data-testid="mihrab-table">
        {/* order B in every language: Fajr on the left, Isha the last on the right */}
        <div className="cx1-cells mh-cells" dir="ltr">
          {KINDS.map((k) => (
            <div key={k} className={`cx1-cell mh-cell${k === next ? ' is-next' : ''}`} data-prayer={k} dir={langMeta(lang as never).dir}>
              <Fit className="cx1-cell-name mh-cell-name">{tt.prayers[k]}</Fit>
              <Fit className="cx1-cell-time mh-cell-time">{clockOf(times[k], lang, place.timeZone)}</Fit>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** «اسأل» in the board's double frame (`ask-codex1`): AskCard as it is, its label as the rubric, the field in Amiri,
 *  «اسأل الآن ←» solid and the mic beside it. The same tree in the conversation (dormant). */
export function Codex1Ask({ children, dormant }: { children: ReactNode; dormant: boolean }) {
  return (
    <div className={`cx1-ask${dormant ? ' is-dormant' : ''}`} data-testid="mihrab-ask">
      {children}
    </div>
  )
}

/** The star between the sections (the board's divider). */
export const Divider = () => (
  <div className="cx-div" aria-hidden="true">
    <span className="cx-div-l" />
    <svg width="22" height="22" viewBox="0 0 24 24" focusable="false">
      <path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6z" fill="#b8913f" />
    </svg>
    <span className="cx-div-r" />
  </div>
)

/** The Name in its lapis arch panel (`name-panel`): rounded top, gold and lapis rings inside, the stars of the board. */
function NamePanel({ children }: { children: ReactNode }) {
  return (
    <Framed className="cx1-name" testId="mihrab-name">
      <Divider />
      <div className="cx1-panel">
        <svg className="cx1-panel-stars" viewBox="0 0 378 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
          {(GEO.nameStars as number[][]).map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
          ))}
          {(GEO.nameSparkles as [string, number][]).map(([d, o], i) => (
            <path key={i} d={d} fill="#fff" opacity={o} />
          ))}
        </svg>
        <div className="cx1-panel-in">{children}</div>
      </div>
    </Framed>
  )
}

/** «يومك» framed by this look: the tiles as lapis shamsas under «يومك» and «رتّب» (YourDay's own head), the Name in its
 *  panel, every other card under its rubric and double rule, a star between the sections; the card itself as «يومك»
 *  draws it (only the frame changes; the qudsi card keeps add225 §1). */
export function codex1Skin(lang: string, skins: { tiles: string; name: string; cards: string }): YourDaySkin {
  return {
    tiles: skins.tiles === 'tiles-shamsa' ? 'line' : undefined,
    frame: (id, card) => {
      if (id === 'shortcuts')
        return skins.tiles === 'tiles-shamsa' ? (
          <section className="cx1-tiles" data-testid="mihrab-tiles">
            {card}
          </section>
        ) : (
          card
        )
      if (id === 'name') return skins.name === 'name-panel' ? <NamePanel>{card}</NamePanel> : card
      if (skins.cards !== 'cards-codex1') return card
      return (
        <Framed className="cx1-card mh-card" cardSkin={id} testId={`mihrab-card-${id}`}>
          <Divider />
          <h2 className="cx-rub">
            <Fit className="cx-rub-t">{cardName(id as CardId, lang as never)}</Fit>
          </h2>
          <div className="cx-rule" aria-hidden="true" />
          {card}
        </Framed>
      )
    },
  }
}

/** The foot (`footer-codex`): the band, the disclosure, the marks (the colophon's, without its triangle and rosette). */
export function Codex1Footer({ text }: { text: string }) {
  return (
    <div className="cx1-foot">
      <Colophon text={text} />
    </div>
  )
}

/** The chunk's parts for the home (sections/parts.ts). */
export const PARTS: LookChunk['PARTS'] = {
  'codex1-hero': { kind: 'hero', C: Codex1Hero, height: CODEX1_HB, cls: 'cx1-hero' },
  'next-simple': { kind: 'next', C: Codex1Next },
  'ask-codex1': { kind: 'ask', C: Codex1Ask, band: 'is-codex1' },
  'footer-codex': { kind: 'footer', C: Codex1Footer },
}
export const BODY = ['tiles-shamsa', 'name-panel', 'cards-codex1'] as const
export const bodySkin = codex1Skin
