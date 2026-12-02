// «استمع» beside every sound in the settings (add-on 0072-add267 §3: «النغمات والأشياء الثانية غير الأذان ما في زر
// عشان أسمعها»): the phone's own sound, the calm tone, the adhan's clip and the full adhan of each prayer, the spoken
// reminder, the Fajr alarm's adhan. Each plays from the person's tap through the one player of the app
// (v2/daily/adhan-player.ts toggleAdhan: one sound at a time, a second tap stops it, natively under .playback on the
// iPhone so the silent switch does not mute it), and stops by itself at its end. Pure: worker/test/adhan-267.test.ts.
//
// Fajr is Fajr in every one of them (add267 §1): its clip and its full adhan carry «الصلاة خير من النوم», and no
// fallback here ever reaches the regular adhan's file for Fajr.
import type { NativeOpts } from '../v2/daily/adhan-player'
import { usable, type Ready, type SoundManifest } from './alert-sounds'
import { DEFAULT_MUEZZIN, type Muezzin, type Prayer } from './adhan-prefs'
import { alarmId, fullId, shortId } from './adhan-sound'

export type Listen =
  | { kind: 'system' }
  | { kind: 'calm' }
  /** A prayer's clip (the notification's sound). */
  | { kind: 'short'; prayer: Prayer; muezzin: Muezzin }
  /** A prayer's full adhan (the alarm's sound, and the adhan inside the app). */
  | { kind: 'full'; prayer: Prayer; muezzin: Muezzin }
  /** A file made on the phone (the spoken reminder). */
  | { kind: 'file'; name: string }

/** The Fajr clip for playing inside the app (add-on 0072-add275): the muezzin's two tathwibs when the app carries them
 *  apart from his notification clip (adhan-fajr-tathwib--<muezzin>, Hakim's); otherwise none (his clip is both). */
export const fajrInApp = (prayer: Prayer, z: Muezzin, ready: Ready): string | undefined => (prayer === 'fajr' && z !== DEFAULT_MUEZZIN ? ready[`adhan-fajr-tathwib--${z}`] : undefined)

/** What the player is asked: a recording's path on our server (none for the tones and the phone's own files), and the
 *  native player's options. */
export type ListenPlan = { path: string; opts: NativeOpts }

const muezzins = (z: Muezzin) => (z === DEFAULT_MUEZZIN ? [z] : [z, DEFAULT_MUEZZIN])

/** The plan of one «استمع», or null when nothing can play it on this phone now. */
export function listenPlan(l: Listen, os: 'ios' | 'android', m: SoundManifest, ready: Ready, volume: number): ListenPlan | null {
  const v = Math.min(1, Math.max(0, volume))
  switch (l.kind) {
    case 'system':
      return { path: '', opts: { volume: v, system: true } }
    case 'calm':
      return { path: '', opts: { volume: v, calm: true } }
    case 'file':
      return /^[A-Za-z0-9._-]+\.(caf|wav|aiff?|m4a|ogg)$/.test(l.name) ? { path: '', opts: { volume: v, local: l.name } } : null
    case 'short': {
      // The clip itself: its file on the phone (carried or kept), else the same file from our server. Never the full
      // adhan cut at the clip's length, which for Fajr would be the regular opening.
      for (const z of muezzins(l.muezzin)) {
        const id = shortId(l.prayer, z)
        const f = usable(m, id, os)?.files[os]
        // Fajr in the app: his «الصلاة خير من النوم» twice, even past a notification's 30 s (add-on 0072-add275: Hakim's
        // two take 39.7 s, his notification rings the first). A file on the phone plays to its own end (the player knows
        // its length), so a stale manifest length never cuts it.
        const local = os === 'ios' ? (fajrInApp(l.prayer, z, ready) ?? ready[id]) : undefined
        if (local) return { path: '', opts: { volume: v, local } }
        if (f) return { path: f.path, opts: { volume: v, stopAfter: f.seconds } }
      }
      return null
    }
    case 'full': {
      // The full adhan of this prayer: on the iPhone its alarm file on the phone plays first (nativeSteps), then the
      // stream, then the same prayer's clip; never another prayer's file.
      for (const z of muezzins(l.muezzin)) {
        const e = usable(m, fullId(l.prayer, z), os)
        const f = e?.files.ios ?? e?.files.android
        if (f) {
          const clip = os === 'ios' ? ready[shortId(l.prayer, z)] : undefined
          return { path: f.path, opts: { volume: v, ...(clip ? { fallback: clip } : {}) } }
        }
        const alarm = os === 'ios' ? ready[alarmId(l.prayer, z)] : undefined
        if (alarm) return { path: '', opts: { volume: v, local: alarm } }
      }
      return null
    }
  }
}

/** Plays `l` under `key`, or stops it when it is the one playing (adhan-player.ts toggleAdhan). Returns false when
 *  nothing can play it now. Device side, imported when used. */
export async function listen(key: string, l: Listen, volume: number): Promise<boolean> {
  const [{ platform }, d, { toggleAdhan }] = await Promise.all([import('./platform'), import('./alert-sounds-device'), import('../v2/daily/adhan-player')])
  const os = platform()
  if (os === 'web') return false
  const m = await d.serverManifest().catch(() => null)
  const ready = await d.deviceReady().then(
    (r) => r.ready,
    () => ({}) as Ready,
  )
  const plan = m ? listenPlan(l, os, m, ready, volume) : l.kind === 'system' || l.kind === 'calm' || l.kind === 'file' ? listenPlan(l, os, { v: 1, sounds: [] }, ready, volume) : null
  if (!plan) return false
  toggleAdhan(key, plan.path, plan.opts)
  return true
}
