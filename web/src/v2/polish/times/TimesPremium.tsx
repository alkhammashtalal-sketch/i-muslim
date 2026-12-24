// «مواقيت الصلاة» in the premium design (relay/w1/topics/times-premium.md B12 items 1, 2 and 5 with the addenda of 21:45
// and 22:30; the board design-audit/times/models_final.html, the shots final-1-today, final-5-today-night and
// final-2-scrolled), read only in a build with VITE_POLISH_TIMES=on. It draws the times screen's own state (PrayerTimes.tsx
// TimesView): every time, name, line and countdown is the screen's, from the same functions; nothing is computed here
// but the card's sky (hero-model.ts), from those same instants.
//   - the shared painted header (polish/header, header-safe-area.md) in the frame of the premium pages (PremiumPage), its
//     paper by day and lapis by night with «ضوء الوقت» (CLAUDE.md §8, add-on 0072-add283);
//   - the place and the date under the header, never over its painting;
//   - «الصلاة القادمة»: the new widget A's sky (HeroSky.tsx), day or night by the time, not the app's mode;
//   - the six rows: one mark only, the prayer whose time is current (a gold edge, «الآن» and its line from the screen's
//     own strings: «وقت … قائم — ينتهي …»); the adhan and the bell at the row's end as today, the bell on marked;
//   - under them: suhoor, iftar and the night; the times voluntary prayer is not prayed (their quotes and sources whole,
//     in their sheet); the lapis card to the month's table; the method and «كيف تُحسب المواقيت».
// The lines the screen shows between the card and the rows stay, in a quiet strip under the card: the wait when no
// prayer's time is current, Duha's line, the forbidden window now, and rule 11's «وما بعد منتصف الليل؟» (CLAUDE.md §3).
import { lazy, Suspense, useMemo, useState } from 'react'
import { Sheet } from '../../../components/Sheet'
import { forbiddenNow, forbiddenWindows } from '../../../daily/forbidden'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import type { EndReason } from '../../../daily/prayer-window'
import { langMeta, useI18n } from '../../../i18n'
import { ADHAN_CREDIT, ALERT_TEXT } from '../../../native/alert-strings'
import { isNative } from '../../../native/platform'
import { LockCountdown } from '../../../native/LockCountdown'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { writtenInLatin } from '../../../../../shared/langs'
import { AR_SEP, sepOf } from '../../daily/arabic-marks'
import { useDaySky } from '../../daily/day-clock'
import { duration, fill, gregorianText, hijriWritten, num } from '../../daily/format'
import { useHijriOffset } from '../../daily/hijri-offset'
import { IcChevron, IcPin } from '../../daily/icons'
import { MONTH_PATH } from '../../daily/month/strings-month'
import { AdhanIcon, BellIcon, Forbidden, IshaAfterMidnight, SunanLineView, SunanSources, type TimesView } from '../../daily/PrayerTimes'
import type { Five } from '../../daily/prayer-state'
import { iosNeedsHomeScreen } from '../../daily/push'
import { openToday, Privacy } from '../../daily/Screen'
import { prayerOptions } from '../../daily/store'
import { PRAYER_NOW } from '../../daily/strings-prayer-now'
import { TIMES_EXPLAIN } from '../../daily/strings-times-explain'
import { TODAY } from '../../daily/strings-today'
import { sunanLine, sunanRowName } from '../../daily/sunan'
import { CityPrompt } from '../../daily/TimesExplain'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { HeroSky } from './HeroSky'
import { heroSky } from './hero-model'
import { TIMES_PREMIUM } from './strings-times-premium'
import { useTpInk } from './use-tp-ink'
import './times-premium.css'

const JourneyCard = lazy(() => import('../../journey/JourneyCard'))
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const DAY = 86_400_000

export default function TimesPremium({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = TIMES_PREMIUM[lang]
  const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const rtl = langMeta(lang).dir === 'rtl'
  const { place, placeName, state, now, t, tz, prefs } = v
  const ink = useTpInk()
  const hijri = hijriWritten(now, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, tz)
  const greg = gregorianText(now, lang, { day: 'numeric', month: 'long' }, tz)
  const [forbiddenOpen, setForbiddenOpen] = useState(false)
  const { method } = prefs

  return (
    <PremiumPage title={s.timesTitle} testId="times-premium">
      <div ref={ink} className="tp" data-testid="tp-root">
        <div className="tp-place">
          <button type="button" className="tp-place-btn" onClick={() => v.setSheet('place')} aria-label={fill(s.changePlace, { place: placeName ?? s.placeTitle })}>
            <IcPin />
            {place ? (
              <>
                {placeName ?? s.placeTitle}
                {place.source === 'gps' && <span className="tp-muted"> · {s.auto}</span>}
              </>
            ) : (
              s.setCity
            )}
          </button>
          <span className="tp-date">
            {hijri && (
              <>
                <bdi>{hijri}</bdi> ·{' '}
              </>
            )}
            <bdi>{greg}</bdi>
          </span>
        </div>

        <CityPrompt />
        {isNative() && (
          <Suspense fallback={null}>
            <JourneyCard lang={lang} onCity={() => v.setSheet('place')} />
          </Suspense>
        )}

        {!place || !state ? (
          <section className="tp-card tp-pad">
            <p className="tp-lead">{s.setCity}</p>
            <button type="button" className="tp-btn" onClick={() => v.setSheet('place')}>
              <IcPin />
              {s.placeTitle}
            </button>
          </section>
        ) : (
          <>
            <NextSky v={v} rtl={rtl} />
            <NowStrip v={v} />
            {isNative() && <LockCountdown lang={lang} />}
            <Rows v={v} />
            {v.playing?.status === 'error' && (
              <p className="tp-note" role="status">
                {al.adhanCantPlay}
              </p>
            )}
            {v.anyAdhan && (
              <div className="tp-note dt-adhan-source" data-testid="adhan-source">
                {writtenInLatin(lang) ? (
                  <>
                    <p>{al.adhanFrom}</p>
                    <p dir="ltr" lang="en">
                      <a className="text-link" href={ADHAN_CREDIT.url} target="_blank" rel="noopener noreferrer">
                        {ADHAN_CREDIT.name}
                      </a>
                      {' · '}
                      <span className="dt-nowrap">{ADHAN_CREDIT.mark}</span>
                    </p>
                  </>
                ) : (
                  <p>
                    <a className="text-link" href={ADHAN_CREDIT.url} target="_blank" rel="noopener noreferrer">
                      {al.adhanFrom}
                    </a>
                  </p>
                )}
              </div>
            )}
            {v.bells && iosNeedsHomeScreen() && <p className="tp-note">{s.bellIos}</p>}
            {v.bellMsg && (
              <p className="tp-note" role="status">
                {v.bellMsg}
              </p>
            )}

            <h2 className="tp-sec">
              <Medal />
              {s.suhoorTitle}
            </h2>
            <section className="tp-card tp-list" data-testid="tp-suhoor">
              <TRow title={s.suhoorEnds} sub={s.atFajr} value={t(state.today.suhoorEnd)} />
              <TRow title={s.iftar} sub={s.atMaghrib} value={t(state.today.iftar)} />
              <TRow title={s.midnight} value={t(state.today.midnight)} />
              <TRow title={s.lastThird} value={t(state.today.lastThird)} />
            </section>

            <h2 className="tp-sec">
              <Medal />
              {s.forbiddenTitle}
            </h2>
            <ForbiddenRow v={v} onOpen={() => setForbiddenOpen(true)} />
            <Sheet open={forbiddenOpen} onClose={() => setForbiddenOpen(false)} title={s.forbiddenTitle}>
              <div className="tp-forbidden-sheet">
                <Forbidden today={state.today} now={now} t={t} />
              </div>
            </Sheet>

            <h2 className="tp-sec">
              <Medal />
              {P.wholeMonth}
            </h2>
            <MonthCard v={v} />

            <section className="tp-card tp-list tp-links">
              <button type="button" className="tp-link" onClick={() => v.setSheet('method')}>
                <span className="tp-mark" aria-hidden="true" />
                <span className="tp-link-text">
                  <span className="tp-row-title">{fill(s.methodLine, { m: s.methods[method] })}</span>
                  {prefs.choice === 'auto' && <span className="tp-row-sub">{s.methodAutoNote}</span>}
                  {method === 'UmmAlQura' && <span className="tp-row-sub">{s.ramadanIsha}</span>}
                </span>
                <IcChevron />
              </button>
              <button type="button" className="tp-link" onClick={() => v.setSheet('explain')} data-testid="times-explain-open">
                <span className="tp-mark" aria-hidden="true" />
                <span className="tp-link-text">
                  <span className="tp-row-title">{TIMES_EXPLAIN[lang].title}</span>
                </span>
                <IcChevron />
              </button>
            </section>
          </>
        )}
        <Privacy>{s.privacyTimes}</Privacy>
      </div>
      {v.sheets}
    </PremiumPage>
  )
}

/** «الصلاة القادمة» on the widget's sky. */
function NextSky({ v, rtl }: { v: TimesView; rtl: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const state = v.state!
  const daySky = useDaySky()
  const opts = useMemo(() => prayerOptions(v.prefs), [v.prefs])
  // the path's next day, for the dotted path after Maghrib: the same engine and options as the screen's own days
  const tomorrow = useMemo(() => (v.place ? dayTimes(v.place, ymdIn(new Date(state.today.dhuhr.getTime() + DAY), v.tz), opts) : null), [v.place, state.today.dhuhr.getTime(), v.tz, opts])
  const sky = heroSky(v.now, daySky.state, state.today, tomorrow, state.next.name)
  const name = sunanRowName(state.next.name, s.prayers[state.next.name], lang, v.friday)
  // The time and «in …»: between them the app's separator (arabic-marks.ts sepOf), «·» in Latin digits; where it is
  // «✦» (Arabic-script digits) a drawn star in its place, since iOS shows the character as a box in the Arabic font.
  const line = { at: v.t(state.next.at), until: fill(s.inDuration, { d: duration(state.next.at.getTime() - v.now.getTime(), lang, s) }), star: sepOf(lang).trim() === AR_SEP }
  return <HeroSky sky={sky} rtl={rtl} label={s.nextPrayer} name={name} line={line} />
}

/** The current prayer's line, from the screen's own strings (PrayerTimes.tsx NextCard): «وقت … قائم — ينتهي …». */
function currentLine(v: TimesView, lang: ReturnType<typeof useI18n>['lang']): string | null {
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const cur = v.state!.now
  if (!cur.current) return null
  const nameOf = (n: Five) => sunanRowName(n, s.prayers[n], lang, v.friday)
  const ends = (r: EndReason) => (r === 'midnight' ? WIDGET_STRINGS[lang].midnight : r === 'sunrise' ? s.prayers.sunrise : nameOf(r))
  return cur.current === 'asr'
    ? fill(pn.asrLine, { p: nameOf('asr'), m: s.prayers.maghrib, t: v.t(cur.currentEndsAt!) })
    : cur.current === 'isha'
      ? fill(pn.ishaLine, { p: nameOf('isha'), r: ends(cur.endReason!), t: v.t(cur.currentEndsAt!) })
      : fill(pn.currentLine, { p: nameOf(cur.current), t: v.t(cur.currentEndsAt!), r: ends(cur.endReason!) })
}

/** The lines between the card and the rows (PrayerTimes.tsx NextCard), quiet: the wait when no prayer is current (or
 *  the current line when its row is not today's), Duha, the forbidden window now, and rule 11's question. */
function NowStrip({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const state = v.state!
  const cur = state.now
  const nameOf = (n: Five) => sunanRowName(n, s.prayers[n], lang, v.friday)
  const rowShown = SIX.some(v.isCurrentRow)
  const wait = !cur.current ? fill(cur.period === 'after_midnight' ? pn.afterMidnightLine : pn.afterSunriseLine, { p: cur.period === 'after_midnight' ? s.prayers.isha : nameOf(state.next.name) }) : null
  const line = wait ?? (rowShown ? null : currentLine(v, lang))
  const [afterSunrise, beforeZawal] = forbiddenWindows(state.today)
  const duha = cur.period === 'after_sunrise' && v.now < beforeZawal.from ? fill(pn.duhaLine, { a: v.t(afterSunrise.to), b: v.t(beforeZawal.from) }) : null
  const forbidden = forbiddenNow(state.today, v.now)
  const differ = cur.current === 'isha' || cur.period === 'after_midnight'
  if (!line && !duha && !forbidden && !differ) return null
  return (
    <section className="tp-strip" data-testid="tp-strip" data-period={cur.period} data-current={cur.current ?? undefined}>
      {line && (
        <p className={`tp-strip-line${wait ? ' is-wait' : ''}`} data-testid="prayer-now-line">
          {line}
        </p>
      )}
      {duha && (
        <p className="tp-strip-sub" data-testid="prayer-duha">
          {duha}
        </p>
      )}
      {forbidden && (
        <p className="tp-strip-forbidden" data-forbidden={forbidden.key}>
          {fill(s.forbiddenNowLine, { b: v.t(forbidden.to) })}
        </p>
      )}
      {differ && <IshaAfterMidnight />}
    </section>
  )
}

/** The six rows: the current prayer marked alone (B12 item 1). */
function Rows({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const state = v.state!
  const line = currentLine(v, lang)
  return (
    <section className="tp-card tp-rows" aria-label={s.timesTitle} data-testid="tp-rows">
      {SIX.map((n) => {
        const on = v.isCurrentRow(n)
        const playing = v.playing?.prayer === n && v.playing.status !== 'error'
        const sunan = sunanLine(n, lang, v.friday)
        return (
          <div key={n} className={`tp-pr${on ? ' is-current' : ''}`} data-row={n} aria-current={on ? 'time' : undefined}>
            <span className="tp-pr-name" data-row-name={n}>
              <span className="tp-pr-title">
                <span className="tp-pr-word">{sunanRowName(n, s.prayers[n], lang, v.friday)}</span>
                {on && (
                  <span className="tp-now" data-testid="tp-now">
                    {pn.nowTag}
                  </span>
                )}
              </span>
              <SunanLineView prayer={n} friday={v.friday} />
              {on && line && (
                <span className="tp-pr-ends" data-testid="tp-row-line">
                  {line}
                </span>
              )}
            </span>
            <span className="tp-pr-end">
              <span className="tp-pr-at" data-testid={`tp-at-${n}`}>
                {v.t(state.today[n])}
              </span>
              {sunan && <span className="sr-only">{`${WIDGET_STRINGS[lang].sunan.comma}${sunan.spoken}`}</span>}
              {v.anyAdhan && !v.adhanOf(n) && <span className="tp-ic dt-adhan" aria-hidden="true" />}
              {v.adhanOf(n) && (
                <button
                  type="button"
                  className={`tp-ic dt-adhan${playing ? ' is-on' : ''}`}
                  aria-label={fill(playing ? al.stopAdhan : al.listenAdhan, { p: s.prayers[n] })}
                  aria-pressed={playing}
                  data-testid={`adhan-${n}`}
                  onClick={() => v.playAdhan(n, v.adhanOf(n)!)}
                >
                  <AdhanIcon on={playing} />
                </button>
              )}
              {v.bells && (
                <button
                  type="button"
                  className={`tp-ic dt-bell${v.push.bells.includes(n) ? ' is-on' : ''}`}
                  aria-label={fill(s.bellOf, { prayer: s.prayers[n] })}
                  aria-pressed={v.push.bells.includes(n)}
                  onClick={() => v.toggleBell(n)}
                >
                  <BellIcon on={v.push.bells.includes(n)} />
                </button>
              )}
            </span>
          </div>
        )
      })}
      <SunanSources />
    </section>
  )
}

function TRow({ title, sub, value }: { title: string; sub?: string; value: string }) {
  return (
    <div className="tp-row">
      <span className="tp-mark" aria-hidden="true" />
      <span className="tp-row-text">
        <span className="tp-row-title">{title}</span>
        {sub && <span className="tp-row-sub">{sub}</span>}
      </span>
      <span className="tp-row-value">{value}</span>
    </div>
  )
}

/** The three windows in one row (the board's), their quotes, notes and sources whole in the sheet it opens; the window
 *  the time is in now carries its tag as on the classic screen. */
function ForbiddenRow({ v, onOpen }: { v: TimesView; onOpen: () => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const cur = forbiddenNow(v.state!.today, v.now, true)?.key
  const comma = langMeta(lang).dir === 'rtl' ? '، ' : ', '
  return (
    <section className="tp-card tp-list">
      <button type="button" className="tp-link" onClick={onOpen} data-testid="tp-forbidden-open">
        <span className="tp-mark" aria-hidden="true" />
        <span className="tp-link-text">
          <span className="tp-row-title">{[s.afterSunrise, s.beforeZawal, s.afterAsr].join(comma)}</span>
          {cur && <span className="tp-now tp-now-soft">{cur === 'after_asr' ? s.forbiddenNowAsr : s.forbiddenNowTag}</span>}
        </span>
        <IcChevron />
      </button>
    </section>
  )
}

/** «مواقيت ديسمبر»: the lapis card to the month's table, today's day in its badge and the Hijri months it spans under
 *  it, as the month's page writes them (MonthPage.tsx: the civil noon moved by the calendar's offset, in UTC). */
function MonthCard({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const P = TIMES_PREMIUM[lang]
  const offset = useHijriOffset()
  const today = ymdIn(v.now, v.tz)
  const last = new Date(Date.UTC(today.y, today.m, 0)).getUTCDate()
  const at = (d: number) => new Date(Date.UTC(today.y, today.m - 1, d, 12) + offset * DAY)
  const a = hijriWritten(at(1), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? ''
  const b = hijriWritten(at(last), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? ''
  const month = gregorianText(new Date(Date.UTC(today.y, today.m - 1, 15, 12)), lang, { month: 'long' }, 'UTC')
  return (
    <button type="button" className="tp-month" onClick={() => openToday(MONTH_PATH)} data-testid="month-open">
      <span className="tp-month-day" aria-hidden="true">
        {num(today.d, lang)}
      </span>
      <span className="tp-month-text">
        <span className="tp-month-title">{fill(P.monthCard, { m: month })}</span>
        {(a || b) && <span className="tp-month-sub">{a === b ? a : `${a} – ${b}`}</span>}
      </span>
      <IcChevron />
    </button>
  )
}
