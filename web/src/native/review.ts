// Asking for a rating at the right time (add-on 0072-add26 §5): the system's own sheet through
// @capawesome/capacitor-app-review (iOS AppStore.requestReview / SKStoreReviewController, the Android In-App Review
// API), only inside the app, by the rules of review-rules.ts. The system decides whether its sheet shows (iOS at most
// three times a year); the app never shows a «قيّمنا» button or a sheet of its own, and never asks twice in
// REVIEW_CAP_DAYS (review-rules.ts).
// What it keeps (the active days, when it last asked, the last trouble in «اسأل», the last alert opened) stays on this
// device, in the app's storage under one key.
import { deviceZone, savedPlace } from '../daily/location'
import { eidsOf } from '../occasions/eid-rule'
import { dayTimes, type AsrSchool, type Method, type Ymd } from '../daily/prayer'
import { loadHijriOffset, loadPrayerPrefs, loadServerHijri, prayerOptions } from '../v2/daily/store'
import { totalOffset } from '../daily/hijri'
import { welcomeSeen } from '../v2/welcome/seen'
import { addDays } from './add-days'
import { isNative } from './platform'
import { localDay, noteDay, parseReview, REVIEW_KEY, reviewDecision, type Moment, type ReviewState } from './review-rules'
import { deviceStorage } from '../storage/device'

/** The app's storage layer (add-on 0072-add25: Preferences in the app, localStorage on the web). */
const store = (): Pick<Storage, 'getItem' | 'setItem'> | null => deviceStorage
const load = (): ReviewState => {
  try {
    return parseReview(store()?.getItem(REVIEW_KEY) ?? null)
  } catch {
    return parseReview(null)
  }
}
const save = (s: ReviewState) => {
  try {
    store()?.setItem(REVIEW_KEY, JSON.stringify(s))
  } catch {
    // no storage: nothing is asked that the rules could not check again
  }
}

/** This launch is the first run: the welcome page had not been seen when the app started (noteLaunch). */
let firstRun: boolean | null = null

/** The app has started or come back to the foreground (NativeDevice): today is an active day. */
export function noteLaunch(now = new Date()) {
  if (!isNative()) return
  if (firstRun == null) firstRun = !welcomeSeen()
  const s = load()
  const next = noteDay(s, localDay(now))
  if (next !== s) save(next)
}

/** An error, a refusal or a wait in «اسأل» (api/client.ts): no rating is asked for a day after it. */
export function noteAskTrouble(now = Date.now()) {
  if (!isNative()) return
  save({ ...load(), askTrouble: now })
}

/** An alert was opened (NativeDevice's onAlertTap): none in the half hour after it. */
export function noteAlertTap(now = Date.now()) {
  if (!isNative()) return
  save({ ...load(), alertTap: now })
}

/** This launch is the app's first run (the welcome page not seen when it started); the update screen's rule too
 *  (update-check.ts). */
export const launchFirstRun = (): boolean => firstRun ?? !welcomeSeen()

/** The six bells of yesterday, today and tomorrow at the saved place, by the times screen's own settings; none
 *  without a place. The update screen's quiet windows read them too (update-check.ts). */
export function bellTimes(now: Date): number[] {
  try {
    const place = savedPlace()
    if (!place) return []
    const opts = prayerOptions(loadPrayerPrefs(place))
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: place.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
    const n = (t: string) => Number(p.find((x) => x.type === t)!.value)
    const today: Ymd = { y: n('year'), m: n('month'), d: n('day') }
    return [-1, 0, 1].flatMap((k) => {
      const t = dayTimes(place, addDays(today, k), opts)
      return [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((d) => d.getTime())
    })
  } catch {
    return []
  }
}

/** An alarm was stopped (the suhoor's, the Fajr alarm's, an adhan's or a goal's): none in the half hour after it. */
export function noteAlarmStop(now = Date.now()) {
  if (!isNative()) return
  const s = load()
  if (s.alarmStop == null || now > s.alarmStop) save({ ...s, alarmStop: now })
}

/** The native sides keep the last stop by the person (SuhoorPlanCore.noteStop on the iPhone's stop intents,
 *  SuhoorStore.noteStop on Android's «إيقاف»), through the «SuhoorAlarm» plugin: brought in before each decision. */
export async function syncAlarmStop(read: () => Promise<{ at: number | null } | null> = () => import('./suhoor-device').then((m) => m.SuhoorAlarm.lastStop()).catch(() => null)) {
  if (!isNative()) return
  const r = await read().catch(() => null)
  if (r && typeof r.at === 'number' && Number.isFinite(r.at)) noteAlarmStop(r.at)
}

/** The suhoor alarms from yesterday on (Ramadan 1.4.0), with their Fajr; none while it is off or without a place. */
async function suhoorTimes(now: Date): Promise<{ at: number; fajr: number }[]> {
  try {
    const { loadSuhoorPrefs, suhoorSlots } = await import('./suhoor')
    const prefs = loadSuhoorPrefs()
    const place = savedPlace()
    if (!prefs.on || !place) return []
    const p = loadPrayerPrefs(place)
    // the server's offset and its occasions' kill switch alike (ramadan-rest-1221): Ramadan's quiet follows the
    // occasions engine, as the alarms themselves do (suhoor.ts suhoorReason)
    const server = await loadServerHijri()
    const offset = totalOffset(loadHijriOffset(), server.offset)
    return suhoorSlots({ place, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, offset, prefs, now: new Date(now.getTime() - 86_400_000), days: 2, occasions: server.occasions, eids: eidsOf(server, [place.timeZone, deviceZone()]) })
  } catch {
    return []
  }
}

/** The moment's decision now (exported for the tests and the simulator's check). */
export async function decideNow(moment: Moment, now = new Date()) {
  return reviewDecision(load(), moment, { now: now.getTime(), today: localDay(now), native: isNative(), firstRun: launchFirstRun(), prayerTimes: bellTimes(now), suhoor: await suhoorTimes(now) })
}

/** After a moment (a lesson finished, a portion read, a goal's day done, the five prayers of a day, the 7/5 check): a little later, so the screen has shown what
 *  was done, the rules are checked again and, if they allow it, the system is asked. Never throws. */
export function reviewMoment(moment: Moment, delayMs = moment === 'days' ? 60_000 : 1_500) {
  if (!isNative()) return
  setTimeout(async () => {
    if (document.visibilityState !== 'visible') return
    await syncAlarmStop()
    const d = await decideNow(moment)
    if (!d.ask || document.visibilityState !== 'visible') return
    // Marked first: whatever the system does with it, the next ask is REVIEW_CAP_DAYS away.
    save({ ...load(), asked: Date.now() })
    void import('@capawesome/capacitor-app-review').then(({ AppReview }) => AppReview.requestReview()).catch(() => undefined)
  }, delayMs)
}
