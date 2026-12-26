// «لكل صلاة صوتها» in the settings of the iOS/Android app (add-ons 0072-add161 §١, 0072-add163 §٣): under «صوت تنبيه
// الصلاة», each of the five prayers with its own choice of seven (the phone's sound, the full adhan, its opening, the calm
// tone, the spoken reminder, vibrate only, silent), its muezzin named by place, a «استمع» beside every choice that makes
// a sound (add-on 0072-add267 §3, SoundRows.tsx and sound-listen.ts), the volume, and the iqama reminder. A prayer the person has not touched shows, and rings, the setting above it, as before.
// The device code is imported when used, so the web bundle never runs it.
import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { num } from '../v2/daily/format'
import { stopAdhan, useAdhan } from '../v2/daily/adhan-player'
import { EMPTY_MANIFEST, usable, type SoundChoice, type SoundManifest } from './alert-sounds'
import type { DeviceVoice } from './alert-sounds-device'
import { ADHAN_MODES, DEFAULT_MUEZZIN, IQAMA_MINUTES, loadAdhanPrefs, modeFor, MUEZZINS, muezzinFor, PRAYERS, SIMPLE, simpleOf, VOLUME_STEPS, withMode, withMuezzin, withSimple, type AdhanMode, type AdhanPrefs, type Muezzin, type Prayer, type Simple } from './adhan-prefs'
import { alarmId, fullId, fullOnly, muezzinsFor, shortId } from './adhan-sound'
import { ADHAN_TEXT, prayerName, tathwibLabel } from './adhan-strings'
import { MUEZZIN_INFO, muezzinName } from './muezzins'
import '../v2/reading/ReciterAvatar.css'
import { isAndroid, platform } from './platform'
import { ALERT_TEXT, withMin } from './alert-strings'
import { numberLocale } from '../i18n'
import { countSepOf } from '../i18n/digits'
import { anyPrayerBell, TEST_SECONDS } from './adhan-try'
import { ADHAN_TRY_TEXT } from './adhan-try-strings'
import { loadPushPrefs } from '../v2/daily/push'
import { SoundRows } from './SoundRows'
import type { Listen } from './sound-listen'
import './adhan-settings.css'
import '../components/settings-fit.css'
import './adhan-always.css'
import { checkText } from './adhan-check-strings'

// «فحص الأذان» (add-on 0072-add284): read only when the adhan settings show, never before the first screen.
const AdhanCheck = lazy(() => import('./AdhanCheck').then((m) => ({ default: m.AdhanCheck })))

/** The modes a prayer may take on this phone: the recorded ones only when a recording for it is offered. */
export function offeredModes(m: SoundManifest, prayer: Prayer, os: 'ios' | 'android'): AdhanMode[] {
  const z = muezzinsFor(m, prayer, os)
  return ADHAN_MODES.filter((x) => (x === 'full' ? z.some((y) => usable(m, fullId(prayer, y), os)) : x === 'short' ? z.some((y) => usable(m, shortId(prayer, y), os)) : true))
}

/** The muezzins offered for the five prayers at once, at the top of the adhan settings (add-on 0072-add273 §1, Talal 2 Dec
 *  15:30: «ما في أي اختيار لأي مؤذن آخر»). In build 34 the choice was only inside a prayer's closed row, and only while
 *  that prayer's sound was «الأذان كاملًا» or «مطلع الأذان» (so never under «صوت النظام», the default). Here: whoever
 *  can ring every prayer in its own mode (a full-only muezzin while all five are «الأذان كاملًا»), Fajr by his own Fajr
 *  recording. Pure: worker/test/adhan-273.test.ts. */
export function allMuezzins(m: SoundManifest, prefs: AdhanPrefs, legacy: SoundChoice, os: 'ios' | 'android'): Muezzin[] {
  return MUEZZINS.filter((z) => PRAYERS.every((p) => muezzinsFor(m, p, os, modeFor(prefs, p, legacy) === 'full' ? 'full' : 'short').includes(z)))
}

/** The muezzin the five share, or null when they differ (no row is marked then). */
export function sharedMuezzin(prefs: AdhanPrefs): Muezzin | null {
  const zs = new Set(PRAYERS.map((p) => muezzinFor(prefs, p)))
  return zs.size === 1 ? [...zs][0] : null
}

/** A muezzin picked at the top: his for the five prayers; and a prayer still on «صوت النظام» takes his opening clip
 *  («مطلع الأذان», under 30 s), since picking a voice means wanting to hear it (add-on 0072-add273 §1, the
 *  coordinator's direction). The calm tone, the spoken reminder, vibrate and silent stay as chosen. */
export function withMuezzinAll(prefs: AdhanPrefs, legacy: SoundChoice, z: Muezzin): AdhanPrefs {
  let next = prefs
  for (const p of PRAYERS) {
    next = withMuezzin(next, p, z)
    // A prayer that follows «صوت النظام» takes his opening as its own choice, whether or not «الأذان يُسمع دائمًا»
    // already reads it as the adhan (add-on 0072-add284), so turning that switch off later keeps his voice.
    if (modeFor({ ...next, always: false }, p, legacy) === 'system') next = withMode(next, p, 'short')
  }
  return next
}

/** What his Fajr «استمع» plays: his Fajr clip, «الصلاة خير من النوم» twice (add-on 0072-add267 §1), or his full Fajr
 *  adhan when he has no clip (a full-only muezzin); never another voice's or the regular adhan's. */
export const fajrListenMode = (m: SoundManifest, z: Muezzin, os: 'ios' | 'android'): 'short' | 'full' => (usable(m, shortId('fajr', z), os) ? 'short' : 'full')

/** A mode's name in a prayer's row: Fajr's short clip is «مطلع أذان الفجر», since it carries «الصلاة خير من النوم»
 *  (add-on 0072-add267 §1, Talal 1 Dec 03:03); every other row keeps «مطلع الأذان». */
export const modeLabel = (t: (typeof ADHAN_TEXT)['ar'], prayer: Prayer, mode: AdhanMode, lang = 'ar'): string =>
  prayer === 'fajr' && mode === 'short' ? tathwibLabel(lang) : t.modes[mode]

/** The voice's label without its name (CLAUDE.md §14: no person's name; a system voice is called by one): «رجل ١، محسّن» (the comma beside a number whose zero is a dot, i18n/digits.ts countSepOf). */
export function voiceLabels(voices: DeviceVoice[], t: (typeof ADHAN_TEXT)['ar'], lang: Lang): { id: string; label: string }[] {
  const seen: Record<string, number> = {}
  return voices.map((v) => {
    const g = v.gender === 'male' ? t.voiceMale : v.gender === 'female' ? t.voiceFemale : t.voice
    seen[g] = (seen[g] ?? 0) + 1
    return { id: v.id, label: `${g} ${num(seen[g], lang)}${v.quality === 'default' ? '' : `${countSepOf(lang)}${t.voiceEnhanced}`}` }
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
  // «الأذان يُسمع دائمًا» (add-on 0072-add284): AlarmKit on this iPhone and its permission; the answer after «جرّب الآن».
  const c = checkText(lang)
  const [kit, setKit] = useState<{ supported: boolean; auth: string } | null>(null)
  const [asked, setAsked] = useState(false)
  const [heard, setHeard] = useState<'yes' | 'no' | null>(null)
  const [nonce, setNonce] = useState(0)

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
        .then((r) => {
          if (!alive) return
          setAlarm(!r.supported ? 'none' : r.auth === 'denied' ? 'denied' : 'ok')
          setKit({ supported: r.supported, auth: r.auth })
        }, () => undefined)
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
    // A full-only muezzin (decision 425) leaves with «الأذان كاملًا»: the other modes ring Doha's, the default.
    const z = muezzinFor(prefs, p)
    const next = withMode(mode !== 'full' && fullOnly(m, z, nos) ? withMuezzin(prefs, p, DEFAULT_MUEZZIN) : prefs, p, mode)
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

  /** «استمع» beside a choice (add-on 0072-add267 §3): the phone's sound, the calm tone, the prayer's own clip and full
   *  adhan (Fajr's with «الصلاة خير من النوم», never the regular one), and the spoken reminder made on the phone first.
   *  All through the app's one player (sound-listen.ts): one sound at a time, a second tap stops it, and on the iPhone
   *  natively under .playback, so the silent switch does not mute it. */
  const listenOf = (p: Prayer, mode: AdhanMode): Listen | 'spoken' | null => {
    const z = muezzinFor(prefs, p)
    if (mode === 'system' || mode === 'calm') return { kind: mode }
    if (mode === 'full' || mode === 'short') return { kind: mode, prayer: p, muezzin: z }
    return mode === 'spoken' ? 'spoken' : null
  }
  const keyOf = (p: Prayer, mode: AdhanMode) => `preview-${p}-${mode}`
  const preview = async (p: Prayer, mode: AdhanMode) => {
    const key = keyOf(p, mode)
    if (busy === key || playing?.prayer === key) {
      stopAdhan()
      setBusy(null)
      return
    }
    setMsg(null)
    const what = listenOf(p, mode)
    if (!what) return
    const sl = await import('./sound-listen')
    if (what !== 'spoken') {
      if (!(await sl.listen(key, what, prefs.volume))) setMsg(t.previewFailed)
      return
    }
    stopAdhan()
    setBusy(key)
    try {
      const a = await import('./adhan-device')
      const ready = await a.makeSpoken(p, lang, prefs.voice[lang], {})
      const name = ready[`spoken-${p}-${lang}`]
      if (!name) throw new Error('no voice')
      setBusy(null)
      if (!(await sl.listen(key, { kind: 'file', name }, prefs.volume))) setMsg(t.previewFailed)
    } catch {
      setBusy(null)
      setMsg(t.noVoice)
    }
  }

  /** «استمع» beside a muezzin (decision 425): his clip or full adhan for this prayer, whoever is chosen. */
  const previewMuezzin = async (p: Prayer, mode: 'full' | 'short', y: Muezzin) => {
    const key = `${keyOf(p, mode)}-${y}`
    if (playing?.prayer === key) {
      stopAdhan()
      return
    }
    setMsg(null)
    const sl = await import('./sound-listen')
    if (!(await sl.listen(key, { kind: mode, prayer: p, muezzin: y }, prefs.volume))) setMsg(t.previewFailed)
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
    setAsked(false)
    setHeard(null)
    const d = await import('./adhan-check-device')
    // The open prayer's own sound (Fajr its clip with «الصلاة خير من النوم», add-on 0072-add267 §1), else Dhuhr's; with
    // the settings as they are now (the scheduler's own rule), and the alarm beside it where it rings (add-on 0072-add284).
    const r = await d.tryAdhan(lang, open ?? 'dhuhr').catch(() => ({ notified: 'error' as const, alarm: false }))
    setTrying(false)
    const a = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
    if (r.notified === 'soundOff') setSoundOff(true)
    setTryMsg(r.notified === 'ok' || r.notified === 'soundOff' ? tt.testSoon.replace('{n}', num(TEST_SECONDS, lang)) : r.notified === 'denied' ? a.denied : a.error)
    // Once it has rung: did the muezzin's voice come, or the system's tone (AlarmKit's known fallback)? Asked at once,
    // so the question waits on the screen while the app is away.
    if (r.alarm) setAsked(true)
  }

  /** The answer after «جرّب الآن»: «لا» keeps the adhan in the notifications beside the alarm on this phone. */
  const answer = async (h: 'yes' | 'no') => {
    setHeard(h)
    if (os !== 'ios') return
    const [{ AdhanAlarm }, { alwaysAlarmItems }, { ADHAN_TEXT: AT }] = await Promise.all([import('./adhan-alarm-ios'), import('./adhan-always'), import('./adhan-strings')])
    const items = alwaysAlarmItems(prefs, legacy, new Set(loadPushPrefs().bells))
    await AdhanAlarm.configure({ prayers: items, stop: (AT[lang] ?? AT.ar).stop, ask: false, keepSound: h === 'no' }).catch(() => undefined)
    setNonce((n) => n + 1)
  }

  const setAlways = async (on: boolean) => {
    const next = { ...prefs, always: on }
    if (on && os === 'ios' && kit?.supported && kit.auth === 'notDetermined') {
      // The switch turned on by the person's tap: the system's prompt for the alarm, once.
      const d = await import('./adhan-check-device')
      const auth = await d.allowAlarm(lang).catch(() => 'notDetermined')
      setKit({ supported: true, auth })
    }
    await apply(next)
    setNonce((n) => n + 1)
  }

  const allowAlarm = async () => {
    const d = await import('./adhan-check-device')
    const auth = await d.allowAlarm(lang).catch(() => 'notDetermined')
    setKit((k) => (k ? { ...k, auth } : k))
    if (auth === 'denied') await d.runFix('settings', lang, () => undefined).catch(() => undefined)
    setNonce((n) => n + 1)
  }

  const panel = (p: Prayer) => {
    const mode = modeFor(prefs, p, legacy)
    const modes = offeredModes(m, p, nos)
    const shown = modes.includes(mode) ? mode : 'system'
    const places = muezzinsFor(m, p, nos, shown)
    const z = muezzinFor(prefs, p)
    const id = `adhan-${p}`
    const hearing = (x: AdhanMode) => busy === keyOf(p, x) || (playing?.prayer === keyOf(p, x) && playing.status !== 'error')
    return (
      <div className="adhan-panel" id={`${id}-panel`} data-testid={`${id}-panel`}>
        <SoundRows
          labelledBy={`${id}-label`}
          value={shown}
          onPick={(x) => pickMode(p, x as AdhanMode)}
          preview={t.preview}
          stopPreview={t.stopPreview}
          rows={modes.map((x) => ({ value: x, label: modeLabel(t, p, x, lang), testid: `${id}-mode-${x}`, hearing: hearing(x), ...(listenOf(p, x) ? { listen: () => void preview(p, x) } : {}) }))}
        />
        {(shown === 'full' || shown === 'short') && places.length > 0 && (
          <>
            <div className="row">
              <span className="row-label" id={`${id}-muezzin`}>
                {t.muezzin}
              </span>
            </div>
            {/* Like the reciters' list (decision 425): each muezzin by his name and his mosque beside his medallion, Doha's
                recording (the default) by its place; «استمع» plays his own clip or full adhan for this prayer. */}
            <div className="sound-rows" role="radiogroup" aria-labelledby={`${id}-muezzin`} data-testid={`${id}-muezzins`}>
              {places.map((y: Muezzin) => {
                const name = muezzinName(y, lang) ?? t.places[y as 'doha' | 'egypt']
                const info = MUEZZIN_INFO[y]
                const lk = `${keyOf(p, shown)}-${y}`
                const on = busy === lk || (playing?.prayer === lk && playing.status !== 'error')
                return (
                  <div key={y} className="sound-row is-muezzin">
                    <button type="button" role="radio" className="sound-pick muezzin-pick" aria-checked={(places.includes(z) ? z : places[0]) === y} data-testid={`${id}-muezzin-${y}`} onClick={() => void apply(withMuezzin(prefs, p, y))}>
                      <span className="rd-avatar is-small" aria-hidden="true" data-initial={name.trim().replace(/^ال/, '').charAt(0)} />
                      <span className="muezzin-text">
                        <span className="muezzin-name">{name}</span>
                        {info && <span className="muezzin-sub">{t.mosques[info.mosque]}</span>}
                        {fullOnly(m, y, nos) && <span className="muezzin-sub">{t.modes.full}</span>}
                      </span>
                    </button>
                    <button type="button" className="text-link sound-listen" aria-pressed={on} aria-label={`${on ? t.stopPreview : t.preview}: ${name}`} data-testid={`${id}-muezzin-${y}-listen`} onClick={() => void previewMuezzin(p, shown as 'full' | 'short', y)}>
                      {on ? t.stopPreview : t.preview}
                    </button>
                  </div>
                )
              })}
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
        {shown === 'full' && <p className="v2-set-hint">{fullHint(p)}</p>}
        {shown === 'spoken' && <p className="v2-set-hint">{voices && voices.length === 0 ? t.noVoice : t.spokenHint}</p>}
        {shown === 'vibrate' && os === 'ios' && <p className="v2-set-hint">{t.vibrateIos}</p>}
      </div>
    )
  }

  const all = allMuezzins(m, prefs, legacy, nos)
  const shared = sharedMuezzin(prefs)
  const fajrZ = muezzinFor(prefs, 'fajr')
  const onFull = playing?.prayer === `${keyOf('fajr', 'full')}-${fajrZ}` && playing.status !== 'error'
  const pct = (v: number) => new Intl.NumberFormat(numberLocale(lang), { style: 'percent' }).format(v)
  return (
    <div className="v2-set-group adhan-settings" data-testid="adhan-settings">
      <div className="row">
        <span className="row-label" id="adhan-section">
          {t.section}
        </span>
      </div>
      <p className="v2-set-hint">{t.intro}</p>
      {/* «الأذان يُسمع دائمًا (حتى على الصامت)» (add-on 0072-add284, Talal 4 Dec 18:43): on by default; only this switch
          turns it off. */}
      <div className="row">
        <span className="row-label" id="adhan-always">
          {c.always}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={prefs.always !== false} aria-labelledby="adhan-always" data-testid="adhan-always" onClick={() => void setAlways(prefs.always === false)} />
        </span>
      </div>
      {prefs.always !== false && (
        <p className="v2-set-hint" data-testid="adhan-always-hint">
          {isAndroid() ? c.alwaysAndroid : kit?.supported ? c.alwaysHint : c.alwaysOld}
        </p>
      )}
      {prefs.always !== false && os === 'ios' && kit?.supported && kit.auth !== 'authorized' && (
        <div className="adhan-ask">
          <button type="button" className="btn" data-testid="adhan-always-allow" onClick={() => void allowAlarm()}>
            {c.allow}
          </button>
        </div>
      )}
      <div className="row">
        <span className="row-label" id="adhan-simple">
          {c.perPrayer}
        </span>
      </div>
      {PRAYERS.map((p) => {
        const now = simpleOf(modeFor(prefs, p, legacy))
        return (
          <div key={p} className="row adhan-simple" data-testid={`adhan-simple-${p}`}>
            <span className="row-label" id={`adhan-simple-${p}-label`}>
              {prayerName(lang, p)}
            </span>
            <div className="segmented" role="radiogroup" aria-labelledby={`adhan-simple-${p}-label`}>
              {SIMPLE.map((x: Simple) => (
                <button key={x} type="button" role="radio" aria-checked={now === x} data-testid={`adhan-simple-${p}-${x}`} onClick={() => void apply(withSimple(prefs, legacy, p, x))}>
                  {c[x]}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      {(os === 'ios' || isAndroid()) && (
        <>
          {/* The ringer line only where the silent switch still mutes the adhan (the switch off, or no alarm allowed). */}
          {!(prefs.always !== false && (isAndroid() || (kit?.supported && kit.auth === 'authorized'))) && (
            <p className="v2-set-hint" data-testid="adhan-help">
              {tt.help}
            </p>
          )}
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
          {asked && (
            <div className="adhan-ask" role="group" aria-labelledby="adhan-heard" data-testid="adhan-heard">
              <span className="row-label" id="adhan-heard">
                {c.heard}
              </span>
              <button type="button" className="text-link" aria-pressed={heard === 'yes'} data-testid="adhan-heard-yes" onClick={() => void answer('yes')}>
                {c.yes}
              </button>
              <button type="button" className="text-link" aria-pressed={heard === 'no'} data-testid="adhan-heard-no" onClick={() => void answer('no')}>
                {c.no}
              </button>
            </div>
          )}
          {heard === 'no' && (
            <p className="v2-set-hint" role="status" data-testid="adhan-heard-no-msg">
              {c.heardNo}
            </p>
          )}
          <Suspense fallback={null}>
            <AdhanCheck lang={lang} nonce={nonce} />
          </Suspense>
        </>
      )}
      {all.length > 1 && (
        <>
          <div className="row">
            <span className="row-label" id="adhan-muezzin-all">
              {t.muezzin}
            </span>
          </div>
          {/* The muezzin for the five prayers (add-on 0072-add273 §1), whatever each prayer's sound: his opening and his
              Fajr (with «الصلاة خير من النوم») each have their own «استمع»; a prayer's row below can still differ. */}
          <div className="sound-rows" role="radiogroup" aria-labelledby="adhan-muezzin-all" data-testid="adhan-muezzins">
            {all.map((y: Muezzin) => {
              const name = muezzinName(y, lang) ?? t.places[y as 'doha' | 'egypt']
              const info = MUEZZIN_INFO[y]
              const fm = fajrListenMode(m, y, nos)
              const fajrLabel = tathwibLabel(lang)
              const k1 = `${keyOf('dhuhr', 'short')}-${y}`
              const k2 = `${keyOf('fajr', fm)}-${y}`
              const on1 = playing?.prayer === k1 && playing.status !== 'error'
              const on2 = playing?.prayer === k2 && playing.status !== 'error'
              return (
                <div key={y} className="sound-row is-muezzin">
                  <button type="button" role="radio" className="sound-pick muezzin-pick" aria-checked={shared === y} data-testid={`adhan-muezzin-${y}`} onClick={() => void apply(withMuezzinAll(prefs, legacy, y))}>
                    <span className="rd-avatar is-small" aria-hidden="true" data-initial={name.trim().replace(/^ال/, '').charAt(0)} />
                    <span className="muezzin-text">
                      <span className="muezzin-name">{name}</span>
                      {info && <span className="muezzin-sub">{t.mosques[info.mosque]}</span>}
                    </span>
                  </button>
                  <span className="muezzin-text">
                    <button type="button" className="text-link sound-listen" aria-pressed={on1} aria-label={`${on1 ? t.stopPreview : t.preview}: ${name}`} data-testid={`adhan-muezzin-${y}-listen`} onClick={() => void previewMuezzin('dhuhr', 'short', y)}>
                      {on1 ? t.stopPreview : t.preview}
                    </button>
                    <button type="button" className="text-link sound-listen" aria-pressed={on2} aria-label={`${on2 ? t.stopPreview : t.preview}: ${name} · ${fajrLabel}`} data-testid={`adhan-muezzin-${y}-fajr`} onClick={() => void previewMuezzin('fajr', fm, y)}>
                      {on2 ? t.stopPreview : fajrLabel}
                    </button>
                  </span>
                </div>
              )
            })}
          </div>
          {/* The whole Fajr adhan of the chosen muezzin, reachable at once (add-on 0072-add273 §1): «الصلاة خير من
              النوم» comes after «حي على الفلاح», about two minutes in (118.8 s in Doha's). */}
          <div className="sound-rows" data-testid="adhan-fajr-full-row">
            <div className="sound-row">
              <span className="muezzin-text" id="adhan-fajr-full-label" style={{ flex: '1 1 auto', minHeight: 44, justifyContent: 'center' }}>
                {`${prayerName(lang, 'fajr')}: ${t.modes.full}`}
              </span>
              <button type="button" className="text-link sound-listen" aria-pressed={onFull} aria-label={`${onFull ? t.stopPreview : t.preview}: ${prayerName(lang, 'fajr')}: ${t.modes.full}`} data-testid="adhan-fajr-full-listen" onClick={() => void previewMuezzin('fajr', 'full', fajrZ)}>
                {onFull ? t.stopPreview : t.preview}
              </button>
            </div>
          </div>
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
              <span className="adhan-now">{modeLabel(t, p, offeredModes(m, p, nos).includes(mode) ? mode : 'system', lang)}</span>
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
