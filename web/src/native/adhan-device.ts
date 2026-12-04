// «لكل صلاة صوتها» on the phone (adhan-prefs.ts, adhan-sound.ts): the files each prayer's choice needs, made ready
// before the alerts are planned; the full adhan's alarm on each system; the previews. Loaded only inside the
// iOS/Android app (device.ts and the settings import it when used).
//   - The recordings come from our own server (/sounds/manifest.json) and are checked as the alert clips are
//     (AlertSounds.prepare: SHA-256 and length): the clip (< 30 s), and for the full adhan the alarm file (iOS: CAF
//     IMA4 in Library/Sounds for AlarmKit) or the full M4A (Android: the adhan service plays it).
//   - The spoken reminder is made on the phone by its own voice (AlertSounds.synthesize: iOS AVSpeechSynthesizer
//     write(_:toBufferCallback:), Android TextToSpeech.synthesizeToFile), once per prayer and language and voice; with no
//     voice for the language the reminder rings the calm tone with its text (add-on 0072-add163 §٣.6).
//   - The full adhan: iOS 26 AlarmKit (adhan-alarm-ios.ts), Android an exact alarm and a foreground service
//     (android/adhan-alarm.ts, behind isAndroid()); otherwise the short adhan rings in the notification.
import { API_BASE } from '../api/base'
import { localName, MAX_ALARM_SECONDS, MAX_ALERT_SECONDS, needsDownload, usable, type Ready, type SoundChoice, type SoundId } from './alert-sounds'
import { AlertSounds as AlertSoundsX, serverManifest, type DeviceVoice } from './alert-sounds-device'
import { loadAdhanPrefs, modeFor, muezzinFor, PRAYERS, type AdhanPrefs, type Prayer } from './adhan-prefs'
import { alarmId, fullId, shortId, spokenId, type Caps } from './adhan-sound'
import { spokenText } from './adhan-strings'
import { platform } from './platform'

const os = (): 'ios' | 'android' | null => {
  const p = platform()
  return p === 'web' ? null : p
}

export const loadAdhanPrefsNow = loadAdhanPrefs

/** Each prayer's choice as the channels and the sound read it; `own`: the prayer has a choice of its own. */
export const prayerChoices = (prefs: AdhanPrefs, legacy: SoundChoice) =>
  PRAYERS.map((prayer) => ({ prayer, mode: modeFor(prefs, prayer, legacy), muezzin: muezzinFor(prefs, prayer), own: prefs.modes[prayer] !== undefined || prefs.muezzin[prayer] !== undefined }))

/** One recording from the manifest onto the phone (verified), unless already there or carried in the app (`bundled`,
 *  the Doha opening: add-on 0072-add245 §1.3), which answers its slot with no network. */
async function fetchOne(id: SoundId, maxSeconds: number, ready: Ready, p: 'ios' | 'android', bundled: Ready = {}): Promise<Ready> {
  if (bundled[id]) return { ...ready, [id]: bundled[id] }
  const m = await serverManifest()
  const e = usable(m, id, p)
  const f = e?.files[p]
  if (!f) return ready
  const name = localName(id, f)
  if (!needsDownload(id, ready, bundled, name)) return ready
  const r = await AlertSoundsX.prepare({ id, url: API_BASE + f.path, sha256: f.sha256, name, maxSeconds }).catch(() => ({ ok: false }))
  if (r.ok) return { ...ready, [id]: name }
  const next = { ...ready }
  delete next[id]
  return next
}

/** The files the prayers' own choices need, added to what the old single setting prepared. Never throws. */
export async function prepareAdhan(ready: Ready, legacy: SoundChoice, lang: string, prefs: AdhanPrefs = loadAdhanPrefs(), bundled: Ready = {}): Promise<Ready> {
  const p = os()
  if (!p) return ready
  let out = ready
  try {
    for (const prayer of PRAYERS) {
      const mode = modeFor(prefs, prayer, legacy)
      const z = muezzinFor(prefs, prayer)
      if (mode === 'short' || mode === 'full') out = await fetchOne(shortId(prayer, z), MAX_ALERT_SECONDS, out, p, bundled)
      if (mode === 'full') out = await fetchOne(p === 'ios' ? alarmId(prayer, z) : fullId(prayer, z), MAX_ALARM_SECONDS, out, p, bundled)
      if (mode === 'spoken') out = await makeSpoken(prayer, lang, prefs.voice[lang], out)
    }
  } catch {
    // whatever was made stays; the rest falls back (adhan-sound.ts entrySound)
  }
  return out
}

/** The spoken reminder of one prayer, made on the phone when missing (its name carries a hash of the words and the
 *  voice, so a new voice or language makes a new file). */
export async function makeSpoken(prayer: Prayer, lang: string, voice: string | undefined, ready: Ready): Promise<Ready> {
  const id = spokenId(prayer, lang)
  const r = await AlertSoundsX.synthesize({ id, text: spokenText(lang, prayer), lang, voice }).catch(() => ({ ok: false }) as { ok: boolean; name?: string })
  if (r.ok && r.name) return { ...ready, [id]: r.name }
  const next = { ...ready }
  delete next[id]
  return next
}

/** The phone's voices for the interface language, as the settings list them (enhanced first, then by name). */
export async function deviceVoices(lang: string): Promise<DeviceVoice[]> {
  if (!os()) return []
  const q = { premium: 0, enhanced: 1, default: 2 }
  return AlertSoundsX.voices({ lang })
    .then((r) => (r.voices ?? []).filter((v) => typeof v.id === 'string').sort((a, b) => q[a.quality] - q[b.quality] || a.name.localeCompare(b.name)))
    .catch(() => [])
}

/** What the full adhan can ring with now, per prayer (adhan-sound.ts Caps): asked of each system's alarm. */
export async function adhanCaps(prefs: AdhanPrefs, legacy: SoundChoice, ready: Ready): Promise<Caps> {
  const p = os()
  // Android with «الأذان يُسمع دائمًا» (add-on 0072-add284): the opening too rings through the adhan service, on the
  // alarm stream (AdhanService.java USAGE_ALARM), so the silent mode does not mute it.
  const androidAlways = p === 'android' && prefs.always !== false
  const want = PRAYERS.filter((x) => modeFor(prefs, x, legacy) === 'full' || (androidAlways && modeFor(prefs, x, legacy) === 'short'))
  if (!p || !want.length) return { alarm: {} }
  const alarm: Caps['alarm'] = {}
  if (p === 'ios') {
    const { adhanAlarmReady } = await import('./adhan-alarm-ios')
    const ok = await adhanAlarmReady()
    for (const x of want) alarm[x] = ok && !!ready[alarmId(x, muezzinFor(prefs, x))]
  } else {
    const { exactAllowed, serviceFile } = await import('./android/adhan-alarm')
    const ok = await exactAllowed()
    for (const x of want) alarm[x] = ok && !!serviceFile(x, modeFor(prefs, x, legacy), muezzinFor(prefs, x), ready)
  }
  return { alarm }
}
