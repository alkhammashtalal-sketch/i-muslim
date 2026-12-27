// The iPhone's notifications planned by the app's own native side (Talal 7 Dec: the Fajr adhan 67 minutes late and
// twice in build 41; relay/w1/topics/adhan.md (د) and the coordinator's review of 11:10). The plugin
// @capacitor/local-notifications turns a date into «an interval from now» (UNTimeIntervalNotificationTrigger), and a
// time read back from such a trigger moves with the clock; so on the iPhone the whole plan goes to AlertPlan.swift, which
// adds each alert with its absolute date, keeps `extra.at` as its one time, changes only what differs from what is
// pending, silences a prayer's entry beside its AlarmKit alarm, and does all of it on one serial line with the alarms'
// renewals, the background refresh and an alarm's stop. The plugin still answers the permission and the pending list,
// and still brings a tap to the page. Android is untouched: its alerts keep the plugin's own path (notify.ts).
import { registerPlugin } from '@capacitor/core'
import type { LocalNotificationsPlugin } from '@capacitor/local-notifications'
import type { MoonNative } from './fasting-moon'
import type { NotifyApi } from './notify'

type Plugin = {
  /** `moon`: the fasting alerts that follow the server's Hijri offset (fasting-moon.ts), kept with the plan; `later`: the
   *  prayers and the suhoor of the days after it (later-ios.ts), in the same form. Absent: the native side forgets its own. */
  apply(o: { notifications: Record<string, unknown>[]; moon?: MoonNative; later?: MoonNative }): Promise<{ added: number; removed: number; kept: number; dropped: number; migrated: number; silenced: number; refused: number }>
  /** «انسخ السجل» (the alert log, point 7): its text, on the device only, and how many alerts it holds. */
  log(): Promise<{ text: string; count: number }>
  /** Release safety (ج)4: the alerts the system delivered more than two minutes after their time (numbers only). */
  late(): Promise<{ count: number; maxSec: number }>
}
export const AlertPlan = registerPlugin<Plugin>('AlertPlan')

/** The plugin's methods as they are, and the plan through the native side. */
export function iosNotifyApi(plugin: LocalNotificationsPlugin): NotifyApi {
  return {
    checkPermissions: () => plugin.checkPermissions(),
    requestPermissions: () => plugin.requestPermissions(),
    getPending: () => plugin.getPending(),
    cancel: (o) => plugin.cancel(o),
    schedule: (o) => plugin.schedule(o),
    checkExactNotificationSetting: () => plugin.checkExactNotificationSetting(),
    apply: (o) => AlertPlan.apply(o),
  }
}

/** «انسخ السجل»: the log's text onto the clipboard, from the person's tap; where the clipboard refuses, the system's
 *  share sheet (it has «نسخ»). Nothing is sent anywhere by the app. */
export async function copyAlertLog(): Promise<'copied' | 'shared' | 'failed'> {
  const r = await AlertPlan.log().catch(() => null)
  if (!r) return 'failed'
  try {
    await navigator.clipboard.writeText(r.text)
    return 'copied'
  } catch {
    try {
      const { Share } = await import('@capacitor/share')
      await Share.share({ text: r.text })
      return 'shared'
    } catch {
      return 'failed'
    }
  }
}

/** «فحص الأذان»'s warning (release safety (ج)4, Talal 7 Dec 11:29, relay/w1/topics/release-safety.md): how many alerts
 *  of the last seven days arrived more than two minutes late; null where the native side cannot answer. */
export async function lateAlerts(): Promise<{ count: number; maxSec: number } | null> {
  return AlertPlan.late().catch(() => null)
}
