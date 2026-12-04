// A goal's reminder (add-on 0072-add280 §1, §2): the sheet under the goal's bell in «أهدافي», in the iOS/Android app.
// Each change is kept at once with the goal (on the phone and in the person's iCloud, daily/goals.ts) and the alerts are
// planned again a moment later (native/device.ts applyGoalReminders): the notifications' permission is asked from the
// switch turned on, AlarmKit's from «منبّه» chosen (iOS 26), never at another moment.
// For the morning and evening adhkar as goals: «مرتبط بالوقت الشرعي» is the settings' own reminder (after sunrise, after
// Asr, its minutes), read and written where the settings keep it; «وقت أختاره» is the goal's own. Never both: choosing
// the goal's own time while the settings' reminder of that dhikr is on asks which stays.
// The controls are the settings' own (.row, .switch, .segmented, SoundRows), so their ink sits as theirs does (§8).
import { useEffect, useId, useRef, useState } from 'react'
import type { Lang } from '../../../../shared/api'
import { Sheet } from '../../components/Sheet'
import type { Goal } from '../../daily/goals'
import { adhkarOf, freeSlot, GOAL_SOUNDS, MAX_SPAN_DAYS, newReminder, reminderOf, withReminder, ymdOf, type GoalReminder, type GoalSound, type Repeat } from '../../daily/goal-reminders'
import { useI18n } from '../../i18n'
import { isAndroid, platform } from '../../native/platform'
import { ADHAN_TEXT } from '../../native/adhan-strings'
import { ALERT_TEXT, withMin } from '../../native/alert-strings'
import { loadAdhkarReminders } from '../../native/alert-prefs'
import { ADHKAR_MINUTES, type AdhkarReminders } from '../../native/bells'
import { SoundRows } from '../../native/SoundRows'
import type { Listen } from '../../native/sound-listen'
import { stopAdhan, useAdhan } from './adhan-player'
import { fill, gregorianText, num, timeOf } from './format'
import { GOAL_REMINDER_TEXT } from './goal-reminder-strings'
import './goal-reminder.css'

const REPEAT_KEYS: Record<Repeat, 'daily' | 'alternate' | 'weekdays'> = { daily: 'daily', alternate: 'alternate', weekdays: 'weekdays' }
type SpanKind = GoalReminder['span']['kind']

/** The week's first day for the row of days: Saturday where the week starts on it in the Arab world, else Monday. */
const firstDay = (lang: string) => (['ar', 'fa', 'ps', 'ku'].includes(lang) ? 6 : lang === 'en' || lang === 'he' ? 0 : 1)
/** A weekday's short name in the language (0 Sunday; 2026-01-04 was a Sunday). */
export const weekdayName = (d: number, lang: Lang) => gregorianText(new Date(Date.UTC(2026, 0, 4 + d, 12)), lang, { weekday: 'short' }, 'UTC')
const timeText = (hhmm: string, lang: Lang) => {
  const [h, m] = hhmm.split(':').map(Number)
  return timeOf(new Date(Date.UTC(2026, 0, 4, h, m)), lang, 'UTC')
}

/** «٩:٠٠ ص، كل يوم» under the goal's name. */
export function reminderSummary(r: GoalReminder, lang: Lang): string {
  const t = GOAL_REMINDER_TEXT[lang]
  const order = Array.from({ length: 7 }, (_, i) => (firstDay(lang) + i) % 7)
  const repeat = r.repeat === 'weekdays' ? order.filter((d) => r.weekdays.includes(d)).map((d) => weekdayName(d, lang)).join(lang === 'ar' || lang === 'ur' || lang === 'fa' ? '، ' : ', ') : t[REPEAT_KEYS[r.repeat]]
  return fill(t.summary, { t: timeText(r.time, lang), r: repeat })
}

export function GoalReminderSheet({ goal, goals, open, onClose, onChange, today }: { goal: Goal | null; goals: Goal[]; open: boolean; onClose: () => void; onChange: (g: Goal) => void; today: string }) {
  const { lang } = useI18n()
  const t = GOAL_REMINDER_TEXT[lang]
  const at = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const id = useId()
  const part = goal ? adhkarOf(goal) : undefined
  const [ad, setAd] = useState<AdhkarReminders>(loadAdhkarReminders)
  const [ask, setAsk] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [alarmOk, setAlarmOk] = useState<boolean | null>(null)
  const [exact, setExact] = useState(true)
  const playing = useAdhan()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!open) return
    setAd(loadAdhkarReminders())
    setNote(null)
    // What the phone can ring now: AlarmKit (iOS 26, allowed), Android's exact alarms. Never asks.
    if (platform() === 'ios')
      void import('../../native/goal-device').then((m) => m.GoalReminders.alarmStatus().then((s) => setAlarmOk(s.supported ? s.auth !== 'denied' : false))).catch(() => setAlarmOk(false))
    if (isAndroid()) void import('../../native/goal-device').then((m) => m.GoalReminders.exactStatus().then((s) => setExact(s.exact))).catch(() => undefined)
  }, [open])
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  if (!goal) return null
  const saved = reminderOf(goal)
  // Until the person turns it on, a goal has no reminder: the sheet shows the defaults, off.
  const r: GoalReminder = saved ?? { ...newReminder(today, freeSlot(goals, goal.id), part === 'evening' ? '17:00' : part === 'morning' ? '07:00' : '09:00', part ? 'shari' : undefined), on: false }
  const linked = !!part && (r.link ?? 'own') === 'shari'

  /** Plan again a moment after the last change (one plan for a run of taps). */
  const plan = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      void import('../../native/device').then(async (d) => {
        const res = await d.applyGoalReminders(lang)
        if (res === 'denied') setNote(al.denied)
      })
    }, 500)
  }
  const put = (next: GoalReminder) => {
    onChange(withReminder(goal, next))
    plan()
  }
  /** The settings' own adhkar reminder, written where the settings keep it (device.ts applyAdhkarReminders). */
  const putLinked = async (next: AdhkarReminders) => {
    setAd(next)
    const d = await import('../../native/device')
    const res = await d.applyAdhkarReminders(next, lang).catch(() => 'error' as const)
    if (res === 'denied') setNote(al.denied)
    else if (res === 'no_place') setNote(al.noPlace)
  }
  // Linked: the settings' own switch of that dhikr, read where the settings keep it.
  const on = linked ? ad[part!] : r.on
  const toggle = () => {
    if (linked) {
      put({ ...r, on: !on })
      void putLinked({ ...ad, [part!]: !on })
    } else put({ ...r, on: !on })
  }
  const pickLink = (l: 'shari' | 'own') => {
    if (!part || l === (r.link ?? 'own')) return
    if (l === 'own' && ad[part]) return setAsk(true)
    put({ ...r, link: l, on: true })
    if (l === 'shari') void putLinked({ ...ad, [part]: true })
  }
  const keep = (which: 'shari' | 'own') => {
    setAsk(false)
    if (!part) return
    if (which === 'own') {
      put({ ...r, link: 'own', on: true })
      void putLinked({ ...ad, [part]: false })
    } else put({ ...r, link: 'shari' })
  }
  const pickStyle = async (s: 'notification' | 'alarm') => {
    put({ ...r, style: s })
    if (s === 'alarm' && platform() === 'ios') {
      const m = await import('../../native/goal-device')
      const a = await m.askAlarm().catch(() => ({ supported: false, allowed: false }))
      setAlarmOk(a.supported ? a.allowed : false)
      plan()
    }
  }
  const labels: Record<GoalSound, string> = { calm: at.modes.calm, system: at.modes.system, vibrate: at.modes.vibrate }
  const listenKey = (s: GoalSound) => `goal-sound-${s}`
  const hear = async (s: GoalSound) => {
    if (playing?.prayer === listenKey(s) && playing.status !== 'error') return stopAdhan()
    const sl = await import('../../native/sound-listen')
    const l: Listen = { kind: s === 'calm' ? 'calm' : 'system' }
    if (!(await sl.listen(listenKey(s), l, 1))) setNote(at.previewFailed)
  }
  const order = Array.from({ length: 7 }, (_, i) => (firstDay(lang) + i) % 7)
  const spanKind: SpanKind = r.span.kind
  const setSpan = (k: SpanKind) =>
    put({ ...r, span: k === 'range' ? { kind: 'range', from: today, to: addDaysStr(today, 29) } : k === 'days' ? { kind: 'days', n: 30 } : { kind: 'none' }, start: k === 'days' ? today : r.start })

  return (
    <Sheet open={open} onClose={onClose} title={fill(t.remindOf, { g: goal.title })}>
      <div className="gr" data-testid="goal-reminder">
        <div className="row">
          <span className="row-label" id={`${id}-on`}>
            {t.on}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby={`${id}-on`} data-testid="goal-reminder-on" onClick={toggle} />
          </span>
        </div>

        {part && (
          <div className="row row-seg-only gr-seg">
            <div className="segmented" role="radiogroup" aria-label={t.remind}>
              {(['shari', 'own'] as const).map((l) => (
                <button key={l} type="button" role="radio" aria-checked={(r.link ?? 'own') === l} data-testid={`goal-link-${l}`} onClick={() => pickLink(l)}>
                  {l === 'shari' ? t.linkShari : t.ownTime}
                </button>
              ))}
            </div>
          </div>
        )}

        {linked && (
          <>
            <p className="v2-set-hint" data-testid="goal-linked-when">
              {withMin(part === 'morning' ? al.morningWhen : al.eveningWhen, part === 'morning' ? ad.morningMin : ad.eveningMin, lang)}
            </p>
            <div className="row row-seg-only gr-seg">
              <div className="segmented" role="radiogroup" aria-label={al.minutes}>
                {ADHKAR_MINUTES.map((m) => {
                  const cur = part === 'morning' ? ad.morningMin : ad.eveningMin
                  return (
                    <button key={m} type="button" role="radio" aria-checked={cur === m} onClick={() => void putLinked(part === 'morning' ? { ...ad, morningMin: m } : { ...ad, eveningMin: m })}>
                      {num(m, lang)}
                    </button>
                  )
                })}
              </div>
            </div>
            <p className="v2-set-hint">{t.linkedNote}</p>
          </>
        )}

        {!linked && (
          <>
            <div className="row">
              <label className="row-label" htmlFor={`${id}-time`}>
                {t.time}
              </label>
              <input id={`${id}-time`} className="gr-field" type="time" value={r.time} dir="ltr" data-testid="goal-reminder-time" onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && put({ ...r, time: e.target.value })} />
            </div>

            <div className="row">
              <span className="row-label" id={`${id}-repeat`}>
                {t.repeat}
              </span>
            </div>
            <div className="row row-seg-only gr-seg">
              <div className="segmented" role="radiogroup" aria-labelledby={`${id}-repeat`}>
                {(['daily', 'alternate', 'weekdays'] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={r.repeat === k} data-testid={`goal-repeat-${k}`} onClick={() => put({ ...r, repeat: k, weekdays: k === 'weekdays' && !r.weekdays.length ? [ymdDay(today)] : r.weekdays, start: k === 'alternate' ? today : r.start })}>
                    {t[REPEAT_KEYS[k]]}
                  </button>
                ))}
              </div>
            </div>
            {r.repeat === 'weekdays' && (
              <div className="dt-chips gr-days" role="group" aria-labelledby={`${id}-repeat`}>
                {order.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="dt-chip"
                    aria-pressed={r.weekdays.includes(d)}
                    data-testid={`goal-day-${d}`}
                    // never no day at all: the last one stays
                    onClick={() => put({ ...r, weekdays: r.weekdays.includes(d) ? (r.weekdays.length > 1 ? r.weekdays.filter((x) => x !== d) : r.weekdays) : [...r.weekdays, d].sort() })}
                  >
                    {weekdayName(d, lang)}
                  </button>
                ))}
              </div>
            )}

            <div className="row">
              <span className="row-label" id={`${id}-span`}>
                {t.span}
              </span>
            </div>
            <div className="row row-seg-only gr-seg">
              <div className="segmented" role="radiogroup" aria-labelledby={`${id}-span`}>
                {(['none', 'range', 'days'] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={spanKind === k} data-testid={`goal-span-${k}`} onClick={() => setSpan(k)}>
                    {k === 'none' ? t.spanNone : k === 'range' ? t.spanRange : t.spanDays}
                  </button>
                ))}
              </div>
            </div>
            {r.span.kind === 'range' && (
              <>
                <div className="row">
                  <label className="row-label" htmlFor={`${id}-from`}>
                    {t.from}
                  </label>
                  <input
                    id={`${id}-from`}
                    className="gr-field"
                    type="date"
                    dir="ltr"
                    value={r.span.from}
                    onChange={(e) => {
                      const from = e.target.value
                      if (r.span.kind === 'range' && /^\d{4}-\d{2}-\d{2}$/.test(from)) put({ ...r, span: { kind: 'range', from, to: r.span.to < from ? from : r.span.to } })
                    }}
                  />
                </div>
                <div className="row">
                  <label className="row-label" htmlFor={`${id}-to`}>
                    {t.to}
                  </label>
                  <input
                    id={`${id}-to`}
                    className="gr-field"
                    type="date"
                    dir="ltr"
                    min={r.span.from}
                    value={r.span.to}
                    onChange={(e) => {
                      const to = e.target.value
                      if (r.span.kind === 'range' && /^\d{4}-\d{2}-\d{2}$/.test(to) && to >= r.span.from) put({ ...r, span: { kind: 'range', from: r.span.from, to } })
                    }}
                  />
                </div>
              </>
            )}
            {r.span.kind === 'days' && (
              <div className="row">
                <label className="row-label" htmlFor={`${id}-days`}>
                  {t.daysCount}
                </label>
                <input
                  id={`${id}-days`}
                  className="gr-field gr-num"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_SPAN_DAYS}
                  dir="ltr"
                  value={r.span.n}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value))
                    if (n >= 1 && n <= MAX_SPAN_DAYS) put({ ...r, span: { kind: 'days', n } })
                  }}
                />
              </div>
            )}

            <div className="row">
              <span className="row-label" id={`${id}-style`}>
                {t.style}
              </span>
            </div>
            <div className="row row-seg-only gr-seg">
              <div className="segmented" role="radiogroup" aria-labelledby={`${id}-style`}>
                {(['notification', 'alarm'] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={r.style === k} data-testid={`goal-style-${k}`} onClick={() => void pickStyle(k)}>
                    {k === 'alarm' ? t.alarm : t.notification}
                  </button>
                ))}
              </div>
            </div>
            {r.style === 'alarm' && (
              <p className="v2-set-hint" data-testid="goal-style-hint">
                {isAndroid() ? t.alarmAndroid : alarmOk === false ? t.alarmOld : t.alarmHint}
              </p>
            )}
            {isAndroid() && !exact && (
              <div className="gr-exact">
                <p className="v2-set-hint">{t.exactWhy}</p>
                <button type="button" className="dt-textbtn" onClick={() => void import('../../native/android/adhan-alarm').then((m) => m.AdhanService.openExactSettings())}>
                  {at.exactOpen}
                </button>
              </div>
            )}

            <div className="row">
              <span className="row-label" id={`${id}-sound`}>
                {t.sound}
              </span>
            </div>
            <SoundRows
              labelledBy={`${id}-sound`}
              value={r.sound}
              onPick={(v) => put({ ...r, sound: v as GoalSound })}
              preview={at.preview}
              stopPreview={at.stopPreview}
              rows={GOAL_SOUNDS.map((s) => ({ value: s, label: labels[s], testid: `goal-sound-${s}`, hearing: playing?.prayer === listenKey(s) && playing.status !== 'error', ...(s === 'vibrate' ? {} : { listen: () => void hear(s) }) }))}
            />
            {r.sound === 'vibrate' && platform() === 'ios' && <p className="v2-set-hint">{at.vibrateIos}</p>}

            <label className="dt-search gr-message">
              <span className="row-label">{t.message}</span>
              <input type="text" value={r.message} maxLength={120} placeholder={goal.title} data-testid="goal-reminder-message" onChange={(e) => put({ ...r, message: e.target.value })} />
            </label>
            <p className="v2-set-hint">{t.messageHint}</p>
          </>
        )}

        {note && (
          <p className="v2-set-hint" role="status">
            {note}
          </p>
        )}
        <p className="v2-set-hint gr-privacy">{t.privacy}</p>
      </div>

      <ConflictSheet goal={goal} open={ask} onClose={() => setAsk(false)} onKeep={keep} />
    </Sheet>
  )
}

/** «أيّ التذكيرين يبقى؟» (add280 §2): the settings' reminder of the dhikr and the goal's own time are both on. */
export function ConflictSheet({ goal, open, onClose, onKeep }: { goal: Goal; open: boolean; onClose: () => void; onKeep: (k: 'shari' | 'own') => void }) {
  const { lang } = useI18n()
  const t = GOAL_REMINDER_TEXT[lang]
  return (
    <Sheet open={open} onClose={onClose} title={t.conflictTitle}>
      <p className="gr-ask" data-testid="goal-conflict">
        {fill(t.conflictBody, { g: goal.title })}
      </p>
      <div className="gr-ask-btns">
        <button type="button" className="dt-btn dt-btn-wide" data-testid="goal-keep-shari" onClick={() => onKeep('shari')}>
          {t.keepShari}
        </button>
        <button type="button" className="dt-btn dt-btn-wide" data-testid="goal-keep-own" onClick={() => onKeep('own')}>
          {t.keepOwn}
        </button>
      </div>
    </Sheet>
  )
}

const addDaysStr = (day: string, k: number) => {
  const d = ymdOf(day)
  const x = new Date(Date.UTC(d.y, d.m - 1, d.d + k))
  return x.toISOString().slice(0, 10)
}
const ymdDay = (day: string) => {
  const d = ymdOf(day)
  return new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()
}
