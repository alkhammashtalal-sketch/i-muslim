// The Maghrib adhan is the iftar's alert: there is no second one over it (Ramadan 1.4.0, r140/spec.md §3). On a day of
// Ramadan, tapping its notification opens the Ramadan page at «عند الإفطار»; on any other day the prayer times, as
// before. The thirtieth may be the Eid until it is announced, and opens the prayer times (relay/w1/QUEUE.md 24 Dec 23:42
// item 12); which day that is, and whether the server has said the month is thirty, the one rule says (occasions/eid-rule.ts
// `thirtieth`). Decided when it is tapped, by the date and the server's switch the
// phone has then, so an alert planned before the month was announced opens the right page too. Both phones: the plugin's
// notifications (device.ts onAlertTap) and the Android adhan service's own (android/adhan-tap.ts).
// Pure but for the page's own address: worker/test/ramadan-screens-1224.test.ts.
import type { Ymd } from '../daily/prayer'
import { NO_EIDS, thirtieth, type Eids } from '../occasions/eid-rule'
import { occasionOnDay, type OccasionConfig } from '../occasions/engine'
import { EVENT } from '../quran/route'

export const IFTAR_URL = '/today/ramadan?part=iftar'

/** Where a tapped alert leads: `url` as planned, or the iftar's section for the Maghrib adhan of a day of Ramadan. `eids`: what
 *  is known of the two Eids (occasions/eid-store.ts knownEids; none given: the thirtieth is in doubt). */
export const tapUrl = (url: string, kind: unknown, day: Ymd, offset: number, occasions?: OccasionConfig, eids: Eids = NO_EIDS): string =>
  kind === 'maghrib' && occasionOnDay('ramadan', day, offset, occasions) && thirtieth(day, offset, eids) !== 'doubt' ? IFTAR_URL : url

/** Each time the app is sent to the iftar's section with the Ramadan page open already: the page stays as it is on such a move, so
 *  nothing else tells it. Returns the way to stop. */
export function onIftarAsked(go: () => void): () => void {
  const h = () => {
    if (new URLSearchParams(location.search).get('part') === 'iftar') go()
  }
  window.addEventListener(EVENT, h)
  return () => window.removeEventListener(EVENT, h)
}
