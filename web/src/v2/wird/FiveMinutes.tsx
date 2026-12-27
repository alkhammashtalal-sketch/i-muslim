// «جلسة خمس دقائق» (board B8; add-on 0072-add154 §٣): three steps from the reader's own portion (review a page that is
// due, hold today's new lines, listen to them twice), the time approximate and never counted down. Above them, the one
// hadith of this screen: «أدومها وإن قل» as HadeethEnc 66227 has it, up to these words.
import { useToday } from '../daily/use-today'
import { lazy, useMemo, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { mushafPagePath, navigate, quranPath } from '../../quran/route'
import { openPlace } from '../../quran/read/open-place'
import { duePages } from '../../quran/mushaf/hifz-keys'
import { Screen } from '../daily/Screen'
import { InStyle } from '../in-style'
import { fill, num } from '../daily/format'
import { IcChevron } from '../daily/icons'
import { pageOf } from '../reading/meta'
import { HadithQuote } from './HadithQuote'
import { ADWAMUHA } from './hadiths'
import { next, todayPortion, type Plan } from './model'
import { planStore } from './stores'
import { WIRD_PLAN } from './strings-plan'
import { WIRD } from './strings'
import './wird.css'

// The session in «حبر» (theme/plan/FiveInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx).
const FiveInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/plan/FiveInk')) : null

/** The portion the session holds: today's, or the last one memorised. */
function heldPortion(plan: Plan | null, today: string) {
  if (!plan) return null
  const t = todayPortion(plan, today)
  if (t) return t
  if (!plan.done) return null
  const k = plan.done - 1
  return { from: k === 0 ? plan.from : next(plan.ends[k - 1]), to: plan.ends[k] }
}

export function FiveMinutes() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const W = WIRD[lang]
  const plan = planStore.use()
  const today = useToday()
  const due = useMemo(() => duePages(), [today]) // eslint-disable-line react-hooks/exhaustive-deps -- the pages due are the day's
  const held = heldPortion(plan, today)
  const reviewPage = due[0] ?? (held ? pageOf(...held.from) : null)
  const steps = [
    reviewPage && { time: P.aboutTwo, title: fill(P.stepReview, { n: num(reviewPage, lang) }), go: () => navigate(mushafPagePath(reviewPage)) },
    held && { time: P.aboutTwo, title: P.stepHold, go: () => openPlace(lang, ...held.from) },
    held && { time: P.aboutOne, title: P.stepListen, go: () => navigate(quranPath(held.from[0], held.from[1])) },
  ].filter(Boolean) as { time: string; title: string; go: () => void }[]
  const begin = steps[0] && (
    <button type="button" className="dt-btn dt-btn-primary dt-btn-wide" onClick={steps[0].go} data-testid="five-begin">
      {P.begin}
    </button>
  )
  /** `go`: «ابدأ» in the card; in «حبر» it stands at the screen's foot. */
  const body = (go: ReactNode) => (
    <div className="wd-screen" data-testid="wird-five">
      {/* the one hadith of this screen (add-on 0072-add154 §٣), cut from the row at the end of the answer */}
      <HadithQuote q={ADWAMUHA} text={ADWAMUHA.cut} testId="adwamuha" />
      <section className="dt-card wd-card" aria-label={W.fiveTitle}>
        <p className="dt-row-sub">{P.fiveIntro}</p>
        <ol className="wd-steps">
          {steps.map((s) => (
            <li key={s.title}>
              <button type="button" className="wd-row" onClick={s.go}>
                <span className="wd-tx">
                  <span className="wd-t3">{s.time}</span>
                  <span className="wd-t1">{s.title}</span>
                </span>
                <IcChevron />
              </button>
            </li>
          ))}
        </ol>
        {go}
      </section>
      <p className="dt-note">{P.fiveNote}</p>
    </div>
  )
  const page = <Screen title={W.fiveTitle}>{body(begin)}</Screen>
  return FiveInk ? (
    <InStyle
      ink={
        <FiveInk title={W.fiveTitle} foot={begin}>
          {body(null)}
        </FiveInk>
      }
      ornate={page}
    />
  ) : (
    page
  )
}
