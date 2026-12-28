// The welcome journey on the phone (permission-journey.ts is its pure rules): the system's answers and prompts through
// Capacitor, the steps' after-work, and the gentle cards. Used by v2/journey (Journey.tsx after «ابدأ», JourneyCard.tsx on
// the prayer times page); defaults-boot.ts is the launch's part. All of it stands on DEFAULTS_LIVE (first-run-defaults.ts): a constant
// of the build, which nothing on the server turns off.
// Android's settings pages are in android/journey-android.ts, behind isAndroid() (CLAUDE.md §14).
import { LocalNotifications } from '@capacitor/local-notifications'
import { isAndroid, platform } from './platform'
import { anyPrayerBell } from './adhan-try'
import { acceptDefaults, declineRows, DEFAULTS_LIVE, firstRun, journeyRows, type JourneyRow } from './first-run-defaults'
import { deviceStorage } from '../storage/device'
import { cardAction, cardShown, dismissCard, journeyDue, JOURNEY_KEY, nextCard, readLedger, runJourney, skipJourney, stepsFor, type Device, type Features, type JourneyDeps, type JourneyLedger, type Perm, type PermState } from './permission-journey'
import { loadPushPrefs } from '../v2/daily/push'
import { loadAdhanPrefs, modeFor } from './adhan-prefs'
import { loadAlarmPrefs, saveAlarmPrefs } from './fajr-alarm'
import { loadSoundPrefs, markSoundSheetAsked } from './alert-sounds'
import { loadAdhkarReminders, loadExtraReminders, loadOccasions } from './alert-prefs'
import { anyExtraOn } from './reminders'
import { anyOccasionOn } from './occasions'

/** The plugins' answer. Android's 'prompt-with-rationale' is «refused once, and may be asked once more»: the journey may (`once` is
 *  'prompt'), a card may not and opens the settings (`once` is 'denied'). */
const answer = (s: string, once: PermState = 'prompt'): PermState => (s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : s === 'prompt-with-rationale' ? once : 'prompt')

export const loadLedger = (): JourneyLedger => readLedger(deviceStorage.getItem(JOURNEY_KEY))
export const saveLedger = (l: JourneyLedger) => {
  try {
    deviceStorage.setItem(JOURNEY_KEY, JSON.stringify(l))
  } catch {}
}

/** AlarmKit on this iPhone (AdhanAlarm.available), once asked: the web view's user agent cannot tell, since iOS 26
 *  reports «OS 18_6» there (seen on the iOS 26.3 simulator, defaults140). */
let alarmKit: boolean | null = null

/** This phone, as the steps need it (call probeDevice first on iOS, for AlarmKit). */
export function thisDevice(): Device {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const ios = /OS (\d+)_/.exec(ua)
  const api = /Android (\d+)/.exec(ua)
  // Android's version to its API level for the two that matter: 12 → 31, 13 → 33
  const androidApi = api ? (Number(api[1]) >= 13 ? 33 : Number(api[1]) === 12 ? 31 : 30) : undefined
  if (platform() === 'android') return { os: 'android', androidApi }
  // iOS: 26 exactly when AlarmKit answers, else below it (the user agent's frozen 18 says nothing more)
  const major = alarmKit ? 26 : ios ? Math.min(Number(ios[1]), 25) : undefined
  return { os: 'ios', iosMajor: major, appleCriticalEntitlement: false }
}

/** How long the journey waits for the native side's answer on AlarmKit: the app behind the journey is inert until its
 *  screen draws, so a native call that never answers must not hold it (review of defaults-140, L1). */
export const PROBE_MS = 1500
let probing: Promise<void> | null = null

/** Asks the native side once whether AlarmKit is here, then gives this phone. With no answer within PROBE_MS, the phone
 *  as its user agent tells (no AlarmKit); a late answer is kept for the next call. */
export async function probeDevice(): Promise<Device> {
  if (platform() === 'ios' && alarmKit === null) {
    probing ??= (async () => {
      try {
        const { AdhanAlarm } = await import('./adhan-alarm-ios')
        alarmKit = (await AdhanAlarm.available()).supported === true
      } catch {
        alarmKit = false
      }
    })()
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([probing, new Promise<void>((r) => (timer = setTimeout(r, PROBE_MS)))])
    clearTimeout(timer)
  }
  return thisDevice()
}

/** The journey is to show after «ابدأ» (the app, the flag on, not yet ended on this device). */
export const journeyNow = (): boolean => platform() !== 'web' && journeyDue(loadLedger(), DEFAULTS_LIVE)

/** The rows of what is on, and whether this is a fresh install's journey or an update's notice, for the phone the
 *  screen is drawn for (`d`, the probe's answer). */
export const journeyView = (d: Device = thisDevice()): { kind: 'fresh' | 'upgrade'; rows: JourneyRow[]; fajr: boolean } => ({
  kind: firstRun(deviceStorage)?.kind ?? 'fresh',
  rows: journeyRows(deviceStorage),
  fajr: fajrOffered(d),
})

/** «منبّه الفجر: مفعّل» is offered: iOS 26 (AlarmKit) and the person never chose it either way. */
export function fajrOffered(d: Device = thisDevice()): boolean {
  if (d.os !== 'ios' || (d.iosMajor ?? 0) < 26) return false
  try {
    return deviceStorage.getItem('muslim.fajrAlarm.v1') === null
  } catch {
    return false
  }
}

/** What is on now (the new defaults included, through the loaders). */
export function featuresNow(): Features {
  const push = loadPushPrefs()
  const ad = loadAdhkarReminders()
  return {
    alerts: push.bells.length > 0 || push.ward || ad.morning || ad.evening || anyExtraOn(loadExtraReminders()) || anyOccasionOn(loadOccasions()),
    adhanAlways: loadAdhanPrefs().always !== false,
    fajrAlarm: loadAlarmPrefs().on,
  }
}

/** The phone's answer, as the journey reads it (never asks); `once`: what one refusal on Android is taken for. */
export async function checkPerm(p: Perm, once: PermState = 'prompt'): Promise<PermState> {
  switch (p) {
    case 'location': {
      const { Geolocation } = await import('@capacitor/geolocation')
      const st = await Geolocation.checkPermissions()
      return answer(st.coarseLocation ?? st.location, once)
    }
    case 'notifications':
      return answer((await LocalNotifications.checkPermissions()).display, once)
    case 'alarms': {
      if (platform() !== 'ios') return 'unsupported'
      const { AdhanAlarm } = await import('./adhan-alarm-ios')
      const a = await AdhanAlarm.available()
      if (!a.supported) return 'unsupported'
      return a.auth === 'authorized' ? 'granted' : a.auth === 'denied' ? 'denied' : 'prompt'
    }
    case 'exactAlarm':
      return isAndroid() ? (await import('./android/journey-android')).exactForJourney() : 'unsupported'
    case 'dnd':
      return isAndroid() ? (await import('./android/journey-android')).dndNow() : 'unsupported'
    case 'background':
      return isAndroid() ? (await import('./android/background')).backgroundNow() : 'unsupported'
    case 'critical':
      // the entitlement is not in the app (App.entitlements): never asked
      return 'unsupported'
  }
}

/** The system's prompt (Android's two settings pages from the same tap), and its answer. */
export async function requestPerm(p: Perm): Promise<PermState> {
  switch (p) {
    case 'location':
      // the approximate one alone (AndroidManifest.xml; the iPhone has one prompt for both, asked by the app itself)
      return answer(await (await import('./place-ask')).askPlace())
    case 'notifications':
      return answer((await LocalNotifications.requestPermissions()).display)
    case 'alarms': {
      const { AdhanAlarm } = await import('./adhan-alarm-ios')
      const r = await AdhanAlarm.authorize()
      return r.auth === 'authorized' ? 'granted' : r.auth === 'denied' ? 'denied' : 'prompt'
    }
    case 'exactAlarm':
      return isAndroid() ? (await import('./android/journey-android')).openExact() : 'unsupported'
    case 'dnd':
      return isAndroid() ? (await import('./android/journey-android')).openDnd() : 'unsupported'
    case 'background': // a card's settings page only, never asked
    case 'critical':
      return 'unsupported'
  }
}

/** After a step: the place read once (location), the Fajr alarm set (alarms, when it stayed on). */
async function afterStep(p: Perm, s: PermState, lang: string, fajr: boolean): Promise<void> {
  if (s !== 'granted') return
  if (p === 'location') {
    const L = await import('../daily/location')
    if (L.savedPlace()) return
    // (just allowed: read, not asked again)
    const place = await L.locate(undefined, false)
    L.savePlace(place)
    L.clearPendingPlace()
    window.dispatchEvent(new Event(L.PLACE_EVENT))
  } else if (p === 'alarms' && fajr) {
    await enableFajr(lang)
  }
}

/** The Fajr alarm set, and saved on only once the native side has it (native/device.ts leaves Fajr out of the «always»
 *  alarms while the pref reads on, so «on» must never be saved without it). «noData»: it has it, and sets the alarms when
 *  the times are written, as the place was only just given. It rings the Fajr adhan of the chosen muezzin («يكون الأذان
 *  دائمًا … مو منبه الجوال», adhan-prefs.ts `always`); a person who chose a calm tone or none for Fajr keeps the phone's. */
async function enableFajr(lang: string): Promise<boolean> {
  const { FajrAlarm } = await import('./fajr-alarm')
  const { ALARM_TEXT } = await import('./alarm-strings')
  const { alarmClip, ALWAYS_MODES } = await import('./adhan-always')
  const adhan = loadAdhanPrefs()
  const file = ALWAYS_MODES.includes(modeFor(adhan, 'fajr', loadSoundPrefs().prayer)) ? alarmClip('fajr', adhan) : null
  const r = await FajrAlarm.enable({ sound: file, stop: (ALARM_TEXT[lang] ?? ALARM_TEXT.ar).stop })
  const on = r.ok || r.error === 'noData'
  if (on) saveAlarmPrefs(file ? { on: true, sound: 'adhan', file } : { on: true, sound: 'default' })
  return on
}

/** The person's choices on the journey's screen: the rows switched off (an update's notice) and the Fajr alarm's switch
 *  (false when the screen did not show it). `device`: the phone the screen was drawn for. The steps and the Fajr alarm
 *  follow it, so an answer from AlarmKit that came after the screen was drawn (PROBE_MS) adds no prompt, no alarm and no
 *  saved «off» the person never saw; that answer is kept, and the gentle card offers AlarmKit later (review of
 *  defaults-cond-140, C-c; worker/test/journey-late-probe-140.test.ts). */
export type JourneyChoice = { off: JourneyRow[]; fajr: boolean; device?: Device }

/** Both buttons first: an update's new defaults accepted (the notice was seen; «لاحقًا» skips only the prompts), the
 *  rows switched off saved as the person's, the Fajr alarm turned off saved as theirs, and the sound question settled
 *  (the adhan is already the sound: adhan-prefs `always`), so no sheet comes after the journey. */
function settle(choice: JourneyChoice): 'fresh' | 'upgrade' {
  const kind = firstRun(deviceStorage)?.kind ?? 'fresh'
  if (kind === 'upgrade') acceptDefaults(deviceStorage)
  declineRows(deviceStorage, choice.off)
  if (!choice.fajr && fajrOffered(choice.device)) saveAlarmPrefs({ ...loadAlarmPrefs(), on: false })
  markSoundSheetAsked()
  return kind
}

/** How long the page waits for the plan to be made again, by either button. Both are held meanwhile, so a native side that is slow or
 *  never answers must not keep it up (it stood 136 seconds after the last answer on one simulator and more than 144 on another:
 *  runs 52198165561 and 52198146733); the plan goes on being made behind it, in its own queue (device.ts). */
export const PLAN_MS = 4000
async function planned(lang: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const plan = (await import('./device')).rescheduleAlerts(lang).catch(() => 0)
  await Promise.race([plan, new Promise((done) => (timer = setTimeout(done, PLAN_MS)))])
  clearTimeout(timer)
}

/** «موافق، ابدأ»: each permission in turn (`onStep` for «٢ من ٣»), then the plan made again. */
export async function startJourney(lang: string, choice: JourneyChoice, onStep?: (n: number, total: number) => void): Promise<Awaited<ReturnType<typeof runJourney>>> {
  const d = choice.device ?? (await probeDevice())
  const fajr = choice.fajr && fajrOffered(d)
  const kind = settle(choice)
  const steps = stepsFor(d, { ...featuresNow(), fajrAlarm: fajr })
  let n = 0
  const check = async (p: Perm) => {
    onStep?.(++n, steps.length)
    return checkPerm(p)
  }
  const deps: JourneyDeps = { check, request: requestPerm, after: (p, s) => afterStep(p, s, lang, fajr), load: loadLedger, save: saveLedger }
  const r = await runJourney(steps, deps, kind)
  await planned(lang)
  return r
}

/** «لاحقًا»: no prompt. Every feature on that needs no permission stays on (a fresh install's defaults; an update's,
 *  accepted by the notice); what needs a permission waits for it, and the gentle card offers it later. The Fajr alarm
 *  is set only if AlarmKit is already allowed (no prompt here). */
export async function laterJourney(lang: string, choice: JourneyChoice): Promise<void> {
  const d = choice.device ?? (await probeDevice())
  const fajr = choice.fajr && fajrOffered(d)
  const kind = settle(choice)
  saveLedger(skipJourney(loadLedger(), kind))
  if (fajr && (await checkPerm('alarms').catch(() => 'unsupported')) === 'granted') await enableFajr(lang).catch(() => false)
  await planned(lang)
}

/** The permissions what is on needs now, for the cards (Android: DND access with the adhan always on, and the maker's leave to
 *  work closed). */
export function neededNow(): Perm[] {
  const d = thisDevice()
  const f = featuresNow()
  const out = stepsFor(d, f).filter((p) => p !== 'critical')
  if (d.os === 'android' && f.alerts && f.adhanAlways) out.push('dnd')
  if (d.os === 'android' && anyPrayerBell(loadPushPrefs().bells)) out.push('background')
  return out
}

/** The one gentle card to show at this open, if any (asks nothing), with what its button does. */
export async function cardNow(now = new Date()): Promise<{ perm: Perm; action: 'ask' | 'settings' } | null> {
  if (!DEFAULTS_LIVE || platform() === 'web') return null
  await probeDevice()
  const needed = neededNow()
  const states: Partial<Record<Perm, PermState>> = {}
  for (const p of needed) {
    states[p] = p === 'exactAlarm' && isAndroid() ? await (await import('./android/journey-android')).exactNow().catch(() => 'unsupported' as const) : await checkPerm(p, 'denied').catch(() => 'unsupported' as const)
  }
  const { savedPlace } = await import('../daily/location')
  const ledger = loadLedger()
  // «ليس الآن», or the maker's card answered, holds back what an app cannot know; restricted by Android itself since, it is told again,
  // once a day until it is not
  // (the answer itself is kept: once Android lets the app work again, the maker's card already answered does not come back)
  const shut = ledger.dismissed.background
  let seen = ledger
  if (shut && Math.abs(now.getTime() - Date.parse(shut)) >= 86_400_000 && needed.includes('background') && (await (await import('./android/background')).closedNow()) === false) seen = { ...ledger, dismissed: { ...ledger.dismissed, background: undefined } }
  const p = nextCard({ ledger: seen, states, needed, hasPlace: !!savedPlace(), now })
  if (!p) return null
  saveLedger(cardShown(ledger, p, now))
  return { perm: p, action: cardAction(states[p]) }
}

/** «ليس الآن» on a card. */
export const closeCard = (p: Perm) => saveLedger(dismissCard(loadLedger(), p))

/** The card's button, from the person's tap: the system's prompt when never asked (recorded, never asked again; the
 *  after-work as in the journey), else the system's page for that permission («فعّل من الإعدادات»). Returns the answer
 *  when asked; and 'granted' for the maker's switch, which no app can read: that card has said its word, and never comes back
 *  (the row of «فحص الأذان» stays). Where the phone itself says the app is restricted, it comes back until it is not. */
export async function openCard(p: Perm, action: 'ask' | 'settings', lang: string): Promise<PermState | null> {
  if (action === 'ask') {
    let st: PermState = 'denied'
    try {
      st = await requestPerm(p)
    } catch {}
    if (st === 'prompt') st = 'denied'
    const l = loadLedger()
    saveLedger({ ...l, asked: { ...l.asked, [p]: { at: new Date().toISOString(), state: st } } })
    await afterStep(p, st, lang, false).catch(() => undefined)
    if (st === 'granted') await (await import('./device')).rescheduleAlerts(lang)
    return st
  }
  await openSettings(p, lang)
  if (p === 'background' && (await (await import('./android/background')).closedNow().catch(() => undefined)) !== false) {
    closeCard(p)
    return 'granted'
  }
  return null
}

async function openSettings(p: Perm, lang: string): Promise<void> {
  if (p === 'notifications' || p === 'exactAlarm' || p === 'dnd') {
    const { runFix } = await import('./adhan-check-device')
    return runFix(p === 'notifications' ? 'settings' : p === 'exactAlarm' ? 'exact' : 'dnd', lang, () => undefined)
  }
  if (p === 'background') return (await import('./adhan-check-device')).runFix('background', lang, () => undefined)
  // location and the alarms: the app's own page in the settings
  if (isAndroid()) await import('./android/adhan-alarm').then((a) => a.AdhanService.openAppSettings()).catch(() => undefined)
  else await import('./alert-sounds-device').then((a) => a.AlertSounds.openSettings({ notifications: false })).catch(() => undefined)
}
