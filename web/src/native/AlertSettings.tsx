// «التنبيهات» in the settings of the iOS/Android app (add-on 0072-add18 §1, §2): the prayer alert's sound, and the
// morning and evening adhkar reminders, and under them the optional reminders of add-on 0072-add30 §5 (Friday, the
// fasting days, the Name of the day; all off by default, reminders.ts), and last the gentle reminders of the calendar's
// seasons (add-on 0072-add160 §ب10, occasions.ts: one switch, off by default, and a switch for each season under it).
// After the Name of the day, the gentle reminder of the day's wird (add-on 0072-add174 §4, wird-reminder.ts): off by
// default, the prayer it follows and the minutes after it once on, the same words every day. Last, «قصة وفائدة» (add-on
// 0072-add246 §4, StorySettings.tsx): off by default, its time, frequency and types once on. Shown inside the app only (SettingsSheet, behind isNative()); its device code
// is imported when used, so the web bundle never runs it. The permission is asked only from a tap that turns a
// reminder on (notify.ts applyLocal), as the bells do.
import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { num, timeOf } from '../v2/daily/format'
import { TODAY } from '../v2/daily/strings-today'
import { loadAdhkarReminders, loadExtraReminders, loadOccasions, loadPreAlert, loadWirdReminder } from './alert-prefs'
import { OCCASION_HOUR, OCCASIONS, type OccasionId, type OccasionPrefs } from './occasions'
import { OCCASION_TEXT } from './occasion-strings'
import { loadSoundPrefs, loadTimeSensitive, type SoundChoice, type TimeSensitiveSetting } from './alert-sounds'
import { ALERT_TEXT, withMin, withN } from './alert-strings'
import { ADHKAR_MINUTES, type AdhkarReminders } from './bells'
import { ENTRY_TEXT } from './android/alert-channels'
import { isAndroid } from './platform'
import { REMINDER_TEXT } from './reminder-strings'
import { EXTRA_MINUTES, minKey, type ExtraReminders, type ReminderKind } from './reminders'
import { PRE_MINUTES, type PreAlert } from './pre-prayer'
import { AdhanSettings } from './AdhanSettings'
import { silentLine } from './adhan-sheet'
import { ADHAN_SHEET_TEXT } from './adhan-sheet-strings'
import { WIRD_MINUTES, WIRD_PRAYERS, type WirdReminder } from './wird-reminder'
import { WIRD_REMINDER_TEXT } from './wird-reminder-strings'
import { StorySettings } from './StorySettings'
import { SoundRows } from './SoundRows'
import { ADHAN_TEXT } from './adhan-strings'
import { loadAdhanPrefs } from './adhan-prefs'
import { stopAdhan, useAdhan } from '../v2/daily/adhan-player'
import type { Listen } from './sound-listen'

/** The seasons' fasting reminders (B16) in the premium calendar's build only. */
const SeasonReminderRows = import.meta.env.VITE_POLISH_CALENDAR === 'on' ? lazy(() => import('./SeasonReminderRows').then((m) => ({ default: m.SeasonReminderRows }))) : null

/** `part` (B21, «الإعدادات» in the premium design, VITE_POLISH_SETTINGS only): the alerts alone (`alerts`: the prayer's
 *  sound and the adhan's own settings, which are `sound`, then «حساس للوقت» and before the prayer, which are `timing`)
 *  or the reminders alone (the adhkar, Friday, the fasting days, the Name of the day, the wird, the seasons, «قصة
 *  وفائدة»), each under its own group's title or sheet, which the page draws. Without it, everything as before, under
 *  «التنبيهات». */
export function AlertSettings({ lang, part }: { lang: Lang; part?: 'alerts' | 'sound' | 'timing' | 'reminders' }) {
  const t = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  const sound = !part || part === 'alerts' || part === 'sound'
  const timing = !part || part === 'alerts' || part === 'timing'
  const reminders = !part || part === 'reminders'
  const [choice, setChoice] = useState<SoundChoice>(() => loadSoundPrefs().prayer)
  // The adhan appears only when our server offers it, approved (alert-sounds.ts offeredChoices).
  const [offered, setOffered] = useState<SoundChoice[]>(['system', 'calm'])
  const [ad, setAd] = useState<AdhkarReminders>(loadAdhkarReminders)
  const [ex, setEx] = useState<ExtraReminders>(loadExtraReminders)
  const [pre, setPre] = useState<PreAlert>(loadPreAlert)
  const [occ, setOcc] = useState<OccasionPrefs>(loadOccasions)
  const [wird, setWird] = useState<WirdReminder>(loadWirdReminder)
  const wt = WIRD_REMINDER_TEXT[lang] ?? WIRD_REMINDER_TEXT.ar
  const ot = OCCASION_TEXT[lang] ?? OCCASION_TEXT.ar
  const rt = REMINDER_TEXT[lang] ?? REMINDER_TEXT.ar
  const [msg, setMsg] = useState<string | null>(null)
  // «حساس للوقت» (add-on 0072-add34 §ب5): on the iPhone once the system reports the app able to (the entitlement); on
  // Android always, with its own wording (the entry channel, web/src/native/android/alert-channels.ts).
  const android = isAndroid()
  const tsText = android ? { tsTitle: (ENTRY_TEXT[lang] ?? ENTRY_TEXT.ar).title, tsHint: (ENTRY_TEXT[lang] ?? ENTRY_TEXT.ar).hint } : t
  const [tsOn, setTsOn] = useState<boolean>(loadTimeSensitive)
  const [tsSetting, setTsSetting] = useState<TimeSensitiveSetting | null>(null)
  // each part asks the phone and the server only what it draws (B21 mounts three parts: the manifest read once)
  useEffect(() => {
    if (!timing) return
    let alive = true
    void import('./alert-sounds-device')
      .then((d) => d.timeSensitiveSetting())
      .then((v) => alive && setTsSetting(v), () => undefined)
    return () => {
      alive = false
    }
  }, [timing])
  const toggleTs = async () => {
    const next = !tsOn
    setTsOn(next)
    const d = await import('./device')
    await d.applyTimeSensitive(next, lang).catch(() => undefined)
  }
  useEffect(() => {
    if (!sound) return
    let alive = true
    void import('./alert-sounds-device')
      .then((d) => d.soundChoices())
      .then((c) => alive && c.length > 0 && setOffered(c), () => undefined)
    return () => {
      alive = false
    }
  }, [sound])
  const shown: SoundChoice = offered.includes(choice) ? choice : 'system'
  // Under «صوت تنبيه الصلاة» (add-on 0072-add172 §٣): the phone on silent or in a Focus, when the app can read it; it
  // cannot yet on either system (no native reader of the ring/silent switch or of Focus in the app), so the fixed line
  // of guidance stands (adhan-sheet.ts silentLine).
  // With «الأذان يُسمع دائمًا» on (add-on 0072-add284) the adhan's own settings below say what the silent switch does.
  const silent = loadAdhanPrefs().always !== false ? null : silentLine(null, ADHAN_SHEET_TEXT[lang] ?? ADHAN_SHEET_TEXT.ar)
  const labels: Record<SoundChoice, string> = { system: t.system, calm: t.calm, adhan: t.adhan }

  // «استمع» beside each of the three (add-on 0072-add267 §3): the phone's sound, the calm tone, and the adhan's clip as
  // the four prayers ring it (Fajr rings its own, heard in its row below).
  const at = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const playing = useAdhan()
  const listenKey = (c: SoundChoice) => `alert-sound-${c}`
  const listenOf = (c: SoundChoice): Listen => (c === 'adhan' ? { kind: 'short', prayer: 'dhuhr', muezzin: 'doha' } : { kind: c })
  const hear = async (c: SoundChoice) => {
    setMsg(null)
    if (playing?.prayer === listenKey(c) && playing.status !== 'error') return stopAdhan()
    const sl = await import('./sound-listen')
    if (!(await sl.listen(listenKey(c), listenOf(c), loadAdhanPrefs().volume))) setMsg(at.previewFailed)
  }

  const pick = async (c: SoundChoice) => {
    setChoice(c)
    setMsg(null)
    const d = await import('./device')
    const r = await d.applySoundChoice(c, lang).catch(() => 'fallback' as const)
    if (r === 'fallback') setMsg(t.adhanFailed)
  }
  const apply = async (next: AdhkarReminders) => {
    const d = await import('./device')
    const r = await d.applyAdhkarReminders(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setAd(next)
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }

  const applyExtra = async (next: ExtraReminders) => {
    const d = await import('./device')
    const r = await d.applyExtraReminders(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setEx(next)
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }

  const applyPre = async (next: PreAlert) => {
    const d = await import('./device')
    const r = await d.applyPreAlert(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setPre(next)
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }

  const applyOcc = async (next: OccasionPrefs) => {
    const d = await import('./device')
    const r = await d.applyOccasions(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setOcc(next)
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }
  // The wird's gentle reminder (add-on 0072-add174 §4): off by default; the prayer and the minutes once on.
  const applyWird = async (next: WirdReminder) => {
    const d = await import('./device')
    const r = await d.applyWirdReminder(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setWird(next)
      setMsg(null)
    } else setMsg(r === 'denied' ? t.denied : r === 'no_place' ? t.noPlace : t.error)
  }

  const toggleSeason = (id: OccasionId) => applyOcc({ ...occ, off: occ.off.includes(id) ? occ.off.filter((x) => x !== id) : [...occ.off, id] })

  // One row per optional reminder: its switch, what it says of its time, and its minutes once on.
  const extra = (k: ReminderKind) => {
    const on = ex[k]
    const min = ex[minKey(k)]
    const id = `alert-${k}`
    const when = k === 'friday' ? rt.fridayWhen : k === 'fastBid' ? rt.fastBidWhen : k === 'fastMonThu' ? rt.fastMonThuWhen : rt.nameDayWhen
    return (
      <div className="v2-set-group" key={k}>
        <div className="row">
          <span className="row-label" id={id}>
            {rt[k]}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby={id} data-testid={id} onClick={() => applyExtra({ ...ex, [k]: !on })} />
          </span>
        </div>
        <p className="v2-set-hint">{withMin(when, min, lang)}</p>
        {on && (
          <div className="row row-seg-only">
            <div className="segmented" role="radiogroup" aria-labelledby={id}>
              {EXTRA_MINUTES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={min === m} onClick={() => applyExtra({ ...ex, [minKey(k)]: m })}>
                  {withN(t.minutes, num(m, lang))}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  const reminder = (part: 'morning' | 'evening') => {
    const on = part === 'morning' ? ad.morning : ad.evening
    const min = part === 'morning' ? ad.morningMin : ad.eveningMin
    const id = `alert-${part}`
    return (
      <div className="v2-set-group" key={part}>
        <div className="row">
          <span className="row-label" id={id}>
            {part === 'morning' ? t.morning : t.evening}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby={id} data-testid={id} onClick={() => apply({ ...ad, [part]: !on })} />
          </span>
        </div>
        <p className="v2-set-hint">{withMin(part === 'morning' ? t.morningWhen : t.eveningWhen, min, lang)}</p>
        {on && (
          <div className="row row-seg-only">
            <div className="segmented" role="radiogroup" aria-labelledby={id}>
              {ADHKAR_MINUTES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={min === m} onClick={() => apply({ ...ad, [part === 'morning' ? 'morningMin' : 'eveningMin']: m })}>
                  {withN(t.minutes, num(m, lang))}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <section className="v2-set-section" aria-labelledby={part ? undefined : 'set-alerts'} data-testid={part === 'reminders' ? 'alert-settings-reminders' : part === 'sound' ? 'alert-settings-sound' : 'alert-settings'}>
      {!part && <h3 id="set-alerts">{t.section}</h3>}
      {sound && (
        <>
      <div className="v2-set-group">
        <div className="row">
          <span className="row-label" id="alert-sound">
            {t.prayerSound}
          </span>
        </div>
        <SoundRows
          labelledBy="alert-sound"
          value={shown}
          onPick={(c) => void pick(c as SoundChoice)}
          preview={at.preview}
          stopPreview={at.stopPreview}
          rows={offered.map((c) => ({ value: c, label: labels[c], testid: `alert-sound-${c}`, hearing: playing?.prayer === listenKey(c) && playing.status !== 'error', listen: () => void hear(c) }))}
        />
        {offered.includes('adhan') && (
          <p className="v2-set-hint" data-testid="alert-adhan-note">
            {t.adhanNote}
          </p>
        )}
        {silent && (
          <p className="v2-set-hint" data-testid="alert-silent">
            {silent}
          </p>
        )}
      </div>
      <AdhanSettings lang={lang} legacy={shown} />
        </>
      )}
      {timing && (
        <>
      {(android || (tsSetting && tsSetting !== 'notSupported')) && (
        <div className="v2-set-group" data-testid="alert-ts">
          <div className="row">
            <span className="row-label" id="alert-ts">
              {tsText.tsTitle}
            </span>
            <span className="switch-wrap">
              <button type="button" role="switch" className="switch" aria-checked={tsOn} aria-labelledby="alert-ts" aria-describedby="alert-ts-hint" onClick={toggleTs} />
            </span>
          </div>
          <p className="v2-set-hint" id="alert-ts-hint">
            {tsText.tsHint}
          </p>
          {tsOn && tsSetting === 'disabled' && <p className="v2-set-hint">{t.tsOff}</p>}
        </div>
      )}
      <div className="v2-set-group" data-testid="alert-pre-group">
        <div className="row">
          <span className="row-label" id="alert-pre">
            {t.pre}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={pre.on} aria-labelledby="alert-pre" data-testid="alert-pre" onClick={() => applyPre({ ...pre, on: !pre.on })} />
          </span>
        </div>
        <p className="v2-set-hint">{withMin(t.preWhen, pre.min, lang)}</p>
        {pre.on && (
          <div className="row row-seg-only">
            <div className="segmented" role="radiogroup" aria-labelledby="alert-pre">
              {PRE_MINUTES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={pre.min === m} data-testid={`alert-pre-${m}`} onClick={() => applyPre({ ...pre, min: m })}>
                  {withN(t.minutes, num(m, lang))}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
        </>
      )}
      {reminders && (
        <>
      {reminder('morning')}
      {reminder('evening')}
      {extra('friday')}
      {extra('fastBid')}
      {extra('fastMonThu')}
      {SeasonReminderRows && (
        <Suspense fallback={null}>
          <SeasonReminderRows ex={ex} apply={(next) => void applyExtra(next)} lang={lang} />
        </Suspense>
      )}
      <p className="v2-set-hint" data-testid="alert-fast-note">
        {rt.fastNote}
      </p>
      {extra('nameDay')}
      <div className="v2-set-group" data-testid="alert-wird-group">
        <div className="row">
          <span className="row-label" id="alert-wird">
            {wt.title}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={wird.on} aria-labelledby="alert-wird" data-testid="alert-wird" onClick={() => applyWird({ ...wird, on: !wird.on })} />
          </span>
        </div>
        <p className="v2-set-hint">{withMin(wt.when, wird.min, lang).replace('{p}', TODAY[lang].prayers[wird.prayer])}</p>
        {wird.on && (
          <>
            <div className="row">
              <span className="row-label" id="alert-wird-prayer">
                {wt.afterWhich}
              </span>
            </div>
            <div className="row row-seg-only">
              <div className="segmented" role="radiogroup" aria-labelledby="alert-wird-prayer">
                {WIRD_PRAYERS.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={wird.prayer === p} data-testid={`alert-wird-${p}`} onClick={() => applyWird({ ...wird, prayer: p })}>
                    {TODAY[lang].prayers[p]}
                  </button>
                ))}
              </div>
            </div>
            <div className="row row-seg-only">
              <div className="segmented" role="radiogroup" aria-labelledby="alert-wird">
                {WIRD_MINUTES.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={wird.min === m} data-testid={`alert-wird-min-${m}`} onClick={() => applyWird({ ...wird, min: m })}>
                    {withN(t.minutes, num(m, lang))}
                  </button>
                ))}
              </div>
            </div>
            <p className="v2-set-hint">{wt.note}</p>
          </>
        )}
      </div>
      {/* The calendar's seasons (add-on 0072-add160 §ب10): the one switch, then each season's own once it is on. */}
      <div className="v2-set-group" data-testid="alert-occasions-group">
        <div className="row">
          <span className="row-label" id="alert-occasions">
            {ot.title}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={occ.on} aria-labelledby="alert-occasions" data-testid="alert-occasions" onClick={() => applyOcc({ ...occ, on: !occ.on })} />
          </span>
        </div>
        <p className="v2-set-hint">{ot.hint.replace('{t}', timeOf(new Date(Date.UTC(2026, 0, 1, OCCASION_HOUR)), lang, 'UTC'))}</p>
        {occ.on &&
          OCCASIONS.map((o) => {
            const id = `alert-occasion-${o.id}`
            return (
              <div className="row" key={o.id}>
                <span className="row-label" id={id}>
                  {TODAY[lang].events[o.calendar]}
                </span>
                <span className="switch-wrap">
                  <button type="button" role="switch" className="switch" aria-checked={!occ.off.includes(o.id)} aria-labelledby={id} data-testid={id} onClick={() => toggleSeason(o.id)} />
                </span>
              </div>
            )
          })}
        {occ.on && <p className="v2-set-hint">{ot.others}</p>}
      </div>
      <StorySettings lang={lang} />
        </>
      )}
      {msg && (
        <p className="v2-set-hint" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}
