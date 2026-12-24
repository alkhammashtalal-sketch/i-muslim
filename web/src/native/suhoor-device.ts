// «منبّه السحور» on the phone (suhoor.ts): the one plugin both platforms answer by the same name, «SuhoorAlarm»
// (iOS: web/ios/App/App/SuhoorAlarmPlugin.swift; Android: web/android/…/suhoor/SuhoorAlarmPlugin.java), and the side
// every plan takes (device.ts ctxOf): the days ahead handed to the native side, which keeps and renews them by itself;
// and, where it is not an alarm (before iOS 26, or AlarmKit refused), the notifications for the one budget of 64.
// Nothing here asks a permission: AlarmKit's prompt comes only from the person's tap that turns it on (enableSuhoor),
// as «منبّه الفجر». The clock and the plugin are given, so the fake-clock run drives it (r140/fake-clock-plan.md).
import { registerPlugin } from '@capacitor/core'
import { deviceStorage } from '../storage/device'
import type { AsrSchool, LatLng, Method, PrayerOptions, Ymd } from '../daily/prayer'
import { occasionOn, type OccasionConfig } from '../occasions/engine'
import type { Eids } from '../occasions/eid-rule'
import { loadSuhoorPrefs, suhoorActive, suhoorAlerts, suhoorNative, suhoorPath, suhoorSlots, suhoorSlotsByGlobal, type SuhoorAlert, type SuhoorNative, type SuhoorPath, type SuhoorPrefs } from './suhoor'

export type SuhoorAuth = 'notDetermined' | 'denied' | 'authorized' | 'inexact'
type Plugin = {
  /** iOS: AlarmKit there (iOS 26) and the system's answer; Android: always there, `inexact` without «Alarms & reminders». */
  available(): Promise<{ supported: boolean; auth: SuhoorAuth; scheduled: number }>
  /** Keeps the days and words and sets the alarms of the days ahead now; never a prompt. */
  configure(o: SuhoorNative): Promise<{ scheduled: number }>
  /** The person's tap on the switch: iOS asks AlarmKit once, then as configure. */
  enable(o: SuhoorNative): Promise<{ ok: boolean; error?: string; scheduled: number }>
  /** When an alarm was last stopped (the suhoor's; on the iPhone also the Fajr alarm's, an adhan's, a goal's), ms. */
  lastStop(): Promise<{ at: number | null }>
}
export const SuhoorAlarm = registerPlugin<Plugin>('SuhoorAlarm')

export type SuhoorSideInput = {
  place: (LatLng & { timeZone: string }) | null
  method: Method
  asr: AsrSchool
  adjust?: PrayerOptions['adjust']
  /** The total Hijri offset (hijri.ts totalOffset of the person's and the server's). */
  offset: number
  /** The two apart, for the native alarms' days under every server offset (suhoorSlotsByGlobal), and where the phone
   *  reads the server's again in the background. Without them: the days of `offset` alone. */
  server?: { user: number; global: number; hijriUrl?: string; globalAt?: number | null; occasions?: OccasionConfig }
  /** What is known of the two Eids (occasions/eid-rule.ts). */
  eids?: Eids
  lang: string
  platform: 'ios' | 'android' | 'web'
  /** «إيقاف» in the language (alarm-strings.ts). */
  stop: string
  idOf: (day: Ymd) => number
}
export type SuhoorDeps = {
  load: () => SuhoorPrefs
  available: () => Promise<{ supported: boolean; auth: string } | null>
  configure: (o: SuhoorNative) => Promise<unknown>
  now: () => Date
  /** Whether it was ever on here (then the native side is always told, so turning it off takes its alarms away). */
  used: () => boolean
  markUsed: () => void
}
const appDeps: SuhoorDeps = {
  load: loadSuhoorPrefs,
  available: () => SuhoorAlarm.available().catch(() => null),
  configure: (o) => SuhoorAlarm.configure(o).catch(() => undefined),
  now: () => new Date(),
  used: () => usedBefore(),
  markUsed: () => markUsed(),
}

/** What a plan takes: the native side is told the days ahead (an empty list when off or without a place, which takes
 *  away what it set), and the notifications come back where it is not an alarm. Never used (off, and never on): the
 *  native side is told nothing, so AlarmKit is not touched. */
export async function suhoorSide(i: SuhoorSideInput, deps: SuhoorDeps = appDeps): Promise<{ path: SuhoorPath; alerts: SuhoorAlert[]; native: SuhoorNative | null }> {
  if (i.platform === 'web') return { path: 'none', alerts: [], native: null }
  const prefs = deps.load()
  const slots = suhoorActive(prefs) && i.place ? suhoorSlots({ place: i.place, method: i.method, asr: i.asr, adjust: i.adjust, offset: i.offset, prefs, now: deps.now(), occasions: i.server?.occasions, eids: i.eids }) : []
  // the alarms: every server offset's days, tagged, so the phone follows an announcement made while the app is closed
  const tagged = suhoorActive(prefs) && i.place && i.server ? suhoorSlotsByGlobal({ place: i.place, method: i.method, asr: i.asr, adjust: i.adjust, user: i.server.user, prefs, now: deps.now(), occasions: i.server.occasions, eids: i.eids }) : slots
  const native = suhoorNative(tagged, prefs, i.lang, i.place?.timeZone ?? 'UTC', i.stop, i.server ? { global: i.server.global, hijriUrl: i.server.hijriUrl, globalAt: i.server.globalAt, ramadanOn: occasionOn('ramadan', i.server.occasions), eids: i.eids } : undefined)
  if (!suhoorActive(prefs) && !deps.used()) return { path: suhoorPath(i.platform, null), alerts: [], native: null }
  if (suhoorActive(prefs)) deps.markUsed()
  const path = suhoorPath(i.platform, await deps.available())
  await deps.configure(path === 'alarm' ? native : { ...native, slots: [] })
  const alerts = path === 'notification' && i.place ? suhoorAlerts(slots, prefs, i.lang, i.place.timeZone, i.idOf) : []
  return { path, alerts, native }
}

// Once it has been on, the native side is told every time (an empty list when turned off), so its alarms go.
const USED = 'muslim.suhoor.used'
function usedBefore(): boolean {
  try {
    return deviceStorage.getItem(USED) === '1'
  } catch {
    return false
  }
}
function markUsed() {
  try {
    deviceStorage.setItem(USED, '1')
  } catch {}
}
