// «خطتي» (board B2; add-ons 0072-add154 §§١–٣, 0072-add163 §٢): what to memorise (a surah or a juz), how much a day in
// the Mushaf's lines, after which prayer each part comes («جدولي مع صلواتي», A3), and the days that follow, cut at the
// ends of ayat, with the approximate Hijri day of the end. Under the setting, once: «تعاهدوا هذا القرآن» as our data
// has it (HadeethEnc 5907). Then: today's portion, «أوقف الخطة أيامًا» with no reason asked (A6), and the days ahead.
// Pages memorised enter the review cards (FSRS, quran/mushaf/hifz-store.ts). No counter, no streak.
import { useToday } from '../daily/use-today'
import { lazy, Suspense, useId, useMemo, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { openPlace } from '../../quran/read/open-place'
import { addPages, shiftDue } from '../../quran/mushaf/hifz-store'
import { Privacy, Screen, openToday } from '../daily/Screen'
import { InStyle } from '../in-style'
import { fill, gregorianText, hijriWritten, num } from '../daily/format'
import { TODAY } from '../daily/strings-today'
import { pageOf } from '../reading/meta'
import { isolate, useSuras } from '../reading/useSuraNames'
import { FIVE, type Five } from '../../daily/prayed'
import { makePlan, rangeOf } from './days'
import { HadithQuote } from './HadithQuote'
import { TAAHADU } from './hadiths'
import { PENDING } from './pending'
import { addDays, DEFAULT_AFTER, finishDay, isPaused, LINE_CHOICES, localDay, markToday, next, pausePlan, resumePlan, todayPortion, type Lines, type Part, type PauseChoice, type Plan, type Pos, type What } from './model'
import { planStore } from './stores'
import { WIRD } from './strings'
import { WIRD_PLAN, type WirdPlanStrings } from './strings-plan'
import { countSepOf } from '../../i18n/digits'
import './wird.css'

export const at = (day: string) => new Date(`${day}T12:00:00`)
export const linesLabel = (l: Lines, P: WirdPlanStrings) => (l === 3 ? P.lines3 : l === 5 ? P.lines5 : l === 7 ? P.lines7 : P.lines15)

export function useNames() {
  const { lang } = useI18n()
  const suras = useSuras()
  const n = (x: number) => num(x, lang)
  const sura = (s: number) => isolate(suras?.find((x) => x.n === s)?.name ?? n(s))
  // (a portion of one ayah has its number once)
  const range = (a: Pos, b: Pos) => (a[0] === b[0] ? `${sura(a[0])} ${n(a[1])}${a[1] === b[1] ? '' : `–${n(b[1])}`}` : `${sura(a[0])} ${n(a[1])} – ${sura(b[0])} ${n(b[1])}`)
  return { suras, n, sura, range }
}

export function Switch({ on, onChange, title, sub, testId }: { on: boolean; onChange: (v: boolean) => void; title: string; sub?: string; testId?: string }) {
  const id = useId()
  return (
    <div className="wd-switch-row">
      <span className="wd-tx" id={id}>
        <span className="wd-t1">{title}</span>
        {sub && <span className="wd-t2">{sub}</span>}
      </span>
      <button type="button" role="switch" className="wd-switch" aria-checked={on} aria-labelledby={id} onClick={() => onChange(!on)} data-testid={testId} />
    </div>
  )
}

/** «جدولي مع صلواتي»: after which prayer each part comes. */
function Schedule({ after, onChange }: { after: Record<Part, Five>; onChange: (a: Record<Part, Five>) => void }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const T = TODAY[lang]
  const parts: [Part, string][] = [
    ['new', P.partNewLong],
    ['review', P.partReviewLong],
    ['khatma', P.partKhatmaLong],
  ]
  return (
    <section className="dt-card wd-card" aria-labelledby="wd-sched">
      <div className="wd-head">
        <h2 id="wd-sched">{P.schedTitle}</h2>
      </div>
      <p className="dt-row-sub">{P.schedHint}</p>
      {parts.map(([part, label]) => (
        <label key={part} className="wd-field">
          <span className="wd-t1">{label}</span>
          <select value={after[part]} onChange={(e) => onChange({ ...after, [part]: e.target.value as Five })} data-testid={`after-${part}`}>
            {FIVE.map((p) => (
              <option key={p} value={p}>
                {fill(WIRD[lang].afterPrayer, { prayer: T.prayers[p] })}
              </option>
            ))}
          </select>
        </label>
      ))}
    </section>
  )
}

function Setup() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const { suras, n, range } = useNames()
  const [kind, setKind] = useState<What['kind']>('sura')
  const [sn, setSn] = useState(3)
  const [jn, setJn] = useState(30)
  const [lines, setLines] = useState<Lines>(5)
  const [after, setAfter] = useState<Record<Part, Five>>(DEFAULT_AFTER)
  const [withKhatma, setWithKhatma] = useState(false)
  const what: What = kind === 'sura' ? { kind, n: sn } : { kind, n: jn }
  const today = useToday()
  const draft = useMemo(() => makePlan(what, lines, after, withKhatma, today), [kind, sn, jn, lines, after, withKhatma, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const { from, to } = rangeOf(what)
  const end = at(finishDay(draft, today))
  const hijri = hijriWritten(end, lang, { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <>
      <p className="dt-intro">{P.planIntro}</p>
      <section className="dt-card wd-card" aria-labelledby="wd-what">
        <div className="wd-head">
          <h2 id="wd-what">{P.whatQ}</h2>
        </div>
        <div className="dt-chips wd-chips">
          {(['sura', 'juz'] as const).map((k) => (
            <button key={k} type="button" className="dt-chip wd-chip" aria-pressed={kind === k} onClick={() => setKind(k)} data-testid={`what-${k}`}>
              {k === 'sura' ? P.suraChoice : P.juzChoice}
            </button>
          ))}
        </div>
        <label className="wd-field">
          <span className="sr-only">{kind === 'sura' ? P.suraChoice : P.juzChoice}</span>
          {kind === 'sura' ? (
            <select value={sn} onChange={(e) => setSn(Number(e.target.value))} data-testid="sura-select">
              {Array.from({ length: 114 }, (_, i) => i + 1).map((s) => (
                <option key={s} value={s}>
                  {n(s)}
                  {countSepOf(lang)}
                  {suras?.find((x) => x.n === s)?.name ?? ''}
                </option>
              ))}
            </select>
          ) : (
            <select value={jn} onChange={(e) => setJn(Number(e.target.value))} data-testid="juz-select">
              {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                <option key={j} value={j}>
                  {fill(P.juzN, { n: n(j) })}
                </option>
              ))}
            </select>
          )}
        </label>
        <p className="dt-row-sub">
          {range(from, to)}
          {countSepOf(lang)}
          {fill(P.pagesRange, { a: n(pageOf(...from)), b: n(pageOf(...to)) })}
        </p>
      </section>

      <section className="dt-card wd-card" aria-labelledby="wd-how">
        <div className="wd-head">
          <h2 id="wd-how">{P.howMuchQ}</h2>
        </div>
        <div className="dt-chips wd-chips">
          {LINE_CHOICES.map((l) => (
            <button key={l} type="button" className="dt-chip wd-chip" aria-pressed={lines === l} onClick={() => setLines(l)} data-testid={`lines-${l}`}>
              {linesLabel(l, P)}
            </button>
          ))}
        </div>
      </section>

      <Schedule after={after} onChange={setAfter} />
      <section className="dt-card wd-card">
        <Switch on={withKhatma} onChange={setWithKhatma} title={P.withKhatma} testId="with-khatma" />
      </section>

      <section className="dt-card wd-card wd-finish" aria-labelledby="wd-fin">
        <p className="dt-row-sub" id="wd-fin">
          {P.finishAround}
        </p>
        <p className="wd-big">{hijri ?? gregorianText(end, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <DaysList plan={draft} today={today} limit={3} />
      </section>
      <button type="button" className="dt-btn dt-btn-primary dt-btn-wide" onClick={() => planStore.set(draft)} data-testid="save-plan">
        {P.savePlan}
      </button>
      {/* «تعاهدوا هذا القرآن»: once, under the setting (add-on 0072-add154 §٣), as HadeethEnc 5907 has it */}
      <HadithQuote q={{ ...TAAHADU, bukhari: TAAHADU.bukhari ?? PENDING.taahaduBukhari }} testId="taahadu" />
    </>
  )
}

/** The pause's choices with their words. */
const PAUSE_LIST = (P: WirdPlanStrings): [PauseChoice, string][] => [
  [1, P.aDay],
  [3, P.threeDays],
  [7, P.aWeek],
  ['resume', P.untilResume],
]

export function DaysList({ plan, today, limit }: { plan: Plan; today: string; limit: number }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const { range } = useNames()
  const start = plan.pause && plan.pause.until !== 'resume' && today < plan.pause.until ? plan.pause.until : today
  const first = plan.done
  const days = plan.ends.slice(first, first + limit).map((end, i) => {
    const k = first + i
    const from = k === 0 ? plan.from : next(plan.ends[k - 1])
    const day = addDays(start, plan.doneOn === today ? i + 1 : i)
    return { day, from, end }
  })
  if (!days.length) return null
  return (
    <ol className="wd-days" aria-label={P.daysOfPlan}>
      {days.map((d) => (
        <li key={d.day}>
          <span className="wd-t3">{d.day === today ? P.today : gregorianText(at(d.day), lang, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <span className="wd-t1">{range(d.from, d.end)}</span>
        </li>
      ))}
    </ol>
  )
}

export function PauseSheet({ open, onClose, plan }: { open: boolean; onClose: () => void; plan: Plan }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const [choice, setChoice] = useState<PauseChoice>(3)
  const [keep, setKeep] = useState(true)
  return (
    <Sheet open={open} onClose={onClose} title={P.pausePlan}>
      <div className="wd-sheet" data-testid="pause-sheet">
        <p className="dt-row-sub">{P.pauseHint}</p>
        <div className="dt-chips wd-chips">
          {PAUSE_LIST(P).map(([c, label]) => (
            <button key={String(c)} type="button" className="dt-chip wd-chip" aria-pressed={choice === c} onClick={() => setChoice(c)} data-testid={`pause-${c}`}>
              {label}
            </button>
          ))}
        </div>
        <Switch on={keep} onChange={setKeep} title={P.keepKhatma} sub={P.keepKhatmaSub} />
        <button
          type="button"
          className="dt-btn dt-btn-primary dt-btn-wide"
          onClick={() => {
            const today = localDay()
            planStore.set(pausePlan(plan, today, choice, keep))
            // a pause of known length moves the reviews now; «until I resume» moves them when resumed
            if (choice !== 'resume') shiftDue(choice)
            onClose()
          }}
          data-testid="pause-it"
        >
          {P.pauseIt}
        </button>
      </div>
    </Sheet>
  )
}

function Current({ plan }: { plan: Plan }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const W = WIRD[lang]
  const T = TODAY[lang]
  const { n, range } = useNames()
  const today = useToday()
  const [pause, setPause] = useState(false)
  const [asking, setAsking] = useState(false)
  const paused = isPaused(plan, today)
  const portion = todayPortion(plan, today)
  const end = at(finishDay(plan, today))
  const hijri = hijriWritten(end, lang, { day: 'numeric', month: 'long', year: 'numeric' })
  const mark = (on: boolean) => {
    if (on && portion) {
      const pages: number[] = []
      for (let p = pageOf(...portion.from); p <= pageOf(...portion.to); p++) pages.push(p)
      addPages(pages)
    }
    planStore.set(markToday(plan, today, on))
  }
  return (
    <>
      <section className="dt-card wd-card" aria-labelledby="wd-today" data-testid="plan-today">
        <div className="wd-head">
          <h2 id="wd-today">{W.partNew}</h2>
          <span className="dt-row-sub">{fill(W.afterPrayer, { prayer: T.prayers[plan.after.new] })}</span>
        </div>
        {paused ? (
          <>
            <p className="wd-big">{plan.pause!.until === 'resume' ? P.pausedOpen : fill(P.pausedUntil, { date: gregorianText(at(plan.pause!.until), lang, { weekday: 'long', day: 'numeric', month: 'long' }) })}</p>
            <button
              type="button"
              className="dt-btn dt-btn-primary dt-btn-wide"
              onClick={() => {
                const r = resumePlan(plan, today)
                if (plan.pause?.until === 'resume') shiftDue(r.shift)
                planStore.set(r.plan)
              }}
              data-testid="resume"
            >
              {P.resume}
            </button>
          </>
        ) : portion ? (
          <>
            <p className="wd-big">{range(portion.from, portion.to)}</p>
            <p className="dt-row-sub">{fill(P.pagesRange, { a: n(pageOf(...portion.from)), b: n(pageOf(...portion.to)) })}</p>
            <button type="button" className="dt-btn dt-btn-wide" onClick={() => openPlace(lang, ...portion.from)}>
              {W.openPortion}
            </button>
            <button type="button" className="dt-btn dt-btn-primary dt-btn-wide" aria-pressed={portion.marked} onClick={() => mark(!portion.marked)} data-testid="memorised">
              {portion.marked ? P.memorisedDone : P.memorised}
            </button>
          </>
        ) : (
          <p className="dt-row-sub">{W.planDone}</p>
        )}
      </section>

      {!paused && plan.done < plan.ends.length && (
        <section className="dt-card wd-card wd-finish" aria-labelledby="wd-fin2">
          <p className="dt-row-sub" id="wd-fin2">
            {P.finishAround}
          </p>
          <p className="wd-big">{hijri ?? gregorianText(end, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <DaysList plan={plan} today={today} limit={4} />
        </section>
      )}

      <Schedule after={plan.after} onChange={(after) => planStore.set({ ...plan, after })} />
      <section className="dt-card wd-card">
        <Switch on={plan.withKhatma} onChange={(withKhatma) => planStore.set({ ...plan, withKhatma })} title={P.withKhatma} testId="with-khatma" />
      </section>

      <div className="wd-links">
        <button type="button" className="dt-btn dt-btn-wide" onClick={() => openToday('/today/wirdfive')}>
          {W.fiveTitle}
        </button>
        <button type="button" className="dt-btn dt-btn-wide" onClick={() => openToday('/today/selftest')}>
          {W.rowTest}
        </button>
        {!paused && (
          <button type="button" className="dt-textbtn" onClick={() => setPause(true)} aria-haspopup="dialog" data-testid="open-pause">
            {P.pausePlan}
          </button>
        )}
        <button type="button" className="dt-textbtn" onClick={() => setAsking(true)} aria-haspopup="dialog">
          {P.removePlan}
        </button>
      </div>
      <PauseSheet open={pause} onClose={() => setPause(false)} plan={plan} />
      <Sheet open={asking} onClose={() => setAsking(false)} title={P.removePlan}>
        <div className="wd-sheet">
          <p className="dt-body">{P.removeAsk}</p>
          <button
            type="button"
            className="dt-btn dt-btn-primary dt-btn-wide"
            onClick={() => {
              planStore.set(null)
              setAsking(false)
            }}
          >
            {P.removePlan}
          </button>
          <button type="button" className="dt-btn dt-btn-wide" onClick={() => setAsking(false)}>
            {P.keepIt}
          </button>
        </div>
      </Sheet>
    </>
  )
}

// «خطتي» in the premium design (relay/w1/topics/goals-premium.md B15), in a build with VITE_POLISH_GOALS=on only: the
// preview of the plan, the pickers in sheets, the daily face (polish/goals/WirdPlanPremium.tsx). Off, the branch is dead
// code and its chunk is not in the build (as VITE_POLISH_G1, polish/flag.ts); the plan, its storage and its words are the same.
const Premium = import.meta.env.VITE_POLISH_GOALS === 'on' ? lazy(() => import('../polish/goals/WirdPlanPremium')) : null
// The plan in «حبر» (theme/plan/PlanInk.tsx, the approved boards goals/ink/ink-1 and ink-2), beside it in a build with
// VITE_THEME_INK=on as well; in any other it is null (v2/in-style.tsx).
const PlanInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_GOALS === 'on' ? lazy(() => import('../../theme/plan/PlanInk')) : null

export function WirdPlan() {
  if (import.meta.env.VITE_POLISH_GOALS === 'on' && Premium) {
    const page = (
      <Suspense fallback={null}>
        <Premium />
      </Suspense>
    )
    return PlanInk ? <InStyle ink={<PlanInk />} ornate={page} /> : page
  }
  return <WirdPlanBefore />
}

function WirdPlanBefore() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const plan = planStore.use()
  return (
    <Screen title={P.planTitle}>
      <div className="wd-screen" data-testid="wird-plan">
        {plan ? <Current plan={plan} /> : <Setup />}
        <Privacy>{P.privacy}</Privacy>
      </div>
    </Screen>
  )
}
