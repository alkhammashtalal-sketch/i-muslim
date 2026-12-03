// My goals (reply 0032 D-7; board Goals), on the device only (web/src/daily/goals.ts): a tick for today, the number
// of days done out of the days the user chose, and a bar. No streak, and missing a day never takes the count back.
// Above them, «الصلوات الخمس» (add-on 0071-add13 §5, ./Prayed.tsx): a mark per prayer of the day and the days all five
// were marked; the user can hide it in «عدّل الأهداف» and bring it back from «أضف هدفًا», its count kept.
// «يومك وحفظك» (add-ons 0072-add154 §١, 0072-add163 §٢): in Ramadan «أفطرت اليوم؟», «قضاء الصيام» under the five
// prayers, and the memorisation's entries (../wird).
import { useEffect, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { daysDone, loadGoals, saveGoals, setDone, type Goal } from '../../daily/goals'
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

/** Today's date on the device, YYYY-MM-DD. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const TARGETS = [30, 40, 100]

export function Goals() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const [goals, setGoals] = useState<Goal[]>(loadGoals)
  const [prayed, setPrayedLog] = useState<PrayedLog>(loadPrayed)
  // «صليت» pressed under a notification, taken in while the page is open (add-on 0072-add278 §1, prayer-actions.ts).
  useEffect(() => {
    const again = () => setPrayedLog(loadPrayed())
    window.addEventListener(PRAYED_EVENT, again)
    return () => window.removeEventListener(PRAYED_EVENT, again)
  }, [])
  const [adding, setAdding] = useState(false)
  const qada = qadaStore.use()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState(40)
  const today = localDay()
  const update = (g: Goal[]) => {
    setGoals(g)
    saveGoals(g)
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
      <p className="dt-intro">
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
                  <button type="button" className="dt-goal-tick" aria-label={fill(s.removeGoal, { g: g.title })} onClick={() => update(goals.filter((x) => x.id !== g.id))}>
                    <IcClose />
                  </button>
                ) : (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    className={`dt-goal-tick${done ? ' is-done' : ''}`}
                    aria-label={fill(s.doneToday, { g: g.title })}
                    onClick={() => update(goals.map((x) => (x.id === g.id ? setDone(x, today, !done) : x)))}
                  >
                    {done ? <IcChecked /> : <IcUnchecked />}
                  </button>
                )}
                <span className="dt-goal-text">
                  <span className="dt-row-title">{g.title}</span>
                  <span className="dt-row-sub">{plural(s.doneOf, n, lang, { t: num(of, lang) })}</span>
                  <span className="dt-bar" role="presentation">
                    <span style={{ width: `${Math.min(100, Math.round((100 * n) / of))}%` }} />
                  </span>
                </span>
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

      <Sheet open={adding} onClose={() => setAdding(false)} title={s.addGoalTitle}>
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
          {s.presets
            .filter((p) => !goals.some((g) => g.title === p))
            .map((p) => (
              <button key={p} type="button" className="dt-chip" onClick={() => add(p)}>
                {p}
              </button>
            ))}
        </div>
        <form
          className="dt-form"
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
      </Sheet>
    </Screen>
  )
}
