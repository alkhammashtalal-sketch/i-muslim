// Calendar (reply 0032 D-4; board Calendar): the Umm al-Qura month from Intl on the device, a dot on the days on which
// fasting is recommended, and a tapped day's occasions, each with its hadith from our data (text, grade and attribution
// as received). The Supreme Court line and the user's offset (±2 days, on top of the global one from
// public/config/hijri.json). «لماذا لا نعرض بعض المناسبات؟» shows Ibn Baz's fatwa 15824 in full, question and answer as
// stored in data/fatwas.json, with its full link (reply 0031-add14); and from fatwa 13471 one sentence only, cut as
// written, then «الفتوى كاملة في موقع الشيخ» to its full link: its stored text has two private-use marks of the site's
// font, and nothing of ours is written in their place (reply 0031-add16 §5).
// The fasting calendar (add-on 0072-add156 §2, fasting-model.ts): a small gold dot «يُستحب», a grey mark «لا يُصام» and a
// ring «يُكره إفراده» on the days, the three under the month; a tap on a marked day (or on Ramadan's first and last)
// opens its evidence (FastingSheet.tsx) over the day's card. The marks follow the offset, as the Hijri days do.
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { totalOffset } from '../../daily/hijri'
import { useI18n } from '../../i18n'
import { monthAround, noon, sameDay, type CalDay, type CalEvent } from './calendar-model'
import { fastDayLocal, type FastDay } from './fasting-model'
import { FastingSheet } from './FastingSheet'
import { FAST } from './strings-fasting'
import { fill, gregorianText, hijriWritten, num } from './format'
import { getHadith, hadeethEncUrl, type HadithView } from './hadith-client'
import { ShareAsCard } from '../cards/ShareAsCard'
import { shareable } from '../cards/shareable'
import { isOffline, OFFLINE_LINE } from '../../offline-line/strings'
import { contentDir } from '../lang/served'
import { fatwa, mawlidExcerpt } from './fatwas'
import { StoredText } from './StoredText'
import { IcAdjust, IcBook, IcCalendar, IcCheckBadge, IcChevron, IcChevronPrev, IcQuestion } from './icons'
import { AddDaySheet, AddOccasionsSheet, useDeviceCalendar } from './DeviceCalendarSheets'
import { DEVCAL } from './strings-devcal'
import { Screen } from './Screen'
import { loadGlobalOffset, loadHijriOffset, saveHijriOffset } from './store'
import { TODAY } from './strings-today'
import { InStyle } from '../in-style'
import { countSepOf } from '../../i18n/digits'

const DAY = 86_400_000

// B16 (relay/w1/topics/calendar-premium.md): the premium design of this screen, in a build with VITE_POLISH_CALENDAR=on
// only. Vite writes the value at build time, so off this is the literal null, the branch below is dead code and the
// premium chunk is not in the build. The premium view draws this component's own month, marks, offset and sheets
// (CalendarView); nothing is computed there in a new way.
const CalendarPremium = import.meta.env.VITE_POLISH_CALENDAR === 'on' ? lazy(() => import('../polish/calendar/CalendarPremium')) : null

// «حبر» (relay/w1/topics/design-system-ink.md; the board calendar.png of all-pages-1224): the same month in the reader's other
// style, in a build with VITE_THEME_INK=on beside it. Off, the literal null, as above.
const CalendarInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_CALENDAR === 'on' ? lazy(() => import('../../theme/calendar/CalendarInk')) : null

/** What the premium design (polish/calendar/CalendarPremium.tsx, VITE_POLISH_CALENDAR) draws: this screen's own state. */
export type CalendarView = {
  month: CalDay[]
  fasts: Map<number, FastDay | null>
  offset: number
  today: Date
  selected: Date
  select: (d: Date) => void
  /** The month before or after the one shown (the classic arrows' own steps). */
  step: (way: 'prev' | 'next') => void
  device: ReturnType<typeof useDeviceCalendar>
  openAdjust: () => void
  openWhy: () => void
  openOccasions: () => void
  /** The screen's own sheets: «ضبط التاريخ», «لماذا لا نعرض بعض المناسبات؟», «أضف المناسبات إلى تقويم الجهاز». */
  sheets: ReactNode
}

export function Calendar() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const today = noon(new Date())
  const [userOffset, setUserOffset] = useState(loadHijriOffset)
  const [globalOffset, setGlobalOffset] = useState(0)
  useEffect(() => {
    loadGlobalOffset().then(setGlobalOffset)
  }, [])
  const offset = totalOffset(userOffset, globalOffset)
  const [anchor, setAnchor] = useState(today)
  const [selected, setSelected] = useState(today)
  const [sheet, setSheet] = useState(false)
  const [why, setWhy] = useState(false)
  // «أضف إلى تقويم الجهاز» (reply 0062 §2): only where the phone's calendar can take it (DeviceCalendarSheets.tsx).
  const device = useDeviceCalendar()
  const [addDay, setAddDay] = useState(false)
  const [addOccasions, setAddOccasions] = useState(false)
  const month = useMemo(() => monthAround(anchor, offset), [anchor, offset])
  // Each day's fasting mark, with the same offset as its Hijri date.
  const fasts = useMemo(() => new Map((month ?? []).map((d) => [d.date.getTime(), fastDayLocal(d.date, offset)] as const)), [month, offset])
  const [fastSheet, setFastSheet] = useState<Date | null>(null)
  const f = FAST[lang]

  if (!month) {
    const none = (
      <Screen title={s.calTitle}>
        <section className="dt-card dt-pad">
          <p className="dt-body">{s.noUmmAlQura}</p>
        </section>
      </Screen>
    )
    return CalendarInk ? <InStyle ink={<CalendarInk />} ornate={none} /> : none
  }

  const first = month[0]
  const last = month[month.length - 1]
  const shift = (d: Date) => new Date(d.getTime() + offset * DAY)
  const title = hijriWritten(shift(first.date), lang, { month: 'long', year: 'numeric' })
  const range = `${gregorianText(first.date, lang, { day: 'numeric', month: 'long' })} – ${gregorianText(last.date, lang, { day: 'numeric', month: 'long', year: 'numeric' })}`
  const weekdayIn = (weekday: 'short' | 'narrow' | 'long') => Array.from({ length: 7 }, (_, i) => gregorianText(new Date(2026, 9, 11 + i, 12), lang, { weekday }))
  const weekdays = weekdayIn('short')
  const weekdaysNarrow = weekdayIn('narrow')
  const weekdaysLong = weekdayIn('long')
  // Reply 0045 ج: the short names (in Arabic the whole names, «الخميس») can be wider than a seventh of a 375 px phone
  // at 115–135% text. Then the narrow names («خ») are shown, the whole name stays for screen readers; measured, so the
  // calendar at the phone's usual size keeps the short names.
  const gridRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const g = gridRef.current
    if (!g) return
    const check = () => {
      const cell = g.querySelector<HTMLElement>('.dt-cal-wd')
      const widths = [...g.parentElement!.querySelectorAll<HTMLElement>('.dt-cal-wd-measure span')].map((x) => x.getBoundingClientRect().width)
      if (cell && widths.length) setNarrow(Math.max(...widths) > cell.clientWidth - 2)
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(g)
    return () => ro.disconnect()
  }, [lang])
  const sel = month.find((d) => sameDay(d.date, selected)) ?? null
  const hijriName = (d: CalDay) => hijriWritten(shift(d.date), lang, { day: 'numeric', month: 'long' }) ?? ''

  if (CalendarPremium) {
    const page = (
      <Suspense fallback={null}>
        <CalendarPremium
          v={{
            month,
            fasts,
            offset,
            today,
            selected,
            select: setSelected,
            step: (way) => setAnchor(new Date(way === 'prev' ? first.date.getTime() - DAY : last.date.getTime() + DAY)),
            device,
            openAdjust: () => setSheet(true),
            openWhy: () => setWhy(true),
            openOccasions: () => setAddOccasions(true),
            sheets: (
              <>
                {device.many && addOccasions && <AddOccasionsSheet open onClose={() => setAddOccasions(false)} offset={offset} />}
                <Sheet open={why} onClose={() => setWhy(false)} title={s.whyButton}>
                  <WhyNotMarked />
                </Sheet>
                <Sheet open={sheet} onClose={() => setSheet(false)} title={s.offsetTitle}>
                  <OffsetChoices userOffset={userOffset} set={setUserOffset} />
                </Sheet>
              </>
            ),
          }}
        />
      </Suspense>
    )
    // «حبر»: the same page, given its own drawing by the one round it
    return CalendarInk ? <InStyle ink={<CalendarInk>{page}</CalendarInk>} ornate={page} /> : page
  }

  return (
    <Screen title={s.calTitle}>
      <section className="dt-card dt-cal">
        <div className="dt-cal-head">
          <button type="button" className="v2-icon-btn" aria-label={s.prevMonth} onClick={() => setAnchor(new Date(first.date.getTime() - DAY))}>
            <IcChevronPrev />
          </button>
          <span className="dt-cal-title">
            <span className="dt-cal-month">{title}</span>
            <span className="dt-cal-range">{range}</span>
          </span>
          <button type="button" className="v2-icon-btn" aria-label={s.nextMonth} onClick={() => setAnchor(new Date(last.date.getTime() + DAY))}>
            <IcChevron size={19} />
          </button>
        </div>
        <div className="dt-cal-wd-measure" aria-hidden="true">
          {weekdays.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        {/* Add-on 0072-add34 §ب3: a plain grid of buttons, not role="grid" (it had no rows, so VoiceOver was given a broken
            table). Each day's own name says its weekday and, when it has the dot, the legend's words: the column heads
            are for the eye only. */}
        <div className="dt-cal-grid" ref={gridRef}>
          {weekdays.map((w, i) => (
            <span key={w} className="dt-cal-wd" aria-hidden="true">
              {narrow ? weekdaysNarrow[i] : w}
            </span>
          ))}
          {Array.from({ length: first.weekday }, (_, i) => (
            <span key={`b${i}`} aria-hidden="true" />
          ))}
          {month.map((d) => {
            const isToday = sameDay(d.date, today)
            const isSel = sameDay(d.date, selected)
            const fd = fasts.get(d.date.getTime()) ?? null
            const kind = fd?.kind ?? null
            const single = kind === 'single' || !!fd?.reasons.includes('friday')
            return (
              <button
                key={d.date.getTime()}
                type="button"
                className={`dt-cal-day${isToday ? ' is-today' : ''}${isSel && !isToday ? ' is-selected' : ''}`}
                data-fast={kind ?? undefined}
                aria-label={[
                  weekdaysLong[d.weekday],
                  fill(s.dayLabel, { hijri: hijriName(d), greg: gregorianText(d.date, lang, { day: 'numeric', month: 'long' }) }),
                  kind === 'recommended' ? f.legend.recommended : kind === 'not' ? f.legend.not : '',
                  single ? f.legend.single : '',
                ]
                  .filter(Boolean)
                  .join(lang === 'ar' || lang === 'ur' ? '، ' : ', ')}
                aria-pressed={isSel}
                onClick={() => {
                  setSelected(d.date)
                  if (fd && (fd.kind || fd.ramadan)) setFastSheet(d.date)
                }}
              >
                <span className="dt-cal-h">{num(d.h.day, lang)}</span>
                <span className="dt-cal-g">{num(d.date.getDate(), lang)}</span>
                {(kind || single) && (
                  <span className="dt-cal-marks" aria-hidden="true">
                    {kind === 'recommended' && <span className="dt-cal-dot" />}
                    {kind === 'not' && <span className="dt-cal-mark is-not" />}
                    {single && <span className="dt-cal-mark is-single" />}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <div className="dt-cal-legend">
          <span className="dt-cal-legend-item">
            <span className="dt-cal-dot is-legend" aria-hidden="true" />
            {f.legend.recommended}
          </span>
          <span className="dt-cal-legend-item">
            <span className="dt-cal-mark is-not is-legend" aria-hidden="true" />
            {f.legend.not}
          </span>
          <span className="dt-cal-legend-item">
            <span className="dt-cal-mark is-single is-legend" aria-hidden="true" />
            {f.legend.single}
          </span>
        </div>
      </section>

      {sel && (
        <DayCard
          day={sel}
          hijri={hijriWritten(shift(sel.date), lang, { weekday: 'long', day: 'numeric', month: 'long' }) ?? ''}
          onAdd={device.day ? () => setAddDay(true) : undefined}
        />
      )}

      <section className="dt-card dt-pad">
        <p className="dt-body">{s.courtLine}</p>
        <div className="dt-chips">
          <button type="button" className="dt-chip" onClick={() => setSheet(true)}>
            <IcAdjust />
            {s.adjustDate}
          </button>
          <button type="button" className="dt-chip" onClick={() => setWhy(true)}>
            <IcQuestion />
            {s.whyButton}
          </button>
          {device.many && (
            <button type="button" className="dt-chip" data-devcal="occasions" onClick={() => setAddOccasions(true)}>
              <IcCalendar />
              {DEVCAL[lang].addOccasions}
            </button>
          )}
        </div>
        {/* The iPhone's Calendar app can show the Hijri date itself (reply 0062 §2.4); iPhone only. */}
        {device.many && <p className="dt-note dt-devcal-hint">{DEVCAL[lang].hint}</p>}
      </section>

      {sel && device.day && addDay && <AddDaySheet open onClose={() => setAddDay(false)} date={sel.date} offset={offset} ability={device} />}
      {device.many && addOccasions && <AddOccasionsSheet open onClose={() => setAddOccasions(false)} offset={offset} />}

      <FastingSheet
        open={!!fastSheet}
        onClose={() => setFastSheet(null)}
        title={fastSheet ? (hijriWritten(shift(fastSheet), lang, { weekday: 'long', day: 'numeric', month: 'long' }) ?? '') : ''}
        day={fastSheet ? (fasts.get(fastSheet.getTime()) ?? null) : null}
      />
      <Sheet open={why} onClose={() => setWhy(false)} title={s.whyButton}>
        <WhyNotMarked />
      </Sheet>
      <Sheet open={sheet} onClose={() => setSheet(false)} title={s.offsetTitle}>
        <OffsetChoices userOffset={userOffset} set={setUserOffset} />
      </Sheet>
    </Screen>
  )
}

/** «ضبط التاريخ»'s body: the user's offset now and its three choices (−1, none, +1, within ±2). */
function OffsetChoices({ userOffset, set }: { userOffset: number; set: (v: number) => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  return (
    <>
      <p className="dt-body">{fill(s.offsetNow, { n: num(userOffset, lang) })}</p>
      <div className="dt-chips">
        {(
          [
            [s.minusDay, userOffset - 1],
            [s.resetOffset, 0],
            [s.plusDay, userOffset + 1],
          ] as const
        ).map(([label, v]) => (
          <button
            key={label}
            type="button"
            className="dt-chip"
            disabled={v < -2 || v > 2}
            aria-pressed={label === s.resetOffset ? userOffset === 0 : undefined}
            onClick={() => {
              set(v)
              saveHijriOffset(v)
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}

function DayCard({ day, hijri, onAdd }: { day: CalDay; hijri: string; onAdd?: () => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const greg = gregorianText(day.date, lang, { day: 'numeric', month: 'long' })
  // One hadith per distinct id (both Eids share theirs).
  const seen = new Set<string>()
  const events = day.events.filter((e) => !seen.has(e.hadith_id) && seen.add(e.hadith_id))
  return (
    <section className="dt-card dt-pad dt-day" aria-live="polite">
      <div className="dt-muted">
        {hijri && (
          <>
            <bdi>{hijri}</bdi>
            {countSepOf(lang)}
          </>
        )}
        <bdi>{greg}</bdi>
      </div>
      {day.events.length > 0 && (
        <div className="dt-day-title">{day.events.map((e) => s.events[e.key as keyof typeof s.events] ?? e.name).join(' · ')}</div>
      )}
      {onAdd && (
        <div className="dt-chips dt-devcal-add">
          <button type="button" className="dt-chip" data-devcal="day" onClick={onAdd}>
            <IcCalendar />
            {DEVCAL[lang].addDay}
          </button>
        </div>
      )}
      {events.map((e) => (
        <EventHadith key={e.key} event={e} />
      ))}
    </section>
  )
}

export function EventHadith({ event }: { event: CalEvent }) {
  // HadeethEnc's translation in the content language (reply 0033 §أ1); the interface's texts stay in `lang`.
  const { lang, content } = useI18n()
  const s = TODAY[lang]
  const [h, setH] = useState<HadithView | null | 'loading'>('loading')
  const [src, setSrc] = useState(false)
  useEffect(() => {
    let alive = true
    setH('loading')
    getHadith(event.hadith_id, content).then((v) => alive && setH(v))
    return () => {
      alive = false
    }
  }, [event.hadith_id, content])
  if (h === 'loading') return <p className="dt-note">{s.hadithLoading}</p>
  if (!h) return <p className="dt-note">{isOffline() ? OFFLINE_LINE[lang].connect : s.hadithMissing}</p>
  return (
    <div className="dt-hadith">
      <p className="dt-hadith-text" lang="ar" dir="rtl">
        {h.text}
      </p>
      {h.translation && (
        <p className="dt-hadith-tr" lang={h.translation.lang} dir={contentDir(h.translation.lang)}>
          {h.translation.text}
        </p>
      )}
      <div className="dt-hadith-meta">
        <span className="dt-grade" lang="ar">
          <IcCheckBadge />
          {h.grade}
        </span>
        {h.attribution && (
          <span className="dt-muted" lang="ar">
            {h.attribution}
          </span>
        )}
      </div>
      <button type="button" className="dt-source" onClick={() => setSrc(true)} aria-label={fill(s.aboutSource, { name: `${s.hadithSource} · ${fill(s.hadithNumber, { id: num(Number(h.id), lang) })}` })}>
        <span className="dt-source-ic">
          <IcBook size={15} />
        </span>
        <span className="dt-source-text">
          <b>{s.hadithSource}</b> · {fill(s.hadithNumber, { id: num(Number(h.id), lang) })}
        </span>
        <IcChevron />
      </button>
      <Sheet open={src} onClose={() => setSrc(false)} title={s.hadithSource}>
        <p className="dt-body">{fill(s.hadithNumber, { id: num(Number(h.id), lang) })}</p>
        <a className="dt-btn" href={hadeethEncUrl(h.id, lang)} target="_blank" rel="noopener noreferrer">
          {s.openSource}
        </a>
      </Sheet>
      {/* «شارك كبطاقة» (all-pages-1224 §3): the occasion's hadith under its name */}
      {shareable(h) && <ShareAsCard testId={`event-cards-${event.key}`} make={async () => (await import('../cards/decks')).toolHadithDeck(h, lang, { title: s.events[event.key as keyof typeof s.events] ?? event.name })} />}
    </div>
  )
}

/** «لماذا لا نعرض بعض المناسبات؟»: the days left unmarked, then fatwa 15824 in full as stored and one sentence of
 *  13471 (reply 0031-add16 §5), each with its link. */
function WhyNotMarked() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const f = fatwa('15824')
  const m = mawlidExcerpt()
  return (
    <div className="dt-why">
      <p className="dt-body">{fill(s.whyIntro, { days: s.notMarkedDays })}</p>
      {f && (
        <article className="dt-fatwa">
          <h3 lang="ar" dir="rtl">
            {f.title}
          </h3>
          <p className="dt-label">{s.question}</p>
          <p className="dt-fatwa-text" lang="ar" dir="rtl">
            <StoredText text={f.question} />
          </p>
          <p className="dt-label">{s.answer}</p>
          <p className="dt-fatwa-text" lang="ar" dir="rtl">
            <StoredText text={f.answer} />
          </p>
          <a className="dt-btn" href={f.url} target="_blank" rel="noopener noreferrer">
            {s.openFatwa}
          </a>
        </article>
      )}
      {m && (
        <article className="dt-fatwa" data-fatwa="13471">
          <h3 lang="ar" dir="rtl">
            {m.title}
          </h3>
          {m.sentence && (
            <p className="dt-fatwa-text" lang="ar" dir="rtl">
              «{m.sentence}»
            </p>
          )}
          <a className="dt-btn" href={m.url} target="_blank" rel="noopener noreferrer">
            {s.fatwaFull}
          </a>
        </article>
      )}
    </div>
  )
}
