// «ضبط التاريخ الهجري» in one place (Ramadan 1.4.0; r140/spec.md §5): the sheet's choices, drawn by the calendar and by
// the settings' row alike, over the one store (`muslim.hijri.offset.v1`, store.ts saveHijriOffset, which tells the widgets
// and the alerts, so the suhoor's days move with it) and the one model (hijri-adjust.ts). The row says today's Hijri date
// after both offsets, what the adjustment applies to, and the general one after the Supreme Court's announcement when
// there is one, which is read only.
import { useEffect, useState } from 'react'
import type { Lang } from '../../../../shared/api'
import { IconChevronEnd } from '../answer/icons'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { isNative } from '../../native/platform'
import { useEids } from '../../occasions/eid-store'
import { courtLine } from './court-line'
import { fill, hijriWritten, num } from './format'
import { appliesTo, hijriRow, offsetChoices } from './hijri-adjust'
import { RAMADAN_PARTS } from './ramadan/parts/strings'
import { lastServerHijri, loadGlobalOffset, loadHijriOffset, saveHijriOffset } from './store'
import { TODAY } from './strings-today'
import './today.css'

/** «ضبط التاريخ»'s body: the user's offset now and its three choices (−1, none, +1, within ±2). */
export function OffsetChoices({ userOffset, set }: { userOffset: number; set: (v: number) => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const label = { minus: s.minusDay, reset: s.resetOffset, plus: s.plusDay }
  return (
    <>
      <p className="dt-body">{fill(s.offsetNow, { n: num(userOffset, lang) })}</p>
      <div className="dt-chips">
        {offsetChoices(userOffset).map((c) => (
          <button
            key={c.key}
            type="button"
            className="dt-chip"
            disabled={c.disabled}
            aria-pressed={c.pressed}
            onClick={() => {
              set(c.value)
              saveHijriOffset(c.value)
            }}
            data-testid={`hijri-${c.key}`}
          >
            {label[c.key]}
          </button>
        ))}
      </div>
    </>
  )
}

/** The settings' row, opening the same sheet as the calendar's button. */
export default function HijriSettings({ lang }: { lang: Lang }) {
  const P = RAMADAN_PARTS[lang]
  const s = TODAY[lang]
  const [user, setUser] = useState(loadHijriOffset)
  const [global, setGlobal] = useState(() => lastServerHijri().offset)
  const [open, setOpen] = useState(false)
  const applies = P[appliesTo(useEids())]
  useEffect(() => {
    let alive = true
    void loadGlobalOffset().then((n) => alive && setGlobal(n), () => undefined)
    // changed in the calendar, or here
    const again = () => alive && setUser(loadHijriOffset())
    window.addEventListener('muslim:hijri', again)
    return () => {
      alive = false
      window.removeEventListener('muslim:hijri', again)
    }
  }, [])
  const row = hijriRow(new Date(), user, global, lang)
  // the date with its month's name, as the calendar writes it: the civil day moved by both offsets
  const date = hijriWritten(new Date(Date.now() + row.total * 86_400_000), lang, { day: 'numeric', month: 'long', year: 'numeric' }) ?? row.todayAfter
  if (!date) return null
  const after = fill(P.todayAfter, { date })
  return (
    <section className="v2-set-section" aria-labelledby="set-hijri" data-testid="hijri-settings">
      <h3 id="set-hijri">{P.setHijri}</h3>
      <div className="v2-set-group">
        <button type="button" className="v2-set-row" onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid="set-hijri-row">
          <span className="v2-set-label">{s.offsetTitle}</span>
          <span className="v2-set-end">
            <IconChevronEnd />
          </span>
        </button>
      </div>
      <p className="v2-set-hint" data-testid="set-hijri-today">
        {after}
      </p>
      <Sheet open={open} onClose={() => setOpen(false)} title={s.offsetTitle}>
        {open && (
          <>
            <OffsetChoices userOffset={user} set={setUser} />
            <p className="dt-body">{after}</p>
            {global !== 0 && <p className="dt-note">{fill(P.globalNote, { n: num(global, lang) })}</p>}
            {isNative() && <p className="dt-note">{applies}</p>}
            <p className="dt-note">{courtLine(lang)}</p>
          </>
        )}
      </Sheet>
    </section>
  )
}
