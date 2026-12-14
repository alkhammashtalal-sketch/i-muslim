// «صليت» in «أهدافي» (add-on 0071-add13 §5): the five prayers of the day, each marked by the user once prayed, and
// the number of days all five were marked. On the device only (web/src/daily/prayed.ts). Nothing is shown for a
// prayer not marked: no red, no streak, no reminder, no badge.
// «حالي اليوم» (add-on 0072-add154 §١, boards A4 and A5; ../wird/TodayState.tsx): at home, travelling (the day's
// prayers marked shortened or combined), ill (as I was able), or menstruation or postnatal bleeding (the five are not
// asked, nothing counts against the user). No general «day of excuse», no fatwa text; on this device only.
import { useEffect, useId, useMemo, useState } from 'react'
import { type Place } from '../../daily/location'
import { dayTimes } from '../../daily/prayer'
import { FIVE, fullDays, marksOn, prayedDay, setPrayed, type PrayedLog } from '../../daily/prayed'
import { useI18n } from '../../i18n'
import { platform } from '../../native/platform'
import { reviewMoment } from '../../native/review'
import { fill, num, plural } from './format'
import { IcChecked, IcClose, IcUnchecked } from './icons'
import { usePlace } from './place'
import { loadPrayerPrefs } from './store'
import { TODAY } from './strings-today'
import { prayersAsked, setState, stateOn, toggleHow } from '../wird/model'
import { todayStore } from '../wird/stores'
import { HowChips, StateRow, StateSheet } from '../wird/TodayState'
import { WIRD } from '../wird/strings'

/** «أيام هذا الشهر التي أتممت فيها الخمس»: the month's days so far, those with all five marked lit; the others plain
 *  (never marked as missed). Shown once the month has one. */
export function MonthDays({ log, day }: { log: PrayedLog; day: string }) {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const month = day.slice(0, 7)
  const full = new Set(log.full.filter((d) => d.startsWith(month)))
  if (!full.size) return null
  const upTo = Number(day.slice(8, 10))
  return (
    <div className="wd-month">
      <p className="dt-row-sub">{W.monthFull}</p>
      <ol className="wd-month-days">
        {Array.from({ length: upTo }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`
          return (
            <li key={d} className={full.has(d) ? 'is-full' : undefined}>
              {num(i + 1, lang)}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** The log's day now: from Fajr to Fajr at the saved place, else the device's calendar day. */
export function logDay(place: Place | null, now: Date): string {
  if (!place) return prayedDay(now)
  const prefs = loadPrayerPrefs()
  return prayedDay(now, place.timeZone, (ymd) => dayTimes(place, ymd, { method: prefs.method, asr: prefs.asr }).fajr)
}

/** A clock for the day's turn: every minute, and when the page is shown again. */
export function useMinute() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = setInterval(tick, 60_000)
    const vis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  return now
}

export function PrayedCard({ log, onChange, editing }: { log: PrayedLog; onChange: (l: PrayedLog) => void; editing: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const id = useId()
  const [place] = usePlace()
  const now = useMinute()
  const day = useMemo(() => logDay(place, now), [place, now])
  const marks = marksOn(log, day)
  const n = fullDays(log)
  const W = WIRD[lang]
  const ts = todayStore.use()
  const [sheet, setSheet] = useState(false)
  const st = stateOn(ts, day)
  const updateState = todayStore.set
  return (
    <section className="dt-card dt-prayed" aria-labelledby={id}>
      <div className="dt-prayed-head">
        <h2 id={id}>{s.prayedTitle}</h2>
        {editing && (
          <button type="button" className="dt-goal-tick" aria-label={fill(s.hideGoal, { g: s.prayedTitle })} onClick={() => onChange({ ...log, hidden: true })}>
            <IcClose />
          </button>
        )}
      </div>
      <StateRow state={st.state} onOpen={() => setSheet(true)} />
      {prayersAsked(st.state) ? (
      <div className="dt-prayed-five">
        {FIVE.map((p) => {
          const done = marks.includes(p)
          return (
            <button
              key={p}
              type="button"
              role="checkbox"
              aria-checked={done}
              className={`dt-prayed-tick${done ? ' is-done' : ''}`}
              aria-label={fill(s.prayedOne, { prayer: s.prayers[p] })}
              onClick={() => {
                const next = setPrayed(log, day, p, !done)
                onChange(next)
                // the five of a day marked: a moment the rating may be asked at, by its rules (review-rules.ts)
                if (!done && next.full.includes(day) && !log.full.includes(day)) reviewMoment('five')
                // iPhone only (CLAUDE.md §14): the waiting «ذكّرني» reminder of this prayer goes (add-on 0072-add278 §1).
                if (!done && platform() === 'ios') void import('../../native/prayer-actions').then((m) => m.cancelReminder(day, p)).catch(() => undefined)
              }}
            >
              {done ? <IcChecked /> : <IcUnchecked />}
              <span>{s.prayers[p]}</span>
            </button>
          )
        })}
      </div>
      ) : (
        <p className="dt-row-sub wd-hayd" data-testid="hayd-line">
          {W.haydLine}
        </p>
      )}
      {st.state === 'travel' && <HowChips how={st.how} onToggle={(h) => updateState(toggleHow(ts, day, h))} />}
      {st.state === 'ill' && <p className="dt-row-sub wd-able">{W.asAble}</p>}
      <MonthDays log={log} day={day} />
      <p className="dt-row-sub dt-prayed-count" aria-live="polite">
        {n ? plural(s.prayedDays, n, lang) : s.prayedNone}
      </p>
      <StateSheet
        open={sheet}
        onClose={() => setSheet(false)}
        state={st.state}
        keep={ts.keep}
        onState={(x) => updateState(setState(ts, day, x))}
        onKeep={(k) => updateState({ ...ts, keep: k, day: ts.day || day })}
      />
    </section>
  )
}
