// The Maghrib adhan is the iftar's alert: there is no second one over it (Ramadan 1.4.0, r140/spec.md §3). On a day of
// Ramadan, tapping its notification opens the Ramadan page at «عند الإفطار»; on any other day the prayer times, as
// before. From the first to the twenty-ninth: the thirtieth may be the Eid until it is announced, and opens the prayer
// times (relay/w1/QUEUE.md 24 Dec 23:42 item 12). Decided when it is tapped, by the date and the server's switch the
// phone has then, so an alert planned before the month was announced opens the right page too. Both phones: the plugin's
// notifications (device.ts onAlertTap) and the Android adhan service's own (android/adhan-tap.ts).
// Pure: worker/test/ramadan-screens-1224.test.ts.
import type { Ymd } from '../daily/prayer'
import { hijriOfDay, occasionOnDay, type OccasionConfig } from '../occasions/engine'

export const IFTAR_URL = '/today/ramadan?part=iftar'

/** Where a tapped alert leads: `url` as planned, or the iftar's section for the Maghrib adhan of a day of Ramadan. */
export const tapUrl = (url: string, kind: unknown, day: Ymd, offset: number, occasions?: OccasionConfig): string =>
  kind === 'maghrib' && occasionOnDay('ramadan', day, offset, occasions) && hijriOfDay(day, offset)!.day <= 29 ? IFTAR_URL : url
