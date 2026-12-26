// «رمضان» in its night mihrab (islamic-art-1224.md «الصفحات»; boards ramadan-page-night, ramadan-page-day), in a build with
// VITE_OCC_LANTERNS=on only (RamadanPage.tsx reads this lazily). It draws the Ramadan page's own state, rows, countdown,
// words and fatwa; nothing is computed or worded here:
//   - the mihrab, a night in both lights of the page: the countdown and its two ends on the arc (before Ramadan the days
//     left); two lanterns hang in it while the occasions engine shows Ramadan and «مظهر المناسبات» is on;
//   - the month's year, its day and its fast's length, the Lock Screen's countdown (the iPhone), the Supreme Court's line
//     above the table;
//   - the page's own sections (daily/ramadan/parts/RamadanParts.tsx, Ramadan 1.4.0): «عند الإفطار» with the dhikr in a
//     manuscript's double rule, the suhoor's alarm and the fasting's adhkar as rows, «ختمة رمضان»;
//   - the month's times, each day with its name and Friday marked, with the switch between suhoor and iftar and all the
//     times; the fatwa on the end of suhoor.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { IconChevronBack } from '../../components/Icons'
import { langMeta, useI18n } from '../../i18n'
import { clockOver, OVER } from '../../native/status-bar'
import { useDaySky } from '../daily/day-clock'
import { clockText, fill, gregorianText, num, timeOf, unparted } from '../daily/format'
import { daysText } from '../daily/ramadan/days-text'
import { hoursMinutes } from '../daily/ramadan/ramadan-model'
import { dateLong, fastName, Fatwa11916, LockCountdown, numLocale, type RamadanView } from '../daily/ramadan/RamadanPage'
import { RamadanParts } from '../daily/ramadan/parts/RamadanParts'
import { timeLeft } from '../daily/ramadan/parts/text'
import { useNarrow } from '../daily/ramadan/narrow'
import { SendTimetable } from '../daily/ramadan/SendTimetable'
import { RAMADAN } from '../daily/ramadan/strings-ramadan'
import { goBack } from '../daily/Screen'
import { softTop } from '../daily/soft-top'
import { TODAY } from '../daily/strings-today'
import { courtLine } from '../daily/court-line'
import { useFit } from '../home/mihrab/fit'
import { Arch } from '../home/mihrab/geo'
import { hideStars } from '../home/mihrab/stars'
import { lightOf } from '../home/wcard/wcard-model'
import { wholeWords } from '../longest-word'
import Hangings from './Hangings'
import { useOccasionArt } from './look'
import { edgeAt, SETS, type Pairs } from './model'
import { OCC_ART } from './strings'
import '../daily/today.css'
import '../daily/ramadan/ramadan.css'
import './ramadan-mihrab.css'

const civilNoon = (d: { y: number; m: number; d: number }) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))

/** The mihrab, 342 wide as on the board, by the home's own lobed arch (home/mihrab/geo.ts), so its line is one. Its height
 *  is the board's 318 at the phone's usual text size and grows with a larger one: its sides run longer, and what stands at
 *  its foot (the arc, the two times, the hills) goes down with it, so no text ever comes over another. */
const W = 342
const H = 318
export const archOf = (h: number) => shouldered(new Arch(W / 2, 122, 166, 7, h - 0.8, 6, 4.8).cuspedD(false))
/** The arch with its two lower lobes ending along the walls, as on the board: as geo.ts draws them they met the walls at an
 *  angle (the council, 24 December, item 19). From ten units down the wall a curve leaves it straight up and takes the lobe's
 *  own direction where the next begins. */
function shouldered(d: string): string {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
  type P = readonly [number, number]
  const at = (i: number): P => [n[i], n[i + 1]]
  const end = n.length - 2
  const side = (wall: P, mid: P, to: P): P[] => {
    const a: P = [wall[0], wall[1] + 10]
    const b: P = [a[0], a[1] - 52]
    const c: P = [to[0] + (mid[0] - to[0]) * 0.62, to[1] + (mid[1] - to[1]) * 0.62]
    return Array.from({ length: 25 }, (_, i) => {
      const t = i / 24
      const u = 1 - t
      return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * to[k]) as unknown as P
    })
  }
  const line = (p: readonly P[]) => p.map(([x, y]) => `L${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')
  const left = side(at(2), at(4), at(6))
  const right = side(at(end - 2), at(end - 4), at(end - 6)).reverse()
  const lobes = Array.from({ length: (end - 8 - 4) / 4 }, (_, i) => `Q${n.slice(8 + i * 4, 12 + i * 4).join(' ')}`).join(' ')
  return `M${n[0]} ${n[1]} ${line(left)} ${lobes} ${line(right)} L${n[end]} ${n[end + 1]}`
}
const EDGE = edgeAt(archOf(H))
/** The two lanterns, at the board's place on each side. */
const LAMPS: Pairs = { inner: { art: SETS.ramadan.inner, x: [44, W - 44], top: [EDGE(44), EDGE(W - 44)], bottom: 152 }, outer: null }
/** The arc between the countdown's two times (a quadratic, as the board's), its first end on the reading's start. */
const ARC = { a: [286, 262], c: [171, 150], b: [56, 262] } as const
const on = (t: number, i: 0 | 1) => (1 - t) ** 2 * ARC.a[i] + 2 * t * (1 - t) * ARC.c[i] + t * t * ARC.b[i]
/** Where the texts begin, the arc's own height and the air about it: the height the texts need (`text` the countdown's
 *  block, `ends` the two times', in the mihrab's units). */
const TOP = 120
const needed = (text: number, ends: number) => (ends > 0 ? TOP + text + 18 + 56 + 8 + ends + 9 : TOP + text + 60)
const STARS = (() => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const out: [number, number, number][] = []
  while (out.length < 26) {
    const [x, y, r] = [8 + rnd() * (W - 16), 30 + rnd() * 215, 0.5 + rnd() * 0.9]
    // no star behind a word: none across the mihrab at the texts' height
    if (y > EDGE(x) + 9 && !(y > 114 && y < 198)) out.push([x, y, r])
  }
  return out
})()

function Fitted({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useFit(ref, undefined, [children])
  return (
    <span ref={ref} className="rmh-fit">
      {children}
    </span>
  )
}

/** The mihrab alone, for the page's other drawing too (theme/ramadan/RamadanInk.tsx). */
export function Mihrab({ v }: { v: RamadanView }) {
  const { lang } = useI18n()
  const rtl = langMeta(lang).dir === 'rtl'
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const art = useOccasionArt()
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const ends = useRef<HTMLDivElement>(null)
  const state = v.state!
  const c = state.phase === 'ramadan' ? v.countdown : null
  const span = c ? v.arc : null
  // the board's units to the column's width (k), the height the texts ask for (h), and how far the arc goes down with it,
  // its two ends always over the two times (ay); the texts keep the phone's size
  const [{ k, h, ay }, setGeo] = useState({ k: 1, h: H, ay: 0 })
  const hasSpan = !!span
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const lay = () => {
      const k1 = Math.round((el.clientWidth / W) * 1000) / 1000 || 1
      const under = (ends.current?.offsetHeight ?? 0) / k1
      const h1 = Math.max(H, Math.ceil(needed((text.current?.offsetHeight ?? 0) / k1, under)))
      const ay1 = Math.round(Math.min(h1 - H, h1 - 9 - under - 8 - ARC.a[1]))
      setGeo((g) => (g.k === k1 && g.h === h1 && g.ay === ay1 ? g : { k: k1, h: h1, ay: ay1 }))
    }
    lay()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(lay)
    for (const x of [el, text.current, ends.current]) if (x) ro.observe(x)
    return () => ro.disconnect()
  }, [hasSpan])
  // no star beside a letter, at any text size (home/mihrab/stars.ts)
  useLayoutEffect(() => (box.current ? hideStars(box.current, '.rmh-stars circle') : undefined))
  const arch = useMemo(() => archOf(h), [h])
  const dy = h - H
  const t = span ? Math.min(0.985, Math.max(0.015, (v.now.getTime() - span.from.getTime()) / (span.to.getTime() - span.from.getTime()))) : 0
  const x = (u: number) => (rtl ? on(u, 0) : W - on(u, 0))
  const y = (u: number) => on(u, 1) + ay
  const line = (from: number, to: number) => 'M' + Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40).map((u) => `${x(u).toFixed(1)} ${y(u).toFixed(1)}`).join(' L')
  const fast = c?.kind === 'iftar'
  // the lead and the large line: the page's own words for where the month is
  const [lead, big] =
    c != null
      ? [fast ? R.leftIftar : R.leftFajr, unparted(timeLeft(c.at.getTime() - v.now.getTime(), lang, s))]
      : state.phase === 'ramadan'
        ? ['', fill(R.dayOf, { n: num(state.dayN ?? 1, lang) })]
        : state.phase === 'off'
          ? ['', fill(R.yearTitle, { y: num(state.ramadan.year, lang) })]
          : [fill(R.yearTitle, { y: num(state.ramadan.year, lang) }), fill(R.untilRamadan, { d: daysText(state.daysLeft ?? 0, lang) })]
  // ('off' too: the night that waits for the announcement keeps its lanterns; turned off by the server, there is no `art`)
  const lamps = (state.phase === 'ramadan' || state.phase === 'off') && art?.set === 'ramadan'
  return (
    <div ref={box} className="rmh-arch" style={{ '--k': k, height: `${(h * k).toFixed(1)}px` } as CSSProperties} data-testid="ramadan-mihrab">
      <svg className="rmh-svg" viewBox={`0 0 ${W} ${h}`} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="rmh-n" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0c1838" />
            <stop offset=".6" stopColor="#1b2f63" />
            <stop offset="1" stopColor="#33457e" />
          </linearGradient>
          <clipPath id="rmh-c">
            <path d={`${arch}Z`} />
          </clipPath>
        </defs>
        <path d={`${arch}Z`} fill="url(#rmh-n)" />
        <g clipPath="url(#rmh-c)">
          <g className="rmh-stars">
            {STARS.map(([sx, sy, r], i) => (
              <circle key={i} cx={sx.toFixed(0)} cy={(sy + (sy > 114 ? dy : 0)).toFixed(0)} r={r.toFixed(1)} fill="#fff" opacity=".7" />
            ))}
          </g>
          <path transform={`translate(0 ${dy})`} d={`M0 ${H} V292 Q40 276 80 288 T170 284 T260 288 T${W} 280 V${H}Z`} fill="#0f1d44" opacity=".75" />
        </g>
        {span && (
          <g data-testid="ramadan-arc" data-t={t.toFixed(3)}>
            <path d={line(t, 1)} fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.4" strokeDasharray="1 5" strokeLinecap="round" />
            <path d={line(0, t)} fill="none" stroke="#f0cf86" strokeWidth="2" strokeLinecap="round" />
            <circle cx={x(t).toFixed(1)} cy={y(t).toFixed(1)} r="13" fill="#f0cf86" opacity=".25" />
            <circle cx={x(t).toFixed(1)} cy={y(t).toFixed(1)} r="6" fill="#ffe9b0" />
          </g>
        )}
        <path d={`${arch}Z`} fill="none" stroke="#b8913f" strokeWidth="1.6" />
      </svg>
      {lamps && (
        <div className="rmh-scene">
          <Hangings art={art} scene={box} scale={k} edge={EDGE} pairs={LAMPS} day="" night />
        </div>
      )}
      <div ref={text} className={`rmh-text${span ? '' : ' is-alone'}`} {...(c ? { 'data-testid': 'ramadan-countdown', 'data-kind': c.kind } : state.phase === 'ramadan' || state.phase === 'off' ? {} : { 'data-testid': 'ramadan-until' })}>
        {lead && <span className="rmh-lead">{lead}</span>}
        <b className="rmh-big">
          <Fitted>{big}</Fitted>
        </b>
        {!span && state.phase !== 'ramadan' && state.phase !== 'off' && <span className="rmh-lead">{fill(R.firstDay, { date: dateLong(state.ramadan.days[0], lang) })}</span>}
      </div>
      {span && (
        <div ref={ends} className="rmh-ends">
          <p>
            <b>{fast ? s.prayers.fajr : s.prayers.maghrib}</b>
            {timeOf(span.from, lang, v.tz)}
          </p>
          <p>
            <b>{fast ? s.prayers.maghrib : s.prayers.fajr}</b>
            {timeOf(span.to, lang, v.tz)}
          </p>
        </div>
      )}
    </div>
  )
}

/** The ground's first and last colours (ramadan-mihrab.css .rmh-ground), for an Android web view that stops at the phone's bars. */
const ENDS = { day: { top: '#efe1c6', bottom: '#f4efe3' }, night: { top: '#1a2d57', bottom: '#0d1a33' } }
/** The page and its ground. The ground stands behind the page's scroller, not in it, as the daily frame's light does (Screen.tsx):
 *  what passes under the phone's clock melts into it at the status area's foot (soft-top.ts), and the app's offline line keeps its
 *  place above the page. */
export default function RamadanMihrab({ v }: { v: RamadanView }) {
  const light = lightOf(useDaySky().state) === 'night' ? 'night' : 'day'
  // the phone's clock, signal and battery over the ground, light on the night's lapis and dark on the day's paper, while the page stands
  useEffect(() => clockOver(light === 'night' ? 'night' : 'paper', OVER.page, ENDS[light]).drop, [light])
  return (
    <>
      <div className="rmh-ground" data-light={light} aria-hidden="true" data-testid="ramadan-ground" />
      <MihrabPage v={v} light={light} />
    </>
  )
}

function MihrabPage({ v, light }: { v: RamadanView; light: 'day' | 'night' }) {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const P = OCC_ART[lang]
  const [all, setAll] = useState(false)
  const state = v.state
  const [table, narrow] = useNarrow(!all && !!v.rows, lang)
  const t = (d: Date) => (narrow ? clockText : timeOf)(d, lang, v.tz)
  const fast = v.rows?.[(state?.dayN ?? 1) - 1]?.fastMs ?? null
  const cols = useMemo(() => (all ? (['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) : (['fajr', 'maghrib', 'isha'] as const)), [all])
  const sub = { fajr: R.fajrSub, maghrib: s.iftar } as Record<string, string>
  return (
    <div ref={softTop} className="dt-screen rmh" data-light={light} data-testid="ramadan-page">
      <header className="dt-head">
        <button type="button" className="v2-icon-btn" onClick={goBack} aria-label={s.back}>
          <IconChevronBack />
        </button>
        <h1 key={R.title} ref={wholeWords}>{R.title}</h1>
      </header>
      <main id="main" className="dt-main">
        {!state ? (
          <p className="dt-note">{R.noCalendar}</p>
        ) : (
          <>
            <section className="rmh-head" data-testid="ramadan-head" data-phase={state.phase}>
              <Mihrab v={v} />
              {state.phase === 'ramadan' && (
                <>
                  <p className="rmh-year">{fill(R.yearTitle, { y: num(state.ramadan.year, lang) })}</p>
                  {v.countdown && (
                    <p className="rmh-day" data-testid="ramadan-day">
                      {fill(v.countdown.kind === 'suhoor' ? R.nightOf : R.dayOf, { n: num(state.dayN ?? 1, lang) })}
                    </p>
                  )}
                  {fast != null && <p className="rmh-fast">{fill(fastName(R, v.countdown, v.now, v.tz), { d: timeLeft(fast, lang, s) })}</p>}
                  {v.countdown && <LockCountdown countdown={v.countdown} now={v.now} lang={lang} tz={v.tz} placeName={v.placeName} />}
                </>
              )}
              {/* the sighting decides, not the calendar: under the count, and above the table */}
              <p className="dt-note rmh-court" data-testid="ramadan-court">
                {courtLine(lang, v.tz)}
              </p>
            </section>

            {/* «عند الإفطار», «منبّه السحور» beside «أذكار الصيام», and «ختمة رمضان» (Ramadan 1.4.0): the page's own sections,
                in this page's hand (ramadan-mihrab.css) */}
            <RamadanParts input={v.parts} skin="daily" toAdhkar={v.toAdhkar} />

            {!v.hasPlace ? (
              <section className="rmh-place">
                <p className="dt-lead">{s.setCity}</p>
                <button type="button" className="dt-btn dt-btn-primary" onClick={v.openPlace}>
                  {s.placeTitle}
                </button>
              </section>
            ) : (
              v.rows && (
                <section aria-labelledby="rm-table-h">
                  <h2 className="rmh-h" id="rm-table-h">
                    {R.tableTitle}
                  </h2>
                  <p className="dt-note">
                    {v.placeName ? `${v.placeName} · ` : ''}
                    {v.methodLine}
                  </p>
                  <div className="rmh-seg" role="group" aria-label={R.tableTitle}>
                    <div>
                      {([false, true] as const).map((x) => (
                        <button key={String(x)} type="button" aria-pressed={all === x} onClick={() => setAll(x)} data-testid={x ? 'ramadan-view-all' : 'ramadan-view-suhoor'}>
                          {x ? P.allTimes : P.suhoorIftar}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div ref={table} className="rm-scroll" tabIndex={0} role="region" aria-labelledby="rm-table-h">
                    <table className="rm-table" data-testid="ramadan-table" data-view={all ? 'all' : 'suhoor'} data-narrow={narrow || undefined}>
                      <thead>
                        <tr>
                          <th scope="col">{R.colDay}</th>
                          {!narrow && <th scope="col">{R.colDate}</th>}
                          {cols.map((k) => (
                            <th key={k} scope="col">
                              {s.prayers[k]}
                              {sub[k] && <span className="rm-th-sub">{sub[k]}</span>}
                            </th>
                          ))}
                          <th scope="col">{R.colFast}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {v.rows.map((r) => {
                          const today = r.day.y === v.today.y && r.day.m === v.today.m && r.day.d === v.today.d
                          const friday = civilNoon(r.day).getUTCDay() === 5
                          return (
                            <tr key={r.n} className={`${today ? 'is-today' : ''}${friday ? ' is-friday' : ''}`.trim() || undefined} aria-current={today ? 'date' : undefined} data-n={r.n}>
                              <th scope="row">
                                {num(r.n, lang)}
                                {/* where the table is wider than the phone: the date under the day (daily/ramadan/narrow.ts) */}
                                {narrow && <span className="rm-under">{gregorianText(civilNoon(r.day), lang, { day: 'numeric', month: 'short' }, 'UTC')}</span>}
                              </th>
                              {/* the day's name over its date, as in the premium table; Friday's in its own colour */}
                              {!narrow && (
                                <td className="rmh-dd">
                                  <b>{gregorianText(civilNoon(r.day), lang, { weekday: 'short' }, 'UTC')}</b>
                                  <i>{gregorianText(civilNoon(r.day), lang, { day: 'numeric', month: 'short' }, 'UTC')}</i>
                                </td>
                              )}
                              {cols.map((k) => (
                                <td key={k} className={k === 'fajr' || k === 'maghrib' ? 'rm-strong' : undefined}>
                                  {t(r[k])}
                                </td>
                              ))}
                              <td dir="ltr">{hoursMinutes(r.fastMs, numLocale(lang))}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="dt-note">{R.tableNote}</p>
                  <p className="rmh-send">
                    <SendTimetable rows={v.rows} year={state.ramadan.year} placeLine={`${v.placeName ? `${v.placeName} · ` : ''}${v.methodLine}`} lang={lang} tz={v.tz} className="dt-btn" />
                  </p>
                </section>
              )
            )}
            <Fatwa11916 lang={lang} />
          </>
        )}
      </main>
      {v.sheets}
    </div>
  )
}
