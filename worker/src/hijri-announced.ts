// The announcements written in the evening they are made (HIJRI_ANNOUNCED, one value of this Worker: scripts/announce.mjs),
// laid over the deployed file of the Hijri date (web/public/config/hijri.json) before hijri-file.ts reads it, so no code and no
// file is deployed on the night of an Eid, and one command takes it back:
//   { "1448-09-01": "2027-02-08" }   the first of Ramadan: `months` names that month, 0 or −1
//   { "1448-09-01": { "date": "2027-02-07", "early": true } }   the day before the calendar's, of any of the three, with the mark the
//                                    tool writes once its word was typed: that month 1. Without the mark it is nobody's word
//   { "1448-10-01": "2027-03-09" }   the Fitr: `eidFitr` on, on that day, for the Kingdom's zone
//   { "1448-12-10": "2027-05-16" }   the Adha: `eidAdha` the same
//   { "1448-10-01": { "date": "2027-03-09", "zones": ["Asia/Kuwait"] } }   an Eid other countries announced for the same day
//                                    too: for the Kingdom's zone and theirs
// It is the later word: over what the file says of the same month or Eid. Everything else in the file stands. A line that is not
// one of the days it may be (shared/hijri-announced.ts), or a value that is no JSON, changes nothing. What is taken is said
// back in the file as `announced`, for the tool that reads the live file after writing; the app does not read it.
import { announcedOf, announcedZones } from '../../shared/hijri-announced'
import { monthKey } from '../../shared/hijri-months'

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const read = (text: string): Record<string, unknown> | null => {
  try {
    const x: unknown = JSON.parse(text)
    return isObject(x) ? x : null
  } catch {
    return null
  }
}

/** The file's text with the announcements of `value` in it; the same text where there are none. */
export function withAnnounced(text: string, value: string | undefined): string {
  const said = value ? read(value) : null
  const file = said && read(text)
  if (!said || !file) return text
  const announced: Record<string, unknown> = {}
  const months = isObject(file.months) ? { ...file.months } : {}
  const occasions = isObject(file.occasions) ? { ...file.occasions } : {}
  // by year, so the latest Eid is the one that stands
  for (const name of Object.keys(said).sort()) {
    const one = said[name]
    const date = isObject(one) ? one.date : one
    const a = announcedOf(name, date, isObject(one) && one.early)
    if (!a) continue
    // (Ramadan is a month of the calendar, for everyone who reads it: no countries)
    const zones = isObject(one) && a.what !== 'ramadan' ? announcedZones(one.zones) : []
    const early = a.late < 0
    announced[name] = zones.length || early ? { date, ...(zones.length ? { zones } : {}), ...(early ? { early } : {}) } : date
    if (a.what === 'ramadan') {
      months[monthKey(a.month)] = a.late ? -a.late : 0
      continue
    }
    // the Eid's day names its month by itself (hijri-file.ts)
    delete months[monthKey(a.month)]
    const eid = a.what === 'fitr' ? 'eidFitr' : 'eidAdha'
    const was = occasions[eid]
    // (how long its look stands and from when are the file's own words, not the announcement's)
    const look = isObject(was) ? Object.fromEntries(['switchAt', 'days'].filter((k) => k in was).map((k) => [k, was[k]])) : {}
    occasions[eid] = { ...look, on: true, date, zones: ['Asia/Riyadh', ...zones] }
  }
  return Object.keys(announced).length ? JSON.stringify({ ...file, months, occasions, announced }) : text
}
