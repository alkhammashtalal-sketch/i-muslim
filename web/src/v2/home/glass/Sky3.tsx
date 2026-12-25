// «السماء الممتدّة ٣» (add-on 0072-add255 §3, board PremiumSky3): the sky follows the time, the sun's path draws itself
// on open, the strip of the five prayers, the new glass. Its own skins, in their own chunk (sky3): the sky base
// (`sky-page3`), the hero (`sky3-hero`, arc.tsx), and «الصلاة القادمة» as the glass card with the golden Kaaba of
// §2.6 (rule 3) and the five prayers' strip with the sun's glyphs in order B (`next-glass-strip`, «شريط الزجاج», rule
// 1), the occasion under it. The ask bar with its suggested question, the tiles, the Name and the cards are the shared
// skins of arc.tsx; the foot is «السماء الممتدّة ١»'s (`footer-glass`).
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
import { roomTo, useFit } from '../mihrab/fit'
import { KINDS, type SkyKey } from '../mihrab/sunpath'
import type { PrayerKey } from '../mihrab/geo'
import { clockOf, Glyph } from '../mihrab/MihrabHome'
import type { HeroInfo, LookChunk, NextProps } from '../sections/parts'
import { ARC_HB, ArcBackdrop, ArcHero } from './arc'
import './sky3.css'

function Fit({ className, children, room }: { className: string; children: ReactNode; room?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  // room: a selector of the card whose far edge the text may run to (fit.ts roomTo)
  useFit(r, room ? () => (r.current ? roomTo(r.current, room) : 0) : undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`}>
      {children}
    </span>
  )
}

/** The glyphs' colours on the board: the next one's in amber, Isha's in night blue, the others' in gold. */
const glyphColor = (k: PrayerKey, next: PrayerKey) => (k === next ? '#e09a3c' : k === 'isha' ? '#3d4a66' : '#9a7a3c')

export function Sky3Next({ lang, times, now, onCity, kaaba, kaabaLabel, occasion }: NextProps) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const place = line.place
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  // no line on the wait, nor Dhuhr's sunnahs, on the morning of an Eid announced (occasions-art/look.ts)
  const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false // eslint-disable-line react-hooks/rules-of-hooks
  const title = cardName('nextPrayer', lang as never)
  const clock = (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7a5a24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
  if (!place || !state || !times)
    return (
      <section className="g3-glass g3-next" data-testid="mihrab-next">
        <h2 className="g3-lbl">
          {clock}
          <Fit className="g3-lbl-t">{title}</Fit>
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
    <>
      <section className="g3-glass g3-next" aria-labelledby="g3-next-h" data-testid="mihrab-next">
        <div className="g3-next-top">
          <a className="g3-next-main mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
            <span className="g3-lbl" id="g3-next-h">
              {clock}
              <Fit className="g3-lbl-t">{title}</Fit>
            </span>
            <span className="g3-next-row">
              <span className="g3-next-name mh-next-name">
                <Fit className="g3-next-name-t" room=".g3-next-top">
                  {tt.prayers[next]}
                </Fit>
              </span> <span className="g3-next-in mh-next-in">{when}</span>
            </span>
            {sunan && !eidMorning && <span className="g3-sunan">{sunan.text}</span>}
            {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
            {!eidMorning && (
              <span className="g3-sunan" data-testid="home-prayer-now">
                {nowShortText(state.now, lang as never, place.timeZone)}
              </span>
            )}
          </a>
          {kaaba && (
            <div className="g3-kaaba">
              {kaaba}
              {kaabaLabel}
            </div>
          )}
        </div>
        <div className="g3-rule" aria-hidden="true" />
        {/* order B in every language: Fajr on the left, Isha the last on the right */}
        <div className="g3-strip mh-cells" dir="ltr" data-testid="mihrab-table">
          {KINDS.map((k) => (
            <div key={k} className={`g3-cell mh-cell${k === next ? ' is-next' : ''}`} data-prayer={k} dir={langMeta(lang as never).dir}>
              <Fit className="g3-cell-name mh-cell-name">{tt.prayers[k]}</Fit>
              <span className="g3-cell-g">
                <Glyph k={k} color={glyphColor(k, next)} />
              </span>
              <Fit className="g3-cell-time mh-cell-time">{clockOf(times[k], lang, place.timeZone)}</Fit>
            </div>
          ))}
        </div>
      </section>
      {occasion && <div className="g3-under">{occasion}</div>}
    </>
  )
}

export const Sky3Hero = ({ d }: { d: HeroInfo }) => <ArcHero d={d} v={3} />
export const Sky3HeroFirst = ({ d }: { d: HeroInfo }) => <ArcHero d={d} v={3} first />
export const Sky3Base = ({ sky }: { sky: SkyKey }) => <ArcBackdrop sky={sky} v={3} />

export const PARTS: LookChunk['PARTS'] = {
  'sky-page3': { kind: 'base', C: Sky3Base },
  'sky3-hero': { kind: 'hero', C: Sky3Hero, height: ARC_HB[3], cls: 'g2-hero' },
  'sky3-hero-first': { kind: 'hero', C: Sky3HeroFirst, height: ARC_HB[3], cls: 'g2-hero' },
  'next-glass-strip': { kind: 'next', C: Sky3Next, qibla: true },
}
export const BODY = [] as const
export const bodySkin = () => ({ frame: (_id: string, card: ReactNode) => card })
