// «مظهر المناسبات» (islamic-art-1224.md, «ما لم يذكره طلال وأضفته» 1): the settings' switch for the occasions' layer, on
// until the reader turns it off, kept in the app's own storage (storage/device.ts; a `muslim.*` key, so the backup file
// holds it). And what the pages draw now: the occasions the engine shows (occasions/occasion-store.ts: the server's
// announcement and switch, never under a reading or a prayer) through that switch.
import { useSyncExternalStore } from 'react'
import { savedPlace } from '../../daily/location'
import { ymdIn } from '../../daily/prayer'
import { isDayOf } from '../../occasions/eid-rule'
import { useEids } from '../../occasions/eid-store'
import { useOccasions } from '../../occasions/occasion-store'
import { deviceStorage } from '../../storage/device'
import { artOf, type OccasionArt } from './model'

export const LOOK_KEY = 'muslim.occasions.look.v1'
const subs = new Set<() => void>()

export function occasionLook(): boolean {
  try {
    return deviceStorage.getItem(LOOK_KEY) !== 'off'
  } catch {
    return true
  }
}
/** On is the default and is not written, as the settings' other defaults. */
export function setOccasionLook(on: boolean) {
  try {
    if (on) deviceStorage.removeItem(LOOK_KEY)
    else deviceStorage.setItem(LOOK_KEY, 'off')
  } catch {
    // no storage: the look stays on
  }
  for (const f of subs) f()
  // the widgets' lantern or star goes and comes with it (native/widget-data.ts `season`; NativeDevice.tsx listens, in the apps)
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('muslim:widgets'))
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}
export const useOccasionLook = () => useSyncExternalStore(subscribe, occasionLook, () => true)

/** The occasion's layer for the pages that have one, or null: the ordinary page. */
export function useOccasionArt(): OccasionArt | null {
  return artOf(useOccasions(), useOccasionLook())
}
/** An Eid announced, on its day, whatever «مظهر المناسبات» says: that switch turns the ornaments off, not the day. For what the home
 *  does not say on that morning (MihrabHome.tsx). */
export function useEidDay(): boolean {
  const set = artOf(useOccasions(), true)?.set
  const eids = useEids()
  const zone = savedPlace()?.timeZone
  return !!set && set !== 'ramadan' && !!zone && isDayOf(eids, set, ymdIn(new Date(), zone))
}
/** The morning of an Eid announced, from sunrise to Dhuhr, when its own prayer is prayed: no home says there that no prayer is due now,
 *  nor Dhuhr's sunnahs (the council, 24 December). `s`: the prayers' state the home draws from. */
export const useEidMorning = (s: { now: { current?: string | null }; next: { name: string } } | null): boolean => useEidDay() && !!s && !s.now.current && s.next.name === 'dhuhr'

/** The Eid's gold falls once a day: true for the first asking of a day (and the day is kept). */
export const GLITTER_KEY = 'muslim.occasions.glitter.v1'
export function firstGlitter(day: string): boolean {
  try {
    if (deviceStorage.getItem(GLITTER_KEY) === day) return false
    deviceStorage.setItem(GLITTER_KEY, day)
    return true
  } catch {
    return false
  }
}
