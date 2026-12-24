// «أهدافي» in the premium design (relay/w1/topics/goals-premium.md B15 and its addenda 17:45 and 18:05; the final board
// design-audit/goals/goals-board-v3.jpg and final-v3-goals-*.png), read only in a build with VITE_POLISH_GOALS=on
// (daily/Goals.tsx). The frame is the premium pages' (polish/empty/PremiumPage.tsx).
//   - «الصلوات الخمس اليوم»: the five on the sun's path over the painted sky (art/goals_sky.jpg; by night
//     goals_sky_night.jpg, delivered already turned about so its crescent keeps clear of Isha), Fajr at the right, Dhuhr at the top, Isha at
//     the left, each a checkbox; the one prayed lapis with a gold tick, the next a gold ring; the names toward the inside of
//     the arc, on a soft glow along the path so no cloud competes with them. Under the path «حالي اليوم: …» (its sheet as
//     before), then the days all five were done, counted (never in a row), and this month's days.
//   - «قضاء الصيام» and Ramadan's card as before, in the goals' cards' dress.
//   - «أهداف أضفتها»: a card for each goal, its tick, «١٢ من ٤٠ يومًا» and a strip of its days.
//   - «أضف هدفًا»: the presets left, the adhkar, the five or the fasts when hidden, «هدف من عندك» (the sheet as before),
//     and «عدّل الأهداف».
//   - «الحفظ»: the four rows, each with its state from what is stored (the plan's day, the khatma's part, the Forty, the
//     self-test once anything is memorised), or its title alone.
// The goals, the prayers' log and the day's state are stored as before (daily/goals.ts, daily/prayed.ts, wird/stores.ts):
// the same keys, the same shapes, the same reminders.
import { Suspense, useEffect, useId, useMemo, useState } from 'react'
import { Sheet } from '../../../components/Sheet'
import { daysDone, GOALS_EVENT, loadGoals, saveGoals, setDone, type Goal } from '../../../daily/goals'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { FIVE, fullDays, loadPrayed, marksOn, PRAYED_EVENT, savePrayed, setPrayed, type PrayedLog } from '../../../daily/prayed'
import { useI18n } from '../../../i18n'
import { platform } from '../../../native/platform'
import { reviewMoment } from '../../../native/review'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { JUZ_KEYS } from '../../../quran/mushaf/hifz-keys'
import { navigate } from '../../../quran/route'
import { deviceStorage } from '../../../storage/device'
import { feel } from '../../daily/adhkar/focus/haptics'
import { fill, num, plural } from '../../daily/format'
import type { GoalReminderText } from '../../daily/goal-reminder-strings'
import { ADHKAR_PRESET, GoalConflict, GoalRemind, GoalRemindNew, GoalReminderSheet, localDay, remindersHere, replan, TARGETS, type AdhkarPart } from '../../daily/Goals'
import { IcBook, IcChevron, IcClose, IcPlus, IcTarget } from '../../daily/icons'
import { usePlace } from '../../daily/place'
import { logDay, MonthDays, useMinute } from '../../daily/Prayed'
import { Privacy, openToday } from '../../daily/Screen'
import { loadPrayerPrefs } from '../../daily/store'
import { TODAY } from '../../daily/strings-today'
import { SealQuote } from '../../home/yourday/Card'
import { portions } from '../../reading/meta'
import { useReading } from '../../reading/store'
import { READING } from '../../reading/strings'
import { isolate, useSuras } from '../../reading/useSuraNames'
import { prayersAsked, setState, stateOn, todayPortion, toggleHow } from '../../wird/model'
import { QadaCard, RamadanFastCard } from '../../wird/Qada'
import { planStore, qadaStore, todayStore } from '../../wird/stores'
import { WIRD } from '../../wird/strings'
import { WIRD_PLAN } from '../../wird/strings-plan'
import { HowChips, StateIcon, StateSheet, stateName } from '../../wird/TodayState'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { arcPath, hifzCards, LABEL_SIDE, nextPrayer, onPath } from './goals-premium-model'
import { GP_FRAMES, GP_WHOLE } from './frames'
import { Dots, Medallion, PrayerIcon } from './parts'
import { GOALS_PREMIUM_TEXT } from './strings-goals-premium'
import { Check } from './WirdPlanPremium'
import sky from './art/goals_sky.jpg'
import skyNight from './art/goals_sky_night.jpg'
import '../../wird/wird.css'
import './goals-premium.css'

const Head = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 className="pe-h gp-h" id={id}>
    <Medal />
    <span>{children}</span>
  </h2>
)

/** «الصلوات الخمس اليوم» on the sun's path, as PrayedCard (daily/Prayed.tsx) does it: the same log, the same day. */
function FivePath({ log, onChange, editing }: { log: PrayedLog; onChange: (l: PrayedLog) => void; editing: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const W = WIRD[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const [place] = usePlace()
  const now = useMinute()
  const day = useMemo(() => logDay(place, now), [place, now])
  const marks = marksOn(log, day)
  const n = fullDays(log)
  const ts = todayStore.use()
  const [sheet, setSheet] = useState(false)
  const st = stateOn(ts, day)
  const id = useId()
  const next = useMemo(() => {
    if (!place) return null
    try {
      const prefs = loadPrayerPrefs(place)
      return nextPrayer(dayTimes(place, ymdIn(now, place.timeZone), { method: prefs.method, asr: prefs.asr }), FIVE, now)
    } catch {
      return null
    }
  }, [place, now])
  return (
    <section className="pe-frame gp-five" aria-labelledby={id} data-testid="gp-five">
      <h2 className="pe-cart" id={id}>
        {G.fiveToday}
      </h2>
      {editing && (
        <button type="button" className="gp-hide" aria-label={fill(s.hideGoal, { g: s.prayedTitle })} onClick={() => onChange({ ...log, hidden: true })} data-testid="hide-five">
          <IcClose />
        </button>
      )}
      <div className="gp-sky" data-testid="gp-sky">
        <img src={sky} alt="" className="gp-sky-day" aria-hidden="true" />
        <img src={skyNight} alt="" className="gp-sky-night" aria-hidden="true" />
        <svg className="gp-arc" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path className="gp-arc-glow" d={arcPath(100, 100)} />
          <path className="gp-arc-line" d={arcPath(100, 100)} />
        </svg>
        {prayersAsked(st.state) &&
          FIVE.map((p) => {
            const done = marks.includes(p)
            const at = onPath(p)
            return (
              <button
                key={p}
                type="button"
                role="checkbox"
                aria-checked={done}
                className={`gp-st is-${LABEL_SIDE[p]}${done ? ' is-done' : ''}${next === p && !done ? ' is-next' : ''}`}
                style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` }}
                aria-label={fill(s.prayedOne, { prayer: s.prayers[p] })}
                data-testid={`five-${p}`}
                onClick={() => {
                  feel('tap')
                  const nextLog = setPrayed(log, day, p, !done)
                  onChange(nextLog)
                  if (!done && nextLog.full.includes(day) && !log.full.includes(day)) reviewMoment('five')
                  if (!done && platform() === 'ios') void import('../../../native/prayer-actions').then((m) => m.cancelReminder(day, p)).catch(() => undefined)
                }}
              >
                <span className="gp-st-dot" aria-hidden="true">
                  {done ? <Check /> : <PrayerIcon p={p} size={15} />}
                </span>
                <span className="gp-st-label" aria-hidden="true">
                  {s.prayers[p]}
                </span>
              </button>
            )
          })}
        <button type="button" className="gp-statechip" onClick={() => setSheet(true)} aria-haspopup="dialog" data-testid="today-state" aria-label={`${fill(W.todayState, { state: stateName(st.state, W) })} · ${W.changeAny}`}>
          <span className="gp-statechip-ic" aria-hidden="true">
            <StateIcon s={st.state} />
          </span>
          <span>{fill(W.todayState, { state: stateName(st.state, W) })}</span>
          <IcChevron size={14} />
        </button>
      </div>
      {!prayersAsked(st.state) && (
        <p className="gp-sub wd-hayd" data-testid="hayd-line">
          {W.haydLine}
        </p>
      )}
      {st.state === 'travel' && <HowChips how={st.how} onToggle={(h) => todayStore.set(toggleHow(ts, day, h))} />}
      {st.state === 'ill' && <p className="gp-sub wd-able">{W.asAble}</p>}
      <div className="gp-count" aria-live="polite" data-testid="five-count" data-n={n}>
        {n ? (
          <>
            <Medallion big>{num(n, lang)}</Medallion>
            <span className="gp-count-t">
              <b>{plural(G.fullDays, n, lang)}</b>
              <span>
                <Dots text={G.sinceStart} />
              </span>
            </span>
          </>
        ) : (
          <span className="gp-count-none">{s.prayedNone}</span>
        )}
      </div>
      <MonthDays log={log} day={day} />
      <StateSheet
        open={sheet}
        onClose={() => setSheet(false)}
        state={st.state}
        keep={ts.keep}
        onState={(x) => todayStore.set(setState(ts, day, x))}
        onKeep={(k) => todayStore.set({ ...ts, keep: k, day: ts.day || day })}
      />
    </section>
  )
}

/** «الحفظ»'s four rows, each with its state when there is one. */
function HifzRows() {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const P = WIRD_PLAN[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const R = READING[lang]
  const plan = planStore.use()
  const suras = useSuras()
  const { ward } = useReading()
  const today = localDay()
  const n = (x: number) => num(x, lang)
  const memorised = useMemo(() => hifzCards(JUZ_KEYS, deviceStorage).length > 0, [])
  let planLine: string | null = null
  if (plan) {
    const what = plan.what.kind === 'sura' ? isolate(suras?.find((x) => x.n === plan.what.n)?.name ?? n(plan.what.n)) : fill(P.juzN, { n: n(plan.what.n) })
    const portion = todayPortion(plan, today)
    planLine = portion ? `${what} · ${fill(G.dayOf, { n: n(portion.index + 1), total: n(plan.ends.length) })}` : `${what} · ${W.planDone}`
  }
  const list = portions(ward.days)
  const kDone = Math.min(ward.done, list.length)
  const khatmaLine = (ward.done > 0 || ward.since) && kDone < list.length ? fill(G.khatmaStatus, { portion: fill(ward.days === 30 ? R.juzN : R.wardPortion, { n: n(kDone + 1) }), total: n(list.length) }) : null
  const rows: { href: string; daily: boolean; icon: React.ReactNode; title: string; sub: string | null; testId: string }[] = [
    { href: '/today/wird', daily: true, icon: <IcBook size={20} />, title: W.rowPlan, sub: planLine, testId: 'row-plan' },
    { href: '/quran/ward', daily: false, icon: <IcBook size={20} />, title: W.partKhatma, sub: khatmaLine, testId: 'row-khatma' },
    { href: '/today/forty', daily: true, icon: <SealQuote />, title: W.rowForty, sub: G.fortyStatus, testId: 'row-forty' },
    { href: '/today/selftest', daily: true, icon: <IcTarget />, title: W.rowTest, sub: memorised ? G.testStatus : null, testId: 'row-test' },
  ]
  return (
    <section aria-labelledby="gp-hifz">
      <Head id="gp-hifz">{W.hifzSection}</Head>
      <div className="pe-frame gp-hifz">
        {rows.map((r) => (
          <a
            key={r.testId}
            className="gp-hrow"
            href={r.href}
            data-testid={r.testId}
            onClick={(e) => {
              e.preventDefault()
              if (r.daily) openToday(r.href)
              else navigate(r.href)
            }}
          >
            <span className="gp-hrow-ic" aria-hidden="true">
              {r.icon}
            </span>
            <span className="gp-hrow-t">
              <b>{r.title}</b>
              {r.sub && (
                <span data-testid={`${r.testId}-status`}>
                  <Dots text={r.sub} />
                </span>
              )}
            </span>
            <IcChevron size={16} />
          </a>
        ))}
      </div>
    </section>
  )
}

export function GoalsBody() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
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
  const today = localDay()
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
  const showPrayed = () => updatePrayed({ ...prayed, hidden: undefined })
  const showQada = () => qadaStore.set({ ...qada, shown: true })
  const adhkarLeft = (['morning', 'evening'] as const).filter((p) => !goals.some((g) => g.adhkar === p))
  const presetsLeft = s.presets.filter((p, i) => i !== ADHKAR_PRESET && !goals.some((g) => g.title === p))

  return (
    <div className="gp-screen" data-testid="goals">
      <p className="pe-lead gp-intro">
        {s.goalsIntro} <b>{s.goalsIntroBold}</b>
      </p>
      {remindersHere() && (
        <Suspense fallback={null}>
          <GoalRemindNew onOpen={() => setAdding('remind')} />
        </Suspense>
      )}
      <div className="gp-dress">
        <RamadanFastCard />
      </div>
      {!prayed.hidden && <FivePath log={prayed} onChange={updatePrayed} editing={editingNow} />}
      <div className="gp-dress">
        <QadaCard />
      </div>

      {goals.length > 0 && (
        <section aria-labelledby="gp-mine" data-testid="my-goals">
          <Head id="gp-mine">{G.myGoals}</Head>
          <div className="gp-goals">
            {goals.map((g) => {
              const done = g.doneDays.includes(today)
              const n = daysDone(g)
              const of = g.target ?? 40
              return (
                <div key={g.id} className={`gp-goal${done ? ' is-done' : ''}`} data-testid="goal-card">
                  <span className="gp-goal-t">
                    <b>{g.title}</b>
                    {g.note?.trim() && <span className="gp-goal-note">{g.note.trim()}</span>}
                    <span className="gp-goal-n" data-testid="goal-count">
                      {plural(s.doneOf, n, lang, { t: num(of, lang) })}
                    </span>
                    <span className="gp-dots" aria-hidden="true" data-of={of}>
                      {Array.from({ length: of }, (_, i) => (
                        <i key={i} className={i < n ? 'is-on' : undefined} />
                      ))}
                    </span>
                    {remindersHere() && !editingNow && (
                      <Suspense fallback={<span aria-hidden="true" style={{ display: 'block', height: 50 }} />}>
                        <GoalRemind goal={g} onOpen={() => remind(g.id, true)} />
                      </Suspense>
                    )}
                  </span>
                  {editingNow ? (
                    <button type="button" className="gp-gtick is-x" aria-label={fill(s.removeGoal, { g: g.title })} onClick={() => update(goals.filter((x) => x.id !== g.id), !!g.reminder)}>
                      <IcClose />
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      className={`gp-gtick${done ? ' is-done' : ''}`}
                      aria-label={fill(s.doneToday, { g: g.title })}
                      onClick={() => {
                        feel('tap')
                        update(goals.map((x) => (x.id === g.id ? setDone(x, today, !done) : x)), !!g.reminder)
                        if (!done) reviewMoment('goal')
                        if (!done && g.reminder && remindersHere()) void import('../../../native/goal-device').then((m) => m.cancelGoalSnooze(g.id, today)).catch(() => undefined)
                      }}
                    >
                      <span className="gp-tick" aria-hidden="true">
                        {done && <Check />}
                      </span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="gp-add">
        <Head id="gp-add">{s.addGoal}</Head>
        <div className="gp-chips">
          {prayed.hidden && (
            <button type="button" className="pe-chip gp-chip" aria-pressed="false" onClick={showPrayed} data-testid="chip-prayed">
              {s.prayedTitle}
            </button>
          )}
          {!qada.owed && !qada.shown && (
            <button type="button" className="pe-chip gp-chip" aria-pressed="false" onClick={showQada} data-testid="chip-qada">
              {WIRD[lang].qadaTitle}
            </button>
          )}
          {adhkarLeft.map((p) => (
            <button key={p} type="button" className="pe-chip gp-chip" aria-pressed="false" data-testid={`chip-adhkar-${p}`} onClick={() => addAdhkar(p)}>
              {p === 'morning' ? w.morning : w.evening}
            </button>
          ))}
          {presetsLeft.map((p) => (
            <button key={p} type="button" className="pe-chip gp-chip" aria-pressed="false" data-testid="chip-preset" onClick={() => add(p, false)}>
              {p}
            </button>
          ))}
          <button type="button" className="pe-chip gp-chip is-own" aria-pressed="false" aria-haspopup="dialog" data-testid="goal-add" onClick={() => setAdding('goal')}>
            <IcPlus />
            {G.ownGoal}
          </button>
        </div>
        {editable && (
          <button type="button" className="pe-link gp-edit-goals" onClick={() => setEditing(!editingNow)} aria-pressed={editingNow} data-testid="edit-goals">
            {editingNow ? s.doneEditing : s.editGoals}
          </button>
        )}
      </section>

      <HifzRows />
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
          {goals.some((g) => g.adhkar && g.reminder) && <GoalConflict goals={goals} onChange={(g) => update(goals.map((x) => (x.id === g.id ? g : x)), true)} />}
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
          {adding !== 'remind' && !qada.owed && !qada.shown && (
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
    </div>
  )
}

export default function GoalsPremium() {
  const { lang } = useI18n()
  return (
    <PremiumPage title={TODAY[lang].goalsTitle} testId="goals-premium" className="gp" frames={GP_FRAMES} whole={GP_WHOLE}>
      <GoalsBody />
    </PremiumPage>
  )
}
