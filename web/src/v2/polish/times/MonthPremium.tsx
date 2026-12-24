// «جدول مواقيت الشهر» in the premium design (relay/w1/topics/times-premium.md B12 item 3; the board's final-3-month),
// read only in a build with VITE_POLISH_TIMES=on. It draws the month page's own rows (MonthPage.tsx MonthView, from
// month-model.ts monthRows: the times screen's engine and settings) and words; nothing is computed here.
//   - the header's title is the civil month («ديسمبر ٢٠٢٦»); under it the Hijri months it spans, the place and the method,
//     between the previous and next months' round buttons;
//   - the table: the day (its weekday and number), the Hijri day, and the six times; today's row in lapis, Friday's
//     weekday in its own blue, the first of a Hijri month in a gold badge with the month's name;
//   - the times are the page's own (format.ts timeOf) with «ص/م» left out, the column saying which (times-format.ts);
//     the text 13.5, never under 13.
import { useEffect, useRef } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { gregorianText, hijriWritten, num } from '../../daily/format'
import type { MonthView } from '../../daily/month/MonthPage'
import { civilNoon, type MonthRow } from '../../daily/month/month-model'
import { MONTH } from '../../daily/month/strings-month'
import { RAMADAN } from '../../daily/ramadan/strings-ramadan'
import { Privacy } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { PremiumPage } from '../empty/PremiumPage'
import { useTpInk } from './use-tp-ink'
import { bareTime } from './times-format'
import './times-premium.css'

const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

export const Chevron = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={back ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
  </svg>
)

/** The share glyph: a tray with an arrow leaving it (the month table's image goes to the phone's share sheet). */
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />
  </svg>
)

export default function MonthPremium({ v }: { v: MonthView }) {
  const { lang } = useI18n()
  const M = MONTH[lang]
  const s = TODAY[lang]
  const R = RAMADAN[lang]
  const rtl = langMeta(lang).dir === 'rtl'
  const ink = useTpInk()
  const todayRef = useRef<HTMLTableRowElement>(null)
  // today's row in view once, when the month opens on it (as MonthPage.tsx)
  useEffect(() => {
    if (v.shift === 0) todayRef.current?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' })
  }, [!!v.rows])
  const weekday = (r: MonthRow) => gregorianText(civilNoon(r.day), lang, { weekday: 'short' }, 'UTC')
  const hijriCell = (r: MonthRow) => {
    if (!r.hijri) return null
    const at = v.hijriAt(r)
    if (r.hijri.day === 1)
      return (
        <span className="tp-hs" data-testid="tp-hijri-start">
          {hijriWritten(at, lang, { day: 'numeric', month: lang === 'ar' ? 'long' : 'short' }, 'UTC')}
        </span>
      )
    return hijriWritten(at, lang, { day: 'numeric' }, 'UTC')
  }
  return (
    <PremiumPage title={v.title} testId="month-premium">
      <div ref={ink} className="tp" data-testid="tp-root">
        {v.share && (
          <div className="tp-mnav-tools">
            <button type="button" className="tp-arrow tp-share" onClick={v.share} aria-label={M.share} title={M.share} data-testid="month-share">
              <ShareIcon />
            </button>
          </div>
        )}
        <div className="tp-mnav" data-testid="month-head">
          {/* the previous month at the start side: the chevron points back, the way the reading came */}
          <button type="button" className="tp-arrow" onClick={() => v.setShift(v.shift - 1)} aria-label={M.prev} data-testid="month-prev">
            <Chevron back={rtl} />
          </button>
          <div className="tp-mnav-titles">
            <h2 className="tp-mnav-title" data-testid="month-hijri">
              {v.hijriTitle || v.title}
            </h2>
            <p className="tp-mnav-sub">{v.placeLine}</p>
          </div>
          <button type="button" className="tp-arrow" onClick={() => v.setShift(v.shift + 1)} aria-label={M.next} data-testid="month-next">
            <Chevron back={!rtl} />
          </button>
        </div>
        {v.shift !== 0 && (
          <button type="button" className="tp-this" onClick={() => v.setShift(0)} data-testid="month-this">
            {M.thisMonth}
          </button>
        )}

        {!v.hasPlace || !v.rows ? (
          <section className="tp-card tp-pad">
            <p className="tp-lead">{s.setCity}</p>
            <button type="button" className="tp-btn" onClick={v.openPlace}>
              {s.placeTitle}
            </button>
          </section>
        ) : (
          <section className="tp-card" aria-labelledby="tp-month-h">
            <h2 id="tp-month-h" className="sr-only">
              {v.title}
            </h2>
            <div className="tp-scroll" tabIndex={0} role="region" aria-labelledby="tp-month-h">
              <table className="tp-table" data-testid="month-table">
                <thead>
                  <tr>
                    <th scope="col" className="tp-dd">
                      {R.colDay}
                    </th>
                    <th scope="col">{M.colHijri}</th>
                    {SIX.map((k) => (
                      <th scope="col" key={k}>
                        {s.prayers[k]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {v.rows.map((r) => {
                    const on = v.isToday(r)
                    return (
                      <tr
                        key={r.day.d}
                        ref={on ? todayRef : undefined}
                        className={`${on ? 'is-today' : ''}${r.weekday === 5 ? ' is-friday' : ''}`.trim() || undefined}
                        aria-current={on ? 'date' : undefined}
                        data-day={r.day.d}
                      >
                        <th scope="row" className="tp-dd">
                          <b>{weekday(r)}</b>
                          <i>{num(r.day.d, lang)}</i>
                        </th>
                        <td className="tp-hh">{hijriCell(r)}</td>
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
          </section>
        )}
        {v.rows && <p className="tp-rnote">{R.tableNote}</p>}
        <Privacy>{s.privacyTimes}</Privacy>
      </div>
      {v.sheets}
    </PremiumPage>
  )
}
