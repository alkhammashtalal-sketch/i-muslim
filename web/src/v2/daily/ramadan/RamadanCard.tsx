// «رمضان» on the home (add-on 0072-add34 §ب8): a card under «يومك» from 1 Sha'ban to the last day of Ramadan, by
// the Umm al-Qura calendar with the user's and the server's Hijri offset; before Sha'ban and after Ramadan, nothing.
// In the month only while the occasions engine shows Ramadan (occasions-148, ramadan-model.ts ramadanShownState).
// In Sha'ban: the days left; in Ramadan: the day of the month and, with a place, today's iftar. On the night that may be the eve
// of its first day, nobody having said: that the announcement decides, and no count. Opens /today/ramadan.
import { useMemo, type MouseEvent } from 'react'
import { useI18n } from '../../../i18n'
import { countSepOf } from '../../../i18n/digits'
import { savedPlace } from '../../../daily/location'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { fill, num, timeOf } from '../format'
import { IcCalendar, IcChevron } from '../icons'
import { useNow } from '../prayer-state'
import { openToday } from '../Screen'
import { loadPrayerPrefs, prayerOptions } from '../store'
import { TODAY } from '../strings-today'
import { courtLine } from '../court-line'
import { daysText, RAMADAN_PATH } from './days-text'
import { cardShown, ramadanShownState } from './ramadan-model'
import { useEids } from '../../../occasions/eid-store'
import { switchHour, timesAt, useOccasionOffset, useRamadanDays } from '../../../occasions/occasion-store'
import { RAMADAN } from './strings-ramadan'
import { CompactCard, isCompact, SealMoon, useCardView } from '../../home/yourday/Card'
import './ramadan.css'

export function RamadanCard() {
  const { lang } = useI18n()
  const view = useCardView()
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const offset = useOccasionOffset() // the one the engine decided with (occasions-148 review)
  const now = useNow(60_000)
  const place = savedPlace()
  const tz = place?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = ymdIn(now, tz)
  const key = `${today.y}-${today.m}-${today.d}`
  // occasions-148: Ramadan as the occasions engine shows it (its kill switch, its Maghrib, never under a reading)
  const shown = useRamadanDays()
  const eids = useEids()
  const minute = Math.floor(now.getTime() / 60_000)
  const state = useMemo(() => ramadanShownState(now, tz, offset, shown, timesAt(place, place ? prayerOptions(loadPrayerPrefs(place)) : null), switchHour('ramadan'), eids), [key, offset, shown, eids, minute]) // eslint-disable-line
  if (!cardShown(state) || !state) return null
  let line: string
  if (state.waits) line = courtLine(lang)
  else if (state.phase === 'shaban') line = fill(R.untilRamadan, { d: daysText(state.daysLeft ?? 0, lang) })
  else {
    // from its Maghrib to its Fajr the day is said by its night («ليلة ٩ من رمضان»), the home's date being the civil day's
    const fajr = place ? dayTimes(place, state.today, { ...prayerOptions(loadPrayerPrefs(place)), ramadan: true }).fajr : null
    line = fill(fajr && now < fajr ? R.nightOf : R.dayOf, { n: num(state.dayN ?? 1, lang) })
    if (place) line += `${countSepOf(lang)}${s.iftar} ${timeOf(dayTimes(place, state.today, { ...prayerOptions(loadPrayerPrefs(place)), ramadan: true }).maghrib, lang, place.timeZone)}`
  }
  // «يومك» compact (add-on 0072-add161 §2): the same title and line on the ivory card; it opens its page as before.
  if (isCompact(view)) return <CompactCard seal={<SealMoon />} title={fill(R.yearTitle, { y: num(state.ramadan.year, lang) })} {...(state.waits ? { sub: line } : { line })} href={RAMADAN_PATH} testId="home-ramadan" />
  const go = (e: MouseEvent) => {
    e.preventDefault()
    openToday(RAMADAN_PATH)
  }
  return (
    <a href={RAMADAN_PATH} className="dt-mawaqif rm-card" onClick={go} data-testid="home-ramadan" data-phase={state.phase} aria-label={fill(R.cardLabel, { line })}>
      <span className="dt-tool-ic is-blue" aria-hidden="true">
        <IcCalendar />
      </span>
      <span className="dt-mawaqif-text">
        <b>{fill(R.yearTitle, { y: num(state.ramadan.year, lang) })}</b>
        {!state.waits && <span>{line}</span>}
        {/* The Sharia review (add-on 0072-add155 §3.4): the days left are the calendar's; the sighting decides. */}
        {state.phase === 'shaban' && <small className="rm-card-note">{courtLine(lang)}</small>}
        {state.waits && <small className="rm-card-note">{line}</small>}
      </span>
      <IcChevron />
    </a>
  )
}
