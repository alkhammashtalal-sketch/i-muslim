// «منبّه السحور» as the screens read it (Ramadan 1.4.0): the saved choice, kept the same between the settings' rows and
// the Ramadan page's row, and the next ring, from the same days the native sides are given (suhoor.ts suhoorSlots). The
// change itself goes through device.ts applySuhoor alone, from the person's tap.
import { useEffect, useState } from 'react'
import { savedPlace } from '../daily/location'
import { totalOffset } from '../daily/hijri'
import type { AsrSchool, Method } from '../daily/prayer'
import { suhoorNext, type SuhoorNext } from '../v2/daily/ramadan/parts/model'
import { knownEids } from '../occasions/eid-store'
import { lastServerHijri, loadHijriOffset, loadPrayerPrefs } from '../v2/daily/store'
import { loadSuhoorPrefs, suhoorSlots, type SuhoorPrefs } from './suhoor'

export const SUHOOR_EVENT = 'muslim:suhoor'
/** Told after every change, so what one screen turns on the other shows. */
export const suhoorChanged = () => window.dispatchEvent(new Event(SUHOOR_EVENT))

/** The saved choice, read again when it changes. */
export function useSuhoorPrefs(): SuhoorPrefs {
  const [p, set] = useState(loadSuhoorPrefs)
  useEffect(() => {
    const again = () => set(loadSuhoorPrefs())
    window.addEventListener(SUHOOR_EVENT, again)
    return () => window.removeEventListener(SUHOOR_EVENT, again)
  }, [])
  return p
}

/** The next ring and that day's Fajr adhan, or null: off, no place yet, or no fasting day in the days ahead. By what is known of
 *  the Eids, as the alarms themselves (device.ts ctxOf), so it never names a ring that is not set. */
export function suhoorNextNow(prefs: SuhoorPrefs, now = new Date()): (SuhoorNext & { timeZone: string }) | null {
  const place = savedPlace()
  if (!place || !prefs.on) return null
  const p = loadPrayerPrefs(place)
  const server = lastServerHijri()
  const offset = totalOffset(loadHijriOffset(), server.offset)
  const slots = suhoorSlots({ place, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, offset, prefs, now, occasions: server.occasions, eids: knownEids(server, place.timeZone) })
  const n = suhoorNext(slots, now, place.timeZone)
  return n && { ...n, timeZone: place.timeZone }
}
