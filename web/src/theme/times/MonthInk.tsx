// «مواقيت الشهر» in «حبر» (times/ink/ink-4-month.png and addendum.md 4; all-pages-1224.md §5: the divider under the title,
// opened on today), read only in a build with VITE_THEME_INK=on and only when the reader's style is «حبر». It draws the
// month page's own rows (MonthPage.tsx MonthView, from month-model.ts monthRows) with its own words, as the ornate table
// does (MonthPremium.tsx); nothing is computed here.
//   - the month's name between the previous and the next, the Hijri months it spans, the place and the method;
//   - the table: the day's number over its weekday (Friday in the text gold), the Hijri day (the first of a month named, in
//     the text gold), and the six times without «ص/م», the column saying which (times-format.ts); today's row on the light
//     surface with a gold line at its start; the columns' names held at the top while the days pass under them, since the
//     month opens on today; a language whose heads are longer than the screen moves the table sideways, its days staying in
//     place;
//   - «شارك الجدول» in the head, wherever the page offers it.
import { useEffect, useRef, useState } from 'react'
import { langMeta, useI18n } from '../../i18n'
import { gregorianText, hijriWritten, num } from '../../v2/daily/format'
import type { MonthView } from '../../v2/daily/month/MonthPage'
import { civilNoon, type MonthRow } from '../../v2/daily/month/month-model'
import { MONTH } from '../../v2/daily/month/strings-month'
import { RAMADAN } from '../../v2/daily/ramadan/strings-ramadan'
import { Privacy } from '../../v2/daily/Screen'
import { TODAY } from '../../v2/daily/strings-today'
import { bareTime } from '../../v2/polish/times/times-format'
import { InkButton, InkDivider, InkIconButton, InkPage } from '../kit'
import { TIMES_FRAMES } from './frames'
import './times-ink.css'

const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

const Arrow = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
)
const RIGHT = 'M9 5l7 7-7 7'
const LEFT = 'M15 5l-7 7 7 7'

export default function MonthInk({ v }: { v: MonthView }) {
  const { lang } = useI18n()
  const M = MONTH[lang]
  const s = TODAY[lang]
  const R = RAMADAN[lang]
  const rtl = langMeta(lang).dir === 'rtl'
  const ready = !!v.rows
  const todayRef = useRef<HTMLTableRowElement>(null)
  // today's row in view once, when the month opens on it (as MonthPage.tsx: by its day's cell, which stays in place)
  useEffect(() => {
    if (v.shift === 0) todayRef.current?.querySelector('th')?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' })
  }, [ready])
  // the days' column held in place only where the table is wider than the screen; and the columns' names, once their row
  // has passed under the head, held at the top as wide as the table has them (null: their row is in view)
  const box = useRef<HTMLDivElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)
  const [cols, setCols] = useState<string | null>(null)
  useEffect(() => {
    const el = box.current
    const page = el?.closest('.ik-scroll')
    const head = el?.querySelector('thead tr')
    if (!el || !page || !head) return
    const look = () => {
      setWide(el.scrollWidth > el.clientWidth + 1)
      const past = head.getBoundingClientRect().bottom < page.getBoundingClientRect().top + 6
      setCols(past ? [...head.children].map((c) => c.getBoundingClientRect().width.toFixed(2)).join(' ') : null)
    }
    const side = () => {
      if (pin.current) pin.current.scrollLeft = el.scrollLeft
    }
    look()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : null
    ro?.observe(el)
    if (el.firstElementChild) ro?.observe(el.firstElementChild)
    page.addEventListener('scroll', look, { passive: true })
    el.addEventListener('scroll', side, { passive: true })
    return () => {
      ro?.disconnect()
      page.removeEventListener('scroll', look)
      el.removeEventListener('scroll', side)
    }
  }, [ready])
  useEffect(() => {
    if (pin.current && box.current) pin.current.scrollLeft = box.current.scrollLeft
  }, [cols])
  const heads = [R.colDay, M.colHijri, ...SIX.map((k) => s.prayers[k])]
  const weekday = (r: MonthRow) => gregorianText(civilNoon(r.day), lang, { weekday: 'short' }, 'UTC')
  const hijriCell = (r: MonthRow) => {
    if (!r.hijri) return null
    const at = v.hijriAt(r)
    return r.hijri.day === 1 ? <span className="mi-first">{hijriWritten(at, lang, { day: 'numeric', month: lang === 'ar' ? 'long' : 'short' }, 'UTC')}</span> : hijriWritten(at, lang, { day: 'numeric' }, 'UTC')
  }
  return (
    <InkPage
      title={M.title}
      testId="month-ink"
      className="ti mi"
      frames={TIMES_FRAMES}
      pinned={
        cols && (
          <div ref={pin} className="mi-pin" data-wide={wide ? '' : undefined} aria-hidden="true" data-testid="month-pin">
            <div className="mi-pin-row">
              {cols.split(' ').map((w, i) => (
                <span key={i} style={{ width: `${w}px` }}>
                  {heads[i]}
                </span>
              ))}
            </div>
          </div>
        )
      }
      end={
        v.share && (
          <InkIconButton label={M.share} onClick={v.share} testId="month-share">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5" />
              <path d="M5 12.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6.5" />
            </svg>
          </InkIconButton>
        )
      }
    >
      <InkDivider />
      <div className="mi-nav" data-testid="month-head">
        {/* the previous month at the start side: the arrow points back, the way the reading came */}
        <InkIconButton label={M.prev} onClick={() => v.setShift(v.shift - 1)} testId="month-prev">
          <Arrow d={rtl ? RIGHT : LEFT} />
        </InkIconButton>
        <h2 className="mi-title">{v.title}</h2>
        <InkIconButton label={M.next} onClick={() => v.setShift(v.shift + 1)} testId="month-next">
          <Arrow d={rtl ? LEFT : RIGHT} />
        </InkIconButton>
      </div>
      <div className="mi-sub">
        {v.hijriTitle && <p data-testid="month-hijri">{v.hijriTitle}</p>}
        <p>{v.placeLine}</p>
      </div>
      {v.shift !== 0 && (
        <InkButton kind="line" className="mi-this" onClick={() => v.setShift(0)} testId="month-this">
          {M.thisMonth}
        </InkButton>
      )}
      {!v.hasPlace || !v.rows ? (
        <div className="ti-none">
          <p>{s.setCity}</p>
          <InkButton onClick={v.openPlace}>{s.placeTitle}</InkButton>
        </div>
      ) : (
        <div ref={box} className="mi-scroll" data-wide={wide ? '' : undefined} tabIndex={wide ? 0 : undefined} role="region" aria-label={v.title}>
          <table className="mi-table" data-testid="month-table">
            <thead>
              <tr>
                {heads.map((x, i) => (
                  <th scope="col" key={i}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.rows.map((r) => {
                const on = v.isToday(r)
                return (
                  <tr key={r.day.d} ref={on ? todayRef : undefined} className={on ? 'is-today' : undefined} aria-current={on ? 'date' : undefined} data-day={r.day.d}>
                    <th scope="row">
                      <b>{num(r.day.d, lang)}</b>
                      <i className={r.weekday === 5 ? 'is-friday' : undefined}>{weekday(r)}</i>
                    </th>
                    <td className="mi-hijri">{hijriCell(r)}</td>
                    {SIX.map((k) => (
                      <td key={k} data-k={k}>
                        {bareTime(r[k], lang, v.tz)}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {v.rows && <p className="ti-note">{R.tableNote}</p>}
      <Privacy>{s.privacyTimes}</Privacy>
      {v.sheets}
    </InkPage>
  )
}
