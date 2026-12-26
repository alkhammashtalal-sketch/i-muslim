// «التقويم» in «حبر» (the approved board all-pages-1224/screens/calendar.png over calendar/ink/ink-1..5 and its addendum), read only
// in a build with VITE_THEME_INK=on and VITE_POLISH_CALENDAR=on, and only when the reader's style is «حبر». The month, its marks,
// its counts and its sheets are the page's own (CalendarPremium.tsx keeps the state and hands it here, v2/in-style.tsx InkDraw);
// no date, ruling or word is made here.
//   1 the divider; the month's name between its two arrows, and under it «١٤٤٨ هـ» and the Gregorian days it spans;
//   2 the weekdays over a hairline (Friday in the text gold), and the days: the Hijri number over the Gregorian, the mark at the
//     cell's foot; today on the ink, the white days on the light surface, the chosen day in a gold ring, the days past quieter
//     (in the muted ink, not faded: 4.5 to 1), the person's occasion a small diamond and a day fasted a gold tick; the key;
//   3 «ذكّرني بالصيام» (in the phone's app), «مناسباتي» and «صيامي» side by side between hairlines, the first ringed in gold
//     while a reminder is on;
//   4 today with its true moon, then the line of tomorrow's fast;
//   5 «القادم», each with its moon or its diamond, and «أضف إلى تقويم الجهاز» where the phone takes it;
//   6 whose announcement decides (court-line.ts: the Supreme Court's, or the reader's own country's), «ضبط التاريخ» and «لماذا لا نعرض بعض المناسبات؟»;
//   7 the sheets are the page's own (the day, the reminders, the occasions, «صيامي»), dressed by calendar-ink.css as ink-2, 4, 5,
//     every hadith in them in the manuscript's frame with its translation outside it.
import { createElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react'
import { langMeta, useI18n } from '../../i18n'
import { MY_CALENDAR_TEXT } from '../../native/my-calendar-strings'
import { SEASON_REMINDER_TEXT } from '../../native/season-reminder-strings'
import { sameDay, type CalDay } from '../../v2/daily/calendar-model'
import { courtLine } from '../../v2/daily/court-line'
import { FastMark } from '../../v2/daily/FastMark'
import { num } from '../../v2/daily/format'
import { IcAdjust, IcCalendar, IcQuestion } from '../../v2/daily/icons'
import { DEVCAL } from '../../v2/daily/strings-devcal'
import { FAST } from '../../v2/daily/strings-fasting'
import { TODAY } from '../../v2/daily/strings-today'
import { HOME } from '../../v2/home/strings'
import { InkDraw } from '../../v2/in-style'
import { isWhite } from '../../v2/polish/calendar/cal-premium-model'
// the page itself, handed here by Calendar.tsx: it comes with this file, and its sheets' styles before these
import '../../v2/polish/calendar/CalendarPremium'
import type { CalendarPage } from '../../v2/polish/calendar/CalendarPremium'
import { fastRemindersOn } from '../../v2/polish/calendar/FastRemindSheet'
import { MoonDisc } from '../../v2/polish/calendar/MoonDisc'
import { CALENDAR_PREMIUM } from '../../v2/polish/calendar/strings-calendar-premium'
import { InkChevron, InkDivider, InkFramed, InkIconButton, InkList, InkPage, InkPlus, InkRow, InkSection, InkSub } from '../kit'
import { CALENDAR_FRAMES } from './frames'
import { longDate, upcomingWords, whenOf } from './words'
import './calendar-ink.css'
import { countSepOf } from '../../i18n/digits'

const DRAW = { calendar: (p: CalendarPage) => <Drawn p={p} /> }

/** The ornate page within, given this drawing; without it (a phone with no Umm al-Qura calendar) the screen's own word. */
export default function CalendarInk({ children }: { children?: ReactNode }) {
  const { lang } = useI18n()
  if (!children)
    return (
      <InkPage title={TODAY[lang].calTitle} testId="calendar-ink" className="cl">
        <InkDivider />
        <p className="cl-none">{TODAY[lang].noUmmAlQura}</p>
      </InkPage>
    )
  return <InkDraw.Provider value={DRAW}>{children}</InkDraw.Provider>
}

/** The page's own sheets (the day's, «مناسباتي», «صيامي» and the rest): what follows the last of its blocks. */
function sheetsOf(page: ReactElement): ReactNode {
  const kids = (page.props as { children: ReactNode[] }).children
  let k = kids.length
  while (k && !(isValidElement(kids[k - 1]) && typeof (kids[k - 1] as ReactElement).type === 'string')) k--
  return createElement(Fragment, null, ...kids.slice(k))
}

const RIGHT = 'M9 5l7 7-7 7'
const LEFT = 'M15 5l-7 7 7 7'
const Icon = ({ size = 20, children }: { size?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
/** «صمتَه»: a gold disc with its tick. */
const Tick = ({ inKey = false }: { inKey?: boolean }) => (
  <span className={`cl-tick${inKey ? ' is-key' : ''}`} aria-hidden="true">
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" focusable="false">
      <path d="M5.5 12.5l4 4 9-9" />
    </svg>
  </span>
)

/** The page, of the screen's own state. */
export function Drawn({ p }: { p: CalendarPage }) {
  const { lang } = useI18n()
  const rtl = langMeta(lang).dir === 'rtl'
  const s = TODAY[lang]
  const f = FAST[lang]
  const M = MY_CALENDAR_TEXT[lang]
  const P = CALENDAR_PREMIUM[lang]
  const { v } = p
  const { month, today, offset } = v
  const on = p.remind ? fastRemindersOn(p.remind.ex, lang) : []
  return (
    <InkPage title={s.calTitle} testId="calendar-ink" className="cl" frames={CALENDAR_FRAMES}>
      <InkDivider />
      <section aria-label={`${p.monthName} ${p.year}`} data-testid="cl-month">
        <div className="cl-head">
          <InkIconButton ring label={s.prevMonth} onClick={() => p.step('prev')} testId="cl-prev">
            <Icon size={18}>
              <path d={rtl ? RIGHT : LEFT} />
            </Icon>
          </InkIconButton>
          <div className="cl-title">
            <h2 data-testid="cl-name">{p.monthName}</h2>
            <p>
              <bdi>{p.year}</bdi>
              {countSepOf(lang)}
              <bdi data-testid="cl-range">{p.range}</bdi>
            </p>
          </div>
          <InkIconButton ring label={s.nextMonth} onClick={() => p.step('next')} testId="cl-next">
            <Icon size={18}>
              <path d={rtl ? LEFT : RIGHT} />
            </Icon>
          </InkIconButton>
        </div>
        {/* cp-wd and cp-wd-measure: the names the page's own measure reads (the short names where each fits its column) */}
        <div className="cl-wds" ref={p.headRef} aria-hidden="true">
          {p.weekdays.map((w, i) => (
            <span key={w} className={`cp-wd cl-wd${i === 5 ? ' is-fri' : ''}`}>
              {p.narrow ? p.narrowDays[i] : w}
              <span className="cp-wd-measure">{w}</span>
            </span>
          ))}
        </div>
        <div className="cl-grid" data-testid="cl-grid" data-days={month.length} data-rows={Math.ceil((month[0].weekday + month.length) / 7)}>
          {Array.from({ length: month[0].weekday }, (_, i) => (
            <span key={`b${i}`} aria-hidden="true" />
          ))}
          {month.map((d) => (
            <Day key={d.date.getTime()} d={d} p={p} />
          ))}
        </div>
        <div className="cl-key">
          <span>
            <i className="cl-mk is-rec" aria-hidden="true" />
            {f.legend.recommended}
          </span>
          <span>
            <i className="cl-mk is-not" aria-hidden="true" />
            {f.legend.not}
          </span>
          <span>
            <i className="cl-mk is-one" aria-hidden="true" />
            {f.legend.single}
          </span>
          <span>
            <i className="cl-white-key" aria-hidden="true" />
            {HOME[lang].occ.names.white_days}
          </span>
          <span>
            <i className="cl-diamond is-key" aria-hidden="true" />
            {M.keyEvent}
          </span>
          <span>
            <Tick inKey />
            {M.keyFasted}
          </span>
        </div>
      </section>

      <div className="cl-acts" data-testid="cl-acts">
        {p.remind && (
          <button type="button" className={`cl-act ik-tap${on.length ? ' is-on' : ''}`} onClick={p.remind.open} data-testid="cp-tile-remind">
            <span className="cl-act-ic" aria-hidden="true">
              <Icon>
                <path d="M6.2 16.2V11a5.8 5.8 0 0 1 11.6 0v5.2l1.6 2.1H4.6z" />
                <path d="M10 20.6a2.1 2.1 0 0 0 4 0" />
              </Icon>
            </span>
            <span className="cl-act-t">{SEASON_REMINDER_TEXT[lang].sheet}</span>
            <span className="cl-act-v">{on.length ? on.join('، ') : SEASON_REMINDER_TEXT[lang].off}</span>
          </button>
        )}
        <button type="button" className="cl-act ik-tap" onClick={p.openMine} data-testid="cp-tile-events">
          <span className="cl-act-ic" aria-hidden="true">
            <InkPlus size={20} w={1.5} />
          </span>
          <span className="cl-act-t">{M.myEvents}</span>
          <span className="cl-act-v">{p.mine.list.length ? p.mine.list.map((e) => e.name).join('، ') : M.tileEventsNone}</span>
        </button>
        <button type="button" className="cl-act ik-tap" onClick={p.openFasts} data-testid="cp-tile-fasts">
          <span className="cl-act-ic" aria-hidden="true">
            <Icon>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M8.3 12.3l2.6 2.6 4.8-5.2" />
            </Icon>
          </span>
          <span className="cl-act-t">{M.tileFasts}</span>
          {/* none yet: no line, its «٠» read as a stray dot (the council of 24 Dec 2026, second list, item 11) */}
          {p.fastedThisMonth > 0 && (
            <span className="cl-act-v" data-testid="cp-fasted-count">
              {M.monthCount.replace('{n}', num(p.fastedThisMonth, lang))}
            </span>
          )}
        </button>
      </div>

      <section className="cl-today" aria-label={P.today} data-testid="cl-today">
        <MoonDisc date={today} r={19} />
        <div>
          <p className="cl-today-k">{P.today}</p>
          <p className="cl-today-h">{p.hijriToday}</p>
          <p className="cl-today-g">{p.gregorianToday}</p>
        </div>
      </section>
      {p.tomorrow && (
        <InkList>
          <button type="button" className="ik-row is-link" aria-label={p.tomorrow.label} onClick={() => p.openDay(p.tomorrow!.date)} data-testid="cl-tomorrow">
            <span className="cl-lead" aria-hidden="true">
              <FastMark kind={p.tomorrow.kind} />
            </span>
            <span className="ik-row-text">
              <span className="ik-row-t">{p.tomorrow.text}</span>
              {p.tomorrow.sighting && <InkSub>{p.tomorrow.sighting}</InkSub>}
            </span>
            <InkChevron />
          </button>
        </InkList>
      )}

      {(p.next.length > 0 || p.nextMine.length > 0 || v.device.many) && (
        <>
          <InkSection>{P.upcoming}</InkSection>
          <InkList testId="cl-upcoming">
            {p.next.map((u) => {
              const w = upcomingWords(u, offset, lang)
              return (
                <InkRow
                  key={u.kind === 'occasion' ? u.key : u.kind}
                  lead={
                    <span className="cl-lead">
                      <MoonDisc date={w.at} r={11} />
                    </span>
                  }
                  title={w.name}
                  sub={<InkSub>{w.sub}</InkSub>}
                  value={<span className="cl-when">{whenOf(u.days, lang)}</span>}
                  testId={`cl-up-${u.kind}`}
                />
              )
            })}
            {p.nextMine.map(({ e, at, days }) => (
              <InkRow
                key={e.id}
                lead={
                  <span className="cl-lead">
                    <i className="cl-diamond is-big" aria-hidden="true" />
                  </span>
                }
                title={e.name}
                sub={<InkSub>{longDate(at, lang)}</InkSub>}
                value={<span className="cl-when">{whenOf(days, lang)}</span>}
                onClick={() => p.editMine(e)}
                testId={`cl-up-mine-${e.id}`}
              />
            ))}
          </InkList>
          {v.device.many && (
            <>
              <p className="cl-links">
                <button type="button" className="cl-link ik-tap" data-devcal="occasions" onClick={v.openOccasions}>
                  <IcCalendar />
                  <span>{DEVCAL[lang].addOccasions}</span>
                </button>
              </p>
              <p className="cl-note dt-devcal-hint">{DEVCAL[lang].hint}</p>
            </>
          )}
        </>
      )}

      <p className="cl-note cl-court" data-testid="cl-court">
        {courtLine(lang)}
      </p>
      <p className="cl-links">
        <button type="button" className="cl-link ik-tap" onClick={v.openAdjust} data-testid="cl-adjust">
          <IcAdjust />
          <span>{s.adjustDate}</span>
        </button>
        <button type="button" className="cl-link ik-tap" onClick={v.openWhy} data-testid="cl-why">
          <IcQuestion />
          <span>{s.whyButton}</span>
        </button>
      </p>
      {/* a day's evidence and its occasions' hadiths in the manuscript's frame, their translation outside it */}
      <InkFramed of=".cp-ev-quote, .dt-hadith-text">{sheetsOf(p.page)}</InkFramed>
    </InkPage>
  )
}

function Day({ d, p }: { d: CalDay; p: CalendarPage }) {
  const { lang } = useI18n()
  const { v } = p
  const isToday = sameDay(d.date, v.today)
  const isSel = sameDay(d.date, v.selected)
  const fast = v.fasts.get(d.date.getTime()) ?? null
  const kind = fast?.kind ?? null
  const single = kind === 'single' || !!fast?.reasons.includes('friday')
  const past = d.date.getTime() < v.today.getTime() && !isToday
  const cls = ['cl-day', isToday && 'is-today', isSel && !isToday && 'is-chosen', past && 'is-past', isWhite(d) && 'is-white', d.weekday === 5 && 'is-fri', !kind && !single && 'is-bare'].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      className={cls}
      data-fast={kind ?? undefined}
      data-h={d.h.day}
      aria-label={p.labelOf(d, kind, single)}
      aria-pressed={isSel}
      aria-current={isToday ? 'date' : undefined}
      onClick={() => {
        v.select(d.date)
        p.openDay(d.date)
      }}
    >
      <b>{num(d.h.day, lang)}</b>
      <span className="cl-g">{num(d.date.getDate(), lang)}</span>
      {p.fastedOn(d) && <Tick />}
      {p.mineOn(d) && <i className="cl-diamond is-corner" aria-hidden="true" />}
      {(kind || single) && (
        <span className="cl-marks" aria-hidden="true">
          {kind === 'recommended' && <i className="cl-mk is-rec" />}
          {kind === 'not' && <i className="cl-mk is-not" />}
          {single && <i className="cl-mk is-one" />}
        </span>
      )}
    </button>
  )
}
