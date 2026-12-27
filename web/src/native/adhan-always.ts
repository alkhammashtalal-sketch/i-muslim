// «الأذان يُسمع دائمًا (حتى على الصامت)» and «فحص الأذان» (add-on 0072-add284, Talal 4 Dec 18:11 and 18:43): what the
// alarm rings, what every prayer's notification must carry, and the check's rows. Pure (no Capacitor):
// worker/test/adhan-284.test.ts. The device side: adhan-check-device.ts; the rows on screen: AdhanCheck.tsx.
//
// Apple's facts this rests on (relay/w1/0072-review-queue/adhan284/root-cause.md §0.5):
//   - a notification's sound follows the ring/silent switch and Focus, whatever the app does;
//   - an AlarmKit alarm (iOS 26) «breaks through the silent mode and the current focus» (WWDC25 session 230);
//   - its custom sound plays only from the app's main bundle, under 30 s (Developer Forums 798140), so every approved
//     muezzin's clip is carried in the app (alert-sounds.ts BUNDLED_SOUNDS) and only those names go to the alarm;
//   - Critical Alerts need Apple's own entitlement: not assumed.
// The notification keeps the same clip beside the alarm (§1: neither is made silent because the other exists).
import { BUNDLED_SOUNDS, type Ready, type SoundChoice } from './alert-sounds'
import { DEFAULT_MUEZZIN, isPrayer, modeFor, muezzinFor, PRAYERS, type AdhanMode, type AdhanPrefs, type Prayer } from './adhan-prefs'
import { entrySound, shortId, type Caps } from './adhan-sound'

/** The modes that ring the muezzin's voice, so the «always» alarm rings with them. */
export const ALWAYS_MODES: readonly AdhanMode[] = ['short', 'full']

/** The clip the alarm rings for a prayer: the muezzin's own (Fajr: «الصلاة خير من النوم»), else Doha's; only a name the
 *  app carries in its bundle (AlarmKit falls back to its default tone for any other place). */
export function alarmClip(prayer: Prayer, prefs: AdhanPrefs): string | null {
  const ios = BUNDLED_SOUNDS.ios as Record<string, string | undefined>
  return ios[shortId(prayer, muezzinFor(prefs, prayer))] ?? ios[shortId(prayer, DEFAULT_MUEZZIN)] ?? null
}

/** The prayers the «always» alarm rings, each with its carried clip: the switch on, the prayer's bell on (`bells`: the
 *  kinds of the planned alerts), and its sound the adhan. Empty when the switch is off. `fajrAlarm`: «منبّه الفجر» is on,
 *  so Fajr stays with it and this alarm never rings Fajr a second time (as AdhanAlarm.swift renewNow keeps it). */
export function alwaysAlarmItems(prefs: AdhanPrefs, legacy: SoundChoice, bells: ReadonlySet<string>, fajrAlarm = false): { prayer: Prayer; sound: string }[] {
  if (prefs.always === false) return []
  const out: { prayer: Prayer; sound: string }[] = []
  for (const p of PRAYERS) {
    if (!bells.has(p) || (p === 'fajr' && fajrAlarm) || !ALWAYS_MODES.includes(modeFor(prefs, p, legacy))) continue
    const sound = alarmClip(p, prefs)
    if (sound) out.push({ prayer: p, sound })
  }
  return out
}

// The three choices of each prayer (أذان / تنبيه هادئ / بدون صوت) are in adhan-prefs.ts (SIMPLE, simpleOf, withSimple), so
// the settings read them without this module before the first scheduling.

/** What each prayer's notification must carry now (adhan-sound.ts entrySound, the scheduler's own rule): the iPhone's
 *  file name, or Android's channel; undefined: no sound (only «صامت» chooses that). */
export function expectedSounds(prefs: AdhanPrefs, legacy: SoundChoice, os: 'ios' | 'android', ready: Ready, caps: Caps, lang: string): Record<Prayer, string | undefined> {
  const out = {} as Record<Prayer, string | undefined>
  for (const p of PRAYERS) {
    const e = entrySound({ prayer: p, mode: modeFor(prefs, p, legacy), muezzin: muezzinFor(prefs, p), lang, os, ready, caps, own: prefs.modes[p] !== undefined || prefs.muezzin[p] !== undefined })
    out[p] = os === 'ios' ? e.sound : e.channelId
  }
  return out
}

/** The pending prayer notifications whose sound is not what the settings give now (the stale or wrong ones). Each
 *  pending item carries its prayer and sound in its extra (notify.ts toNotification). */
export function staleSounds(pending: { kind?: unknown; sound?: unknown }[], expected: Record<Prayer, string | undefined>): number {
  let n = 0
  for (const x of pending) if (isPrayer(x.kind) && (typeof x.sound === 'string' ? x.sound : undefined) !== expected[x.kind]) n++
  return n
}

// ---- «فحص الأذان»: one row per condition ------------------------------------------------------------------------

export type CheckId = 'perm' | 'bells' | 'sounds' | 'alarm' | 'silent' | 'focus' | 'exact' | 'background' | 'clip' | 'last' | 'count'
/** What a row's button does: ask the system, open the app's settings, allow the alarm, open the Do Not Disturb access,
 *  open the alarms & reminders, open the page of the apps that work closed, plan again, open the prayer times. */
export type Fix = 'ask' | 'settings' | 'alarm' | 'dnd' | 'exact' | 'background' | 'reschedule' | 'times'
/** ok: ✓; false: ✗ with its fix; null: the app cannot know (the silent switch, say), said plainly. */
export type CheckRow = { id: CheckId; ok: boolean | null; fix?: Fix; n?: number }

export type CheckState = {
  os: 'ios' | 'android'
  perm: 'granted' | 'denied' | 'prompt'
  bellsOn: boolean
  always: boolean
  /** iOS: the app's notification sounds in the system settings. */
  soundSetting?: string | null
  /** iOS: Time Sensitive (lets the notification through a Focus that allows it). */
  timeSensitive?: string | null
  /** iOS 26: AlarmKit, and its permission. */
  alarm?: { supported: boolean; auth: string } | null
  /** Android: «عدم الإزعاج» access (the channel may bypass it), and exact alarms. */
  dnd?: boolean | null
  exact?: boolean | null
  /** Android: it works while the app is closed (android/background.ts); null: the maker may stop it, and no app can know;
   *  undefined: the phone did not say (no row). */
  closed?: boolean | null
  /** The sound files the prayers need, each found where the system looks, under 30 s. */
  clipsOk: boolean
  /** Pending prayer notifications whose sound is not the chosen one. */
  stale: number
  /** All pending notifications of the app (the system keeps 64 at most). */
  count: number
  /** Pending prayer notifications. */
  prayers: number
}

export const PENDING_MAX = 64

export function adhanChecks(s: CheckState): CheckRow[] {
  const rows: CheckRow[] = []
  rows.push({ id: 'perm', ok: s.perm === 'granted', ...(s.perm === 'granted' ? {} : { fix: s.perm === 'prompt' ? 'ask' : 'settings' }) })
  rows.push({ id: 'bells', ok: s.bellsOn, ...(s.bellsOn ? {} : { fix: 'times' as Fix }) })
  const alarmOn = s.os === 'ios' && s.always && !!s.alarm?.supported && s.alarm.auth === 'authorized'
  if (s.os === 'ios') {
    const sounds = s.soundSetting !== 'disabled'
    rows.push({ id: 'sounds', ok: sounds, ...(sounds ? {} : { fix: 'settings' as Fix }) })
    if (s.alarm?.supported && s.always) rows.push({ id: 'alarm', ok: alarmOn, ...(alarmOn ? {} : { fix: s.alarm.auth === 'denied' ? 'settings' : 'alarm' }) })
    // The switch cannot be read by an app: with the alarm allowed it does not matter; otherwise it is said plainly.
    rows.push({ id: 'silent', ok: alarmOn ? true : null, ...(alarmOn || !s.alarm?.supported || !s.always ? {} : { fix: s.alarm.auth === 'denied' ? 'settings' : 'alarm' }) })
    const focus = alarmOn || s.timeSensitive === 'enabled'
    rows.push({ id: 'focus', ok: focus, ...(focus ? {} : { fix: 'settings' as Fix }) })
  } else {
    rows.push({ id: 'silent', ok: s.always })
    rows.push({ id: 'focus', ok: !!s.dnd, ...(s.dnd ? {} : { fix: 'dnd' as Fix }) })
    rows.push({ id: 'exact', ok: !!s.exact, ...(s.exact ? {} : { fix: 'exact' as Fix }) })
    if (s.closed !== undefined) rows.push({ id: 'background', ok: s.closed, ...(s.closed ? {} : { fix: 'background' as Fix }) })
  }
  rows.push({ id: 'clip', ok: s.clipsOk, ...(s.clipsOk ? {} : { fix: 'reschedule' as Fix }) })
  // The iPhone names each pending prayer's sound in its extra (notify.ts); Android's prayers ring through the adhan service
  // and their notifications are left as they were, so there the row says nothing it cannot read.
  const last = s.prayers > 0 && s.stale === 0
  if (s.os === 'ios') rows.push({ id: 'last', ok: s.bellsOn ? last : null, ...(s.bellsOn && !last ? { fix: 'reschedule' as Fix } : {}) })
  rows.push({ id: 'count', ok: s.bellsOn ? s.count > 0 && s.count <= PENDING_MAX : null, n: s.count, ...(s.bellsOn && s.count === 0 ? { fix: 'reschedule' as Fix } : {}) })
  return rows
}
