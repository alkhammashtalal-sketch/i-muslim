// «السماء في المحراب», the default look of the home (add-on 0072-add255 §2, board HomeFinal2; Talal 26 November 14:19
// «موافق», 14:25 «نضيفها في 1.3.1»), in its own chunk (App.tsx loads it only for this look). Its sections' skins
// (sections/registry.ts): the hero (Hero.tsx), the band with the golden Kaaba (Kaaba.tsx), the next prayer with the
// sun-position glyphs in order B, the question box in its double frame, and «يومك» (tiles, the Name, the day's cards)
// framed by YourDaySkinCtx; then the colophon. Behaviour and data live once: the app's AskCard, Home, YourDay, the day
// clock, the qibla gem's compass. Motion (CLAUDE.md §11 exceptions in Talal's approved board, listed for him): the
// arch's one glint (3.2 s) and the path's drawing (2.4 s, then the sun 1.1 s) on open; the clouds' slow drift; all off
// with reduced motion, and the drift paused at rest and off screen.
import { cloneElement, isValidElement, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode, type RefObject } from 'react'
import { langMeta, numberLocale, useI18n } from '../../../i18n'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { useHijriOffset } from '../../daily/hijri-offset'
import { useDayLine } from '../../daily/day-clock'
import { PlaceSheet, usePlace, usePlaceName } from '../../daily/place'
import { TODAY } from '../../daily/strings-today'
import { courtLine } from '../../daily/court-line'
import { duration, fill, timeOf } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { useEids } from '../../../occasions/eid-store'
import { countSepOf } from '../../../i18n/digits'
import { byCalendar, cardHijri, occasionWhen, saidInBand } from '../occasions'
import { HOME } from '../strings'
import { hadithPath, navigate } from '../../../quran/route'
import { skyWeatherOf, weatherNow, type WeatherNow } from '../sky/weather'
import { creditText } from '../sky/weather-credit'
import { SKY_TEXT } from '../sky/strings'
import { watchIdle } from '../sky/idle'
import { reducedMotion } from '../sky/full/states'
import { dailyQuestions } from '../../../config/suggestions-more'
import { YourDaySkinCtx, type YourDaySkin } from '../sections/context'
import { BrandMarks } from '../../../components/BrandMarks'
import { useBleedBand } from '../../../components/bleed'
import { SECTION_IDS, skinOf, type LookDef, type SectionId } from '../sections/registry'
import type { HeroInfo, LookChunk, Part } from '../sections/parts'
import { defOf, designOf, type Design } from '../builder/model'
import { cardName } from '../yourday/names'
import type { CardId } from '../yourday/model'
import { G, G2, GD, LAP, starPts, glyphRays, type PrayerKey } from './geo'
import { watchStatusGround } from './status-ground'
import { BAND_SHORT, BeforeMinute, restHeight, SHORT, useFoot } from './foot'
import { HB, Hero, LapisPattern, archLine, type ArchKind, type CrestKind, type HeroData, type HeroOccasion } from './Hero'
import { KaabaMedal } from './Kaaba'
import { Star8 } from './Star8'
import { TitleBand } from './TitleBand'
import { NameDome } from './NameDome'
import { useFit } from './fit'
import { degIso } from './strings'
import { KINDS, nextOf, phaseOf, skyOf, type Times } from './sunpath'
import type { KaabaState } from './kaaba-state'
import { orNothing, whenOnline } from '../../../lazy-screens'
import { useOnline } from '../../../quran/recitation'
import { useOwnOfflineLine, useSafeTop } from '../../../offline-line/own'
import { useInk } from '../../use-ink'
import type { InkAxes } from '../../ink-centre'
import { hijriParts } from '../../../daily/hijri'
import { useEidMorning, useOccasionArt } from '../../occasions-art/look'
import { edgeAt, moonDayOf } from '../../occasions-art/model'
import { occBand, occGap, useHomeOccasion, type HomeOccasion } from '../../occasions-art/home-occasion'
import { HEAD_INK, OCC_INK } from '../../ink-frames-rules8'
import GEO from './geometry.gen.json'
import './mihrab.css'

// add255 §3: the other looks' skins, each look in its own chunk (sections/parts.ts), loaded only when a skin of it is
// used (registry.ts names each skin's chunk)
// (with no connection on a first visit, each waits for it to come back: whenOnline)
const CHUNKS: Record<string, () => Promise<LookChunk>> = {
  codex: whenOnline(() => import('../codex/Codex1')),
  glass: whenOnline(() => import('../glass/Sky1')),
  arc: whenOnline(() => import('../glass/arc')),
  sky2: whenOnline(() => import('../glass/Sky2')),
  sky3: whenOnline(() => import('../glass/Sky3')),
}
/** The chunks this page needs, loaded once each (null until all are in). */
function useChunks(skins: Record<string, string>) {
  const want = useMemo(() => [...new Set(SECTION_IDS.map((sec) => skinOf(sec, skins[sec])?.chunk).map((c) => c as string | undefined).filter((c): c is string => !!c && c in CHUNKS))].sort(), [skins])
  const [mods, setMods] = useState<Record<string, LookChunk>>({})
  useEffect(() => {
    let alive = true
    for (const c of want) if (!mods[c]) void CHUNKS[c]().then((m) => alive && setMods((o) => ({ ...o, [c]: m })))
    return () => {
      alive = false
    }
  }, [want]) // eslint-disable-line react-hooks/exhaustive-deps
  const ready = want.every((c) => mods[c])
  return { mods, ready, want }
}

// «معلّقات» of the occasions (islamic-art-1224.md), in a build with VITE_OCC_LANTERNS=on only: their chunk, its pictures and
// its styles are read only while the occasions engine shows Ramadan or an Eid (occasions-art/). Off, the literal null.
const Hangings = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(orNothing(() => import('../../occasions-art/Hangings'))) : null
// the count or the greeting and the next prayer's line, their room kept while they load
const OccasionHead = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(whenOnline(() => import('../../occasions-art/OccasionHead'))) : null
const headRoom = <div style={{ height: 'calc(40px * var(--s, 1) + 25px + 2 * var(--occ-gap, 4px))' }} />

const STAND_IN = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة' }

export type MihrabHeader = { onLang: () => void; onSettings: () => void; langLabel: ReactNode; langAria: string; settingsAria: string; appName: string }

/** A time as the board writes it in the path's labels and the table's cells: the hour and minute, no «ص/م» (the order
 *  of the day says which). The language's digits and clock. */
export function clockOf(d: Date, lang: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat(numberLocale(lang), { hour: 'numeric', minute: '2-digit', timeZone }).formatToParts(d)
  return parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim()
}

export const tempText = (lang: string, c: number) => {
  const n = Math.round(c)
  // one isolate in the line's direction, as the qibla's bearing (strings.ts degIso): «°٢٧» in Arabic, «27°» in English
  return degIso((n < 0 ? '−' : '') + new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 0 }).format(Math.abs(n)) + '°', langMeta(lang as never).dir === 'rtl')
}

/** The header over the lapis (§2.1): «مسلم» in the centre, «العربية» at the reading's start, the settings at its end. */
function Header({ h, lang }: { h: MihrabHeader; lang: string }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [lang])
  // «العربية» and the settings' icon centred by their ink (CLAUDE.md §8; ink-frames-rules8.ts)
  const ink = useInk(false, HEAD_INK)
  return (
    <header className="mh-head" ref={ink}>
      <h1 className="mh-brand">
        <span className="wordmark" lang="ar" aria-hidden={lang !== 'ar' || undefined}>
          مسلم
        </span>
        {lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
      </h1>
      <button type="button" className="mh-lang" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
        <span ref={btnRef} className="mh-fit">
          {h.langLabel}
        </span>
      </button>
      <button type="button" className="mh-set" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f6ecd2" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
      </button>
    </header>
  )
}

/** gen3.glyph: the sun's place for each prayer. */
export function Glyph({ k, color }: { k: PrayerKey; color: string }) {
  const h = <line x1="3" y1="17" x2="23" y2="17" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false" data-glyph={k}>
      {k === 'fajr' && (
        <>
          {h}
          <path d="M8 17a5 5 0 0 1 10 0" fill="none" stroke={color} strokeWidth="1.5" />
          <path d="M13 9.5v-2M7.5 12l-1.4-1.4M18.5 12l1.4-1.4" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M10 21h6" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
        </>
      )}
      {k === 'dhuhr' && (
        <>
          <circle cx="13" cy="11" r="4.2" fill={color} />
          {glyphRays(13, 11, 6.4, 8.6).map((r, i) => (
            <line key={i} {...r} stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          ))}
        </>
      )}
      {k === 'asr' && (
        <>
          {h}
          <circle cx="17" cy="10" r="3.6" fill={color} />
          {glyphRays(17, 10, 5.6, 7.4, (a) => Math.sin(a) < 0.5).map((r, i) => (
            <line key={i} {...r} stroke={color} strokeWidth="1.3" strokeLinecap="round" />
          ))}
        </>
      )}
      {k === 'maghrib' && (
        <>
          {h}
          <path d="M7 17a6 6 0 0 1 12 0Z" fill={color} />
          <path d="M13 7.5v-2M6.4 10.4L5 9M19.6 10.4L21 9" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M9 21h8" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
        </>
      )}
      {k === 'isha' && (
        <>
          <path d="M15.5 4.5a7.5 7.5 0 1 0 5 12.8A6.2 6.2 0 0 1 15.5 4.5z" fill={color} />
          <path d="M7 5l.6 1.4L9 7l-1.4.6L7 9l-.6-1.4L5 7l1.4-.6z" fill={color} />
        </>
      )}
    </svg>
  )
}

/** A cell's text that keeps to its cell (§5). */
function Fit({ className, children, lang }: { className: string; children: ReactNode; lang?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`} lang={lang}>
      {children}
    </span>
  )
}

/** «الصلاة القادمة» (§2.7): the name, the countdown, the sunan line, then the five cells in order B (Fajr on the left). */
function NextPrayer({ lang, times, now, place, onCity, occ, after, onFoot, lined }: { lang: string; times: Times | null; now: Date; place: ReturnType<typeof useDayLine>['place']; onCity: () => void; occ?: HomeOccasion | null; after?: ReactNode; onFoot?: (cut: number) => void; lined?: boolean }) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  // the morning of an Eid announced, from sunrise to Dhuhr: neither «لا صلاة مفروضة الآن», when the Eid's own prayer is
  // prayed, nor Dhuhr's sunnahs, with «مظهر المناسبات» off too; with it on, his guidance ﷺ on the day stands there (OccasionHead.tsx)
  const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false // eslint-disable-line react-hooks/rules-of-hooks
  // an occasion's name or its countdown in the band (occasions-art/home-occasion.tsx); the next prayer stays under it
  const title = import.meta.env.VITE_OCC_LANTERNS === 'on' && occ ? occ.title : cardName('nextPrayer', lang as never)
  // under the belt while an occasion is shown, the air the screen leaves above the app's bar (occ-air.ts; until it has
  // measured, home-occasion.ts occGap)
  const st = import.meta.env.VITE_OCC_LANTERNS === 'on' && occ ? { marginTop: 'var(--oa-band, var(--occ-gap))' } : undefined
  if (!place || !state || !times)
    return (
      <section className="mh-sec mh-next" aria-labelledby="mh-next-h" data-testid="mihrab-next">
        <TitleBand title={title} id="mh-next-h" />
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
        {after}
      </section>
    )
  const next = state.next.name as PrayerKey
  const wait = (ms: number) => fill(tt.inDuration, { d: duration(ms, lang as never, tt) })
  const when = wait(state.next.at.getTime() - now.getTime())
  const sunan = sunanLine(next, lang as never, false)
  // under an occasion's count that runs to this same prayer (iftar at Maghrib, the end of suhoor at Fajr), its hour: the wait is the
  // count's own, a line above
  const under = import.meta.env.VITE_OCC_LANTERNS === 'on' && occ?.at === state.next.at.getTime() ? timeOf(state.next.at, lang as never, place.timeZone) : when
  // the day's five lines at their longest, by which the page is laid all day and not by this hour's prayer (foot.ts): each prayer's
  // name with the wait for it from the prayer before, as so many hours and fifty-nine minutes
  const day = lined
    ? KINDS.map((k, i) => {
        const gap = times[k].getTime() - (i ? times[KINDS[i - 1]].getTime() : times.isha.getTime() - 86_400_000)
        return `${tt.prayers[k]}\t${wait((Math.max(0, Math.floor(gap / 3_600_000)) * 60 + 59) * 60_000)}`
      }).join('\n')
    : undefined
  return (
    <section className="mh-sec mh-next" style={st} aria-labelledby="mh-next-h" data-testid="mihrab-next">
      {/* `lined`: under the next occasion's line; on a short screen the band is as low as an occasion's (foot.ts) */}
      <TitleBand title={title} id="mh-next-h" tight={import.meta.env.VITE_OCC_LANTERNS === 'on' && occ ? occBand(occ, lang) : lined && restHeight() < SHORT ? BAND_SHORT : 0} aired={import.meta.env.VITE_OCC_LANTERNS === 'on' && !!occ} />
      {import.meta.env.VITE_OCC_LANTERNS === 'on' && OccasionHead && occ ? (
        <Suspense fallback={headRoom}>
          <OccasionHead o={occ} lang={lang as never} next={{ prayer: tt.prayers[next], when: under }} onOpen={openToday} onFoot={onFoot} />
        </Suspense>
      ) : (
        <a className="mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
          <span className="mh-next-name">{tt.prayers[next]}</span> <span className="mh-next-in" data-day={day}>{when}</span>
        </a>
      )}
      {sunan && !eidMorning && <p className="mh-next-sunan">{sunan.text}</p>}
      {/* the prayer whose time is current, or the wait (add-on 0072-add271 §4) */}
      {!eidMorning && (
        <p className="mh-next-sunan" data-testid="home-prayer-now">
          {nowShortText(state.now, lang as never, place.timeZone)}
        </p>
      )}
      <div className="mh-table" data-testid="mihrab-table">
        {/* order B in every language: Fajr on the left, Isha the last on the right */}
        <div className="mh-cells" dir="ltr">
          {KINDS.map((k) => (
            <div key={k} className={`mh-cell${k === next ? ' is-next' : ''}`} data-prayer={k} dir={langMeta(lang as never).dir}>
              {k === next && (
                <svg className="mh-cell-lat" aria-hidden="true" focusable="false">
                  <rect width="100%" height="100%" fill="url(#mh-cell-pat)" />
                </svg>
              )}
              <Fit className="mh-cell-name">{tt.prayers[k]}</Fit>
              <span className="mh-cell-g">
                <Glyph k={k} color={k === next ? LAP : '#a67c2e'} />
              </span>
              <Fit className="mh-cell-time">{clockOf(times[k], lang, place.timeZone)}</Fit>
            </div>
          ))}
        </div>
      </div>
      {after}
    </section>
  )
}

/** The corner stars of the ask frame (gen3.corner_set). */
const Corners = () => (
  <span className="mh-corners" aria-hidden="true">
    {(['ts', 'te', 'bs', 'be'] as const).map((c) => (
      <svg key={c} className={`mh-corner is-${c}`} width="16" height="16" viewBox="-8 -8 16 16" focusable="false">
        <polygon points={starPts(0, 0, 8)} fill={G} stroke={GD} strokeWidth=".5" />
        <circle r="2.7" fill={LAP} />
      </svg>
    ))}
  </span>
)

/** «اسأل» in its double frame (§2.7): AskCard as it is (its behaviour, its voice session), drawn as the capsule with mic
 *  and send, and the strip of suggested questions under it. The same tree in the conversation (dormant), so the voice
 *  session started here goes on. The box takes the short placeholder «اكتب سؤالك» (add-on 0072-add286 §3): its
 *  examples are the strip's. Its controls are centred by their ink (CLAUDE.md §8): the send's arrow in its circle. */
export function AskFrame({ children, dormant, onAsk }: { children: ReactNode; dormant: boolean; onAsk: (q: string) => void }) {
  const ink = useInk(false, ASK_INK)
  return (
    <div className={`mh-ask${dormant ? ' is-dormant' : ''}`} data-testid="mihrab-ask" ref={ink}>
      {!dormant && <Corners />}
      {isValidElement(children) ? cloneElement(children as ReactElement<{ short?: boolean }>, { short: true }) : children}
      {!dormant && <AskStrip onAsk={onAsk} />}
    </div>
  )
}

/** The capsule's framed icons centred by their ink (ink-nudge.ts): the send's arrow, the mic and the conversation's
 *  marks, each in its circle both ways. */
const ASK_INK: Record<string, InkAxes> = { '.ask-now.send': 'both', '.voice-toggle': 'both', '.mic-btn': 'both' }

/** Under the box, a strip of suggested questions (add-on 0072-add271, go.md 09:10; add-on 0072-add286 §4): pre-written
 *  only (config/suggestions-more.ts, with the box's own four, which no longer turn in it), in a new order each day; from
 *  the line's start (the right in Arabic), each a chip that asks its question, the end faded where more follow.
 *  It moves by itself, slowly, to its end and back (Talal: «يتحرك وانت تقدر توقفه، مجرد ما توقفه خلاص يثبت تقلب
 *  فيه»): a touch, a wheel or the keyboard's focus stops it for good, and from then the finger turns it either way, a chip
 *  at a time. With «reduce motion» it never moves by itself; out of sight or with the app in the background it waits. */
function AskStrip({ onAsk }: { onAsk: (q: string) => void }) {
  const { t, lang } = useI18n()
  const day = new Date().toLocaleDateString('en-CA')
  const list = useMemo(() => dailyQuestions(lang, day, true), [lang, day])
  const ref = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(reducedMotion)
  useEffect(() => {
    const el = ref.current
    if (!el || held) return
    return driftStrip(el, () => setHeld(true))
  }, [held, list])
  if (!list.length) return null
  return (
    <div ref={ref} className={`mh-strip${held ? '' : ' is-drifting'}`} role="group" aria-label={t.suggestionsTitle} data-testid="mihrab-ask-strip" data-held={held || undefined}>
      {list.map((q) => (
        <button key={q} type="button" className="mh-btn mh-chip" onClick={() => onAsk(q)} data-testid="mihrab-ask-chip">
          {q}
        </button>
      ))}
    </div>
  )
}

/** The strip's own slow drift (AskStrip): 16 px a second toward the line's end, a pause of two seconds at each end and
 *  back, started three seconds after it is drawn. In a right-to-left strip «toward the end» is a smaller scrollLeft in
 *  both ways engines count it (0 to −max, or max to 0), so it moves by scrollBy alone. Returns the clean-up. */
function driftStrip(el: HTMLElement, onHold: () => void, speed = 16): () => void {
  const rtl = getComputedStyle(el).direction === 'rtl'
  let dir = rtl ? -1 : 1
  let raf = 0
  let last = 0
  let carry = 0
  let rest = performance.now() + 3000
  let seen = true
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => (seen = e.isIntersecting)) : null
  io?.observe(el)
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = last ? Math.min(64, now - last) : 0
    last = now
    if (!seen || document.hidden || now < rest || el.scrollWidth <= el.clientWidth + 1) return
    carry += (speed * dt) / 1000
    const step = Math.floor(carry)
    if (!step) return
    carry -= step
    const before = el.scrollLeft
    el.scrollBy({ left: dir * step, behavior: 'instant' as ScrollBehavior })
    // at an end: rest there, then back the other way
    if (Math.abs(el.scrollLeft - before) < 0.5) {
      dir = -dir
      rest = now + 2000
    }
  }
  raf = requestAnimationFrame(frame)
  const hold = () => {
    stop()
    onHold()
  }
  const opts: AddEventListenerOptions = { passive: true, once: true }
  const kinds = ['pointerdown', 'touchstart', 'wheel', 'focusin', 'keydown'] as const
  for (const k of kinds) el.addEventListener(k, hold, opts)
  const stop = () => {
    cancelAnimationFrame(raf)
    io?.disconnect()
    for (const k of kinds) el.removeEventListener(k, hold)
  }
  return stop
}

/** A section round one card of «يومك»: hidden while the card draws nothing (no network yet, out of season), so no
 *  empty band or niche stands on the page. (Measured, not :has(), which WebView 74 and Safari 15 lack.) */
export function Framed({ className, testId, cardSkin, children }: { className: string; testId: string; cardSkin?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => {
      const f = el.querySelector('.yd-frame')
      el.hidden = !!f && f.childElementCount === 0
    }
    check()
    const mo = typeof MutationObserver === 'function' ? new MutationObserver(check) : null
    mo?.observe(el, { childList: true, subtree: true })
    return () => mo?.disconnect()
  }, [])
  return (
    <section ref={ref} className={className} data-testid={testId} data-card-skin={cardSkin}>
      {children}
    </section>
  )
}

/** The status bar's area while the page moves (talal-1216 §2, in place of add263 §2's veil): the look's own ground at
 *  the scroll's place, its foot faded, and the clock's ink over it (status-ground.ts); again when the grounds change
 *  (`of`: the look's, and the hour's sky). Draws nothing itself. */
function StatusGround({ of }: { of: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const page = ref.current?.closest<HTMLElement>('.mh-page')
    return page ? watchStatusGround(page) : undefined
  }, [of])
  return <span ref={ref} hidden />
}

/** The Name's niche (§2.7): the lobed arch with night inside and the shamsa, round the Name card as «يومك» draws it. */
function Niche({ children, first = false }: { children: ReactNode; first?: boolean }) {
  const id = 'mh-niche'
  return (
    <Framed className={`mh-niche${first ? ' is-first' : ''}`} testId="mihrab-name">
      <svg className="mh-niche-svg" viewBox="0 0 390 401" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <LapisPattern id={`${id}l`} w={390} h={380} />
          <clipPath id={`${id}c`}>
            <path d={GEO.check.nicheCusped} />
          </clipPath>
          <radialGradient id={`${id}g`} cx=".5" cy=".42" r=".5">
            <stop offset="0" stopColor="#f0d58f" stopOpacity=".42" />
            <stop offset="1" stopColor="#f0d58f" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g clipPath={`url(#${id}c)`}>
          <rect width="390" height="380" fill={`url(#${id}l)`} />
          <rect width="390" height="380" fill="rgba(8,20,52,.35)" />
          {(GEO.nicheStars as number[][]).map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
          ))}
          <rect width="390" height="380" fill={`url(#${id}g)`} />
        </g>
        <path d={GEO.check.nicheOffset} fill="none" stroke={G2} strokeWidth=".7" />
        <path d={GEO.check.nicheCusped.replace(/ Z$/, '')} fill="none" stroke={G} strokeWidth="1.8" />
      </svg>
      <div className="mh-niche-in">{children}</div>
    </Framed>
  )
}

/** A band.webp band (the colophon's, the one under the question box): from the screen's edge to its edge on whole
 *  motifs where the page is a column (the iPad; components/bleed.ts, mihrab.css); on a phone exactly as before. Its
 *  phone height: 20 px under the glass looks' question box, 22 px elsewhere. */
export function OrnBand({ cls = '' }: { cls?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useBleedBand(ref, cls === 'is-arc' || cls === 'is-glass' ? 20 : 22)
  return <div ref={ref} className={`mh-orn-band${cls ? ` ${cls}` : ''}`} aria-hidden="true" />
}

/** The band of the golden Kaaba's row (§2.6): 22 px of the board, scaled with the hero (--s). Add-on 0072-add265 §4
 *  (Talal: «الشريط الزهري نفسه يصير حامل البوصلة»): the band itself holds the compass, in two halves that start from the
 *  medallion each way, each in its own fine gold frame, so the ornament ends at the medallion instead of running under it. */
function KaabaOrn({ s }: { s: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useBleedBand(ref, 22 * s)
  return (
    <div ref={ref} className="mh-orn" aria-hidden="true">
      <span className="mh-orn-half is-l" />
      <span className="mh-orn-half is-r" />
    </div>
  )
}

/** The colophon (§2.7): the band, the disclosure in a narrowing triangle, the rosette, then the app's own marks. */
export function Colophon({ text }: { text: string }) {
  return (
    <div className="mh-colophon" data-testid="mihrab-colophon">
      <OrnBand />
      <p className="mh-colophon-t">{text}</p>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false" className="mh-rosette">
        <polygon points={Array.from({ length: 32 }, (_, i) => { const r = i % 2 === 0 ? 10 : 8; const a = (Math.PI / 16) * i - Math.PI / 2; return `${(10 + r * Math.cos(a)).toFixed(1)},${(10 + r * Math.sin(a)).toFixed(1)}` }).join(' ')} fill={G} />
        <circle cx="10" cy="10" r="7.2" fill="#f3e9d0" stroke={GD} strokeWidth=".7" />
        <circle cx="10" cy="10" r="6" fill="none" stroke={G} strokeWidth=".5" />
      </svg>
      <BrandMarks place="welcome" />
    </div>
  )
}

/** The day's cards in «يومك» framed by this look (§2.7): «يومك»'s tiles under their band, the Name in its niche, every
 *  other card under its surah-header band with its own name; the card itself as «يومك» draws it (only the frame
 *  changes; the qudsi card keeps add225 §1: no chapter heading, book, author or footnote). */
function useYourDaySkin(lang: string, def: LookDef): YourDaySkin | null {
  const { tiles, name, cards } = def.skins
  return useMemo<YourDaySkin | null>(() => {
    if (tiles === 'legacy-yourday' && name === 'legacy-yourday' && cards === 'legacy-yourday') return null
    return {
      tiles: tiles === 'tiles-stars' ? 'line' : undefined,
      frame: (id, card) => {
        if (id === 'shortcuts')
          return tiles === 'tiles-stars' ? (
            <section className="mh-sec mh-tiles" data-testid="mihrab-tiles">
              <TitleBand title={(TODAY[lang as keyof typeof TODAY] ?? TODAY.en).todayTitle} />
              {card}
            </section>
          ) : (
            card
          )
        if (id === 'name') {
          if (name === 'name-dome-pointed' || name === 'name-dome-four') return <NameDome kind={name === 'name-dome-pointed' ? 'pointed' : 'four'}>{card}</NameDome>
          return name === 'name-niche' || name === 'name-niche-first' ? <Niche first={name === 'name-niche-first'}>{card}</Niche> : card
        }
        if (cards !== 'cards-surah') return card
        return (
          <Framed className="mh-sec mh-card" cardSkin={id} testId={`mihrab-card-${id}`}>
            <TitleBand title={cardName(id as CardId, lang as never)} />
            {card}
          </Framed>
        )
      },
    }
  }, [lang, tiles, name, cards])
}

/** Today's pieces, for a section whose skin is today's own (any skin is selectable per section, registry.ts). */
export type LegacyParts = { hero: ReactNode; next: ReactNode }

/** The languages whose prayers' names have letters of the phone's own face, a Russian or an Uzbek word's all of them and the Azerbaijani
 *  «ə»: they are taller for their size than the Times that stood there. At 0.92 (mihrab.css) they are as high as those were, and a day that counts to
 *  an occasion keeps its line under the medallion's hint at 390 (foot.ts staysLow). */
const SYSTEM_LETTERS = new Set(['ru', 'uz', 'az'])

/** `preview`: «صمّم صفحتك»'s live preview and thumbnails (add-on 0072-add256 §2, §4): the same page, drawn beside the
 *  home; it leaves the document's look marks alone, and marks each section (data-bsec, a box with no layout of its own)
 *  for the ring and the scroll. */
export default function MihrabHome({ def: given, mine, home, header, ask, body, onAsk, legacy, preview = false }: { def: LookDef; mine?: Design | null; home: boolean; header: MihrabHeader; ask: ReactNode; body: ReactNode; onAsk: (q: string) => void; legacy: LegacyParts; preview?: boolean }) {
  // «تصميمي» (add-on 0072-add256 §5): the reader's design in place of the look, its skins checked on the way in
  const def = useMemo(() => {
    const d = mine ? designOf(mine) : null
    return d ? defOf(d) : given
  }, [mine, given])
  const { lang, t } = useI18n()
  const dir = langMeta(lang).dir
  const line = useDayLine()
  const [savedPlace, setPlace] = usePlace()
  const place = line.place ?? savedPlace
  const where = place ?? STAND_IN
  const placeName = usePlaceName(place)
  const offset = useHijriOffset()
  const eids = useEids()
  const [sheet, setSheet] = useState(false)
  const now = line.now
  const mihrabSkin = useYourDaySkin(lang, def)
  // the other looks' skins of «يومك» (tiles, the Name, the cards) come with their chunks
  const { tiles: skTiles, name: skName, cards: skCards } = def.skins
  const { mods, ready } = useChunks(def.skins)
  const partOf = (sec: SectionId): Part | null => {
    const c = skinOf(sec, def.skins[sec])?.chunk
    return c && mods[c] ? (mods[c].PARTS[def.skins[sec]] ?? null) : null
  }
  const skin = useMemo<YourDaySkin | null>(() => {
    const three = { tiles: skTiles, name: skName, cards: skCards }
    const chunkOf = (id: string) => {
      for (const m of Object.values(mods)) if (m.BODY.includes(id)) return m
      return null
    }
    if (![skTiles, skName, skCards].some((x) => chunkOf(x))) return mihrabSkin
    // any skin per section: each section framed by its own skin's chunk
    const of = (id: string): YourDaySkin | null => chunkOf(id)?.bodySkin(lang, three) ?? mihrabSkin
    return {
      tiles: of(skTiles)?.tiles,
      frame: (id, card) => {
        const by = of(id === 'shortcuts' ? skTiles : id === 'name' ? skName : skCards)
        return by ? by.frame(id, card) : card
      },
    }
  }, [mods, mihrabSkin, lang, skTiles, skName, skCards])
  const S = def.skins
  const bodySkin = useMemo<YourDaySkin | null>(() => (preview && skin ? { ...skin, frame: (id, card) => <Sec k={id === 'shortcuts' ? 'tiles' : id === 'name' ? 'name' : 'cards'}>{skin.frame(id, card)}</Sec> } : skin), [preview, skin])

  // the times: the place's own (the day clock's adhan object), Makkah's while no city is chosen
  const times: Times | null = useMemo(() => {
    if (line.today) return line.today
    return dayTimes(where, ymdIn(now, where.timeZone))
  }, [line.today, where, now])
  const sky = times ? skyOf(times, now) : 'noon'
  const day = times ? phaseOf(times, now) === 'day' : true
  const tt = TODAY[lang] ?? TODAY.en
  const names = tt.prayers as Record<PrayerKey, string>
  const at = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, times ? clockOf(times[k], lang, where.timeZone) : ''])) as Record<PrayerKey, string>, [times, lang, where.timeZone])
  const next = times ? nextOf(times, now) : null
  const data: HeroData | null = times ? { sky, day, times, now, next, names, at } : null

  // «المناسبات» (islamic-art-1224.md): the layer over the home as it is, none in the builder's preview
  const art = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useOccasionArt() : null // eslint-disable-line react-hooks/rules-of-hooks
  const occNow = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useHomeOccasion(preview ? null : art, lang, line.place, line.prefs, now) : null // eslint-disable-line react-hooks/rules-of-hooks

  // the weather line (weather.ts as the sky's: once an hour, only for a chosen city)
  const [wxNow, setWxNow] = useState<WeatherNow | null>(null)
  useEffect(() => {
    if (!place) return setWxNow(null)
    setWxNow(weatherNow(place.lat, place.lng, new Date(), () => setWxNow(weatherNow(place.lat, place.lng))))
  }, [place?.lat, place?.lng]) // eslint-disable-line react-hooks/exhaustive-deps
  const wx = skyWeatherOf(wxNow)
  const st = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const states = creditText(lang).states as Record<string, string>
  const wxName = wx ? (states[wx] ?? st.wx[wx as keyof typeof st.wx]) : null
  const cityLine = place ? placeName : lang === 'ar' ? STAND_IN.name : null
  const top = [cityLine, wxName && wxNow?.temp != null ? `${wxName} ${tempText(lang, wxNow.temp)}` : wxName].filter(Boolean).join(countSepOf(lang))
  const { disc: hijri, occasion: occ, unsaid } = useMemo(() => cardHijri(lang, now, offset, eids), [lang, now, offset, eids])
  const gDate = new Intl.DateTimeFormat(numberLocale(lang, { ca: 'gregory' }), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
  const s = HOME[lang]

  // the hero's own header replaces the app's top bar only when this look's hero is drawn
  const ownHead = home && (S.hero.startsWith('mihrab-') || skinOf('hero', S.hero)?.chunk !== 'main')

  // the page around it: the look's name for the CSS (the app's top bar gives way to the hero's own header on the home). A layout effect,
  // before the foot's: with that bar still there the page's first measure stood 86 to 117 points too low, on every way back to the home
  useLayoutEffect(() => {
    if (preview) return
    const root = document.documentElement
    root.dataset.homeLook = 'mihrab'
    // add265 §2: the page's ground under the scroll as well (mihrab.css), for the bounce past its ends
    root.dataset.homeBase = S.base === 'paper' ? 'paper' : 'sky'
    if (ownHead) root.dataset.homeMihrab = ''
    else delete root.dataset.homeMihrab
    return () => {
      delete root.dataset.homeLook
      delete root.dataset.homeBase
      delete root.dataset.homeMihrab
    }
  }, [ownHead, S.base, preview])

  // the scale: the board's 430 to the column's width; motion only on screen, in front, and not at rest
  const outer = useRef<HTMLDivElement>(null)
  const [s430, setS] = useState(1)
  const [still, setStill] = useState(reducedMotion)
  useLayoutEffect(() => {
    const el = outer.current
    if (!el) return
    const fit = () => {
      // the preview is scaled by a transform: its layout width, not the drawn one
      const w = preview ? el.offsetWidth : el.getBoundingClientRect().width
      if (w > 0) setS(Math.round((w / 430) * 10000) / 10000)
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [home, ready, def.skins.hero]) // the hero box of a look chunk mounts once the chunk is in
  useEffect(() => {
    const el = outer.current
    if (!el) return
    let rest = false
    let seen = true
    const push = () => {
      const off = rest || !seen || document.visibilityState !== 'visible'
      el.classList.toggle('is-paused', off)
      // the page's own drifting clouds (the sky bases of add255 §3) rest with the hero's
      el.closest('.mh-page')?.classList.toggle('is-paused', off)
    }
    const stopIdle = watchIdle((r) => {
      rest = r
      push()
    })
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => ((seen = l[l.length - 1]?.isIntersecting ?? true), push())) : null
    io?.observe(el)
    document.addEventListener('visibilitychange', push)
    const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    const onMq = () => setStill(!!mq?.matches)
    mq?.addEventListener?.('change', onMq)
    return () => {
      stopIdle()
      io?.disconnect()
      document.removeEventListener('visibilitychange', push)
      mq?.removeEventListener?.('change', onMq)
    }
  }, [home, ready, def.skins.hero])

  const [kaaba, setKaaba] = useState<{ state: KaabaState; text: string } | null>(null)
  // whether the foot is the mihrab's own, and whether an occasion's own day has it
  const footOn = home && !preview && S.hero.startsWith('mihrab-') && S.band === 'band-kaaba'
  const onItsDay = import.meta.env.VITE_OCC_LANTERNS === 'on' && !!occNow
  // the next occasion's line, fitted to its place before the foot measures it there: useFit's effect is the first of the two. Fitted
  // again whenever the line is put on the page anew: its words, its place, an answer left for the home, an occasion's day over, another
  // card of the next prayer chosen in «صمّم صفحتك»
  const lowState = useState(false)
  const occRef = useRef<HTMLSpanElement>(null)
  useFit(occRef, undefined, [occ?.occasion.key, occ?.days, unsaid, lang, lowState[0], home, footOn, onItsDay, S.next])
  // the hero's foot, shorter where the app's bar would cover what is first under the belt (foot.ts)
  const [cut, setCut, low, said] = useFoot(outer, footOn, onItsDay, s430, `${occ?.occasion.key ?? ''} ${occ?.days ?? ''} ${unsaid} ${lang} ${kaaba?.state ?? ''} ${line.today?.maghrib.getTime() ?? ''}`, lowState, now)
  // the occasion's words centred in their pill by their ink (CLAUDE.md §8; ink-frames-rules8.ts)
  const occInk = useInk(true, OCC_INK)

  const date = (
    <div className="mh-date" data-testid="mihrab-date">
      {top && <p className="mh-city">{top}</p>}
      {hijri && (
        <>
          <p className="mh-hday">{hijri.day}</p>
          <p className="mh-hmonth">
            {hijri.month} {hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
          </p>
        </>
      )}
      <p className="mh-gdate">{gDate}</p>
    </div>
  )

  // (an Eid here is the server's word: home/occasions.ts, occasions/eid-rule.ts)
  const occEl = unsaid ? (
    // «١ شوال» by the calendar alone: in the line's place, that the announcement decides (home/occasions.ts cardHijri)
    <p className="mh-occ-note" data-testid="mihrab-eid-note">
      {courtLine(lang)}
    </p>
  ) : occ ? (
    <>
      <a ref={occInk} className="mh-occ" href={hadithPath(occ.occasion.hadithId)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(occ.occasion.hadithId)))} data-testid="mihrab-occasion">
        <span ref={occRef} className="mh-fit">
          <Star8 />
          {s.occ.names[occ.occasion.key]} {occasionWhen(occ.days, s.occ, lang)}
        </span>
      </a>
      {/* the day before Ramadan or Arafah by the calendar, and its first, and the last days of the count to an Eid nobody has announced:
          that the announcement decides, as on the day's card (DayCard.tsx). An Eid announced is the announcement itself. */}
      {byCalendar(occ, eids) && (
        <p className="mh-occ-note" data-testid="mihrab-sighting">
          {courtLine(lang)}
        </p>
      )}
    </>
  ) : null
  // a day with the next occasion's line, over the band «الصلاة القادمة» (foot.ts). `counts`: the day only counts to it, so the
  // medallion's hint stands too, as the compass's own word does, and the line under it or, `below`, under the prayers' table
  const lined = !!occEl && !occNow && S.next === 'next-glyphs' && S.band === 'band-kaaba'
  const oneLine = lined && !!occ && !unsaid && !byCalendar(occ, eids)
  const counts = oneLine && occ.days > 0
  const below = oneLine && low
  // an occasion's lines under the belt (occNow) stand close, so the next prayer's is above the app's bar: the mihrab and
  // the belt with its medallion stay where they are
  const occTight = import.meta.env.VITE_OCC_LANTERNS === 'on' && !!occNow && S.next === 'next-glyphs' && S.band === 'band-kaaba'
  const qLabel = (
    <p className={`mh-qlabel is-${kaaba?.state ?? 'off'}`} style={import.meta.env.VITE_OCC_LANTERNS === 'on' && occTight ? { minHeight: 0, lineHeight: '16px' } : undefined} data-testid="mihrab-kaaba-label" aria-hidden="true">
      {kaaba?.text}
    </p>
  )
  // the occasion's ornaments in the mihrab: hung from its own arch, drawn in the hero's 430 units
  const archKind = S.hero.slice(7) as ArchKind
  const archEdge = useMemo(() => (import.meta.env.VITE_OCC_LANTERNS === 'on' && S.hero.startsWith('mihrab-') ? edgeAt(archLine(archKind)) : null), [S.hero, archKind])
  const artOn = import.meta.env.VITE_OCC_LANTERNS === 'on' && !preview ? art : null
  const heroOcc = useMemo<HeroOccasion | undefined>(() => (artOn ? { eid: artOn.set !== 'ramadan', moonDay: artOn.set === 'ramadan' ? moonDayOf(hijriParts(now, offset)) : undefined } : undefined), [artOn?.set, now, offset]) // eslint-disable-line react-hooks/exhaustive-deps
  const localDay = import.meta.env.VITE_OCC_LANTERNS === 'on' ? Object.values(ymdIn(now, where.timeZone)).join('-') : ''
  const artSet = artOn?.set
  const artTen = !!artOn?.lastTen
  const hang = useCallback(
    (scene: RefObject<HTMLDivElement | null>) =>
      import.meta.env.VITE_OCC_LANTERNS === 'on' && Hangings && artSet && archEdge ? (
        <Suspense fallback={null}>
          <Hangings art={{ set: artSet, lastTen: artTen }} scene={scene} scale={s430} edge={archEdge} day={localDay} night={!day} />
        </Suspense>
      ) : null,
    [artSet, artTen, archEdge, s430, localDay, day],
  )
  const heroPart = partOf('hero')
  const info: HeroInfo = {
    header,
    lang,
    city: cityLine,
    temp: wxNow?.temp != null ? tempText(lang, wxNow.temp) : null,
    weather: wxName,
    hijri,
    gDate,
    occasion: occEl,
    kaaba: S.band === 'band-kaaba' ? null : <KaabaMedal place={place} lang={lang} onLabel={setKaaba} />,
    kaabaLabel: S.band === 'band-kaaba' ? null : qLabel,
    sky,
    day,
    times,
    now,
    next,
    at,
    still,
  }
  const heroEl =
    S.hero.startsWith('mihrab-') ? (
      <div ref={outer} className="mh-hero" data-testid="mihrab-hero-box" style={{ height: `calc(${HB - cut}px * var(--s) + var(--mh-extra))` }}>
        {data && <Hero data={data} still={still} header={<Header h={header} lang={lang} />} date={date} arch={archKind} crest={(S.crest.startsWith('crest-') ? S.crest.slice(6) : 'dawn') as CrestKind} occ={heroOcc} cut={cut} hang={import.meta.env.VITE_OCC_LANTERNS === 'on' ? hang : undefined} />}
      </div>
    ) : heroPart?.kind === 'hero' ? (
      <div ref={outer} className={heroPart.cls} data-testid="mihrab-hero-box" style={{ height: `calc(${heroPart.height}px * var(--s) + var(--mh-extra))` }}>
        <heroPart.C d={info} />
      </div>
    ) : S.hero === 'none' || skinOf('hero', S.hero)?.chunk !== 'main' ? null : (
      legacy.hero
    )
  const bandEl =
    S.band === 'band-kaaba' ? (
      <>
        <div className="mh-bandrow">
          <KaabaOrn s={s430} />
          <div className="mh-medal-at">
            <KaabaMedal place={place} lang={lang} onLabel={setKaaba} />
          </div>
        </div>
        <div className="mh-body-top" style={import.meta.env.VITE_OCC_LANTERNS === 'on' && occTight ? { paddingTop: 'calc(23px * var(--s, 1) + var(--oa-label, var(--occ-gap)))' } : undefined}>
          {qLabel}
          {(heroPart?.kind === 'hero' && heroPart.occasion) || (occNow && S.next === 'next-glyphs') || below ? null : occEl}
        </div>
      </>
    ) : null
  const nextPart = partOf('next')
  const nextEl =
    S.next === 'next-glyphs' ? (
      <NextPrayer lang={lang} times={line.today} now={now} place={place} onCity={() => setSheet(true)} occ={occNow} lined={lined} onFoot={setCut} after={occNow && !saidInBand(occNow.eid, occ) ? <div style={{ textAlign: 'center' }}>{occEl}</div> : below ? <div className="mh-occ-low" style={{ textAlign: 'center' }}>{occEl}</div> : null} />
    ) : nextPart?.kind === 'next' ? (
      <nextPart.C lang={lang} times={line.today} now={now} onCity={() => setSheet(true)} kaaba={nextPart.qibla ? info.kaaba : null} kaabaLabel={nextPart.qibla ? info.kaabaLabel : null} occasion={nextPart.qibla ? occEl : null} />
    ) : (
      legacy.next
    )
  const askPart = partOf('ask')
  const footPart = partOf('footer')
  const basePart = partOf('base')
  const bodyEl = bodySkin ? <YourDaySkinCtx.Provider value={bodySkin}>{body}</YourDaySkinCtx.Provider> : body
  const Sec = preview ? PreviewSec : PassSec

  return (
    <div className={`mh-page${S.base === 'paper' ? ' is-paper' : ''}${S.footer === 'footer-colophon' || footPart ? ' has-colophon' : ''}${S.base === 'sky-page' ? ' is-skyall' : S.base.startsWith('sky-page') ? ' is-skyall2' : ''}${ready ? '' : ' is-loading'}`} dir={dir} data-look={def.id} data-hero={S.hero} data-base={def.base} data-skins={Object.values(S).join(' ')} data-testid="mihrab-home" data-occ={import.meta.env.VITE_OCC_LANTERNS === 'on' && occNow ? '' : undefined} data-line={lined ? (counts ? 'counts' : '') : undefined} style={{ ['--s' as string]: s430, ...(SYSTEM_LETTERS.has(lang) ? { ['--mh-face' as string]: 0.92 } : {}), ...(heroPart?.kind === 'hero' && heroPart.rulesTop ? { ['--mh-rules-top' as string]: `${heroPart.rulesTop}px` } : {}), ...(cut ? { ['--mh-cut' as string]: cut, ['--mh-rules-top' as string]: `${635 - cut}px` } : {}), ...(import.meta.env.VITE_OCC_LANTERNS === 'on' && occNow ? { ['--occ-gap' as string]: occGap(occNow, lang) } : {}) } as CSSProperties}>
      {home && basePart?.kind === 'base' && <basePart.C sky={sky} />}
      {footOn && !onItsDay && <BeforeMinute {...said} hero={outer} />}
      {home && !preview && <StatusGround of={`${S.base} ${S.hero} ${sky}`} />}
      {home && (
        <>
          <Sec k="hero">
            {heroEl}
            {bandEl}
          </Sec>
          <Sec k="next">{nextEl}</Sec>
        </>
      )}
      <Sec k="ask">
      {S.ask === 'ask-capsule' ? (
        <AskFrame dormant={!home} onAsk={onAsk}>
          {ask}
        </AskFrame>
      ) : askPart?.kind === 'ask' ? (
        <askPart.C dormant={!home} onAsk={onAsk}>
          {ask}
        </askPart.C>
      ) : (
        ask
      )}
      </Sec>
      {home && (
        <>
          {S.ask === 'ask-capsule' && <OrnBand />}
          {askPart?.kind === 'ask' && askPart.band != null && <OrnBand cls={askPart.band} />}
          <div className="mh-body">{bodyEl}</div>
          {S.footer === 'footer-colophon' && <Colophon text={t.footer} />}
          {footPart?.kind === 'footer' && <footPart.C text={t.footer} />}
          {ownHead && !preview && <NoConnection />}
          {/* the stars the next prayer's gilded cell takes (one pattern for the page), apart from each other: touching, they closed a
              cross between them */}
          <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
            <defs>
              <pattern id="mh-cell-pat" patternUnits="userSpaceOnUse" width="22" height="22">
                {[0, 22].flatMap((x) => [0, 22].map((y) => <polygon key={`${x}-${y}`} points={starPts(x, y, 8.2)} fill="rgba(255,250,236,.18)" stroke="rgba(143,106,38,.35)" strokeWidth=".6" />))}
              </pattern>
            </defs>
          </svg>
        </>
      )}
      {sheet && (
        <PlaceSheet
          open={sheet}
          onClose={() => setSheet(false)}
          onPick={(p) => {
            setPlace(p)
            setSheet(false)
          }}
        />
      )}
    </div>
  )
}

/** Without a connection the home stays the approved picture where its hero reaches the phone's top edge under the clock: it lay over the
 *  app's strip, of which a band of another colour was all that showed, behind the clock. A screen reader is told, as it was; a question
 *  asked from here is answered on its own page, which says it (App.tsx, offline-line/own.ts). Where nothing is under a clock (a browser,
 *  an older Android) the strip stands whole over the hero, as it always did. */
function NoConnection() {
  const { t } = useI18n()
  const online = useOnline()
  const under = useSafeTop(!online) > 0
  useOwnOfflineLine(under)
  return !under ? null : (
    <p className="sr-only" role="status" data-testid="home-offline">
      {t.offline}
    </p>
  )
}

/** A section of the page as it is (the home). */
function PassSec({ children }: { k: string; children: ReactNode }) {
  return <>{children}</>
}
/** A section of «صمّم صفحتك»'s preview: a box with no layout of its own (display: contents), named for the ring. */
function PreviewSec({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="mh-bsec" data-bsec={k}>
      {children}
    </div>
  )
}
