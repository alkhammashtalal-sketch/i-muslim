// My goals (reply 0032 D-7; board Goals), on the device only (web/src/daily/goals.ts): a tick for today, the number
// of days done out of the days the user chose, and a bar. No streak, and missing a day never takes the count back.
// Above them, «الصلوات الخمس» (add-on 0071-add13 §5, ./Prayed.tsx): a mark per prayer of the day and the days all five
// were marked; the user can hide it in «عدّل الأهداف» and bring it back from «أضف هدفًا», its count kept.
// «يومك وحفظك» (add-ons 0072-add154 §١, 0072-add163 §٢): in Ramadan «أفطرت اليوم؟», «قضاء الصيام» under the five
// prayers, and the memorisation's entries (../wird).
// Reminders (add-on 0072-add280): in the iOS/Android app, a bell beside each goal opens its reminder
// (./GoalReminderSheet.tsx, loaded lazily with its words and styles: nothing of it before the first screen, nothing of
// it on the web); a goal may be any name the person writes (the field first in «أضف هدفًا») or one from the list; the
// morning and evening adhkar may be added as goals; «تم» pressed under a reminder is taken in while the page is open
// (GOALS_EVENT, native/goal-device.ts). A tick, a goal removed or a reminder changed plans the alerts again, so a goal
// done today is not reminded and a goal removed leaves no alert behind.
import { lazy, Suspense, useEffect, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { daysDone, GOALS_EVENT, loadGoals, saveGoals, setDone, type Goal } from '../../daily/goals'
import { platform } from '../../native/platform'
import { WIDGET_STRINGS } from '../../native/widget-strings'
import { loadPrayed, PRAYED_EVENT, savePrayed, type PrayedLog } from '../../daily/prayed'
import { useI18n } from '../../i18n'
import { fill, num, plural } from './format'
import { IcChecked, IcClose, IcPlus, IcUnchecked } from './icons'
import { PrayedCard } from './Prayed'
import { Privacy, Screen } from './Screen'
import { TODAY } from './strings-today'
import { QadaCard, RamadanFastCard } from '../wird/Qada'
import { HifzLinks } from '../wird/HifzLinks'
import { qadaStore } from '../wird/stores'
import { WIRD } from '../wird/strings'
import { useInk } from '../use-ink'

const GoalBell = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalBell })))
const GoalWhen = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalWhen })))
const GoalConflict = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalConflict })))
const GoalReminderSheet = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalReminderSheet })))
type AdhkarPart = 'morning' | 'evening'

/** Today's date on the device, YYYY-MM-DD. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const TARGETS = [30, 40, 100]
/** The preset «أذكار الصباح والمساء» (TODAY.presets[3]): offered as the two adhkar goals instead (add-on 0072-add280 §2). */
const ADHKAR_PRESET = 3
/** The reminders live in the phone app only (local notifications and alarms); the web page has none. */
const remindersHere = () => platform() !== 'web'
/** Plan the alerts again after a change of the goals (device.ts: the reminders of the goals in the one budget). */
const replan = (lang: string) => {
  if (remindersHere()) void import('../../native/device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
}

export function Goals() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const [goals, setGoals] = useState<Goal[]>(loadGoals)
  const [prayed, setPrayedLog] = useState<PrayedLog>(loadPrayed)
  // The tick, the bell, «أضف هدفًا», «عدّل الأهداف» and the reminder's sheet centred by their ink (CLAUDE.md §8): the page.
  const ink = useInk(true)
  // «صليت» pressed under a notification, taken in while the page is open (add-on 0072-add278 §1, prayer-actions.ts).
  useEffect(() => {
    const again = () => setPrayedLog(loadPrayed())
    window.addEventListener(PRAYED_EVENT, again)
    return () => window.removeEventListener(PRAYED_EVENT, again)
  }, [])
  // «تم» pressed under a goal's reminder, taken in while the page is open (add-on 0072-add280 §3).
  useEffect(() => {
    const again = () => setGoals(loadGoals())
    window.addEventListener(GOALS_EVENT, again)
    return () => window.removeEventListener(GOALS_EVENT, again)
  }, [])
  const [remindFor, setRemindFor] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const qada = qadaStore.use()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState(40)
  const today = localDay()
  const update = (g: Goal[], plan = false) => {
    setGoals(g)
    saveGoals(g)
    if (plan) replan(lang)
  }
  const w = WIDGET_STRINGS[lang]
  const addAdhkar = (part: AdhkarPart) => {
    update([...goals, { id: `g${Date.now().toString(36)}`, title: part === 'morning' ? w.morning : w.evening, createdAt: today, doneDays: [], target, adhkar: part }])
    setAdding(false)
  }
  const updatePrayed = (l: PrayedLog) => {
    setPrayedLog(l)
    savePrayed(l)
  }
  const editable = goals.length > 0 || !prayed.hidden
  const editingNow = editing && editable
  const add = (name: string) => {
    const t = name.trim()
    if (!t) return
    update([...goals, { id: `g${Date.now().toString(36)}`, title: t.slice(0, 80), createdAt: today, doneDays: [], target }])
    setTitle('')
    setAdding(false)
  }

  return (
    <Screen title={s.goalsTitle}>
      <p className="dt-intro" ref={ink}>
        {s.goalsIntro} <b>{s.goalsIntroBold}</b>
      </p>
      <RamadanFastCard />
      {!prayed.hidden && <PrayedCard log={prayed} onChange={updatePrayed} editing={editingNow} />}
      <QadaCard />
      {goals.length > 0 && (
        <section className="dt-card dt-goals">
          {goals.map((g) => {
            const done = g.doneDays.includes(today)
            const n = daysDone(g)
            const of = g.target ?? 40
            return (
              <div key={g.id} className="dt-goal">
                {editingNow ? (
                  <button type="button" className="dt-goal-tick" aria-label={fill(s.removeGoal, { g: g.title })} onClick={() => update(goals.filter((x) => x.id !== g.id), !!g.reminder)}>
                    <IcClose />
                  </button>
                ) : (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    className={`dt-goal-tick${done ? ' is-done' : ''}`}
                    aria-label={fill(s.doneToday, { g: g.title })}
                    onClick={() => {
                      update(goals.map((x) => (x.id === g.id ? setDone(x, today, !done) : x)), !!g.reminder)
                      // a «ذكّرني» of today waiting for this goal goes too (as «صليت» does for its prayer)
                      if (!done && g.reminder && remindersHere()) void import('../../native/goal-device').then((m) => m.cancelGoalSnooze(g.id, today)).catch(() => undefined)
                    }}
                  >
                    {done ? <IcChecked /> : <IcUnchecked />}
                  </button>
                )}
                <span className="dt-goal-text">
                  <span className="dt-row-title">{g.title}</span>
                  <span className="dt-row-sub">{plural(s.doneOf, n, lang, { t: num(of, lang) })}</span>
                  {remindersHere() && g.reminder !== undefined && (
                    <Suspense fallback={null}>
                      <GoalWhen goal={g} />
                    </Suspense>
                  )}
                  <span className="dt-bar" role="presentation">
                    <span style={{ width: `${Math.min(100, Math.round((100 * n) / of))}%` }} />
                  </span>
                </span>
                {remindersHere() && !editingNow && (
                  <Suspense fallback={<span aria-hidden="true" style={{ width: 44, height: 44, flex: "none" }} />}>
                    <GoalBell goal={g} onOpen={() => setRemindFor(g.id)} />
                  </Suspense>
                )}
              </div>
            )
          })}
        </section>
      )}
      <button type="button" className="dt-btn dt-btn-wide" onClick={() => setAdding(true)}>
        <IcPlus />
        {s.addGoal}
      </button>
      {editable && (
        <button type="button" className="dt-textbtn" onClick={() => setEditing(!editingNow)} aria-pressed={editingNow}>
          {editingNow ? s.doneEditing : s.editGoals}
        </button>
      )}
      <HifzLinks />
      <Privacy>{s.privacyGoals}</Privacy>

      {remindersHere() && goals.length > 0 && (
        <Suspense fallback={null}>
          <GoalReminderSheet
            goal={goals.find((g) => g.id === remindFor) ?? null}
            goals={goals}
            open={!!remindFor}
            today={today}
            onClose={() => setRemindFor(null)}
            onChange={(g) => update(goals.map((x) => (x.id === g.id ? g : x)))}
          />
          {/* Both reminders of an adhkar goal on (the settings' one turned on after the goal's own time): ask which stays. */}
          {goals.some((g) => g.adhkar && g.reminder) && <GoalConflict goals={goals} onChange={(g) => update(goals.map((x) => (x.id === g.id ? g : x)), true)} />}
        </Suspense>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title={s.addGoalTitle}>
        {/* A goal of any name first (Talal 4 Dec 18:11: «هدف حر بأي اسم، لا من قائمة فقط»), then the list's. */}
        <form
          className="dt-form"
          style={{ margin: "0 0 20px" }}
          onSubmit={(e) => {
            e.preventDefault()
            add(title)
          }}
        >
          <label className="dt-search">
            <span className="dt-label">{s.goalName}</span>
            <input type="text" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <fieldset className="dt-choices dt-choices-row">
            <legend className="dt-label">{s.goalDays}</legend>
            {TARGETS.map((n) => (
              <label key={n} className="dt-choice">
                <input type="radio" name="dt-target" checked={target === n} onChange={() => setTarget(n)} />
                <span>{plural(s.daysN, n, lang)}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="dt-btn dt-btn-primary" disabled={!title.trim()}>
            {s.save}
          </button>
        </form>
        <div className="dt-chips">
          {prayed.hidden && (
            <button
              type="button"
              className="dt-chip"
              onClick={() => {
                updatePrayed({ ...prayed, hidden: undefined })
                setAdding(false)
              }}
            >
              {s.prayedTitle}
            </button>
          )}
          {!qada.owed && !qada.shown && (
            <button
              type="button"
              className="dt-chip"
              onClick={() => {
                qadaStore.set({ ...qada, shown: true })
                setAdding(false)
              }}
            >
              {WIRD[lang].qadaTitle}
            </button>
          )}
          {/* The morning and evening adhkar as goals of their own (add-on 0072-add280 §2), in place of the one preset
              that joined them. */}
          {(['morning', 'evening'] as const)
            .filter((p) => !goals.some((g) => g.adhkar === p))
            .map((p) => (
              <button key={p} type="button" className="dt-chip" data-testid={`goal-adhkar-${p}`} onClick={() => addAdhkar(p)}>
                {p === 'morning' ? w.morning : w.evening}
              </button>
            ))}
          {s.presets
            .filter((p, i) => i !== ADHKAR_PRESET && !goals.some((g) => g.title === p))
            .map((p) => (
              <button key={p} type="button" className="dt-chip" onClick={() => add(p)}>
                {p}
              </button>
            ))}
        </div>
      </Sheet>
    </Screen>
  )
}
