// The words over a ready look's picture (coordinator's decision on Talal 16 Dec §1): the picture is the look's ground
// with no word in it (web/public/looks/<look>-<dir>-day.webp, one per look and reading direction, and a night's where
// drawn; made when the app is built by web/scripts/looks-pictures.ts), and each word the page writes there is set over it, live, in the reader's
// language, with the reader's city, day, Hijri date and next prayer: where the page sets it and as it sets it (the
// places and the type, measured on the page itself and kept in pictures.json), from the same functions the home's own
// page calls. A few spans and one small drawing per preview; no copy of the page, nothing fetched. The type is the
// page's own, with the reader's interface fonts after its faces (never the bare system fonts, which draw Bengali and
// Devanagari as empty boxes in the iOS 26.3 web view), growing with the reader's text size where the page's does, and a
// line of the page that has one line keeps it: it shrinks to fit, then ends in an ellipsis (CLAUDE.md §8.3).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Lang } from '../../../../../shared/api'
import { numberLocale } from '../../../i18n'
import { shortNativeName } from '../../lang/served'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { useDayLine } from '../../daily/day-clock'
import { useHijriOffset } from '../../daily/hijri-offset'
import { useEids } from '../../../occasions/eid-store'
import { usePlace, usePlaceName } from '../../daily/place'
import { TODAY } from '../../daily/strings-today'
import { duration, fill } from '../../daily/format'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { cardHijri, occasionWhen } from '../occasions'
import { HOME } from '../strings'
import { cardName } from '../yourday/names'
import { mihrabText } from '../mihrab/strings'
import { KINDS, phaseOf } from '../mihrab/sunpath'
import { fitOf } from '../mihrab/fit'

/** What a word of the page is (the generator names each by the page's own classes and test ids). */
export type Slot = 'lang' | 'city' | 'hday' | 'hmonth' | 'gdate' | 'occ' | 'qlabel' | 'nextTitle' | 'nextName' | 'nextNameAt' | 'nextIn' | 'sunan' | 'now' | `arc:${string}`
/** A box of a word's frame, with its type as the page computes it (only what differs from its parent's), its word if it
 *  holds one, and the boxes under it that lead to words. `fit`: a text the page shrinks to its room (mihrab/fit.ts). */
/** `tx`: its size grows with the reader's text size, as the page's does there (its CSS in rem). */
export type WordNode = { st: Record<string, string>; s?: Slot; fit?: 1; bdi?: 1; tx?: 1; k?: WordNode[] }
/** The light of the day the ground is drawn in (the home's own: sunpath.ts phaseOf). */
export type Phase = 'day' | 'night'
/** Where a frame stands at the board's 430: its left (l), right (r) or centre (cx) as it grows with a longer word,
 *  its top (t) or middle (cy), its width (w) and height (h) when they do not grow, its room (mw), its scale (k). */
export type WordFrame = { at: { l?: number; r?: number; cx?: number; t?: number; cy?: number; w?: number; h?: number; mw?: number; k?: number }; n: WordNode }
/** A word of the sun's path (SVG), at its point with its own paint. */
export type ArcWord = { s: Slot; x: number; y: number; a: 'start' | 'middle' | 'end'; fs: number; fw: string; fill: string; stroke: string; sw: number }
export type LookWords = { html: WordFrame[]; arc: ArcWord[] }

const STAND_IN = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة' }

/** A time as the page's path and table write it (MihrabHome clockOf: the hour and minute, no «ص/م»). */
export function clockOf(d: Date, lang: string, timeZone: string) {
  return new Intl.DateTimeFormat(numberLocale(lang), { hour: 'numeric', minute: '2-digit', timeZone })
    .formatToParts(d)
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim()
}

/** The words of the reader's page now, by slot (as MihrabHome, Codex1Next and Sky1Next write them). */
export function useThumbWords(lang: string): { words: Partial<Record<Slot, string>>; phase: Phase } {
  const line = useDayLine()
  const [saved] = usePlace()
  const place = line.place ?? saved
  const where = place ?? STAND_IN
  const placeName = usePlaceName(place)
  const offset = useHijriOffset()
  const eids = useEids()
  const now = line.now
  // a word changes with the minute at most
  const minute = Math.floor(now.getTime() / 60_000)
  return useMemo(() => {
    const L = lang as Lang
    const tt = TODAY[L] ?? TODAY.en
    const times = line.today ?? dayTimes(where, ymdIn(now, where.timeZone))
    const { disc: hijri, occasion: occ, unsaid } = cardHijri(lang, now, offset, eids)
    const s = HOME[L] ?? HOME.en
    const w: Partial<Record<Slot, string>> = {
      lang: shortNativeName(lang),
      city: place ? (placeName ?? undefined) : lang === 'ar' ? STAND_IN.name : undefined,
      gdate: new Intl.DateTimeFormat(numberLocale(lang, { ca: 'gregory' }), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now),
      qlabel: mihrabText(L).tapToEnable,
      nextTitle: cardName('nextPrayer', L),
    }
    if (hijri) {
      w.hday = hijri.day
      w.hmonth = `${hijri.month} ${hijri.year.replace(/(\S)هـ$/, '$1 هـ')}`
    }
    if (occ && !unsaid) w.occ = `✦ ${s.occ.names[occ.occasion.key]} ${occasionWhen(occ.days, s.occ, L)}`
    const names = tt.prayers as Record<string, string>
    for (const k of KINDS) w[`arc:${k}`] = `${names[k]} ${clockOf(times[k], lang, where.timeZone)}`
    const state = place && line.today ? prayerState(place, now, line.prefs, line.today) : null
    if (state) {
      const nk = state.next.name
      w.nextName = names[nk]
      w.nextNameAt = `${names[nk]} ${clockOf(state.next.at, lang, place!.timeZone)}`
      w.nextIn = fill(tt.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), L, tt) })
      w.sunan = sunanLine(nk, L, false)?.text
      w.now = nowShortText(state.now, L, place!.timeZone)
    }
    return { words: w, phase: phaseOf(times, now) }
  }, [lang, minute, place, placeName, offset, eids, line.today, line.prefs]) // eslint-disable-line react-hooks/exhaustive-deps
}

const slotsOf = (n: WordNode): Slot[] => [...(n.s ? [n.s] : []), ...(n.k ?? []).flatMap(slotsOf)]

/** A box's type: its sizes grow with the reader's text size where the page's do. */
function typeOf(n: WordNode): CSSProperties {
  const st = { ...n.st } as Record<string, string>
  if (n.tx) for (const k of ['fontSize', 'lineHeight']) if (st[k]?.endsWith('px')) st[k] = `calc(${st[k]} * var(--bd-tx, 1))`
  return st as CSSProperties
}

/** The page's lines that hold one line: the city and the dates (CLAUDE.md §8.3; a longer one shrinks, then ends in an
 *  ellipsis, and never runs over the line under it). */
const ONE_LINE: ReadonlySet<string> = new Set(['city', 'hmonth', 'gdate'])

function Word({ n, words }: { n: WordNode; words: Partial<Record<Slot, string>> }) {
  const Tag = n.bdi ? 'bdi' : 'span'
  const t = typeOf(n)
  const one = !!n.s && !n.k && ONE_LINE.has(n.s)
  return (
    <Tag className={one ? 'is-one' : undefined} style={t} data-fit={n.fit} data-one={one ? 1 : undefined} data-fs={t.fontSize as string | undefined}>
      {n.s ? words[n.s] : null}
      {n.k?.map((c, i) => <Word key={i} n={c} words={words} />)}
    </Tag>
  )
}

/** The reader's text size against the page's own 16 px (src/text-size.ts sets the root's size). */
const textScale = () => (typeof document === 'undefined' ? 1 : parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1)
const px = (v: string) => parseFloat(v) || 0

/** The words over one picture, at the board's 430 scaled to the preview's width `bw`. */
export function ThumbWords({ look, words, bw, lang, dir }: { look: LookWords; words: Partial<Record<Slot, string>>; bw: number; lang: string; dir: 'rtl' | 'ltr' }) {
  const ref = useRef<HTMLSpanElement>(null)
  const tx = textScale()
  // a text the page shrinks to its room is shrunk here the same way (the page's own rule, mihrab/fit.ts); a line of the
  // page that has one line (a frame of fixed height: the city, the dates) keeps it, shrinks, then ends in an ellipsis
  useLayoutEffect(() => {
    for (const el of ref.current?.querySelectorAll<HTMLElement>('[data-fit], [data-one]') ?? []) {
      // its own size again (the page's, or inherited) before it is measured
      if (el.dataset.fs) el.style.fontSize = el.dataset.fs
      else el.style.removeProperty('font-size')
      const base = px(getComputedStyle(el).fontSize)
      const frame = el.closest<HTMLElement>('.bd-word')!
      const root = el === frame
      const parent = root ? el : el.parentElement!
      const cs = getComputedStyle(parent)
      const pad = px(cs.paddingLeft) + px(cs.paddingRight)
      // its room: its frame's inner width; a word inside a frame that grows may take the frame's spare room
      const frameRoom = Number(frame.dataset.room ?? 0) - (root ? pad : 0)
      const inner = parent.clientWidth - pad
      const room = root ? (frame.style.width && frame.style.width !== 'max-content' ? inner : frameRoom) : Math.max(inner, Math.min(frameRoom, inner + (frameRoom - frame.clientWidth)))
      const ws = el.style.whiteSpace
      el.style.whiteSpace = 'nowrap'
      const natural = el.scrollWidth - (root ? pad : 0)
      const { scale, wrap } = fitOf(natural, room)
      el.style.whiteSpace = wrap && !el.dataset.one ? 'normal' : ws || (el.dataset.one ? 'nowrap' : '')
      if (scale < 1) el.style.fontSize = `${base * scale}px`
    }
  }, [words, bw, tx])
  return (
    <span ref={ref} className="bd-thumb-words" style={{ transform: `scale(${bw / 430})`, ['--bd-tx' as string]: tx }} dir={dir} lang={lang}>
      {look.html.map((f, i) => {
        if (!slotsOf(f.n).some((s) => words[s])) return null
        const a = f.at
        const n = f.n
        const tf = [a.cx != null ? 'translateX(-50%)' : '', a.cy != null ? 'translateY(-50%)' : '', a.k ? `scale(${a.k})` : ''].join(' ').trim()
        // a frame that grows takes its words' width, up to its room (not the room the screen's edge leaves it)
        const at: CSSProperties = { left: a.l ?? a.cx, right: a.r, top: a.t ?? a.cy, width: a.w ?? 'max-content', height: a.h, maxWidth: a.mw, transform: tf || undefined }
        // one line: a frame of the page's fixed height holding its word itself, or the city or a date
        const one = !!n.s && !n.k && (a.h != null || ONE_LINE.has(n.s)) && (a.w ?? a.mw) != null
        const Tag = n.bdi ? 'bdi' : 'span'
        const t = typeOf(n)
        return (
          <Tag key={i} className={`bd-word${one ? ' is-one' : ''}`} style={{ ...t, ...at }} data-fs={t.fontSize as string | undefined} data-fit={n.fit} data-one={one ? 1 : undefined} data-room={a.w ?? a.mw}>
            {n.s ? words[n.s] : null}
            {n.k?.map((c, j) => <Word key={j} n={c} words={words} />)}
          </Tag>
        )
      })}
      {look.arc.length > 0 && (
        <svg className="bd-thumb-arc" width="430" height="645" viewBox="0 0 430 645" aria-hidden="true" focusable="false">
          {look.arc.map((a, i) =>
            words[a.s] ? (
              <text key={i} x={a.x} y={a.y} textAnchor={a.a} fontFamily="'IBM Plex Sans Arabic', var(--font-ui)" fontWeight={a.fw} fontSize={a.fs} fill={a.fill} stroke={a.stroke} strokeWidth={a.sw} paintOrder="stroke">
                {words[a.s]}
              </text>
            ) : null,
          )}
        </svg>
      )}
    </span>
  )
}

/** The preview's width as drawn (the grid stretches the cards). */
export function useWidth(el: HTMLElement | null, w: number) {
  const [bw, setBw] = useState(w)
  useEffect(() => {
    if (!el) return
    const set = () => el.clientWidth > 0 && setBw(el.clientWidth)
    set()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [el])
  return bw
}

