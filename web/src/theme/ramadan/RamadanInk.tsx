// «رمضان» in «حبر» (the boards final-review-1224/ramadan-ink/ramadan-day.png and ramadan-night.png; the family's pieces of
// all-pages-1224.md §1 came after them: the manuscript's frame round the iftar's words, the small star before the sections'
// names), read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر». It draws the Ramadan page's
// own state, rows, countdown and words (RamadanPage.tsx RamadanView), as the ornate drawing does (RamadanPremium.tsx); nothing
// is computed here but where the Sun or the crescent stands between the countdown's own two ends.
//   0 in a build with the occasions' look (VITE_OCC_LANTERNS), what is left stands in the night mihrab with its two lanterns, and the day
//     under it, as on the newer board (islamic-art-1224/screens/ramadan-page-day.png and -night.png, approved 24 December 12:03);
//     without it, as on the first:
//   1 the day of the month with its year; the arc of the fast, from Fajr to Maghrib, or of the night before a suhoor's end, with
//     what is left in it and its two ends under it, each with its time; the fast's length; the Lock Screen's countdown (iPhone).
//     Before Ramadan: what is left until it, and its first day. While nobody has said whether a day is Ramadan's thirtieth or
//     the Eid (phase 'off'): the month's name, and the line that the announcement decides, right under it;
//   2 the page's own sections, each keeping its state (daily/ramadan/parts/RamadanParts.tsx): «عند الإفطار», open at its hour;
//     the suhoor's alarm and the fasting's adhkar; «ختمة رمضان»;
//   3 the month's times between suhoor and iftar with the fast's length, or all of them; the note, «أرسل جدول رمضان», and the
//     line on the announcement; then the fatwa on the end of suhoor.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { langMeta, useI18n } from '../../i18n'
import { countSepOf } from '../../i18n/digits'
import { fill, gregorianText, num, plural, timeOf, unparted } from '../../v2/daily/format'
import { courtLine } from '../../v2/daily/court-line'
import { daysText } from '../../v2/daily/ramadan/days-text'
import { useNarrow } from '../../v2/daily/ramadan/narrow'
import { RamadanParts, type FastingDraw, type IftarDraw, type KhatmaDraw } from '../../v2/daily/ramadan/parts/RamadanParts'
import { RAMADAN_PARTS } from '../../v2/daily/ramadan/parts/strings'
import { hourText, timeLeft } from '../../v2/daily/ramadan/parts/text'
import { hoursMinutes, type RamadanState } from '../../v2/daily/ramadan/ramadan-model'
import { dateLong, fastName, Fatwa11916, LockCountdown, numLocale, type RamadanView } from '../../v2/daily/ramadan/RamadanPage'
import { SendTimetable } from '../../v2/daily/ramadan/SendTimetable'
import { RAMADAN } from '../../v2/daily/ramadan/strings-ramadan'
import { TODAY } from '../../v2/daily/strings-today'
import { InkDraw } from '../../v2/in-style'
import { Alarm } from '../../v2/journey/icons'
import { TIMES_PREMIUM } from '../../v2/polish/times/strings-times-premium'
import { bareTime } from '../../v2/polish/times/times-format'
import { READING } from '../../v2/reading/strings'
import { BoxFrames } from '../adhkar/BoxFrames'
import { InkBar, InkBook, InkButton, InkChevron, InkDayArc, InkLink, InkList, InkMark, InkMarks, InkPage, InkRow, InkSection, InkSegments, InkSub, type DayArc } from '../kit'
import { RAMADAN_FRAMES } from './frames'
import '../adhkar/adhkar-ink.css'
import '../times/times-ink.css'
import './ramadan-ink.css'

const Mihrab = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(() => import('../../v2/occasions-art/RamadanMihrab').then((m) => ({ default: m.Mihrab }))) : null
/** The mihrab in its place before it is read, so nothing under it moves. */
const Arch = ({ v }: { v: RamadanView }) =>
  Mihrab && (
    <Suspense fallback={<div className="ri-arch" />}>
      <Mihrab v={v} />
    </Suspense>
  )

const civilNoon = (d: { y: number; m: number; d: number }) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))

export default function RamadanInk({ v }: { v: RamadanView }) {
  const { lang } = useI18n()
  const page = useRef<HTMLDivElement>(null)
  const { state } = v
  const court = (
    <p className="ri-court" data-testid="ramadan-court">
      {courtLine(lang, v.tz)}
    </p>
  )
  return (
    <InkPage title={RAMADAN[lang].title} testId="ramadan-ink" className="ri ai as" frames={RAMADAN_FRAMES} pageRef={page}>
      {!state ? (
        <p className="ri-none">{RAMADAN[lang].noCalendar}</p>
      ) : (
        <>
          <section className="ri-head" data-testid="ramadan-head" data-phase={state.phase}>
            {state.phase === 'ramadan' ? (
              <Today v={v} state={state} />
            ) : (
              <>
                {Mihrab ? <Arch v={v} /> : <Coming state={state} />}
                {court}
              </>
            )}
          </section>
          <InkDraw.Provider value={DRAW}>
            <RamadanParts input={v.parts} skin="premium" toAdhkar={v.toAdhkar} />
          </InkDraw.Provider>
          {v.hasPlace ? (
            v.rows && <Month v={v} state={state} court={state.phase === 'ramadan' && court} />
          ) : (
            <div className="ti-none ri-place">
              <p>{TODAY[lang].setCity}</p>
              <InkButton onClick={v.openPlace}>{TODAY[lang].placeTitle}</InkButton>
            </div>
          )}
          {!v.hasPlace && state.phase === 'ramadan' && court}
          <InkMarks of="#rm-fatwa-h" className="ri-fatwa">
            <Fatwa11916 lang={lang} />
          </InkMarks>
          <BoxFrames root={page} of=".ri-words .mq-box" />
        </>
      )}
      {v.sheets}
    </InkPage>
  )
}

/** The day (or, from Maghrib to Fajr, its night), and the countdown on its arc. */
function Today({ v, state }: { v: RamadanView; state: RamadanState }) {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const at = v.countdown
  const night = at?.kind === 'suhoor'
  const day = fill(night ? R.nightOf : R.dayOf, { n: num(state.dayN ?? 1, lang) })
  // «اليوم ٨ من رمضان ١٤٤٨»: the year goes on the day where its sentence ends with the month's name as «رمضان ١٤٤٨» has it, else
  // that is on a line of its own (the word order, or a case of the name: «ڕەمەزانی ١٤٤٨»)
  const y = num(state.ramadan.year, lang)
  const year = fill(R.yearTitle, { y })
  const ends = day.endsWith(R.title) && year === `${R.title} ${y}`
  const fast = v.rows?.[(state.dayN ?? 1) - 1]?.fastMs
  const span = at && v.arc ? { from: v.arc.from.getTime(), to: v.arc.to.getTime() } : null
  const arc: DayArc | null = span && span.to > span.from ? { night, now: Math.min(1, Math.max(0, (v.now.getTime() - span.from) / (span.to - span.from))), from: night ? 'maghrib' : 'fajr', to: night ? 'fajr' : 'maghrib', marks: [] } : null
  return (
    <>
      {Mihrab && at && <Arch v={v} />}
      <h2 className="ri-day">
        <span data-testid="ramadan-day">{day}</span>
        {ends && <span className="ri-year"> {y}</span>}
      </h2>
      {!ends && <p className="ri-sub">{year}</p>}
      {!Mihrab && at && (
        <div className="ri-arc">
          <div className="ri-arc-in">
            {arc && <InkDayArc arc={arc} rtl={langMeta(lang).dir === 'rtl'} next={arc.to} nameOf={(k) => s.prayers[k as 'fajr' | 'maghrib']} bare />}
            <p className="ri-left" data-testid="ramadan-countdown" data-kind={at.kind}>
              <span className="ri-left-k">{night ? R.leftFajr : R.leftIftar}</span>
              <span className="ri-left-n">{unparted(timeLeft(at.at.getTime() - v.now.getTime(), lang, s))}</span>
            </p>
            {arc && v.arc && (
              <div className="ri-ends">
                {([arc.from, arc.to] as const).map((k, i) => (
                  <p key={k}>
                    <b>{s.prayers[k]}</b> <span>{timeOf(i ? v.arc!.to : v.arc!.from, lang, v.tz)}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {fast != null && <p className="ri-sub">{unparted(fill(fastName(R, at, v.now, v.tz), { d: timeLeft(fast, lang, s) }))}</p>}
      {at && <LockCountdown countdown={at} now={v.now} lang={lang} tz={v.tz} placeName={v.placeName} />}
    </>
  )
}

/** Before Ramadan, what is left until it; and while nobody has said that it ended, the month's name alone. */
function Coming({ state }: { state: RamadanState }) {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const year = fill(R.yearTitle, { y: num(state.ramadan.year, lang) })
  if (state.phase === 'off') return <h2 className="ri-day">{year}</h2>
  return (
    <>
      <p className="ri-over">{year}</p>
      <h2 className="ri-day" data-testid="ramadan-until">
        {unparted(fill(R.untilRamadan, { d: daysText(state.daysLeft ?? 0, lang) }))}
      </h2>
      <p className="ri-sub">{fill(R.firstDay, { date: dateLong(state.ramadan.days[0], lang) })}</p>
    </>
  )
}

/** «عند الإفطار»: its name opens and folds it; the words to say in the manuscript's frame, as in «أذكار المواقف». */
function Iftar({ x }: { x: IftarDraw }) {
  const { lang } = useI18n()
  return (
    <section ref={x.box} className="ri-iftar" aria-labelledby="rp-iftar-h" data-testid="ramadan-iftar" data-open={x.open}>
      <h2 id="rp-iftar-h" className="ik-h">
        <button type="button" className="ri-fold ik-tap" aria-expanded={x.open} aria-controls="rp-iftar-body" onClick={x.flip}>
          <InkMark />
          <span>{RAMADAN_PARTS[lang].iftarTitle}</span>
          <InkChevron />
        </button>
      </h2>
      <div id="rp-iftar-body" className="ri-words" hidden={!x.open}>
        {x.open && <div className="mq-card">{x.body}</div>}
      </div>
    </section>
  )
}

function Fasting({ x }: { x: FastingDraw }) {
  const { lang } = useI18n()
  const s = x.suhoor
  return (
    <InkList testId="ramadan-rows">
      {s && (
        <InkRow
          lead={
            <span className="ri-ic">
              <Alarm />
            </span>
          }
          title={s.name}
          {...(s.needs ? { sub: <InkSub>{s.text}</InkSub> } : { value: <span className="ri-value">{s.text}</span> })}
          onClick={s.open}
          testId="ramadan-suhoor"
        />
      )}
      <InkRow
        lead={
          <span className="ri-ic">
            <InkBook size={22} />
          </span>
        }
        title={RAMADAN[lang].adhkar}
        href="/today/adhkar?part=fasting"
        onClick={x.toAdhkar}
        testId="ramadan-adhkar"
      />
    </InkList>
  )
}

/** «ختمة رمضان»: the plan, today's pages, and its moves. Its button is the page's one filled button, but where the page has no
 *  place yet, whose button is. */
function Khatma({ x }: { x: KhatmaDraw }) {
  const { lang } = useI18n()
  const P = RAMADAN_PARTS[lang]
  const r = READING[lang]
  const { state } = x
  const kind = x.placed ? 'fill' : 'line'
  return (
    <section className="ri-khatma" aria-labelledby="rp-khatma-h" data-testid="ramadan-khatma" data-kind={state.kind}>
      <h2 id="rp-khatma-h" className="ik-h" ref={x.head} tabIndex={-1}>
        <InkMark />
        <span>{P.khatmaTitle}</span>
      </h2>
      {state.kind === 'none' ? (
        <>
          <p className="ri-text">{P.khatmaIntro}</p>
          <div className="ri-btns">
            <InkButton kind={kind} onClick={x.openSheet} testId="khatma-open">
              {P.start}
            </InkButton>
          </div>
        </>
      ) : (
        <>
          <p className="ri-plan">{plural(P.planLine, state.count, lang, { d: daysText(state.every, lang) })}</p>
          <p className="ri-note">{plural(P.pagesDay, state.pages, lang)}</p>
          {state.remind && <p className="ri-note">{fill(P.remindLine, { time: state.remind.map((h) => hourText(h, lang)).join(countSepOf(lang)) })}</p>}
          <div className="ri-bar" role="progressbar" aria-valuemin={0} aria-valuemax={state.total} aria-valuenow={state.done} aria-label={fill(r.wardProgress, { n: num(state.done, lang), total: num(state.total, lang) })}>
            <InkBar value={state.total ? state.done / state.total : 0} />
          </div>
          {state.portion ? (
            <p className="ri-note" data-testid="khatma-portion">
              {fill(P.portion, { a: num(state.portion.first, lang), b: num(state.portion.last, lang) })}
            </p>
          ) : (
            <p className="ri-text">{r.khatmaComplete}</p>
          )}
          <div className="ri-btns">
            {state.portion ? (
              <InkButton kind={kind} onClick={x.read} testId="khatma-read">
                {P.read}
              </InkButton>
            ) : (
              <InkButton kind={kind} onClick={x.again} testId="khatma-again">
                {r.khatmaAgain}
              </InkButton>
            )}
            <InkButton kind="line" onClick={x.openSheet} testId="khatma-edit">
              {P.edit}
            </InkButton>
          </div>
          {state.portion && (
            <InkLink onClick={x.done} testId="khatma-done">
              {r.wardDone}
            </InkLink>
          )}
        </>
      )}
      {x.sheet}
    </section>
  )
}

const DRAW = {
  iftar: (x: IftarDraw) => <Iftar x={x} />,
  fasting: (x: FastingDraw) => <Fasting x={x} />,
  khatma: (x: KhatmaDraw) => <Khatma x={x} />,
}

type View = 'suhoor' | 'all'
/** The month's times: the day over its weekday (Friday in the text gold), the date, the two ends of the fast in the ink's
 *  weight, Isha and the fast's length; or every time. No «ص/م»: the column says which (times-format.ts). */
function Month({ v, state, court }: { v: RamadanView; state: RamadanState; court: ReactNode }) {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const [view, setView] = useState<View>('suhoor')
  const all = view === 'all'
  const [box, narrow] = useNarrow(!all, lang)
  // every time is wider than a phone: the days stay in place and the times move under them (times-ink.css .mi-scroll)
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const look = () => setWide(el.scrollWidth > el.clientWidth + 1)
    look()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(look)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [box, all, lang])
  const placeLine = `${v.placeName ? `${v.placeName} · ` : ''}${v.methodLine}`
  const dateOf = (d: Date) => gregorianText(d, lang, { day: 'numeric', month: 'short' }, 'UTC')
  const heads: { k: string; name: string; sub?: string }[] = [
    { k: 'fajr', name: s.prayers.fajr, sub: R.fajrSub },
    ...(all ? (['sunrise', 'dhuhr', 'asr'] as const).map((k) => ({ k, name: s.prayers[k] })) : []),
    { k: 'maghrib', name: s.prayers.maghrib, sub: s.iftar },
    { k: 'isha', name: s.prayers.isha },
  ]
  return (
    <section aria-labelledby="ri-month-h" data-testid="ramadan-month">
      <InkSection id="ri-month-h">{R.tableTitle}</InkSection>
      <p className="ri-note">{placeLine}</p>
      <div className="ri-views">
        <InkSegments<View>
          label={R.tableTitle}
          choices={[
            { id: 'suhoor', text: TIMES_PREMIUM[lang].suhoorIftar, testId: 'ramadan-view-suhoor' },
            { id: 'all', text: TIMES_PREMIUM[lang].allTimes, testId: 'ramadan-view-all' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <div ref={box} className="mi-scroll ri-scroll" data-wide={wide ? '' : undefined} tabIndex={wide ? 0 : undefined} role="region" aria-labelledby="ri-month-h">
        <table className="ri-table" data-testid="ramadan-table" data-view={view}>
          <thead>
            <tr>
              <th scope="col">{R.colDay}</th>
              {!narrow && <th scope="col">{R.colDate}</th>}
              {heads.map((h) => (
                <th scope="col" key={h.k}>
                  {h.name}
                  {h.sub && <i>{h.sub}</i>}
                </th>
              ))}
              {!narrow && <th scope="col">{R.colFast}</th>}
            </tr>
          </thead>
          <tbody>
            {v.rows!.map((r) => {
              const on = r.day.y === v.today.y && r.day.m === v.today.m && r.day.d === v.today.d
              const noon = civilNoon(r.day)
              return (
                <tr key={r.n} className={on ? 'is-today' : undefined} aria-current={on ? 'date' : undefined} data-n={r.n}>
                  <th scope="row">
                    <b>{num(r.n, lang)}</b>
                    <i className={noon.getUTCDay() === 5 ? 'is-friday' : undefined}>{gregorianText(noon, lang, { weekday: 'short' }, 'UTC')}</i>
                    {/* where the table is wider than the phone: the date under the day (narrow.ts) */}
                    {narrow && <i>{dateOf(noon)}</i>}
                  </th>
                  {!narrow && <td>{dateOf(noon)}</td>}
                  {heads.map(({ k }) => (
                    <td key={k} data-k={k}>
                      {bareTime(r[k as 'fajr'], lang, v.tz)}
                    </td>
                  ))}
                  {!narrow && (
                    <td dir="ltr" data-k="fast">
                      {hoursMinutes(r.fastMs, numLocale(lang))}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="ri-note ri-after">{R.tableNote}</p>
      {court}
      <div className="ri-btns">
        <SendTimetable rows={v.rows!} year={state.ramadan.year} placeLine={placeLine} lang={lang} tz={v.tz} className="ik-btn is-line" />
      </div>
    </section>
  )
}
