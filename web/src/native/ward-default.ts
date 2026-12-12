// «تذكير بالورد» comes on when a khatma begins (D4, Talal 12 Dec 18:00; relay/w1/topics/recs-1212.md §9: «نعم، يعمل عند
// إنشاء الختمة، ويُطفأ من الإعدادات»), in the app, while the new defaults apply (first-run-defaults.ts: DEFAULTS_LIVE,
// a fresh install or an accepted update). The pure rules are there (wardOnKhatma, markWard, WARD_MARK); this is the
// phone's part, called by the khatma's page (v2/reading/Ward.tsx) when setWard says a khatma began.
// - Once on this device, and never over the person's choice: a tap on the reminder's switch, on or off, makes it theirs
//   (wardTapped), and so does the time it came on by itself.
// - The switch shows it on (`muslim.reading.v1` ward.reminder). The notification: a default adhan key reads `ward` from
//   that switch (nothing written for the bells); a stored one is the person's key, so only its `ward` is turned on.
// - No system prompt here: the plan is made again as at every open (device.ts rescheduleAlerts, which never asks); with
//   no permission yet, the gentle card (JourneyCard.tsx) offers it, as for every default.
// - Its switch turns it off, as before (Ward.tsx toggleReminder).
// Nothing at all with the flag off or on the web. worker/test/defaults-cond-140.test.ts.
import { deviceStorage } from '../storage/device'
import { DEFAULTS_LIVE, markWard, wardOnKhatma } from './first-run-defaults'
import { isNative } from './platform'
import { loadPushPrefs, savePushPrefs } from '../v2/daily/push'
import { setWard, wardNow } from '../v2/reading/store'

/** A khatma has just begun (setWard returned true): its reminder on, when D4 says so. Returns whether it came on. */
export async function khatmaBegun(lang: string, live = DEFAULTS_LIVE): Promise<boolean> {
  if (!live || !isNative()) return false
  if (!wardOnKhatma({ storage: deviceStorage, native: true, live }, wardNow().reminder)) return false
  setWard({ reminder: true })
  try {
    if (deviceStorage.getItem('muslim.push.v1') !== null) savePushPrefs({ ...loadPushPrefs(), ward: true })
  } catch {}
  await import('./device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
  return true
}

/** A tap on the reminder's switch: the reminder is the person's from now on (flag on, in the app). */
export const wardTapped = (live = DEFAULTS_LIVE) => markWard(deviceStorage, { native: isNative(), live })
