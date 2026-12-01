// The full adhan inside the app (add-on 0072-add24 §1: «داخل التطبيق: لكل صلاة أذانها، والفجر بالنسخة المُصلحة»): each
// of the five prayers on the times page plays its own recording, streamed from our server (/sounds/adhan-full-<prayer>.m4a,
// listed in /sounds/manifest.json with Talal's approval). Since 1.3.1 the iPhone app carries the full Doha adhan of each
// prayer (its alarm file, add-on 0072-add251 §1.2), which plays in place of the stream with no connection.
//   - Only on the user's tap, and stopped by the same tap; nothing plays by itself.
//   - One sound in the whole app at a time, as the listen button (web/src/listen/engine.ts): starting the adhan stops the
//     recitation and the device voice («listen-start», as the listen buttons announce), and a recitation or a listen
//     button started elsewhere stops the adhan («recitation-start», «listen-start»).
//   - The phone's silent switch: as the listen button, the page asks for playback while it plays (navigator.audioSession
//     in Safari 17+ and the iPhone app) and gives it back after.
// Streaming needs no hash: the file is read as it plays, from our own server; the manifest's SHA-256 checks the alert
// clips the phone keeps (alert-sounds-device.ts). Pure parts first (worker/test/adhan-player-0072.test.ts).
// In the iPhone app (add-on 0072-add248 §1.1, §2.1) the adhan plays natively (AlertSounds.preview: AVAudioPlayer for a
// file the app carries or keeps, AVPlayer for our server's recording) under the .playback audio session: a web view's
// <audio> plays in the app's default session, which the ring/silent switch mutes, and navigator.audioSession did not
// lift that in build 31, so «استمع» stayed silent. A file (`local`) needs no connection; a stream that cannot start
// falls back to `fallback`, the same voice's opening carried in the app. Android keeps the web view's player.
import { useSyncExternalStore } from 'react'
import { API_BASE } from '../../api/base'
import { alarmOfFull, EMPTY_MANIFEST, MANIFEST_PATH, parseManifest, type Ready, type SoundManifest } from '../../native/alert-sounds'
import { stopListening } from '../../listen/engine'
import { setAudioSession } from '../../voice/session'
import { platform } from '../../native/platform'

export const ADHAN_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type AdhanPrayer = (typeof ADHAN_PRAYERS)[number]

/** The full adhan of a prayer in the manifest: its path, when approved (an M4A both systems and browsers play). */
export function fullAdhanPath(m: SoundManifest, prayer: string): string | null {
  const e = m.sounds.find((s) => s.id === `adhan-full-${prayer}`)
  if (!e?.approved) return null
  const f = e.files.ios ?? e.files.android
  return f && /\.m4a$/i.test(f.path) ? f.path : null
}

/** The prayers that have their own adhan now (none until the server lists them). */
export const adhanPrayers = (m: SoundManifest): AdhanPrayer[] => ADHAN_PRAYERS.filter((p) => fullAdhanPath(m, p))

let memo: Promise<SoundManifest> | null = null
/** The server's manifest, asked once per run of the app; empty when it cannot be read, and then asked again at the
 *  next page («بلا إنترنت», B11 of 1.3: the adhans stream from the server, so with no connection they are not shown,
 *  and they come back with it). */
export function adhanManifest(): Promise<SoundManifest> {
  memo ??= fetch(API_BASE + MANIFEST_PATH)
    .then((r) => (r.ok ? r.json() : null))
    .then(parseManifest, () => {
      memo = null
      return EMPTY_MANIFEST
    })
    // The iPhone app carries the full Doha adhan (add-on 0072-add251 §1.2): its buttons show with no server and no
    // connection (alert-sounds.ts withCarried), and play the carried file (nativeSteps).
    .then((m) => (nativeAdhan() ? import('../../native/alert-sounds-device').then((d) => d.carriedOn(m), () => m) : m))
  return memo
}

export type AdhanState = { prayer: string; status: 'loading' | 'playing' | 'error' } | null
let state: AdhanState = null
const listeners = new Set<() => void>()
const set = (s: AdhanState) => {
  state = s
  for (const f of listeners) f()
}
export function useAdhan(): AdhanState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => state,
    () => null,
  )
}

let audio: HTMLAudioElement | null = null
let starting = false
let wired = false
function wire() {
  if (wired || typeof window === 'undefined') return
  wired = true
  // Another sound started elsewhere: the adhan gives way (its own «listen-start» is ignored while it starts).
  const giveWay = () => !starting && stopAdhan()
  window.addEventListener('recitation-start', giveWay)
  window.addEventListener('listen-start', giveWay)
}

let cut: ReturnType<typeof setTimeout> | null = null

/** The iPhone app plays the adhan natively (add-on 0072-add248 §2.1); Android and the browser, the web view's player. */
export const nativeAdhan = () => platform() === 'ios'

/** `calm`: the calm tone the app carries; `system`: the phone's own notification sound (add-on 0072-add267 §3, «استمع»
 *  beside every sound in the settings). Both play through the native player, as the recordings do. */
export type NativeOpts = { volume?: number; stopAfter?: number; local?: string; fallback?: string; calm?: boolean; system?: boolean }
type Step = { name: string } | { url: string } | { calm: true } | { system: true }
/** What the native player is asked, in order: the kept/carried file first when given; else, for a full adhan, the same
 *  recording's alarm file on the phone (`ready`: the full Doha adhan carried in the app, add-on 0072-add251 §1.2, or a
 *  verified download), so it plays with no connection; else our server's recording; then the opening carried in the app
 *  when the stream cannot start. Pure (worker/test/adhan-248.test.ts, fulladhan-251.test.ts). */
export function nativeSteps(path: string, opts: NativeOpts, ready: Ready = {}): Step[] {
  if (opts.calm) return [{ calm: true }]
  if (opts.system) return [{ system: true }]
  const out: Step[] = []
  const alarm = alarmOfFull(path)
  const whole = alarm ? ready[alarm] : undefined
  if (opts.local) out.push({ name: opts.local })
  else {
    if (whole) out.push({ name: whole })
    if (path) out.push({ url: API_BASE + path })
  }
  if (opts.fallback && opts.fallback !== opts.local) out.push({ name: opts.fallback })
  return out
}

/** How long the native sound plays before its state clears: the shorter of `stopAfter` and its own length; null when
 *  neither is known (it then plays until stopped). */
export function nativeSeconds(stopAfter: number | undefined, seconds: number | undefined): number | null {
  const xs = [stopAfter, seconds].filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0)
  return xs.length ? Math.min(...xs) : null
}

let run = 0
function playNative(prayer: string, path: string, opts: NativeOpts) {
  const mine = ++run
  const volume = Math.min(1, Math.max(0, opts.volume ?? 1))
  const live = () => mine === run && state?.prayer === prayer
  set({ prayer, status: 'loading' })
  void import('../../native/alert-sounds-device')
    .then(async ({ AlertSounds, deviceReady }) => {
      let r: { ok: boolean; seconds?: number } = { ok: false }
      const ready = opts.local || !alarmOfFull(path) ? {} : await deviceReady().then((x) => x.ready, () => ({}) as Ready)
      for (const step of nativeSteps(path, opts, ready)) {
        if (!live()) break
        r = await AlertSounds.preview({ ...step, volume }).catch(() => ({ ok: false }))
        if (r.ok) break
      }
      if (!live()) {
        // Stopped while it was starting: nothing keeps playing.
        if (r.ok && mine === run) void AlertSounds.stopPreview().catch(() => undefined)
        return
      }
      if (!r.ok) return set({ prayer, status: 'error' })
      set({ prayer, status: 'playing' })
      const secs = nativeSeconds(opts.stopAfter, r.seconds)
      if (secs) cut = setTimeout(() => live() && stopAdhan(), secs * 1000 + 250)
    })
    .catch(() => live() && set({ prayer, status: 'error' }))
}

/** Stop the adhan, if it plays. */
export function stopAdhan() {
  if (cut) clearTimeout(cut)
  cut = null
  if (nativeAdhan() || (state && !audio?.src)) {
    run++
    if (state) void import('../../native/alert-sounds-device').then((d) => d.AlertSounds.stopPreview()).catch(() => undefined)
  }
  if (!audio && !state) return
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  if (state) setAudioSession('auto')
  set(null)
}

/** The tap on a prayer's button: plays its adhan, or stops it when it is the one playing. Call it from the tap itself:
 *  iOS plays sound only inside one. `volume` (0–1, «لكل صلاة صوتها»'s level) and `stopAfter` (seconds: the settings'
 *  preview of the short adhan, which is the opening of the same recording) are the settings' own; `local` and
 *  `fallback` (a file name the app keeps or carries) are read by the iPhone's native player only. */
export function toggleAdhan(prayer: string, path: string, opts: NativeOpts = {}) {
  wire()
  if (state?.prayer === prayer && state.status !== 'error') return stopAdhan()
  stopAdhan()
  starting = true
  try {
    stopListening()
    window.dispatchEvent(new Event('listen-start'))
  } finally {
    starting = false
  }
  // The calm tone, the phone's sound and a file kept on the phone with no recording behind it (the spoken reminder)
  // play natively on Android too (AlertSoundsPlugin.preview); the recordings there stream in the web view's player.
  if (nativeAdhan() || opts.calm || opts.system || (opts.local && !path)) return playNative(prayer, path, opts)
  audio ??= new Audio()
  const a = audio
  a.preload = 'auto'
  a.onended = () => {
    setAudioSession('auto')
    set(null)
  }
  a.onerror = () => {
    if (!state || state.prayer !== prayer) return
    setAudioSession('auto')
    set({ prayer, status: 'error' })
  }
  a.onplaying = () => {
    if (state?.prayer !== prayer) return
    set({ prayer, status: 'playing' })
    if (opts.stopAfter && !cut) cut = setTimeout(() => state?.prayer === prayer && stopAdhan(), opts.stopAfter * 1000)
  }
  a.volume = Math.min(1, Math.max(0, opts.volume ?? 1))
  setAudioSession('playback')
  set({ prayer, status: 'loading' })
  a.src = API_BASE + path
  void a.play().catch(() => {
    if (state?.prayer === prayer) {
      setAudioSession('auto')
      set({ prayer, status: 'error' })
    }
  })
}
