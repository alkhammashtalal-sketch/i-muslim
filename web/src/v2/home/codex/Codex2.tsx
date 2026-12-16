// «المخطوطة المذهّبة ٢» (add-on 0072-add255 §3, board PremiumCodex2): a gilded mihrab window over the sky, the mushaf's
// margin, and every title as a lapis cartouche. Its section skins, in their own chunk (codex2): the hero (the lapis
// with its gold stars round the pointed window, the header, the date and the occasion), the band with the golden
// Kaaba is the default look's own (`band-kaaba`, §2.6, rule 3), «الصلاة القادمة» as the gilded table (`next-gilded`,
// the framed five cells in order B, the next one in gold), «اسأل» in its double frame (`ask-codex2`), «يومك»'s tiles as
// khatams (`tiles-khatam`: the square and the diamond round a lapis disc), the Name in its lapis arch (`name-arch`),
// each card under its lapis cartouche (`cards-codex2`); the foot is the colophon (`footer-colophon`). Sizes, colours
// and paths are the board's (relay/w1/0072-review-queue/home-final/local/PremiumCodex2.local.html).
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { langMeta } from '../../../i18n'
import { useDayLine } from '../../daily/day-clock'
import { TODAY } from '../../daily/strings-today'
import { duration, fill } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { cardName } from '../yourday/names'
import type { CardId } from '../yourday/model'
import type { YourDaySkin } from '../sections/context'
import { FIT_MIN, laidOut, useFit } from '../mihrab/fit'
import { KINDS, THEMES } from '../mihrab/sunpath'
import type { PrayerKey } from '../mihrab/geo'
import { clockOf, Framed } from '../mihrab/MihrabHome'
import { skyAt, type AskProps, type HeroInfo, type LookChunk, type NextProps } from '../sections/parts'
import GEO from './codex2.gen.json'
import './codex2.css'

/** The hero's height at the board's 430 (the band's gold bar starts at 462; the band overlaps it by 8). */
export const CODEX2_HB = 470

function Fit({ className, children, lang }: { className: string; children: ReactNode; lang?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`} lang={lang}>
      {children}
    </span>
  )
}

const WINDOW = 'M392 470 L392 250 C392 170 330 118 262 96 C240 89 224 78 215 58 C206 78 190 89 168 96 C100 118 38 170 38 250 L38 470'

/** The hero (board: the sky 470 high, the lapis round the window, the header at 44, the date at 150). */
export function Codex2Hero({ d }: { d: HeroInfo }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [d.lang])
  const h = d.header
  const at = skyAt(d.sky, THEMES)
  const dir = langMeta(d.lang as never).dir
  const g = [d.gDate, d.weather && d.temp ? `${d.weather} ${d.temp}` : d.weather].filter(Boolean).join(' ✦ ')
  return (
    <div className="c2-hero-in" data-testid="codex2-hero">
      <div className="c2-sky" aria-hidden="true" data-ground="" style={at.bg ? { background: at.bg } : undefined} data-sky={d.sky}>
        <img className="c2-cl" src="/sky/cloud-alto.webp" alt="" style={{ width: 640, left: -130, top: -60, ...at.cloud(0.32) }} draggable={false} />
        <img className="c2-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 780, left: -260, top: 340, ...at.cloud(0.9) }} draggable={false} />
        <img className="c2-cl" src="/sky/cloud-wisp.webp" alt="" style={{ width: 520, left: 120, top: 60, ...at.cloud(0.45), transform: 'scaleX(-1)' }} draggable={false} />
        <div className="c2-veil" />
      </div>
      <svg className="c2-frame" width="430" height="470" viewBox="0 0 430 470" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="c2-lap" patternUnits="userSpaceOnUse" width="430" height="470">
            <image href="/art/sky-lapis.png" width="430" height="470" preserveAspectRatio="xMidYMid slice" />
          </pattern>
          <linearGradient id="c2-gl" x1="0" x2="1">
            <stop offset="0" stopColor="#8f6a26" />
            <stop offset=".5" stopColor="#f0d58f" />
            <stop offset="1" stopColor="#8f6a26" />
          </linearGradient>
        </defs>
        <path d={`M0 0 L430 0 L430 470 ${WINDOW.replace(/^M/, 'L')} L0 470 Z`} fill="url(#c2-lap)" fillRule="evenodd" data-ground="" />
        {(GEO.heroStars as number[][]).map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#e2c27c" opacity=".85" />
        ))}
        <path d={WINDOW} fill="none" stroke="url(#c2-gl)" strokeWidth="3" />
        <path d="M384 470 L384 252 C384 177 326 128 260 106 C238 99 223 89 215 72 C207 89 192 99 170 106 C104 128 46 177 46 252 L46 470" fill="none" stroke="#e2c27c" strokeWidth=".9" opacity=".9" />
        <path d="M0 126 L168 126" stroke="#b8913f" strokeWidth=".8" opacity=".6" />
        <path d="M262 126 L430 126" stroke="#b8913f" strokeWidth=".8" opacity=".6" />
      </svg>
      <header className="c2-head" dir={dir}>
        <h1 className="c2-brand">
          <span className="wordmark" lang="ar" aria-hidden={d.lang !== 'ar' || undefined}>
            مسلم
          </span>
          {d.lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
        </h1>
        <button type="button" className="c2-lang" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
          <span ref={btnRef} className="mh-fit">
            {h.langLabel}
          </span>
        </button>
        <button type="button" className="c2-set" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f6ecd2" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>
      <div className="c2-date" data-testid="mihrab-date" dir={dir}>
        {d.city && <p className="c2-city mh-city">{d.city}</p>}
        {d.hijri && (
          <>
            <p className="c2-hday">{d.hijri.day}</p>
            <p className="c2-hmonth">
              {d.hijri.month} {d.hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
            </p>
          </>
        )}
        <p className="c2-gdate">{g}</p>
        {d.occasion}
      </div>
    </div>
  )
}

/** The lapis cartouche of every title (the board's 44-high hexagon, its width from the measured title: 200 at least,
 *  the title + 100; the text-in-frame rule: the title shrinks to 85 %, then wraps, and the cartouche grows with it). */
export function Cartouche({ title, id }: { title: string; id?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const span = useRef<HTMLSpanElement>(null)
  const [g, setG] = useState({ w: 200, h: 44, fit: 1, wrap: false })
  useLayoutEffect(() => {
    const el = box.current
    const sp = span.current
    if (!el || !sp) return
    // in a hidden frame (a «يومك» card waiting for its text) the title has no width: the geometry stays as it is and
    // the title is measured at once when its frame appears (as fit.ts watchFit does)
    let hidden = false
    const measure = () => {
      hidden = !laidOut(sp)
      if (hidden) return
      // the room: the parent's content box (its padding is the page's margin)
      const par = el.parentElement
      const cs = par ? getComputedStyle(par) : null
      const room = Math.max(160, par ? par.clientWidth - parseFloat(cs!.paddingLeft) - parseFloat(cs!.paddingRight) : 370)
      // the title's natural width at full size, on one line (React's own inline values put back after)
      const prevWs = sp.style.whiteSpace
      const prevFs = sp.style.fontSize
      sp.style.whiteSpace = 'nowrap'
      sp.style.fontSize = '20px'
      const tw = sp.scrollWidth
      let fit = 1
      let wrap = false
      if (tw + 100 > room) {
        fit = Math.max(FIT_MIN, (room - 100) / tw)
        wrap = tw * fit + 100 > room
      }
      sp.style.whiteSpace = prevWs
      sp.style.fontSize = prevFs
      const w = Math.round(Math.min(room, Math.max(200, tw * fit + 100)))
      setG({ w, h: 44, fit, wrap })
      requestAnimationFrame(() => {
        const th = sp.getBoundingClientRect().height
        setG((o) => ({ ...o, h: Math.max(44, Math.ceil(th + 16)) }))
      })
    }
    measure()
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts
    fonts?.ready?.then(measure, () => undefined)
    // again when the column changes, and when the title's own font arrives (its box changes: Amiri is loaded on use,
    // after fonts.ready may already have settled)
    let last = ''
    const check = () => {
      const key = `${el.parentElement?.clientWidth}|${sp.scrollWidth}|${getComputedStyle(sp).fontFamily}`
      if (key !== last) (last = key), measure()
    }
    const again = () => (hidden ? check() : requestAnimationFrame(check))
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(again) : null
    if (el.parentElement) ro?.observe(el.parentElement)
    ro?.observe(sp)
    const fs = (document as Document & { fonts?: { addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void } }).fonts
    fs?.addEventListener?.('loadingdone', again)
    return () => {
      ro?.disconnect()
      fs?.removeEventListener?.('loadingdone', again)
    }
  }, [title])
  const { w, h } = g
  const m = h / 2
  return (
    <div ref={box} className="c2-cart" style={{ width: w, height: h }} data-frame="">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
        <path d={`M22 2 L${w - 22} 2 L${w - 2} ${m} L${w - 22} ${h - 2} L22 ${h - 2} L2 ${m} Z`} fill="url(#c2-cart-lap)" stroke="#b8913f" strokeWidth="1.6" />
        <path d={`M25 6 L${w - 25} 6 L${w - 7} ${m} L${w - 25} ${h - 6} L25 ${h - 6} L7 ${m} Z`} fill="none" stroke="#e2c27c" strokeWidth=".7" />
      </svg>
      <h2 className="c2-cart-h" id={id}>
        <span ref={span} className={`c2-cart-t${g.wrap ? ' is-wrap' : ''}`} style={{ fontSize: `${(20 * g.fit).toFixed(2)}px` }}>
          {title}
        </span>
      </h2>
    </div>
  )
}

/** The one lapis pattern the cartouches share. */
const CartDefs = () => (
  <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
    <defs>
      <pattern id="c2-cart-lap" patternUnits="userSpaceOnUse" width="200" height="200">
        <image href="/art/sky-lapis.png" width="200" height="200" preserveAspectRatio="xMidYMid slice" />
      </pattern>
    </defs>
  </svg>
)

/** «الصلاة القادمة» as the gilded table (`next-gilded`): the cartouche, the prayer and «بعد …», the sunan line, then the
 *  five framed cells in order B, the next one in gold. */
export function Codex2Next({ lang, times, now, onCity }: NextProps) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const place = line.place
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  const title = cardName('nextPrayer', lang as never)
  if (!place || !state || !times)
    return (
      <section className="c2-next" aria-labelledby="c2-next-h" data-testid="mihrab-next">
        <CartDefs />
        <Cartouche title={title} id="c2-next-h" />
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
      </section>
    )
  const next = state.next.name as PrayerKey
  const when = fill(tt.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), lang as never, tt) })
  const sunan = sunanLine(next, lang as never, false)
  return (
    <section className="c2-next" aria-labelledby="c2-next-h" data-testid="mihrab-next">
      <CartDefs />
      <Cartouche title={title} id="c2-next-h" />
      <a className="c2-next-main mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
        <span className="c2-next-name mh-next-name">{tt.prayers[next]}</span> <span className="c2-next-in mh-next-in">{when}</span>
      </a>
      {sunan && <p className="c2-sunan">{sunan.text}</p>}
      {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
      <p className="c2-sunan" data-testid="home-prayer-now">
        {nowShortText(state.now, lang as never, place.timeZone)}
      </p>
      <div className="c2-table" data-testid="mihrab-table">
        {/* order B in every language: Fajr on the left, Isha the last on the right */}
        <div className="c2-cells mh-cells" dir="ltr">
          {KINDS.map((k) => (
            <div key={k} className={`c2-cell mh-cell${k === next ? ' is-next' : ''}`} data-prayer={k} dir={langMeta(lang as never).dir}>
              <Fit className="c2-cell-name mh-cell-name">{tt.prayers[k]}</Fit>
              <Fit className="c2-cell-time mh-cell-time">{clockOf(times[k], lang, place.timeZone)}</Fit>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** «اسأل» in the board's double frame (`ask-codex2`). */
export function Codex2Ask({ children, dormant }: AskProps) {
  return (
    <div className={`c2-ask${dormant ? ' is-dormant' : ''}`} data-testid="mihrab-ask">
      {children}
    </div>
  )
}

/** The Name in its lapis arch (`name-arch`): the round top, the gold and lapis rings, the stars and the glow. */
function NameArch({ children }: { children: ReactNode }) {
  return (
    <Framed className="c2-name" testId="mihrab-name">
      <div className="c2-arch">
        <svg className="c2-arch-stars" viewBox="0 0 370 330" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
          {(GEO.nameStars as number[][]).map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
          ))}
          {(GEO.nameSparkles as [string, number][]).map(([dd, o], i) => (
            <path key={i} d={dd} fill="#fff" opacity={o} />
          ))}
        </svg>
        <div className="c2-arch-glow" aria-hidden="true" data-decor="" />
        <div className="c2-arch-in">{children}</div>
      </div>
    </Framed>
  )
}

/** «يومك» framed by this look. */
export function codex2Skin(lang: string, skins: { tiles: string; name: string; cards: string }): YourDaySkin {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  return {
    tiles: skins.tiles === 'tiles-khatam' ? 'line' : undefined,
    frame: (id, card) => {
      if (id === 'shortcuts')
        return skins.tiles === 'tiles-khatam' ? (
          <section className="c2-tiles" data-testid="mihrab-tiles" data-khatam="">
            <CartDefs />
            <Cartouche title={tt.todayTitle} />
            {card}
          </section>
        ) : (
          card
        )
      if (id === 'name') return skins.name === 'name-arch' ? <NameArch>{card}</NameArch> : card
      if (skins.cards !== 'cards-codex2') return card
      return (
        <Framed className="c2-card mh-card" cardSkin={id} testId={`mihrab-card-${id}`}>
          <CartDefs />
          <Cartouche title={cardName(id as CardId, lang as never)} />
          {card}
        </Framed>
      )
    },
  }
}

export const PARTS: LookChunk['PARTS'] = {
  'codex2-hero': { kind: 'hero', C: Codex2Hero, height: CODEX2_HB, cls: 'c2-hero', occasion: true, rulesTop: 470 },
  'next-gilded': { kind: 'next', C: Codex2Next },
  'ask-codex2': { kind: 'ask', C: Codex2Ask, band: 'is-codex2' },
}
export const BODY = ['tiles-khatam', 'name-arch', 'cards-codex2'] as const
export const bodySkin = codex2Skin
