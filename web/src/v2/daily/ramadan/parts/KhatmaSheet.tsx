// «ختمة رمضان»'s sheet (Ramadan 1.4.0; r140/spec.md §4, the board khatma.png approved 24 December 11:36): how many
// khatmas in the days left (one, two or three), what that is a day, whether a khatma under way goes on from its place or
// begins again, and «ذكّرني كل يوم». «ابدأ الخطة» writes «وردي» itself (setWard) and the goal «ختمة رمضان» in «أهدافي»
// (khatma.ts withKhatmaGoal), whose reminder the app plans with the others; nothing changes before that tap. «احفظ الخطة»
// after an edit of the reminder alone leaves «وردي» and the plan's days as they are (model.ts khatmaSaved).
// The reminder is the app's (the web has none for a goal). Where «وردي»'s own reminder is on already, it stays and the
// goal is silent, so one reading is never called twice a night.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../../../i18n'
import { GOALS_EVENT, loadGoals, saveGoals, type Goal } from '../../../../daily/goals'
import { reminderOf } from '../../../../daily/goal-reminders'
import type { PrayerOptions } from '../../../../daily/prayer'
import { ALARM_TEXT } from '../../../../native/alarm-strings'
import { isNative } from '../../../../native/platform'
import { watchInk } from '../../../ink-centre'
import { READING } from '../../../reading/strings'
import { setWard, useReading } from '../../../reading/store'
import { khatmaGoalId, type RamadanSpan } from '../../../ramadan/khatma'
import { fill, num, plural } from '../../format'
import { TODAY } from '../../strings-today'
import { daysText } from '../days-text'
import { countOf, khatmaSaved, planShown, remindAt, sheetCounts, wardRunning, type KhatmaCard, type Place } from './model'
import { COUNT_AR, RAMADAN_PARTS } from './strings'
import { hourText } from './text'

export function KhatmaSheet({ span, state, goals, today, place, opts, onDone }: { span: RamadanSpan; state: KhatmaCard; goals: Goal[]; today: string; place: Place | null; opts: PrayerOptions; onDone: () => void }) {
  const { lang } = useI18n()
  const P = RAMADAN_PARTS[lang]
  const { ward } = useReading()
  const had = goals.find((g) => g.id === khatmaGoalId(span.year))
  const hadReminder = had && reminderOf(had)
  // as the sheet was opened: the plan saved under it (the page draws it at once) never changes what is being pressed
  const [was] = useState(state)
  const editing = was.kind !== 'none'
  const counts = sheetCounts(was, span.left)
  const [count, setCount] = useState(() => countOf(state))
  const [fresh, setFresh] = useState(false)
  // on in the sheet as the board has it, set by the person's «ابدأ الخطة»; as they left it when the plan is edited
  const [remind, setRemind] = useState(hadReminder ? hadReminder.on : true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const plan = planShown(was, span, { count, fresh }, ward)
  const running = wardRunning(ward)
  const at = useMemo(() => hadReminder?.times[0] ?? remindAt(place, span, today, opts), [hadReminder?.times[0], place, span, today, opts]) // eslint-disable-line
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, { '.segmented button': 'both', '.rp-start': 'both' }) : undefined), [])
  const native = isNative()
  const wardRings = native && ward.reminder

  const save = async () => {
    if (busy) return
    setBusy(true)
    setMsg(null)
    const rings = native && remind && !wardRings
    const saved = khatmaSaved({ ward, goals: loadGoals(), span, state: was, choice: { count, fresh }, title: P.khatmaTitle, today, at, rings })
    if (saved.ward) setWard(saved.ward)
    saveGoals(saved.goals)
    window.dispatchEvent(new Event(GOALS_EVENT)) // the page behind the sheet draws the plan
    // The permission is asked from this tap only, and only for a reminder turned on; the plan stands either way.
    if (native) {
      const d = await import('../../../../native/device').catch(() => null)
      const r = !d ? 'error' : rings ? await d.applyGoalReminders(lang) : (void d.rescheduleAlerts(lang).catch(() => undefined), 'ok')
      setBusy(false)
      if (r === 'denied') return setMsg(TODAY[lang].bellDeniedApp)
      if (r === 'error') return setMsg((ALARM_TEXT[lang] ?? ALARM_TEXT.ar).error)
    }
    onDone()
  }

  return (
    <div ref={box} className="rp-sheet" data-testid="khatma-sheet">
      <p className="dt-label" id="rp-count">
        {P.khatmaCount}
      </p>
      <div className="segmented" role="radiogroup" aria-labelledby="rp-count">
        {counts.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={count === n} onClick={() => setCount(n)} data-testid={`khatma-count-${n}`}>
            {lang === 'ar' ? COUNT_AR[n - 1] : num(n, lang)}
          </button>
        ))}
      </div>
      <p className="rp-plan" data-testid="khatma-every" data-days={plan.every}>
        {fill(P.every, { d: daysText(plan.every, lang) })}
      </p>
      <p className="dt-note" data-testid="khatma-pages" data-pages={plan.pages}>
        {plural(P.pagesDay, plan.pages, lang)}
      </p>
      {running && (
        <>
          <p className="dt-label" id="rp-running">
            {P.running}
          </p>
          <div className="rp-pick" role="radiogroup" aria-labelledby="rp-running">
            {(
              [
                [false, P.goOn],
                [true, P.fresh],
              ] as const
            ).map(([v, label]) => (
              <button key={String(v)} type="button" role="radio" className="sound-pick" aria-checked={fresh === v} onClick={() => setFresh(v)} data-testid={v ? 'khatma-fresh' : 'khatma-go-on'}>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {native &&
        (wardRings ? (
          <p className="dt-note" data-testid="khatma-ward-rings">
            {READING[lang].wardReminder}: {READING[lang].wardReminderPush}
          </p>
        ) : (
          <>
            <div className="row">
              <span className="row-label" id="rp-remind">
                {P.remind}
              </span>
              <span className="switch-wrap">
                <button type="button" role="switch" className="switch" aria-checked={remind} aria-labelledby="rp-remind" aria-describedby="rp-remind-sub" onClick={() => setRemind(!remind)} data-testid="khatma-remind" />
              </span>
            </div>
            <p className="v2-set-hint" id="rp-remind-sub">
              {hadReminder ? fill(P.remindLine, { time: hourText(at, lang) }) : fill(P.remindSub, { time: hourText(at, lang) })}
            </p>
          </>
        ))}
      <p className="v2-set-hint">{fill(P.inGoals, { goals: TODAY[lang].goalsTitle, name: P.khatmaTitle })}</p>
      {msg && (
        <p className="v2-set-hint" role="status">
          {msg}
        </p>
      )}
      <button type="button" className="dt-btn dt-btn-primary rp-start" aria-busy={busy} onClick={() => void save()} data-testid="khatma-start">
        {editing ? P.save : P.start}
      </button>
    </div>
  )
}
