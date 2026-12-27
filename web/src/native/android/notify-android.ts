// Android only (CLAUDE.md §14): the local notifications' way to the system, and a tap's adhan alarms. Condition C1 of
// the independent review of defaults-140 (relay/w1/0072-review-queue/defaults140/independent-review-1213.md) and A-AND1
// of RND-03: on Android 14 a Fajr bell tap saved the choice and scheduled nothing.
//
// Capacitor's plugin object is a Proxy that answers every property name with a function (@capacitor/core 8.5.3
// registerPlugin: `default: return createPluginMethodWrapper(prop)`), as web/src/storage/device.ts plainPrefs found for
// Preferences. Handed over raw, LocalNotifications «had» the iPhone's `apply` (notify.ts NotifyApi), so the plan took
// the iPhone's branch and its call rejected («"LocalNotifications.apply()" is not implemented on android»): no local
// notification was ever scheduled on Android, and with everything off the adhan service's old alarms stayed. So the
// plugin goes over as a plain object with the six methods the plan uses, and no `apply`: the plugin's cancel and
// schedule, the path Android had before 7 December (b76322bcd).
import type { LocalNotificationsPlugin } from '@capacitor/local-notifications'
import type { NotifyApi } from '../notify'
import { isAndroid } from '../platform'

/** The plugin's methods as they are, in a plain object without `apply`. */
export function androidNotifyApi(plugin: LocalNotificationsPlugin): NotifyApi {
  return {
    checkPermissions: () => plugin.checkPermissions(),
    requestPermissions: () => plugin.requestPermissions(),
    getPending: () => plugin.getPending(),
    cancel: (o) => plugin.cancel(o),
    schedule: (o) => plugin.schedule(o),
    checkExactNotificationSetting: () => plugin.checkExactNotificationSetting(),
  }
}

/** The most a notification's text shows on its one line; past it, or on a second line, Android cuts it with «…» and opens
 *  nothing more, unless it is given again as the large text the notification opens to (the plugin's `largeBody`,
 *  BigTextStyle; LocalNotificationManager.kt). A fasting day's reminder was cut within its hadith, its grade and source
 *  never seen (the review of 27 Dec, finding 4); the suhoor's and the goals' are given whole by their own code. */
export const ONE_LINE = 40
export const wholeText = (body: string): { largeBody?: string } => (body.length > ONE_LINE || body.includes('\n') ? { largeBody: body } : {})

/** A tap's plan to the adhan service: on Android the same `onPlan` an open hands it (device.ts alarmsAfter), the empty
 *  plan included, so a tap that turns a prayer on sets its alarm at once and one that turns everything off takes the
 *  old alarms away. The iPhone and the web: none, as before. */
export const androidTapPlan = <F>(onPlan: F): F | undefined => (isAndroid() ? onPlan : undefined)
