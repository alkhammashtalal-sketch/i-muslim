// «المنبّه» in the settings of the iPhone app (add-on 0072-add34 §ب6): «منبّه الفجر», off by default, on iOS 26 and
// later only (FajrAlarm.available). Only a tap on its switch turns it on, and that tap is the only moment the system's
// permission is asked. The sound: the phone's usual alarm, or «الأذان مرة» once our server offers the short adhan
// approved (as the alerts' «مطلع الأذان»), downloaded and verified on the phone first. Its device code is imported when
// used, so the web bundle never runs it.
import { useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { num } from '../v2/daily/format'
import { ALARM_TEXT } from './alarm-strings'
import { platform } from './platform'
import { alarmSoundFile, alarmSounds, enableResult, FajrAlarm, loadAlarmPrefs, saveAlarmPrefs, type AlarmPrefs, type AlarmSound } from './fajr-alarm'
import { SoundRows } from './SoundRows'
import { ADHAN_TEXT } from './adhan-strings'
import { loadAdhanPrefs, muezzinFor } from './adhan-prefs'
import { stopAdhan, useAdhan } from '../v2/daily/adhan-player'

export function FajrAlarmSettings({ lang }: { lang: Lang }) {
  const t = ALARM_TEXT[lang] ?? ALARM_TEXT.ar
  const [supported, setSupported] = useState(false)
  const [prefs, setPrefs] = useState<AlarmPrefs>(loadAlarmPrefs)
  const [scheduled, setScheduled] = useState(0)
  const [sounds, setSounds] = useState<AlarmSound[]>(['default'])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const playing = useAdhan()

  useEffect(() => {
    let alive = true
    // The iPhone alone (CLAUDE.md §14), and there iOS 26 (the plugin says): elsewhere nothing is asked and nothing shows.
    if (platform() !== 'ios') return
    FajrAlarm.available().then(
      (r) => {
        if (!alive || !r.supported) return
        setSupported(true)
        setScheduled(r.scheduled)
        // The phone is the truth: the alarm may have been turned off there (Settings) or the app reinstalled.
        setPrefs((p) => (p.on === r.on ? p : { ...p, on: r.on }))
      },
      () => undefined,
    )
    void import('./alert-sounds-device')
      .then((d) => d.serverManifest())
      .then((m) => alive && setSounds(alarmSounds(m)), () => undefined)
    return () => {
      alive = false
    }
  }, [])
  if (!supported) return null

  /** The file for the chosen sound, downloaded and checked when it is the adhan; null is the usual alarm sound. */
  const fileFor = async (s: AlarmSound): Promise<string | null> => {
    if (s !== 'adhan') return null
    const d = await import('./alert-sounds-device')
    const file = alarmSoundFile('adhan', await d.prepareSounds('adhan', lang), muezzinFor(loadAdhanPrefs(), 'fajr'))
    if (!file) setMsg(t.adhanFailed)
    return file
  }

  // The adhan's alarms follow at once (add-on 0072-add284): turned on, the Fajr adhan alarm already set goes, so the two
  // never ring together at Fajr; turned off, it comes back. The enable and disable renew the Fajr alarm alone.
  const replan = () => void import('./device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)

  const toggle = async () => {
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      if (prefs.on) {
        const r = await FajrAlarm.disable()
        setScheduled(r.scheduled)
        const next = { ...prefs, on: false }
        setPrefs(next)
        saveAlarmPrefs(next)
        replan()
        return
      }
      const file = await fileFor(prefs.sound)
      const r = await FajrAlarm.enable({ sound: file, stop: t.stop })
      const res = enableResult(r)
      if (res === 'ok') {
        const next: AlarmPrefs = { ...prefs, on: true, file: file ?? undefined }
        setPrefs(next)
        saveAlarmPrefs(next)
        setScheduled(r.scheduled)
        replan()
      } else setMsg(res === 'denied' ? t.denied : res === 'no_place' ? t.noPlace : t.error)
    } catch {
      setMsg(t.error)
    } finally {
      setBusy(false)
    }
  }

  const pick = async (s: AlarmSound) => {
    setMsg(null)
    const next = { ...prefs, sound: s }
    setPrefs(next)
    saveAlarmPrefs(next)
    if (!prefs.on) return
    const file = await fileFor(s)
    const r = await FajrAlarm.setSound({ sound: file, stop: t.stop }).catch(() => null)
    if (r) {
      setScheduled(r.scheduled)
      const given: AlarmPrefs = { ...next, file: file ?? undefined }
      setPrefs(given)
      saveAlarmPrefs(given)
    }
  }

  // «استمع» beside «الأذان مرة» (add-on 0072-add267 §3): the Fajr adhan the alarm rings, with «الصلاة خير من النوم».
  // The phone's own alarm sound has no file the app can play, so it has none.
  const a = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const LISTEN_KEY = 'alarm-sound-adhan'
  const hearing = playing?.prayer === LISTEN_KEY && playing.status !== 'error'
  const hear = async () => {
    setMsg(null)
    if (hearing) return stopAdhan()
    const sl = await import('./sound-listen')
    if (!(await sl.listen(LISTEN_KEY, { kind: 'short', prayer: 'fajr', muezzin: muezzinFor(loadAdhanPrefs(), 'fajr') }, loadAdhanPrefs().volume))) setMsg(a.previewFailed)
  }

  const shown: AlarmSound = sounds.includes(prefs.sound) ? prefs.sound : 'default'
  const labels: Record<AlarmSound, string> = { default: t.soundDefault, adhan: t.soundAdhan }
  return (
    <section className="v2-set-section" aria-labelledby="set-alarm" data-testid="alarm-settings">
      <h3 id="set-alarm">{t.section}</h3>
      <div className="v2-set-group">
        <div className="row">
          <span className="row-label" id="alarm-fajr">
            {t.alarm}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={prefs.on} aria-labelledby="alarm-fajr" aria-describedby="alarm-fajr-hint" aria-busy={busy} data-testid="alarm-fajr" onClick={toggle} />
          </span>
        </div>
        <p className="v2-set-hint" id="alarm-fajr-hint">
          {t.alarmHint}
        </p>
        {prefs.on && scheduled > 0 && <p className="v2-set-hint">{t.scheduled.replace('{n}', num(scheduled, lang))}</p>}
        {prefs.on && (
          <>
            <div className="row">
              <span className="row-label" id="alarm-sound">
                {t.sound}
              </span>
            </div>
            <SoundRows
              labelledBy="alarm-sound"
              value={shown}
              onPick={(s) => void pick(s as AlarmSound)}
              preview={a.preview}
              stopPreview={a.stopPreview}
              rows={sounds.map((s) => ({ value: s, label: labels[s], testid: `alarm-sound-${s}`, ...(s === 'adhan' ? { hearing, listen: () => void hear() } : {}) }))}
            />
            {shown === 'adhan' && <p className="v2-set-hint">{t.adhanNote}</p>}
          </>
        )}
      </div>
      {msg && (
        <p className="v2-set-hint" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}
