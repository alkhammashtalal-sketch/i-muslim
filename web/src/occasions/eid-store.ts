// What this device knows of the two Eids, for the one rule on what may be said of them (eid-rule.ts): the server's file as
// last read, kept on the device, and the zones the person is known by (the saved place's, the phone's own). The screens
// read it through useEids, again whenever the file is read or the place changes; the planners through knownEids.
import { useEffect, useSyncExternalStore } from 'react'
import { hijriCalendarKey } from '../daily/hijri'
import { deviceZone, PLACE_EVENT, savedPlace } from '../daily/location'
import { lastServerHijri, loadServerHijri, whenServerHijri, type ServerHijri } from '../v2/daily/store'
import { eidsOf, type Eids } from './eid-rule'

/** The Eids announced to the person, by a read of the server's file (the last one kept by default). `zone`: a place's own,
 *  where it is not the saved one's. */
export const knownEids = (server: ServerHijri = lastServerHijri(), zone: string | null | undefined = savedPlace()?.timeZone): Eids => eidsOf(server, [zone, deviceZone()])

let now: Eids | null = null
let key = ''
// (when the file was read is part of what is known: a month's first days are settled by a read made in them, eid-rule.ts `told`; an
// app left open for days read its screens by the first of its reads, and its reminders by the last)
const keyOf = (e: Eids) => JSON.stringify([e.fitr, e.adha, e.kingdom, e.away, e.at, e.named, hijriCalendarKey()])
const subs = new Set<() => void>()
const wordOf = (e: Eids) => JSON.stringify([e.fitr, e.adha, hijriCalendarKey()])
let word = ''
function look() {
  const e = knownEids()
  if (keyOf(e) === key) return
  // an Eid announced, called off or moved, or a month begun on another day: the reminders and the widgets are written again
  // by it (NativeDevice.tsx), and what is on the screen reads its dates again
  const moved = !!now && word !== wordOf(e)
  now = e
  key = keyOf(e)
  word = wordOf(e)
  for (const f of subs) f()
  if (moved && typeof window !== 'undefined') for (const x of ['muslim:hijri', 'muslim:widgets']) window.dispatchEvent(new Event(x))
}
whenServerHijri(look)
const snapshot = (): Eids => {
  if (!now) look()
  return now!
}
const subscribe = (f: () => void) => {
  subs.add(f)
  if (subs.size === 1) window.addEventListener(PLACE_EVENT, look)
  // the place or the kept file may have changed while nothing read this
  look()
  return () => {
    subs.delete(f)
    if (!subs.size) window.removeEventListener(PLACE_EVENT, look)
  }
}
/** What is known of the two Eids now, the server's file read again when it is due (store.ts, five minutes). */
export function useEids(): Eids {
  useEffect(() => void loadServerHijri(), [])
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
/** For the tests: forget what was read. */
export const resetEids = () => {
  now = null
  key = ''
  word = ''
}
