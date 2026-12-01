// The device side of adhan-try.ts (add-on 0072-add248), loaded only inside the iPhone app when used.
import { LocalNotifications } from '@capacitor/local-notifications'
import { AlertSounds, deviceReady, serverManifest } from './alert-sounds-device'
import { loadSoundPrefs, usable } from './alert-sounds'
import { loadAdhanPrefs, modeFor, muezzinFor, type Muezzin, type Prayer } from './adhan-prefs'
import { alarmId, fullId } from './adhan-sound'
import { playsAfterTap, TEST_SECONDS, tryOpening } from './adhan-try'
import { ADHAN_TRY_TEXT } from './adhan-try-strings'
import { platform } from './platform'

/** «جرّب الأذان الآن»: asks for the permission when not answered yet, then a real alert in ten seconds with the sound the
 *  prayers ring. `soundOff`: the system has the app's notification sounds off. */
export async function testAdhanNow(lang: string, prayer: Prayer = 'dhuhr'): Promise<'ok' | 'denied' | 'soundOff' | 'error'> {
  if (platform() !== 'ios') return 'error'
  try {
    let perm = (await LocalNotifications.checkPermissions()).display
    if (perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
    if (perm !== 'granted') return 'denied'
    const { ready } = await deviceReady().catch(() => ({ ready: {} }))
    const t = ADHAN_TRY_TEXT[lang] ?? ADHAN_TRY_TEXT.ar
    const sound = tryOpening(ready, muezzinFor(loadAdhanPrefs(), prayer), prayer)
    const r = await AlertSounds.testAlert({ seconds: TEST_SECONDS, sound, title: t.testTitle, body: t.testBody, extra: { url: '/today/times', kind: 'test' } })
    if (!r.ok) return r.error === 'denied' ? 'denied' : 'error'
    return r.sound === 'disabled' ? 'soundOff' : 'ok'
  } catch {
    return 'error'
  }
}

/** The opening on the phone for a prayer and muezzin (kept or carried), for «استمع». */
export async function readyNow() {
  return deviceReady().then((r) => r.ready, () => ({}) as Record<string, string>)
}

/** The system's sound setting for the app and the pending alerts, written to the log (§1.3); null when unreadable. */
export async function adhanDiagnose() {
  if (platform() !== 'ios') return null
  return AlertSounds.diagnose().catch(() => null)
}

/** Whether the alarm file of a prayer's full adhan is on offer (AlarmKit rings only with it). */
export async function alarmOffered(p: Prayer, z: Muezzin): Promise<boolean> {
  const m = await serverManifest().catch(() => null)
  return !!m && !!usable(m, alarmId(p, z), 'ios')
}

/** A tap on a prayer's alert (device.ts onAlertTap): its full adhan inside the app when that is its choice and no alarm
 *  rang it (§2.2). Native on the iPhone (adhan-player.ts), so the silent switch does not mute it. */
export async function playFullAfterTap(kind: unknown, at: string | undefined) {
  if (platform() !== 'ios') return
  const prefs = loadAdhanPrefs()
  const p = kind as Prayer
  const mode = modeFor(prefs, p, loadSoundPrefs().prayer)
  const z = muezzinFor(prefs, p)
  const ready = await readyNow()
  const { adhanAlarmReady } = await import('./adhan-alarm-ios')
  const alarm = !!ready[alarmId(p, z)] && (await adhanAlarmReady())
  if (!playsAfterTap({ kind, mode, alarm, at, now: Date.now() })) return
  const m = await serverManifest().catch(() => null)
  const f = m ? (usable(m, fullId(p, z), 'ios') ?? usable(m, fullId(p, 'doha'), 'ios'))?.files.ios : undefined
  if (!f) return
  const { toggleAdhan } = await import('../v2/daily/adhan-player')
  // The key the times page uses for this prayer's own button, so its «أوقف» shows there.
  toggleAdhan(p, f.path, { volume: prefs.volume })
}
