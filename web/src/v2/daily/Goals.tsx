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
// The way in (add-on 0072-add286 §5, Talal on build 40: «أهدافي … ما تغير فيها شيء»): the bell was not seen, so the app
// writes «أضف تذكيرًا» at the head of the page (a reminder for anything: «أضف هدفًا» names it, then its reminder opens,
// on) and under every goal (or its times, days and end once on), and «احفظ وأضف تذكيرًا» beside «أضف»; a goal's details
// show under its name and in its alerts. The words come with the reminder's lazy part (goal-reminder-strings.ts), in the
// app only.
import { useToday } from './use-today'
import { lazy, Suspense, useEffect, useState } from 'react'
import type { GoalReminderText } from './goal-reminder-strings'
import { Sheet } from '../../components/Sheet'
import { daysDone, GOALS_EVENT, loadGoals, saveGoals, setDone, type Goal } from '../../daily/goals'
import { platform } from '../../native/platform'
import { reviewMoment } from '../../native/review'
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
import { InStyle } from '../in-style'

export const GoalRemind = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalRemind })))
export const GoalRemindNew = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalRemindNew })))
export const GoalConflict = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalConflict })))
export const GoalReminderSheet = lazy(() => import('./GoalReminderSheet').then((m) => ({ default: m.GoalReminderSheet })))
export type AdhkarPart = 'morning' | 'evening'

/** Today's date on the device, YYYY-MM-DD. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const TARGETS = [30, 40, 100]
/** The preset «أذكار الصباح والمساء» (TODAY.presets[3]): offered as the two adhkar goals instead (add-on 0072-add280 §2). */
export const ADHKAR_PRESET = 3
/** The reminders live in the phone app only (local notifications and alarms); the web page has none. */
export const remindersHere = () => platform() !== 'web'
/** Plan the alerts again after a change of the goals (device.ts: the reminders of the goals in the one budget). */
export const replan = (lang: string) => {
  if (remindersHere()) void import('../../native/device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
}

// «أهدافي» in the premium design (relay/w1/topics/goals-premium.md B15), in a build with VITE_POLISH_GOALS=on only: the
// five on the sun's path, the goals' cards, the memorising rows with their state (polish/goals/GoalsPremium.tsx). Off, the
// branch is dead code and its chunk is not in the build (as VITE_POLISH_G1, polish/flag.ts); the goals and their storage
// are the same.
const Premium = import.meta.env.VITE_POLISH_GOALS === 'on' ? lazy(() => import('../polish/goals/GoalsPremium')) : null
// The same page in «حبر» (theme/goals/GoalsInk.tsx, the board goals.png of all-pages-1224), beside it in a build with
// VITE_THEME_INK=on as well; in any other build it is null (v2/in-style.tsx).
const GoalsInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_GOALS === 'on' ? lazy(() => import('../../theme/goals/GoalsInk')) : null

export function Goals() {
  if (import.meta.env.VITE_POLISH_GOALS === 'on' && Premium) {
    const ornate = (
      <Suspense fallback={null}>
        <Premium />
      </Suspense>
    )
    return GoalsInk ? <InStyle ink={<GoalsInk />} ornate={ornate} /> : ornate
  }
  return <GoalsBefore />
}

function GoalsBefore() {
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
  // the reminder opened from «أضف تذكيرًا»: it starts on
  const [fresh, setFresh] = useState(false)
  // «أضف هدفًا» opened from «أضف تذكيرًا»: the goal named there gets its reminder at once
  const [adding, setAdding] = useState<false | 'goal' | 'remind'>(false)
  const [rt, setRt] = useState<Record<string, GoalReminderText> | null>(null)
  useEffect(() => {
    if (remindersHere()) void import('./goal-reminder-strings').then((m) => setRt(m.GOAL_REMINDER_TEXT)).catch(() => undefined)
  }, [])
  const t = rt?.[lang]
  const remind = (id: string, start = false) => {
    setFresh(start)
    setRemindFor(id)
  }
  const qada = qadaStore.use()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  // thirty days by default (the council, 24 December, item 23): forty, for Fajr, was read as the hadith of the forty prayers,
  // which Ibn Baz held weak (binbaz.org.sa/fatwas/8698, as the council's sharia critic noted it); a goal already kept stays as it is
  const [target, setTarget] = useState(30)
  const today = useToday()
  const update = (g: Goal[], plan = false) => {
    setGoals(g)
    saveGoals(g)
    if (plan) replan(lang)
  }
  const w = WIDGET_STRINGS[lang]
  /** A goal added: its reminder opens next when it was asked for («أضف تذكيرًا», «احفظ وأضف تذكيرًا»). */
  const added = (g: Goal, then: boolean) => {
    update([...goals, g])
    setAdding(false)
    if (then && remindersHere()) remind(g.id, true)
  }
  const addAdhkar = (part: AdhkarPart) => added({ id: `g${Date.now().toString(36)}`, title: part === 'morning' ? w.morning : w.evening, createdAt: today, doneDays: [], target, adhkar: part }, adding === 'remind')
  const updatePrayed = (l: PrayedLog) => {
    setPrayedLog(l)
    savePrayed(l)
  }
  const editable = goals.length > 0 || !prayed.hidden
  const editingNow = editing && editable
  const add = (name: string, then = adding === 'remind') => {
    const n = name.trim()
    if (!n) return
    added({ id: `g${Date.now().toString(36)}`, title: n.slice(0, 80), createdAt: today, doneDays: [], target }, then)
    setTitle('')
  }

  return (
    <Screen title={s.goalsTitle}>
      <p className="dt-intro" ref={ink}>
        {s.goalsIntro} <b>{s.goalsIntroBold}</b>
      </p>
      {remindersHere() && (
        <Suspense fallback={null}>
          <GoalRemindNew onOpen={() => setAdding('remind')} />
        </Suspense>
      )}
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
                      // a day of a goal done: a moment the rating may be asked at, by its rules (review-rules.ts)
                      if (!done) reviewMoment('goal')
                      // a «ذكّرني» of today waiting for this goal goes too (as «صليت» does for its prayer)
                      if (!done && g.reminder && remindersHere()) void import('../../native/goal-device').then((m) => m.cancelGoalSnooze(g.id, today)).catch(() => undefined)
                    }}
                  >
                    {done ? <IcChecked /> : <IcUnchecked />}
                  </button>
                )}
                <span className="dt-goal-text">
                  <span className="dt-row-title">{g.title}</span>
                  {g.note?.trim() && <span className="dt-row-sub dt-goal-note">{g.note.trim()}</span>}
                  <span className="dt-row-sub">{plural(s.doneOf, n, lang, { t: num(of, lang) })}</span>
                  <span className="dt-bar" role="presentation">
                    <span style={{ width: `${Math.min(100, Math.round((100 * n) / of))}%` }} />
                  </span>
                  {remindersHere() && !editingNow && (
                    <Suspense fallback={<span aria-hidden="true" style={{ display: 'block', height: 50 }} />}>
                      <GoalRemind goal={g} onOpen={() => remind(g.id, true)} />
                    </Suspense>
                  )}
                </span>
              </div>
            )
          })}
        </section>
      )}
      <button type="button" className="dt-btn dt-btn-wide" data-testid="goal-add" onClick={() => setAdding('goal')}>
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
            fresh={fresh}
            onClose={() => setRemindFor(null)}
            onChange={(g) => update(goals.map((x) => (x.id === g.id ? g : x)))}
          />
          {/* Both reminders of an adhkar goal on (the settings' one turned on after the goal's own time): ask which stays. */}
          {/* (waited for by itself: it comes with the first such reminder, while the sheet above it is open) */}
          <Suspense fallback={null}>{goals.some((g) => g.adhkar && g.reminder) && <GoalConflict goals={goals} onChange={(g) => update(goals.map((x) => (x.id === g.id ? g : x)), true)} />}</Suspense>
        </Suspense>
      )}

      <Sheet open={!!adding} onClose={() => setAdding(false)} title={adding === 'remind' && t ? t.newReminder : s.addGoalTitle}>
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
            <span className="dt-label">{adding === 'remind' && t ? t.remindWhat : s.goalName}</span>
            <input type="text" value={title} maxLength={80} data-testid="goal-name" onChange={(e) => setTitle(e.target.value)} />
          </label>
          {adding === 'remind' && t && <p className="dt-row-sub">{t.remindWhatHint}</p>}
          <fieldset className="dt-choices dt-choices-row">
            <legend className="dt-label">{s.goalDays}</legend>
            {TARGETS.map((n) => (
              <label key={n} className="dt-choice">
                <input type="radio" name="dt-target" checked={target === n} onChange={() => setTarget(n)} />
                <span>{plural(s.daysN, n, lang)}</span>
              </label>
            ))}
          </fieldset>
          {/* From «أضف تذكيرًا» the one button goes on to the reminder; from «أضف هدفًا», «أضف» and, in the app, «احفظ وأضف تذكيرًا». */}
          <button type="submit" className="dt-btn dt-btn-primary" disabled={!title.trim()} data-testid="goal-save">
            {adding === 'remind' && t ? t.saveAndRemind : s.save}
          </button>
          {adding === 'goal' && t && (
            <button type="button" className="dt-btn dt-btn-wide" disabled={!title.trim()} data-testid="goal-save-remind" onClick={() => add(title, true)}>
              {t.saveAndRemind}
            </button>
          )}
        </form>
        <div className="dt-chips">
          {/* «الصلوات الخمس» and «قضاء الصيام» have no reminder: not offered from «أضف تذكيرًا». */}
          {adding !== 'remind' && prayed.hidden && (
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
          {adding !== 'remind' && !qada.owed && !qada.shown && (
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
