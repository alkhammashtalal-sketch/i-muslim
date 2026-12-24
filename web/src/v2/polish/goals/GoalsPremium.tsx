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
// the same keys, the same shapes, the same reminders. The page's state and its moves are use-goals.tsx's, shared with its
// drawing in «حبر» (theme/goals/GoalsInk.tsx).
import { Suspense, useId } from 'react'
import { daysDone } from '../../../daily/goals'
import { FIVE, type PrayedLog } from '../../../daily/prayed'
import { useI18n } from '../../../i18n'
import { fill, num, plural } from '../../daily/format'
import { GoalRemind, GoalRemindNew, remindersHere } from '../../daily/Goals'
import { IcChevron, IcClose, IcPlus } from '../../daily/icons'
import { MonthDays } from '../../daily/Prayed'
import { Privacy } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { prayersAsked } from '../../wird/model'
import { QadaCard, RamadanFastCard } from '../../wird/Qada'
import { WIRD } from '../../wird/strings'
import { HowChips, StateIcon, stateName } from '../../wird/TodayState'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { arcPath, LABEL_SIDE, onPath } from './goals-premium-model'
import { GP_FRAMES, GP_WHOLE } from './frames'
import { Dots, Medallion, PrayerIcon } from './parts'
import { GOALS_PREMIUM_TEXT } from './strings-goals-premium'
import { useFive, useGoalsPage, useHifzRows } from './use-goals'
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
  const { day, marks, n, st, next, mark, toggleHow: onHow, openState, stateSheet } = useFive(log, onChange)
  const id = useId()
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
                onClick={() => mark(p)}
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
        <button type="button" className="gp-statechip" onClick={openState} aria-haspopup="dialog" data-testid="today-state" aria-label={`${fill(W.todayState, { state: stateName(st.state, W) })} · ${W.changeAny}`}>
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
      {st.state === 'travel' && <HowChips how={st.how} onToggle={onHow} />}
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
      {stateSheet}
    </section>
  )
}

/** «الحفظ»'s four rows, each with its state when there is one. */
function HifzRows() {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const rows = useHifzRows()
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
              r.open()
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
  const { goals, prayed, updatePrayed, today, editable, editingNow, toggleEditing, setAdding, remind, tick, remove, add, addAdhkar, adhkarLeft, presetsLeft, qadaHidden, showPrayed, showQada, w, sheets } = useGoalsPage()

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
                    <button type="button" className="gp-gtick is-x" aria-label={fill(s.removeGoal, { g: g.title })} onClick={() => remove(g)}>
                      <IcClose />
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      className={`gp-gtick${done ? ' is-done' : ''}`}
                      aria-label={fill(s.doneToday, { g: g.title })}
                      onClick={() => tick(g)}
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
          {qadaHidden && (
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
          <button type="button" className="pe-link gp-edit-goals" onClick={toggleEditing} aria-pressed={editingNow} data-testid="edit-goals">
            {editingNow ? s.doneEditing : s.editGoals}
          </button>
        )}
      </section>

      <HifzRows />
      <Privacy>{s.privacyGoals}</Privacy>

      {sheets}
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
