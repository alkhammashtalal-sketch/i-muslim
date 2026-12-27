// «رمضان» at /today/ramadan (imuslim://today/ramadan; add-ons 0072-add26 §4 and 0072-add34 §ب8). From 1 Sha'ban it
// counts down to Ramadan; in Ramadan it is complete: the day of the month, the countdown to iftar or to the Fajr adhan
// (and on the iPhone the same countdown on the Lock Screen), and every day the month's table. The table is the app's
// own prayer times for the saved place with the times screen's settings (ramadan-model.ts); the end of suhoor is the
// Fajr adhan and there is no «إمساك» column. Under it Ibn Baz's fatwa 11916 as stored from its page, with its link.
import { lazy, Suspense, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react'
import type { Lang } from '../../../../../shared/api'
import { useI18n } from '../../../i18n'
import { ymdIn } from '../../../daily/prayer'
import { countdownAvailable, countLocale, FastingCountdown } from '../../../native/fasting-countdown'
import { cut, fatwa, shownQuote } from '../fatwas'
import { IcChevron } from '../icons'
import { fill, gregorianText, num, timeOf, unparted } from '../format'
import { PlaceSheet, usePlace, usePlaceName } from '../place'
import { useNow } from '../prayer-state'
import { EVENT as NAV_EVENT } from '../../../quran/route'
import { Screen } from '../Screen'
import { StoredText } from '../StoredText'
import { loadPrayerChoices, prayerOptions, resolvePrayer } from '../store'
import { TODAY } from '../strings-today'
import { courtLine } from '../court-line'
import { countdownAt, countdownSpan, hoursMinutes, liveFits, monthTable, ramadanShownState, type Countdown, type RamadanState } from './ramadan-model'
import { useEids } from '../../../occasions/eid-store'
import { switchHour, timesAt, useOccasionOffset, useRamadanDays } from '../../../occasions/occasion-store'
import { ramadanPageOf } from '../../occasions-art/ramadan-page'
import { InStyle } from '../../in-style'
import { RAMADAN, type RamadanStrings } from './strings-ramadan'
import { RamadanParts, type PartsInput } from './parts/RamadanParts'
import { timeLeft } from './parts/text'
import { SendTimetable } from './SendTimetable'
import './ramadan.css'
import { daysText, RAMADAN_PATH } from './days-text'

// The home card's line and path, read there without this page's code (add-on 0072-add160 §ب12).
export { daysText, RAMADAN_PATH }
import { countsApart, numberLocale } from '../../../i18n/digits'

/** The fasting adhkar, in the adhkar page all year (data/mawaqif.json «الصيام»; add-on 0072-add38 §1). */
const toAdhkar = (e: MouseEvent) => {
  e.preventDefault()
  // navigate() keeps the page's own query (?lang=…): the section joins it rather than following it.
  const q = new URLSearchParams(location.search)
  q.set('part', 'fasting')
  history.pushState({ muslimToday: true }, '', `/today/adhkar?${q}`)
  window.dispatchEvent(new Event(NAV_EVENT))
}
const civilNoon = (d: { y: number; m: number; d: number }) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))

// B12 (relay/w1/topics/times-premium.md item 4): the premium page, in a build with VITE_POLISH_TIMES=on only; off, the
// literal null, the branch is dead code and its chunk is not in the build. It draws this page's own state, rows, words,
// countdown and fatwa.
const RamadanPremium = import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../polish/times/RamadanPremium')) : null

// islamic-art-1224.md: the page in its night mihrab (occasions-art/RamadanMihrab.tsx), in a build with VITE_OCC_LANTERNS=on
// only; off, the literal null, as above. The same state, rows, words, countdown, dhikr and fatwa. Which of the two a
// reader sees is ramadan-page.ts's one decision: the ornate style keeps the premium page.
const RamadanMihrab = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(() => import('../../occasions-art/RamadanMihrab')) : null

// «حبر» (design-system-ink.md): the same state in the ink style's drawing, in a build with VITE_THEME_INK=on only, over the
// premium page, and only when the reader's style is «حبر» (in-style.tsx); off, the literal null, as above.
const RamadanInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../../theme/ramadan/RamadanInk')) : null

/** What the premium page (polish/times/RamadanPremium.tsx) draws: this page's own state and rows. */
export type RamadanView = {
  state: RamadanState | null
  hasPlace: boolean
  placeName: string | null
  rows: ReturnType<typeof monthTable> | null
  countdown: Countdown | null
  methodLine: string
  /** The day whose Fajr or Maghrib is counted to: its row is shaded. */
  today: { y: number; m: number; d: number }
  now: Date
  tz: string
  /** The countdown's own span on the mihrab's arc (occasions-art/) and on «حبر»'s: from the Fajr to the Maghrib, or the Maghrib
   *  to the Fajr. */
  arc?: { from: Date; to: Date } | null
  openPlace: () => void
  toAdhkar: (e: MouseEvent) => void
  /** What the sections under the head take (parts/RamadanParts.tsx): the same in both designs. */
  parts: PartsInput
  sheets: ReactNode
}

export function RamadanPage() {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const [place, setPlace] = usePlace()
  const placeName = usePlaceName(place)
  const [sheet, setSheet] = useState(false)
  const offset = useOccasionOffset() // the one the engine decided with (occasions-148 review)
  const now = useNow(15_000)
  const tz = place?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = ymdIn(now, tz)
  const todayKey = `${today.y}-${today.m}-${today.d}`
  const prefs = useMemo(() => resolvePrayer(loadPrayerChoices(), place), [place])
  const opts = useMemo(() => prayerOptions(prefs), [prefs])
  // occasions-148: the month as the occasions engine shows it (its kill switch, its Maghrib, never under a reading)
  const shown = useRamadanDays()
  const eids = useEids()
  const minute = Math.floor(now.getTime() / 60_000)
  const state = useMemo(() => ramadanShownState(now, tz, offset, shown, timesAt(place, opts), switchHour('ramadan'), eids), [todayKey, offset, shown, opts, eids, minute]) // eslint-disable-line
  const rows = useMemo(() => (place && state ? monthTable(place, state.ramadan.days, opts) : null), [place, state, opts])
  const countdown = place && state?.phase === 'ramadan' ? countdownAt(place, now, state.ramadan.days, opts) : null
  const y = state ? num(state.ramadan.year, lang) : ''

  const parts: PartsInput = { state, place, now, offset, opts }
  const placeLine = `${placeName ? `${placeName} · ` : ''}${fill(s.methodLine, { m: s.methods[prefs.method] })}`
  // the row shaded in the month's table: the day whose Fajr or Maghrib is counted to (after Maghrib, tomorrow's)
  const row = countdown ? ymdIn(countdown.at, tz) : today

  // The place's sheet: the same in both designs.
  const sheets = (
    <PlaceSheet
      open={sheet}
      onClose={() => setSheet(false)}
      onPick={(p) => {
        setPlace(p)
        setSheet(false)
      }}
    />
  )
  if (import.meta.env.VITE_OCC_LANTERNS === 'on' && RamadanMihrab && ramadanPageOf({ premium: !!RamadanPremium, mihrab: true }) === 'mihrab')
    return (
      <Suspense fallback={null}>
        <RamadanMihrab
          v={{
            state,
            hasPlace: !!place,
            placeName,
            rows,
            countdown,
            methodLine: fill(s.methodLine, { m: s.methods[prefs.method] }),
            today: row,
            now,
            tz,
            arc: place && countdown ? countdownSpan(place, countdown, opts) : null,
            openPlace: () => setSheet(true),
            toAdhkar,
            parts,
            sheets,
          }}
        />
      </Suspense>
    )
  // (the view written here again, and not once for both: without the switch this file's build stays the one before it)
  if (RamadanInk && RamadanPremium) {
    const v: RamadanView = {
      state,
      hasPlace: !!place,
      placeName,
      rows,
      countdown,
      methodLine: fill(s.methodLine, { m: s.methods[prefs.method] }),
      today: row,
      now,
      tz,
      openPlace: () => setSheet(true),
      toAdhkar,
      parts,
      sheets,
    }
    const page = (
      <Suspense fallback={null}>
        <RamadanPremium v={v} />
      </Suspense>
    )
    return <InStyle ink={<RamadanInk v={{ ...v, arc: place && countdown ? countdownSpan(place, countdown, opts) : null }} />} ornate={page} />
  }
  if (RamadanPremium)
    return (
      <Suspense fallback={null}>
        <RamadanPremium
          v={{
            state,
            hasPlace: !!place,
            placeName,
            rows,
            countdown,
            methodLine: fill(s.methodLine, { m: s.methods[prefs.method] }),
            today: row,
            now,
            tz,
            openPlace: () => setSheet(true),
            toAdhkar,
            parts,
            sheets,
          }}
        />
      </Suspense>
    )

  return (
    <Screen title={R.title}>
      {!state ? (
        <section className="dt-card dt-pad">
          <p className="dt-note">{R.noCalendar}</p>
        </section>
      ) : (
        <>
          <section className="dt-card dt-pad rm-head" data-testid="ramadan-head" data-phase={state.phase}>
            <h2>{fill(R.yearTitle, { y })}</h2>
            {state.phase === 'ramadan' ? (
              <TodayInRamadan state={state} countdown={countdown} now={now} lang={lang} tz={tz} placeName={placeName} rowFast={rows?.[(state.dayN ?? 1) - 1]?.fastMs ?? null} />
            ) : state.phase === 'off' ? null : (
              <>
                <p className="rm-big" data-testid="ramadan-until">
                  {fill(R.untilRamadan, { d: daysText(state.daysLeft ?? 0, lang) })}
                </p>
                <p className="dt-note">{fill(R.firstDay, { date: dateLong(state.ramadan.days[0], lang) })}</p>
              </>
            )}
            <p className="dt-note">{courtLine(lang, tz)}</p>
          </section>

          <RamadanParts input={parts} skin="daily" toAdhkar={toAdhkar} />

          {!place ? (
            <section className="dt-card dt-pad">
              <p className="dt-lead">{s.setCity}</p>
              <button type="button" className="dt-btn dt-btn-primary" onClick={() => setSheet(true)}>
                {s.placeTitle}
              </button>
            </section>
          ) : (
            rows && (
              <section className="dt-card dt-pad rm-table-card" aria-labelledby="rm-table-h">
                <h2 id="rm-table-h">{R.tableTitle}</h2>
                <p className="dt-note">
                  {placeName ? `${placeName} · ` : ''}
                  {fill(s.methodLine, { m: s.methods[prefs.method] })}
                </p>
                <div className="rm-scroll" tabIndex={0} role="region" aria-labelledby="rm-table-h">
                  <table className="rm-table" data-testid="ramadan-table">
                    <thead>
                      <tr>
                        <th scope="col">{R.colDay}</th>
                        <th scope="col">{R.colDate}</th>
                        <th scope="col">
                          {s.prayers.fajr}
                          <span className="rm-th-sub">{R.fajrSub}</span>
                        </th>
                        <th scope="col">{s.prayers.sunrise}</th>
                        <th scope="col">{s.prayers.dhuhr}</th>
                        <th scope="col">{s.prayers.asr}</th>
                        <th scope="col">
                          {s.prayers.maghrib}
                          <span className="rm-th-sub">{s.iftar}</span>
                        </th>
                        <th scope="col">{s.prayers.isha}</th>
                        <th scope="col">{R.colFast}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const isToday = r.day.y === row.y && r.day.m === row.m && r.day.d === row.d
                        const t = (d: Date) => timeOf(d, lang, tz)
                        return (
                          <tr key={r.n} className={isToday ? 'is-today' : undefined} aria-current={isToday ? 'date' : undefined}>
                            <th scope="row">{num(r.n, lang)}</th>
                            <td>{gregorianText(civilNoon(r.day), lang, { day: 'numeric', month: 'short' }, 'UTC')}</td>
                            <td className="rm-strong">{t(r.fajr)}</td>
                            <td>{t(r.sunrise)}</td>
                            <td>{t(r.dhuhr)}</td>
                            <td>{t(r.asr)}</td>
                            <td className="rm-strong">{t(r.maghrib)}</td>
                            <td>{t(r.isha)}</td>
                            <td dir="ltr">{hoursMinutes(r.fastMs, numLocale(lang))}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="dt-note">{R.tableNote}</p>
                <div className="dt-btn-row">
                  <SendTimetable rows={rows} year={state.ramadan.year} placeLine={placeLine} lang={lang} tz={tz} className="dt-btn" />
                </div>
              </section>
            )
          )}

          <Fatwa11916 lang={lang} />
        </>
      )}
      {sheets}
    </Screen>
  )
}

export const numLocale = (lang: Lang) => numberLocale(lang)


export const dateLong = (d: { y: number; m: number; d: number }, lang: Lang) =>
  gregorianText(civilNoon(d), lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, 'UTC')

/** What the fast's length is called: the fast shown is the one whose Fajr or Maghrib is counted to, so from Maghrib to midnight
 *  it is tomorrow's («مدة صوم الغد»); after midnight it is the day's own. */
export const fastName = (R: RamadanStrings, countdown: Countdown | null, now: Date, tz: string) => {
  const at = (d: Date) => Object.values(ymdIn(d, tz)).join('-')
  return countdown?.kind === 'suhoor' && at(countdown.at) !== at(now) ? R.fastTomorrow : R.fastToday
}

export function TodayInRamadan({
  state,
  countdown,
  now,
  lang,
  tz,
  placeName,
  rowFast,
}: {
  state: RamadanState
  countdown: Countdown | null
  now: Date
  lang: Lang
  tz: string
  placeName: string | null
  rowFast: number | null
}) {
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  return (
    <>
      <p className="rm-big" data-testid="ramadan-day">
        {/* from Maghrib to Fajr, by its night: «ليلة ٩ من رمضان» */}
        {fill(countdown?.kind === 'suhoor' ? R.nightOf : R.dayOf, { n: num(state.dayN ?? 1, lang) })}
      </p>
      {countdown && (
        <div className="rm-count" data-testid="ramadan-countdown" data-kind={countdown.kind}>
          <span className="dt-muted">{countdown.kind === 'iftar' ? R.leftIftar : R.leftFajr}</span>
          <span className="rm-count-left">{unparted(timeLeft(countdown.at.getTime() - now.getTime(), lang, s))}</span>
          <span className="dt-muted">
            {countdown.kind === 'iftar' ? s.prayers.maghrib : s.prayers.fajr} {timeOf(countdown.at, lang, tz)}
          </span>
        </div>
      )}
      {rowFast != null && <p className="dt-note">{unparted(fill(fastName(R, countdown, now, tz), { d: timeLeft(rowFast, lang, s) }))}</p>}
      {countdown && <LockCountdown countdown={countdown} now={now} lang={lang} tz={tz} placeName={placeName} />}
    </>
  )
}

/** «اعرض العدّاد على شاشة القفل»: on the iPhone, once the time is within Apple's eight hours. */
export function LockCountdown({ countdown, now, lang, tz, placeName }: { countdown: Countdown; now: Date; lang: Lang; tz: string; placeName: string | null }) {
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const [ok, setOk] = useState<{ supported: boolean; enabled: boolean } | null>(null)
  const [active, setActive] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void countdownAvailable().then((r) => {
      if (!alive) return
      setOk(r)
      if (r.supported) void FastingCountdown.active().then((a) => alive && setActive(a.active), () => undefined)
    })
    return () => {
      alive = false
    }
  }, [])
  if (!ok?.supported) return null
  const fits = liveFits(countdown, now)
  const start = async () => {
    setMsg(null)
    const name = countdown.kind === 'iftar' ? s.prayers.maghrib : s.prayers.fajr
    const at = countsApart([`${name} ${timeOf(countdown.at, lang, tz)}`, placeName].filter(Boolean).join(' · '), lang)
    const r = await FastingCountdown.start({
      kind: countdown.kind,
      title: countdown.kind === 'iftar' ? R.leftIftar : R.leftFajr,
      target: countdown.at.getTime(),
      at,
      locale: countLocale(lang),
      stop: R.lockEnd,
      rtl: lang === 'ar' || lang === 'ur',
    }).catch(() => ({ ok: false, error: 'failed' }))
    if (r.ok) {
      setActive(true)
      setMsg(R.lockOn)
    } else setMsg(r.error === 'disabled' ? R.lockOff : R.lockError)
  }
  const end = async () => {
    await FastingCountdown.end().catch(() => undefined)
    setActive(false)
    setMsg(null)
  }
  return (
    <div className="rm-lock" data-testid="ramadan-lock">
      <div className="dt-btn-row">
        <button type="button" className="dt-btn dt-btn-primary" onClick={start} disabled={!ok.enabled || !fits}>
          {R.lockStart}
        </button>
        {active && (
          <button type="button" className="dt-btn" onClick={end}>
            {R.lockEnd}
          </button>
        )}
      </div>
      {!ok.enabled && <p className="dt-note">{R.lockOff}</p>}
      {ok.enabled && !fits && <p className="dt-note">{R.lockLater}</p>}
      {msg && (
        <p className="dt-note" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}

/** What 11916 was asked, and the first sentence of its answer, each cut from the stored text (fatwas.ts cut): none shown if it is not
 *  there. The answer's «هذا التفصيل» is of the question: alone under the app's own table, it read as if it were said of that table (the
 *  review of 27 December). */
const ASKED_11916 = 'وضعهم وقتًا للإمساك يسبق وقت آذان الفجر بربع ساعة، فهل لعملهم هذا أصل من السنة؟'
const ANSWER_11916 = 'لا أعلم لهذا التفصيل أصلًا، بل الذي دل عليه الكتاب والسنة أن الإمساك يكون بطلوع الفجر'

/** Ibn Baz 11916 «حكم الإمساكيات التي توزع في شهر رمضان», as stored from its page (data/fatwas.json): what was asked and the answer's
 *  first sentence, whose it is and its full link; the question, the whole answer and its three footnotes, unedited, folded (the council's decision,
 *  24 December: open, it was a third of the page). */
export function Fatwa11916({ lang }: { lang: Lang }) {
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const f = fatwa('11916')
  if (!f) return null
  const said = cut(f.answer, ANSWER_11916)
  const asked = said && cut(f.question, ASKED_11916)
  return (
    <section className="dt-card dt-pad" aria-labelledby="rm-fatwa-h" data-testid="ramadan-fatwa">
      <h2 id="rm-fatwa-h">{R.aboutSuhoor}</h2>
      <article className="dt-fatwa" data-fatwa="11916">
        {asked && (
          <>
            <p className="dt-label">{s.question}</p>
            <p className="dt-fatwa-text" lang="ar" dir="rtl" data-testid="fatwa-asked">
              «{shownQuote({ text: asked, elided: true })}»
            </p>
            <p className="dt-label">{s.answer}</p>
          </>
        )}
        {said && (
          <p className="dt-fatwa-text" lang="ar" dir="rtl" data-testid="fatwa-said">
            «{said} …»
          </p>
        )}
        <p className="dt-row-sub">
          <bdi lang="ar">الشيخ عبد العزيز بن باز رحمه الله</bdi> · {fill(s.fatwaOf, { n: num(Number(f.number), lang) })}
        </p>
        {lang !== 'ar' && <p className="dt-note">{R.arabicOnly}</p>}
        <a className="dt-btn" href={f.url} target="_blank" rel="noopener noreferrer">
          {s.openFatwa}
        </a>
        <details className="rm-fatwa-rest" data-testid="fatwa-rest">
          <summary>
            <span>{R.fatwaRest}</span>
            <IcChevron />
          </summary>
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
          {f.footnotes && (
            <ol className="rm-footnotes" lang="ar" dir="rtl">
              {f.footnotes.map((n, i) => (
                <li key={i}>
                  <StoredText text={n} />
                </li>
              ))}
            </ol>
          )}
        </details>
      </article>
    </section>
  )
}

