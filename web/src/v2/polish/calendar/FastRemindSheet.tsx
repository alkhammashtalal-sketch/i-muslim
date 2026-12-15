// «ذكّرني بالصيام» (B16, relay/w1/topics/calendar-premium.md add-on 19:10 §1–2): the tile under the grid and its sheet,
// in the phone's app only (the reminders are the phone's local notifications). The sheet holds the settings' own
// switches over the one saved choice (alert-prefs.ts loadExtraReminders; device.ts applyExtraReminders plans them
// again, as a tap in the settings does): Monday and Thursday, the white days, then the seasons with «جديد»
// (SeasonReminderRows.tsx, the same rows as the settings'), and the settings' own fastNote under them.
import { useState } from 'react'
import { useI18n } from '../../../i18n'
import { loadExtraReminders } from '../../../native/alert-prefs'
import { ALERT_TEXT, withMin, withN } from '../../../native/alert-strings'
import { REMINDER_TEXT } from '../../../native/reminder-strings'
import { EXTRA_MINUTES, minKey, SEASON_IDS, type ExtraReminders } from '../../../native/reminders'
import { SeasonReminderRows } from '../../../native/SeasonReminderRows'
import { SEASON_REMINDER_TEXT } from '../../../native/season-reminder-strings'
import { num } from '../../daily/format'
import { IcChevron } from '../../daily/icons'
import { CpSheet, CpSheetHead } from './DaySheet'
import { MoonDisc } from './MoonDisc'

/** The names of the fasting reminders that are on, in the settings' order, for the tile's line. */
export function fastRemindersOn(ex: ExtraReminders, lang: string): string[] {
  const rt = REMINDER_TEXT[lang as keyof typeof REMINDER_TEXT] ?? REMINDER_TEXT.ar
  const st = SEASON_REMINDER_TEXT[lang as keyof typeof SEASON_REMINDER_TEXT] ?? SEASON_REMINDER_TEXT.ar
  return [...(ex.fastMonThu ? [rt.monThuTitle] : []), ...(ex.fastBid ? [rt.bidTitle] : []), ...SEASON_IDS.filter((k) => ex[k]).map((k) => st.title[k])]
}

export function FastRemindTile({ ex, onOpen }: { ex: ExtraReminders; onOpen: () => void }) {
  const { lang } = useI18n()
  const st = SEASON_REMINDER_TEXT[lang]
  const on = fastRemindersOn(ex, lang)
  return (
    <button type="button" className="cp-tile" data-testid="cp-tile-remind" onClick={onOpen}>
      <span className="cp-tile-text">
        <span className="cp-tile-k">{st.sheet}</span>
        <span className="cp-tile-v">{on.length ? on.join('، ') : st.off}</span>
      </span>
      <IcChevron />
    </button>
  )
}

export function FastRemindSheet({ date, ex, setEx, onClose }: { date: Date; ex: ExtraReminders; setEx: (next: ExtraReminders) => void; onClose: () => void }) {
  const { lang } = useI18n()
  const t = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const rt = REMINDER_TEXT[lang] ?? REMINDER_TEXT.ar
  const st = SEASON_REMINDER_TEXT[lang]
  const [msg, setMsg] = useState<string | null>(null)
  const apply = async (next: ExtraReminders) => {
    const d = await import('../../../native/device')
    const r = await d.applyExtraReminders(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      // what was saved, as the settings read it next time
      setEx(loadExtraReminders())
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }
  const row = (k: 'fastMonThu' | 'fastBid') => {
    const id = `cp-remind-${k}`
    const min = ex[minKey(k)]
    return (
      <div className="v2-set-group" key={k}>
        <div className="row">
          <span className="row-label" id={id}>
            {rt[k]}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={ex[k]} aria-labelledby={id} data-testid={id} onClick={() => void apply({ ...ex, [k]: !ex[k] })} />
          </span>
        </div>
        <p className="v2-set-hint">{withMin(k === 'fastBid' ? rt.fastBidWhen : rt.fastMonThuWhen, min, lang)}</p>
        {ex[k] && (
          <div className="row row-seg-only">
            <div className="segmented" role="radiogroup" aria-labelledby={id}>
              {EXTRA_MINUTES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={min === m} onClick={() => void apply({ ...ex, [minKey(k)]: m })}>
                  {withN(t.minutes, num(m, lang))}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }
  const titleId = 'cp-remind-title'
  return (
    <CpSheet labelledBy={titleId} testId="cp-remind-sheet" onClose={onClose} head={<CpSheetHead id={titleId} medal={<MoonDisc date={date} r={15} />} title={st.sheet} onClose={onClose} closeId="cp-remind-close" />}>
      <div className="cp-remind">
        {row('fastMonThu')}
        {row('fastBid')}
        <SeasonReminderRows ex={ex} apply={(next) => void apply(next)} lang={lang} />
        <p className="v2-set-hint" data-testid="cp-remind-note">
          {rt.fastNote}
        </p>
        {msg && (
          <p className="v2-set-hint" role="status">
            {msg}
          </p>
        )}
      </div>
    </CpSheet>
  )
}
