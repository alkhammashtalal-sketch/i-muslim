// The full adhan as an AlarmKit alarm on the iPhone, iOS 26 and later (add-on 0072-add163 §٣.1: «AlarmKit للصلوات
// الخمس لمن يختار أذان كامل»). The native side: web/ios/App/App/AdhanAlarm.swift and AdhanAlarmPlugin.swift, which set
// each chosen prayer's alarms for the days ahead from the times the app writes for its widgets, and renew them by
// themselves as the Fajr alarm does. The system's permission is asked only from the person's tap on «الأذان كاملًا».
// Before iOS 26, or without the permission, nothing is set and the prayer rings the short adhan in its notification
// (adhan-sound.ts entrySound). Whether AlarmKit plays a file longer than 30 seconds to its end is a device test
// (relay/w1/0072-review-queue/adhan-1.3/build.md); the notification's fallback stands either way.
import { registerPlugin } from '@capacitor/core'
import type { Ready } from './alert-sounds'
import { muezzinFor, type AdhanPrefs, type Prayer } from './adhan-prefs'
import { alarmId } from './adhan-sound'
import { platform } from './platform'

type Plugin = {
  available(): Promise<{ supported: boolean; auth: 'notDetermined' | 'denied' | 'authorized'; scheduled: number }>
  /** The person's tap: asks the system once (when not answered yet), then sets the chosen prayers' alarms. */
  configure(o: { prayers: { prayer: Prayer; sound: string }[]; stop: string; ask: boolean }): Promise<{ ok: boolean; error?: string; scheduled: number }>
}
export const AdhanAlarm = registerPlugin<Plugin>('AdhanAlarm')

/** iOS 26, and the person has allowed alarms. Never asks. */
export async function adhanAlarmReady(): Promise<boolean> {
  if (platform() !== 'ios') return false
  return AdhanAlarm.available().then(
    (r) => r.supported && r.auth === 'authorized',
    () => false,
  )
}

/** The prayers whose full adhan the alarm rings, with their verified files: the chosen ones whose file is on the phone. */
export function alarmPrayers(prefs: AdhanPrefs, full: readonly Prayer[], ready: Ready): { prayer: Prayer; sound: string }[] {
  const out: { prayer: Prayer; sound: string }[] = []
  for (const p of full) {
    const f = ready[alarmId(p, muezzinFor(prefs, p))]
    if (f && /^[A-Za-z0-9._-]+\.(caf|wav|aiff?)$/.test(f)) out.push({ prayer: p, sound: f })
  }
  return out
}

/** Hand the chosen prayers to AlarmKit. `ask`: from the person's tap only (the system's prompt may show). */
export async function configureAdhanAlarm(prefs: AdhanPrefs, full: readonly Prayer[], ready: Ready, stop: string, ask: boolean) {
  if (platform() !== 'ios') return { ok: false, error: 'unsupported', scheduled: 0 }
  return AdhanAlarm.configure({ prayers: alarmPrayers(prefs, full, ready), stop, ask }).catch(() => ({ ok: false, error: 'failed', scheduled: 0 }))
}
