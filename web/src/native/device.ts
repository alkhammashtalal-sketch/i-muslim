// The app's device side (reply 0033 §ب3), loaded only inside the iOS/Android app (dynamic imports from the shared
// code, so the web bundle never runs it): local notifications for the bells, the portion reminder and the morning and
// evening adhkar reminders (add-on 0072-add18 §2), their sound (§1), the optional reminders (add-on 0072-add30 §5:
// Friday, the fasting days, the Name of the day), and where a tapped notification leads.
import { LocalNotifications } from '@capacitor/local-notifications'
import type { Lang } from '../../../shared/api'
import { savedPlace, type Place } from '../daily/location'
import { ymdIn, type AsrSchool, type Method } from '../daily/prayer'
import { pushMessage } from '../daily/notify-text'
import { isLang } from '../i18n'
import { loadPushPrefs, savePushPrefs, type PushPrefs } from '../v2/daily/push'
import { hijriHref, lastServerHijri, loadHijriOffset, loadPrayerPrefs, loadServerHijri } from '../v2/daily/store'
import { totalOffset } from '../daily/hijri'
import { knownEids } from '../occasions/eid-store'
import { eidLateNow } from './eid-late'
import { ADHKAR_SPLIT } from '../v2/daily/adhkar/adhkar-model'
import { loadAdhkarReminders, loadExtraReminders, loadOccasions, loadPreAlert, loadStoryPrefs, loadWirdReminder, saveAdhkarReminders, saveExtraReminders, saveOccasions, savePreAlert, saveStoryPrefs, saveWirdReminder } from './alert-prefs'
import type { StoryPrefs } from './story-notif'
import type { WirdReminder } from './wird-reminder'
import type { OccasionPrefs } from './occasions'
import { loadSoundPrefs, loadTimeSensitive, saveSoundPrefs, saveTimeSensitive, type Ready, type SoundChoice } from './alert-sounds'
import { deviceReady, prepareSounds, timeSensitiveSetting } from './alert-sounds-device'
import type { AdhkarReminders, AdhkarTexts } from './bells'
import { alertQueue, applyLocal, reschedule, soundOf, type AlertPrefs, type ApplyResult } from './notify'
import type { ExtraReminders } from './reminders'
import type { PreAlert } from './pre-prayer'
import { platform } from './platform'
import { WIDGET_STRINGS } from './widget-strings'
import { syncTimes, syncWidgets } from './widget-data'
import { inAMoment } from './moment'
import { fullPrayers, loadAdhanPrefs, saveAdhanPrefs, type AdhanPrefs } from './adhan-prefs'
import { adhanCaps } from './adhan-device'
import type { Caps } from './adhan-sound'
import type { PlannedAlert } from './bells'
import { goalSide } from './goal-device'
import { iosNotifyApi } from './alert-plan-ios'
import { androidNotifyApi, androidTapPlan } from './android/notify-android'
import { alertId } from './bells'
import { ALARM_TEXT } from './alarm-strings'
import { suhoorSide, SuhoorAlarm } from './suhoor-device'
import type { MoonNative } from './fasting-moon'
import { loadSuhoorPrefs, saveSuhoorPrefs, suhoorActive, type SuhoorPrefs } from './suhoor'
import { loadMyEvents, saveMyEvents, type MyEvents } from './my-calendar'
import { loadMosquePrefs } from '../daily/saved-mosques'
import { tapUrl } from './iftar-tap'

/** «أذكار الصباح» / «أذكار المساء» (the widgets' own words), each opening its page. */
export const adhkarTexts = (lang: string): AdhkarTexts => {
  const w = WIDGET_STRINGS[(isLang(lang) ? lang : 'ar') as Lang]
  const page = (part: string) => (ADHKAR_SPLIT ? `/today/adhkar?part=${part}` : '/today/adhkar')
  return { title: pushMessage(lang, 'fajr').title, morning: w.morning, evening: w.evening, morningUrl: page('morning'), eveningUrl: page('evening') }
}

const ctxOf = async (place: Place | null, lang: string, choice = loadSoundPrefs().prayer, stories = loadStoryPrefs().on) => {
  const p = loadPrayerPrefs(place)
  // iPhone: the prayer notifications' buttons in the interface language, before the plan that names their category
  // (add-on 0072-add278 §1; prayer-actions.ts). Never on Android (CLAUDE.md §14).
  if (platform() === 'ios') await import('./prayer-actions').then((m) => m.configurePrayerActions(lang)).catch(() => undefined)
  // iPhone: what comes over the network is waited for a moment only, then the plan goes by what the phone holds, and the
  // late news plans again (moment.ts; the review of 27 Dec: a first open with a weak network had no alert for a minute),
  // in the language asked for last: the person may have changed it on the welcome while the news was on its way.
  const moment = platform() === 'ios' ? inAMoment(() => void rescheduleAlerts(asked)) : null
  const sounds = prepareSounds(choice, lang).catch(() => ({}) as Ready)
  const announced = loadServerHijri().catch(() => lastServerHijri())
  const held = () => deviceReady().then((r) => r.ready, () => ({}) as Ready)
  // (a file that did not come leaves the plan as it is: only one that came, or another edition, is news)
  const ready = moment ? await moment(sounds, held, (late, had) => Object.entries(late).some(([k, v]) => had[k] !== v)) : await sounds
  // The calendar's and the date card's Hijri offset (as the widgets take it, widget-data.ts), for al-ayyam al-bid.
  const userOffset = loadHijriOffset()
  // One read of the server's file: the offset, when it was read, and the occasions' kill switches (occasions-148).
  const server = moment ? await moment(announced, lastServerHijri, (late, had) => JSON.stringify(late) !== JSON.stringify(had)) : await announced
  const globalOffset = server.offset
  const hijriOffset = totalOffset(userOffset, globalOffset)
  // the two Eids announced to the person (occasions/eid-rule.ts): no alert speaks of one but by it
  const eids = knownEids(server, place?.timeZone)
  const eidLate = place ? eidLateNow(eids, place.timeZone, new Date()) : null
  const timeSensitive = { on: loadTimeSensitive(), setting: await timeSensitiveSetting().catch(() => null) }
  // «لكل صلاة صوتها» (adhan-prefs.ts): each prayer's own choice, and what the phone's alarm can ring for the full adhan.
  const adhanPrefs = loadAdhanPrefs()
  const caps: Caps = await adhanCaps(adhanPrefs, choice, ready).catch(() => ({ alarm: {} }))
  // «قصة وفائدة» (add-on 0072-add246 §4): the app's own files for it, read only while it is on.
  const storyContent = stories ? await import('./story-content').then((m) => m.loadStoryContent(lang)).catch(() => null) : null
  // «منبّه السحور» (Ramadan 1.4.0, suhoor-device.ts): the native side told the days ahead; its notifications where it is
  // not an alarm. Off and never used: nothing at all.
  const suhoor = await suhoorSide({ place, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, offset: hijriOffset, server: { user: userOffset, global: globalOffset, hijriUrl: hijriHref(), globalAt: server.at, occasions: server.occasions }, eids, lang, platform: platform(), stop: (ALARM_TEXT[lang] ?? ALARM_TEXT.ar).stop, idOf: (d) => alertId(d, 'suhoor') })
    .then((x) => ({ suhoor: x.alerts, suhoorLater: x.later }))
    .catch(() => ({ suhoor: [], suhoorLater: [] }))
  // The fasting alerts follow an announcement made while the app is closed (fasting-moon.ts); Android's native side is
  // told by its own call, the iPhone's with the plan (alert-plan-ios.ts).
  const moon = { user: userOffset, global: globalOffset, globalAt: server.at, hijriUrl: hijriHref(), ...(platform() === 'android' ? { tell: (o: MoonNative | null) => SuhoorAlarm.moon(o ?? { items: [] }) } : {}) }
  // B16 «مناسباتي»: the occasions' words, in the premium calendar's build only (the module out of the other)
  const eventWords = import.meta.env.VITE_POLISH_CALENDAR === 'on' ? await import('./my-calendar-strings').then((m) => m.eventWords(lang)).catch(() => undefined) : undefined
  // «ذكّرني كل يوم» of «المسلم الجديد»'s plan (B17), only in a build with VITE_POLISH_NEWMUSLIM=on: its next days, in
  // the one budget with the prayers (notify.ts, nm-reminder.ts nmBudget); none while the plan is paused.
  const nm =
    import.meta.env.VITE_POLISH_NEWMUSLIM === 'on'
      ? await import('../starter/new-muslim/premium/nm-remind-device').then((m) => m.nmAlertsNow(place, p, lang)).catch(() => undefined)
      : undefined
  // «ذكّرني قبلها» of «الشمس فوق الكعبة» (B20), only in a build with VITE_POLISH_QIBLA=on: the next two moments, in the
  // one budget with the prayers (notify.ts, qibla-reminder.ts qiblaBudget); none with the switch off.
  const qibla =
    import.meta.env.VITE_POLISH_QIBLA === 'on'
      ? await import('../v2/polish/qibla/qibla-remind-device').then((m) => m.qiblaAlertsNow(place, lang)).catch(() => undefined)
      : undefined
  return { eventWords, nm, qibla, ...suhoor, moon, storyContent, place, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, lang, platform: platform(), adhkarTexts: adhkarTexts(lang), hijriOffset, eids, eidLate, sound: { choice, ready, adhan: { prefs: adhanPrefs, caps } }, timeSensitive }
}
const prefsOf = (push: PushPrefs, adhkar: AdhkarReminders, extra: ExtraReminders = loadExtraReminders(), pre: PreAlert = loadPreAlert(), occasions: OccasionPrefs = loadOccasions(), wird: WirdReminder = loadWirdReminder(), stories: StoryPrefs = loadStoryPrefs()): AlertPrefs => withCalendar({
  bells: push.bells,
  ward: push.ward,
  adhkar,
  extra,
  pre,
  iqama: loadAdhanPrefs().iqama,
  // «مسجدي» and «جامع الجمعة» (B18), only in a build with VITE_POLISH_MOSQUES=on: off, the choice is as before
  ...(import.meta.env.VITE_POLISH_MOSQUES === 'on' ? { mosque: loadMosquePrefs() } : {}),
  occasions,
  wird,
  stories,
})
/** B16: the person's occasions and intended days in the plan, in the premium calendar's build only (the flag written
 *  out at each use, so the other build folds it away). */
const withCalendar = (p: AlertPrefs): AlertPrefs => (import.meta.env.VITE_POLISH_CALENDAR === 'on' ? { ...p, calendar: { events: loadMyEvents(), intended: loadSuhoorPrefs().days } } : p)

type Ctx = Awaited<ReturnType<typeof ctxOf>>
/** After the notifications: the full adhan's alarms from the same plan (Android: the adhan service; iOS 26: AlarmKit
 *  for the chosen prayers whose bell is on). Never asks for a permission here. `bell`: from a tap on a bell. */
const alarmsAfter = (ctx: Ctx, bell = false) => async (plan: PlannedAlert[]) => {
  const a = ctx.sound.adhan
  if (ctx.platform === 'android') {
    const { adhanItems, scheduleAdhan, withGuards } = await import('./android/adhan-alarm')
    // Each prayer also carries its own notification's channel for the native guard (fake-clock F4): the sound it rings
    // with the service's caps off, which is the plan B the page itself uses without «Alarms & reminders».
    const planB = { ...ctx.sound, adhan: { ...a, caps: { alarm: {} } } }
    const items = withGuards(plan, adhanItems(plan, a.prefs, a.caps, ctx.sound.ready, ctx.lang, ctx.sound.choice), (x) => soundOf(x, 'android', planB, ctx.timeSensitive, ctx.lang).channelId)
    await scheduleAdhan(items, ctx.lang, a.prefs.volume)
  } else if (ctx.platform === 'ios') {
    const { adhanAlarmReady, configureAdhanAlarm, configureAlarmItems } = await import('./adhan-alarm-ios')
    const { ADHAN_TEXT } = await import('./adhan-strings')
    const stop = (ADHAN_TEXT[ctx.lang] ?? ADHAN_TEXT.ar).stop
    const bells = new Set(plan.map((x) => x.kind))
    // «الأذان يُسمع دائمًا» (add-on 0072-add284): the chosen muezzin's carried clip as an AlarmKit alarm for every prayer
    // that rings the adhan, through the silent switch and Focus; the notification keeps the same clip beside it.
    if (a.prefs.always !== false) {
      const { alwaysAlarmItems } = await import('./adhan-always')
      // «منبّه الفجر» on: Fajr is its own (no second alarm at Fajr, also before the native side renews).
      const fajrAlarm = (await import('./fajr-alarm')).loadAlarmPrefs().on
      // The alarms take their times from the widgets' file: written first, so they are this plan's times (a new place
      // or day), and the native side's «no adhan twice» matches each notification to its alarm. The times are waited for,
      // the file's texts a moment only (widget-data.ts syncTimes). A bell moves no time: its tap goes by the file the open,
      // or the change before it in the queue, has written, so the alarm goes or comes with no wait for it. Where nothing
      // rings from the file (no alert planned, before iOS 26, alarms not allowed) it is written beside the plan.
      if (!bell) {
        if (bells.size && (await adhanAlarmReady())) await syncTimes()
        else void syncWidgets().catch(() => undefined)
      }
      await configureAlarmItems(alwaysAlarmItems(a.prefs, ctx.sound.choice, bells, fajrAlarm), stop, false)
      return
    }
    const full = fullPrayers(a.prefs, ctx.sound.choice).filter((x) => a.caps.alarm[x] && bells.has(x))
    await configureAdhanAlarm(a.prefs, full, ctx.sound.ready, stop, false)
  }
}

// Taps and reschedules go through one queue (notify.ts alertQueue), so they never interleave.
const queue = alertQueue()
/** The plan's way to the system: on the iPhone through the app's own native side (alert-plan-ios.ts: absolute dates,
 *  only what differs, one serial line; Talal 7 Dec, relay/w1/topics/adhan.md (د)); elsewhere the plugin's own methods
 *  in a plain object (android/notify-android.ts: the raw plugin is a Proxy that «has» every method, `apply` too; C1). */
const notifyApi = () => (platform() === 'ios' ? iosNotifyApi(LocalNotifications) : androidNotifyApi(LocalNotifications))

/** One tap through the plan (notify.ts applyLocal), with the saved choice before it (an off is saved at once, C2) and
 *  on Android the adhan service's alarms from the same plan as an open (the empty plan too, C1). Read when its turn in
 *  the queue comes. `alarms`: what the plan hands the alarms; the taps that change no prayer's alarm leave the iPhone's as
 *  they are. */
const tapLocal = async (next: AlertPrefs, ctx: Ctx, save: (p: AlertPrefs) => void, lang: string, alarms = androidTapPlan(alarmsAfter(ctx))) =>
  applyLocal(notifyApi(), next, ctx, save, await goalSide(lang), { was: prefsOf(loadPushPrefs(), loadAdhkarReminders()), onPlan: alarms })

/** A tap on a bell or on the reminder switch. The prayers' alarms follow it on the iPhone too (the coordinator, 25 December): with
 *  AlarmKit (iOS 26) the alarm of a bell turned off used to stay until the app was opened again, and rang. */
export function applyNativeAlerts(next: PushPrefs, place: Place | null, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => {
    const ctx = await ctxOf(place, lang)
    return tapLocal(prefsOf(next, loadAdhkarReminders()), ctx, (p) => savePushPrefs({ bells: p.bells as PushPrefs['bells'], ward: p.ward }), lang, alarmsAfter(ctx, true))
  })
}

/** A tap on an adhkar reminder's switch or its minutes (add-on 0072-add18 §2): asks for the permission only when one
 *  is being turned on, as the bells do. */
export function applyAdhkarReminders(next: AdhkarReminders, lang: string): Promise<ApplyResult> {
  // Then once more with the saved choice, so an adhkar goal at its own time gives way to the settings' reminder of the
  // same dhikr at once (add-on 0072-add280 §2: never two alerts for one thing; the goals' page asks which stays).
  return queue.tap(async () => tapLocal(prefsOf(loadPushPrefs(), next), await ctxOf(savedPlace(), lang), (p) => saveAdhkarReminders(p.adhkar ?? next), lang)).then((r) => {
    void rescheduleAlerts(lang)
    return r
  })
}

/** A tap on one of the optional reminders' switches or its minutes (add-on 0072-add30 §5): the permission is asked only
 *  when one is being turned on, as the bells do. */
export function applyExtraReminders(next: ExtraReminders, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => tapLocal(prefsOf(loadPushPrefs(), loadAdhkarReminders(), next), await ctxOf(savedPlace(), lang), (p) => saveExtraReminders(p.extra ?? next), lang))
}

/** B16 «مناسباتي»: an occasion added, changed or deleted. Saved, then everything planned again (its reminder in the one
 *  budget, or gone with it: the plan replaces the whole pending set); the permission is asked only when a reminder is
 *  being turned on, as the bells do. */
export function applyMyEvents(next: MyEvents, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => {
    const p = prefsOf(loadPushPrefs(), loadAdhkarReminders())
    const r = await tapLocal({ ...p, calendar: { events: next, intended: p.calendar?.intended ?? loadSuhoorPrefs().days } }, await ctxOf(savedPlace(), lang), (x) => saveMyEvents(x.calendar?.events ?? next), lang)
    // the occasion is the person's own: with the notifications refused or no place chosen its reminder does not come, and
    // the occasion is kept (or gone) all the same (review, 27 December: it was lost at the next opening)
    if (r !== 'ok') saveMyEvents(next)
    return r
  })
}

/** A tap on the alert before the prayers (add-on 0072-add68 §3): its switch or its minutes; the permission is asked
 *  only when it is being turned on, as the bells do. */
export function applyPreAlert(next: PreAlert, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => tapLocal(prefsOf(loadPushPrefs(), loadAdhkarReminders(), loadExtraReminders(), next), await ctxOf(savedPlace(), lang), (p) => savePreAlert(p.pre ?? next), lang))
}

/** A tap on the calendar's seasons (add-on 0072-add160 §ب10): the one switch or a season's; the permission is asked only
 *  when the switch is being turned on, as the bells do. */
export function applyOccasions(next: OccasionPrefs, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => tapLocal(prefsOf(loadPushPrefs(), loadAdhkarReminders(), loadExtraReminders(), loadPreAlert(), next), await ctxOf(savedPlace(), lang), (p) => saveOccasions(p.occasions ?? next), lang))
}

/** A tap on the wird's reminder (add-on 0072-add174 §4): its switch, its prayer or its minutes; the permission is asked
 *  only when it is being turned on, as the bells do. Off, it leaves the plan at the next line (notify.ts reschedule). */
export function applyWirdReminder(next: WirdReminder, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => tapLocal(prefsOf(loadPushPrefs(), loadAdhkarReminders(), loadExtraReminders(), loadPreAlert(), loadOccasions(), next), await ctxOf(savedPlace(), lang), (p) => saveWirdReminder(p.wird ?? next), lang))
}

/** A tap in «قصة وفائدة» (add-on 0072-add246 §4): its switch, time, frequency or types; the permission is asked only
 *  when it is being turned on, as the bells do. Off, every one of them leaves the pending set at the next line. */
export function applyStoryPrefs(next: StoryPrefs, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => tapLocal(prefsOf(loadPushPrefs(), loadAdhkarReminders(), loadExtraReminders(), loadPreAlert(), loadOccasions(), loadWirdReminder(), next), await ctxOf(savedPlace(), lang, undefined, next.on), (p) => saveStoryPrefs(p.stories ?? next), lang))
}

/** A new prayer alert sound: saved, its file made ready (the adhan from our server), and the alerts planned again. The
 *  answer says whether the adhan is ready, or the phone's sound stands in for it. */
export async function applySoundChoice(choice: SoundChoice, lang: string): Promise<'ok' | 'fallback'> {
  saveSoundPrefs({ prayer: choice })
  const ready = await prepareSounds(choice, lang).catch(() => ({}) as Record<string, string>)
  await rescheduleAlerts(lang)
  return choice === 'adhan' && !ready['adhan-short'] ? 'fallback' : 'ok'
}

/** The «حساس للوقت» switch (add-on 0072-add34 §ب5): saved, then the alerts planned again with or without the level. */
export async function applyTimeSensitive(on: boolean, lang: string) {
  saveTimeSensitive(on)
  await rescheduleAlerts(lang)
}

/** The language the last plan was asked in. */
let asked = 'ar'

/** Plan the alerts again from the saved choice, place and settings (launch, return to the foreground, a change),
 *  read when its turn in the queue comes. Calls that arrive while one is waiting are folded into it. */
export function rescheduleAlerts(lang: string): Promise<number> {
  asked = lang
  return queue.reschedule(async () => {
    const ctx = await ctxOf(savedPlace(), lang)
    // The goals' reminders (add-on 0072-add280): their alarms first, then their notifications in the one budget.
    const goals = await goalSide(lang).catch(() => undefined)
    return reschedule(notifyApi(), prefsOf(loadPushPrefs(), loadAdhkarReminders()), ctx, new Date(), alarmsAfter(ctx), goals).catch(() => 0)
  })
}

/** A change in a goal's reminder (add-on 0072-add280): the notifications' permission is asked when not answered yet
 *  (from the person's tap only), then everything is planned again, the goals in the one budget. A goal reminder needs
 *  no place: it is at the phone's own time. */
export function applyGoalReminders(lang: string): Promise<ApplyResult> {
  return queue.tap(async () => {
    try {
      let perm = (await LocalNotifications.checkPermissions()).display
      if (perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
      const ctx = await ctxOf(savedPlace(), lang)
      await reschedule(notifyApi(), prefsOf(loadPushPrefs(), loadAdhkarReminders()), ctx, new Date(), alarmsAfter(ctx), await goalSide(lang))
      return perm === 'granted' ? 'ok' : 'denied'
    } catch {
      return 'error'
    }
  })
}

/** «ذكّرني كل يوم» of «المسلم الجديد» (B17; the premium page, VITE_POLISH_NEWMUSLIM=on): its switch, its time, or the
 *  plan moved, paused or resumed. Turning it on asks for the notifications' permission when not answered yet, from that
 *  tap only; then everything is planned again, the reminder in the room the prayers leave (a pause takes it away). */
export function applyNmReminder(lang: string, ask: boolean): Promise<ApplyResult> {
  return queue.tap(async () => {
    try {
      let perm = (await LocalNotifications.checkPermissions()).display
      if (ask && perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
      const ctx = await ctxOf(savedPlace(), lang)
      await reschedule(notifyApi(), prefsOf(loadPushPrefs(), loadAdhkarReminders()), ctx, new Date(), alarmsAfter(ctx), await goalSide(lang).catch(() => undefined))
      return !ask || perm === 'granted' ? 'ok' : 'denied'
    } catch {
      return 'error'
    }
  })
}

/** «ذكّرني قبلها» of «الشمس فوق الكعبة» (B20; the premium Qibla screen, VITE_POLISH_QIBLA=on): its switch. Turning it
 *  on asks for the notifications' permission when not answered yet, from that tap only; then everything is planned
 *  again, these alerts in the room the prayers leave (the switch off takes them away). */
export function applyQiblaReminder(lang: string, ask: boolean): Promise<ApplyResult> {
  return queue.tap(async () => {
    try {
      let perm = (await LocalNotifications.checkPermissions()).display
      if (ask && perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
      const ctx = await ctxOf(savedPlace(), lang)
      await reschedule(notifyApi(), prefsOf(loadPushPrefs(), loadAdhkarReminders()), ctx, new Date(), alarmsAfter(ctx), await goalSide(lang).catch(() => undefined))
      return !ask || perm === 'granted' ? 'ok' : 'denied'
    } catch {
      return 'error'
    }
  })
}

/** «منبّه السحور» (Ramadan 1.4.0, suhoor.ts): its switch, minutes, days or sound, from the person's tap (the settings'
 *  row and the Ramadan page's come after Talal's answers, spec §13; this is their one way in). Turning it on asks, from
 *  that tap only: the notifications' permission (its notification before iOS 26 and Android's alarm notice), and on
 *  iOS 26 AlarmKit's, once. Then everything is planned again, the suhoor in it (ctxOf). */
export async function applySuhoor(next: SuhoorPrefs, lang: string): Promise<ApplyResult | 'alarm_denied'> {
  let alarmDenied = false
  const r = await queue.tap(async () => {
    try {
      let comes = true
      if (suhoorActive(next)) {
        const turnedOn = !suhoorActive(loadSuhoorPrefs())
        if (turnedOn && !savedPlace()) return 'no_place'
        let perm = (await LocalNotifications.checkPermissions()).display
        if (turnedOn && perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
        let alarm = false
        if (platform() === 'ios') {
          const a = await SuhoorAlarm.available().catch(() => null)
          // asked once, from a tap: on a phone restored from a copy it is on already and was never asked
          const r = a?.supported && a.auth === 'notDetermined' ? await SuhoorAlarm.enable({ on: true, sound: next.sound, title: '', stop: '', snooze: '', channel: '', slots: [] }).catch(() => null) : null
          alarm = r ? r.ok : !!a?.supported && a.auth === 'authorized'
          alarmDenied = r ? r.error === 'denied' : !!a?.supported && a.auth === 'denied'
        }
        // before iOS 26 too, the notifications refused leave nothing to come
        comes = perm === 'granted' || alarm
      }
      saveSuhoorPrefs(next)
      // Planned whatever was answered: Android's alarm is set even with its notification refused, at once and not at the
      // next open, and what is allowed later finds its days there.
      const ctx = await ctxOf(savedPlace(), lang)
      await reschedule(notifyApi(), prefsOf(loadPushPrefs(), loadAdhkarReminders()), ctx, new Date(), alarmsAfter(ctx), await goalSide(lang).catch(() => undefined))
      return comes ? 'ok' : 'denied'
    } catch {
      return 'error'
    }
  })
  // AlarmKit refused: it comes as a notification. The screens say so from what the phone answers (suhoor-way.ts).
  return r === 'ok' && alarmDenied ? 'alarm_denied' : r
}

/** The iqama reminder's switch or minutes (adhan-prefs.ts): the permission is asked only when it is being turned on,
 *  as the bells do. */
export function applyIqama(next: AdhanPrefs, lang: string): Promise<ApplyResult> {
  return queue.tap(async () => tapLocal({ ...prefsOf(loadPushPrefs(), loadAdhkarReminders()), iqama: next.iqama }, await ctxOf(savedPlace(), lang), () => saveAdhanPrefs(next), lang))
}

/** A change in «لكل صلاة صوتها»: saved, its files made ready, the alerts and alarms planned again. On iOS 26 a prayer
 *  turned to the full adhan asks the system for alarms here, from the person's tap (`ask`). Says whether the full adhan
 *  will ring as an alarm for every prayer that chose it. */
export async function applyAdhanPrefs(next: AdhanPrefs, lang: string, ask = false): Promise<{ alarm: boolean; denied: boolean }> {
  saveAdhanPrefs(next)
  const choice = loadSoundPrefs().prayer
  let denied = false
  if (ask && platform() === 'ios' && fullPrayers(next, choice).length) {
    const { AdhanAlarm, configureAdhanAlarm } = await import('./adhan-alarm-ios')
    const a = await AdhanAlarm.available().catch(() => null)
    if (a?.supported && a.auth !== 'authorized') {
      const ready = await prepareSounds(choice, lang).catch(() => ({}))
      const { ADHAN_TEXT } = await import('./adhan-strings')
      const r = await configureAdhanAlarm(next, fullPrayers(next, choice), ready, (ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).stop, true)
      denied = r.error === 'denied'
    }
  }
  await rescheduleAlerts(lang)
  const ready = await prepareSounds(choice, lang).catch(() => ({}))
  const caps: Caps = await adhanCaps(next, choice, ready).catch(() => ({ alarm: {} }))
  const full = fullPrayers(next, choice)
  return { alarm: full.length > 0 && full.every((p) => caps.alarm[p]), denied }
}

/** Where a tapped alert leads (the url pushMessage gave it: the prayer times, or the reader for the portion; on a day of
 *  Ramadan the Maghrib adhan's leads to «عند الإفطار», iftar-tap.ts). */
export function onAlertTap(go: (path: string) => void) {
  const h = LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
    const extra = a.notification.extra as { url?: unknown; kind?: unknown } | undefined
    const url = extra?.url
    if (typeof url === 'string' && url.startsWith('/')) {
      const server = lastServerHijri()
      const tz = savedPlace()?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
      go(tapUrl(url, extra?.kind, ymdIn(new Date(), tz), totalOffset(loadHijriOffset(), server.offset), server.occasions, knownEids(server)))
    }
    // «الأذان كاملًا» where no alarm rings it (add-on 0072-add248 §2.2): the tap plays it inside the app (adhan-try.ts).
    if (platform() === 'ios') {
      const at = (a.notification.schedule as { at?: unknown } | undefined)?.at
      void import('./adhan-try-device').then((d) => d.playFullAfterTap(extra?.kind, typeof at === 'string' ? at : at instanceof Date ? at.toISOString() : undefined)).catch(() => undefined)
    }
  })
  return () => void h.then((x) => x.remove())
}
