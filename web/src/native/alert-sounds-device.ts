// The alerts' sounds on the phone (add-ons 0072-add18 §1, 0072-add20 §1): the native side of alert-sounds.ts, loaded
// only inside the iOS/Android app (device.ts imports it). The plugin «AlertSounds» is the app's own:
//   iOS: web/ios/App/App/AlertSoundsPlugin.swift (downloads into Library/Sounds of the app container, checks the
//        SHA-256 and the length, removes old editions);
//   Android: web/android/…/AlertSoundsPlugin.java (the same checks into the app's files, and one notification channel
//        per sound from the same file).
// The server is ours (the Worker's static /sounds/manifest.json). Any failure leaves the phone's own sound.
import { registerPlugin } from '@capacitor/core'
import { API_BASE } from '../api/base'
import type { ChannelSpec } from './android/alert-channels'
import { EMPTY_MANIFEST, loadSoundPrefs, localName, MANIFEST_PATH, MAX_ALERT_SECONDS, needsDownload, offeredChoices, parseManifest, TIME_SENSITIVE_SETTINGS, usable, withBundled, withCarried, type Ready, type SoundChoice, type SoundId, type SoundManifest, type TimeSensitiveSetting } from './alert-sounds'
import { isAndroid, platform } from './platform'

type Plugin = {
  /** The verified files on the phone (slot id → file name) and, on Android, the channels made (`channel:<key>`);
   *  iOS: `bundled`, the recordings the app carries (the Doha opening, add-on 0072-add245 §1.3). */
  status(): Promise<{ ready: Ready; bundled?: Ready }>
  /** Download one file, check its SHA-256 and its length, keep it under `name`; removes older editions of `id`. */
  prepare(o: { id: string; url: string; sha256: string; name: string; maxSeconds: number }): Promise<{ ok: boolean; error?: string }>
  /** Android: one channel per sound (system, the calm tone in res/raw, or a downloaded file). */
  channels(o: { channels: ChannelSpec[] }): Promise<{ ready: Ready }>
  /** iOS: UNNotificationSettings.timeSensitiveSetting (add-on 0072-add34 §ب5). */
  timeSensitive(): Promise<{ setting: TimeSensitiveSetting }>
  /** «لكل صلاة صوتها» (adhan-device.ts): the phone's voices for a language (Android: offline ones only). */
  voices(o: { lang: string }): Promise<{ voices: DeviceVoice[] }>
  /** The text spoken by the phone's own voice into a sound file kept with the others (iOS: CAF Linear PCM in
   *  Library/Sounds; Android: WAV in files/sounds), named muslim-<id>-<hash>.<ext>; older editions of `id` go. */
  synthesize(o: { id: string; text: string; lang: string; voice?: string }): Promise<{ ok: boolean; name?: string; error?: string }>
  /** Plays a kept or carried file (`name`), the app's calm tone (`calm`), or our server's recording (`url`, streamed),
   *  inside the app at `volume`, under the .playback session (the silent switch does not mute it; add-on 0072-add248
   *  §2.1); `seconds`: its length (0 when unknown); `route`: where it plays. stopPreview ends it. */
  preview(o: { name?: string; calm?: boolean; system?: boolean; url?: string; volume: number }): Promise<{ ok: boolean; seconds?: number; route?: string; from?: string }>
  stopPreview(): Promise<void>
  /** iOS, «جرّب الأذان الآن» (add-on 0072-add248 §2.4): a real local notification in `seconds` with `sound`. `found`:
   *  where the file is (library, bundle, none: the default sound then); `sound`: the system's sound setting for the app. */
  testAlert(o: { seconds: number; sound: string; title: string; body: string; extra?: Record<string, string> }): Promise<{ ok: boolean; error?: string; found?: string; auth?: string; sound?: string }>
  /** iOS (add-on 0072-add248 §1.3): the system's notification settings for the app and the pending requests, logged. */
  diagnose(): Promise<{ auth: string; sound: string; alert: string; timeSensitive: string; count: number; items: { id: string; at: string; fire?: string; sound: string; kind?: string }[] }>
  /** iOS (add-on 0072-add284 «فحص الأذان»): the app's page in the system settings, its notifications page when asked. */
  openSettings(o: { notifications: boolean }): Promise<{ ok: boolean }>
}
export type DeviceVoice = { id: string; name: string; lang: string; gender: 'male' | 'female' | 'unspecified'; quality: 'default' | 'enhanced' | 'premium' }
export const AlertSounds = registerPlugin<Plugin>('AlertSounds')

let memo: { at: number; m: SoundManifest; ttl: number } | null = null
let manifestAsked: Promise<SoundManifest> | null = null
/** The server's manifest, asked at most once an hour. With no connection («بلا إنترنت», B11 of 1.3): the copy the app
 *  carries (web/public/sounds/manifest.json, kept in the native build by native-build.ts serverOnly), asked of the
 *  server again a minute later, so the settings show the same choices and the files already on the phone stand; an
 *  empty one only when neither can be read. Nothing is downloaded from the app's copy: the files come from the server. */
export async function serverManifest(now = Date.now()): Promise<SoundManifest> {
  if (memo && now - memo.at < memo.ttl) return memo.m
  // asked at once by several settings (the sounds, the adhan, Fajr's alarm): one request, its answer to each
  if (manifestAsked) return manifestAsked
  const read = (url: string, init?: RequestInit) =>
    fetch(url, init)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j ? parseManifest(j) : null), () => null)
  manifestAsked = (async () => {
    const server = API_BASE ? await read(API_BASE + MANIFEST_PATH, { cache: 'no-store' }) : null
    const m = await carriedOn(server ?? (await read(MANIFEST_PATH)) ?? EMPTY_MANIFEST)
    memo = { at: now, m, ttl: server ? 3600_000 : 60_000 }
    return m
  })().finally(() => (manifestAsked = null))
  return manifestAsked
}

/** On the iPhone, the full Doha adhan the app carries is offered even when the manifest lacks it (add-on 0072-add251
 *  §1.2, alert-sounds.ts withCarried): what the bundle really holds, asked of the plugin. Elsewhere, as it is. */
export async function carriedOn(m: SoundManifest): Promise<SoundManifest> {
  if (platform() !== 'ios') return m
  const bundled = await AlertSounds.status().then((r) => withBundled({}, r.bundled), () => ({}) as Ready)
  return withCarried(m, bundled)
}

const os = () => {
  const p = platform()
  return p === 'web' ? null : p
}

/** The choices to show in the settings on this phone (the adhan only once the server offers it approved). */
export async function soundChoices(): Promise<SoundChoice[]> {
  const p = os()
  return p ? offeredChoices(await serverManifest(), p) : []
}

/** What the phone can ring now: the verified downloads, with the recordings the app carries answering their slots
 *  first (withBundled), and those carried ones on their own (`bundled`: never downloaded). Throws as status does. */
export async function deviceReady(): Promise<{ ready: Ready; bundled: Ready }> {
  const r = await AlertSounds.status()
  const bundled = withBundled({}, r.bundled)
  return { ready: withBundled(r.ready ?? {}, bundled), bundled }
}

/** Make sure what `choice` needs is on the phone, and what each prayer's own choice needs («لكل صلاة صوتها»,
 *  adhan-device.ts), and say what is ready (soundFor and entrySound read it). Never throws. */
export async function prepareSounds(choice: SoundChoice, lang: string): Promise<Ready> {
  const p = os()
  if (!p) return {}
  let ready: Ready = {}
  let bundled: Ready = {}
  try {
    ;({ ready, bundled } = await deviceReady())
  } catch {
    return {}
  }
  if (choice === 'adhan') {
    const m = await serverManifest()
    for (const id of ['adhan-short', 'adhan-fajr-short'] as SoundId[]) {
      // The app carries the Doha opening (add-on 0072-add245 §1.3): its file is used, nothing is fetched.
      if (bundled[id]) continue
      const e = usable(m, id, p)
      const f = e?.files[p]
      if (!f) continue
      const name = localName(id, f)
      if (!needsDownload(id, ready, bundled, name)) continue
      const r = await AlertSounds.prepare({ id, url: API_BASE + f.path, sha256: f.sha256, name, maxSeconds: MAX_ALERT_SECONDS }).catch(() => ({ ok: false }))
      if (r.ok) ready = { ...ready, [id]: name }
      else delete ready[id]
    }
  }
  const adhan = await import('./adhan-device')
  const prefs = adhan.loadAdhanPrefsNow()
  ready = await adhan.prepareAdhan(ready, choice, lang, prefs, bundled)
  // Android only (CLAUDE.md §14): the channels, from web/src/native/android/ (with the switch on, the five entries' own;
  // and each prayer's own choice its own channel).
  if (isAndroid()) {
    const { alertChannels } = await import('./android/alert-channels')
    const { prayerChannelList } = await import('./android/adhan-alarm')
    const { prayerChannelSpecs } = await import('./adhan-sound')
    const own = adhan.prayerChoices(prefs, choice)
    const channels = [...alertChannels(ready, lang, loadSoundPrefs().timeSensitive), ...prayerChannelList(prayerChannelSpecs(own, ready, lang), lang)]
    ready = { ...ready, ...(await AlertSounds.channels({ channels }).then((r) => r.ready, () => ({}))) }
  }
  return ready
}

/** The system's Time Sensitive setting for the app on the iPhone; null elsewhere or when it cannot be read. */
export async function timeSensitiveSetting(): Promise<TimeSensitiveSetting | null> {
  if (platform() !== 'ios') return null
  return AlertSounds.timeSensitive().then(
    (r) => (TIME_SENSITIVE_SETTINGS.includes(r.setting) ? r.setting : null),
    () => null,
  )
}
