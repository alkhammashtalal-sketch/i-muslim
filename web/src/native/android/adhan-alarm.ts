// Android only (CLAUDE.md §14; add-on 0072-add163 §٣.3): the full adhan at a prayer's time. An exact alarm
// (AlarmManager.setExactAndAllowWhileIdle, allowed by SCHEDULE_EXACT_ALARM, which the person grants in the system's
// «Alarms & reminders» after the app's explanation) starts a foreground service that plays the verified full adhan
// with a «إيقاف» button in its notification. Native: web/android/…/adhan/AdhanAlarmPlugin.java, AdhanReceiver.java,
// AdhanService.java. Without the grant, or behind the flag below, the prayer rings the short adhan on its notification
// channel (adhan-sound.ts entrySound), as before. Also the prayers' own notification channels (one per prayer and sound).
import { registerPlugin } from '@capacitor/core'
import type { ChannelSpec } from './alert-channels'
import type { PlannedAlert } from '../bells'
import type { Ready } from '../alert-sounds'
import { modeFor, muezzinFor, isPrayer, type AdhanMode, type AdhanPrefs, type Muezzin, type Prayer } from '../adhan-prefs'
import { fullId, shortId, type Caps, type PrayerChannelSpec } from '../adhan-sound'
import type { SoundChoice } from '../alert-sounds'
import { ADHAN_TEXT, prayerName } from '../adhan-strings'
import { isAndroid } from '../platform'

/** The plan B of add163 §٣.3 (ج): with this off, no exact alarm and no service; the short adhan on the channel. */
export const ANDROID_FULL_ADHAN_SERVICE = true

/** One prayer the adhan service holds. `chan` and `ntitle`: the prayer's own notification (its channel and title), which
 *  the item's guard posts if the exact alarm is gone (AdhanGuardRules.java, fake-clock F4). `note`: a prayer that rings
 *  by the plugin's notification (not the service), given only for its guard. */
export type AdhanItem = { id: number; at: number; prayer: Prayer; file: string; title: string; body: string; chan?: string; ntitle?: string; note?: boolean }
type Plugin = {
  /** Whether exact alarms are allowed now (always on Android 11 and earlier). */
  status(): Promise<{ exact: boolean; sdk: number }>
  /** The system's «Alarms & reminders» page for this app (ACTION_REQUEST_SCHEDULE_EXACT_ALARM), from the person's tap. */
  openExactSettings(): Promise<void>
  /** Replaces every adhan alarm set before with these (kept, so a restart of the phone sets them again). */
  schedule(o: { items: AdhanItem[]; stop: string; volume: number; channel: string }): Promise<{ scheduled: number }>
  /** Plays a kept full adhan now in the service (the settings' preview of the alarm path), or stops it. */
  stop(): Promise<void>
  /** «فحص الأذان» (add-on 0072-add284): whether the app may let the adhan through «Do Not Disturb»
   *  (NotificationManager.isNotificationPolicyAccessGranted). */
  dnd(): Promise<{ granted: boolean }>
  /** The system's «Do Not Disturb access» page (ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS), from the person's tap. */
  openDndSettings(): Promise<void>
  /** The app's own page in the system settings (its notifications), from the person's tap. */
  openAppSettings(): Promise<void>
  /** Whether the system lets the app work while closed, and the maker (background.ts). */
  background(): Promise<{ restricted: boolean; exempt: boolean; maker: string }>
  /** The maker's own page for apps that start by themselves, or the app's page in the settings, from the person's tap. */
  openBackgroundSettings(): Promise<void>
}
export const AdhanService = registerPlugin<Plugin>('AdhanService')

export async function exactAllowed(): Promise<boolean> {
  if (!isAndroid() || !ANDROID_FULL_ADHAN_SERVICE) return false
  return AdhanService.status().then(
    (r) => r.exact,
    () => false,
  )
}

export async function dndAllowed(): Promise<boolean> {
  if (!isAndroid()) return false
  return AdhanService.dnd().then(
    (r) => r.granted,
    () => false,
  )
}

/** The file the service plays for a prayer: the full adhan for «الأذان كاملًا», the opening for «مطلع الأذان» with
 *  «الأذان يُسمع دائمًا» on (add-on 0072-add284; the clip downloaded, under 30 s); the muezzin's own, else none. */
export function serviceFile(p: Prayer, mode: AdhanMode, z: Muezzin, ready: Ready): string | undefined {
  return mode === 'full' ? ready[fullId(p, z)] : mode === 'short' ? ready[shortId(p, z)] : undefined
}

/** The adhan service's alarms from the planned alerts: each entry of a prayer the alarm rings (Caps), with its file. */
export function adhanItems(plan: PlannedAlert[], prefs: AdhanPrefs, caps: Caps, ready: Ready, lang: string, legacy: SoundChoice = 'system'): AdhanItem[] {
  const t = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const out: AdhanItem[] = []
  for (const a of plan) {
    if (!isPrayer(a.kind) || !caps.alarm[a.kind]) continue
    const file = serviceFile(a.kind, modeFor(prefs, a.kind, legacy), muezzinFor(prefs, a.kind), ready)
    if (!file) continue
    out.push({ id: a.id, at: a.at, prayer: a.kind, file, title: t.playing.replace('{p}', prayerName(lang, a.kind)), body: a.body })
  }
  return out
}

/** «الأذان يُسمع دائمًا» with «Alarms & reminders» withdrawn while the app is closed (fake-clock F4): every prayer of the
 *  plan goes to the service with its own notification's channel and title, the adhan's items as they are and the
 *  others as `note`, so the native guard can ring each one inexactly when its exact alarm is cancelled. `chanOf`: the
 *  channel the prayer's notification would ring on without the service (notify.ts soundOf, the service's caps off). */
export function withGuards(plan: PlannedAlert[], items: AdhanItem[], chanOf: (a: PlannedAlert) => string | undefined): AdhanItem[] {
  const byId = new Map(items.map((x) => [x.id, x]))
  const out: AdhanItem[] = []
  for (const a of plan) {
    if (!isPrayer(a.kind)) continue
    const chan = chanOf(a)
    const had = byId.get(a.id)
    const extra = { ...(chan ? { chan } : {}), ntitle: a.title }
    out.push(had ? { ...had, ...extra } : { id: a.id, at: a.at, prayer: a.kind, file: '', title: a.title, body: a.body, ...extra, note: true })
  }
  return out
}

export async function scheduleAdhan(items: AdhanItem[], lang: string, volume: number) {
  if (!isAndroid()) return 0
  const t = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  return AdhanService.schedule({ items: ANDROID_FULL_ADHAN_SERVICE ? items : [], stop: t.stop, volume, channel: t.section })
    .then((r) => r.scheduled)
    .catch(() => 0)
}

/** The prayers' own channels as the plugin makes them: named «{prayer}: {sound}» in the interface language. */
export function prayerChannelList(specs: PrayerChannelSpec[], lang: string): ChannelSpec[] {
  const t = ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar
  const sound = (s: PrayerChannelSpec) => (s.what === 'short' ? t.modes.short : s.what === 'spoken' ? t.modes.spoken : t.modes[s.what])
  return specs.map((s) => ({
    key: s.key,
    name: t.channel.replace('{p}', prayerName(lang, s.prayer)).replace('{s}', sound(s)),
    ...(s.file ? { file: s.file } : {}),
    ...(s.raw ? { raw: s.raw } : {}),
    ...(s.what === 'vibrate' ? { silent: true, vibrate: true } : {}),
    ...(s.what === 'silent' ? { silent: true, vibrate: false } : {}),
  }))
}
