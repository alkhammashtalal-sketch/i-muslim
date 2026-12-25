// The prayer bells and the daily-portion reminder as LOCAL notifications in the iOS/Android app (reply 0033 §ب3).
// Computed on the device with the engine the web app uses (web/src/daily/prayer.ts, adhan 4.4.4) for the saved place,
// method and Asr school; the portion's reminder «كل يوم بعد العشاء بنصف ساعة» is Isha + 30 minutes, as the Worker's
// Web Push does (worker/src/push/schedule.ts, AFTER_ISHA_MS). Nothing is sent to any server.
//
// iOS keeps at most 64 pending notifications per app (it silently drops the rest), so the plan is the next 64 at most:
// with all six bells and the reminder that is nine days, with one bell two months (PLAN_DAYS caps it). The morning and
// evening adhkar reminders (add-on 0072-add18 §2) and the optional reminders (add-on 0072-add30 §5, reminders.ts) share
// the same 64. The prayers come first: the five of PRAYER_FLOOR_DAYS days ahead, then the adhkar and the sunrise's bell of
// LINKED_FLOOR_DAYS days, then what has a day of its own (a Friday, the eve of a fast, an occasion) of those days, then the
// nearest of everything else.
// The app plans again at every launch and every return to the foreground (web/src/native/NativeDevice.tsx), so the
// window keeps moving while the app is used. This file is pure (no Capacitor): worker/test/native-device.test.ts.
import { dayTimes, type AsrSchool, type LatLng, type Method, type PrayerOptions, type Ymd, ymdIn } from '../daily/prayer'
import { preMessage, pushMessage } from '../daily/notify-text'
import { PRE_KINDS, PRE_PRAYER, preMinutes, type PreAlert, type PreKind } from './pre-prayer'
import { anyExtraOn, REMINDER_KINDS, remindersOfDay, SEASON_KIND, stillToSay, withoutSeasons, type EidLate, type ExtraReminders, type ReminderHadiths, type ReminderKind, type SeasonKind } from './reminders'
import { ADHAN_TEXT, prayerName } from './adhan-strings'
import { anyOccasionOn, occasionOfDay, type OccasionPrefs } from './occasions'
import type { Eids } from '../occasions/eid-rule'
import { OCCASION_TEXT } from './occasion-strings'
import { WIRD_URL, wirdMinutes, type WirdReminder } from './wird-reminder'
import { WIRD_REMINDER_TEXT } from './wird-reminder-strings'
import { TODAY } from '../v2/daily/strings-today'
import type { Lang } from '../../../shared/api'
import { addDays } from './add-days'
import type { AdhanPrefs } from './adhan-prefs'
import { STORY_AHEAD, storyOfDay, type StoryContent, type StoryPrefs } from './story-notif'

export type BellKind = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type AdhkarKind = 'adhkarMorning' | 'adhkarEvening'
/** The iqama reminder after each of the five prayers (add-on 0072-add163 §٣.7, adhan-prefs.ts): off by default. */
export type IqamaKind = 'iqFajr' | 'iqDhuhr' | 'iqAsr' | 'iqMaghrib' | 'iqIsha'
export const IQAMA_KINDS: readonly IqamaKind[] = ['iqFajr', 'iqDhuhr', 'iqAsr', 'iqMaghrib', 'iqIsha']
export const IQAMA_PRAYER = { iqFajr: 'fajr', iqDhuhr: 'dhuhr', iqAsr: 'asr', iqMaghrib: 'maghrib', iqIsha: 'isha' } as const
export const isIqamaKind = (k: unknown): k is IqamaKind => (IQAMA_KINDS as readonly unknown[]).includes(k)
/** The gentle calendar reminder of a season (add-on 0072-add160 §ب10, occasions.ts): at most one an evening. */
export type OccasionKind = 'occasion'
/** The gentle reminder of the day's wird after the prayer the person picks (add-on 0072-add174 §4, wird-reminder.ts). */
export type WirdKind = 'wird'
/** «قصة وفائدة» (add-on 0072-add246 §4, story-notif.ts): at most one a day, on the days its frequency picks. */
export type StoryKind = 'story'
/** «منبّه السحور» as a notification where AlarmKit is not (Ramadan 1.4.0, suhoor.ts): planned by suhoor.ts, not here;
 *  its id slot comes last so no earlier kind's id moves. */
export type SuhoorKind = 'suhoor'
/** The person's own occasions (B16, my-calendar.ts): ids of their own range (eventAlertId), not a day's slot; planned
 *  by calendar-plan.ts, not here. */
export type MyEventKind = 'myEvent'
/** «نبّهني وقت الخروج» (B18, relay/w1/topics/mosques-premium.md; v2/polish/mosques/leave-plan.ts, behind VITE_POLISH_MOSQUES):
 *  planned there, never here; each its own slot of the day after every kind of ALL_KINDS (a type only: no id moves). */
export type LeaveKind = 'leaveFajr' | 'leaveDhuhr' | 'leaveAsr' | 'leaveMaghrib' | 'leaveIsha'
export type AlertKind = BellKind | 'ward' | AdhkarKind | ReminderKind | PreKind | IqamaKind | OccasionKind | WirdKind | StoryKind | SuhoorKind | SeasonKind | MyEventKind | LeaveKind
/** The order of a day's bells and the portion reminder. */
export const KINDS: readonly AlertKind[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'ward']
/** Every kind, also each kind's slot in the notification id: the bells, the portion, then the morning and evening
 *  adhkar reminders (add-on 0072-add18 §2), then the optional reminders of add-on 0072-add30 §5 (reminders.ts: Friday,
 *  al-ayyam al-bid, Monday and Thursday, the Name of the day), then the alerts before the five prayers (add-on
 *  0072-add68 §3, pre-prayer.ts), then the iqama reminders (add-on 0072-add163 §٣.7), then the calendar's seasons (add-on
 *  0072-add160 §ب10), then the wird's reminder (add-on 0072-add174 §4), then «قصة وفائدة» (add-on 0072-add246 §4), then
 *  «منبّه السحور» (Ramadan 1.4.0, suhoor.ts; planAlerts never plans it), then the seasons' fasting reminder (B16, one
 *  slot: no two seasons fall on one evening, reminders.ts seasonFor), each last when added so no earlier kind's id
 *  moves. 28 kinds, within the id's DAY_SLOTS a day. */
export const ALL_KINDS: readonly AlertKind[] = [...KINDS, 'adhkarMorning', 'adhkarEvening', ...REMINDER_KINDS, ...PRE_KINDS, ...IQAMA_KINDS, 'occasion', 'wird', 'story', 'suhoor', SEASON_KIND]
/** The id's slots a day: 32 since 1.2 (16 before, when there were 13 kinds). Every plan replaces the whole pending set
 *  (notify.ts reschedule), so the ids of an older plan never meet these. */
export const DAY_SLOTS = 32
/** The adhkar reminders: off by default, a quarter of an hour after sunrise and after Asr, the minutes adjustable. */
export type AdhkarReminders = { morning: boolean; evening: boolean; morningMin: number; eveningMin: number }
export const ADHKAR_DEFAULTS: AdhkarReminders = { morning: false, evening: false, morningMin: 15, eveningMin: 15 }
/** The minutes the settings offer after sunrise and after Asr. */
export const ADHKAR_MINUTES = [5, 15, 30, 45, 60] as const
export const adhkarMinutes = (n: unknown, fallback = 15) => (ADHKAR_MINUTES as readonly number[]).includes(n as number) ? (n as number) : fallback

/** iOS: «an app can have only the last 64 scheduled local notifications» (UNUserNotificationCenter). */
export const IOS_PENDING_LIMIT = 64
/** The five prayers of this many days ahead are in the plan, whatever else is on (add-on 0072-add280 §4: «الصلاة أولًا
 *  دائمًا»); then LINKED_FLOOR_DAYS days of what is linked to the legal time; the rest of the 64 goes to the nearest of the
 *  others. It was the nearest 64 of everything: with every reminder on, up to twenty a day, a phone not opened for four
 *  days lost its adhan with them (the fake clock's scenario 3, note N3; DELIVERY-1.4 row 1.18). Up to nine alerts a day the
 *  two rules choose the same 64. */
export const PRAYER_FLOOR_DAYS = 7
/** Then what is linked to the legal time («ثم الأذكار المرتبطة، ثم تذكيرات الأهداف»): the morning and the evening adhkar,
 *  and the sunrise's bell, which is no prayer. As many days as the goals are planned for (goal-budget.ts GOAL_DAYS): all
 *  seven would leave everything else half a day. */
export const LINKED_FLOOR_DAYS = 3
const PRAYER_BELLS: ReadonlySet<string> = new Set(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] satisfies BellKind[])
export const isBell = (kind: string) => PRAYER_BELLS.has(kind)
/** One of the five prayers' own bells. */
export const isFive = (kind: string) => isBell(kind) && kind !== 'sunrise'
export const isLinked = (kind: string) => kind === 'adhkarMorning' || kind === 'adhkarEvening' || kind === 'sunrise'
/** Then, for as many days, what has a day of its own: a Friday, the eve of a fast, an occasion. A daily reminder given up
 *  comes again the day after; the eve of Arafah does not. */
export const isDated = (kind: string) => kind === 'friday' || kind === 'fastBid' || kind === 'fastMonThu' || kind === 'occasion'
/** However few alerts are on, plan no further than this many days ahead. */
export const PLAN_DAYS = 60
/** The reminder after Isha (board WardAfter, reply 0031-add16 §7): the same 30 minutes as the Worker. */
export const AFTER_ISHA_MS = 30 * 60_000
const DAY_MS = 86_400_000

export type PlanInput = {
  place: LatLng & { timeZone: string }
  bells: readonly string[]
  ward: boolean
  /** The morning and evening adhkar reminders (add-on 0072-add18 §2); none when absent. */
  adhkar?: AdhkarReminders
  /** Their texts in the interface language (device.ts adhkarTexts); without them no adhkar reminder is planned. */
  adhkarTexts?: AdhkarTexts
  /** The optional reminders (add-on 0072-add30 §5, reminders.ts); none when absent. */
  extra?: ExtraReminders
  /** The alert before each of the five prayers (add-on 0072-add68 §3, pre-prayer.ts); none when absent or off. */
  pre?: PreAlert
  /** The iqama reminder after each of the five (adhan-prefs.ts); none when absent or off. */
  iqama?: AdhanPrefs['iqama']
  /** The gentle calendar reminders (add-on 0072-add160 §ب10, occasions.ts); none when absent or off. */
  occasions?: OccasionPrefs
  /** The wird's reminder after the chosen prayer (add-on 0072-add174 §4, wird-reminder.ts); none when absent or off. */
  wird?: WirdReminder
  /** «قصة وفائدة» (add-on 0072-add246 §4, story-notif.ts) and what the app carries for it in the language; none when
   *  either is absent or it is off. */
  stories?: StoryPrefs
  storyContent?: StoryContent | null
  /** The Hijri offset of the calendar and the date card (the user's and the server's), for al-ayyam al-bid and the seasons. */
  hijriOffset?: number
  /** What is known of the two Eids (occasions/eid-rule.ts): no alert speaks of one, or of the days beside it, but by it. */
  eids?: Eids
  /** The word of an Eid this phone heard of after its reminder's minute (reminders.ts stillToSay). */
  eidLate?: EidLate | null
  /** Their hadiths in the text (reminders.ts REMINDER_HADITHS by default: none while REMINDER_VIRTUE is off). */
  reminderHadiths?: ReminderHadiths
  method: Method
  asr: AsrSchool
  /** The country's precaution minutes with «تلقائي حسب البلد» (add-on 0071-add15 §1.3), as the times screen. */
  adjust?: PrayerOptions['adjust']
  /** The interface language of the texts (one of the ten; any other falls back to Arabic, as pushMessage does). */
  lang: string
  now: Date
  limit?: number
  days?: number
}

export type PlannedAlert = { id: number; at: number; kind: AlertKind; title: string; body: string; url: string }
/** The adhkar reminders' texts (the widgets' own words, web/src/native/widget-strings.ts) and the page each opens. */
export type AdhkarTexts = { title: string; morning: string; evening: string; morningUrl: string; eveningUrl: string }

/** Days since 1970-01-01 of a civil date (no time zone involved). */
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
// The civil date `k` days after `d` (add-days.ts: the rating's rules read it without the alerts' code).
export { addDays }
/** A stable id for one alert of one civil day: the same alert keeps its id from one plan to the next (fits in 32 bits). */
export const alertId = (day: Ymd, kind: AlertKind) => dayNumber(day) * DAY_SLOTS + ALL_KINDS.indexOf(kind) + 1

/** A season's name (the calendar's own, TODAY.events) and its line in the interface language (Arabic for an unknown one). */
export function occasionWords(lang: string, id: keyof (typeof OCCASION_TEXT)['ar']['line'], calendar: keyof (typeof TODAY)['ar']['events']) {
  const L = ((OCCASION_TEXT as Record<string, unknown>)[lang] ? lang : 'ar') as Lang
  return { name: TODAY[L].events[calendar], line: OCCASION_TEXT[L].line[id] }
}

/** The next alerts after `now`, at most `limit` (64): the prayers of PRAYER_FLOOR_DAYS days, then of LINKED_FLOOR_DAYS days
 *  what is linked to the legal time and what has a day of its own, then the nearest of the rest; in time order. */
export function planAlerts(input: PlanInput): PlannedAlert[] {
  const limit = Math.max(0, Math.min(input.limit ?? IOS_PENDING_LIMIT, IOS_PENDING_LIMIT))
  const days = Math.max(1, Math.min(input.days ?? PLAN_DAYS, PLAN_DAYS))
  const on = new Set(KINDS.filter((k) => k !== 'ward' && input.bells.includes(k)))
  if (input.ward) on.add('ward')
  const ad = input.adhkar
  if (ad?.morning && input.adhkarTexts) on.add('adhkarMorning')
  if (ad?.evening && input.adhkarTexts) on.add('adhkarEvening')
  const pre = input.pre?.on ? preMinutes(input.pre.min) : 0
  if (pre) for (const k of PRE_KINDS) on.add(k)
  if (input.iqama?.on) for (const k of IQAMA_KINDS) on.add(k)
  if (input.wird?.on) on.add('wird')
  // The seasons' five reminders (B16) are not this plan's: calendar-plan.ts adds them in the room the adhan leaves, so
  // this plan is the same with them on or off (the Monday and Thursday reminder never gives way to one here).
  const ex0 = input.extra ? withoutSeasons(input.extra) : undefined
  const ex = anyExtraOn(ex0) ? ex0 : undefined
  const occ = anyOccasionOn(input.occasions) ? input.occasions : undefined
  const story = input.stories?.on && input.storyContent ? input.stories : undefined
  let stories = 0
  if ((!on.size && !ex && !occ && !story) || !limit) return []
  const now = input.now.getTime()
  const out: PlannedAlert[] = []
  // The days to plan before the limit may end it: the ranks' own (the cut below) and one more, since a prayer of the civil
  // day after them still comes within them where the phone's clock is not the place's (a traveller's, left on home's time).
  const floor = 1 + (input.bells.some(isFive) ? PRAYER_FLOOR_DAYS : [...on].some(isLinked) || ex || occ ? LINKED_FLOOR_DAYS : -1)
  // From yesterday (an Isha + 30 minutes may fall after midnight) until the limit is passed by whole days.
  const today = ymdIn(input.now, input.place.timeZone)
  for (let k = -1; k < days; k++) {
    const day = addDays(today, k)
    const t = dayTimes(input.place, day, { method: input.method, asr: input.asr, adjust: input.adjust })
    for (const kind of ALL_KINDS) {
      if (!on.has(kind)) continue
      if ((PRE_KINDS as readonly AlertKind[]).includes(kind)) {
        const prayer = PRE_PRAYER[kind as PreKind]
        const at = t[prayer].getTime() - pre * 60_000
        if (!Number.isFinite(at) || at <= now) continue
        out.push({ id: alertId(day, kind), at, kind, ...preMessage(input.lang, prayer, pre) })
        continue
      }
      if (isIqamaKind(kind)) {
        const prayer = IQAMA_PRAYER[kind]
        const at = t[prayer].getTime() + input.iqama!.min[prayer] * 60_000
        if (!Number.isFinite(at) || at <= now) continue
        const x = ADHAN_TEXT[input.lang] ?? ADHAN_TEXT.ar
        out.push({ id: alertId(day, kind), at, kind, title: pushMessage(input.lang, prayer).title, body: x.iqamaBody.replace('{p}', prayerName(input.lang, prayer)), url: '/today/times' })
        continue
      }
      if (kind === 'wird') {
        // the same words every day, the minutes after the chosen prayer (add-on 0072-add174 §4)
        const w = input.wird!
        const at = t[w.prayer].getTime() + wirdMinutes(w.min) * 60_000
        if (!Number.isFinite(at) || at <= now) continue
        const x = WIRD_REMINDER_TEXT[input.lang] ?? WIRD_REMINDER_TEXT.ar
        out.push({ id: alertId(day, kind), at, kind, title: pushMessage(input.lang, 'fajr').title, body: x.body, url: WIRD_URL })
        continue
      }
      const at =
        kind === 'ward'
          ? t.isha.getTime() + AFTER_ISHA_MS
          : kind === 'adhkarMorning'
            ? t.sunrise.getTime() + adhkarMinutes(ad?.morningMin) * 60_000
            : kind === 'adhkarEvening'
              ? t.asr.getTime() + adhkarMinutes(ad?.eveningMin) * 60_000
              : t[kind as BellKind].getTime()
      if (!Number.isFinite(at) || at <= now) continue
      if (kind === 'adhkarMorning' || kind === 'adhkarEvening') {
        const x = input.adhkarTexts!
        const m = kind === 'adhkarMorning'
        out.push({ id: alertId(day, kind), at, kind, title: x.title, body: m ? x.morning : x.evening, url: m ? x.morningUrl : x.eveningUrl })
        continue
      }
      const m = pushMessage(input.lang, kind)
      out.push({ id: alertId(day, kind), at, kind, title: m.title, body: m.body, url: m.url })
    }
    // The optional reminders of the day (each on its own days: Fridays, the evenings before a fast, every morning).
    if (ex) for (const r of stillToSay(remindersOfDay(day, t, ex, input.lang, input.hijriOffset ?? 0, input.reminderHadiths, undefined, input.eids), day, now, input.eidLate)) out.push({ id: alertId(day, r.kind), ...r })
    // The calendar's season beginning the day after, the evening before at the fixed hour (add-on 0072-add160 §ب10).
    if (occ) {
      const o = occasionOfDay(day, input.place.timeZone, occ, input.hijriOffset ?? 0, (x) => occasionWords(input.lang, x.id, x.calendar), input.eids)
      if (o && o.at > now) out.push({ id: alertId(day, o.kind), ...o })
    }
    // «قصة وفائدة» (add-on 0072-add246 §4): the day's one, if its frequency picks the day, clear of the prayers' windows
    // and the quiet hours (story-notif.ts storyOfDay); no more than STORY_AHEAD pending.
    if (story && stories < STORY_AHEAD) {
      const s = storyOfDay(day, t, story, input.storyContent, input.place.timeZone, now)
      if (s) {
        out.push({ id: alertId(day, 'story'), at: s.at, kind: 'story', title: s.title, body: s.body, url: s.url })
        stories++
      }
    }
    // Every alert of a later day comes after all of this one's (a day is a day later), so once the limit is reached
    // with a whole day planned, and the ranks' own days are, nothing later can enter the plan.
    if (out.length >= limit && k >= floor) break
  }
  const byTime = (a: PlannedAlert, b: PlannedAlert) => a.at - b.at
  out.sort(byTime)
  if (out.length <= limit) return out
  const within = (a: PlannedAlert, d: number) => a.at <= now + d * DAY_MS
  const rank = (a: PlannedAlert) => (isFive(a.kind) && within(a, PRAYER_FLOOR_DAYS) ? 0 : !within(a, LINKED_FLOOR_DAYS) ? 3 : isLinked(a.kind) ? 1 : isDated(a.kind) ? 2 : 3)
  return [0, 1, 2, 3].flatMap((r) => out.filter((a) => rank(a) === r)).slice(0, limit).sort(byTime)
}
