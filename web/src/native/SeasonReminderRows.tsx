// The seasons' fasting reminders (B16, add-on 19:10 §2) as settings rows: a switch for each with «جديد» beside its
// name, what it says of its evening, and once any is on the minutes after Maghrib they share. One component for the
// alert settings and the calendar's «ذكّرني بالصيام», over the one saved choice (alert-prefs.ts loadExtraReminders,
// device.ts applyExtraReminders): what one turns on the other shows. Shown only with VITE_POLISH_CALENDAR on.
import type { Lang } from '../../../shared/api'
import { gregorianText, num } from '../v2/daily/format'
import { ALERT_TEXT, withMin, withN } from './alert-strings'
import { EXTRA_MINUTES, SEASON_IDS, type ExtraReminders } from './reminders'
import { SEASON_REMINDER_TEXT } from './season-reminder-strings'
import { loadSuhoorPrefs } from './suhoor'
import { MY_CALENDAR_TEXT } from './my-calendar-strings'
import './season-rows.css'

/** The days in the language's own list («…، … و…»), or joined with a comma where the browser has no ListFormat. */
function listOf(xs: string[], lang: string) {
  try {
    return new Intl.ListFormat(lang, { type: 'conjunction' }).format(xs)
  } catch {
    return xs.join(lang === 'ar' || lang === 'ur' || lang === 'fa' || lang === 'ps' || lang === 'ku' ? '، ' : ', ')
  }
}

export function SeasonReminderRows({ ex, apply, lang, intended }: { ex: ExtraReminders; apply: (next: ExtraReminders) => void; lang: Lang; intended?: readonly string[] }) {
  const t = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const st = SEASON_REMINDER_TEXT[lang] ?? SEASON_REMINDER_TEXT.ar
  const any = SEASON_IDS.some((k) => ex[k])
  // B16 «نويتُ صيامه»: the days intended from today on, named, so what rings for them is never hidden
  const today = new Date()
  const from = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const days = (intended ?? loadSuhoorPrefs().days).filter((d) => d >= from)
  const dates = days.map((d) => gregorianText(new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), 12), lang, { weekday: 'long', day: 'numeric', month: 'long' }))
  const named = listOf(dates, lang)
  return (
    <>
      {days.length > 0 && (
        <p className="v2-set-hint" data-testid="alert-intended-days">
          {(MY_CALENDAR_TEXT[lang] ?? MY_CALENDAR_TEXT.ar).intendedDays.replace('{days}', named)}
        </p>
      )}
      {SEASON_IDS.map((k) => {
        const id = `alert-${k}`
        return (
          <div className="v2-set-group" key={k} data-testid={`${id}-group`}>
            <div className="row">
              <span className="row-label" id={id}>
                {st.label[k]} <span className="v2-set-new">{st.fresh}</span>
              </span>
              <span className="switch-wrap">
                <button type="button" role="switch" className="switch" aria-checked={ex[k]} aria-labelledby={id} data-testid={id} onClick={() => apply({ ...ex, [k]: !ex[k] })} />
              </span>
            </div>
            <p className="v2-set-hint">{withMin(st.when[k], ex.fastSeasonMin, lang)}</p>
          </div>
        )
      })}
      {any && (
        <div className="row row-seg-only">
          <div className="segmented" role="radiogroup" aria-label={st.sheet} data-testid="alert-fastSeason-min">
            {EXTRA_MINUTES.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={ex.fastSeasonMin === m} onClick={() => apply({ ...ex, fastSeasonMin: m })}>
                {withN(t.minutes, num(m, lang))}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
