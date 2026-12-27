// «وِردي اليوم» on the home page (add-on 0072-add154 §٥, board A1; the reserved first place after the date card in
// «يومك», home/yourday/model.ts): shown only when the reader has a memorisation plan; a reader without one sees no
// change. Each part of the day's portion under the prayer it follows: the new portion, the review that is due, and
// the khatma's portion when the reader shows it. No counter and no streak: what is not done today waits.
import { useToday } from '../daily/use-today'
import { useMemo } from 'react'
import { useI18n } from '../../i18n'
import { mushafPagePath, navigate } from '../../quran/route'
import { openPlace } from '../../quran/read/open-place'
import { duePages } from '../../quran/mushaf/hifz-keys'
import { openToday } from '../daily/Screen'
import { fill, num } from '../daily/format'
import { IcBook, IcChecked, IcChevron } from '../daily/icons'
import { TODAY } from '../daily/strings-today'
import { CompactCard, SealBook, useCardView } from '../home/yourday/Card'
import { portions } from '../reading/meta'
import { useReading } from '../reading/store'
import { isolate, useSuras } from '../reading/useSuraNames'
import { FIVE, type Five } from '../../daily/prayed'
import { isPaused, todayPortion, type Part, type Pos } from './model'
import { planStore } from './stores'
import { WIRD } from './strings'
import { countSepOf } from '../../i18n/digits'
import './wird.css'

type Row = { part: Part; after: Five; title: string; line: string; done?: boolean; go: () => void }

export function WirdCard() {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const T = TODAY[lang]
  const view = useCardView()
  const plan = planStore.use()
  const { ward } = useReading()
  const suras = useSuras()
  const today = useToday()
  const due = useMemo(() => (plan ? duePages() : []), [plan, today]) // eslint-disable-line react-hooks/exhaustive-deps -- the pages due are the day's
  if (!plan) return null
  const n = (x: number) => num(x, lang)
  const sura = (s: number) => isolate(suras?.find((x) => x.n === s)?.name ?? n(s))
  const range = (a: Pos, b: Pos) => (a[0] === b[0] ? `${sura(a[0])} ${n(a[1])}–${n(b[1])}` : `${sura(a[0])} ${n(a[1])} – ${sura(b[0])} ${n(b[1])}`)
  const paused = isPaused(plan, today)
  const portion = todayPortion(plan, today)
  const rows: Row[] = []
  if (portion)
    rows.push({ part: 'new', after: plan.after.new, title: W.partNew, line: range(portion.from, portion.to), done: portion.marked, go: () => openToday('/today/wird') })
  if (!paused && due.length)
    rows.push({ part: 'review', after: plan.after.review, title: W.partReview, line: due.slice(0, 2).map((p) => fill(W.pageN, { n: n(p) })).join(countSepOf(lang)), go: () => navigate(mushafPagePath(due[0])) })
  const keepKhatma = !paused || plan.pause?.keepKhatma
  const list = portions(ward.days)
  const k = list[Math.min(ward.done, list.length)]
  if (plan.withKhatma && keepKhatma && k) rows.push({ part: 'khatma', after: plan.after.khatma, title: W.partKhatma, line: range(k.from, k.to), go: () => navigate('/quran/ward') })
  rows.sort((a, b) => FIVE.indexOf(a.after) - FIVE.indexOf(b.after))
  const first = rows.find((r) => !r.done)
  const summary = paused ? W.pausedLine : first ? `${fill(W.afterPrayer, { prayer: T.prayers[first.after] })} · ${first.title}` : W.planDone

  if (view?.compact) return <CompactCard seal={<SealBook />} title={W.cardTitle} line={summary} sub={first?.line} testId="wird-card" />

  const primary = due.length && !paused ? { label: W.startReview, go: () => navigate(mushafPagePath(due[0])) } : portion && !portion.marked ? { label: W.openPortion, go: () => openPlace(lang, ...portion.from) } : null
  return (
    <section className="wd-home dt-card" aria-labelledby="wd-home-h" data-testid="wird-card">
      <div className="wd-head">
        <h2 id="wd-home-h">{W.cardTitle}</h2>
        <span className="dt-row-sub">{W.withPrayers}</span>
      </div>
      {paused && <p className="dt-row-sub">{W.pausedLine}</p>}
      <ul className="wd-rows">
        {rows.map((r) => (
          <li key={r.part}>
            <button type="button" className="wd-row" onClick={r.go} data-part={r.part}>
              <span className={`wd-seal${r.done ? ' is-done' : ''}`} aria-hidden="true">
                {r.done ? <IcChecked /> : <IcBook size={18} />}
              </span>
              <span className="wd-tx">
                <span className="wd-t3">
                  {fill(W.afterPrayer, { prayer: T.prayers[r.after] })} · {r.title}
                </span>
                <span className="wd-t1">{r.line}</span>
              </span>
              {r.done ? <span className="dt-row-sub">{W.done}</span> : <IcChevron />}
            </button>
          </li>
        ))}
      </ul>
      {!rows.length && !paused && <p className="dt-row-sub">{W.planDone}</p>}
      {primary && (
        <button type="button" className="dt-btn dt-btn-primary dt-btn-wide" onClick={primary.go}>
          {primary.label}
        </button>
      )}
      {!paused && (
        <a
          className="wd-five"
          href="/today/wirdfive"
          onClick={(e) => {
            e.preventDefault()
            openToday('/today/wirdfive')
          }}
        >
          <b>{W.fiveTitle}</b>
          <span>{W.fiveSub}</span>
        </a>
      )}
    </section>
  )
}
