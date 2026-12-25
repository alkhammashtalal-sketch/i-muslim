// «السماء الممتدّة ٢» (add-on 0072-add255 §3, board PremiumSky2): the big arc over layered mountains, the countdown,
// the glass bar to ask. Its own skins, in their own chunk (sky2): the sky base (`sky-page2`), the hero (`sky2-hero`,
// arc.tsx) and «الصلاة القادمة» as the glass card with the countdown ring and the golden Kaaba of §2.6 in place of
// the board's compass (`next-glass-ring`, rule 3), the occasion and the qibla's line under it. The ask bar, the tiles,
// the Name and the cards are the shared skins of arc.tsx; the foot is «السماء الممتدّة ١»'s (`footer-glass`).
import { useMemo, useRef, type ReactNode } from 'react'
import { numberLocale } from '../../../i18n'
import { useDayLine } from '../../daily/day-clock'
import { TODAY } from '../../daily/strings-today'
import { openToday } from '../../daily/Screen'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { useEidMorning } from '../../occasions-art/look'
import { cardName } from '../yourday/names'
import { roomTo, useFit } from '../mihrab/fit'
import { KINDS } from '../mihrab/sunpath'
import type { PrayerKey } from '../mihrab/geo'
import { clockOf } from '../mihrab/MihrabHome'
import type { HeroInfo, LookChunk, NextProps } from '../sections/parts'
import { ARC_HB, ArcBackdrop, ArcHero } from './arc'
import type { SkyKey } from '../mihrab/sunpath'
import './sky2.css'

/** The room from a text's start edge to the near edge of `stop` (a box of the same card the text must keep clear of,
 *  `gap` px from it), or the card's far edge (fit.ts roomTo) when the card has no such box. */
export function roomBefore(el: HTMLElement, frame: string, stop: string, gap: number): number {
  const room = roomTo(el, frame)
  const s = el.parentElement?.closest(frame)?.querySelector(stop)
  if (!s) return room
  const a = s.getBoundingClientRect()
  const e = el.getBoundingClientRect()
  const clear = getComputedStyle(el).direction === 'rtl' ? e.right - a.right - gap : a.left - e.left - gap
  return Math.max(0, Math.min(room, clear))
}

function Fit({ className, children, room, words, stop }: { className: string; children: ReactNode; room?: string; words?: boolean; stop?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  // room: a selector of the card whose far edge the text may run to (fit.ts roomTo); stop: a box of that card the text
  // ends before (the Kaaba, decision 411/5)
  useFit(r, room ? () => (r.current ? (stop ? roomBefore(r.current, room, stop, 10) : roomTo(r.current, room)) : 0) : undefined, [children], words)
  return (
    <span ref={r} className={`${className} mh-fit`}>
      {children}
    </span>
  )
}

/** «١٤:٥٢»: the time left as hours and minutes in the language's digits (the ring's centre). */
export function leftText(ms: number, lang: string) {
  const m = Math.max(0, Math.floor(ms / 60000))
  const nf = new Intl.NumberFormat(numberLocale(lang), { useGrouping: false })
  const nf2 = new Intl.NumberFormat(numberLocale(lang), { minimumIntegerDigits: 2, useGrouping: false })
  return `⁦${nf.format(Math.floor(m / 60))}:${nf2.format(m % 60)}⁩`
}

/** The share of the time from the prayer before to the next one that has passed (the ring's arc). */
export function passedOf(times: Record<PrayerKey, Date>, next: PrayerKey, nextAt: Date, now: Date) {
  const i = KINDS.indexOf(next)
  const prev = i > 0 ? times[KINDS[i - 1]].getTime() : times.isha.getTime() - 86_400_000
  const span = nextAt.getTime() - prev
  return span > 0 ? Math.min(1, Math.max(0, (now.getTime() - prev) / span)) : 0
}

/** «الصلاة القادمة» of «السماء الممتدّة ٢»: the ring, the prayer and its time, the Kaaba. Decision 411/5 (Talal 1 December
 *  03:03): the prayer's name and time run to the Kaaba's edge, 10 px clear of it, and wrap between their words there, as
 *  the board writes them on two lines, never under the Kaaba. `first`: build 34's form, the text running to the card's
 *  edge under the Kaaba, kept as the choice «… · الأصلي» (`next-glass-ring-first`). */
export function Sky2Next(props: NextProps) {
  return <Sky2NextOf {...props} first={false} />
}
export const Sky2NextFirst = (props: NextProps) => <Sky2NextOf {...props} first />

function Sky2NextOf({ lang, times, now, onCity, kaaba, kaabaLabel, occasion, first }: NextProps & { first: boolean }) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const place = line.place
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  // no line on the wait, nor Dhuhr's sunnahs, on the morning of an Eid announced (occasions-art/look.ts)
  const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false // eslint-disable-line react-hooks/rules-of-hooks
  const title = cardName('nextPrayer', lang as never)
  if (!place || !state || !times)
    return (
      <section className="g2-glass g2-next" data-testid="mihrab-next">
        <h2 className="g2-lbl">
          <Fit className="g2-lbl-t">{title}</Fit>
        </h2>
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
      </section>
    )
  const next = state.next.name as PrayerKey
  const sunan = sunanLine(next, lang as never, false)
  const passed = passedOf(times, next, state.next.at, now)
  const C = 2 * Math.PI * 34
  return (
    <>
      <section className="g2-glass g2-next is-ring" aria-labelledby="g2-next-h" data-testid="mihrab-next">
        <svg className="g2-ring" width="84" height="84" viewBox="0 0 84 84" aria-hidden="true" focusable="false" data-passed={passed.toFixed(2)}>
          <defs>
            <linearGradient id="g2-rg">
              <stop offset="0" stopColor="#b8913f" />
              <stop offset="1" stopColor="#f0c27a" />
            </linearGradient>
          </defs>
          <circle cx="42" cy="42" r="34" fill="none" stroke="rgba(19,48,107,.12)" strokeWidth="6" />
          <circle cx="42" cy="42" r="34" fill="none" stroke="url(#g2-rg)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(C * passed).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 42 42)" />
          <text x="42" y="47" textAnchor="middle" fontFamily="var(--mh-amiri)" fontWeight="700" fontSize="17" fill="#13306b">
            {leftText(state.next.at.getTime() - now.getTime(), lang)}
          </text>
        </svg>
        <a className="g2-next-mid mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
          <span className="g2-lbl" id="g2-next-h">
            <Fit className="g2-lbl-t">{title}</Fit>
          </span>
          <span className="g2-next-name mh-next-name">
            <Fit className="g2-next-name-t" room=".g2-next" stop={first ? undefined : '.g2-kaaba'} words>
              {tt.prayers[next]} {clockOf(times[next], lang, place.timeZone)}
            </Fit>
          </span>
          {sunan && !eidMorning && <span className="g2-sunan">{sunan.text}</span>}
          {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
          {!eidMorning && (
            <span className="g2-sunan" data-testid="home-prayer-now">
              {nowShortText(state.now, lang as never, place.timeZone)}
            </span>
          )}
        </a>
        {kaaba && <div className="g2-kaaba">{kaaba}</div>}
      </section>
      {(occasion || kaabaLabel) && (
        <div className="g2-under">
          {occasion}
          {kaabaLabel}
        </div>
      )}
    </>
  )
}

export const Sky2Hero = ({ d }: { d: HeroInfo }) => <ArcHero d={d} v={2} />
export const Sky2HeroFirst = ({ d }: { d: HeroInfo }) => <ArcHero d={d} v={2} first />
export const Sky2Base = ({ sky }: { sky: SkyKey }) => <ArcBackdrop sky={sky} v={2} />

export const PARTS: LookChunk['PARTS'] = {
  'sky-page2': { kind: 'base', C: Sky2Base },
  'sky2-hero': { kind: 'hero', C: Sky2Hero, height: ARC_HB[2], cls: 'g2-hero' },
  'sky2-hero-first': { kind: 'hero', C: Sky2HeroFirst, height: ARC_HB[2], cls: 'g2-hero' },
  'next-glass-ring': { kind: 'next', C: Sky2Next, qibla: true },
  'next-glass-ring-first': { kind: 'next', C: Sky2NextFirst, qibla: true },
}
export const BODY = [] as const
export const bodySkin = () => ({ frame: (_id: string, card: ReactNode) => card })
