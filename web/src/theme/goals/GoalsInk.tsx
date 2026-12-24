// «أهدافي» in «حبر» (the approved board all-pages-1224/screens/goals.png; goals/ink/addendum.md), read only in a build with
// VITE_THEME_INK=on and VITE_POLISH_GOALS=on, and only when the reader's style is «حبر». Its state, its moves and its sheets
// are the ornate page's own (polish/goals/use-goals.tsx): the same goals, the same log of the five, the same reminders; and
// nothing is counted here that is not counted there: the days all five were done and each goal's days, never in a row, no
// score and no streak (CLAUDE.md §11).
//   1 the intro; in the app, «أضف تذكيرًا»; in Ramadan its card;
//   2 «الصلوات الخمس اليوم»: each a star to press, the prayed filled, the next one's name in the text gold; «حالي اليوم»;
//     the days all five were done, and this month's;
//   3 «قضاء الصيام» where it shows;
//   4 «أهداف أضفتها»: a row each, its check, its words, its days, its reminder;
//   5 «أضف هدفًا»: what is left to add, «هدف من عندك», «عدّل الأهداف»;
//   6 «الحفظ»: the four rows with their state; the privacy line.
import { Suspense, useId, type ReactNode } from 'react'
import { FIVE, type PrayedLog } from '../../daily/prayed'
import { daysDone } from '../../daily/goals'
import { useI18n } from '../../i18n'
import { fill, num, plural } from '../../v2/daily/format'
import { GoalRemind, GoalRemindNew, remindersHere } from '../../v2/daily/Goals'
import { MonthDays } from '../../v2/daily/Prayed'
import { TODAY } from '../../v2/daily/strings-today'
import { GOALS_PREMIUM_TEXT } from '../../v2/polish/goals/strings-goals-premium'
import { useFive, useGoalsPage, useHifzRows } from '../../v2/polish/goals/use-goals'
import { prayersAsked } from '../../v2/wird/model'
import { QadaCard, RamadanFastCard } from '../../v2/wird/Qada'
import { WIRD } from '../../v2/wird/strings'
import { HowChips, StateIcon, stateName } from '../../v2/wird/TodayState'
import { InkBar, InkCheck, InkChevron, InkChip, InkChips, InkCross, InkDivider, InkIconButton, InkLink, InkList, InkPage, InkPlus, InkPrayer, InkPrivacy, InkSection, InkStar, InkSub, InkTick } from '../kit'
import { GOALS_FRAMES } from './frames'
import '../../v2/daily/today.css'
import '../../v2/wird/wird.css'
import './goals-ink.css'

/** The kit's row as a link (`href`, `end`, `titleId`: the names the kit's own row is about to take): here until it does. */
const InkRow = ({ title, sub, lead, href, onClick, testId }: { title: ReactNode; sub?: ReactNode; lead?: ReactNode; href: string; onClick: () => void; testId?: string }) => (
  <a
    className="ik-row is-link gi-row"
    href={href}
    onClick={(e) => {
      e.preventDefault()
      onClick()
    }}
    data-testid={testId}
  >
    {lead}
    <span className="ik-row-text">
      <span className="ik-row-t">{title}</span>
      {sub}
    </span>
    <InkChevron />
  </a>
)

/** The board's star: its drawing 41 across. */
const STAR = 43

function Five({ log, onChange, editing }: { log: PrayedLog; onChange: (l: PrayedLog) => void; editing: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const W = WIRD[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const v = useFive(log, onChange)
  const id = useId()
  const state = fill(W.todayState, { state: stateName(v.st.state, W) })
  return (
    <section className="gi-five" aria-labelledby={id} data-testid="gi-five">
      <div className="gi-five-h">
        <h2 id={id}>{G.fiveToday}</h2>
        <button type="button" className="gi-state ik-tap" onClick={v.openState} aria-haspopup="dialog" aria-label={`${state} · ${W.changeAny}`} data-testid="today-state">
          <span className="gi-state-ic" aria-hidden="true">
            <StateIcon s={v.st.state} />
          </span>
          <span>{state}</span>
          <InkChevron size={14} />
        </button>
        {editing && (
          <InkIconButton className="gi-hide" label={fill(s.hideGoal, { g: s.prayedTitle })} onClick={() => onChange({ ...log, hidden: true })} testId="hide-five">
            <InkCross />
          </InkIconButton>
        )}
      </div>
      {prayersAsked(v.st.state) ? (
        <div className="gi-stars">
          {FIVE.map((p) => {
            const done = v.marks.includes(p)
            return (
              <button
                key={p}
                type="button"
                role="checkbox"
                aria-checked={done}
                className={`gi-star ik-tap${done ? ' is-done' : ''}${v.next === p && !done ? ' is-next' : ''}`}
                aria-label={fill(s.prayedOne, { prayer: s.prayers[p] })}
                onClick={() => v.mark(p)}
                data-testid={`five-${p}`}
              >
                <InkStar size={STAR} now={done}>
                  {done ? <InkTick size={14} w={2.2} /> : <InkPrayer p={p} />}
                </InkStar>
                <span className="gi-star-t" aria-hidden="true">
                  {s.prayers[p]}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="gi-sub" data-testid="hayd-line">
          {W.haydLine}
        </p>
      )}
      {v.st.state === 'travel' && <HowChips how={v.st.how} onToggle={v.toggleHow} />}
      {v.st.state === 'ill' && <p className="gi-sub">{W.asAble}</p>}
      <div className="gi-count" aria-live="polite" data-testid="five-count" data-n={v.n}>
        {v.n ? (
          <>
            <span className="gi-count-n">{num(v.n, lang)}</span>
            <span className="gi-count-t">
              <b>{plural(G.fullDays, v.n, lang)}</b>
              <span>{G.sinceStart}</span>
            </span>
          </>
        ) : (
          <span className="gi-sub">{s.prayedNone}</span>
        )}
      </div>
      <MonthDays log={log} day={v.day} />
      {v.stateSheet}
    </section>
  )
}

export default function GoalsInk() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const W = WIRD[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const v = useGoalsPage()
  const rows = useHifzRows()
  const { goals, prayed, today, editingNow, w } = v
  return (
    <InkPage title={s.goalsTitle} testId="goals-ink" className="gi" frames={GOALS_FRAMES}>
      <InkDivider />
      <p className="gi-intro">
        {s.goalsIntro} <b>{s.goalsIntroBold}</b>
      </p>
      {remindersHere() && (
        <Suspense fallback={null}>
          <GoalRemindNew onOpen={() => v.setAdding('remind')} />
        </Suspense>
      )}
      <RamadanFastCard />
      {!prayed.hidden && <Five log={prayed} onChange={v.updatePrayed} editing={editingNow} />}
      <QadaCard />

      {goals.length > 0 && (
        <section aria-labelledby="gi-mine" data-testid="my-goals">
          <InkSection id="gi-mine">{G.myGoals}</InkSection>
          <div className="ik-list">
            {goals.map((g) => {
              const done = g.doneDays.includes(today)
              const n = daysDone(g)
              const of = g.target ?? 40
              return (
                <div key={g.id} className="gi-goal" data-testid="goal-card">
                  {editingNow ? (
                    <InkIconButton className="gi-x" label={fill(s.removeGoal, { g: g.title })} onClick={() => v.remove(g)}>
                      <InkCross />
                    </InkIconButton>
                  ) : (
                    <InkCheck on={done} label={fill(s.doneToday, { g: g.title })} onClick={() => v.tick(g)} />
                  )}
                  <div className="gi-goal-t">
                    <p className="ik-row-t">{g.title}</p>
                    {g.note?.trim() && <p className="gi-note">{g.note.trim()}</p>}
                    <p className="ik-row-s" data-testid="goal-count">
                      {plural(s.doneOf, n, lang, { t: num(of, lang) })}
                    </p>
                    <InkBar value={n / of} />
                    {remindersHere() && !editingNow && (
                      <Suspense fallback={<span aria-hidden="true" className="gi-wait" />}>
                        <GoalRemind goal={g} onOpen={() => v.remind(g.id, true)} />
                      </Suspense>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="gi-add">
        <InkSection id="gi-add">{s.addGoal}</InkSection>
        <InkChips label={s.addGoal} wrap>
          {prayed.hidden && (
            <InkChip aria-pressed={undefined} onClick={v.showPrayed} testId="chip-prayed">
              {s.prayedTitle}
            </InkChip>
          )}
          {v.qadaHidden && (
            <InkChip aria-pressed={undefined} onClick={v.showQada} testId="chip-qada">
              {W.qadaTitle}
            </InkChip>
          )}
          {v.adhkarLeft.map((p) => (
            <InkChip key={p} aria-pressed={undefined} onClick={() => v.addAdhkar(p)} testId={`chip-adhkar-${p}`}>
              {p === 'morning' ? w.morning : w.evening}
            </InkChip>
          ))}
          {v.presetsLeft.map((p) => (
            <InkChip key={p} aria-pressed={undefined} onClick={() => v.add(p, false)} testId="chip-preset">
              {p}
            </InkChip>
          ))}
          <InkChip aria-pressed={undefined} aria-haspopup="dialog" onClick={() => v.setAdding('goal')} testId="goal-add">
            <span className="gi-own">
              <InkPlus />
              {G.ownGoal}
            </span>
          </InkChip>
        </InkChips>
        {v.editable && (
          <p className="gi-edit">
            <InkLink onClick={v.toggleEditing} pressed={editingNow} testId="edit-goals">
              {editingNow ? s.doneEditing : s.editGoals}
            </InkLink>
          </p>
        )}
      </section>

      <InkSection id="gi-hifz">{W.hifzSection}</InkSection>
      <InkList>
        {rows.map((r) => (
          <InkRow key={r.testId} title={r.title} sub={r.sub && <InkSub>{r.sub}</InkSub>} href={r.href} onClick={r.open} testId={r.testId} />
        ))}
      </InkList>
      <InkPrivacy>{s.privacyGoals}</InkPrivacy>
      {v.sheets}
    </InkPage>
  )
}
