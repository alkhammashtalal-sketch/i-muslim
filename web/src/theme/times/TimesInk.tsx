// «مواقيت الصلاة» in «حبر» (the approved boards all-pages-1224/screens/times.png and times-night.png; times/ink/addendum.md),
// read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر». It draws the times screen's own
// state (PrayerTimes.tsx TimesView), as the ornate drawing does (TimesPremium.tsx): every time, name, line and countdown is
// the screen's, from the same functions and the same words (now-lines.ts); nothing is computed here but where the Sun or
// the crescent stands on the arc (kit/day-arc.ts), from those same instants.
//   1 in the rose headpiece: the place, the date, «الصلاة القادمة», its name, and «the time · بعد …»;
//   2 «قوس اليوم»: from Fajr to Maghrib by day, from Maghrib to Fajr by night;
//   3 the six rows between hairlines, always from Fajr to Isha: the name with «الآن» on the current one, the sunnahs, the
//     time (and until when, for the prayers whose time is said to end), the adhan and the bell; the whole row rings the bell
//     (all-pages-1224.md §5 «الجرس يُضغط من الصف كله»);
//   4 under the rows everything else the screen says, nothing left out: the line of the time now and its end, Duha, the
//     forbidden window now, «وما بعد منتصف الليل؟», the sources, the adhan's notes; suhoor, iftar and the night; the forbidden
//     times whole in their sheet; the month's table; the method and how the times are reckoned; the privacy line.
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { forbiddenNow } from '../../daily/forbidden'
import { dayTimes, ymdIn } from '../../daily/prayer'
import { langMeta, useI18n } from '../../i18n'
import { ADHAN_CREDIT, ALERT_TEXT } from '../../native/alert-strings'
import { LockCountdown } from '../../native/LockCountdown'
import { isNative } from '../../native/platform'
import { WIDGET_STRINGS } from '../../native/widget-strings'
import { writtenInLatin } from '../../../../shared/langs'
import { countSepOf } from '../../i18n/digits'
import { forbiddenNames } from '../../v2/daily/forbidden-names'
import { duration, fill, gregorianText, hijriWritten, num } from '../../v2/daily/format'
import { useHijriOffset } from '../../v2/daily/hijri-offset'
import { IcPin } from '../../v2/daily/icons'
import { MONTH_PATH } from '../../v2/daily/month/strings-month'
import { AdhanIcon, BellIcon, Forbidden, IshaAfterMidnight, SunanLineView, SunanSources, type TimesView } from '../../v2/daily/PrayerTimes'
import { iosNeedsHomeScreen } from '../../v2/daily/push'
import { openToday, Privacy } from '../../v2/daily/Screen'
import { prayerOptions } from '../../v2/daily/store'
import { PRAYER_NOW } from '../../v2/daily/strings-prayer-now'
import { TIMES_EXPLAIN } from '../../v2/daily/strings-times-explain'
import { TODAY } from '../../v2/daily/strings-today'
import { sunanLine, sunanRowName } from '../../v2/daily/sunan'
import { CityPrompt } from '../../v2/daily/TimesExplain'
import { currentLine, currentNow, monthWords, nowLines } from '../../v2/polish/times/now-lines'
import { TIMES_PREMIUM } from '../../v2/polish/times/strings-times-premium'
import { bareTime } from '../../v2/polish/times/times-format'
import { dayArc, InkButton, InkDayArc, InkHeadpiece, InkList, InkPage, InkRow, InkSection, InkSub, InkTime, type ArcKey } from '../kit'
import { TIMES_FRAMES } from './frames'
import './times-ink.css'

const JourneyCard = lazy(() => import('../../v2/journey/JourneyCard'))
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const DAY = 86_400_000

export default function TimesInk({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const { place, placeName, state, now, tz } = v
  // the one Hijri date of the app: the reader's own shift and the announced months, as in the calendar
  const hijriOffset = useHijriOffset()
  const hijri = hijriWritten(now, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, tz, hijriOffset)
  const greg = gregorianText(now, lang, { day: 'numeric', month: 'long' }, tz)
  return (
    <InkPage title={s.timesTitle} testId="times-ink" className="ti" frames={TIMES_FRAMES}>
      <InkHeadpiece>
        <button type="button" className="ti-place ik-tap" onClick={() => v.setSheet('place')} aria-label={fill(s.changePlace, { place: placeName ?? s.placeTitle })}>
          <span className="ti-at">
            <IcPin />
            <span className="ti-city">{place ? (placeName ?? s.placeTitle) : s.setCity}</span>
          </span>
          {place?.source === 'gps' && <span className="ti-auto"> · {s.auto}</span>}
        </button>
        <p className="ti-date">
          {hijri && (
            <>
              <bdi>{hijri}</bdi>
              {countSepOf(lang)}
            </>
          )}
          <bdi>{greg}</bdi>
        </p>
        {place && state ? (
          <Next v={v} />
        ) : (
          <div className="ti-none">
            <p>{s.setCity}</p>
            <InkButton onClick={() => v.setSheet('place')}>
              <IcPin />
              {s.placeTitle}
            </InkButton>
          </div>
        )}
      </InkHeadpiece>
      {place && state && <Arc v={v} />}
      <CityPrompt />
      {isNative() && (
        <Suspense fallback={null}>
          <JourneyCard lang={lang} onCity={() => v.setSheet('place')} />
        </Suspense>
      )}
      {place && state && <Body v={v} />}
      <Privacy>{s.privacyTimes}</Privacy>
      {place && state && (
        <span className="ink-orn ti-orn" aria-hidden="true">
          <i />
        </span>
      )}
      {v.sheets}
    </InkPage>
  )
}

/** «الصلاة القادمة», its name, and «the time، بعد …», the app's own comma between the two numbers (i18n/digits.ts
 *  countSepOf). */
function Next({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const { next } = v.state!
  return (
    <div className="ti-next" data-testid="ti-next">
      <p className="ti-next-k">{s.nextPrayer}</p>
      <p className="ti-next-n">{sunanRowName(next.name, s.prayers[next.name], lang, v.friday)}</p>
      <p className="ti-next-t">
        <b>{v.t(next.at)}</b>
        {countSepOf(lang)}
        <span>{fill(s.inDuration, { d: duration(next.at.getTime() - v.now.getTime(), lang, s) })}</span>
      </p>
    </div>
  )
}

function Arc({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const { today, next } = v.state!
  const opts = useMemo(() => prayerOptions(v.prefs), [v.prefs])
  const noon = today.dhuhr.getTime()
  // the night's other end: the same engine and options as the screen's own day, on the day before and the day after
  const [yesterday, tomorrow] = useMemo(() => (v.place ? [-DAY, DAY].map((d) => dayTimes(v.place!, ymdIn(new Date(noon + d), v.tz), opts)) : [null, null]), [v.place, noon, v.tz, opts])
  const arc = dayArc(v.now, today, yesterday, tomorrow)
  if (!arc) return null
  const nameOf = (k: ArcKey) => (k === 'midnight' ? s.midnight : k === 'lastThird' ? s.lastThird : sunanRowName(k, s.prayers[k], lang, v.friday))
  return <InkDayArc arc={arc} rtl={langMeta(lang).dir === 'rtl'} next={next.name} nameOf={nameOf} />
}

function Body({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const { prefs, now, t, tz } = v
  const { today } = v.state!
  const [forbiddenOpen, setForbiddenOpen] = useState(false)
  const at = (d: Date) => <InkTime full={t(d)} bare={bareTime(d, lang, tz)} />
  const inForbidden = forbiddenNow(today, now, true)?.key
  const comma = langMeta(lang).dir === 'rtl' ? '، ' : ', '
  const month = monthWords(v, lang, useHijriOffset())
  return (
    <>
      <Rows v={v} at={at} />
      <NowWords v={v} />
      <SunanSources />
      {v.playing?.status === 'error' && (
        <p className="ti-note" role="status">
          {al.adhanCantPlay}
        </p>
      )}
      {v.anyAdhan && (
        <div className="ti-note" data-testid="adhan-source">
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
      {v.bells && iosNeedsHomeScreen() && <p className="ti-note">{s.bellIos}</p>}
      {v.bellMsg && (
        <p className="ti-note" role="status">
          {v.bellMsg}
        </p>
      )}
      {isNative() && <LockCountdown lang={lang} />}

      <InkSection>{s.suhoorTitle}</InkSection>
      <InkList testId="ti-suhoor">
        <InkRow title={s.suhoorEnds} sub={<InkSub>{s.atFajr}</InkSub>} value={at(today.suhoorEnd)} />
        <InkRow title={s.iftar} sub={<InkSub>{s.atMaghrib}</InkSub>} value={at(today.iftar)} />
        <InkRow title={s.midnight} value={at(today.midnight)} />
        <InkRow title={s.lastThird} value={at(today.lastThird)} />
      </InkList>

      <InkSection>{s.forbiddenTitle}</InkSection>
      <InkList>
        <InkRow
          title={forbiddenNames(lang).join(comma)}
          sub={inForbidden && <span className="ik-now">{inForbidden === 'after_asr' ? s.forbiddenNowAsr : s.forbiddenNowTag}</span>}
          onClick={() => setForbiddenOpen(true)}
          testId="ti-forbidden-open"
        />
      </InkList>
      <Sheet open={forbiddenOpen} onClose={() => setForbiddenOpen(false)} title={s.forbiddenTitle}>
        <div className="ti-forbidden">
          <Forbidden today={today} now={now} t={t} />
        </div>
      </Sheet>

      <InkSection>{TIMES_PREMIUM[lang].wholeMonth}</InkSection>
      <InkList>
        <InkRow
          lead={
            <span className="ik-disc" aria-hidden="true">
              {num(month.day, lang)}
            </span>
          }
          title={fill(TIMES_PREMIUM[lang].monthCard, { m: month.month })}
          sub={month.hijri && <InkSub>{month.hijri}</InkSub>}
          onClick={() => openToday(MONTH_PATH)}
          testId="month-open"
        />
        <InkRow
          title={fill(s.methodLine, { m: s.methods[prefs.method] })}
          sub={
            <>
              {prefs.choice === 'auto' && <InkSub>{s.methodAutoNote}</InkSub>}
              {prefs.method === 'UmmAlQura' && <InkSub>{s.ramadanIsha}</InkSub>}
            </>
          }
          onClick={() => v.setSheet('method')}
          testId="ti-method-open"
        />
        <InkRow title={TIMES_EXPLAIN[lang].title} onClick={() => v.setSheet('explain')} testId="times-explain-open" />
      </InkList>
    </>
  )
}

/** The six rows. The bell is the row's button, as wide as the row; the adhan's stands over it. */
function Rows({ v, at }: { v: TimesView; at: (d: Date) => ReactNode }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const state = v.state!
  const cur = state.now
  // «حتى …» under the current time, for the prayers whose time is said to end: Asr and Isha are said by their chosen time,
  // never by an end (now-lines.ts currentLine), and their line stands whole under the rows
  const until = endInRow(v) ? fill(s.until, { b: v.t(cur.currentEndsAt!) }) : null
  return (
    <section className="ti-rows ik-list" aria-label={s.timesTitle} data-testid="ti-rows">
      {SIX.map((n) => {
        const on = v.isCurrentRow(n)
        const playing = v.playing?.prayer === n && v.playing.status !== 'error'
        const sunan = sunanLine(n, lang, v.friday)
        const bell = v.push.bells.includes(n)
        return (
          <div key={n} className={`ti-row${on ? ' is-current' : ''}`} data-row={n} aria-current={on ? 'time' : undefined}>
            <span className="ti-row-text" data-row-name={n}>
              <span className="ti-row-n">
                <span className="ti-row-w">{sunanRowName(n, s.prayers[n], lang, v.friday)}</span>
                {on && (
                  <span className="ik-now" data-testid="ti-now">
                    {PRAYER_NOW[lang].nowTag}
                  </span>
                )}
              </span>
              <SunanLineView prayer={n} friday={v.friday} />
            </span>
            <span className="ti-row-at" data-testid={`ti-at-${n}`}>
              {at(state.today[n])}
              {on && until && <span className="ti-row-until">{until}</span>}
            </span>
            {sunan && <span className="sr-only">{`${WIDGET_STRINGS[lang].sunan.comma}${sunan.spoken}`}</span>}
            {v.anyAdhan && !v.adhanOf(n) && <span className="ti-ic" aria-hidden="true" />}
            {v.adhanOf(n) && (
              <button type="button" className={`ti-ic ti-adhan${playing ? ' is-on' : ''}`} aria-label={fill(playing ? al.stopAdhan : al.listenAdhan, { p: s.prayers[n] })} aria-pressed={playing} data-testid={`adhan-${n}`} onClick={() => v.playAdhan(n, v.adhanOf(n)!)}>
                <AdhanIcon on={playing} />
              </button>
            )}
            {v.bells && (
              <button type="button" className={`ti-ic ti-bell${bell ? ' is-on' : ''}`} aria-label={fill(s.bellOf, { prayer: s.prayers[n] })} aria-pressed={bell} data-testid={`bell-${n}`} onClick={() => void v.toggleBell(n)}>
                {/* the ink's bell, or the one struck through (its state is said by aria-pressed too) */}
                <BellIcon on={bell} />
              </button>
            )}
          </div>
        )
      })}
    </section>
  )
}

/** Whether the current prayer's own row says when its time ends («حتى ٢:٤٧»): not Asr's nor Isha's (above). */
const endInRow = (v: TimesView) => {
  const cur = v.state!.now.current
  return !!cur && cur !== 'asr' && cur !== 'isha' && v.isCurrentRow(cur)
}

/** «وقت العشاء قائم — آخر الوقت المختار: منتصف الليل ١١:٠٧ م» in its two halves, so that a narrow line ends at the dash, and what
 *  the second says before its colon stays whole on a line (the council of 24 Dec 2026, second list, item 19). No letter of it is
 *  changed. */
function Halves({ line }: { line: string }) {
  const at = line.indexOf(' — ')
  if (at < 0) return <>{line}</>
  const second = line.slice(at + 3)
  const c = second.search(/:\s/) + 1
  return (
    <>
      <span className="ti-half">{line.slice(0, at + 2)}</span>{' '}
      <span className="ti-half">
        {c > 0 && <span className="ti-whole">{second.slice(0, c)}</span>}
        {second.slice(c)}
      </span>
    </>
  )
}

/** Under the rows: the line of the time now (the current prayer's with its end, or the wait), Duha's, the forbidden window
 *  now, and rule 11's question with the two sheikhs' sayings folded in it. */
function NowWords({ v }: { v: TimesView }) {
  const { lang } = useI18n()
  const x = nowLines(v, lang)
  const line = x?.line ?? (endInRow(v) ? currentNow(v, lang) : currentLine(v, lang))
  if (!line && !x) return null
  return (
    <section className="ti-now" data-testid="ti-strip" data-period={v.state!.now.period} data-current={v.state!.now.current ?? undefined}>
      {line && (
        <p className="ti-now-line" data-testid="prayer-now-line">
          <Halves line={line} />
        </p>
      )}
      {x?.duha && (
        <p className="ti-now-sub" data-testid="prayer-duha">
          {x.duha}
        </p>
      )}
      {x?.forbidden && (
        <p className="ti-now-forbidden" data-forbidden={x.forbidden.key}>
          {x.forbidden.line}
        </p>
      )}
      {x?.differ && <IshaAfterMidnight />}
    </section>
  )
}
