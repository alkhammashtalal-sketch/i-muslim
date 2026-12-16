// «المخطوطة المذهّبة ٣» (add-on 0072-add255 §3, board PremiumCodex3): the vector lattice, a lobed arch with its pearls
// and the finial at its head, a marginal palmette for every section, the ayah-end mark. Its own skins, in their own
// chunk (codex3): the hero (the sky through the lobed arch, the header, the date and the occasion), «الصلاة القادمة»
// as the framed table with the lattice-gilded cell (`next-lattice`, order B), and «اسأل» in its double frame with the
// corner stars and the board's buttons (`ask-corners`). Its band (the golden Kaaba, rule 3), tiles (the lapis stars),
// Name (the lobed niche), cards (the surah-header bands) and foot (the colophon) are the default look's own skins: the
// default was drawn from this board, so the sections are one code. Sizes, colours and paths are the board's
// (relay/w1/0072-review-queue/home-final/local/PremiumCodex3.local.html; the arch's paths in codex3.gen.json).
import { useId, useMemo, useRef, type ReactNode } from 'react'
import { langMeta } from '../../../i18n'
import { useDayLine } from '../../daily/day-clock'
import { TODAY } from '../../daily/strings-today'
import { duration, fill } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { cardName } from '../yourday/names'
import { useFit } from '../mihrab/fit'
import { KINDS, THEMES } from '../mihrab/sunpath'
import { G, GD, LAP, starPts, type PrayerKey } from '../mihrab/geo'
import { Lattice, LapisPattern } from '../mihrab/Hero'
import { TitleBand } from '../mihrab/TitleBand'
import { clockOf } from '../mihrab/MihrabHome'
import { skyAt, type AskProps, type HeroInfo, type LookChunk, type NextProps } from '../sections/parts'
import GEO from './codex3.gen.json'
import './codex3.css'

export const CODEX3_HB = 470

function Fit({ className, children }: { className: string; children: ReactNode }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`}>
      {children}
    </span>
  )
}

/** The hero (board: the sky 470 high, the lapis and its lattice round the 14-lobed arch, its pearls, the finial; the
 *  header at 44 with «العربية» and the settings together at the end; the date at 156). */
export function Codex3Hero({ d }: { d: HeroInfo }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [d.lang])
  const id = useId().replace(/:/g, '')
  const h = d.header
  const at = skyAt(d.sky, THEMES)
  const dir = langMeta(d.lang as never).dir
  const g = [d.gDate, d.weather && d.temp ? `${d.weather} ${d.temp}` : d.weather].filter(Boolean).join(' ✦ ')
  return (
    <div className={`c3-hero-in${d.still ? ' is-still' : ''}`} data-testid="codex3-hero">
      <div className="c3-sky" aria-hidden="true" data-ground="" style={at.bg ? { background: at.bg } : undefined} data-sky={d.sky}>
        <img className="c3-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 640, left: -130, top: -40, ...at.cloud(0.3) }} draggable={false} />
        <img className="c3-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 780, left: -260, top: 350, ...at.cloud(0.9) }} draggable={false} />
        <img className="c3-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 520, left: 120, top: 90, ...at.cloud(0.42), transform: 'scaleX(-1)' }} draggable={false} />
        <div className="c3-veil" />
      </div>
      <svg className="c3-frame" width="430" height="470" viewBox="0 0 430 470" aria-hidden="true" focusable="false">
        <defs>
          <LapisPattern id={`${id}l`} w={430} h={470} />
          <Lattice id={`${id}g`} line="#e2c27c" fill="rgba(226,194,124,.10)" sw={0.7} />
          <linearGradient id={`${id}p`} x1="0" x2="1">
            <stop offset="0" stopColor="#8f6a26" />
            <stop offset=".3" stopColor="#f0d58f" />
            <stop offset=".5" stopColor="#fff0c4" />
            <stop offset=".7" stopColor="#f0d58f" />
            <stop offset="1" stopColor="#8f6a26" />
          </linearGradient>
        </defs>
        <path d={GEO.spandrel} fill={`url(#${id}l)`} fillRule="evenodd" data-ground="" />
        <path d={GEO.spandrel} fill={`url(#${id}g)`} fillRule="evenodd" opacity=".9" data-ground="" />
        <path d={GEO.outer} fill="none" stroke="#e2c27c" strokeWidth=".8" />
        {(GEO.pearls as number[][]).map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.3" fill="#e2c27c" />
        ))}
        <path d={GEO.gold} fill="none" stroke={`url(#${id}p)`} strokeWidth="3.2" />
        <path d={GEO.cusped} fill="none" stroke={G} strokeWidth="1.6" />
        <path className="mh-glint c3-glint" d={GEO.gold} fill="none" stroke="#fff6da" strokeWidth="3.4" strokeLinecap="round" />
        <g transform="translate(0,44.0)">
          <path d="M215.0 -21.8 C224.4 -14.4 227.6 -3.9 224.4 2.4 C221.3 7.7 217.1 8.7 215.0 9.8 C212.9 8.7 208.7 7.7 205.6 2.4 C202.4 -3.9 205.6 -14.4 215.0 -21.8 Z" fill={G} stroke={GD} strokeWidth=".6" />
          <circle cx="215" cy="-3.9" r="5.5" fill={LAP} stroke="#e2c27c" strokeWidth=".8" />
          <polygon points={starPts(215, -3.9, 3.57)} fill="#e2c27c" />
        </g>
      </svg>
      <header className="c3-head" dir={dir}>
        <h1 className="c3-brand">
          <span className="wordmark" lang="ar" aria-hidden={d.lang !== 'ar' || undefined}>
            مسلم
          </span>
          {d.lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
        </h1>
        <div className="c3-btns">
          <button type="button" className="c3-lang" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
            <span ref={btnRef} className="mh-fit">
              {h.langLabel}
            </span>
          </button>
          <button type="button" className="c3-set" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f6ecd2" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </button>
        </div>
      </header>
      <div className="c3-date" data-testid="mihrab-date" dir={dir}>
        {d.city && <p className="c3-city mh-city">{d.city}</p>}
        {d.hijri && (
          <>
            <p className="c3-hday">{d.hijri.day}</p>
            <p className="c3-hmonth">
              {d.hijri.month} {d.hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
            </p>
          </>
        )}
        <p className="c3-gdate">{g}</p>
        {d.occasion}
      </div>
    </div>
  )
}

/** «الصلاة القادمة» (`next-lattice`): the surah-header band, the prayer and «بعد …», the sunan line, then the five
 *  framed cells in order B, the next one gilded with the lattice. */
export function Codex3Next({ lang, times, now, onCity }: NextProps) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const place = line.place
  const id = useId().replace(/:/g, '')
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  const title = cardName('nextPrayer', lang as never)
  if (!place || !state || !times)
    return (
      <section className="mh-sec c3-next" aria-labelledby="c3-next-h" data-testid="mihrab-next">
        <TitleBand title={title} id="c3-next-h" />
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
      </section>
    )
  const next = state.next.name as PrayerKey
  const when = fill(tt.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), lang as never, tt) })
  const sunan = sunanLine(next, lang as never, false)
  return (
    <section className="mh-sec c3-next" aria-labelledby="c3-next-h" data-testid="mihrab-next">
      <TitleBand title={title} id="c3-next-h" />
      <a className="c3-next-main mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
        <span className="c3-next-name mh-next-name">{tt.prayers[next]}</span> <span className="c3-next-in mh-next-in">{when}</span>
      </a>
      {sunan && <p className="c3-sunan">{sunan.text}</p>}
      {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
      <p className="c3-sunan" data-testid="home-prayer-now">
        {nowShortText(state.now, lang as never, place.timeZone)}
      </p>
      <div className="c3-table" data-testid="mihrab-table">
        {/* order B in every language: Fajr on the left, Isha the last on the right */}
        <div className="c3-cells mh-cells" dir="ltr">
          {KINDS.map((k) => (
            <div key={k} className={`c3-cell mh-cell${k === next ? ' is-next' : ''}`} data-prayer={k} dir={langMeta(lang as never).dir}>
              {k === next && (
                <svg className="c3-cell-lat" aria-hidden="true" focusable="false">
                  <defs>
                    <Lattice id={`${id}c`} line="rgba(143,106,38,.45)" fill="rgba(255,250,236,.22)" sw={0.6} s={18} />
                  </defs>
                  <rect width="100%" height="100%" fill={`url(#${id}c)`} />
                </svg>
              )}
              <Fit className="c3-cell-name mh-cell-name">{tt.prayers[k]}</Fit>
              <Fit className="c3-cell-time mh-cell-time">{clockOf(times[k], lang, place.timeZone)}</Fit>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** «اسأل» in its double frame with the corner stars (`ask-corners`): AskCard as it is, the board's buttons. */
export function Codex3Ask({ children, dormant }: AskProps) {
  return (
    <div className={`c3-ask${dormant ? ' is-dormant' : ''}`} data-testid="mihrab-ask">
      {!dormant && (
        <span className="c3-corners" aria-hidden="true">
          {(['ts', 'te', 'bs', 'be'] as const).map((c) => (
            <svg key={c} className={`c3-corner is-${c}`} width="16" height="16" viewBox="-8 -8 16 16" focusable="false">
              <polygon points={starPts(0, 0, 8)} fill={G} stroke={GD} strokeWidth=".5" />
              <circle r="2.7" fill={LAP} />
            </svg>
          ))}
        </span>
      )}
      {children}
    </div>
  )
}

export const PARTS: LookChunk['PARTS'] = {
  'codex3-hero': { kind: 'hero', C: Codex3Hero, height: CODEX3_HB, cls: 'c3-hero', occasion: true, rulesTop: 505 },
  'next-lattice': { kind: 'next', C: Codex3Next },
  'ask-corners': { kind: 'ask', C: Codex3Ask, band: 'is-codex3' },
}
export const BODY = [] as const
export const bodySkin = () => ({ frame: (_id: string, card: ReactNode) => card })
