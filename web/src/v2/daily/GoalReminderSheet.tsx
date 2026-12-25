// A goal's reminder (add-on 0072-add280 §1, §2, and Talal's 4 Dec 18:11): the sheet under the goal's bell in «أهدافي»,
// in the iOS/Android app, for any goal, a free one with any name or one from the list. This module is loaded only when
// «أهدافي» opens in the app (Goals.tsx imports it lazily: GoalRemind, GoalRemindNew, GoalConflict, GoalReminderSheet), so
// nothing of it, its words or its styles comes before the first screen.
// Each change is kept at once with the goal (on the phone and in the person's iCloud, daily/goals.ts) and the alerts are
// planned again a moment later (native/device.ts applyGoalReminders): the notifications' permission is asked from the
// switch turned on, AlarmKit's from «منبّه» chosen (iOS 26), never at another moment.
//   - one or several times a day (MAX_TIMES), «أضف وقتًا»; «تم» on one of them leaves the rest of that day quiet;
//   - «منبّه» (AlarmKit, through the silent switch, with «غفوة») or «إشعار»; a sound, vibration only, or silent; the
//     alert's name, as the person types it (the goal's name when empty);
//   - the morning and evening adhkar as goals: «مرتبط بالوقت الشرعي» is the settings' own reminder (after sunrise, after
//     Asr, its minutes), read and written where the settings keep it; «وقت أختاره» the goal's own times; «الاثنان» both,
//     one alert per moment (goal-reminders.ts FOLD_MS: a time of one's own within half an hour of the settings' one is
//     left to it), said in one line under the choice. Choosing «وقت أختاره» while the settings' reminder of that dhikr
//     is on asks which stays, «الاثنان» among the answers.
// The controls are the settings' own (.row, .switch, .segmented, SoundRows), so their ink sits as theirs does (§8).
// The way in (add-on 0072-add286 §5, Talal on build 40: the bell beside a goal was not seen): «أضف تذكيرًا» written under
// every goal, its times, days and end once set (GoalRemind), and at the head of the page (GoalRemindNew) for a goal of any
// name at once. A reminder opened from «أضف تذكيرًا» starts on (`fresh`), so the person's tap is the one that asks the
// notifications' permission. Its duration may be counted in weeks, and the goal's details (`note`) are the body of its
// alerts, after its name on an alarm (goal-reminders.ts planGoalAlerts, goal-device.ts alarmItem).
import { useEffect, useId, useRef, useState } from 'react'
import type { Lang } from '../../../../shared/api'
import { Sheet } from '../../components/Sheet'
import { NOTE_MAX, type Goal } from '../../daily/goals'
import { adhkarOf, freeSlot, goalConflicts, GOAL_SOUNDS, keepLinked, lastDay, MAX_SPAN_DAYS, MAX_SPAN_WEEKS, MAX_TIMES, newReminder, nextTime, reminderOf, withReminder, ymdOf, type GoalReminder, type GoalSound, type Link, type Repeat } from '../../daily/goal-reminders'
import { useI18n } from '../../i18n'
import { countSepOf } from '../../i18n/digits'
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
import { IcBell, IcClose, IcPlus } from './icons'
import './goal-reminder.css'

const REPEAT_KEYS: Record<Repeat, 'daily' | 'alternate' | 'weekdays'> = { daily: 'daily', alternate: 'alternate', weekdays: 'weekdays' }
type SpanKind = GoalReminder['span']['kind']

/** The week's first day for the row of days: Saturday where the week starts on it in the Arab world, else Monday. */
const firstDay = (lang: string) => (['ar', 'fa', 'ps', 'ku'].includes(lang) ? 6 : lang === 'en' || lang === 'he' ? 0 : 1)
/** A weekday's short name in the language (0 Sunday; 2026-01-04 was a Sunday). */
export const weekdayName = (d: number, lang: Lang) => gregorianText(new Date(Date.UTC(2026, 0, 4 + d, 12)), lang, { weekday: 'short' }, 'UTC')
/** A day's chip in the polish (design-audit-1 G1 #3, VITE_POLISH_G1=on only): in Arabic the short name without its article,
 *  as WebKit writes it («أحد» … «جمعة» … «سبت»; Chrome «الأحد» … «السبت»), so the seven fit one row down to 320 px. */
const dayChip = (d: number, lang: Lang) => (lang === 'ar' ? weekdayName(d, lang).replace(/^ال(?=\S\S)/, '') : weekdayName(d, lang))
const timeText = (hhmm: string, lang: Lang) => {
  const [h, m] = hhmm.split(':').map(Number)
  return timeOf(new Date(Date.UTC(2026, 0, 4, h, m)), lang, 'UTC')
}

const listSep = (lang: string) => (lang === 'ar' || lang === 'ur' || lang === 'fa' || lang === 'ps' || lang === 'ku' ? '، ' : lang === 'zh' || lang === 'ja' ? '、' : ', ')

/** «٩:٠٠ ص و١٠:٠٠ ص، كل يوم» under the goal's name. */
export function reminderSummary(r: GoalReminder, lang: Lang): string {
  const t = GOAL_REMINDER_TEXT[lang]
  const order = Array.from({ length: 7 }, (_, i) => (firstDay(lang) + i) % 7)
  const repeat = r.repeat === 'weekdays' ? order.filter((d) => r.weekdays.includes(d)).map((d) => weekdayName(d, lang)).join(listSep(lang)) : t[REPEAT_KEYS[r.repeat]]
  // the times apart from the days by a middle dot, so «6:30 AM · 9:00 PM, Sun, Mon» reads as two lists; beside numbers whose zero is a
  // dot, the comma (i18n/digits.ts countSepOf)
  const line = fill(t.summary, { t: r.times.map((x) => timeText(x, lang)).join(countSepOf(lang)), r: repeat })
  // and its end, when it has one: «… حتى ٣١ ديسمبر»
  const end = lastDay(r)
  return end ? `${line}${listSep(lang)}${fill(t.until, { d: dayText(end, lang) })}` : line
}
const dayText = (day: string, lang: Lang) => {
  const d = ymdOf(day)
  return gregorianText(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)), lang, { day: 'numeric', month: 'long' }, 'UTC')
}

/** Under every goal (add-on 0072-add286 §5): «أضف تذكيرًا», or the reminder's times, days and end once it is on; opens
 *  the reminder. Written, not a bare bell: the bell alone beside the goal was not found on build 40. */
export function GoalRemind({ goal, onOpen }: { goal: Goal; onOpen: () => void }) {
  const { lang } = useI18n()
  const t = GOAL_REMINDER_TEXT[lang]
  const r = reminderOf(goal)
  const on = !!r?.on
  // an adhkar goal linked to the legal time rings by the settings' own reminder: that is what it says
  const label = !r || !on ? t.addReminder : adhkarOf(goal) && (r.link ?? 'own') === 'shari' ? t.linkShari : reminderSummary(r, lang)
  return (
    <button
      type="button"
      className={`dt-goal-remind${on ? ' is-on' : ''}`}
      // every word shown is in the name (WCAG 2.5.3), the goal's too
      aria-label={on ? `${fill(t.remindOf, { g: goal.title })}: ${label}` : `${t.addReminder}: ${goal.title}`}
      data-testid="goal-remind"
      onClick={onOpen}
    >
      {on ? <IcBell on /> : <IcPlus />}
      <span>{label}</span>
    </button>
  )
}

/** At the head of «أهدافي» (add-on 0072-add286 §5, «أي شيء ورايا»): a reminder for anything, a goal of any name made for
 *  it at once (Goals.tsx opens «أضف هدفًا» to name it, then its reminder). */
export function GoalRemindNew({ onOpen }: { onOpen: () => void }) {
  const { lang } = useI18n()
  const t = GOAL_REMINDER_TEXT[lang]
  return (
    <div className="gr-new">
      <button type="button" className="dt-btn dt-btn-wide dt-btn-primary" data-testid="goal-remind-new" onClick={onOpen}>
        <IcBell />
        {t.addReminder}
      </button>
      <p className="dt-row-sub gr-new-hint">{t.pageHint}</p>
    </div>
  )
}

/** An adhkar goal at its own times while the settings' reminder of the same dhikr is on (turned on there after): asks
 *  once which stays, when «أهدافي» opens. */
export function GoalConflict({ goals, onChange }: { goals: Goal[]; onChange: (g: Goal) => void }) {
  const { lang } = useI18n()
  const [goal, setGoal] = useState<Goal | null>(() => goalConflicts(goals, loadAdhkarReminders())[0] ?? null)
  if (!goal) return null
  const keep = async (which: 'shari' | 'own' | 'both') => {
    setGoal(null)
    const part = adhkarOf(goal)
    if (!part) return
    if (which !== 'own') return onChange(keepLinked(goal, which))
    const d = await import('../../native/device')
    await d.applyAdhkarReminders({ ...loadAdhkarReminders(), [part]: false }, lang).catch(() => undefined)
  }
  return <ConflictSheet goal={goal} open onClose={() => setGoal(null)} onKeep={(k) => void keep(k)} />
}

export function GoalReminderSheet({ goal, goals, open, onClose, onChange, today, fresh = false }: { goal: Goal | null; goals: Goal[]; open: boolean; onClose: () => void; onChange: (g: Goal) => void; today: string; fresh?: boolean }) {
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
    if (!goal) return
    onChange(withReminder(goal, next))
    plan()
  }
  /** The goal's details, the body of its alerts. */
  const putNote = (v: string) => {
    if (!goal) return
    const { note: _n, ...rest } = goal
    onChange(v ? { ...rest, note: v.slice(0, NOTE_MAX) } : rest)
    plan()
  }
  // Opened from «أضف تذكيرًا»: the reminder is on from the start (the defaults), planned, the permission asked once.
  const started = useRef<string | null>(null)
  useEffect(() => {
    // (the adhkar goals keep add280's way: their sheet opens on «مرتبط بالوقت الشرعي», off, for the person to choose)
    if (!open) started.current = null
    if (!open || !fresh || !goal || adhkarOf(goal) || started.current === goal.id) return
    started.current = goal.id
    // one that was turned off comes back on as it was kept
    const kept = reminderOf(goal)
    if (!kept?.on) put(kept ? { ...kept, on: true } : newReminder(today, freeSlot(goals, goal.id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fresh, goal?.id])

  if (!goal) return null
  const saved = reminderOf(goal)
  // Until the person turns it on, a goal has no reminder: the sheet shows the defaults, off.
  const r: GoalReminder = saved ?? { ...newReminder(today, freeSlot(goals, goal.id), part === 'evening' ? '17:00' : part === 'morning' ? '07:00' : '09:00', part ? 'shari' : undefined), on: false }
  const link: Link | undefined = part ? (r.link ?? 'own') : undefined
  // «مرتبط بالوقت الشرعي» alone: the settings' reminder rings, the goal has no time of its own.
  const linked = link === 'shari'
  // The settings' reminder is shown for «مرتبط» and «الاثنان».
  const legal = link === 'shari' || link === 'both'

  /** The settings' own adhkar reminder, written where the settings keep it (device.ts applyAdhkarReminders). */
  const putLinked = async (next: AdhkarReminders) => {
    setAd(next)
    const d = await import('../../native/device')
    const res = await d.applyAdhkarReminders(next, lang).catch(() => 'error' as const)
    if (res === 'denied') setNote(al.denied)
    else if (res === 'no_place') setNote(al.noPlace)
  }
  // Linked: the settings' own switch of that dhikr, read where the settings keep it; «الاثنان»: both with one switch.
  const on = linked ? ad[part!] : r.on
  const toggle = () => {
    put({ ...r, on: !on })
    if (legal) void putLinked({ ...ad, [part!]: !on })
  }
  const pickLink = (l: Link) => {
    if (!part || l === link) return
    if (l === 'own' && ad[part]) return setAsk(true)
    put({ ...r, link: l, on: true })
    if (l !== 'own') void putLinked({ ...ad, [part]: true })
  }
  const keep = (which: Link) => {
    setAsk(false)
    if (!part) return
    put({ ...r, link: which, on: true })
    void putLinked({ ...ad, [part]: which !== 'own' })
  }
  const setTime = (i: number, v: string) => {
    if (!/^\d{2}:\d{2}$/.test(v) || r.times.some((x, j) => j !== i && x === v)) return
    put({ ...r, times: r.times.map((x, j) => (j === i ? v : x)).sort() })
  }
  const addTime = () => {
    const t = nextTime(r.times)
    if (t) put({ ...r, times: [...r.times, t].sort() })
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
  const labels: Record<GoalSound, string> = { calm: at.modes.calm, system: at.modes.system, vibrate: at.modes.vibrate, silent: at.modes.silent }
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
    put({ ...r, span: k === 'range' ? { kind: 'range', from: today, to: addDaysStr(today, 29) } : k === 'days' ? { kind: 'days', n: 28, weeks: true } : { kind: 'none' }, start: k === 'days' ? today : r.start })
  // a period in days or in weeks (add-on 0072-add286 §5), kept as days
  const weeks = r.span.kind === 'days' && !!r.span.weeks
  const setUnit = (w: boolean) => {
    if (r.span.kind !== 'days' || w === weeks) return
    put({ ...r, span: w ? { kind: 'days', n: Math.min(MAX_SPAN_WEEKS, Math.max(1, Math.round(r.span.n / 7))) * 7, weeks: true } : { kind: 'days', n: r.span.n } })
  }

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
              {(['shari', 'own', 'both'] as const).map((l) => (
                <button key={l} type="button" role="radio" aria-checked={link === l} data-testid={`goal-link-${l}`} onClick={() => pickLink(l)}>
                  {l === 'shari' ? t.linkShari : l === 'own' ? t.ownTime : t.both}
                </button>
              ))}
            </div>
          </div>
        )}
        {link === 'both' && (
          <p className="v2-set-hint" data-testid="goal-both-note">
            {t.bothNote}
          </p>
        )}

        {legal && (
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
              <span className="row-label" id={`${id}-times`}>
                {t.times}
              </span>
            </div>
            <div className="gr-times" role="group" aria-labelledby={`${id}-times`}>
              {r.times.map((x, i) => (
                <div key={i} className="gr-time">
                  <input className="gr-field" type="time" value={x} dir="ltr" aria-label={`${t.time} ${num(i + 1, lang)}`} data-testid={`goal-reminder-time-${i}`} onChange={(e) => setTime(i, e.target.value)} />
                  {r.times.length > 1 && (
                    <button type="button" className="gr-remove" aria-label={fill(t.removeTime, { t: timeText(x, lang) })} data-testid={`goal-time-remove-${i}`} onClick={() => put({ ...r, times: r.times.filter((_, j) => j !== i) })}>
                      <IcClose />
                    </button>
                  )}
                </div>
              ))}
              {r.times.length < MAX_TIMES && (
                <button type="button" className="dt-textbtn gr-add" data-testid="goal-time-add" onClick={addTime}>
                  {t.addTime}
                </button>
              )}
            </div>
            {r.times.length > 1 && <p className="v2-set-hint">{t.timesNote}</p>}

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
                    {import.meta.env.VITE_POLISH_G1 === 'on' ? dayChip(d, lang) : weekdayName(d, lang)}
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
                    {k === 'none' ? t.spanNone : k === 'range' ? t.spanUntil : t.spanCount}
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
              <>
                <div className="row row-seg-only gr-seg">
                  <div className="segmented" role="radiogroup" aria-labelledby={`${id}-span`}>
                    {[false, true].map((w) => (
                      <button key={String(w)} type="button" role="radio" aria-checked={weeks === w} data-testid={`goal-unit-${w ? 'weeks' : 'days'}`} onClick={() => setUnit(w)}>
                        {w ? t.unitWeeks : t.unitDays}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="row">
                  <label className="row-label" htmlFor={`${id}-days`}>
                    {weeks ? t.weeksCount : t.daysCount}
                  </label>
                  <input
                    id={`${id}-days`}
                    className="gr-num"
                    // a text field of digits, not type=number: its value sits in the middle of the field as the times'
                    // do (the number field's inner box drew it 2 px low, add286 §5 ink check)
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    dir="ltr"
                    data-testid="goal-span-count"
                    value={weeks ? r.span.n / 7 : r.span.n}
                    onChange={(e) => {
                      const n = Number(e.target.value.replace(/[^0-9]/g, ''))
                      if (n >= 1 && n <= (weeks ? MAX_SPAN_WEEKS : MAX_SPAN_DAYS)) put({ ...r, span: weeks ? { kind: 'days', n: n * 7, weeks: true } : { kind: 'days', n } })
                    }}
                  />
                </div>
              </>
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
              rows={GOAL_SOUNDS.map((s) => ({ value: s, label: labels[s], testid: `goal-sound-${s}`, hearing: playing?.prayer === listenKey(s) && playing.status !== 'error', ...(s === 'vibrate' || s === 'silent' ? {} : { listen: () => void hear(s) }) }))}
            />
            {r.sound === 'vibrate' && platform() === 'ios' && <p className="v2-set-hint">{at.vibrateIos}</p>}

            <label className="dt-search gr-message">
              <span className="row-label">{t.message}</span>
              <input type="text" value={r.message} maxLength={120} placeholder={goal.title} data-testid="goal-reminder-message" onChange={(e) => put({ ...r, message: e.target.value })} />
            </label>
            <p className="v2-set-hint">{t.messageHint}</p>

            <label className="dt-search gr-message gr-note">
              <span className="row-label">{t.note}</span>
              <textarea value={goal.note ?? ''} maxLength={NOTE_MAX} rows={3} data-testid="goal-reminder-note" onChange={(e) => putNote(e.target.value)} />
            </label>
            <p className="v2-set-hint">{t.noteHint}</p>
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

/** «أيّ التذكيرين يبقى؟» (add280 §2): the settings' reminder of the dhikr and the goal's own time are both on; «يبقى
 *  الاثنان» keeps both, one alert per moment (Talal 4 Dec 18:11). */
export function ConflictSheet({ goal, open, onClose, onKeep }: { goal: Goal; open: boolean; onClose: () => void; onKeep: (k: Link) => void }) {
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
        <button type="button" className="dt-btn dt-btn-wide" data-testid="goal-keep-both" onClick={() => onKeep('both')}>
          {t.keepBoth}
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
