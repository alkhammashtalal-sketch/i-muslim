// «رمضان» in the premium design (relay/w1/topics/times-premium.md B12 item 4; the board's final-4-ramadan), read only in a
// build with VITE_POLISH_TIMES=on. It draws the Ramadan page's own state, rows, countdown and words (RamadanPage.tsx
// RamadanView; ramadan-model.ts monthTable with Umm al-Qura's Ramadan Isha, as it is); nothing is computed here.
//   - the countdown card with the night painting (t_night.webp: the approved t_night.png, 568 KB, at 108 KB, the same to the eye): before Ramadan the days left, its number
//     large, in the page's own sentence («يبقى على رمضان {d}»); in Ramadan the page's own day, countdown and Lock Screen;
//   - the Supreme Court's line, as it is;
//   - the switch «السحور والإفطار / كل المواقيت»: by default the day, the date, the end of suhoor (Fajr), iftar
//     (Maghrib, marked) and Isha; then the page's whole table with the fast's length;
//   - the fasting adhkar and Ibn Baz's fatwa 11916, the page's own components, unchanged.
import { lazy, Suspense, useEffect, useState } from 'react'
import { langMeta, useI18n } from '../../../i18n'
import { orNothing } from '../../../lazy-screens'
import { clockText, fill, gregorianText, num, timeOf } from '../../daily/format'
import { daysText } from '../../daily/ramadan/days-text'
import { hoursMinutes } from '../../daily/ramadan/ramadan-model'
import { dateLong, Fatwa11916, numLocale, TodayInRamadan, type RamadanView } from '../../daily/ramadan/RamadanPage'
import { RamadanParts } from '../../daily/ramadan/parts/RamadanParts'
import { useNarrow } from '../../daily/ramadan/narrow'
import { SendTimetable } from '../../daily/ramadan/SendTimetable'
import { RAMADAN } from '../../daily/ramadan/strings-ramadan'
import { TODAY } from '../../daily/strings-today'
import { courtLine } from '../../daily/court-line'
import { PremiumPage } from '../empty/PremiumPage'
import { TIMES_PREMIUM } from './strings-times-premium'
import { useTpInk } from './use-tp-ink'
import night from './art/t_night.webp'
import '../../daily/ramadan/ramadan.css'
import './times-premium.css'

// islamic-art-1224.md: the page as it is, and the two lanterns alone, in a build with VITE_OCC_LANTERNS=on only
const Lanterns = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(orNothing(() => import('../../occasions-art/PremiumLanterns'))) : null

const civilNoon = (d: { y: number; m: number; d: number }) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))

/** A sentence of the page with its number large: the words before it, the number, the words after it (the plural's
 *  noun). Where the number is not written in it (Arabic «يوم واحد», «يومان») the sentence as it is. */
function bigNumber(sentence: string, n: number, lang: ReturnType<typeof useI18n>['lang']) {
  const digits = num(n, lang)
  const i = sentence.indexOf(digits)
  if (i < 0) return { before: '', big: null, after: sentence }
  return { before: sentence.slice(0, i).trim(), big: digits, after: sentence.slice(i + digits.length).trim() }
}

export default function RamadanPremium({ v }: { v: RamadanView }) {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const P = TIMES_PREMIUM[lang]
  const ink = useTpInk()
  const [all, setAll] = useState(false)
  const [fadeKey, setFadeKey] = useState(0)
  const state = v.state
  const y = state ? num(state.ramadan.year, lang) : ''
  const [table, narrow] = useNarrow(!all && !!v.rows, lang)
  // the page's own times with «ص/م» (the spec drops them in the month's table only), but in the narrow table
  const t = (d: Date) => (narrow ? clockText : timeOf)(d, lang, v.tz)
  // a row's hours on one line: the iftar's is set in the middle of its box by its ink (frames.ts, the box's paddings), and the
  // others go with it
  const hour = (d: string) => <span className="tp-h">{d}</span>
  useEffect(() => {
    const box = table.current
    const first = box?.querySelector<HTMLElement>('.tp-rf > span')
    if (!box || !first) return
    const go = () => {
      const cs = getComputedStyle(first)
      box.style.setProperty('--tp-row', `${(parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / 2}px`)
    }
    go()
    const mo = new MutationObserver(go)
    mo.observe(first, { attributes: true, attributeFilter: ['style'] })
    return () => mo.disconnect()
  }, [table, fadeKey, narrow, lang, !v.rows]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (on: boolean) => {
    if (on === all) return
    setAll(on)
    setFadeKey((k) => k + 1)
  }
  const isToday = (d: { y: number; m: number; d: number }) => d.y === v.today.y && d.m === v.today.m && d.d === v.today.d
  const weekday = (d: { y: number; m: number; d: number }) => gregorianText(civilNoon(d), lang, { weekday: 'short' }, 'UTC')
  const dateOf = (d: { y: number; m: number; d: number }) => gregorianText(civilNoon(d), lang, { day: 'numeric', month: 'short' }, 'UTC')

  return (
    <PremiumPage title={R.title} testId="ramadan-premium">
      <div ref={ink} className="tp" data-testid="tp-root">
        {!state ? (
          <section className="tp-card tp-pad">
            <p className="tp-lead">{R.noCalendar}</p>
          </section>
        ) : (
          <>
            <section className="tp-rhero" data-testid="ramadan-head" data-phase={state.phase}>
              <img className="tp-rart" src={night} alt="" aria-hidden="true" />
              <div className="tp-rtx">
                <p className="tp-rk">{fill(R.yearTitle, { y })}</p>
                {state.phase === 'ramadan' ? (
                  <TodayInRamadan state={state} countdown={v.countdown} now={v.now} lang={lang} tz={v.tz} placeName={v.placeName} rowFast={v.rows?.[(state.dayN ?? 1) - 1]?.fastMs ?? null} />
                ) : state.phase === 'off' ? null : (
                  <Until n={state.daysLeft ?? 0} />
                )}
                {state.phase !== 'ramadan' && state.phase !== 'off' && <p className="tp-rfirst">{fill(R.firstDay, { date: dateLong(state.ramadan.days[0], lang) })}</p>}
              </div>
              {import.meta.env.VITE_OCC_LANTERNS === 'on' && Lanterns && (
                <Suspense fallback={null}>
                  <Lanterns />
                </Suspense>
              )}
            </section>
            <p className="tp-court" data-testid="ramadan-court">
              {courtLine(lang, v.tz)}
            </p>

            {/* «عند الإفطار», «منبّه السحور» beside «أذكار الصيام», and «ختمة رمضان» (Ramadan 1.4.0): the page's own sections */}
            <RamadanParts input={v.parts} skin="premium" toAdhkar={v.toAdhkar} />

            {!v.hasPlace ? (
              <section className="tp-card tp-pad">
                <p className="tp-lead">{s.setCity}</p>
                <button type="button" className="tp-btn" onClick={v.openPlace}>
                  {s.placeTitle}
                </button>
              </section>
            ) : (
              v.rows && (
                <>
                  <div className="tp-seg" role="group" aria-label={R.tableTitle} data-on={all ? '1' : '0'}>
                    <button type="button" aria-pressed={!all} onClick={() => pick(false)} data-testid="ramadan-view-suhoor">
                      {P.suhoorIftar}
                    </button>
                    <button type="button" aria-pressed={all} onClick={() => pick(true)} data-testid="ramadan-view-all">
                      {P.allTimes}
                    </button>
                  </div>
                  <p className="tp-rnote">
                    {v.placeName ? `${v.placeName} · ` : ''}
                    {v.methodLine}
                  </p>
                  <section className="tp-card" aria-labelledby="tp-rm-h">
                    <h2 id="tp-rm-h" className="sr-only">
                      {R.tableTitle}
                    </h2>
                    <div key={fadeKey} ref={table} className={`tp-scroll${fadeKey ? ' tp-fade' : ''}`} tabIndex={0} role="region" aria-labelledby="tp-rm-h">
                      <table className="tp-table" data-testid="ramadan-table" data-view={all ? 'all' : 'suhoor'}>
                        <thead>
                          <tr>
                            <th scope="col">{R.colDay}</th>
                            {!narrow && (
                              <th scope="col" className="tp-dd">
                                {R.colDate}
                              </th>
                            )}
                            {all ? (
                              <>
                                <th scope="col">
                                  {s.prayers.fajr}
                                  <i>{R.fajrSub}</i>
                                </th>
                                <th scope="col">{s.prayers.sunrise}</th>
                                <th scope="col">{s.prayers.dhuhr}</th>
                                <th scope="col">{s.prayers.asr}</th>
                                <th scope="col">
                                  {s.prayers.maghrib}
                                  <i>{s.iftar}</i>
                                </th>
                                <th scope="col">{s.prayers.isha}</th>
                                <th scope="col">{R.colFast}</th>
                              </>
                            ) : (
                              <>
                                <th scope="col">
                                  {R.fajrSub}
                                  <i>{s.prayers.fajr}</i>
                                </th>
                                <th scope="col">
                                  {s.iftar}
                                  <i>{s.prayers.maghrib}</i>
                                </th>
                                <th scope="col">{s.prayers.isha}</th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {v.rows.map((r) => {
                            const on = isToday(r.day)
                            const friday = civilNoon(r.day).getUTCDay() === 5
                            return (
                              <tr key={r.n} className={`${on ? 'is-today' : ''}${friday ? ' is-friday' : ''}`.trim() || undefined} aria-current={on ? 'date' : undefined} data-n={r.n}>
                                <th scope="row">
                                  <span className="tp-rn">{num(r.n, lang)}</span>
                                  {/* where the table is wider than the phone: the date under the day (narrow.ts) */}
                                  {narrow && <span className="rm-under">{dateOf(r.day)}</span>}
                                </th>
                                {!narrow && (
                                  <td className="tp-dd">
                                    <b>{weekday(r.day)}</b>
                                    <i>{dateOf(r.day)}</i>
                                  </td>
                                )}
                                {all ? (
                                  <>
                                    <td className="tp-rs" data-k="fajr">{hour(t(r.fajr))}</td>
                                    <td data-k="sunrise">{hour(t(r.sunrise))}</td>
                                    <td data-k="dhuhr">{hour(t(r.dhuhr))}</td>
                                    <td data-k="asr">{hour(t(r.asr))}</td>
                                    <td className="tp-rf" data-k="maghrib">
                                      <span>{t(r.maghrib)}</span>
                                    </td>
                                    <td data-k="isha">{hour(t(r.isha))}</td>
                                    <td dir="ltr" data-k="fast">
                                      {hour(hoursMinutes(r.fastMs, numLocale(lang)))}
                                    </td>
                                  </>
                                ) : (
                                  <>
                                    <td className="tp-rs" data-k="fajr">{hour(t(r.fajr))}</td>
                                    <td className="tp-rf" data-k="maghrib">
                                      <span>{t(r.maghrib)}</span>
                                    </td>
                                    <td className="tp-ri" data-k="isha">{hour(t(r.isha))}</td>
                                  </>
                                )}
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                  <p className="tp-rnote">{R.tableNote}</p>
                  <p className="tp-rsend">
                    <SendTimetable rows={v.rows} year={state.ramadan.year} placeLine={`${v.placeName ? `${v.placeName} · ` : ''}${v.methodLine}`} lang={lang} tz={v.tz} className="tp-btn" />
                  </p>
                </>
              )
            )}

            <div className="tp-fatwa">
              <Fatwa11916 lang={lang} />
            </div>
          </>
        )}
      </div>
      {v.sheets}
    </PremiumPage>
  )
}

/** The days left, the number large, in the page's own sentence («يبقى على رمضان {d}» with «{n} يومًا»). */
function Until({ n }: { n: number }) {
  const { lang } = useI18n()
  const R = RAMADAN[lang]
  const sentence = fill(R.untilRamadan, { d: daysText(n, lang) })
  const { before, big, after } = bigNumber(sentence, n, lang)
  const rtl = langMeta(lang).dir === 'rtl'
  return (
    <div data-testid="ramadan-until" aria-label={sentence} role="text">
      {before && (
        <p className="tp-rlead" aria-hidden="true">
          {before}
        </p>
      )}
      {big && (
        <p className="tp-rbig" aria-hidden="true" dir={rtl ? 'rtl' : 'ltr'}>
          {big}
        </p>
      )}
      {after && (
        <p className="tp-rlab" aria-hidden="true">
          {after}
        </p>
      )}
    </div>
  )
}
