// «التقويم» in the premium design (relay/w1/topics/calendar-premium.md B16; the board design-audit/calendar/calendar-board.jpg
// and final-day, final-day-sheet, final-night), read only in a build with VITE_POLISH_CALENDAR=on. It draws the classic
// screen's own month, marks, offset and sheets (Calendar.tsx CalendarView); nothing on it is computed in a new way.
// Nothing of the classic screen is gone: the months' arrows, the Hijri and Gregorian grid, the three marks and their key,
// the day's line, the Umm al-Qura and Supreme Court line, «ضبط التاريخ», «لماذا لا نعرض بعض المناسبات؟», the day's
// evidence and «أضف إلى تقويم الجهاز»; a tapped day's occasions and their hadiths, under the grid before, are in the
// day's sheet now (DaySheet.tsx), with its evidence.
//   1 the month's head: the sky inside the gilded frame (cal_sky.jpg by day, cal_sky_night.jpg with its crescent by night,
//     as approved), the month's name in Amiri, «١٤٤٨ هـ» under it, the two gold arrows at the sides, the Gregorian span
//     on the horizon (the year at both ends when they differ);
//   2 the grid: paper cells, the Hijri day in Amiri over the Gregorian, the mark under them; Friday's column a little
//     darker with its name in lapis; past days fainter; today a lapis medal in a gold ring; the white days (13–15) in the
//     full moon's glow with a gold edge and their own key; the chosen day in a gold ring;
//   3 today's lapis card with the true moon of the day (SunCalc), and the fasting line «غدًا …» under it, opening the
//     next day's sheet;
//   4 «القادم»: the white days, Ramadan (the home's and the Ramadan page's own counts, cal-premium-model.ts), then
//     «أضف إلى تقويم الجهاز» where it is offered;
//   5 the day's sheet (DaySheet.tsx);
//   6 the foot: the Supreme Court's line, then «ضبط التاريخ» and «لماذا لا نعرض بعض المناسبات؟».
// Motion (motion-premium.md; the tokens of v2/motion/tokens.ts, 200 ms at most by CLAUDE.md §11): one moment, the month
// sliding in the way the language reads (the next from the left in Arabic); with «تقليل الحركة» a fade.
import { useContext, useLayoutEffect, useMemo, useRef, useState, type AnimationEvent, type CSSProperties, type ReactElement, type RefObject } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { hijriParts } from '../../../daily/hijri'
import { civilOf, dayWord } from '../../../occasions/eid-rule'
import { cardHijri } from '../../home/occasions'
import type { CalendarView } from '../../daily/Calendar'
import { eventsOfDate, sameDay, type CalDay } from '../../daily/calendar-model'
import { AddDaySheet } from '../../daily/DeviceCalendarSheets'
import { tomorrowLine } from '../../daily/fasting-line'
import { fastDayLocal, type FastDay } from '../../daily/fasting-model'
import { FastMark } from '../../daily/FastMark'
import { fill, gregorianText, hijriWritten, num, plural } from '../../daily/format'
import { IcAdjust, IcCalendar, IcChevron, IcQuestion } from '../../daily/icons'
import { RAMADAN } from '../../daily/ramadan/strings-ramadan'
import { DEVCAL } from '../../daily/strings-devcal'
import { FAST } from '../../daily/strings-fasting'
import { TODAY } from '../../daily/strings-today'
import { courtLine } from '../../daily/court-line'
import { HOME } from '../../home/strings'
import { InkDraw } from '../../in-style'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { isWhite, slideOf, upcoming, type Upcoming } from './cal-premium-model'
import { DaySheet } from './DaySheet'
import { FastRemindSheet, FastRemindTile } from './FastRemindSheet'
import { DayExtras, EventSheet, FastsSheet, MineTiles, MyEventsSheet, ramadanOn } from './MyCalendar'
import { addEvent, dayKey, deleteEvent, eventsOnDay, loadMyEvents, loadMyFasts, nextOccurrence, saveMyEvents, saveMyFasts, updateEvent, ymdOfDate, type MyEvent, type MyEvents, type MyFasts } from '../../../native/my-calendar'
import { MY_CALENDAR_TEXT } from '../../../native/my-calendar-strings'
import { loadSuhoorPrefs, saveSuhoorPrefs } from '../../../native/suhoor'
import { loadExtraReminders } from '../../../native/alert-prefs'
import { isNative } from '../../../native/platform'
import type { ExtraReminders } from '../../../native/reminders'
import { CP_FRAMES, CP_WHOLE } from './frames'
import { MoonDisc } from './MoonDisc'
import { CALENDAR_PREMIUM } from './strings-calendar-premium'
import './calendar-premium.css'

const local = (d: Date, k: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, 12)
const capital = (x: string) => x.charAt(0).toLocaleUpperCase() + x.slice(1)

/** The months' arrows: the board's chevron, its ink centred on the box (the shared one sits half a unit off, and at 19 px
 *  half a pixel, which the mirror of left-to-right pages doubles); 20 px, pointing to the reading direction's end. */
const NavChevron = ({ way }: { way: 'prev' | 'next' }) => (
  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="dt-chev">
    <path d={way === 'next' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
  </svg>
)

/** What this page shows and does, for another drawing of it («حبر», theme/calendar/CalendarInk.tsx): the classic screen's view,
 *  and what this page adds to it, every word and move the page's own. */
export type CalendarPage = {
  v: CalendarView
  monthName: string
  year: string
  range: string
  /** The weekdays' names, the short ones where each fits its column (`headRef` holds the row that is measured). */
  weekdays: string[]
  narrowDays: string[]
  narrow: boolean
  headRef: RefObject<HTMLDivElement | null>
  step: (way: 'prev' | 'next') => void
  /** The day's sheet. */
  openDay: (d: Date) => void
  labelOf: (d: CalDay, kind: string | null, single: boolean) => string
  mineOn: (d: CalDay) => boolean
  fastedOn: (d: CalDay) => boolean
  hijriToday: string
  gregorianToday: string
  tomorrow: { date: Date; text: string; sighting: string | null; kind: FastDay['kind']; label: string } | null
  next: Upcoming[]
  nextMine: { e: MyEvent; at: Date; days: number }[]
  editMine: (e: MyEvent) => void
  /** The tiles: «ذكّرني بالصيام» in the phone's app alone (null elsewhere), «مناسباتي» and «صيامي». */
  remind: { ex: ExtraReminders; open: () => void } | null
  mine: MyEvents
  fastedThisMonth: number
  openMine: () => void
  openFasts: () => void
  /** The page as it stands here, for its sheets: the same ones, whichever drawing is up. */
  page: ReactElement
}

export default function CalendarPremium({ v }: { v: CalendarView }) {
  const { lang } = useI18n()
  const rtl = langMeta(lang).dir === 'rtl'
  const s = TODAY[lang]
  const f = FAST[lang]
  const P = CALENDAR_PREMIUM[lang]
  const occ = HOME[lang].occ
  const { month, fasts, offset, eids, today } = v
  const first = month[0]
  const last = month[month.length - 1]
  const monthName = hijriWritten(first.date, lang, { month: 'long' }, undefined, offset) ?? ''
  const year = hijriWritten(first.date, lang, { year: 'numeric' }, undefined, offset) ?? ''
  const twoYears = first.date.getFullYear() !== last.date.getFullYear()
  const range = `${gregorianText(first.date, lang, { day: 'numeric', month: 'long', ...(twoYears ? { year: 'numeric' } : {}) })} – ${gregorianText(last.date, lang, { day: 'numeric', month: 'long', year: 'numeric' })}`
  const weekdayIn = (weekday: 'short' | 'narrow' | 'long') => Array.from({ length: 7 }, (_, i) => gregorianText(new Date(2026, 9, 11 + i, 12), lang, { weekday }))
  const weekdays = weekdayIn('short')
  const narrowDays = weekdayIn('narrow')
  const longDays = weekdayIn('long')
  const hijriName = (d: Date) => hijriWritten(d, lang, { day: 'numeric', month: 'long' }, undefined, offset) ?? ''

  // The weekday names: the short ones where each fits its column, else the narrow («ح»), the whole name for screen readers.
  const headRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = headRef.current
    if (!el) return
    const check = () => {
      const spans = [...el.querySelectorAll<HTMLElement>('.cp-wd-measure')]
      const col = el.querySelector<HTMLElement>('.cp-wd')
      if (col && spans.length) setNarrow(Math.max(...spans.map((x) => x.getBoundingClientRect().width)) > col.clientWidth - 2)
    }
    check()
    // «حبر»: and once the fonts are in (a name measured in a stand-in's letters can be drawn wider than its column)
    if (import.meta.env.VITE_THEME_INK === 'on' && draw) void document.fonts?.ready.then(check)
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [lang])

  // The month's one moment: it slides in the way the language reads, after an arrow only.
  const [dx, setDx] = useState(0)
  const step = (way: 'prev' | 'next') => {
    setDx(slideOf(way, rtl))
    v.step(way)
  }
  const settled = (e: AnimationEvent) => {
    if (e.target === e.currentTarget) setDx(0)
  }
  const slide = dx ? { className: ' cp-slide', style: { '--cp-dx': `${dx}px` } as CSSProperties } : { className: '', style: undefined }

  // The day's sheet: a day of the grid, or tomorrow from the fasting line (maybe in the next month).
  const [open, setOpen] = useState<Date | null>(null)
  const [addDay, setAddDay] = useState<Date | null>(null)
  // «ذكّرني بالصيام» (add-on 19:10 §1–2): the settings' one saved choice, in the phone's app only
  const native = useMemo(() => isNative(), [])
  const [ex, setEx] = useState<ExtraReminders>(loadExtraReminders)
  const [remind, setRemind] = useState(false)
  // «مناسباتي» and «صيامي» (add-on 19:10 §3–6): on the phone (my-calendar.ts); their reminders through the one plan
  const M = MY_CALENDAR_TEXT[lang]
  const [mine, setMine] = useState<MyEvents>(loadMyEvents)
  const [myFasts, setMyFasts] = useState<MyFasts>(loadMyFasts)
  const [intended, setIntended] = useState<string[]>(() => loadSuhoorPrefs().days)
  const [eventsOpen, setEventsOpen] = useState(false)
  const [fastsOpen, setFastsOpen] = useState(false)
  const [editing, setEditing] = useState<{ event: MyEvent | null; date: Date } | null>(null)
  const keyOf = (d: Date) => dayKey(ymdOfDate(d))
  const saveEvents = (next: MyEvents) => {
    setMine(next)
    if (native) void import('../../../native/device').then((d) => d.applyMyEvents(next, lang)).catch(() => saveMyEvents(next))
    else saveMyEvents(next)
  }
  const saveFasts = (next: MyFasts) => {
    setMyFasts(next)
    saveMyFasts(next)
  }
  const intend = (date: Date, on: boolean) => {
    const key = keyOf(date)
    const days = on ? [...new Set([...intended, key])].sort() : intended.filter((x) => x !== key)
    setIntended(days)
    const next = { ...loadSuhoorPrefs(), days }
    if (native) void import('../../../native/device').then((d) => d.applySuhoor(next, lang)).then((r) => r === 'no_place' && saveSuhoorPrefs(next)).catch(() => saveSuhoorPrefs(next))
    else saveSuhoorPrefs(next)
  }
  const monthKeys = useMemo(() => month.map((d) => keyOf(d.date)), [month])
  const fastedThisMonth = monthKeys.filter((k) => myFasts.fasted.includes(k) || myFasts.made.includes(k)).length
  const nextMine = useMemo(() => {
    const from = ymdOfDate(today)
    return mine.list
      .map((e) => ({ e, n: nextOccurrence(e, from, offset, 60) }))
      .filter((x): x is { e: MyEvent; n: NonNullable<typeof x.n> } => !!x.n)
      .sort((a, b) => a.n.days - b.n.days)
      .slice(0, 3)
  }, [mine, today.getTime(), offset])
  const sheetDay = useMemo(() => {
    if (!open) return null
    const inMonth = month.find((d) => sameDay(d.date, open))
    const h = inMonth?.h ?? hijriParts(open, offset)
    return {
      date: open,
      fast: inMonth ? (fasts.get(inMonth.date.getTime()) ?? null) : fastDayLocal(open, offset, eids, today),
      events: inMonth ? inMonth.events : h ? eventsOfDate(open, offset, eids, today) : [],
    }
  }, [open, month, fasts, offset, eids, today.getTime()])

  const tomorrow = local(today, 1)
  const tomorrowFast = useMemo(() => fastDayLocal(tomorrow, offset, eids, today), [tomorrow.getTime(), offset, eids])
  const tLine = tomorrowLine(tomorrowFast, tomorrow.getDay(), lang)
  const { unsaid } = useMemo(() => cardHijri(lang, new Date(), offset, eids), [lang, today.getTime(), offset, eids])
  const next = useMemo(() => upcoming(today, offset, eids, unsaid), [today.getTime(), offset, eids, unsaid])
  const sep = lang === 'ar' || lang === 'ur' ? '، ' : ', '

  const page = (
    <PremiumPage title={s.calTitle} testId="calendar-premium" className="cp-page" frames={CP_FRAMES} whole={CP_WHOLE}>
      <section className="pe-frame cp-frame" data-testid="cp-month" aria-label={`${monthName} ${year}`}>
        <div className="cp-sky" data-testid="cp-sky">
          <button type="button" className="cp-nav" aria-label={s.prevMonth} onClick={() => step('prev')} data-testid="cp-prev">
            <NavChevron way="prev" />
          </button>
          <div className={`cp-sky-title${slide.className}`} style={slide.style} key={`t${first.date.getTime()}`}>
            <p className="cp-mname" data-testid="cp-mname">
              {monthName}
            </p>
            <p className="cp-myear">{year}</p>
          </div>
          <button type="button" className="cp-nav" aria-label={s.nextMonth} onClick={() => step('next')} data-testid="cp-next">
            <NavChevron way="next" />
          </button>
          <p className="cp-range" data-testid="cp-range">
            {range}
          </p>
        </div>
        <div className="cp-wds" ref={headRef} aria-hidden="true">
          {weekdays.map((w, i) => (
            <span key={w} className={`cp-wd${i === 5 ? ' is-fri' : ''}`}>
              {narrow ? narrowDays[i] : w}
              <span className="cp-wd-measure">{w}</span>
            </span>
          ))}
        </div>
        <div
          key={first.date.getTime()}
          className={`cp-grid${slide.className}`}
          style={slide.style}
          onAnimationEnd={settled}
          data-testid="cp-grid"
          data-rows={Math.ceil((first.weekday + month.length) / 7)}
          data-days={month.length}
        >
          {Array.from({ length: first.weekday }, (_, i) => (
            <span key={`b${i}`} className="cp-blank" aria-hidden="true" />
          ))}
          {month.map((d) => (
            <DayCell
              key={d.date.getTime()}
              d={d}
              today={today}
              selected={v.selected}
              label={(kind, single) =>
                [
                  longDays[d.weekday],
                  fill(s.dayLabel, { hijri: hijriName(d.date), greg: gregorianText(d.date, lang, { day: 'numeric', month: 'long' }) }),
                  kind === 'recommended' ? f.legend.recommended : kind === 'not' ? f.legend.not : '',
                  single ? f.legend.single : '',
                  isWhite(d) ? occ.names.white_days : '',
                  eventsOnDay(mine, ymdOfDate(d.date), offset).map((e) => e.name).join(sep),
                  myFasts.fasted.includes(keyOf(d.date)) || myFasts.made.includes(keyOf(d.date)) ? M.keyFasted : '',
                ]
                  .filter(Boolean)
                  .join(sep)
              }
              fast={fasts.get(d.date.getTime()) ?? null}
              mine={eventsOnDay(mine, ymdOfDate(d.date), offset).length > 0}
              fasted={myFasts.fasted.includes(keyOf(d.date)) || myFasts.made.includes(keyOf(d.date))}
              onPick={() => {
                v.select(d.date)
                setOpen(d.date)
              }}
            />
          ))}
        </div>
        <div className="cp-legend">
          <span>
            <span className="dt-cal-dot is-legend" aria-hidden="true" />
            {f.legend.recommended}
          </span>
          <span>
            <span className="dt-cal-mark is-not is-legend" aria-hidden="true" />
            {f.legend.not}
          </span>
          <span>
            <span className="dt-cal-mark is-single is-legend" aria-hidden="true" />
            {f.legend.single}
          </span>
          <span data-testid="cp-legend-white">
            <span className="cp-white-key" aria-hidden="true" />
            {occ.names.white_days}
          </span>
          <span data-testid="cp-legend-mine">
            <span className="cp-diamond is-legend" aria-hidden="true" />
            {M.keyEvent}
          </span>
          <span data-testid="cp-legend-fasted">
            <span className="cp-gold-mark is-legend" aria-hidden="true" />
            {M.keyFasted}
          </span>
        </div>
      </section>

      <div className="cp-tiles" data-testid="cp-tiles">
        {native && <FastRemindTile ex={ex} onOpen={() => setRemind(true)} />}
        <MineTiles events={mine} fastedThisMonth={fastedThisMonth} onEvents={() => setEventsOpen(true)} onFasts={() => setFastsOpen(true)} />
      </div>

      <section className="cp-today" data-testid="cp-today" aria-label={P.today}>
        <span className="cp-medal" aria-hidden="true">
          <MoonDisc date={today} r={17} />
        </span>
        <span className="cp-today-text">
          <span className="cp-today-k">{P.today}</span>
          <span className="cp-today-h">{hijriWritten(today, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, undefined, offset) ?? ''}</span>
          <span className="cp-today-g">{gregorianText(today, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </span>
      </section>
      {tLine && (
        <button type="button" className="cp-tmr" data-testid="cp-tomorrow" onClick={() => setOpen(tomorrow)} aria-label={`${tLine.text}${tLine.sighting ? `${sep}${tLine.sighting}` : ''}${sep}${f.opens}`}>
          <FastMark kind={tomorrowFast?.kind ?? null} />
          <span className="cp-tmr-text">
            <span>{tLine.text}</span>
            {tLine.sighting && <span className="cp-tmr-sub">{tLine.sighting}</span>}
          </span>
          <IcChevron />
        </button>
      )}

      {(next.length > 0 || nextMine.length > 0 || v.device.many) && (
        <>
          <h2 className="cp-sec">
            <Medal />
            {P.upcoming}
          </h2>
          <section className="pe-frame cp-frame cp-next" data-testid="cp-upcoming">
            {next.map((u) => (
              <UpcomingRow key={u.kind === 'occasion' ? u.key : u.kind} u={u} offset={offset} />
            ))}
            {nextMine.map(({ e, n }) => (
              <MineRow key={e.id} e={e} at={new Date(n.day.y, n.day.m - 1, n.day.d, 12)} days={n.days} onOpen={() => setEditing({ event: e, date: today })} />
            ))}
            {v.device.many && (
              <button type="button" className="cp-btn cp-btn-in" data-devcal="occasions" onClick={v.openOccasions}>
                <IcCalendar />
                <span>{DEVCAL[lang].addOccasions}</span>
              </button>
            )}
          </section>
          {v.device.many && <p className="cp-note dt-devcal-hint">{DEVCAL[lang].hint}</p>}
        </>
      )}

      <p className="cp-court" data-testid="cp-court">
        {courtLine(lang)}
      </p>
      <div className="cp-foot">
        <button type="button" className="cp-btn" onClick={v.openAdjust} data-testid="cp-adjust">
          <IcAdjust />
          <span>{s.adjustDate}</span>
        </button>
        <button type="button" className="cp-btn" onClick={v.openWhy} data-testid="cp-why">
          <IcQuestion />
          <span>{s.whyButton}</span>
        </button>
      </div>

      {sheetDay && (
        <DaySheet
          date={sheetDay.date}
          title={hijriWritten(sheetDay.date, lang, { weekday: 'long', day: 'numeric', month: 'long' }, undefined, offset) ?? ''}
          sub={gregorianText(sheetDay.date, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
          fast={sheetDay.fast}
          events={sheetDay.events}
          onClose={() => setOpen(null)}
          mine={
            <DayExtras
              date={sheetDay.date}
              today={today}
              fast={sheetDay.fast}
              word={dayWord(civilOf(sheetDay.date), offset, eids, civilOf(today))}
              inRamadan={ramadanOn(sheetDay.date, offset, eids)}
              intended={intended.includes(keyOf(sheetDay.date))}
              fasts={myFasts}
              dayEvents={eventsOnDay(mine, ymdOfDate(sheetDay.date), offset)}
              onIntend={(on) => intend(sheetDay.date, on)}
              onFasts={saveFasts}
              onNewEvent={() => {
                setEditing({ event: null, date: sheetDay.date })
                setOpen(null)
              }}
              onEditEvent={(e) => {
                setEditing({ event: e, date: sheetDay.date })
                setOpen(null)
              }}
            />
          }
          onAdd={
            v.device.day
              ? () => {
                  setAddDay(sheetDay.date)
                  setOpen(null)
                }
              : undefined
          }
        />
      )}
      {addDay && v.device.day && <AddDaySheet open onClose={() => setAddDay(null)} date={addDay} offset={offset} ability={v.device} />}
      {eventsOpen && (
        <MyEventsSheet
          events={mine}
          today={today}
          offset={offset}
          onNew={() => {
            setEditing({ event: null, date: v.selected })
            setEventsOpen(false)
          }}
          onEdit={(e) => {
            setEditing({ event: e, date: today })
            setEventsOpen(false)
          }}
          onClose={() => setEventsOpen(false)}
        />
      )}
      {editing && (
        <EventSheet
          event={editing.event}
          date={editing.date}
          offset={offset}
          native={native}
          onSave={(e, id) => {
            const was = id ? mine.list.find((x) => x.id === id) : undefined
            saveEvents(was ? updateEvent(mine, { ...was, ...e }) : addEvent(mine, e))
            setEditing(null)
          }}
          onDelete={(id) => {
            saveEvents(deleteEvent(mine, id))
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {fastsOpen && <FastsSheet fasts={myFasts} monthKeys={monthKeys} today={today} onClose={() => setFastsOpen(false)} />}
      {remind && <FastRemindSheet date={today} ex={ex} setEx={setEx} onClose={() => setRemind(false)} />}
      {v.sheets}
    </PremiumPage>
  )
  // «حبر»: the same page in its own drawing (in-style.tsx), with the names a day's cell has above
  const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).calendar : undefined
  if (import.meta.env.VITE_THEME_INK === 'on' && draw) {
    const fastedOn = (d: CalDay) => myFasts.fasted.includes(keyOf(d.date)) || myFasts.made.includes(keyOf(d.date))
    const its = (d: CalDay) => eventsOnDay(mine, ymdOfDate(d.date), offset)
    return draw({
      v,
      monthName,
      year,
      range,
      weekdays,
      narrowDays,
      narrow,
      headRef,
      step,
      openDay: setOpen,
      labelOf: (d, kind, single) =>
        [
          longDays[d.weekday],
          fill(s.dayLabel, { hijri: hijriName(d.date), greg: gregorianText(d.date, lang, { day: 'numeric', month: 'long' }) }),
          kind === 'recommended' ? f.legend.recommended : kind === 'not' ? f.legend.not : '',
          single ? f.legend.single : '',
          isWhite(d) ? occ.names.white_days : '',
          its(d)
            .map((e) => e.name)
            .join(sep),
          fastedOn(d) ? M.keyFasted : '',
        ]
          .filter(Boolean)
          .join(sep),
      mineOn: (d) => its(d).length > 0,
      fastedOn,
      hijriToday: hijriWritten(today, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, undefined, offset) ?? '',
      gregorianToday: gregorianText(today, lang, { day: 'numeric', month: 'long', year: 'numeric' }),
      tomorrow: tLine && { date: tomorrow, text: tLine.text, sighting: tLine.sighting ?? null, kind: tomorrowFast?.kind ?? null, label: `${tLine.text}${tLine.sighting ? `${sep}${tLine.sighting}` : ''}${sep}${f.opens}` },
      next,
      nextMine: nextMine.map(({ e, n }) => ({ e, at: new Date(n.day.y, n.day.m - 1, n.day.d, 12), days: n.days })),
      editMine: (e) => setEditing({ event: e, date: today }),
      remind: native ? { ex, open: () => setRemind(true) } : null,
      mine,
      fastedThisMonth,
      openMine: () => setEventsOpen(true),
      openFasts: () => setFastsOpen(true),
      page,
    })
  }
  return page
}

function DayCell({
  d,
  today,
  selected,
  fast,
  label,
  mine,
  fasted,
  onPick,
}: {
  d: CalDay
  today: Date
  selected: Date
  fast: ReturnType<typeof fastDayLocal>
  label: (kind: string | null, single: boolean) => string
  mine: boolean
  fasted: boolean
  onPick: () => void
}) {
  const { lang } = useI18n()
  const isToday = sameDay(d.date, today)
  const isSel = sameDay(d.date, selected)
  const kind = fast?.kind ?? null
  const single = kind === 'single' || !!fast?.reasons.includes('friday')
  const past = d.date.getTime() < today.getTime() && !isToday
  const cls = ['cp-day', isToday && 'is-today', isSel && !isToday && 'is-selected', past && 'is-past', isWhite(d) && 'is-white', d.weekday === 5 && 'is-fri'].filter(Boolean).join(' ')
  return (
    <button type="button" className={cls} data-fast={kind ?? undefined} data-h={d.h.day} data-mine={mine || undefined} data-fasted={fasted || undefined} aria-label={label(kind, single)} aria-pressed={isSel} aria-current={isToday ? 'date' : undefined} onClick={onPick}>
      <span className="cp-h">{num(d.h.day, lang)}</span>
      <span className="cp-g">{num(d.date.getDate(), lang)}</span>
      {mine && <span className="cp-diamond cp-corner-mine" aria-hidden="true" />}
      {fasted && <span className="cp-gold-mark cp-corner-fasted" aria-hidden="true" />}
      {(kind || single) && (
        <span className="cp-marks" aria-hidden="true">
          {kind === 'recommended' && <span className="dt-cal-dot" />}
          {kind === 'not' && <span className="dt-cal-mark is-not" />}
          {single && <span className="dt-cal-mark is-single" />}
        </span>
      )}
    </button>
  )
}

function MineRow({ e, at, days, onOpen }: { e: MyEvent; at: Date; days: number; onOpen: () => void }) {
  const { lang } = useI18n()
  const occ = HOME[lang].occ
  const when = days <= 0 ? capital(occ.today) : days === 1 ? capital(occ.tomorrow) : plural(occ.days, days, lang)
  return (
    <button type="button" className="cp-row cp-row-mine" data-testid={`cp-up-mine-${e.id}`} data-days={days} onClick={onOpen}>
      <span className="cp-medal cp-medal-row" aria-hidden="true">
        <span className="cp-diamond cp-diamond-big" />
      </span>
      <span className="cp-row-text">
        <span className="cp-row-name">{e.name}</span>
        <span className="cp-row-sub">{gregorianText(at, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </span>
      <span className="cp-pill">{when}</span>
    </button>
  )
}

function UpcomingRow({ u, offset }: { u: Upcoming; offset: number }) {
  const { lang } = useI18n()
  const P = CALENDAR_PREMIUM[lang]
  const occ = HOME[lang].occ
  const when = u.days <= 0 ? capital(occ.today) : u.days === 1 ? capital(occ.tomorrow) : plural(occ.days, u.days, lang)
  const longDate = (d: Date) => gregorianText(d, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const at = u.kind === 'white' ? u.from : u.first
  const name = u.kind === 'white' ? occ.names.white_days : u.kind === 'ramadan' ? fill(RAMADAN[lang].yearTitle, { y: num(u.year, lang) }) : occ.names[u.key]
  const sub =
    u.kind === 'white'
      ? fill(P.dayRange, { from: num(13, lang), to: num(15, lang), month: hijriWritten(u.from, lang, { month: 'long' }, undefined, offset) ?? '' })
      : longDate(u.first)
  return (
    <div className="cp-row" data-testid={`cp-up-${u.kind}`} data-days={u.days}>
      <span className="cp-medal cp-medal-row" aria-hidden="true">
        <MoonDisc date={at} r={13} />
      </span>
      <span className="cp-row-text">
        <span className="cp-row-name">{name}</span>
        <span className="cp-row-sub">{sub}</span>
      </span>
      <span className="cp-pill">{when}</span>
    </div>
  )
}
