// «لكل صلاة صوتها» in the settings of the iOS/Android app (add-ons 0072-add161 §١, 0072-add163 §٣): under «صوت تنبيه
// الصلاة», each of the five prayers with its own choice of seven (the phone's sound, the full adhan, its opening, the calm
// tone, the spoken reminder, vibrate only, silent), its muezzin named by place, a «استمع» for every sound, the volume,
// and the iqama reminder. A prayer the person has not touched shows, and rings, the setting above it, as before.
// The device code is imported when used, so the web bundle never runs it.
import { useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { num } from '../v2/daily/format'
import { stopAdhan, toggleAdhan, useAdhan } from '../v2/daily/adhan-player'
import { EMPTY_MANIFEST, usable, type SoundChoice, type SoundManifest } from './alert-sounds'
import type { DeviceVoice } from './alert-sounds-device'
import { ADHAN_MODES, IQAMA_MINUTES, loadAdhanPrefs, modeFor, muezzinFor, PRAYERS, VOLUME_STEPS, withMode, withMuezzin, type AdhanMode, type AdhanPrefs, type Muezzin, type Prayer } from './adhan-prefs'
import { alarmId, fullId, muezzinsFor, shortId } from './adhan-sound'
import { ADHAN_TEXT, prayerName } from './adhan-strings'
import { isAndroid, platform } from './platform'
import { ALERT_TEXT, withMin } from './alert-strings'
import { numberLocale } from '../i18n'
import { anyPrayerBell, previewOpts, TEST_SECONDS } from './adhan-try'
import { ADHAN_TRY_TEXT } from './adhan-try-strings'
import { loadPushPrefs } from '../v2/daily/push'
import './adhan-settings.css'

/** The modes a prayer may take on this phone: the recorded ones only when a recording for it is offered. */
export function offeredModes(m: SoundManifest, prayer: Prayer, os: 'ios' | 'android'): AdhanMode[] {
  const z = muezzinsFor(m, prayer, os)
  return ADHAN_MODES.filter((x) => (x === 'full' ? z.some((y) => usable(m, fullId(prayer, y), os)) : x === 'short' ? z.some((y) => usable(m, shortId(prayer, y), os)) : true))
}

/** The voice's label without its name (CLAUDE.md §14: no person's name; a system voice is called by one): «رجل ١ · محسّن». */
export function voiceLabels(voices: DeviceVoice[], t: (typeof ADHAN_TEXT)['ar'], lang: Lang): { id: string; label: string }[] {
  const seen: Record<string, number> = {}
  return voices.map((v) => {
    const g = v.gender === 'male' ? t.voiceMale : v.gender === 'female' ? t.voiceFemale : t.voice
    seen[g] = (seen[g] ?? 0) + 1
    return { id: v.id, label: `${g} ${num(seen[g], lang)}${v.quality === 'default' ? '' : ` · ${t.voiceEnhanced}`}` }
  })
}

export function AdhanSettings({ lang, legacy }: { lang: Lang; legacy: SoundChoice }) {
  const t = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const os = platform()
  const [prefs, setPrefs] = useState<AdhanPrefs>(loadAdhanPrefs)
  const [open, setOpen] = useState<Prayer | null>(null)
  const [m, setM] = useState<SoundManifest>(EMPTY_MANIFEST)
  const [alarm, setAlarm] = useState<'none' | 'ok' | 'denied'>('none')
  const [exact, setExact] = useState<boolean | null>(null)
  const [explain, setExplain] = useState(false)
  const [voices, setVoices] = useState<DeviceVoice[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const playing = useAdhan()
  // «جرّب الأذان الآن» and the honest line (add-on 0072-add248 §2.3, §2.4); the app's notification sound setting.
  const tt = ADHAN_TRY_TEXT[lang] ?? ADHAN_TRY_TEXT.ar
  const [trying, setTrying] = useState(false)
  const [tryMsg, setTryMsg] = useState<string | null>(null)
  const [soundOff, setSoundOff] = useState(false)
  const bellsOn = anyPrayerBell(loadPushPrefs().bells)

  useEffect(() => {
    let alive = true
    void import('./alert-sounds-device')
      .then((d) => d.serverManifest())
      .then((x) => alive && setM(x), () => undefined)
    if (os === 'ios') {
      // What the system holds for the app, in the log (§1.3), and whether its notification sounds are off.
      void import('./adhan-try-device')
        .then((d) => d.adhanDiagnose())
        .then((r) => alive && setSoundOff(r?.sound === 'disabled'), () => undefined)
    }
    if (os === 'ios')
      void import('./adhan-alarm-ios')
        .then((a) => a.AdhanAlarm.available())
        .then((r) => alive && setAlarm(!r.supported ? 'none' : r.auth === 'denied' ? 'denied' : 'ok'), () => undefined)
    if (isAndroid()) {
      const check = () =>
        void import('./android/adhan-alarm')
          .then((a) => a.exactAllowed())
          .then((v) => alive && setExact(v), () => undefined)
      check()
      // Back from the system's «Alarms & reminders»: read the grant again and plan again.
      const back = () => {
        if (document.visibilityState !== 'visible') return
        check()
        void import('./device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
      }
      document.addEventListener('visibilitychange', back)
      return () => {
        alive = false
        document.removeEventListener('visibilitychange', back)
      }
    }
    return () => {
      alive = false
    }
  }, [os, lang])

  const wantsVoices = PRAYERS.some((p) => modeFor(prefs, p, legacy) === 'spoken')
  useEffect(() => {
    if (!wantsVoices || voices !== null || os === 'web') return
    let alive = true
    void import('./adhan-device')
      .then((d) => d.deviceVoices(lang))
      .then((v) => alive && setVoices(v), () => alive && setVoices([]))
    return () => {
      alive = false
    }
  }, [wantsVoices, voices, lang, os])

  if (os === 'web') return null
  const nos = os

  const apply = async (next: AdhanPrefs, ask = false) => {
    setPrefs(next)
    setMsg(null)
    const d = await import('./device')
    const r = await d.applyAdhanPrefs(next, lang, ask).catch(() => null)
    if (r?.denied) {
      setAlarm('denied')
      setMsg(t.alarmDenied)
    }
  }

  const pickMode = (p: Prayer, mode: AdhanMode) => {
    const next = withMode(prefs, p, mode)
    if (mode === 'full' && isAndroid() && exact === false) setExplain(true)
    void apply(next, mode === 'full')
  }

  const iqama = async (next: AdhanPrefs) => {
    const d = await import('./device')
    const r = await d.applyIqama(next, lang).catch(() => 'error' as const)
    if (r === 'ok') {
      setPrefs(next)
      setMsg(null)
    } else {
      const a = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
      setMsg(r === 'denied' ? a.denied : r === 'no_place' ? a.noPlace : a.error)
    }
  }

  /** «استمع»: the recorded ones stream from our server inside the app (the short one is the recording's opening); the
   *  calm tone and the spoken reminder play from the phone. Pressed again, it stops. On the iPhone (add-on 0072-add248
   *  §2.1) all play natively under .playback: the opening from its file on the phone (the Doha one is carried in the
   *  app, so no connection is needed), the full adhan streamed with that opening behind it. */
  const preview = async (p: Prayer, mode: AdhanMode) => {
    const key = `preview-${p}-${mode}`
    if (busy === key || playing?.prayer === key) {
      stopAdhan()
      setBusy(null)
      void import('./alert-sounds-device').then((d) => d.AlertSounds.stopPreview()).catch(() => undefined)
      return
    }
    setMsg(null)
    const z = muezzinFor(prefs, p)
    if (mode === 'full' || mode === 'short') {
      const full = usable(m, fullId(p, z), nos) ?? usable(m, fullId(p, 'doha'), nos)
      const f = full?.files.ios ?? full?.files.android
      const clip = usable(m, shortId(p, z), nos)?.files[nos]
      if (nos === 'ios') {
        const ready = await import('./adhan-try-device').then((d) => d.readyNow(), () => ({}) as Record<string, string>)
        const o = previewOpts(mode, p, z, ready, clip?.seconds, prefs.volume)
        if (!f && !('local' in o) && !('fallback' in o)) return setMsg(t.previewFailed)
        toggleAdhan(key, f?.path ?? '', o)
        return
      }
      if (!f) return setMsg(t.previewFailed)
      toggleAdhan(key, f.path, { volume: prefs.volume, stopAfter: mode === 'short' ? (clip?.seconds ?? 20) : undefined })
      return
    }
    stopAdhan()
    setBusy(key)
    try {
      const d = await import('./alert-sounds-device')
      if (mode === 'calm') await d.AlertSounds.preview({ calm: true, volume: prefs.volume })
      if (mode === 'spoken') {
        const a = await import('./adhan-device')
        const ready = await a.makeSpoken(p, lang, prefs.voice[lang], {})
        const name = ready[`spoken-${p}-${lang}`]
        if (!name) throw new Error('no voice')
        await d.AlertSounds.preview({ name, volume: prefs.volume })
      }
    } catch {
      setMsg(mode === 'spoken' ? t.noVoice : t.previewFailed)
    } finally {
      setBusy(null)
    }
  }

  // The alarm is said only when it can ring: AlarmKit allowed and the prayer's alarm file offered (add-on 0072-add248 §1.4:
  // build 31 said «بمنبّه من النظام» while the manifest held no alarm file, so the opening alone rang).
  const fullHint = (p: Prayer) => {
    if (isAndroid()) return exact === false ? t.fullFallback : t.fullAndroid
    const file = !!usable(m, alarmId(p, muezzinFor(prefs, p)), 'ios')
    return alarm === 'ok' && file ? t.fullAlarm : alarm === 'denied' ? t.alarmDenied : t.fullFallback
  }

  const tryNow = async () => {
    setTrying(true)
    setTryMsg(null)
    const d = await import('./adhan-try-device')
    const r = await d.testAdhanNow(lang).catch(() => 'error' as const)
    setTrying(false)
    const a = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
    if (r === 'soundOff') setSoundOff(true)
    setTryMsg(r === 'ok' || r === 'soundOff' ? tt.testSoon.replace('{n}', num(TEST_SECONDS, lang)) : r === 'denied' ? a.denied : a.error)
  }

  const panel = (p: Prayer) => {
    const mode = modeFor(prefs, p, legacy)
    const modes = offeredModes(m, p, nos)
    const shown = modes.includes(mode) ? mode : 'system'
    const places = muezzinsFor(m, p, nos)
    const z = muezzinFor(prefs, p)
    const id = `adhan-${p}`
    const canHear = shown === 'full' || shown === 'short' || shown === 'calm' || shown === 'spoken'
    const hearing = busy === `preview-${p}-${shown}` || playing?.prayer === `preview-${p}-${shown}`
    return (
      <div className="adhan-panel" id={`${id}-panel`} data-testid={`${id}-panel`}>
        <div className="row row-seg-only">
          <div className="segmented" role="radiogroup" aria-labelledby={`${id}-label`}>
            {modes.map((x) => (
              <button key={x} type="button" role="radio" aria-checked={shown === x} data-testid={`${id}-mode-${x}`} onClick={() => pickMode(p, x)}>
                {t.modes[x]}
              </button>
            ))}
          </div>
        </div>
        {(shown === 'full' || shown === 'short') && places.length > 0 && (
          <>
            <div className="row">
              <span className="row-label" id={`${id}-muezzin`}>
                {t.muezzin}
              </span>
            </div>
            <div className="row row-seg-only">
              <div className="segmented" role="radiogroup" aria-labelledby={`${id}-muezzin`}>
                {places.map((y: Muezzin) => (
                  <button key={y} type="button" role="radio" aria-checked={(places.includes(z) ? z : places[0]) === y} data-testid={`${id}-muezzin-${y}`} onClick={() => void apply(withMuezzin(prefs, p, y))}>
                    {t.places[y]}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {shown === 'spoken' && voices && voices.length > 0 && (
          <>
            <div className="row">
              <span className="row-label" id={`${id}-voice`}>
                {t.voice}
              </span>
            </div>
            <div className="row row-seg-only">
              <div className="segmented" role="radiogroup" aria-labelledby={`${id}-voice`}>
                <button type="button" role="radio" aria-checked={!prefs.voice[lang]} onClick={() => void apply({ ...prefs, voice: Object.fromEntries(Object.entries(prefs.voice).filter(([k]) => k !== lang)) })}>
                  {t.voiceDefault}
                </button>
                {voiceLabels(voices, t, lang).map((v) => (
                  <button key={v.id} type="button" role="radio" aria-checked={prefs.voice[lang] === v.id} onClick={() => void apply({ ...prefs, voice: { ...prefs.voice, [lang]: v.id } })}>
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {canHear && (
          <div className="row adhan-hear">
            <button type="button" className="text-link" aria-pressed={hearing} data-testid={`${id}-preview`} onClick={() => void preview(p, shown)}>
              {hearing ? t.stopPreview : t.preview}
            </button>
          </div>
        )}
        {shown === 'full' && <p className="v2-set-hint">{fullHint(p)}</p>}
        {shown === 'spoken' && <p className="v2-set-hint">{voices && voices.length === 0 ? t.noVoice : t.spokenHint}</p>}
        {shown === 'vibrate' && os === 'ios' && <p className="v2-set-hint">{t.vibrateIos}</p>}
      </div>
    )
  }

  const pct = (v: number) => new Intl.NumberFormat(numberLocale(lang), { style: 'percent' }).format(v)
  return (
    <div className="v2-set-group adhan-settings" data-testid="adhan-settings">
      <div className="row">
        <span className="row-label" id="adhan-section">
          {t.section}
        </span>
      </div>
      <p className="v2-set-hint">{t.intro}</p>
      {os === 'ios' && (
        <>
          <p className="v2-set-hint" data-testid="adhan-help">
            {tt.help}
          </p>
          {!bellsOn && (
            <p className="v2-set-hint" data-testid="adhan-bells-off">
              {tt.bellsOff}
            </p>
          )}
          {soundOff && (
            <p className="v2-set-hint" data-testid="adhan-sound-off">
              {tt.soundOff}
            </p>
          )}
          <div className="row adhan-hear">
            <button type="button" className="text-link" disabled={trying} data-testid="adhan-try" onClick={() => void tryNow()}>
              {tt.test}
            </button>
          </div>
          {tryMsg && (
            <p className="v2-set-hint" role="status" data-testid="adhan-try-msg">
              {tryMsg}
            </p>
          )}
        </>
      )}
      {PRAYERS.map((p) => {
        const mode = modeFor(prefs, p, legacy)
        const isOpen = open === p
        return (
          <div key={p} className="adhan-prayer">
            <button type="button" className="row adhan-row" aria-expanded={isOpen} aria-controls={`adhan-${p}-panel`} data-testid={`adhan-${p}`} onClick={() => setOpen(isOpen ? null : p)}>
              <span className="row-label" id={`adhan-${p}-label`}>
                {prayerName(lang, p)}
              </span>
              <span className="adhan-now">{t.modes[offeredModes(m, p, nos).includes(mode) ? mode : 'system']}</span>
            </button>
            {isOpen && panel(p)}
          </div>
        )
      })}
      {explain && (
        <div className="adhan-explain" role="group" aria-labelledby="adhan-exact-title" data-testid="adhan-exact">
          <p className="row-label" id="adhan-exact-title">
            {t.exactTitle}
          </p>
          <p className="v2-set-hint">{t.exactWhy}</p>
          <div className="adhan-explain-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setExplain(false)
                void import('./android/adhan-alarm').then((a) => a.AdhanService.openExactSettings()).catch(() => undefined)
              }}
            >
              {t.exactOpen}
            </button>
            <button type="button" className="text-link" onClick={() => setExplain(false)}>
              {t.exactLater}
            </button>
          </div>
        </div>
      )}
      <div className="row">
        <span className="row-label" id="adhan-volume">
          {t.volume}
        </span>
      </div>
      <div className="row row-seg-only">
        <div className="segmented" role="radiogroup" aria-labelledby="adhan-volume">
          {VOLUME_STEPS.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={prefs.volume === v} data-testid={`adhan-volume-${v * 100}`} onClick={() => void apply({ ...prefs, volume: v })}>
              {pct(v)}
            </button>
          ))}
        </div>
      </div>
      <p className="v2-set-hint">{t.volumeHint}</p>
      <div className="row">
        <span className="row-label" id="adhan-iqama">
          {t.iqama}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={prefs.iqama.on} aria-labelledby="adhan-iqama" data-testid="adhan-iqama" onClick={() => void iqama({ ...prefs, iqama: { ...prefs.iqama, on: !prefs.iqama.on } })} />
        </span>
      </div>
      {prefs.iqama.on &&
        PRAYERS.map((p) => (
          <div className="row" key={p}>
            <label className="row-label" htmlFor={`adhan-iqama-${p}`}>
              {prayerName(lang, p)}
            </label>
            <select id={`adhan-iqama-${p}`} className="adhan-select" value={prefs.iqama.min[p]} onChange={(e) => void iqama({ ...prefs, iqama: { ...prefs.iqama, min: { ...prefs.iqama.min, [p]: Number(e.target.value) } } })}>
              {IQAMA_MINUTES.map((n) => (
                <option key={n} value={n}>
                  {withMin(t.iqamaWhen, n, lang)}
                </option>
              ))}
            </select>
          </div>
        ))}
      {msg && (
        <p className="v2-set-hint" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}
