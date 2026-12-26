import { lazy, useState } from 'react'
import type { Grade } from 'ts-fsrs'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { loadPrefs } from '../prefs'
import { navigate, mushafPagePath } from '../route'
import { PAGES } from '../../v2/reading/meta'
import { PageHead } from '../../v2/reading/ui'
import { dismissDueLine, dueLine, GRADES, plan, preview, ratePages, removeFromPlan, useHifz, type HideLevel } from './hifz-store'
import { MORE, MUSHAF } from './strings'
import { useSuras } from '../../v2/reading/useSuraNames'
import { numberLocale } from '../../i18n/digits'
import { InStyle } from '../../v2/in-style'

// Memorisation's screens (add-on 0072-add130 §1.1, the v130 design): the bar over the page while words are hidden, the
// four answers with each one's next date, the quiet due line, and «خطتي».

// «خطتي» in «حبر» (theme/reader/HifzInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx).
const HifzInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/reader/HifzInk')) : null

// Intl.DateTimeFormat, not toLocaleDateString: the Android app's dates for Urdu and Malay go through it (native/android/dates.ts).
const dateFmt = (d: Date, lang: string) => new Intl.DateTimeFormat(numberLocale(lang), { day: 'numeric', month: 'long' }).format(d)

/** `pages`: the pages recited, the answer given for each (a spread's two, add174 #11); the dates shown are the first's. */
export function HifzBar({ pages, level, onLevel, onShowAll, onDone }: { pages: number[]; level: HideLevel; onLevel: (l: HideLevel) => void; onShowAll: () => void; onDone: () => void }) {
  const page = pages[0]
  const { lang } = useI18n()
  const m = MORE[lang]
  const [rating, setRating] = useState(false)
  useHifz()
  const labels: Record<number, string> = { 1: m.again, 2: m.hard, 3: m.good, 4: m.easy }
  const dates = rating ? preview(page) : null
  return (
    <footer className="mr-bottom mr-hifz" data-testid="hifz-bar">
      {!rating ? (
        <>
          <p className="small mr-hint">{m.reciteHint}</p>
          <div className="segmented" role="radiogroup" aria-label={m.hideBy}>
            {(['word', 'line', 'ayah'] as HideLevel[]).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={level === l} onClick={() => onLevel(l)}>
                {l === 'word' ? m.levelWord : l === 'line' ? m.levelLine : m.levelAyah}
              </button>
            ))}
          </div>
          <div className="mr-hifz-acts">
            <button type="button" className="btn btn-quiet" onClick={() => navigate('/quran/hifz')}>
              {m.plan}
            </button>
            <button type="button" className="btn btn-quiet" onClick={onShowAll}>
              {m.showAll}
            </button>
            <button type="button" className="btn" onClick={() => setRating(true)}>
              {m.done}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mr-q">{m.howWas}</p>
          <p className="small">{m.howNote}</p>
          <div className="mr-grades">
            {GRADES.map((g: Grade) => (
              <button
                key={g}
                type="button"
                className="mr-grade"
                data-testid={`grade-${g}`}
                onClick={() => {
                  ratePages(pages, g)
                  setRating(false)
                  onDone()
                }}
              >
                <b>{labels[g]}</b>
                <span className="small">{fmt(m.nextOn, { date: dateFmt(dates![g], lang) })}</span>
              </button>
            ))}
          </div>
          <p className="small">{m.fsrsNote}</p>
        </>
      )}
    </footer>
  )
}

/** On the day a review is due: one quiet line over the page, hidden for the day with a tap. No notification. */
export function DueLine({ onOpen }: { onOpen: (page: number) => void }) {
  const { lang } = useI18n()
  const m = MORE[lang]
  const num = numFmt(lang)
  useHifz()
  const d = dueLine()
  if (!d) return null
  return (
    <div className="mr-due" role="status">
      <button type="button" className="text-link" onClick={() => onOpen(d.page)}>
        {fmt(m.dueLine, { n: num(d.page) })}
      </button>
      <button type="button" className="text-link mr-due-hide" onClick={() => dismissDueLine()}>
        {m.hideLine}
      </button>
    </div>
  )
}

/** «خطتي» (/quran/hifz): due today first, then the coming ones by date. */
export function HifzPlan() {
  const { lang } = useI18n()
  const m = MORE[lang]
  const s = MUSHAF[lang]
  const num = numFmt(lang)
  useHifz()
  const suras = useSuras()
  const p = plan()
  const name = (page: number) => {
    const sura = (PAGES[page - 1] ?? [1, 1])[0]
    const n = suras?.find((x) => x.n === sura)?.name
    return lang === 'ar' && n ? `سورة ${n.replace(/^سورة /, '')}` : fmt(s.headerLabel, { name: num(sura) })
  }
  const row = (x: { page: number; due: Date }, due: boolean) => (
    <li key={x.page} className="hp-row">
      <button type="button" className="hp-open" onClick={() => navigate(mushafPagePath(x.page))}>
        <b>{fmt(m.pageItem, { n: num(x.page), sura: name(x.page) })}</b>
        <span className="small">{due ? m.review : fmt(m.nextOn, { date: dateFmt(x.due, lang) })}</span>
      </button>
      <button type="button" className="btn btn-quiet" onClick={() => removeFromPlan(x.page)}>
        {m.remove}
      </button>
    </li>
  )
  const view = (
    <div className="rd-page hifz-plan">
      <PageHead title={m.plan} onBack={() => navigate('/quran')} />
      <p>{m.planIntro}</p>
      {!p.due.length && !p.later.length && <p className="small">{m.planEmpty}</p>}
      {!!p.due.length && (
        <>
          <h3 className="section-label">{m.dueToday}</h3>
          <ul className="hp-list">{p.due.map((x) => row(x, true))}</ul>
        </>
      )}
      {!!p.later.length && (
        <>
          <h3 className="section-label">{m.upcoming}</h3>
          <ul className="hp-list">{p.later.map((x) => row(x, false))}</ul>
        </>
      )}
      <p className="small">{m.planNote}</p>
      <p className="small">{m.fsrsNote}</p>
    </div>
  )
  return HifzInk ? (
    <InStyle
      ink={
        <HifzInk title={m.plan} onBack={() => navigate('/quran')} open={p.due.length || p.later.length ? undefined : () => navigate(mushafPagePath(loadPrefs().lastPage ?? 1))}>
          {view.props.children}
        </HifzInk>
      }
      ornate={view}
    />
  ) : (
    view
  )
}
