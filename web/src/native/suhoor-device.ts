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
import type { MoonNative } from './fasting-moon'
import { GLOBAL_OFFSETS, loadSuhoorPrefs, SUHOOR_LEAD_MS, suhoorActive, suhoorAlerts, suhoorNative, suhoorPath, suhoorSlots, suhoorSlotsByGlobal, type SuhoorAlert, type SuhoorNative, type SuhoorPath, type SuhoorPrefs } from './suhoor'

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
  /** Android only: the fasting alerts that follow the server's Hijri offset (fasting-moon.ts); none: forget them. */
  moon(o: MoonNative | { items: [] }): Promise<unknown>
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
export async function suhoorSide(i: SuhoorSideInput, deps: SuhoorDeps = appDeps): Promise<{ path: SuhoorPath; alerts: SuhoorAlert[]; later: SuhoorAlert[]; native: SuhoorNative | null }> {
  if (i.platform === 'web') return { path: 'none', alerts: [], later: [], native: null }
  const prefs = deps.load()
  const slots = suhoorActive(prefs) && i.place ? suhoorSlots({ place: i.place, method: i.method, asr: i.asr, adjust: i.adjust, offset: i.offset, prefs, now: deps.now(), occasions: i.server?.occasions, eids: i.eids }) : []
  // the alarms: every server offset's days, tagged, so the phone follows an announcement made while the app is closed
  // (Android: with the one that rings within the minute, which its side then leaves as it was set, SuhoorRules.java `due`;
  // out of the list, it would be a day taken off)
  const from = i.platform === 'android' ? new Date(deps.now().getTime() - SUHOOR_LEAD_MS) : deps.now()
  const tagged = suhoorActive(prefs) && i.place && i.server ? suhoorSlotsByGlobal({ place: i.place, method: i.method, asr: i.asr, adjust: i.adjust, user: i.server.user, prefs, now: from, occasions: i.server.occasions, eids: i.eids }) : slots
  const native = suhoorNative(tagged, prefs, i.lang, i.place?.timeZone ?? 'UTC', i.stop, i.server ? { global: i.server.global, hijriUrl: i.server.hijriUrl, globalAt: i.server.globalAt, ramadanOn: occasionOn('ramadan', i.server.occasions), eids: i.eids } : undefined)
  if (!suhoorActive(prefs) && !deps.used()) return { path: suhoorPath(i.platform, null), alerts: [], later: [], native: null }
  if (suhoorActive(prefs)) deps.markUsed()
  const path = suhoorPath(i.platform, await deps.available())
  await deps.configure(path === 'alarm' ? native : { ...native, slots: [] })
  if (path !== 'notification' || !i.place) return { path, alerts: [], later: [], native }
  const asAlerts = (x: Parameters<typeof suhoorAlerts>[0]) => suhoorAlerts(x, prefs, i.lang, i.place!.timeZone, i.idOf)
  const alerts = asAlerts(slots)
  if (!i.server) return { path, alerts, later: [], native }
  // The notifications follow an announcement as the alarms do (fasting-moon.ts): each day with its offsets when not all
  // of them, and the days of the other offsets (the 30th of Ramadan after −1), which the phone sets when they are in force.
  const server = i.server
  const days = suhoorSlotsByGlobal({ place: i.place, method: i.method, asr: i.asr, adjust: i.adjust, user: server.user, prefs, now: deps.now(), occasions: server.occasions, eids: i.eids })
  // (a day may be there twice: the thirtieth of Ramadan, in doubt under one number and not under another, suhoor.ts)
  const globalsAt = new Map(days.filter((d) => d.globals.includes(server.global)).map((d) => [d.at, d.globals]))
  const other = days.filter((d) => !d.globals.includes(server.global))
  return {
    path,
    alerts: alerts.map((a) => {
      const g = globalsAt.get(a.at)
      return g && g.length < GLOBAL_OFFSETS.length ? { ...a, globals: g } : a
    }),
    later: asAlerts(other.map((d) => ({ ...d, reason: d.ramadan ? 'ramadan' : d.reason === 'ramadan' ? 'monThu' : d.reason }))).map((a, k) => ({ ...a, globals: other[k].globals })),
    native,
  }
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
