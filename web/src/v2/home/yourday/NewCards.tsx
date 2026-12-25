// The six cards «يومك» adds, hidden until the reader adds them (add-on 0072-add163 §1.2): the next prayer (its line at
// the top of the screen stays as it is, §1.3), the two lessons, the fasting calendar, the qibla and the weather. Each
// is drawn from what the app already has on the device (the prayer times, the lessons' titles, the fasting days'
// table, the qibla's bearing, the weather the sky keeps for the chosen city) and opens its page as the tile does; the
// weather has no page, so its card holds Open-Meteo's credit link instead (weather-credit.ts).
import { useMemo, useState } from 'react'
import { numberLocale, useI18n } from '../../../i18n'
import { countsApart, countSepOf } from '../../../i18n/digits'
import { qiblaBearing } from '../../../daily/qibla'
import { LESSONS, hasLesson, lessonPath } from '../../../lessons/registry'
import { useDayLine } from '../../daily/day-clock'
import { fastDayLocal } from '../../daily/fasting-model'
import { tomorrowLine } from '../../daily/fasting-line'
import { duration, fill, timeOf } from '../../daily/format'
import { useHijriOffset } from '../../daily/hijri-offset'
import { useEids } from '../../../occasions/eid-store'
import { IcCalendar, IcClock, IcQibla } from '../../daily/icons'
import { usePlaceName } from '../../daily/place'
import { prayerState, useNow } from '../../daily/prayer-state'
import { nowShortText } from '../../daily/prayer-now-text'
import { useEidMorning } from '../../occasions-art/look'
import { IcDrop, IcMihrab } from '../../daily/shortcuts/icons'
import { FAST } from '../../daily/strings-fasting'
import { TODAY } from '../../daily/strings-today'
import { creditText, OPEN_METEO_SITE } from '../sky/weather-credit'
import { weatherNow, type WeatherNow } from '../sky/weather'
import { CompactCard, SealWeather, useCardView } from './Card'
import { PrayerCard } from '../wcard/PrayerCard'
import { HOME_CARDS } from './strings'

const TIMES = '/today/times'
const QIBLA = '/today/qibla'
const CALENDAR = '/today/calendar'

/** Expanded: the same card, larger (a tool card opens its page either way). */
function useLarge() {
  const v = useCardView()
  return !!v && !v.compact
}

export function NextPrayerCard() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const H = HOME_CARDS[lang]
  const view = useCardView()
  const large = !!view && !view.compact
  const { now, place, prefs, today } = useDayLine()
  const placeName = usePlaceName(place)
  const state = useMemo(() => (place && today ? prayerState(place, now, prefs, today) : null), [place, now, prefs, today])
  // no line on the wait, nor Dhuhr's sunnahs, on the morning of an Eid announced (occasions-art/look.ts)
  const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false // eslint-disable-line react-hooks/rules-of-hooks
  if (!place || !state) return <CompactCard seal={<IcClock size={22} />} title={H.nextPrayer} line={s.setCity} href={TIMES} large={large} testId="yd-nextPrayer" />
  // The widget's prayer card (add-on 0072-add220 §3); the line below as before outside «يومك».
  // The prayer whose time is current, or the wait (add-on 0072-add271 §4).
  const nowText = eidMorning ? undefined : nowShortText(state.now, lang, place.timeZone)
  if (view) return <PrayerCard today={state.today} next={state.next} now={now} timeZone={place.timeZone} nowText={nowText} sunan={!eidMorning} testId="yd-nextPrayer" />
  const at = timeOf(state.next.at, lang, place.timeZone)
  const when = [fill(s.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), lang, s) }), nowText, placeName].filter(Boolean).join(' · ')
  return (
    <CompactCard
      seal={<IcClock size={22} />}
      title={H.nextPrayer}
      line={`${s.prayers[state.next.name]} ${at}`}
      sub={countsApart(when, lang)}
      href={TIMES}
      large={large}
      testId="yd-nextPrayer"
    />
  )
}

export function LessonCard({ which }: { which: 'prayer' | 'wudu' }) {
  const { lang } = useI18n()
  const H = HOME_CARDS[lang]
  const large = useLarge()
  if (!hasLesson(which)) return null
  return (
    <CompactCard
      seal={which === 'prayer' ? <IcMihrab /> : <IcDrop />}
      title={LESSONS[which].title[lang]}
      line={H.stepByStep}
      sub={H.lessonSub}
      href={lessonPath(which)}
      large={large}
      testId={`yd-${which}Lesson`}
    />
  )
}

export function FastingCard() {
  const { lang } = useI18n()
  const H = HOME_CARDS[lang]
  const large = useLarge()
  const offset = useHijriOffset()
  // the minute clock, not the first drawing's: a home kept in the phone's memory from one day to the next would call to
  // the fast of a «غدًا» that has passed (Arafah's, on the day whose morrow is the Adha)
  const now = useNow(60_000)
  const tomorrow = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12), [now])
  const eids = useEids()
  const line = useMemo(() => tomorrowLine(fastDayLocal(tomorrow, offset, eids, now), tomorrow.getDay(), lang), [tomorrow, offset, lang, eids, now])
  return (
    <CompactCard
      seal={<IcCalendar />}
      title={FAST[lang].noticeTitle}
      line={line?.text ?? H.fastingOpen}
      sub={line?.sighting}
      href={CALENDAR}
      large={large}
      testId="yd-fasting"
    />
  )
}

export function QiblaCard() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const H = HOME_CARDS[lang]
  const large = useLarge()
  const { place } = useDayLine()
  const placeName = usePlaceName(place)
  const deg = useMemo(() => (place ? Math.round(qiblaBearing(place)) % 360 : null), [place])
  // isolated left to right (U+2066 … U+2069), so the degree sign stays after the number inside Arabic and Urdu text
  const degText = deg == null ? null : `⁦${new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 0 }).format(deg)}°⁩`
  return (
    <CompactCard
      seal={<IcQibla />}
      title={s.tools.qibla}
      line={degText ? fill(H.qiblaDeg, { deg: degText }) : s.setCity}
      sub={placeName ?? undefined}
      href={QIBLA}
      large={large}
      testId="yd-qibla"
    />
  )
}

/** The temperature in the reader's digits, rounded, °C (a true minus sign below zero), as in the sky (SkyTop.tsx). */
const tempText = (lang: string, c: number) => {
  const n = Math.round(c)
  // isolated left to right like the qibla's degrees
  return '⁦' + (n < 0 ? '−' : '') + new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 0 }).format(Math.abs(n)) + '°⁩'
}

export function WeatherCard() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const c = creditText(lang)
  const large = useLarge()
  const { place, now } = useDayLine()
  const placeName = usePlaceName(place)
  const [, setTick] = useState(0)
  // What the device keeps for the chosen city, and one fetch in the background when it is due (weather.ts): nothing
  // waits for it; the card is hidden until the reader adds it.
  const wx: WeatherNow | null = place ? weatherNow(place.lat, place.lng, now, () => setTick((n) => n + 1)) : null
  const by = c.by.split('{name}')
  const credit = (
    <>
      {by[0]}
      <a className="yd-credit" href={OPEN_METEO_SITE} target="_blank" rel="noopener noreferrer">
        {c.name}
      </a>
      {by[1] ?? ''}
    </>
  )
  const line = !place ? s.setCity : wx ? [wx.temp != null ? tempText(lang, wx.temp) : null, c.states[wx.state]].filter(Boolean).join(countSepOf(lang)) : null
  return (
    <CompactCard
      seal={<SealWeather />}
      title={c.title}
      line={line ?? undefined}
      sub={
        place ? (
          <>
            {placeName ? `${placeName} · ` : ''}
            {credit}
          </>
        ) : undefined
      }
      large={large}
      still={!!place}
      href={place ? undefined : TIMES}
      testId="yd-weather"
    />
  )
}
