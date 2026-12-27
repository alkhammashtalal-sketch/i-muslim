// «منبّه السحور» (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §2, topics/ramadan-1448.md (ج)1): an alarm
// before the Fajr adhan by the minutes the person picks, on the days of Ramadan by the Umm al-Qura calendar after the
// Hijri offsets (the person's and the server's, as the calendar and the Ramadan page take them; in the Kingdom from its first to
// its last by the server's alone, ramadanFast), and on the other fasting days the person adds (Monday and Thursday, the white
// days), never on an Eid or a day of Tashreeq, nor on one either may fall on; the days before Ramadan are theirs who fast them by
// habit (suhoorReason).
// Off until the person's own tap turns it on (spec §13 Q3, pending: the value is SUHOOR_DEFAULTS.on).
//
// The ways it rings (each platform's code in its own folder, CLAUDE.md §14):
//   iOS 26 and later  AlarmKit, through the silent switch and Focus (web/ios/App/App/SuhoorAlarm.swift), in the
//                     prayers' renewal after the adhan's alarms and before the goals' (AdhanAlarmScheduler.renew);
//   older iOS         a notification in the one budget of 64, after the prayers of the floor days and before the linked
//                     adhkar (goal-budget.ts); its sound follows the silent switch, and the settings say so;
//   Android           an alarm-clock alarm on the alarm stream with «إيقاف» and «غفوة» (web/android/…/suhoor/).
// Never the adhan's sound: the system's alarm sound or the app's calm tone, so it is never taken for the Fajr adhan.
// «غفوة» is ten minutes and never past the Fajr adhan (snoozeUntil). The page computes the days; the native sides
// only keep, renew and ring what it gave them (60 days ahead), so a fake clock drives every rule from here
// (relay/w1/0072-review-queue/r140/fake-clock-plan.md). Pure but for the storage: worker/test/suhoor-148.test.ts.
import { deviceStorage } from '../storage/device'
import { dayTimes, ymdIn, type AsrSchool, type LatLng, type Method, type PrayerOptions, type Ymd } from '../daily/prayer'
import { addDays } from './add-days'
import { byComputation, totalOffset } from '../daily/hijri'
import { fastDayYmd } from '../v2/daily/fasting-model'
import { plural, timeOf } from '../v2/daily/format'
import { TODAY } from '../v2/daily/strings-today'
import { numberLocale } from '../i18n/digits'
import { SUHOOR_TEXT, type SuhoorText } from './suhoor-strings'
import type { Lang } from '../../../shared/api'
import { langTag } from '../../../shared/langs'
import { hijriOfDay, occasionOn, type OccasionConfig } from '../occasions/engine'
import { byNumber, dayWord, inRamadan, NO_EIDS, ramadanDay, ramadanDays, type DayWord, type Eids } from '../occasions/eid-rule'
import { monthNumber } from '../../../shared/hijri-months'

/** The minutes before the Fajr adhan the settings offer (spec §2; Q2 pending with Talal: one place to change). */
export const SUHOOR_MINUTES = [15, 30, 45, 60, 90] as const
export type SuhoorMinutes = (typeof SUHOOR_MINUTES)[number]
/** The default minutes (spec §2; Q2 pending). */
export const SUHOOR_DEFAULT_MINUTES: SuhoorMinutes = 45
/** «غفوة»: ten minutes, as the goals' alarm (GoalActionsCore.snoozeSeconds, GoalStore.SNOOZE_MS). */
export const SUHOOR_SNOOZE_MS = 10 * 60_000
/** A snooze must ring at least this long before the Fajr adhan, or it is not offered. */
export const SUHOOR_SNOOZE_MARGIN_MS = 60_000
/** No alarm is set for a suhoor less than this far ahead (PrayerPlan.alarmLeadMs). */
export const SUHOOR_LEAD_MS = 60_000
/** The days the page writes for the native sides (the widgets' horizon, PLAN_DAYS). */
export const SUHOOR_PLAN_DAYS = 60
/** The alarms AlarmKit holds at once (FajrAlarmConfig.days); renewed at every open, stop and background refresh. */
export const SUHOOR_ALARM_DAYS = 14
/** No goal's alarm within this of a suhoor alarm (goals.md (ب)6, as with a prayer's). */
export const SUHOOR_GOAL_APART_MS = 2 * 60_000

export type SuhoorSound = 'default' | 'gentle'
export type SuhoorPrefs = {
  on: boolean
  minutes: SuhoorMinutes
  /** The other fasting days, by the person's choice (spec §2). Ramadan's days are always in while it is on. */
  monThu: boolean
  white: boolean
  sound: SuhoorSound
  /** The days the person intends to fast («نويتُ صيامه» in the calendar's day sheet, B16 add-on 19:10 §2–3), as the
   *  place's dates «YYYY-MM-DD»: each has its alarm, the switch on or not, unless it is an Eid or of Tashreeq, or may be. */
  days: string[]
}
export const SUHOOR_DEFAULTS: SuhoorPrefs = { on: false, minutes: SUHOOR_DEFAULT_MINUTES, monThu: false, white: false, sound: 'default', days: [] }
/** The intended days kept: the latest this many (the plan looks 60 days ahead). */
export const SUHOOR_DAYS_KEPT = 120
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/
/** On for some day: the switch, or a day intended. */
/** The days intended (B16 «نويتُ صيامه»), read only in the premium calendar's build: kept in the saved choice in the
 *  other build but never acted on, so a phone that once ran it has nothing hidden ringing (the flag written out, so the
 *  other build folds it away). */
export const intendedDays = (p: Partial<Pick<SuhoorPrefs, 'days'>>): readonly string[] => (import.meta.env.VITE_POLISH_CALENDAR === 'on' ? (p.days ?? []) : [])
export const suhoorActive = (p: Pick<SuhoorPrefs, 'on'> & Partial<Pick<SuhoorPrefs, 'days'>>) => p.on || intendedDays(p).length > 0

const KEY = 'muslim.suhoor.v1'
export const suhoorMinutes = (n: unknown): SuhoorMinutes => ((SUHOOR_MINUTES as readonly number[]).includes(n as number) ? (n as SuhoorMinutes) : SUHOOR_DEFAULT_MINUTES)
export function normalizeSuhoor(v: Partial<SuhoorPrefs> | null | undefined): SuhoorPrefs {
  const x = v ?? {}
  const days = Array.isArray(x.days) ? [...new Set(x.days.filter((d): d is string => typeof d === 'string' && DAY_KEY.test(d)))].sort().slice(-SUHOOR_DAYS_KEPT) : []
  return { on: x.on === true, minutes: suhoorMinutes(x.minutes), monThu: x.monThu === true, white: x.white === true, sound: x.sound === 'gentle' ? 'gentle' : 'default', days }
}
/** The choice on the device only (the alarm is the phone's, like «منبّه الفجر», fajr-alarm.ts). */
export function loadSuhoorPrefs(): SuhoorPrefs {
  try {
    return normalizeSuhoor(JSON.parse(deviceStorage.getItem(KEY) ?? '{}') as Partial<SuhoorPrefs>)
  } catch {
    return { ...SUHOOR_DEFAULTS }
  }
}
export function saveSuhoorPrefs(p: SuhoorPrefs) {
  try {
    deviceStorage.setItem(KEY, JSON.stringify(normalizeSuhoor(p)))
  } catch {}
}

export type SuhoorReason = 'ramadan' | 'monThu' | 'white' | 'intended'

/** Whether a day's suhoor is Ramadan's, for this alarm alone, and whether the Eid may yet be that day (`doubt`: the alarm's line
 *  then says both, suhoor-strings.ts `doubt`).
 *  Everything else that calls to a fast is silent on a day the Eid may fall on (eid-rule.ts); Ramadan's own suhoor is not.
 *  Shawwal begins by its announcement and by no calendar: «وأفطروا لرؤيته» (HadeethEnc 65492, agreed upon), so while nobody
 *  has announced it the day after the twenty-ninth may be Ramadan's thirtieth. Who leaned on this alarm the whole month is
 *  not left asleep on a day of the obligation because the word has not reached the phone. So where the server announces for the person (`kingdom`):
 *    - the month begins by the Kingdom's calendar too, not by the person's own «±» (the coordinator, 25 December): at −1 nobody
 *      misses the suhoor of its first day, and at +1 nobody is woken for it on the thirtieth of Sha'ban;
 *    - the thirtieth day from the month's first by the Kingdom's calendar rings until an Eid is announced for it, whether the
 *      calendar calls it «٣٠ رمضان» or «١ شوال», and whatever the person's own «±» makes of it. The Eid announced takes it away:
 *      here, and with the app closed on the native sides (SuhoorPlanCore.swift, SuhoorRules.java `offByEid`);
 *    - no day after the thirtieth ever rings: that one is the Eid without a doubt;
 *    - the server's word that the month is thirty (Shawwal named, worker/src/hijri-file.ts) leaves no doubt to say.
 *  Elsewhere the person's own calendar (`offset`), and its thirtieth in the same way, whether it calls that day «٣٠ رمضان» or
 *  «١ شوال»: the Kingdom's word is not theirs, so no word of their Eid reaches the phone, and it is always in doubt here.
 *  And where the Kingdom began the month off Umm al-Qura, their country may have kept to that one: a day of Ramadan by either rings, for
 *  nobody is left asleep on the first or the last of the obligation by another country's word (the review of 27 December). On a day one
 *  of the two has before the month (`begins`) the line says what it is either way, the thirtieth of Sha'ban's (`thirtieth`).
 *  (`eids` not given at all: the calendar alone.) */
function ramadanFast(day: Ymd, w: DayWord, offset: number, eids: Eids | undefined): { fast: boolean; doubt: boolean; begins?: boolean } {
  const mine = w.h.month === 9
  if (w.announced) return { fast: mine, doubt: false }
  if (!eids) return { fast: mine, doubt: mine && w.h.day === 30 }
  if (eids.kingdom === undefined) {
    const by = ramadanDays(day, offset, eids)
    const fast = by.some(inRamadan)
    return { fast, doubt: fast && by.some((n) => n >= 30), begins: fast && by.some((n) => n < 1) }
  }
  const n = ramadanDay(day, eids.kingdom)
  if (!inRamadan(n)) return { fast: false, doubt: false }
  // (before its thirtieth, a day the person's «±» already gives to Shawwal is still Ramadan's)
  const over = w.h.month === 10
  const k = hijriOfDay(day, eids.kingdom)
  const told = k?.month === 9 && !!eids.named?.includes(monthNumber(k.year, 10))
  return { fast: true, doubt: !told && (n === 30 || over || (mine && w.h.day === 30)) }
}

/** Why a civil day has a suhoor alarm, or null. `offset` the total Hijri offset (hijri.ts totalOffset). Ramadan by its
 *  Umm al-Qura date; Monday and Thursday by the weekday; the white days the 13th–15th. */
/** Ramadan's days are as the occasions engine's (occasions-148, occasions/engine.ts occasionOnDay): the month by the date
 *  after the offsets (in the Kingdom by its own calendar, ramadanFast), while «ramadan» is on (the server's kill switch in
 *  `occasions`; none given: on), no more from the day of an Eid announced (`eids`), and to its thirtieth while none is. Never
 *  another suhoor before a day that is an Eid or of Tashreeq, nor before one either may fall on (occasions/eid-rule.ts).
 *  The thirtieth of Sha'ban and the two days before Ramadan are no such days for who has a fast of their own on them: «لا تقدّموا
 *  رمضان بصوم يوم ولا يومين، إلا رجل كان يصوم صومًا فليصمه» (HadeethEnc 4508, agreed upon); its explanation there names who fasts
 *  Mondays and Thursdays and meets one, and adds what is made up or vowed. Those are the days the person chose here, so they are not
 *  left asleep on one with nothing said, whether Ramadan is announced or not yet; it rings for nobody else (the coordinator, 25
 *  December). The calendar and the reminders go on calling nobody to them (v2/daily/fasting-model.ts, reminders.ts). */
export function suhoorReason(day: Ymd, offset: number, prefs: Pick<SuhoorPrefs, 'monThu' | 'white'> & Partial<Pick<SuhoorPrefs, 'on' | 'days'>>, occasions?: OccasionConfig, eids?: Eids): SuhoorReason | null {
  const w = dayWord(day, offset, eids)
  if (!w) return null
  const h = w.h
  // a day intended (B16): its alarm whether the switch is on or not
  const intended = intendedDays(prefs).includes(ymdKey(day))
  // (the rule keeps a day that may be the first of Ramadan clear of every call, `maybeRamadan`: a fast of the person's own is none)
  const fasted = (!w.noFast || w.maybeRamadan) && !w.unsure
  if (prefs.on === false) return intended && fasted ? 'intended' : null
  if (occasionOn('ramadan', occasions) && ramadanFast(day, w, offset, eids).fast) return 'ramadan'
  if (!prefs.monThu && !prefs.white && !intended) return null
  if (!fasted) return null
  if (prefs.white && h.day >= 13 && h.day <= 15) return 'white'
  const wd = new Date(Date.UTC(day.y, day.m - 1, day.d, 12)).getUTCDay()
  if (prefs.monThu && (wd === 1 || wd === 4)) return 'monThu'
  return intended ? 'intended' : null
}

/** What the alarm's line says on a day intended near Ramadan (`intended` alone: a Monday or a Thursday chosen is a habit, and is told
 *  so by the choice). The app does not know why the day was intended, and nothing but a habit, a fast made up or a vow is fasted then
 *  (the council's Sharia critic, 25 December; HadeethEnc 4508 and its explanation), so the line says that:
 *    `thirtieth`  the thirtieth of Sha'ban while it may still be the first of Ramadan: what it is either way;
 *    `before`     a day or two before Ramadan without a doubt, the thirtieth among them once the month is announced.
 *  By the calendar's own mark of the day (v2/daily/fasting-model.ts), the Kingdom's where its announcements are the person's. */
export type SuhoorEve = 'thirtieth' | 'before'
function eveOf(day: Ymd, offset: number, eids: Eids): SuhoorEve | undefined {
  const d = fastDayYmd(day, eids.kingdom ?? offset, eids)
  return d?.beforeRamadan ? 'before' : d && !d.kind && d.reasons.includes('doubt') ? 'thirtieth' : undefined
}

/** The server's offsets (hijri.ts: each of −2…2). */
export const GLOBAL_OFFSETS = [-2, -1, 0, 1, 2] as const

/** For the native alarms: the days of every server offset, each with the offsets under which it is a fasting day, so the
 *  phone sets the right ones when the offset changes on a night the app is not opened (SuhoorPlanCore.swift `globals`,
 *  SuhoorRules.java). The day's time does not depend on the offset. The server's number is about the month the day is in
 *  (worker/src/hijri-file.ts), so each day is read by Umm al-Qura moved by it, whatever the page's calendar says now. */
export function suhoorSlotsByGlobal(i: Omit<SuhoorInput, 'offset'> & { user: number }): (SuhoorSlot & { globals: number[]; ramadan: boolean })[] {
  const by = new Map<string, SuhoorSlot & { globals: number[]; ramadan: boolean }>()
  for (const g of GLOBAL_OFFSETS)
    for (const { doubt, ...s } of byComputation(() => suhoorSlots({ ...i, offset: totalOffset(i.user, g), ...(i.eids ? { eids: byNumber(i.eids, g) } : {}) }))) {
      // (here the page's own calendar is back)
      const end = s.reason === 'ramadan' ? settledEnd(s.day, totalOffset(i.user, 0), i.eids ?? NO_EIDS) : null
      if (end === 'past') continue
      const unsure = end === 'told' ? false : end === 'doubt' || !!doubt
      // one a day under each number; two or three where the numbers do not say the same of it (the thirtieth of Ramadan: in doubt
      // under the number the page has, no longer under the one that completes the month; a day intended near its beginning, eveOf)
      const key = `${s.day} ${unsure ? 'doubt' : (s.eve ?? '')}`
      const had = by.get(key)
      // `ramadan`: a Ramadan day under every offset it is kept for, so the server's kill switch takes it away on the
      // phone (occasions-148 review); a day that is also the person's own fast (Monday, a white day) under one keeps it.
      if (had) {
        had.globals.push(g)
        had.ramadan = had.ramadan && s.reason === 'ramadan'
      } else by.set(key, { ...s, ...(unsure ? { doubt: true as const } : {}), globals: [g], ramadan: s.reason === 'ramadan' })
    }
  return [...by.values()].sort((a, b) => a.at - b.at)
}
/** What the page's own calendar knows of a day at the end of this Ramadan, whatever number the phone reads later. A number is the
 *  shift of one month, Shawwal's from the 29th on, so by it alone the day after a completed Ramadan would be a thirtieth again.
 *  Once the server's file was read since the month began, its first day is settled: a day after its thirtieth is `past`, and
 *  never rings; the thirtieth is `told` or in `doubt` where this calendar has it in Ramadan. Null: by the number. */
function settledEnd(key: string, offset: number, eids: Eids): 'past' | 'told' | 'doubt' | null {
  const [y, m, d] = key.split('-').map(Number)
  const day = { y, m, d }
  // (elsewhere, where the Kingdom has moved the month, the later of the two calendars: nobody's month is past before it)
  const n = eids.kingdom === undefined ? Math.min(...ramadanDays(day, offset, eids)) : ramadanDay(day, eids.kingdom)
  const first = addDays(day, 1 - n)
  if (n < 30 || typeof eids.at !== 'number' || eids.at < Date.UTC(first.y, first.m - 1, first.d)) return null
  if (n > 30) return 'past'
  if (eids.kingdom === undefined) return 'doubt'
  const w = dayWord(day, eids.kingdom, eids)
  return !w || hijriOfDay(day, eids.kingdom)?.month !== 9 ? null : ramadanFast(day, w, eids.kingdom, eids).doubt ? 'doubt' : 'told'
}

export const ymdKey = (d: Ymd) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`

/** One alarm: the fasting day (the place's date), when it rings and that day's Fajr adhan, both in ms. `doubt`: the thirtieth of
 *  Ramadan with no word yet of the Eid (ramadanFast); `eve`: a day intended near Ramadan (eveOf), or elsewhere the first of Ramadan by
 *  one calendar and not by the other (ramadanFast `begins`). */
export type SuhoorSlot = { day: string; at: number; fajr: number; reason: SuhoorReason; doubt?: true; eve?: SuhoorEve }
/** The line a slot has in the place of its Fajr's, or null: the thirtieth in doubt, or a day intended near Ramadan. */
const lineOf = (t: SuhoorText, s: SuhoorSlot) => (s.doubt ? t.doubt : s.eve ? t[s.eve] : null)

export type SuhoorInput = {
  place: LatLng & { timeZone: string }
  method: Method
  asr: AsrSchool
  adjust?: PrayerOptions['adjust']
  offset: number
  prefs: SuhoorPrefs
  now: Date
  days?: number
  /** The server's occasions part (its kill switches; occasions/engine.ts): none given, the defaults. */
  occasions?: OccasionConfig
  /** What is known of the two Eids (occasions/eid-rule.ts). */
  eids?: Eids
}

/** The alarms of the days ahead, in time order: nothing while it is off; a day whose Fajr the engine cannot give (the
 *  far north in summer) has none; one less than SUHOOR_LEAD_MS ahead is not set. */
export function suhoorSlots(i: SuhoorInput): SuhoorSlot[] {
  if (!suhoorActive(i.prefs)) return []
  const days = Math.max(1, Math.min(i.days ?? SUHOOR_PLAN_DAYS, SUHOOR_PLAN_DAYS))
  const now = i.now.getTime()
  const today = ymdIn(i.now, i.place.timeZone)
  const out: SuhoorSlot[] = []
  for (let k = 0; k <= days; k++) {
    const day = addDays(today, k)
    const reason = suhoorReason(day, i.offset, i.prefs, i.occasions, i.eids)
    if (!reason) continue
    const fajr = dayTimes(i.place, day, { method: i.method, asr: i.asr, adjust: i.adjust }).fajr.getTime()
    if (!Number.isFinite(fajr)) continue
    const at = fajr - i.prefs.minutes * 60_000
    if (at <= now + SUHOOR_LEAD_MS) continue
    const w = reason === 'ramadan' ? dayWord(day, i.offset, i.eids) : null
    const r = w && ramadanFast(day, w, i.offset, i.eids)
    const eve = reason === 'intended' ? eveOf(day, i.offset, i.eids ?? NO_EIDS) : r?.begins ? ('thirtieth' as const) : undefined
    out.push({ day: ymdKey(day), at, fajr, reason, ...(r?.doubt ? { doubt: true as const } : {}), ...(eve ? { eve } : {}) })
  }
  return out
}

/** «غفوة» pressed at `now`: the alarm again ten minutes later, or null when that would not ring a minute before the
 *  Fajr adhan (spec §2: never past Fajr). The native sides apply the same rule (SuhoorPlan.swift, SuhoorStore.java). */
export function snoozeUntil(now: number, fajr: number): number | null {
  const at = now + SUHOOR_SNOOZE_MS
  return at <= fajr - SUHOOR_SNOOZE_MARGIN_MS ? at : null
}

/** A goal's alert is not set within two minutes of a suhoor alarm (as with a prayer's alarm). */
export const clearOfSuhoor = (at: number, slots: readonly { at: number }[]) => !slots.some((s) => Math.abs(s.at - at) < SUHOOR_GOAL_APART_MS)

/** The unit as CLDR's root writes it («٤٥ min», «۲ h»), which Intl gives where the language has no word of its own. */
const ROOT_UNIT = /(^|[^\p{L}])(h|hr|hrs|min|mins)([^\p{L}]|$)/u

/** «{d}»: the minutes before Fajr in the language's own words, an hour and a half as minutes. Intl's long unit where
 *  this engine has the language's words; the app's own (TODAY's «hours» and «minutes») where it has not: ICU carries
 *  no time units for Central Kurdish and only some of Pashto's, and a web view without the language at all answers in
 *  another one (DELIVERY-1.4 1.24, U4: «٤٥ min» in a Kurdish notification). */
export function minutesText(min: number, lang: string): string {
  const [unit, n] = min % 60 === 0 ? (['hour', min / 60] as const) : (['minute', min] as const)
  const own = () => plural((TODAY[lang as Lang] ?? TODAY.en)[unit === 'hour' ? 'hours' : 'minutes'], n, lang as Lang)
  try {
    const f = new Intl.NumberFormat(numberLocale(lang), { style: 'unit', unit, unitDisplay: 'long' })
    // English also speaks for the languages of the any-language layer (numberLocale), whose tag is another's on purpose
    const spoken = f.resolvedOptions().locale.split('-')[0]
    const wanted = langTag(lang).split('-')[0]
    const s = f.format(n)
    return (lang !== 'en' && spoken !== wanted) || ROOT_UNIT.test(s) ? own() : s
  } catch { return own() }
}

export const suhoorText = (lang: string) => SUHOOR_TEXT[lang] ?? SUHOOR_TEXT.ar

/** How it rings on this phone: an alarm (iOS 26 with AlarmKit allowed, Android), a notification (older iOS, or AlarmKit
 *  refused), or nothing (the web). */
export type SuhoorPath = 'alarm' | 'notification' | 'none'
export function suhoorPath(platform: 'ios' | 'android' | 'web', alarm: { supported: boolean; auth: string } | null): SuhoorPath {
  if (platform === 'android') return 'alarm'
  if (platform !== 'ios') return 'none'
  return alarm?.supported && alarm.auth === 'authorized' ? 'alarm' : 'notification'
}

/** The id of a day's suhoor in the notifications' plan (bells.ts alertId, kind «suhoor»). `globals`: the server offsets
 *  under which its day is fasted, when not all of them (fasting-moon.ts). */
/** `intended`: a day only the person's intention gives an alarm (B16): calendar-plan.ts places it in the room the adhan
 *  leaves, or in the place of an adhan a week away or more, not in the suhoor's own place of the budget. */
export type SuhoorAlert = { id: number; at: number; kind: 'suhoor'; title: string; body: string; url: string; sound: SuhoorSound; intended?: true; ramadan?: true; globals?: number[] }
export const SUHOOR_URL = '/today/ramadan'

/** The notifications before iOS 26 (or with AlarmKit refused): one a day, the alarm's words, the Ramadan page. */
export function suhoorAlerts(slots: readonly SuhoorSlot[], prefs: SuhoorPrefs, lang: string, timeZone: string, idOf: (day: Ymd) => number): SuhoorAlert[] {
  const t = suhoorText(lang)
  const d = minutesText(prefs.minutes, lang)
  return slots.map((s) => {
    const [y, m, dd] = s.day.split('-').map(Number)
    const time = timeOf(new Date(s.fajr), lang as Lang, timeZone)
    const line = t.notifBody.replace('{time}', time).replace('{d}', d)
    const first = lineOf(t, s)
    return { id: idOf({ y, m, d: dd }), at: s.at, kind: 'suhoor', title: t.alarmTitle, body: first ? `${first}\n${line}` : line, url: SUHOOR_URL, sound: prefs.sound, ...(s.reason === 'intended' ? { intended: true as const } : {}), ...(s.reason === 'ramadan' ? { ramadan: true as const } : {}) }
  })
}

/** What the native sides keep (SuhoorAlarm.configure): the slots with each one's line, and the words. */
export type SuhoorNative = {
  on: boolean
  sound: SuhoorSound
  title: string
  stop: string
  snooze: string
  channel: string
  /** `ramadan`: a Ramadan day, which the native sides drop while the server's «ramadan» is off (occasions-148 review). `sub`: the
   *  line under the title; on the thirtieth in doubt, and on a day intended near Ramadan, what the day is (lineOf). */
  slots: { day: string; at: number; fajr: number; sub: string; globals?: number[]; ramadan?: true }[]
  /** The server's «ramadan» switch the page read with the offset (occasions/engine.ts occasionOn), kept by the same
   *  fresher-read rule; absent: on. */
  ramadanOn?: boolean
  /** The server's Hijri offset the page read (its last good value), and the address to read it again from. */
  global?: number
  hijriUrl?: string
  /** The place's time zone: an Eid the server announces for it (and for the phone's own) takes its day's alarm away while
   *  the app is closed (SuhoorPlanCore.swift, SuhoorRules.java `eidDays`). */
  zone?: string
  /** The Eids the page read with the offset (civil days «2027-03-09»; null: not announced), kept by the same
   *  fresher-read rule: one called off gives its day's alarm back. */
  eids?: { fitr: string | null; adha: string | null }
  /** When the page read that value from the server (ms; occasions-148, fake-clock F2): the native sides keep the
   *  fresher of it and their own background read, so a page offline at an open never sends an older value over a
   *  newer one. Absent: never read well (the native side's own value stands, if it has one). */
  globalAt?: number
}
export function suhoorNative(slots: readonly (SuhoorSlot & { globals?: number[]; ramadan?: boolean })[], prefs: SuhoorPrefs, lang: string, timeZone: string, stop: string, server?: { global: number; hijriUrl?: string; globalAt?: number | null; ramadanOn?: boolean; eids?: Eids }): SuhoorNative {
  const t = suhoorText(lang)
  const now = (s: { globals?: number[] }) => Number(!!server && !!s.globals?.includes(server.global))
  return {
    ...(server ? { global: server.global, ...(server.hijriUrl && /^https?:\/\//.test(server.hijriUrl) ? { hijriUrl: server.hijriUrl } : {}), ...(typeof server.globalAt === 'number' && Number.isFinite(server.globalAt) ? { globalAt: server.globalAt } : {}), ...(typeof server.ramadanOn === 'boolean' ? { ramadanOn: server.ramadanOn } : {}), ...(server.eids ? { eids: { fitr: server.eids.fitr && ymdKey(server.eids.fitr), adha: server.eids.adha && ymdKey(server.eids.adha) } } : {}) } : {}),
    on: suhoorActive(prefs),
    zone: timeZone,
    sound: prefs.sound,
    title: t.alarmTitle,
    stop,
    snooze: t.snooze,
    channel: t.name,
    // (of a day's two, the one under the number in force first: a snooze on the iPhone takes its line from the first of its day)
    slots: [...slots].sort((a, b) => a.at - b.at || now(b) - now(a)).map((s) => ({ day: s.day, at: s.at, fajr: s.fajr, sub: lineOf(t, s) ?? t.alarmSub.replace('{time}', timeOf(new Date(s.fajr), lang as Lang, timeZone)), ...(s.globals ? { globals: s.globals } : {}), ...((s.ramadan ?? s.reason === 'ramadan') ? { ramadan: true as const } : {}) })),
  }
}
