// Android only (CLAUDE.md §14): a tap on a prayer's notification of the app's own (the adhan service's while it plays,
// AdhanService.java, and the guard's, AdhanAlarmPlugin.java) comes as a link that carries the prayer:
// imuslim://today/times?tap=maghrib. It leads where every other prayer's alert does (iftar-tap.ts): the Maghrib's to
// «عند الإفطار» on a day of Ramadan, else the prayer times. worker/test/adhan-tap-1224.test.ts.
import { totalOffset } from '../../daily/hijri'
import { savedPlace } from '../../daily/location'
import { ymdIn } from '../../daily/prayer'
import { knownEids } from '../../occasions/eid-store'
import { lastServerHijri, loadHijriOffset } from '../../v2/daily/store'
import { tapUrl } from '../iftar-tap'

/** The page of a tapped prayer's link, by the date and the server's word the phone has now; null: not such a link. */
export function adhanTap(path: string, now = new Date()): string | null {
  const m = /^(\/today\/times)\?tap=([a-z]{3,12})$/.exec(path)
  if (!m) return null
  const server = lastServerHijri()
  const tz = savedPlace()?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  return tapUrl(m[1], m[2], ymdIn(now, tz), totalOffset(loadHijriOffset(), server.offset), server.occasions, knownEids(server))
}
