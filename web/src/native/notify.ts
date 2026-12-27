// The app's bells and portion reminder (reply 0033 §ب3) through @capacitor/local-notifications: the plan of
// web/src/native/bells.ts handed to the system, which rings them with the app closed. Nothing leaves the device.
//
// - Permission is asked only from the user's tap on a bell or on the reminder switch (applyLocal). A reschedule (at
//   launch, on return to the foreground, after a change of place, method or language) never asks: without the
//   permission it schedules nothing (since plugin 8.3 schedule() itself would ask, so it is not called).
// - Every reschedule replaces the whole set: what is pending is cancelled, the new plan is scheduled. All the app's
//   notifications are these alerts, so «pending» is only ours.
// - Android (deferred by reply 0034, the code stays common): POST_NOTIFICATIONS is the same requestPermissions() call
//   on Android 13+. Exact time on Android 12+ needs «Alarms & reminders» (SCHEDULE_EXACT_ALARM), which the user grants
//   in the system settings; the app never opens that screen by itself. Each alert asks for exactness only when that
//   grant is already there (isExactNotification), otherwise it is an inexact alarm allowed while idle (allowWhileIdle).
//   The plugin's own default (exact, opening the settings screen at every schedule()) is never used.
import type { LocalNotificationsPlugin } from '@capacitor/local-notifications'
import type { Place } from '../daily/location'
import type { AsrSchool, Method, PrayerOptions } from '../daily/prayer'
import { IOS_PENDING_LIMIT, planAlerts, type AdhkarReminders, type AdhkarTexts, type PlanInput, type PlannedAlert } from './bells'
import { CALM as CALM_TONE, interruptionLevelFor, soundFor, type AlertSoundKind, type Ready, type SoundChoice, type TimeSensitiveSetting } from './alert-sounds'
import { entryChannel } from './android/alert-channels'
import { farPrayers, renewNotice, type RenewNotice } from './android/far-prayers'
import { wholeText } from './android/notify-android'
import { anyEventAlert, type MyEvents } from './my-calendar'
import { anyExtraOn, isReminderKind, REMINDER_KINDS, SEASON_IDS, SEASON_KIND, type EidLate, type ExtraReminders } from './reminders'
import { isPreKind, type PreAlert } from './pre-prayer'
import { isPrayer, modeFor, muezzinFor, type AdhanPrefs } from './adhan-prefs'
import { entrySound, SILENCE_IOS, type Caps } from './adhan-sound'
import { DAY_SLOTS, isIqamaKind } from './bells'
import { PUSH_TEXT } from '../daily/notify-text'
import { timeOf } from '../v2/daily/format'
import type { Lang } from '../../../shared/api'
import { anyOccasionOn, OCCASION_IDS, occasionOn, type OccasionPrefs } from './occasions'
import { NO_EIDS, onceTold, type Eids } from '../occasions/eid-rule'
import type { WirdReminder } from './wird-reminder'
import { storyOn, type StoryContent, type StoryPrefs } from './story-notif'
import type { GoalAlert } from '../daily/goal-reminders'
import { budgetPlan } from './goal-budget'
import type { SuhoorAlert } from './suhoor'
import { eidsUnder, MOVE_DAYS, moonNative, moonPlan, type MoonItem, type MoonNative, type MoonServer } from './fasting-moon'
import { laterAlerts } from './later-ios'
import type { MosquePrefs } from '../daily/saved-mosques'
import { nmBudget, type NmAlert } from '../starter/new-muslim/premium/nm-reminder'
import type { QiblaAlert } from '../v2/polish/qibla/qibla-reminder'

export type NotifyApi = Pick<LocalNotificationsPlugin, 'checkPermissions' | 'requestPermissions' | 'getPending' | 'cancel' | 'schedule' | 'checkExactNotificationSetting'> & {
  /** The iPhone (alert-plan-ios.ts, native AlertPlan.swift; Talal 7 Dec, relay/w1/topics/adhan.md (د)): the whole plan in
   *  one call, added with absolute dates and compared with what is pending (only what differs changes), on the native
   *  side's one serial line. Absent (Android, the web): the plugin's cancel and schedule, as before. */
  apply?: (o: { notifications: Record<string, unknown>[]; moon?: MoonNative; later?: MoonNative }) => Promise<unknown>
}
/** Nothing is ever handed to the system for a time at or before now + this (the coordinator's review of 7 Dec, point 4:
 *  the plugin delivers a past `at` at once, so a late plan would ring an old alert). */
export const PAST_MARGIN_MS = 5_000
/** The bells, the portion reminder, (add-on 0072-add18 §2) the morning and evening adhkar reminders, (add-on
 *  0072-add30 §5) the optional reminders: Friday, the fasting days, the Name of the day, and (add-on 0072-add68 §3) the
 *  alert before the five prayers, and (add-on 0072-add160 §ب10) the gentle reminders of the calendar's seasons. */
/** `mosque`: «مسجدي», «جامع الجمعة» and «نبّهني وقت الخروج» (B18, daily/saved-mosques.ts), only in a build with
 *  VITE_POLISH_MOSQUES=on (device.ts prefsOf); every use below reads the switch where it is written, so off it is dead code. */
export type AlertPrefs = { bells: string[]; ward: boolean; adhkar?: AdhkarReminders; extra?: ExtraReminders; pre?: PreAlert; iqama?: AdhanPrefs['iqama']; occasions?: OccasionPrefs; wird?: WirdReminder; stories?: StoryPrefs; mosque?: MosquePrefs; calendar?: CalendarAlerts }
/** B16 (VITE_POLISH_CALENDAR, device.ts prefsOf): the person's occasions and the days they intend to fast; planned with
 *  the seasons' reminders by calendar-plan.ts, in the room the adhan alerts leave. */
export type CalendarAlerts = { events: MyEvents; intended: string[] }
export type AlertContext = {
  place: Place | null
  method: Method
  asr: AsrSchool
  adjust?: PrayerOptions['adjust']
  lang: string
  platform: 'ios' | 'android' | 'web'
  /** The adhkar reminders' texts in the interface language; without them no adhkar reminder is planned. */
  adhkarTexts?: AdhkarTexts
  /** The Hijri offset of the calendar and the date card (the user's and the server's), for al-ayyam al-bid. */
  hijriOffset?: number
  /** What is known of the two Eids (occasions/eid-rule.ts). */
  eids?: Eids
  eidLate?: EidLate | null
  /** The prayer alert's sound (add-on 0072-add18 §1) and the downloaded files the phone has verified; and each prayer's
   *  own choice with what the phone's alarm can ring («لكل صلاة صوتها», adhan-prefs.ts, adhan-sound.ts). */
  sound?: { choice: SoundChoice; ready: Ready; adhan?: { prefs: AdhanPrefs; caps: Caps } }
  /** «حساس للوقت» (add-on 0072-add34 §ب5): the switch, and the iPhone's setting (null: unknown or not an iPhone, so the
   *  level is never asked; Android reads the switch alone). */
  timeSensitive?: { on: boolean; setting: TimeSensitiveSetting | null }
  /** «قصة وفائدة» (add-on 0072-add246 §4): what the app carries for it in the language, read on the device
   *  (story-content.ts); without it none is planned. */
  storyContent?: StoryContent | null
  /** «منبّه السحور» as notifications (suhoor.ts suhoorAlerts), only where it is not an alarm (before iOS 26, or AlarmKit
   *  refused): they take the 64 after the prayers of the floor days (goal-budget.ts). */
  suhoor?: SuhoorAlert[]
  /** …and those of the days fasted only under another server offset (suhoor-device.ts `later`). */
  suhoorLater?: SuhoorAlert[]
  /** The Hijri offsets of the plan, so the fasting alerts follow an announcement made while the app is closed
   *  (fasting-moon.ts); without them the plan is as before. `tell`: Android's way to its native side (the iPhone takes
   *  them with the plan). */
  moon?: MoonServer & { tell?: (o: MoonNative | null) => Promise<unknown> }
  /** B16 «مناسباتي»: the occasions' reminder lines in the language (device.ts ctxOf), in the premium calendar's
   *  build only; without them no occasion is planned. */
  eventWords?: { day: string; dayBefore: string; weekBefore: string }
  /** «ذكّرني كل يوم» of «المسلم الجديد»'s plan (B17, starter/new-muslim/premium/nm-reminder.ts), read only in a build
   *  with VITE_POLISH_NEWMUSLIM=on (device.ts): never in an adhan alert's or the suhoor's place, only in the farthest
   *  other alert's (nmBudget). */
  nm?: NmAlert[]
  /** «ذكّرني قبلها» of «الشمس فوق الكعبة» (B20, v2/polish/qibla/qibla-reminder.ts), read only in a build with
   *  VITE_POLISH_QIBLA=on (device.ts): never in an adhan alert's or the suhoor's place, nor in the goals' or B17's, only
   *  in the farthest other alert's (qiblaBudget). */
  qibla?: QiblaAlert[]
}
export type ApplyResult = 'ok' | 'denied' | 'no_place' | 'error'

/** «نبّهني وقت الخروج» is on with «مسجدي» saved (B18; VITE_POLISH_MOSQUES=on only). */
const leaveOn = (p: AlertPrefs) => import.meta.env.VITE_POLISH_MOSQUES === 'on' && !!p.mosque?.leave.on && !!p.mosque.mine
const anyOn = (p: AlertPrefs) => anyEventAlert(p.calendar?.events) || !!p.calendar?.intended.length || p.bells.length > 0 || p.ward || !!p.adhkar?.morning || !!p.adhkar?.evening || anyExtraOn(p.extra) || !!p.pre?.on || !!p.iqama?.on || anyOccasionOn(p.occasions) || !!p.wird?.on || storyOn(p.stories) || leaveOn(p)

/** Every alert switch that is on, one key each: a bell, the portion reminder, each adhkar reminder, each optional
 *  reminder, the alert before the prayers, the iqama, each season, the wird, each type of «قصة وفائدة». Some key here
 *  exactly when anyOn. */
export function switchesOn(p: AlertPrefs | undefined): Set<string> {
  const on = new Set<string>()
  if (!p) return on
  for (const b of p.bells) on.add(`bell:${b}`)
  if (p.ward) on.add('ward')
  if (p.adhkar?.morning) on.add('adhkar:morning')
  if (p.adhkar?.evening) on.add('adhkar:evening')
  for (const k of REMINDER_KINDS) if (p.extra?.[k]) on.add(`extra:${k}`)
  for (const k of SEASON_IDS) if (p.extra?.[k]) on.add(`extra:${k}`)
  for (const e of p.calendar?.events.list ?? []) if (e.remind !== 'none') on.add(`event:${e.id}`)
  for (const d of p.calendar?.intended ?? []) on.add(`intend:${d}`)
  if (p.pre?.on) on.add('pre')
  if (p.iqama?.on) on.add('iqama')
  for (const id of OCCASION_IDS) if (occasionOn(p.occasions, id)) on.add(`occasion:${id}`)
  if (p.wird?.on) on.add('wird')
  if (storyOn(p.stories)) for (const t of p.stories!.types) on.add(`story:${t}`)
  if (leaveOn(p)) on.add('leave')
  return on
}
/** Condition C2 of the review of defaults-140 (13 Dec): a change that only turns things off (what is on after it is
 *  some of what was on before it, and less) needs no permission and no place. Without `was`, never. */
export function offOnly(was: AlertPrefs | undefined, next: AlertPrefs): boolean {
  if (!was) return false
  const before = switchesOn(was)
  const after = switchesOn(next)
  return after.size < before.size && [...after].every((k) => before.has(k))
}

/** «جرّب الأذان الآن» on Android (adhan-check-device.ts): its own id, which a reschedule leaves alone. */
export const TEST_ID = 2_000_000_284

async function cancelAll(api: NotifyApi) {
  const { notifications } = await api.getPending()
  const ours = notifications.filter((n) => Number(n.id) !== TEST_ID)
  if (ours.length) await api.cancel({ notifications: ours.map((n) => ({ id: n.id })) })
}

/** Android 12+ only: whether the user has already allowed exact alarms (never asks). */
async function exactAllowed(api: NotifyApi, platform: AlertContext['platform']) {
  if (platform !== 'android') return false
  try {
    return (await api.checkExactNotificationSetting()).exact_alarm === 'granted'
  } catch {
    return false
  }
}

/** Android draws a notification's status-bar icon in one colour from its shape: the app's own (the disc with «مسلم» cut
 *  out, web/scripts/android-assets.mjs), tinted with the icon's ground (reply 0066). iOS shows the app icon itself. */
const ANDROID_ICON = { smallIcon: 'ic_stat_muslim', iconColor: '#1E3A6B' }

// The alert before a prayer (add-on 0072-add68 §3) takes the reminders' quiet sound: the prayer's own sound (the adhan
// when chosen) stays for its entry.
const soundKind = (k: PlannedAlert['kind']): AlertSoundKind =>
  k === 'fajr' ? 'fajr' : k === 'sunrise' ? 'sunrise' : k === 'ward' ? 'ward' : k === 'adhkarMorning' || k === 'adhkarEvening' || isReminderKind(k) || k === SEASON_KIND || k === 'myEvent' || isPreKind(k) || isIqamaKind(k) || k === 'occasion' || k === 'wird' || k === 'story' || (import.meta.env.VITE_POLISH_MOSQUES === 'on' && k.startsWith('leave')) ? 'adhkar' : 'prayer'

/** The alert's sound; on Android, with the switch on, the five entries' own high-importance channel for that sound. */
export const soundOf = (a: PlannedAlert, platform?: AlertContext['platform'], sound?: AlertContext['sound'], ts?: AlertContext['timeSensitive'], lang = 'ar') => {
  if (!platform) return {}
  // «منبّه السحور» (suhoor.ts): the phone's sound or the calm tone, never the adhan, whatever the prayers ring.
  if (a.kind === 'suhoor') return platform === 'ios' ? { sound: (a as Partial<SuhoorAlert>).sound === 'gentle' ? CALM_TONE.ios : 'default' } : {}
  const ready = sound?.ready ?? {}
  const choice = sound?.choice ?? 'system'
  let base: { sound?: string; channelId?: string }
  if (sound?.adhan && isPrayer(a.kind)) {
    const { prefs, caps } = sound.adhan
    const prayer = a.kind
    const e = entrySound({ prayer, mode: modeFor(prefs, prayer, choice), muezzin: muezzinFor(prefs, prayer), lang, os: platform, ready, caps, own: prefs.modes[prayer] !== undefined || prefs.muezzin[prayer] !== undefined })
    base = {}
    if (e.sound) base.sound = e.sound
    if (e.channelId) base.channelId = e.channelId
  } else base = soundFor(soundKind(a.kind), choice, platform, ready)
  return platform === 'android' ? entryChannel(a.kind, base, ready, ts?.on ?? false) : base
}

/** Android: an entry whose full adhan the adhan service plays has no plain notification (the service shows its own,
 *  with «إيقاف»). */
export const alarmRings = (a: PlannedAlert, ctx: Pick<AlertContext, 'platform' | 'sound'>) => {
  if (ctx.platform !== 'android' || !isPrayer(a.kind) || !ctx.sound?.adhan?.caps.alarm[a.kind]) return false
  const { prefs } = ctx.sound.adhan
  const mode = modeFor(prefs, a.kind, ctx.sound.choice)
  // «الأذان يُسمع دائمًا» (add-on 0072-add284): the opening too, on the alarm stream.
  return mode === 'full' || (prefs.always !== false && mode === 'short')
}

/** «حساس للوقت» (add-on 0072-add34 §ب5), iPhone only: the five prayers' entry, when the switch is on and the app carries
 *  the entitlement (alert-sounds.ts interruptionLevelFor). */
const levelOf = (kind: string, platform?: AlertContext['platform'], ts?: AlertContext['timeSensitive'], goal?: 'passive' | 'timeSensitive') => {
  const level = interruptionLevelFor(kind, platform, ts)
  // A goal's reminder (add-on 0072-add280) brings its own level, through this one way to it.
  const chosen = goal ?? level
  return chosen ? { interruptionLevel: chosen } : {}
}

/** The category of a prayer's entry notification on the iPhone (add-on 0072-add278 §1): its two buttons «صليت» and
 *  «ذكّرني بعد ١٠ دقائق», registered and handled by the app's own code (web/ios/App/App/PrayerActions.swift), so they
 *  work from the Lock Screen and the Apple Watch with the app closed. */
export const PRAYER_CATEGORY = 'muslim-prayer'
const DAY_MS = 86_400_000
/** The civil day an alert was planned for, from its id (bells.ts alertId: the day's number × DAY_SLOTS + the kind's
 *  slot + 1): the day «صليت» marks, the log's own day even for an Isha after midnight. */
export const alertDay = (id: number) => new Date(Math.floor((id - 1) / DAY_SLOTS) * DAY_MS).toISOString().slice(0, 10)

/** iPhone only, the five prayers' entry: the title is the prayer and its time as the app writes them («العصر ٣:٢٥ م»),
 *  the one line the Apple Watch shows first (its short look: «the app name and icon along with the title string»,
 *  apple-docs.md a), with the buttons' category and the prayer and day «صليت» marks. Android is left exactly as it was. */
const prayerEntry = (a: PlannedAlert, platform?: AlertContext['platform'], lang = 'ar', tz?: string) => {
  if (platform !== 'ios' || !isPrayer(a.kind)) return {}
  const key = PUSH_TEXT[lang] ? lang : 'ar'
  const name = PUSH_TEXT[key].prayer[a.kind] ?? a.kind
  const time = tz ? timeOf(new Date(a.at), key as Lang, tz) : ''
  return { title: time ? `${name} ${time}` : name, actionTypeId: PRAYER_CATEGORY, extra: { url: a.url, kind: a.kind, prayer: a.kind, day: alertDay(a.id) } }
}

/** The plugin's notification for one planned alert, with its sound (alert-sounds.ts soundFor): a file name on iOS, a
 *  channel on Android; on the iPhone a prayer's entry also carries its buttons (prayerEntry; `tz` the place's zone). */
export const toNotification = (a: PlannedAlert, exact: boolean, platform?: AlertContext['platform'], sound?: AlertContext['sound'], ts?: AlertContext['timeSensitive'], lang?: string, tz?: string) => {
  const s: { sound?: string; channelId?: string } = soundOf(a, platform, sound, ts, lang)
  const entry = prayerEntry(a, platform, lang, tz)
  const n = {
    id: a.id,
    title: a.title,
    body: a.body,
    schedule: { at: new Date(a.at), allowWhileIdle: true },
    isExactNotification: exact,
    extra: { url: a.url, kind: a.kind } as Record<string, unknown>,
    ...(platform === 'android' ? { ...ANDROID_ICON, ...wholeText(a.body) } : {}),
    ...s,
    // The suhoor takes the prayers' «حساس للوقت» (through a Focus, as the Fajr entry), never «critical».
    ...levelOf(a.kind === 'suhoor' ? 'fajr' : a.kind, platform, ts),
    ...entry,
  }
  // iPhone (Talal 7 Dec, adhan.md (د)): the alert's own time in its extra, the one time the native side ever reads back
  // (AlertPlan.swift: the sync, «فحص الأذان», the log), never a trigger's «next date». Android is left as it was.
  if (platform === 'ios') n.extra = { ...n.extra, at: a.at }
  // iPhone, a Ramadan day's suhoor (occasions-148 review): marked, so the background refresh takes it away when the
  // server's «ramadan» is off while the app is closed (SuhoorPlanCore.swift dropRamadan).
  if (platform === 'ios' && a.kind === 'suhoor' && (a as Partial<SuhoorAlert>).ramadan) n.extra = { ...n.extra, ramadan: true }
  // iPhone, a prayer's entry (add-on 0072-add284 §1): its sound named in its extra too, so «فحص الأذان» reads the pending
  // ones back against the chosen sound (adhan-always.ts staleSounds), and as `clip`, which the native side
  // (AdhanAlarm.swift syncNotifications) takes off while an adhan alarm rings that minute and gives back when it is gone.
  // Android is left as it was (its adhan rings through the adhan service).
  if (platform === 'ios' && isPrayer(a.kind)) n.extra = { ...n.extra, sound: s.sound ?? '', ...(s.sound && s.sound !== 'default' ? { clip: s.sound } : {}) }
  return n
}

/** The category of a goal's reminder on the iPhone (add-on 0072-add280 §3): «تم» and «ذكّرني بعد ١٠ دقائق», handled by
 *  the app's own code with the app closed (web/ios/App/App/GoalReminders.swift), on the Apple Watch too, as the prayers'
 *  buttons are (add278). */
export const GOAL_CATEGORY = 'muslim-goal'

/** «المسلم الجديد»'s daily reminder (B17) as the plugin's notification: its one line as the title, the reminders' quiet
 *  sound (the adhkar's: soundFor), and the plan's page on a tap. Only in a build with VITE_POLISH_NEWMUSLIM=on. */
export const toNmNotification = (a: NmAlert, exact: boolean, platform?: AlertContext['platform'], sound?: AlertContext['sound']) => ({
  id: a.id,
  title: a.title,
  body: a.body,
  schedule: { at: new Date(a.at), allowWhileIdle: true },
  isExactNotification: exact,
  extra: { url: a.url, kind: a.kind, ...(platform === 'ios' ? { at: a.at } : {}) } as Record<string, unknown>,
  ...(platform === 'android' ? { ...ANDROID_ICON, ...wholeText(a.body) } : {}),
  ...(platform ? soundFor('adhkar', sound?.choice ?? 'system', platform, sound?.ready ?? {}) : {}),
})

/** «الشمس فوق الكعبة»'s alert (B20) as the plugin's notification: its title and line, the reminders' quiet sound (the
 *  adhkar's: soundFor), and the Qibla screen on a tap. Only in a build with VITE_POLISH_QIBLA=on. */
export const toQiblaNotification = (a: QiblaAlert, exact: boolean, platform?: AlertContext['platform'], sound?: AlertContext['sound']) => ({
  id: a.id,
  title: a.title,
  body: a.body,
  schedule: { at: new Date(a.at), allowWhileIdle: true },
  isExactNotification: exact,
  extra: { url: a.url, kind: a.kind, ...(platform === 'ios' ? { at: a.at } : {}) } as Record<string, unknown>,
  ...(platform === 'android' ? { ...ANDROID_ICON, ...wholeText(a.body) } : {}),
  ...(platform ? soundFor('adhkar', sound?.choice ?? 'system', platform, sound?.ready ?? {}) : {}),
})

/** Android's «افتح التطبيق لتحديث المواقيت» before its last planned prayer (far-prayers.ts), with the reminders' quiet
 *  sound (the adhkar's: soundFor), never the adhan's; a tap opens the prayer times. */
export const toRenewNotification = (a: RenewNotice, exact: boolean, sound?: AlertContext['sound']) => ({
  id: a.id,
  title: a.title,
  body: a.body,
  schedule: { at: new Date(a.at), allowWhileIdle: true },
  isExactNotification: exact,
  extra: { url: a.url, kind: a.kind } as Record<string, unknown>,
  ...ANDROID_ICON,
  ...wholeText(a.body),
  ...soundFor('adhkar', sound?.choice ?? 'system', 'android', sound?.ready ?? {}),
})

/** A goal's reminder as the plugin's notification (the iPhone; Android rings them through its own receiver,
 *  GoalReceiver.java): the alert's name, «أهدافي» under it, the chosen sound (the calm tone, the phone's, vibration only
 *  through the silent file, or silent: no sound at all), «تم» and «ذكّرني» under it, and for «منبّه» where AlarmKit is
 *  not there (before iOS 26, not allowed, or its limit met) the Time Sensitive level (the app carries its entitlement).
 *  `held`: AlarmKit rings this one (goal-device.ts): the notification stays beside it for «تم», without a sound and
 *  without lighting the screen (passive), as the adhan's notification goes quiet under its alarm (add284): one alert. */
export const toGoalNotification = (a: GoalAlert, exact: boolean, platform?: AlertContext['platform'], held = false) => {
  const ios = platform === 'ios'
  const sound = !ios || held || a.sound === 'silent' ? {} : a.sound === 'calm' ? { sound: CALM_TONE.ios } : a.sound === 'vibrate' ? { sound: SILENCE_IOS } : { sound: 'default' }
  // The goal's own level (never the prayers' switch): quiet beside its alarm or silent, Time Sensitive for «منبّه».
  const level = !ios ? {} : levelOf('goal', platform, undefined, held || a.sound === 'silent' ? 'passive' : a.style === 'alarm' ? 'timeSensitive' : undefined)
  return {
    id: a.id,
    title: a.title,
    body: a.body,
    schedule: { at: new Date(a.at), allowWhileIdle: true },
    isExactNotification: exact,
    extra: { url: a.url, kind: 'goal', goal: a.goal, day: a.day, ...(held ? { alarm: true } : {}), ...(ios ? { at: a.at } : {}) } as Record<string, unknown>,
    ...(platform === 'android' ? ANDROID_ICON : {}),
    ...sound,
    ...(ios ? { actionTypeId: GOAL_CATEGORY } : {}),
    ...level,
  }
}

/** The goals' side of a plan on the iPhone (add-on 0072-add280): their alerts of the days ahead (daily/goal-reminders.ts
 *  planGoalAlerts), and `alarms`, which sets the AlarmKit alarms of those that chose «منبّه» once the prayers' own are
 *  set (the same renewal: AdhanAlarmScheduler.renew sets the adhan's alarms and then the goals') and answers which ids
 *  AlarmKit holds. Android rings them through its own receiver, outside this plan (goal-device.ts): it has no 64 to
 *  share. */
export type GoalSide = { alerts: GoalAlert[]; alarms?: (wanted: GoalAlert[]) => Promise<ReadonlySet<number>> }

/** The part of calendar-plan.ts used here, handed in by reschedule (its lazy import stays there, under its switch). */
type CalendarPlanner = { planWithCalendar: (i: PlanInput, cal: { intended?: readonly string[] }) => PlannedAlert[] }
/** The plan's fasting alerts and their server offsets (fasting-moon.ts): the plan without the calls to fast that wait for
 *  the month's announcement to be read, and the list for the native side. The same planners make the words under each
 *  offset, with every other alert off. What is known of the Eids goes to them in their input (`eids`, never read from the
 *  storage by a planner), each time as it is under that offset. */
function moonOf(all: PlannedAlert[], prefs: AlertPrefs, ctx: AlertContext, input: PlanInput | null, cal: CalendarPlanner | null): { base: PlannedAlert[]; moon: MoonItem[] | null } {
  const intended = prefs.calendar?.intended
  const fasting = !!input && (!!prefs.extra?.fastBid || !!prefs.extra?.fastMonThu || SEASON_IDS.some((k) => prefs.extra?.[k]) || anyOccasionOn(prefs.occasions) || !!intended?.length)
  if (!ctx.moon || !ctx.place || (!fasting && !ctx.suhoor?.some((a) => a.globals) && !ctx.suhoorLater?.length)) return { base: all, moon: null }
  const now = (input?.now ?? new Date()).getTime()
  const end = all.reduce((m, a) => Math.max(m, a.at), now)
  const eids = ctx.eids ?? NO_EIDS
  const alone = (hijriOffset: number, global: number): PlanInput => ({
    ...input!,
    ...{ bells: [], ward: false, adhkar: undefined, pre: undefined, iqama: undefined, wird: undefined, stories: undefined, limit: undefined },
    extra: prefs.extra ? { ...prefs.extra, friday: false, nameDay: false } : undefined,
    days: Math.ceil((end - now) / DAY_MS) + 2 + MOVE_DAYS,
    hijriOffset,
    eids: eidsUnder(eids, global),
  })
  const plain = (o: number, g: number) => (fasting ? planAlerts(alone(o, g)) : [])
  const full = (o: number, g: number) => (fasting && cal ? cal.planWithCalendar(alone(o, g), { intended }) : plain(o, g))
  const r = moonPlan(all, { moon: ctx.moon, now, eids, full, plain, suhoor: ctx.suhoor, suhoorLater: ctx.suhoorLater })
  return { base: r.base, moon: r.items }
}

/**
 * Put the system's pending alerts in line with the choice: nothing when everything is off, or when the permission is
 * not granted; the settings' alerts only with a place; otherwise the next 64 at most, the goals' reminders in the one
 * budget with them (goal-budget.ts). Returns how many are pending now.
 */
export async function reschedule(api: NotifyApi, prefs: AlertPrefs, ctx: AlertContext, now = new Date(), onPlan?: (plan: PlannedAlert[]) => Promise<unknown>, goals?: GoalSide): Promise<number> {
  // The plan's clock: `now` moved on by the time this call has taken, so the last filter before the system sees the
  // moment of handing over, not of planning (point 4 of the 7 Dec review).
  const started = Date.now()
  const clock = () => now.getTime() + (Date.now() - started)
  const ahead = <T extends { at: number }>(xs: T[]) => xs.filter((x) => x.at > clock() + PAST_MARGIN_MS)
  const goalAlerts = goals?.alerts ?? []
  const suhoor = ctx.suhoor ?? []
  const settingsOn = anyOn(prefs) && !!ctx.place
  // «المسلم الجديد»'s daily reminder (B17): only in a build with VITE_POLISH_NEWMUSLIM=on; off, this is false.
  const nmOn = import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' && !!ctx.nm?.length
  // «الشمس فوق الكعبة»'s alerts (B20): only in a build with VITE_POLISH_QIBLA=on; off, this is false.
  const qiblaOn = import.meta.env.VITE_POLISH_QIBLA === 'on' && !!ctx.qibla?.length
  const input = ctx.place ? { place: ctx.place, bells: prefs.bells, ward: prefs.ward, adhkar: prefs.adhkar, adhkarTexts: ctx.adhkarTexts, extra: prefs.extra, pre: prefs.pre, iqama: prefs.iqama, occasions: prefs.occasions, wird: prefs.wird, stories: prefs.stories, storyContent: ctx.storyContent, hijriOffset: ctx.hijriOffset, eids: ctx.moon && ctx.eids ? onceTold(ctx.eids) : ctx.eids, eidLate: ctx.eidLate, method: ctx.method, asr: ctx.asr, adjust: ctx.adjust, lang: ctx.lang, now } : null
  if ((!settingsOn && !goalAlerts.length && !suhoor.length && !ctx.suhoorLater?.length && !nmOn && !qiblaOn) || (await api.checkPermissions()).display !== 'granted') {
    if (api.apply) await api.apply({ notifications: [] })
    else {
      await cancelAll(api)
      await ctx.moon?.tell?.(null).catch(() => undefined)
    }
    // The iPhone's adhan alarms go by their own permission (AlarmKit), as the goals' below: with the notifications refused and
    // the alarms allowed, the prayers whose bell is on still ring. Android's service follows its notifications.
    await onPlan?.(api.apply && settingsOn && input ? planAlerts(input) : [])
    // A goal's alarm needs no notification permission (AlarmKit asks its own): set after the prayers', or taken away.
    await goals?.alarms?.(goalAlerts.filter((a) => a.style === 'alarm')).catch(() => undefined)
    return 0
  }
  // One budget (add-on 0072-add280 §4): with no goal reminder, exactly the settings' plan. The suhoor's notifications
  // (where it is not an alarm) in the same budget, after the floor days' prayers; the adhan's alarms below are set from
  // `plan` alone. This is the plan of every build, the premium switches off.
  const plan = settingsOn && input ? planAlerts(input) : []
  const cal = import.meta.env.VITE_POLISH_CALENDAR === 'on' && settingsOn && input ? await import('./calendar-plan') : null
  const suhoorRest = cal ? suhoor.filter((a) => !a.intended) : suhoor
  const budget = budgetPlan(suhoorRest.length ? [...plan, ...suhoorRest] : plan, goalAlerts, now.getTime())
  const { goals: chosen } = budget
  // Then the premium features, one after the other, in what that plan leaves (the coordinator's rule of 15 Dec, after
  // the chain review): every adhan alert, every suhoor alert and every goal of it stays, unchanged, at any horizon; a new
  // alert takes only the place of the plan's farthest other alert, within the 64 less the goals (but the suhoor of a day
  // intended, which may take the farthest adhan's a week away: calendar-plan.ts b2, 25 Dec):
  //   1. «مسجدي»'s leave alerts and the Friday mosque's line (B18, v2/polish/mosques/leave-plan.ts), loaded only in a
  //      build with VITE_POLISH_MOSQUES=on and only with something saved;
  //   2. the occasions, the intended days (their evening and their suhoor) and the seasons (B16, calendar-plan.ts), only
  //      in a build with VITE_POLISH_CALENDAR=on;
  //   3. «المسلم الجديد»'s daily reminder (B17, nmBudget), only in a build with VITE_POLISH_NEWMUSLIM=on;
  //   4. «الشمس فوق الكعبة»'s «ذكّرني قبلها» (B20, qiblaBudget), only in a build with VITE_POLISH_QIBLA=on.
  const room = { ...input!, limit: IOS_PENDING_LIMIT - chosen.length }
  const leaveFit =
    input && plan.length && import.meta.env.VITE_POLISH_MOSQUES === 'on' && (prefs.mosque?.mine || prefs.mosque?.jumua)
      ? (await import('../v2/polish/mosques/leave-plan')).planWithLeave(room, prefs.mosque, undefined, budget.base)
      : budget.base
  const calFit = cal && input ? cal.planWithCalendar(room, { events: prefs.calendar?.events, eventWords: ctx.eventWords, intended: prefs.calendar?.intended, suhoor: suhoor.filter((a) => a.intended) }, leaveFit) : leaveFit
  // «المسلم الجديد»'s daily reminder (nm-reminder.ts): every adhan alert, the suhoor and the goals as without it; it may
  // take the place of the farthest other alert only.
  const nmFit = nmOn ? nmBudget(calFit, chosen, ctx.nm!) : null
  // «الشمس فوق الكعبة»'s alerts (qibla-reminder.ts, B20): after B17's, the same rule: the adhan alerts, the suhoor, the
  // goals and the plan's reminders as without them; they may take the place of the farthest other alert only.
  const qiblaFit =
    import.meta.env.VITE_POLISH_QIBLA === 'on' && qiblaOn
      ? (await import('../v2/polish/qibla/qibla-reminder')).qiblaBudget(nmFit ? nmFit.base : calFit, [...chosen, ...(nmFit ? nmFit.nm : [])], ctx.qibla!)
      : null
  const all = qiblaFit ? qiblaFit.base : nmFit ? nmFit.base : calFit
  const { base, moon } = moonOf(all, prefs, ctx, settingsOn ? input : null, cal)
  const nmAlerts = nmFit ? ahead(nmFit.nm) : []
  const qiblaAlerts = qiblaFit ? ahead(qiblaFit.qibla) : []
  const exact = await exactAllowed(api, ctx.platform)
  const follow = moon && ctx.moon ? moonNative(moon, ctx.moon, (a) => toNotification(a, exact, ctx.platform, ctx.sound, ctx.timeSensitive, ctx.lang, ctx.place?.timeZone)) : null
  const goalAlarms = goals?.alarms ? goalAlerts.filter((a) => a.style === 'alarm') : []
  if (api.apply) {
    // The iPhone (Talal 7 Dec, adhan.md (د)): the prayers' alarms first (Android's service has its own path below), then
    // the goals', then the whole set of notifications in one call, which the native side compares with what is pending
    // and silences beside the alarms it now sees (AlertPlan.swift), all on its one serial line.
    // The alarms failing never leaves the phone without its notifications (they then keep their sound).
    await Promise.resolve(onPlan?.(plan)).catch(() => undefined)
    const held = goals?.alarms ? await goals.alarms(goalAlarms).catch(() => new Set<number>()) : new Set<number>()
    const shown = ahead(base.filter((a) => !alarmRings(a, ctx)))
    const rest = ahead(chosen)
    const notifications = [...shown.map((a) => toNotification(a, exact, ctx.platform, ctx.sound, ctx.timeSensitive, ctx.lang, ctx.place?.timeZone)), ...rest.map((a) => toGoalNotification(a, exact, ctx.platform, held.has(a.id)))]
    if (nmFit) notifications.push(...nmAlerts.map((a) => toNmNotification(a, exact, ctx.platform, ctx.sound)))
    if (qiblaFit) notifications.push(...qiblaAlerts.map((a) => toQiblaNotification(a, exact, ctx.platform, ctx.sound)))
    // The prayers and the suhoor of the days after this plan, for the native side to add with the app closed (later-ios.ts).
    const next = input ? laterAlerts(input, [...suhoor, ...(ctx.suhoorLater ?? [])], new Set(shown.map((a) => a.id))) : []
    const later = moonNative(next, ctx.moon ?? { user: 0, global: 0 }, (a) => toNotification(a, exact, ctx.platform, ctx.sound, ctx.timeSensitive, ctx.lang, ctx.place?.timeZone))
    if (follow || later) await api.apply({ notifications, ...(follow ? { moon: follow } : {}), ...(later ? { later } : {}) })
    else await api.apply({ notifications })
    return shown.length + rest.length + nmAlerts.length + qiblaAlerts.length
  }
  // Android alone: the prayers, and nothing else, go on past the plan's 64, for a phone left closed (far-prayers.ts).
  const far = ctx.platform === 'android' && settingsOn && input ? farPrayers(plan, input) : []
  const renew = ctx.platform === 'android' && settingsOn && input ? renewNotice([...plan, ...far], input) : null
  await cancelAll(api)
  // Android and the web: as before, with nothing at or before now + 5 s (point 4).
  const shown = ahead([...base, ...far].filter((a) => !alarmRings(a, ctx)))
  const later = ahead(chosen)
  const notifications: Parameters<NotifyApi['schedule']>[0]['notifications'] = shown.map((a) => toNotification(a, exact, ctx.platform, ctx.sound, ctx.timeSensitive, ctx.lang, ctx.place?.timeZone))
  // With no goal alarm to set, everything in one call, as before.
  if (!goals?.alarms) notifications.push(...later.map((a) => toGoalNotification(a, exact, ctx.platform)))
  if (nmFit) notifications.push(...nmAlerts.map((a) => toNmNotification(a, exact, ctx.platform, ctx.sound)))
  if (qiblaFit) notifications.push(...qiblaAlerts.map((a) => toQiblaNotification(a, exact, ctx.platform, ctx.sound)))
  if (renew) notifications.push(toRenewNotification(renew, exact, ctx.sound))
  if (notifications.length) await api.schedule({ notifications })
  await ctx.moon?.tell?.(follow).catch(() => undefined)
  // The full adhan's alarms (Android's service, from the same plan) after the notifications.
  await onPlan?.(far.length ? [...plan, ...far] : plan)
  if (goals?.alarms) {
    // The prayers' alarms are set: now the goals' (add-on 0072-add280 §4, prayers first), then the goals' notifications
    // in the room the budget gave them, quiet beside an alarm AlarmKit holds (never two alerts for one reminder).
    const held = await goals.alarms(goalAlarms).catch(() => new Set<number>())
    const rest = ahead(later).map((a) => toGoalNotification(a, exact, ctx.platform, held.has(a.id)))
    if (rest.length) await api.schedule({ notifications: rest })
  }
  return shown.length + later.length + nmAlerts.length + qiblaAlerts.length + (renew ? 1 : 0)
}

/** A tap's own side: `was`, the saved choice before it (C2: a change that only turns things off is saved at once); and
 *  `onPlan`, what the plan hands the alarms (Android's adhan service, android/notify-android.ts androidTapPlan; on the
 *  iPhone AlarmKit's from a tap on a bell alone, device.ts applyNativeAlerts). */
export type TapSide = { was?: AlertPrefs; onPlan?: (plan: PlannedAlert[]) => Promise<unknown> }

/**
 * The user's tap on a bell or on the reminder switch: ask for the permission when something is being turned on,
 * then reschedule. `save` keeps the new choice on the device once it holds. Everything off, or (with `tap.was`) only
 * something turned off: saved at once, with no permission and no place asked (C2).
 */
export async function applyLocal(api: NotifyApi, next: AlertPrefs, ctx: AlertContext, save: (p: AlertPrefs) => void, goals?: GoalSide, tap: TapSide = {}): Promise<ApplyResult> {
  try {
    if (!anyOn(next) || offOnly(tap.was, next)) {
      save(next)
      await reschedule(api, next, ctx, undefined, tap.onPlan, goals)
      return 'ok'
    }
    if (!ctx.place) return 'no_place'
    let perm = (await api.checkPermissions()).display
    if (perm !== 'granted' && perm !== 'denied') perm = (await api.requestPermissions()).display
    if (perm !== 'granted') return 'denied'
    save(next)
    await reschedule(api, next, ctx, undefined, tap.onPlan, goals)
    return 'ok'
  } catch {
    return 'error'
  }
}

/**
 * One line for every change to the system's pending alerts. A tap and a reschedule (launch, return to the foreground, a
 * new place) each run getPending → cancel → schedule; they run one after the other, never interleaved, so a reschedule
 * that started before a tap cannot leave the alerts the tap removed. A reschedule reads the saved choice when its turn
 * comes (its function is called then), and the reschedules asked while one is waiting, with no tap between, are folded
 * into it, with the latest function.
 */
export function alertQueue() {
  let tail: Promise<unknown> = Promise.resolve()
  const run = <T>(f: () => Promise<T>): Promise<T> => {
    const p = tail.then(f, f)
    tail = p.catch(() => undefined)
    return p
  }
  // The reschedule waiting for its turn, if any: later asks fold into it until it starts or a tap is queued.
  let slot: { fn: () => Promise<number>; p?: Promise<number> } | null = null
  return {
    tap(f: () => Promise<ApplyResult>): Promise<ApplyResult> {
      slot = null // a reschedule asked after the tap runs after it
      return run(f)
    },
    reschedule(f: () => Promise<number>): Promise<number> {
      if (slot?.p) {
        slot.fn = f
        return slot.p
      }
      const mine: { fn: () => Promise<number>; p?: Promise<number> } = { fn: f }
      mine.p = run(() => {
        if (slot === mine) slot = null
        return mine.fn()
      })
      slot = mine
      return mine.p
    },
  }
}
