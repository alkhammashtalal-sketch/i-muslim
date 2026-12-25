// Android only (CLAUDE.md §14): no goal «منبّه» within two minutes of a suhoor alarm (goals.md (ب)6, SUHOOR_GOAL_APART_MS;
// fake-clock run F3, r140/fake-clock-run-1.md: a goal set a minute after the suhoor rang its own alarm 60 s after it).
// The iPhone keeps them apart natively: GoalReminders.swift prayerTimes() puts the suhoor's AlarmKit alarms in the busy
// list, and GoalActionsCore.wantedAlarms sets no goal alarm within `apart` (120 s) of one, so that goal comes as its
// notification. Android's GoalStore.arm sets what the page sends, so the page does the same here: such a goal goes to
// GoalStore as a notification (its own sound, «تم» and «ذكّرني»), not as an alarm clock. The suhoor's days are taken under
// every server offset (suhoorSlotsByGlobal), as SuhoorStore holds them, so an announcement the phone reads by itself
// (SuhoorReceiver readGlobal) can never bring a suhoor beside a goal alarm; a suhoor that has just rung or is about to
// ring is counted too.
import { savedPlace } from '../../daily/location'
import type { AsrSchool, Method } from '../../daily/prayer'
import { knownEids } from '../../occasions/eid-store'
import { loadHijriOffset, loadPrayerPrefs } from '../../v2/daily/store'
import { clearOfSuhoor, loadSuhoorPrefs, SUHOOR_GOAL_APART_MS, SUHOOR_LEAD_MS, suhoorSlotsByGlobal } from '../suhoor'

/** When the suhoor's alarms ring (ms), on every day any server offset makes a fasting day; none while it is off or
 *  without a place. */
export function suhoorAlarmTimes(now: Date): { at: number }[] {
  const prefs = loadSuhoorPrefs()
  const place = savedPlace()
  if (!prefs.on || !place) return []
  const p = loadPrayerPrefs(place)
  const from = new Date(now.getTime() - SUHOOR_GOAL_APART_MS - SUHOOR_LEAD_MS)
  return suhoorSlotsByGlobal({ place, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, user: loadHijriOffset(), prefs, now: from, eids: knownEids() })
}

/** The goals' items for GoalStore: an «منبّه» within two minutes of a suhoor alarm goes as a notification. */
export function clearOfSuhoorAlarms<T extends { at: number; style?: string }>(items: readonly T[], suhoor: readonly { at: number }[]): T[] {
  return items.map((x) => (x.style === 'alarm' && !clearOfSuhoor(x.at, suhoor) ? { ...x, style: 'notification' } : x))
}
