// The adhan made sure on the iPhone (add-on 0072-add248): what «استمع» asks the native player, the sound of «جرّب الأذان
// الآن», and when a tap on a prayer's alert plays the full adhan inside the app. Pure (no Capacitor):
// worker/test/adhan-248.test.ts. The device side: adhan-try-device.ts.
//
// What build 31 did (§1, found in the code and on the phone's build):
//   - «استمع» for the full adhan and its opening streamed our server's recording in the web view's <audio>, which plays
//     in the app's default audio session; the ring/silent switch mutes that session, so with the switch on nothing was
//     heard (the sheet's «استمع» alone used the native player). Now both go native under .playback (adhan-player.ts).
//   - The opening the app carries (muslim-adhan-short-6dee51f16e84.caf, CAF IMA4, 19.85 s) is in the bundle and is the
//     notification's sound by that exact name; a notification's sound follows the ringer and Focus, as Apple's do.
//   - The full adhan never rang as an alarm: AlarmKit needs the alarm file (adhan-alarm-<prayer>, web/public/sounds, in the
//     repository's manifest since 13579b191), but the deployed next server's /sounds/manifest.json lists none and serves
//     no such file (24 November), and the app reads the server's manifest first, so «الأذان كاملًا» rang the opening in
//     its notification. Its hint now says the alarm only when the file is offered, and a tap on that alert plays the
//     full adhan in the app. Since add-on 0072-add251 §1.2 the app carries the five Doha alarm files itself
//     (alert-sounds.ts BUNDLED_SOUNDS, withCarried), so the alarm rings with no server deploy and no connection.
import type { Ready } from './alert-sounds'
import { BUNDLED_SOUNDS } from './alert-sounds'
import { isPrayer, type AdhanMode, type Muezzin, type Prayer } from './adhan-prefs'
import { shortId } from './adhan-sound'

/** «جرّب الأذان الآن»: the alert comes this many seconds after the tap (§2.4). */
export const TEST_SECONDS = 10

/** The test alert's sound: the clip the prayer rings with (its muezzin's when on the phone), else Doha's, else the one
 *  the app carries, so it is exactly what that prayer's notification plays. Dhuhr by default; Fajr (the settings' Fajr
 *  row open) its own clip with «الصلاة خير من النوم», never the regular one (add-on 0072-add267 §1). */
export function tryOpening(ready: Ready, z: Muezzin, prayer: Prayer = 'dhuhr'): string {
  const doha = shortId(prayer, 'doha')
  return ready[shortId(prayer, z)] ?? ready[doha] ?? (BUNDLED_SOUNDS.ios[doha] as string)
}

/** What «استمع» gives the native player for a prayer: the opening plays from its file (no connection needed); the full
 *  adhan streams and falls back to the same voice's opening. A muezzin whose opening is not on the phone streams. */
export function previewOpts(mode: 'full' | 'short', prayer: Prayer, z: Muezzin, ready: Ready, clipSeconds: number | undefined, volume: number) {
  const clip = ready[shortId(prayer, z)]
  if (mode === 'short') return { volume, stopAfter: clipSeconds ?? 20, ...(clip ? { local: clip } : {}) }
  return { volume, ...(clip ? { fallback: clip } : {}) }
}

/** A tap on a prayer's alert plays its full adhan inside the app (§2.2) when that prayer's choice is the full adhan, no
 *  alarm rang it, and the tap comes within 20 minutes of the alert's time (an old alert opened later plays nothing). */
export function playsAfterTap(o: { kind: unknown; mode: AdhanMode; alarm: boolean; at: string | undefined; now: number }): o is { kind: Prayer; mode: AdhanMode; alarm: boolean; at: string; now: number } {
  if (!isPrayer(o.kind) || o.mode !== 'full' || o.alarm || !o.at) return false
  const t = Date.parse(o.at)
  return Number.isFinite(t) && o.now >= t - 60_000 && o.now - t <= 20 * 60_000
}

/** Whether any of the five prayers' alerts is on (the times page's bells): otherwise nothing rings at prayer time. */
export const anyPrayerBell = (bells: readonly string[]) => bells.some((b) => isPrayer(b))
