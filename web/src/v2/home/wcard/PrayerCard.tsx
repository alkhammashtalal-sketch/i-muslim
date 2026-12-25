// The prayer card (add-on 0072-add220 §3, add-on 0072-add223 §2 «NightHome»; board «الرئيسية الجديدة», build.py
// `prayer`): the lapis top with the widget's stars (seed 31, off the two text blocks), «الصلاة القادمة», its name and
// time, the time left; the gold band; then the paper row of the five prayers, the next one a gold chip with its rawatib
// line from the widget's own data (sunan.ts sunanLine, the line of the large times widget). No date on it: the dates are
// the sky's above (no repeated dates). The whole card opens the times page, as the card it replaces.
import { numberLocale, useI18n } from '../../../i18n'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { openToday } from '../../daily/Screen'
import { fill, timeOf } from '../../daily/format'
import { sunanLine } from '../../daily/sunan'
import { TODAY } from '../../daily/strings-today'
import type { DayTimes } from '../../../daily/prayer'
import { GoldBand, WSky } from './WCard'

const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
type Five = (typeof FIVE)[number]
const TIMES = '/today/times'

/** The time left, «س:دد» in the language's digits (the widget's countdown, by the minute). */
export function leftText(ms: number, lang: string): string {
  const total = Math.max(0, Math.ceil(ms / 60_000))
  const loc = numberLocale(lang as never)
  const h = new Intl.NumberFormat(loc, { useGrouping: false }).format(Math.floor(total / 60))
  const m = new Intl.NumberFormat(loc, { useGrouping: false, minimumIntegerDigits: 2 }).format(total % 60)
  return `${h}:${m}`
}

/** `nowText` (add-on 0072-add271 §4): the prayer whose time is current, or the wait, as the home's line writes it. `sunan` false:
 *  the next prayer's sunnahs are not said (the morning of an Eid announced, occasions-art/look.ts useEidMorning). */
export function PrayerCard({ today, next, now, timeZone, nowText, sunan = true, testId }: { today: DayTimes; next: { name: Five; at: Date }; now: Date; timeZone: string; nowText?: string; sunan?: boolean; testId?: string }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const w = WIDGET_STRINGS[lang]
  const friday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(now) === 'Fri'
  const at = timeOf(next.at, lang, timeZone)
  const left = leftText(next.at.getTime() - now.getTime(), lang)
  const rawatib = sunan ? sunanLine(next.name, lang, friday) : null
  const label = [nowText, w.nextPrayer, `${s.prayers[next.name]} ${at}`, `${w.remaining} ${left}`, rawatib?.spoken].filter(Boolean).join('، ')
  return (
    <a
      className="wc wc-prayer"
      href={TIMES}
      onClick={(e) => {
        e.preventDefault()
        openToday(TIMES)
      }}
      aria-label={label}
      data-testid={testId}
    >
      <WSky
        as="span"
        seed={31}
        clear={[
          { x: 0, y: 0, w: 0.42, h: 0.95 },
          { x: 0.58, y: 0.05, w: 0.42, h: 0.9 },
        ]}
        className="wc-prayersky"
      >
        <span className="wc-prayer-top" aria-hidden="true">
          <span className="wc-prayer-now">
            <span className="wc-skyline" style={{ fontSize: '0.875rem' }}>
              {w.nextPrayer}
            </span>
            <span className="wc-prayer-name">{s.prayers[next.name]}</span>
            <span className="wc-prayer-at">{at}</span>
            {nowText && (
              // Its style here, as the label's above: the first screen's style sheet keeps its budget (add-on 0072-add160 §ب12).
              <span className="wc-skyline" style={{ marginTop: 4, fontWeight: 500 }} data-testid="wc-prayer-now">
                {nowText}
              </span>
            )}
          </span>
          <span className="wc-prayer-left">
            <span className="wc-prayer-count">{left}</span>
            <span className="wc-skyline" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
              {w.remaining}
            </span>
          </span>
        </span>
      </WSky>
      <GoldBand />
      <span className="wc-prayer-row" aria-hidden="true" data-next={next.name}>
        {FIVE.map((k) => {
          const name = friday && k === 'dhuhr' ? w.sunan.jumuah : s.prayers[k]
          const t = timeOf(today[k], lang, timeZone)
          return k === next.name ? (
            <span key={k} className="wc-prayer-chip">
              <span className="wc-chip-name">{fill('{n} {t}', { n: name, t })}</span>
              {rawatib && <span className="wc-chip-sunan">{rawatib.text}</span>}
            </span>
          ) : (
            <span key={k} className="wc-prayer-col">
              <span className="wc-col-name">{name}</span>
              <span className="wc-col-at">{t}</span>
            </span>
          )
        })}
      </span>
    </a>
  )
}
