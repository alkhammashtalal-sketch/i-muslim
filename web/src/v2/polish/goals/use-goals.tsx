// «أهدافي»: the page's state and its moves, for both of its drawings (GoalsPremium.tsx, «مزخرف»; theme/goals/GoalsInk.tsx,
// «حبر»), read only with their lazy chunks in a build with VITE_POLISH_GOALS=on. Nothing here is drawn but the sheets, which
// are the app's own and the same in both. The goals, the prayers' log and the day's state are stored as before
// (daily/goals.ts, daily/prayed.ts, wird/stores.ts): the same keys, the same shapes, the same reminders.
import { useToday } from '../../daily/use-today'
import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Sheet } from '../../../components/Sheet'
import { GOALS_EVENT, loadGoals, saveGoals, setDone, type Goal } from '../../../daily/goals'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { FIVE, fullDays, loadPrayed, marksOn, PRAYED_EVENT, savePrayed, setPrayed, type Five, type PrayedLog } from '../../../daily/prayed'
import { useI18n } from '../../../i18n'
import { countsApart } from '../../../i18n/digits'
import { platform } from '../../../native/platform'
import { reviewMoment } from '../../../native/review'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { JUZ_KEYS } from '../../../quran/mushaf/hifz-keys'
import { navigate } from '../../../quran/route'
import { deviceStorage } from '../../../storage/device'
import { feel } from '../../daily/adhkar/focus/haptics'
import { fill, num, plural } from '../../daily/format'
import type { GoalReminderText } from '../../daily/goal-reminder-strings'
import { ADHKAR_PRESET, GoalConflict, GoalReminderSheet, remindersHere, replan, TARGETS, type AdhkarPart } from '../../daily/Goals'
import { IcBook, IcTarget } from '../../daily/icons'
import { usePlace } from '../../daily/place'
import { logDay, useMinute } from '../../daily/Prayed'
import { openToday } from '../../daily/Screen'
import { loadPrayerPrefs } from '../../daily/store'
import { TODAY } from '../../daily/strings-today'
import { SealQuote } from '../../home/yourday/Card'
import { portions } from '../../reading/meta'
import { useReading } from '../../reading/store'
import { READING } from '../../reading/strings'
import { isolate, useSuras } from '../../reading/useSuraNames'
import { setState, stateOn, todayPortion, toggleHow, type How } from '../../wird/model'
import { planStore, qadaStore, todayStore } from '../../wird/stores'
import { WIRD } from '../../wird/strings'
import { WIRD_PLAN } from '../../wird/strings-plan'
import { StateSheet } from '../../wird/TodayState'
import { hifzCards, nextPrayer } from './goals-premium-model'
import { GOALS_PREMIUM_TEXT } from './strings-goals-premium'

/** «الصلوات الخمس اليوم», as PrayedCard (daily/Prayed.tsx) does it: the same log, the same day; the next prayer from the
 *  saved place's times; and «حالي اليوم» with its sheet. */
export function useFive(log: PrayedLog, onChange: (l: PrayedLog) => void) {
  const [place] = usePlace()
  const now = useMinute()
  const day = useMemo(() => logDay(place, now), [place, now])
  const marks = marksOn(log, day)
  const n = fullDays(log)
  const ts = todayStore.use()
  const [sheet, setSheet] = useState(false)
  const st = stateOn(ts, day)
  const next = useMemo(() => {
    if (!place) return null
    try {
      const prefs = loadPrayerPrefs(place)
      return nextPrayer(dayTimes(place, ymdIn(now, place.timeZone), { method: prefs.method, asr: prefs.asr }), FIVE, now)
    } catch {
      return null
    }
  }, [place, now])
  const mark = (p: Five) => {
    feel('tap')
    const done = marks.includes(p)
    const nextLog = setPrayed(log, day, p, !done)
    onChange(nextLog)
    if (!done && nextLog.full.includes(day) && !log.full.includes(day)) reviewMoment('five')
    if (!done && platform() === 'ios') void import('../../../native/prayer-actions').then((m) => m.cancelReminder(day, p)).catch(() => undefined)
  }
  const stateSheet = (
    <StateSheet
      open={sheet}
      onClose={() => setSheet(false)}
      state={st.state}
      keep={ts.keep}
      onState={(x) => todayStore.set(setState(ts, day, x))}
      onKeep={(k) => todayStore.set({ ...ts, keep: k, day: ts.day || day })}
    />
  )
  return { day, marks, n, st, next, mark, toggleHow: (h: How) => todayStore.set(toggleHow(ts, day, h)), openState: () => setSheet(true), stateSheet }
}

/** «الحفظ»'s four rows, each with its state from what is stored, or its title alone. */
export function useHifzRows(): { href: string; open: () => void; icon: ReactNode; title: string; sub: string | null; testId: string }[] {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const P = WIRD_PLAN[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const R = READING[lang]
  const plan = planStore.use()
  const suras = useSuras()
  const { ward } = useReading()
  const today = useToday()
  const n = (x: number) => num(x, lang)
  const memorised = useMemo(() => hifzCards(JUZ_KEYS, deviceStorage).length > 0, [])
  let planLine: string | null = null
  if (plan) {
    const what = plan.what.kind === 'sura' ? isolate(suras?.find((x) => x.n === plan.what.n)?.name ?? n(plan.what.n)) : fill(P.juzN, { n: n(plan.what.n) })
    const portion = todayPortion(plan, today)
    planLine = countsApart(portion ? `${what} · ${fill(G.dayOf, { n: n(portion.index + 1), total: n(plan.ends.length) })}` : `${what} · ${W.planDone}`, lang)
  }
  const list = portions(ward.days)
  const kDone = Math.min(ward.done, list.length)
  const khatmaLine = (ward.done > 0 || ward.since) && kDone < list.length ? fill(G.khatmaStatus, { portion: fill(ward.days === 30 ? R.juzN : R.wardPortion, { n: n(kDone + 1) }), total: n(list.length) }) : null
  const daily = (href: string) => ({ href, open: () => openToday(href) })
  return [
    { ...daily('/today/wird'), icon: <IcBook size={20} />, title: W.rowPlan, sub: planLine, testId: 'row-plan' },
    { href: '/quran/ward', open: () => navigate('/quran/ward'), icon: <IcBook size={20} />, title: W.partKhatma, sub: khatmaLine, testId: 'row-khatma' },
    { ...daily('/today/forty'), icon: <SealQuote />, title: W.rowForty, sub: G.fortyStatus, testId: 'row-forty' },
    { ...daily('/today/selftest'), icon: <IcTarget />, title: W.rowTest, sub: memorised ? G.testStatus : null, testId: 'row-test' },
  ]
}

/** The goals, the log of the five, what can still be added, and the page's sheets. */
export function useGoalsPage() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const [goals, setGoals] = useState<Goal[]>(loadGoals)
  const [prayed, setPrayedLog] = useState<PrayedLog>(loadPrayed)
  useEffect(() => {
    const again = () => setPrayedLog(loadPrayed())
    window.addEventListener(PRAYED_EVENT, again)
    return () => window.removeEventListener(PRAYED_EVENT, again)
  }, [])
  useEffect(() => {
    const again = () => setGoals(loadGoals())
    window.addEventListener(GOALS_EVENT, again)
    return () => window.removeEventListener(GOALS_EVENT, again)
  }, [])
  const [remindFor, setRemindFor] = useState<string | null>(null)
  const [fresh, setFresh] = useState(false)
  const [adding, setAdding] = useState<false | 'goal' | 'remind'>(false)
  const [rt, setRt] = useState<Record<string, GoalReminderText> | null>(null)
  useEffect(() => {
    if (remindersHere()) void import('../../daily/goal-reminder-strings').then((m) => setRt(m.GOAL_REMINDER_TEXT)).catch(() => undefined)
  }, [])
  const t = rt?.[lang]
  const remind = (id: string, start = false) => {
    setFresh(start)
    setRemindFor(id)
  }
  const qada = qadaStore.use()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  // thirty by default, as in daily/Goals.tsx; a goal already kept stays as it is
  const [target, setTarget] = useState(30)
  const today = useToday()
  const update = (g: Goal[], plan = false) => {
    setGoals(g)
    saveGoals(g)
    if (plan) replan(lang)
  }
  const w = WIDGET_STRINGS[lang]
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
  /** A goal done today, or not: its day, its reminder, the moment a rating may be asked. */
  const tick = (g: Goal) => {
    const done = g.doneDays.includes(today)
    feel('tap')
    update(goals.map((x) => (x.id === g.id ? setDone(x, today, !done) : x)), !!g.reminder)
    if (!done) reviewMoment('goal')
    if (!done && g.reminder && remindersHere()) void import('../../../native/goal-device').then((m) => m.cancelGoalSnooze(g.id, today)).catch(() => undefined)
  }
  const remove = (g: Goal) => update(goals.filter((x) => x.id !== g.id), !!g.reminder)
  const showPrayed = () => updatePrayed({ ...prayed, hidden: undefined })
  const showQada = () => qadaStore.set({ ...qada, shown: true })
  const qadaHidden = !qada.owed && !qada.shown
  const adhkarLeft = (['morning', 'evening'] as const).filter((p) => !goals.some((g) => g.adhkar === p))
  const presetsLeft = s.presets.filter((p, i) => i !== ADHKAR_PRESET && !goals.some((g) => g.title === p))

  const sheets = (
    <>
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
          {/* waited for by itself: it comes with the first such reminder, while the sheet above it is open (Goals.tsx) */}
          <Suspense fallback={null}>{goals.some((g) => g.adhkar && g.reminder) && <GoalConflict goals={goals} onChange={(g) => update(goals.map((x) => (x.id === g.id ? g : x)), true)} />}</Suspense>
        </Suspense>
      )}

      {/* «هدف من عندك»: the add sheet as before (Goals.tsx), a goal of any name first, then the list's. */}
      <Sheet open={!!adding} onClose={() => setAdding(false)} title={adding === 'remind' && t ? t.newReminder : s.addGoalTitle}>
        <form
          className="dt-form"
          style={{ margin: '0 0 20px' }}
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
          {adding !== 'remind' && prayed.hidden && (
            <button
              type="button"
              className="dt-chip"
              onClick={() => {
                showPrayed()
                setAdding(false)
              }}
            >
              {s.prayedTitle}
            </button>
          )}
          {adding !== 'remind' && qadaHidden && (
            <button
              type="button"
              className="dt-chip"
              onClick={() => {
                showQada()
                setAdding(false)
              }}
            >
              {WIRD[lang].qadaTitle}
            </button>
          )}
          {adhkarLeft.map((p) => (
            <button key={p} type="button" className="dt-chip" data-testid={`goal-adhkar-${p}`} onClick={() => addAdhkar(p)}>
              {p === 'morning' ? w.morning : w.evening}
            </button>
          ))}
          {presetsLeft.map((p) => (
            <button key={p} type="button" className="dt-chip" onClick={() => add(p)}>
              {p}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  )
  return { goals, prayed, updatePrayed, today, editable, editingNow, toggleEditing: () => setEditing(!editingNow), setAdding, remind, tick, remove, add, addAdhkar, adhkarLeft, presetsLeft, qadaHidden, showPrayed, showQada, w, sheets }
}
