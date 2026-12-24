// The widget's own pieces for «يومك»'s cards (add-on 0072-add220 §3; boards «الرئيسية الجديدة» and «الكروت مفتوحة» in
// relay/w1/home-design/, every size and colour from tools/build.py): the lapis sky with the widget's stars (the same
// seeded steps as Theme.swift SkyStarField, sky-stars.ts) and its SkyLight by the time of day (NameViews.swift), the gold
// band, the paper with its inset gold frame, the round open button, the grade badge, the share pill and the dots.
// Ported, not redrawn: the pictures are the app's own files (/art/lapis3x.webp, /art/paper3x.webp, /art/medallion.png),
// drawn whole, never recompressed.
//
// How a card of «يومك» is drawn (useWMode): `old` outside «يومك» and at the expanded size (the section as it always
// was: no look is removed, add-on 0072-add222 §1); `folded` the whole card, one button that opens it; `head` the card's
// top while it is open (the same button, its arrow turned); `body` the rest of the open card under it (the frame's own
// body, YourDay.tsx); `preview` the folded card, inert, in the add list.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { useI18n } from '../../../i18n'
import { langDir } from '../../../../../shared/langs'
import { useDaySky } from '../../daily/day-clock'
import { placeStars, starPath, STAR_GOLD, STAR_HEART, STAR_HEART_RATIO, type SkyClear, type SkyStar } from '../../daily/names/sky-stars'
import { useCardView, type CardView } from '../yourday/Card'
import { lightOf, type Light } from './wcard-model'
import { CardSkeleton, OfflineNote, useOnline } from '../sky/full/states'
import { watchIdle } from '../sky/idle'
import './wcard.css'

export type WMode = 'old' | 'folded' | 'head' | 'body' | 'preview'

/** The way the card is drawn here (see the file's head). */
export function wModeOf(v: CardView | null): WMode {
  if (!v) return 'old'
  if (v.preview) return 'preview'
  if (v.compact) return v.expanded ? 'head' : 'folded'
  // The frame's own body (YourDay.tsx Frame: its view has no `controls`); an expanded-size card's head has them.
  return v.controls ? 'old' : 'body'
}
export const useWMode = () => wModeOf(useCardView())

/** The board's scale: a card's width over the widget board's 380 (Board.large). */
export const BOARD = 380

/** The widget's clear places are in the reading's order (right to left in Arabic): mirrored for a left-to-right page. */
const mirror = (c: SkyClear, rtl: boolean): SkyClear => (rtl ? { ...c, x: 1 - c.x - c.w } : c)

/** The SkyLight of NameViews.swift for a box of scale `s`: its layers as CSS backgrounds, each with its blend. The east
 *  is the reading's start: right in Arabic, left otherwise. */
export function skyLightLayers(light: Light, s: number, rtl: boolean): { background: string; blend: 'screen' | 'normal' }[] {
  const east = rtl ? 1 : 0
  const west = 1 - east
  const pc = (x: number) => `${Math.round(x * 1000) / 10}%`
  const rad = (r: number, x: number, y: number, stops: string) => `radial-gradient(circle ${Math.round(r * s)}px at ${pc(x)} ${pc(y)}, ${stops})`
  switch (light) {
    case 'fajr':
      return [{ background: 'linear-gradient(to top, rgba(222,228,244,.42) 0%, rgba(205,214,240,.16) 35%, rgba(205,214,240,0) 60%)', blend: 'screen' }]
    case 'morning':
      return [
        { background: rad(220, east * 0.8 + 0.1, 0.3, 'rgba(246,212,150,.38), rgba(246,212,150,0)'), blend: 'screen' },
        { background: 'rgba(66,96,204,.14)', blend: 'screen' },
      ]
    case 'dhuhr':
      return [
        { background: 'rgba(66,96,204,.26)', blend: 'screen' },
        { background: rad(180, 0.5, 0, 'rgba(248,226,170,.2), rgba(248,226,170,0)'), blend: 'screen' },
      ]
    case 'asr':
      return [
        { background: rad(200, west * 0.85 + 0.075, 0.78, 'rgba(240,176,100,.42), rgba(240,176,100,0)'), blend: 'screen' },
        { background: 'rgba(66,96,204,.08)', blend: 'screen' },
      ]
    case 'maghrib':
      return [
        { background: rad(230, west, 0.95, 'rgba(232,104,64,.55), rgba(150,70,140,.18), rgba(150,70,140,0)'), blend: 'screen' },
        { background: `linear-gradient(${rtl ? 'to bottom left' : 'to bottom right'}, rgba(10,22,64,.35), rgba(10,22,64,0) 60%)`, blend: 'normal' },
      ]
    default:
      return [{ background: 'linear-gradient(to bottom, rgba(10,22,64,.42), rgba(10,22,64,.1))', blend: 'normal' }]
  }
}

type Placed = { w: number; h: number; s: number; stars: SkyStar[] }

/** The lapis sky of a card's top: the painting's starless lapis, the widget's stars placed in the box's own size (seeded,
 *  clear of the places given), three of them twinkling (none with reduced motion), and the time's light over it. `--s`
 *  on the box is its scale, for the pieces inside. `as`: a span inside a button. */
export function WSky({ seed, clear, className, children, as = 'div', style, testId }: { seed: number; clear: SkyClear[]; className?: string; children?: ReactNode; as?: 'div' | 'span'; style?: CSSProperties; testId?: string }) {
  const { lang } = useI18n()
  const rtl = langDir(lang) === 'rtl'
  const box = useRef<HTMLElement>(null)
  const [placed, setPlaced] = useState<Placed | null>(null)
  const sky = useDaySky()
  const light = lightOf(sky.state)
  const key = JSON.stringify(clear)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const place = () => {
      const r = el.getBoundingClientRect()
      if (!(r.width > 0 && r.height > 0)) return
      const s = r.width / BOARD
      el.style.setProperty('--s', String(Math.round(s * 1000) / 1000))
      const cl = (JSON.parse(key) as SkyClear[]).map((c) => mirror(c, rtl))
      setPlaced({ w: r.width, h: r.height, s, stars: placeStars(r.width, r.height, s, cl, seed) })
    }
    place()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [seed, key, rtl])
  // The three twinkling stars rest with the sky (add-on 0072-add150 §2, idle.ts): 30 s without a sign of the reader and
  // they stop where they are (wcard.css, data-idle), and go on at the next touch, scroll or return to the app. Running at
  // rest, the cards' nine twinkles kept the web view drawing every frame (add-on 0072-add252 §1, the soak's idle home).
  useEffect(() => {
    const el = box.current
    if (!el) return
    return watchIdle((rest) => {
      if (rest) el.dataset.idle = '1'
      else delete el.dataset.idle
    })
  }, [])
  const Tag = as
  const still = placed?.stars.slice(3) ?? []
  const tw = placed?.stars.slice(0, 3) ?? []
  return (
    <Tag ref={box as never} className={`wc-sky${className ? ` ${className}` : ''}`} data-light={light} style={style} data-testid={testId} data-stars={placed?.stars.length ?? 0}>
      {placed && (
        <svg className="wc-stars" aria-hidden="true" focusable="false" viewBox={`0 0 ${placed.w} ${placed.h}`} preserveAspectRatio="none">
          <path d={still.map(starPath).join('')} fill={STAR_GOLD} />
          {still.map((x, i) => (
            <circle key={i} cx={x.x.toFixed(2)} cy={x.y.toFixed(2)} r={(x.r * STAR_HEART_RATIO).toFixed(2)} fill={STAR_HEART} />
          ))}
          {tw.map((x, i) => (
            <g key={`t${i}`} className="wc-tw" style={{ transformOrigin: `${x.x.toFixed(1)}px ${x.y.toFixed(1)}px`, animationDelay: `${i * 1.7}s` }}>
              <path d={starPath(x)} fill={STAR_GOLD} />
              <circle cx={x.x.toFixed(2)} cy={x.y.toFixed(2)} r={(x.r * STAR_HEART_RATIO).toFixed(2)} fill={STAR_HEART} />
            </g>
          ))}
        </svg>
      )}
      {skyLightLayers(light, placed?.s ?? 1, rtl).map((l, i) => (
        <span key={i} className="wc-light" aria-hidden="true" style={{ background: l.background, mixBlendMode: l.blend }} />
      ))}
      {children}
    </Tag>
  )
}

/** The gold band under the sky (the board's 3 px, #a77f33 → #f0d58f → #a77f33). */
export const GoldBand = () => <span className="wc-gold" aria-hidden="true" />

export const Chevron = ({ up = false, size = 18 }: { up?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
  </svg>
)
export function ChevronNext() {
  const { lang } = useI18n()
  return <ChevronNextIn ltr={langDir(lang) !== 'rtl'} />
}
const ChevronNextIn = ({ ltr }: { ltr: boolean }) => (
  <svg className={`wc-flip${ltr ? ' is-ltr' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M15 6l-6 6 6 6" />
  </svg>
)
export const ShareIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </svg>
)

/** The round open (or fold) mark, 44 × 44: on the paper, or on the sky. Drawn inside the card's own button. */
export const OpenMark = ({ up = false, sky = false }: { up?: boolean; sky?: boolean }) => (
  <span className={`wc-open${sky ? ' is-sky' : ''}`} aria-hidden="true">
    <Chevron up={up} />
  </span>
)

/** The grade badge (#2f6b4a on #dcefe3, its border #a9d4b8). */
export const Badge = ({ children, lang }: { children: ReactNode; lang?: string }) => (
  <span className="wc-badge" lang={lang} dir={lang ? langDir(lang as never) : undefined}>
    {children}
  </span>
)

/** «الشاهد ✦ …», «آية اليوم … البقرة ✦ ١٨٦»: the board's head row, its label in the heading gold, its meta muted. */
export const HeadRow = ({ label, meta, metaLang }: { label: ReactNode; meta?: ReactNode; metaLang?: string }) => (
  <span className="wc-headrow">
    <span className="wc-h">{label}</span>
    {meta != null && meta !== '' && (
      <span className="wc-meta" lang={metaLang} dir={metaLang ? langDir(metaLang as never) : undefined}>
        {meta}
      </span>
    )}
  </span>
)

/** The share pill (outlined) or «التالي» (filled, lapis), 44 px high. */
export function Pill({ children, filled = false, onClick, label, testId }: { children: ReactNode; filled?: boolean; onClick: (e: MouseEvent<HTMLButtonElement>) => void; label?: string; testId?: string }) {
  return (
    <button type="button" className={`wc-pill${filled ? ' is-filled' : ''}`} onClick={onClick} aria-label={label} data-testid={testId}>
      {children}
    </button>
  )
}

/** The page dots: the current one wider, in the heading gold (the first page at the reading's start). */
export const Dots = ({ n, cur }: { n: number; cur: number }) => (
  <span className="wc-dots" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => (
      <span key={i} className={i === cur ? 'is-cur' : undefined} />
    ))}
  </span>
)

/** A fold button at a card's foot: hands the tap to the card's head (the frame's one toggle), the focus with it. */
export function FoldButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="wc-fold"
      aria-label={label}
      onClick={(e) => {
        const head = e.currentTarget.closest('.yd-frame')?.querySelector<HTMLButtonElement>('[data-yd-head]')
        head?.click()
        head?.focus({ preventScroll: true })
        head?.scrollIntoView?.({ block: 'nearest' })
      }}
      data-testid="wc-fold"
    >
      <span className="wc-open" aria-hidden="true">
        <Chevron up />
      </span>
    </button>
  )
}

/** The card's one toggle, folded (the whole card) or open (its top): a button with aria-expanded and aria-controls on
 *  the body, as the compact line it replaces (yourday/Card.tsx HeaderCard). Inert in the add list's preview. */
export function CardButton({ mode, className, children, label, testId, part = 'whole' }: { mode: WMode; className: string; children: ReactNode; label?: string; testId?: string; part?: 'whole' | 'top' }) {
  const view = useCardView()
  const head = mode === 'head'
  if (mode === 'preview')
    return (
      <div className={`wc yd-kc ${className}`} data-testid={testId}>
        {children}
      </div>
    )
  return (
    <button
      type="button"
      // `yd-kc`: still the frame's header for «يومك»'s own code and tests (its long press, its focus, its 44 px)
      className={`wc yd-kc ${className}${head ? ' is-top' : ''}${part === 'top' ? ' is-part-top' : ''}`}
      aria-expanded={head}
      aria-controls={view?.controls}
      aria-label={label}
      data-state={head ? 'open' : 'folded'}
      onClick={() => view?.open()}
      data-testid={testId}
      data-yd-head=""
    >
      {children}
    </button>
  )
}

/** The open card's lower part, under its head: the same paper, frame and corners, continuing the head's. */
export const CardBody = ({ className, children, testId, label }: { className?: string; children: ReactNode; testId?: string; label?: string }) => (
  <section className={`wc wc-bottom${className ? ` ${className}` : ''}`} aria-label={label} data-testid={testId}>
    {children}
  </section>
)

/** A network card while its text has not come (add-on 0072-add223 «States», the sky's own pieces): offline, the quiet
 *  card «يظهر وحده حين يعود الاتصال بالإنترنت.» under its title; loading, its skeleton; a server's error, nothing. The
 *  card asks again by itself when the connection returns (`online` in its effect). */
export function Waiting({ title, failed, online }: { title: string; failed: boolean; online: boolean }) {
  const { lang } = useI18n()
  if (failed && !online)
    return (
      <div className="wc wc-quiet" data-testid="wc-offline">
        <OfflineNote lang={lang} title={title} />
      </div>
    )
  if (failed) return null
  return <CardSkeleton />
}
export { useOnline }
