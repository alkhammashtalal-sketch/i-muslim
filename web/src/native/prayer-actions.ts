// The buttons of a prayer's entry notification on the iPhone (add-on 0072-add278 §1; notify.ts PRAYER_CATEGORY), the
// page's side. The buttons themselves are the app's Swift (web/ios/App/App/PrayerActions.swift): the system runs them
// in the background on the iPhone, from the Lock Screen or from the Apple Watch, with no page loaded (apple-docs.md f).
//   - configure: their words in the interface language, kept by the Swift and registered with the system again at each
//     launch (before the page loads); called before every plan of the alerts (device.ts ctxOf).
//   - mergeInbox: the «صليت» the person pressed meanwhile, kept on the phone by the Swift, taken into «صليت» (prayed.ts
//     mergeMarks) at launch and at every return to the app; the card reads the log again (PRAYED_EVENT).
//   - cancelReminder: «صليت» ticked in the card takes away the waiting «ذكّرني» reminder of the same prayer and day, as
//     the button under the notification does (Talal, 4 Dec).
// iPhone only (CLAUDE.md §14): every caller checks the platform, and nothing here runs on Android or the web.
import { registerPlugin } from '@capacitor/core'
import { loadPrayed, mergeMarks, PRAYED_EVENT, savePrayed, type PrayedMark } from '../daily/prayed'
import { prayerActionWords } from './prayer-actions-strings'

type PrayerActionsPlugin = {
  configure(o: { prayed: string; snooze: string }): Promise<void>
  /** The marks kept since the last call, which empties the box. */
  takeInbox(): Promise<{ marks: PrayedMark[] }>
  cancelReminder(o: PrayedMark): Promise<void>
}

const PrayerActions = registerPlugin<PrayerActionsPlugin>('PrayerActions')

export function configurePrayerActions(lang: string): Promise<void> {
  return PrayerActions.configure(prayerActionWords(lang))
}

/** Takes the notifications' marks into the log; true when the log changed. */
export async function mergeInbox(): Promise<boolean> {
  const { marks } = await PrayerActions.takeInbox()
  if (!Array.isArray(marks) || !marks.length) return false
  const before = loadPrayed()
  const after = mergeMarks(before, marks)
  if (JSON.stringify(after) === JSON.stringify(before)) return false
  savePrayed(after)
  window.dispatchEvent(new Event(PRAYED_EVENT))
  return true
}

/** «صليت» ticked in the card: the reminder of that prayer and day, if one waits, is taken away. */
export function cancelReminder(day: string, prayer: string): Promise<void> {
  return PrayerActions.cancelReminder({ day, prayer })
}
