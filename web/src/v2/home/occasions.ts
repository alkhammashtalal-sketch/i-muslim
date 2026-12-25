// The next occasion under the Hijri date (add-on 0071-add13 §3, after the competing app's «بداية الأشهر الحرم بعد نحو
// 3 أشهر»): the occasions fixed by the Sharia alone (Ramadan, the two Eids, Arafah, the ten of Dhul-Hijjah, Ashura, the
// sacred months, the white days), each by the Umm al-Qura day it begins on and its hadith (data/occasions.json, its
// evidence checked in worker/test). Computed on the device from the same Intl calendar as the calendar page, with the
// same offsets (the user's and the global one set after the Supreme Court's announcement). Nothing leaves the phone.
//
// The line names the occasion that begins today, else the next one to begin: «الأيام البيض · بعد يومين». An occasion
// longer than a day is named on its first day; on the days after it the line looks ahead to the next one (in Ramadan,
// to the Eid; in the ten days, to Arafah).
// The two Eids by the one rule (occasions/eid-rule.ts): «اليوم» and «غدًا» of an Eid by the server's announcement alone;
// not announced, the line passes over it from the day before its computed day to the day after, to the next occasion; and
// from the twenty-ninth of Ramadan in a calendar of thirty days, whose thirtieth may be the Eid (`fitrWaits`): «بعد يومين»
// would deny it. Nor is any other occasion counted to while the Fitr waits: «الأيام البيض بعد ١٣ يومًا», said on the twenty-ninth,
// tells that Shawwal begins tomorrow. In the line's place stands that the announcement decides (cardHijri `unsaid`).
// Ramadan the same (`ramadanWaits`): on the twenty-ninth of Sha'ban, and until the next day's Fajr, whether the calendar calls that
// day «٣٠ شعبان» or «١ رمضان», until the month is said.
import type { Lang } from '../../../../shared/api'
import calendar from '../../../../data/calendar-events.json'
import data from '../../../../data/occasions.json'
import { EVENTS } from '../daily/calendar-model'
import { hijriParts } from '../../daily/hijri'
import { savedPlace } from '../../daily/location'
import { dayTimes, type Ymd } from '../../daily/prayer'
import { loadPrayerPrefs, prayerOptions } from '../daily/store'
import { civilOf, dayWordOf, mayBeFirst, NO_EIDS, thirtieth, type Eids } from '../../occasions/eid-rule'
import { monthNumber } from '../../../../shared/hijri-months'
import { plural } from '../daily/format'
import { hijriDisc } from './hijri-disc'
import type { OccasionStrings } from './strings'

export type OccasionKey = 'ramadan' | 'eid_fitr' | 'dhul_hijjah_ten' | 'arafah' | 'eid_adha' | 'ashura' | 'sacred_rajab' | 'sacred_dhul_qadah' | 'white_days'
/** `day` the Umm al-Qura day it begins on; `to` the last day the line still says «today» (the three white days; the
 *  others on their first day only, then the line looks ahead). */
export type Occasion = { key: OccasionKey; month: number | 'each'; day: number; to: number; notIn: number[]; hadithId: string }
type Row = { key: string; month: number | string; day: number; to?: number; not_in?: number[]; event?: string; hadith_id?: string }

/** The occasions in their file's order (which also decides between two that begin on the same day; none do today). */
export const OCCASIONS: Occasion[] = (data.occasions as Row[]).map((o) => {
  const hadithId = o.hadith_id ?? EVENTS.find((e) => e.key === o.event)?.hadith_id
  if (!hadithId) throw new Error(`occasion ${o.key}: no hadith`)
  return { key: o.key as OccasionKey, month: o.month === 'each' ? 'each' : Number(o.month), day: o.day, to: o.to ?? o.day, notIn: o.not_in ?? [], hadithId }
})

type HDay = { day: number; month: number; year?: number }

/** The occasions whose day the moon's sighting decides (the Sharia review, add-on 0072-add155 §3.4: «صوموا لرؤيته
 *  وأفطروا لرؤيته», HadeethEnc 65492, agreed upon): Ramadan, the two Eids and Arafah (the ninth of Dhul-Hijjah). Their
 *  line under the date card, a countdown by the calendar, carries the calendar's line «… والعبرة … بإعلان …» under it. */
export const SIGHTED: ReadonlySet<OccasionKey> = new Set<OccasionKey>(['ramadan', 'eid_fitr', 'arafah', 'eid_adha'])

/** Whether an occasion's count goes by the calendar alone while the announcement decides its day, near enough for a day to matter: Ramadan
 *  and Arafah the day before and on the day; an Eid not announced to the person, whose count stops two days before it, on its last two.
 *  The line that says so then stands under it (daily/court-line.ts). An Eid announced is the announcement itself, and so is a Ramadan named. */
export function byCalendar(occ: { occasion: { key: OccasionKey }; days: number; year?: number } | null, eids: Eids = NO_EIDS): boolean {
  if (!occ || !SIGHTED.has(occ.occasion.key)) return false
  // Ramadan named by the server (it is, on the evening of its announcement), to who its announcements are for: this one, by its year, for
  // the file keeps the months it named in the years before
  if (occ.occasion.key === 'ramadan' && eids.kingdom !== undefined && occ.year !== undefined && eids.named?.includes(monthNumber(occ.year, 9))) return false
  if (occ.occasion.key === 'eid_fitr') return !eids.fitr && occ.days <= 3
  if (occ.occasion.key === 'eid_adha') return !eids.adha && occ.days <= 3
  return occ.days <= 1
}

/** Whether the home's band already names this very occasion: an Eid on its own day (`eid`, what the band shows). Its line is not
 *  said again under the prayers' table. By night, when the band is the next prayer's, the line stands; and in Ramadan, whose band
 *  is the countdown, it names the occasion after. */
export const saidInBand = (eid: 'eidFitr' | 'eidAdha' | undefined, occ: { occasion: { key: OccasionKey }; days: number } | null): boolean =>
  !!eid && occ?.days === 0 && occ.occasion.key === (eid === 'eidFitr' ? 'eid_fitr' : 'eid_adha')

/** The days the calendar never marks (12 Rabi' I, 27 Rajab, 15 Sha'ban, 1 Muharram; the coordinator's decision, even
 *  when a range covers them, as the white days cover the 15th of Sha'ban): never named by the line either. */
const NOT_MARKED = new Set((calendar.not_marked.days as HDay[]).map((d) => `${d.month}-${d.day}`))
const inMonth = (o: Occasion, month: number) => (o.month === 'each' ? !o.notIn.includes(month) : o.month === month)
const marked = (h: HDay) => !NOT_MARKED.has(`${h.month}-${h.day}`)
/** Whether an occasion begins on a Hijri day. */
export const beginsOn = (o: Occasion, h: HDay) => o.day === h.day && inMonth(o, h.month) && marked(h)
/** Whether the line says «today» for an occasion on a Hijri day: from its first day to its `to`. */
export const holdsOn = (o: Occasion, h: HDay) => h.day >= o.day && h.day <= o.to && inMonth(o, h.month) && marked(h)

/** The occasion of today (`days` 0), else the next one to begin, `days` local days from `today`; null when the Hijri
 *  date cannot be computed (no Umm al-Qura in this engine) or nothing begins within `horizon` days. `eids`: what is known
 *  of the two Eids (none given: none announced). `fitrWaits`: today or tomorrow may be the Fitr, so until it is announced it is
 *  not named on a later day. `year`: the Hijri year of the day it falls on. */
export function nextOccasion(today: Date, hijriOf: (d: Date) => HDay | null, horizon = 400, eids: Eids = NO_EIDS, fitrWaits = false): { occasion: Occasion; days: number; year?: number } | null {
  const read = civilOf(today)
  for (let i = 0; i <= horizon; i++) {
    // Local noon, stepped by the calendar date (safe across a daylight-saving change).
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, 12)
    const h = hijriOf(date)
    const w = dayWordOf(civilOf(date), h, eids, read)
    if (!w) return null
    const eid = fitrWaits && w.eid === 'eid_fitr' && !w.announced ? null : w.eid
    const o = OCCASIONS.find((x) => (x.key === 'eid_fitr' || x.key === 'eid_adha' ? eid === x.key : i === 0 ? holdsOn(x, w.h) : beginsOn(x, w.h)))
    if (o) return { occasion: o, days: i, year: h?.year }
  }
  return null
}

/** Whether a day's Fajr has come at the saved place: from it the calendar names a day nobody has spoken of, as the look does
 *  (occasions/engine.ts doubtfulEve). The day by its own date, the phone's: at the place the date may still be the day before's, whose Fajr
 *  has long passed. With no place there is no Fajr, and the civil day begins the day there too. */
function dawned(now: Date, day: Ymd): boolean {
  const p = savedPlace()
  return !p || !(now.getTime() < dayTimes(p, day, prayerOptions(loadPrayerPrefs(p))).fajr.getTime())
}

/** The date card's Hijri date and its occasion line, from one offset (add-on 0071-add15 §3: the disc applies the same
 *  offset as the line, the user's and the global one), so the two never name different days. `unsaid`: the calendar writes
 *  «١ شوال» or «١٠ ذو الحجة» and nobody announced an Eid, or today or tomorrow is a thirtieth of Ramadan nobody has spoken of, or
 *  Ramadan may begin tomorrow, or with this day's Fajr, and nobody has said (then no occasion at all, so no reader of this counts to
 *  one); so in the line's place stands that the announcement decides (daily/court-line.ts), and neither the date nor a count is taken
 *  for its word. */
export function cardHijri(lang: string, now: Date, offset: number, eids: Eids = NO_EIDS) {
  const of = (d: Date) => hijriParts(d, offset)
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  const [today, tomorrow] = [0, 1].map((k) => civilOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12)))
  // today or tomorrow a thirtieth nobody has spoken of: it may be the Fitr
  const fitrWaits = [today, tomorrow].some((d) => thirtieth(d, offset, eids) === 'doubt')
  const ramadanWaits = mayBeFirst(tomorrow, offset, eids) || (mayBeFirst(today, offset, eids) && !dawned(now, today))
  return { disc: hijriDisc(lang, now, undefined, offset), occasion: ramadanWaits ? null : nextOccasion(now, of, undefined, eids, fitrWaits), unsaid: fitrWaits || ramadanWaits || !!dayWordOf(today, of(noon), eids)?.hidden }
}

/** How far it is, in the words the line uses: today, tomorrow, in n days (under a month), in about n months. */
export type When = { kind: 'today' } | { kind: 'tomorrow' } | { kind: 'days' | 'months'; n: number }
export function whenOf(days: number): When {
  if (days <= 0) return { kind: 'today' }
  if (days === 1) return { kind: 'tomorrow' }
  if (days < 30) return { kind: 'days', n: days }
  return { kind: 'months', n: Math.max(1, Math.round(days / 29.5)) }
}

/** The line's second half in the interface language: «اليوم», «غدًا», «بعد ٣ أيام», «بعد نحو شهرين». */
export function occasionWhen(days: number, o: OccasionStrings, lang: Lang) {
  const w = whenOf(days)
  if (w.kind === 'today') return o.today
  if (w.kind === 'tomorrow') return o.tomorrow
  return plural(w.kind === 'days' ? o.days : o.months, w.n, lang)
}
