// «منبّه الفجر» (add-on 0072-add34 §ب6): an AlarmKit alarm at each day's Fajr on iOS 26 and later, which rings through
// the silent mode and Focus. Off by default; only the user's tap on its switch turns it on, and that tap is the only
// moment the system's permission is asked. From 1.4.0 (first-run-defaults.ts, once live) a fresh install reads it on, and
// the welcome journey's «موافق، ابدأ» is that tap (permission-journey.ts), with «منبّه الفجر: مفعّل» and its one-tap off.
// Before iOS 26 the settings do not show it: the Fajr bell (a notification) is what the phone has.
// The native side (web/ios/App/App/FajrAlarm.swift, FajrAlarmPlugin.swift) keeps the alarms of the days ahead from the
// times the app writes for its widgets, and renews them by itself; this file only says what the user chose.
// Pure but for the plugin's registration: worker/test/alarm-live-0072.test.ts.
import { registerPlugin } from '@capacitor/core'
import { deviceStorage } from '../storage/device'
import { ALARM_TEXT } from './alarm-strings'
import { isNative, platform } from './platform'
import { rawWithDefault } from './first-run-defaults'
import { usable, type Ready, type SoundManifest } from './alert-sounds'
import { DEFAULT_MUEZZIN, type Muezzin } from './adhan-prefs'
import { alarmId, shortId } from './adhan-sound'

export type AlarmSound = 'default' | 'adhan'
/** `file`: the adhan file last given to the alarm (FajrAlarm.enable / setSound), so a new edition is noticed. */
export type AlarmPrefs = { on: boolean; sound: AlarmSound; file?: string }
export const ALARM_DEFAULTS: AlarmPrefs = { on: false, sound: 'default' }
export type AlarmAuth = 'notDetermined' | 'denied' | 'authorized'

type Plugin = {
  /** iOS 26 and later only; the system's answer so far; whether it is on; how many days are set. */
  available(): Promise<{ supported: boolean; auth: AlarmAuth; on: boolean; scheduled: number }>
  /** The user's tap: asks the system once, then sets the days ahead. `sound`: a verified file in Library/Sounds. */
  enable(o: { sound: string | null; stop: string }): Promise<{ ok: boolean; error?: string; scheduled: number }>
  disable(): Promise<{ scheduled: number }>
  setSound(o: { sound: string | null; stop: string }): Promise<{ scheduled: number }>
}
export const FajrAlarm = registerPlugin<Plugin>('FajrAlarm')

/** The settings' copy of the choice, in the storage layer (web/src/storage/device.ts) like the other settings, not in
 *  iCloud (storage/cloud.ts CLOUD_KEYS); the phone's own answer (FajrAlarm.available) wins over it. */
const KEY = 'muslim.fajrAlarm.v1'
export function loadAlarmPrefs(): AlarmPrefs {
  try {
    // a key never touched reads as 1.4.0's default in the app (first-run-defaults.ts; off until the journey is live)
    const v = JSON.parse(rawWithDefault(KEY, { storage: deviceStorage, native: isNative() }) ?? '{}') as Partial<AlarmPrefs>
    const p: AlarmPrefs = { on: v.on === true, sound: v.sound === 'adhan' ? 'adhan' : 'default' }
    if (typeof v.file === 'string' && SOUND_FILE.test(v.file)) p.file = v.file
    return p
  } catch {
    return { ...ALARM_DEFAULTS }
  }
}
export function saveAlarmPrefs(p: AlarmPrefs) {
  try {
    deviceStorage.setItem(KEY, JSON.stringify(p))
  } catch {}
}

/** «الأذان مرة» is offered only once a Fajr recording is on offer (add-on 0072-add267 §1): the Fajr adhan with
 *  «الصلاة خير من النوم» (its alarm file, which the iPhone app carries) or the Fajr clip. Never the common opening: in
 *  build 33 a Fajr alarm could ring the four «الله أكبر» of the regular adhan. */
export function alarmSounds(m: SoundManifest): AlarmSound[] {
  return usable(m, alarmId('fajr', DEFAULT_MUEZZIN), 'ios') || usable(m, shortId('fajr', DEFAULT_MUEZZIN), 'ios') ? ['default', 'adhan'] : ['default']
}

/** The file the alarm rings with: the Fajr clip, «الصلاة خير من النوم» twice in the muezzin's voice (add-on
 *  0072-add275, Talal 2 Dec 18:30: the Fajr is that and nothing else), else Doha's, which the app carries; otherwise
 *  none, which is the system's alarm sound. Never the regular adhan's file, and not the whole Fajr adhan any more
 *  (add267 rang it). AlarmKit wants the name with its extension. */
export function alarmSoundFile(choice: AlarmSound, ready: Ready, z: Muezzin = DEFAULT_MUEZZIN): string | null {
  if (choice !== 'adhan') return null
  const f = [shortId('fajr', z), shortId('fajr', DEFAULT_MUEZZIN)].map((id) => ready[id]).find((x) => !!x && SOUND_FILE.test(x))
  return f ?? null
}
const SOUND_FILE = /^[A-Za-z0-9._-]+\.(caf|wav|aiff?)$/

export type AlarmSoundDeps = {
  load: () => AlarmPrefs
  save: (p: AlarmPrefs) => void
  /** The phone's answer: iOS 26 and the alarm on there. */
  available: () => Promise<{ supported: boolean; on: boolean }>
  /** The short adhan's files on the phone, downloaded and verified when missing (alert-sounds-device.ts). */
  prepare: () => Promise<Ready>
  setSound: (o: { sound: string | null; stop: string }) => Promise<unknown>
}

/** Back in the app (NativeDevice.tsx, after the alerts' own renewal): with the alarm on and «الأذان مرة» chosen, the
 *  file the phone has now goes to the alarm when it is not the one last given, so a new edition of the short adhan
 *  reaches the alarm without opening the settings. Nothing is asked when the alarm is off or on its usual sound; a file
 *  not on the phone (download failed) changes nothing, and the alarm keeps the system's sound (its signature,
 *  FajrAlarm.swift). Returns whether the alarm was given a new file. */
export async function refreshAlarmSound(stop: string, deps: AlarmSoundDeps): Promise<boolean> {
  const prefs = deps.load()
  if (!prefs.on || prefs.sound !== 'adhan') return false
  const a = await deps.available().catch(() => null)
  if (!a?.supported || !a.on) return false
  const file = alarmSoundFile('adhan', await deps.prepare().catch(() => ({})))
  if (!file || file === prefs.file) return false
  await deps.setSound({ sound: file, stop })
  deps.save({ ...prefs, file })
  return true
}

/** What the settings say after a tap, from the plugin's answer. */
export type EnableResult = 'ok' | 'denied' | 'no_place' | 'error'
export function enableResult(r: { ok: boolean; error?: string; scheduled: number }): EnableResult {
  if (r.ok && r.scheduled > 0) return 'ok'
  if (r.error === 'denied') return 'denied'
  if (r.error === 'noData') return 'no_place'
  return r.ok ? 'ok' : 'error'
}

/** refreshAlarmSound with the app's own parts, on the iPhone only; the device code is imported when used. */
export function refreshAlarmSoundNow(lang: string): Promise<boolean> {
  if (platform() !== 'ios') return Promise.resolve(false)
  return refreshAlarmSound((ALARM_TEXT[lang] ?? ALARM_TEXT.ar).stop, {
    load: loadAlarmPrefs,
    save: saveAlarmPrefs,
    available: () => FajrAlarm.available(),
    prepare: async () => (await import('./alert-sounds-device')).prepareSounds('adhan', lang),
    setSound: (o) => FajrAlarm.setSound(o),
  }).catch(() => false)
}
