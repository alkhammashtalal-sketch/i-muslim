// «حالي اليوم» in «صليت» (add-on 0072-add154 §١; boards A4, A5): the row that names the day's state, and its sheet.
// Four states, no general «day of excuse»: at home; travelling (the prayers marked shortened or combined); ill (as I
// was able); menstruation or postnatal bleeding (nothing counts against the user). No fatwa text: each state's
// «المصدر» opens its hadith in the app. On this device only (./model.ts).
import { useId } from 'react'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { navigate, hadithPath } from '../../quran/route'
import { fill } from '../daily/format'
import { IcChevron } from '../daily/icons'
import { sahihLine } from './sahih'
import { STATES, STATE_SOURCE, type DayState, type How } from './model'
import { SOURCES } from './state-sources'
import { WIRD, type WirdStrings } from './strings'
import './wird.css'

const Ic = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
)
/** The states' drawings (no figures): a sun for home, a plane, a heart, a drop. */
export const StateIcon = ({ s }: { s: DayState }) =>
  s === 'home' ? (
    <Ic d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  ) : s === 'travel' ? (
    <Ic d="M2.5 13.5 21 7.5c.9-.3 1.5.8.8 1.4l-5.3 4.3-1 6.3-2.3 1-1.3-5.6-4.6 1.6-.4 2.5-1.6.6-.9-3.1L2 15.4Z" />
  ) : s === 'ill' ? (
    <Ic d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.2 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" />
  ) : (
    <Ic d="M12 3.5s-6 6.6-6 10.8a6 6 0 0 0 12 0C18 10.1 12 3.5 12 3.5Z" />
  )

export const stateName = (s: DayState, W: WirdStrings) => (s === 'home' ? W.stHome : s === 'travel' ? W.stTravel : s === 'ill' ? W.stIll : W.stHayd)
const stateSub = (s: DayState, W: WirdStrings) => (s === 'home' ? W.stHomeSub : s === 'travel' ? W.stTravelSub : s === 'ill' ? W.stIllSub : W.stHaydSub)

/** The row under «صليت»'s title: «حالي اليوم: مسافر · تغيّره متى شئت». */
export function StateRow({ state, onOpen }: { state: DayState; onOpen: () => void }) {
  const { lang } = useI18n()
  const W = WIRD[lang]
  return (
    <button type="button" className="wd-state-row" onClick={onOpen} aria-haspopup="dialog" data-testid="today-state">
      <span className={`wd-seal is-${state}`}>
        <StateIcon s={state} />
      </span>
      <span className="wd-tx">
        <span className="wd-t1">{fill(W.todayState, { state: stateName(state, W) })}</span>
        <span className="wd-t2">{W.changeAny}</span>
      </span>
      <IcChevron />
    </button>
  )
}

/** Travel: «صليتها: قصرًا · جمعًا», each a toggle for the day. */
export function HowChips({ how, onToggle }: { how: How[]; onToggle: (h: How) => void }) {
  const { lang } = useI18n()
  const W = WIRD[lang]
  return (
    <div className="wd-how" role="group" aria-label={W.prayedThem}>
      <span className="wd-how-l">{W.prayedThem}</span>
      {(['qasr', 'jam'] as How[]).map((h) => (
        <button key={h} type="button" className="dt-chip wd-chip" aria-pressed={how.includes(h)} onClick={() => onToggle(h)} data-testid={`how-${h}`}>
          {h === 'qasr' ? W.shortened : W.combined}
        </button>
      ))}
    </div>
  )
}

/** A state's «المصدر»: its hadith in the app, with its attribution and numbers as our data has them. */
export function SourceLink({ k, testId }: { k: 'travel' | 'ill' | 'hayd'; testId?: string }) {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const s = SOURCES[k]
  const line = [s.attribution, sahihLine(s, lang)].filter(Boolean).join(' · ')
  return (
    <a
      className="wd-src"
      href={hadithPath(s.id)}
      data-testid={testId}
      data-hadith={s.id}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        navigate(hadithPath(s.id))
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
      </svg>
      <b>{W.source}</b>
      <span lang="ar" dir="rtl">
        {line}
      </span>
    </a>
  )
}

export function StateSheet({ open, onClose, state, keep, onState, onKeep }: { open: boolean; onClose: () => void; state: DayState; keep: boolean; onState: (s: DayState) => void; onKeep: (k: boolean) => void }) {
  const { lang } = useI18n()
  const W = WIRD[lang]
  const keepId = useId()
  return (
    <Sheet open={open} onClose={onClose} title={W.stateTitle}>
      <div className="wd-sheet" data-testid="state-sheet">
        <div className="wd-list" role="radiogroup" aria-label={W.stateTitle}>
          {STATES.map((s) => (
            <div key={s} className="wd-state-opt">
              <button type="button" role="radio" aria-checked={state === s} className="wd-opt" onClick={() => onState(s)} data-testid={`state-${s}`}>
                <span className={`wd-seal is-${s}`}>
                  <StateIcon s={s} />
                </span>
                <span className="wd-tx">
                  <span className="wd-t1">{stateName(s, W)}</span>
                  <span className="wd-t2">{stateSub(s, W)}</span>
                </span>
                <span className="wd-tick" aria-hidden="true">
                  {state === s ? '✓' : ''}
                </span>
              </button>
              {s !== 'home' && <SourceLink k={STATE_SOURCE[s]} testId={`src-${s}`} />}
            </div>
          ))}
        </div>
        <div className="wd-switch-row">
          <span className="wd-tx" id={keepId}>
            <span className="wd-t1">{W.untilChange}</span>
            <span className="wd-t2">{W.untilChangeSub}</span>
          </span>
          <button type="button" role="switch" className="wd-switch" aria-checked={keep} aria-labelledby={keepId} onClick={() => onKeep(!keep)} />
        </div>
        <button type="button" className="dt-btn dt-btn-primary dt-btn-wide" onClick={onClose}>
          {W.done}
        </button>
        <p className="dt-note">{W.stateNote}</p>
      </div>
    </Sheet>
  )
}
