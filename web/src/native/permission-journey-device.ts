// The welcome journey on the phone (permission-journey.ts is its pure rules): the system's answers and prompts through
// Capacitor, the steps' after-work, and the gentle cards. Imported only inside the app, from the journey's screen
// (after the boards' approval: relay/w1/0072-review-queue/defaults140/boards/); nothing here runs at launch by itself.
// Android's settings pages are in android/journey-android.ts, behind isAndroid() (CLAUDE.md §14).
import { LocalNotifications } from '@capacitor/local-notifications'
import { deviceStorage } from '../storage/device'
import { isAndroid, platform } from './platform'
import { acceptDefaults, firstRun, markTouched } from './first-run-defaults'
import { cardShown, dismissCard, JOURNEY_KEY, nextCard, readLedger, runJourney, skipJourney, stepsFor, type Device, type Features, type JourneyDeps, type JourneyLedger, type Perm, type PermState } from './permission-journey'
import { loadPushPrefs } from '../v2/daily/push'
import { loadAdhanPrefs } from './adhan-prefs'
import { loadAlarmPrefs, saveAlarmPrefs } from './fajr-alarm'
import { loadAdhkarReminders, loadExtraReminders, loadOccasions } from './alert-prefs'
import { anyExtraOn } from './reminders'
import { anyOccasionOn } from './occasions'

const display = (s: string): PermState => (s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'prompt')

export const loadLedger = (): JourneyLedger => readLedger(deviceStorage.getItem(JOURNEY_KEY))
export const saveLedger = (l: JourneyLedger) => {
  try {
    deviceStorage.setItem(JOURNEY_KEY, JSON.stringify(l))
  } catch {}
}

/** This phone, as the steps need it. */
export function thisDevice(): Device {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const ios = /OS (\d+)_/.exec(ua)
  const api = /Android (\d+)/.exec(ua)
  // Android's version to its API level for the two that matter: 12 → 31, 13 → 33
  const androidApi = api ? (Number(api[1]) >= 13 ? 33 : Number(api[1]) === 12 ? 31 : 30) : undefined
  return platform() === 'android' ? { os: 'android', androidApi } : { os: 'ios', iosMajor: ios ? Number(ios[1]) : undefined, critical: false }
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

/** The phone's answer, as the journey reads it (never asks). */
export async function checkPerm(p: Perm): Promise<PermState> {
  switch (p) {
    case 'location': {
      const { Geolocation } = await import('@capacitor/geolocation')
      const st = await Geolocation.checkPermissions()
      if (st.location === 'granted' || st.coarseLocation === 'granted') return 'granted'
      return st.location === 'denied' ? 'denied' : 'prompt'
    }
    case 'notifications':
      return display((await LocalNotifications.checkPermissions()).display)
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
    case 'critical':
      // the entitlement is not in the app (App.entitlements): never asked
      return 'unsupported'
  }
}

/** The system's prompt (Android's two settings pages from the same tap), and its answer. */
export async function requestPerm(p: Perm): Promise<PermState> {
  switch (p) {
    case 'location': {
      const { Geolocation } = await import('@capacitor/geolocation')
      const st = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] })
      if (st.location === 'granted' || st.coarseLocation === 'granted') return 'granted'
      return st.location === 'denied' ? 'denied' : 'prompt'
    }
    case 'notifications':
      return display((await LocalNotifications.requestPermissions()).display)
    case 'alarms': {
      const { AdhanAlarm } = await import('./adhan-alarm-ios')
      const r = await AdhanAlarm.authorize()
      return r.auth === 'authorized' ? 'granted' : r.auth === 'denied' ? 'denied' : 'prompt'
    }
    case 'exactAlarm':
      return isAndroid() ? (await import('./android/journey-android')).openExact() : 'unsupported'
    case 'dnd':
      return isAndroid() ? (await import('./android/journey-android')).openDnd() : 'unsupported'
    case 'critical':
      return 'unsupported'
  }
}

/** After a step: the place read once (location), the Fajr alarm set (alarms, when it stayed on). */
async function afterStep(p: Perm, s: PermState, lang: string): Promise<void> {
  if (s !== 'granted') return
  if (p === 'location') {
    const L = await import('../daily/location')
    if (L.savedPlace()) return
    const place = await L.locate()
    L.savePlace(place)
    L.clearPendingPlace()
    window.dispatchEvent(new Event(L.PLACE_EVENT))
  } else if (p === 'alarms' && loadAlarmPrefs().on) {
    const { FajrAlarm } = await import('./fajr-alarm')
    const { ALARM_TEXT } = await import('./alarm-strings')
    const r = await FajrAlarm.enable({ sound: null, stop: (ALARM_TEXT[lang] ?? ALARM_TEXT.ar).stop })
    if (r.ok) saveAlarmPrefs({ on: true, sound: 'default' })
  }
}

/** The journey's switch «منبّه الفجر: مفعّل»: the person turned it off (or back on) before «موافق، ابدأ». Saved, so it is
 *  theirs from now on (touched), whatever the defaults say. */
export function chooseFajrAlarm(on: boolean) {
  markTouched('muslim.fajrAlarm.v1', deviceStorage)
  saveAlarmPrefs({ ...loadAlarmPrefs(), on })
}

/** «موافق، ابدأ»: an upgrade's new defaults accepted, then each permission in turn, then the plan made again. */
export async function startJourney(lang: string): Promise<Awaited<ReturnType<typeof runJourney>>> {
  const kind = firstRun(deviceStorage)?.kind ?? 'fresh'
  if (kind === 'upgrade') acceptDefaults(deviceStorage)
  const deps: JourneyDeps = { check: checkPerm, request: requestPerm, after: (p, s) => afterStep(p, s, lang), load: loadLedger, save: saveLedger }
  const r = await runJourney(stepsFor(thisDevice(), featuresNow()), deps, kind)
  await (await import('./device')).rescheduleAlerts(lang)
  return r
}

/** «لاحقًا»: nothing asked. A fresh install keeps its defaults (they wait for the permissions); an update keeps 1.3.4's. */
export function laterJourney() {
  saveLedger(skipJourney(loadLedger(), firstRun(deviceStorage)?.kind ?? 'fresh'))
}

/** The permissions what is on needs now, for the cards (Android: DND access with the adhan always on). */
export function neededNow(): Perm[] {
  const d = thisDevice()
  const f = featuresNow()
  const out = stepsFor(d, f).filter((p) => p !== 'critical')
  if (d.os === 'android' && f.alerts && f.adhanAlways) out.push('dnd')
  return out
}

/** The one gentle card to show at this open, if any (asks nothing). */
export async function cardNow(now = new Date()): Promise<Perm | null> {
  const needed = neededNow()
  const states: Partial<Record<Perm, PermState>> = {}
  for (const p of needed) {
    states[p] = p === 'exactAlarm' && isAndroid() ? await (await import('./android/journey-android')).exactNow().catch(() => 'unsupported' as const) : await checkPerm(p).catch(() => 'unsupported' as const)
  }
  const { savedPlace } = await import('../daily/location')
  const ledger = loadLedger()
  const p = nextCard({ ledger, states, needed, hasPlace: !!savedPlace(), now })
  if (p) saveLedger(cardShown(ledger, p, now))
  return p
}

/** «ليس الآن» on a card. */
export const closeCard = (p: Perm) => saveLedger(dismissCard(loadLedger(), p))

/** «فعّل من الإعدادات» on a card: the system's page for that permission, from the person's tap. */
export async function openCard(p: Perm, lang: string): Promise<void> {
  if (p === 'notifications' || p === 'exactAlarm' || p === 'dnd') {
    const { runFix } = await import('./adhan-check-device')
    return runFix(p === 'notifications' ? 'settings' : p === 'exactAlarm' ? 'exact' : 'dnd', lang, () => undefined)
  }
  // location and the alarms: the app's own page in the settings
  if (isAndroid()) await import('./android/adhan-alarm').then((a) => a.AdhanService.openAppSettings()).catch(() => undefined)
  else await import('./alert-sounds-device').then((a) => a.AlertSounds.openSettings({ notifications: false })).catch(() => undefined)
}
