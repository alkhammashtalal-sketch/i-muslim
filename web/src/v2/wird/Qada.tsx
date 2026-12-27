// The fasts to make up in «أهدافي» (add-on 0072-add154 §١; boards A4 and A7): in Ramadan, «أفطرت اليوم؟» with the
// four reasons that allow not fasting with a make-up (travel, illness, menstruation, postnatal bleeding), each adding
// the day to «قضاء الصيام», and the source as an ayah in the reader (Al-Baqarah 184); the count kept by the user, with
// one more, one less and «صمت اليوم قضاءً». No fatwa text. The count goes to the user's own iCloud; the reason stays
// on this device, for that day.
import { markMade } from '../../native/my-calendar'
import { useToday } from '../daily/use-today'
import { useI18n } from '../../i18n'
import { navigate, quranPath } from '../../quran/route'
import { fill, num } from '../daily/format'
import { hijriOf } from '../daily/ramadan/ramadan-model'
import { useHijriOffset } from '../daily/hijri-offset'
import { lastServerHijri } from '../daily/store'
import { announcedHijri, NO_EID_DAYS, occasionOn, type EidDays } from '../../occasions/engine'
import { useEids } from '../../occasions/eid-store'
import { useOccasions } from '../../occasions/occasion-store'
import { adjustOwed, FAST_REASONS, fastNotToday, madeUp, qadaLeft, type FastReason } from './model'
import { qadaStore, todayStore } from './stores'
import { WIRD, type WirdStrings } from './strings'
import './wird.css'

const reasonName = (r: FastReason, W: WirdStrings) => (r === 'travel' ? W.rTravel : r === 'ill' ? W.rIll : r === 'hayd' ? W.rHayd : W.rNifas)

/** Today's Hijri date on this device (after the user's and the global offset). */
export function useHijriToday() {
  const offset = useHijriOffset()
  const d = new Date()
  return hijriOf({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }, offset)
}

/** Today a day of Ramadan for its cards (ramadan-rest-1221): by the date after both offsets (the server's announcement),
 *  and only while the occasions engine has «ramadan» on (occasions/engine.ts occasionOn, the server's kill switch in the
 *  file the device kept). Never a fixed date. */
export const ramadanToday = (h: { month: number; day?: number } | null, eids: EidDays = NO_EID_DAYS): boolean => {
  const d = new Date()
  // on the day of an Eid announced, and after it, no Ramadan whatever the offsets say (occasions/engine.ts)
  const x = announcedHijri({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }, h && { day: 1, ...h }, eids)
  return !!x && x.month === 9 && occasionOn('ramadan', lastServerHijri().occasions)
}
/** ramadanToday, again whenever the occasions engine's state changes in the session (occasion-store.ts: the server's
 *  answer read at a return or a screen change, the kill switch among it), not only at the next render. */
function useRamadanToday(h: { month: number } | null): boolean {
  useOccasions()
  return ramadanToday(h, useEids())
}

/** «اليوم في رمضان · أفطرت اليوم؟» (A7), in Ramadan only. */
export function RamadanFastCard() {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const h = useHijriToday()
  const ts = todayStore.use()
  const q = qadaStore.use()
  const inRamadan = useRamadanToday(h)
  const today = useToday()
  if (!h || !inRamadan) return null
  const chosen = ts.fast?.day === today ? ts.fast.reason : null
  const pick = (r: FastReason) => {
    const out = fastNotToday(q, ts, today, r, h.year)
    qadaStore.set(out.qada)
    todayStore.set(out.state)
  }
  return (
    <section className="dt-card wd-card wd-ramadan" aria-labelledby="wd-rmd" data-testid="ramadan-fast">
      <div className="wd-head">
        <h2 id="wd-rmd">{W.ramadanToday}</h2>
        {chosen && <span className="dt-row-sub">{W.addedToday}</span>}
      </div>
      <p className="wd-q">{W.notFasting}</p>
      <p className="dt-row-sub">{W.notFastingHint}</p>
      <div className="dt-chips wd-chips">
        {FAST_REASONS.map((r) => (
          <button key={r} type="button" className="dt-chip wd-chip" aria-pressed={chosen === r} onClick={() => pick(r)} data-testid={`fast-${r}`}>
            {reasonName(r, W)}
          </button>
        ))}
      </div>
      <a
        className="wd-src"
        href={quranPath(2, 184)}
        onClick={(e) => {
          e.preventDefault()
          navigate(quranPath(2, 184))
        }}
        data-testid="src-baqarah-184"
      >
        <b>{W.source}</b>
        <span>{W.ayahSource}</span>
      </a>
      <p className="dt-note">{W.reasonPrivate}</p>
    </section>
  )
}

/** «قضاء الصيام» (A4): shown when something is recorded, in Ramadan, or once the user added it. */
export function QadaCard({ force = false }: { force?: boolean }) {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const q = qadaStore.use()
  const ts = todayStore.use()
  const h = useHijriToday()
  const inRamadan = useRamadanToday(h)
  const today = useToday()
  if (!force && !q.owed && !q.shown && !inRamadan) return null
  const left = qadaLeft(q)
  const madeToday = ts.made === today
  return (
    <section className="dt-card wd-card" aria-labelledby="wd-qada" data-testid="qada">
      <div className="wd-head">
        <h2 id="wd-qada">{W.qadaTitle}</h2>
        <span className="dt-row-sub">{W.youKeep}</span>
      </div>
      <div className="wd-qada-row">
        <div className="wd-tx">
          <span className="wd-big" aria-live="polite" data-testid="qada-left">
            {left || madeToday ? fill(W.qadaLeft, { n: num(left, lang) }) : W.qadaNone}
          </span>
          {q.owed > 0 && <span className="wd-t2">{q.year ? fill(W.qadaFrom, { year: num(q.year, lang), n: num(q.owed, lang) }) : fill(W.qadaOf, { n: num(q.owed, lang) })}</span>}
        </div>
        <div className="wd-step">
          <button type="button" className="wd-round" aria-label={W.oneLess} disabled={left === 0} onClick={() => qadaStore.set(adjustOwed(q, -1))} data-testid="qada-less">
            −
          </button>
          <button type="button" className="wd-round" aria-label={W.oneMore} onClick={() => qadaStore.set({ ...adjustOwed(q, 1), shown: true })} data-testid="qada-more">
            +
          </button>
        </div>
      </div>
      {(left > 0 || madeToday) && (
        <button
          type="button"
          className="dt-btn dt-btn-primary dt-btn-wide"
          aria-pressed={madeToday}
          onClick={() => {
            if (madeToday) {
              qadaStore.set(madeUp(q, true))
              const { made: _, ...rest } = ts
              todayStore.set(rest)
              if (import.meta.env.VITE_POLISH_CALENDAR === 'on') markMade(today, false)
            } else {
              qadaStore.set(madeUp(q))
              todayStore.set({ ...ts, made: today })
              if (import.meta.env.VITE_POLISH_CALENDAR === 'on') markMade(today, true)
            }
          }}
          data-testid="qada-made"
        >
          {madeToday ? W.fastedDone : W.fastedToday}
        </button>
      )}
      <p className="dt-note">{W.qadaNote}</p>
    </section>
  )
}
