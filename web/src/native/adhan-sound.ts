// What one prayer's entry rings with, from its choice (adhan-prefs.ts), the files the phone has verified (alert-sounds.ts
// Ready), and what the system allows (an alarm for the full adhan). Pure: worker/test/adhan-prefs-0072.test.ts.
//
// Defaults equal today's behaviour: «system», «calm» and «short» with the Doha muezzin give exactly what soundFor gave
// (the same file, the same Android channel), so nothing changes for a person who changes nothing. A prayer with its own
// choice of another kind gets Android channels of its own (`p-<prayer>-…`: the sound belongs to the channel), made only
// once that choice is made.
import { CALM, soundFor, usable, type Ready, type SoundId, type SoundManifest } from './alert-sounds'
import { DEFAULT_MUEZZIN, FULL_ONLY, MUEZZINS, PRAYERS, type AdhanMode, type Muezzin, type Prayer } from './adhan-prefs'

/** A silent CAF in the iPhone app's bundle (web/ios/App/App/muslim-silence.caf, 0.5 s of silence): a notification that
 *  plays it vibrates by the phone's own «Sounds & Haptics» settings and makes no sound. iOS has no other way for a
 *  notification to vibrate without a sound. */
export const SILENCE_IOS = 'muslim-silence.caf'

const fajrPart = (p: Prayer) => (p === 'fajr' ? 'fajr-' : '')
/** The recordings' ids in the server's manifest. Doha's are the ids of 1.1–1.2 (one full adhan per prayer, one clip);
 *  any other muezzin has one recording for the four and, when it has one, a Fajr recording with the tathwib. */
export const shortId = (p: Prayer, z: Muezzin) => (z === 'doha' ? `adhan-${fajrPart(p)}short` : `adhan-${fajrPart(p)}short--${z}`) as SoundId
export const fullId = (p: Prayer, z: Muezzin) => (z === 'doha' ? `adhan-full-${p}` : `adhan-${fajrPart(p)}full--${z}`) as SoundId
export const alarmId = (p: Prayer, z: Muezzin) => (z === 'doha' ? `adhan-alarm-${p}` : `adhan-${fajrPart(p)}alarm--${z}`) as SoundId
/** The spoken reminder made on the phone (no manifest): one file per prayer and language. */
export const spokenId = (p: Prayer, lang: string) => `spoken-${p}-${lang}`

/** A complete muezzin (add-on 0072-add176 §٢): one man's own recordings, his Fajr adhan with «الصلاة خير من النوم»
 *  and his ordinary adhan for the four, each as the full adhan and as its opening clip, all approved and usable on this
 *  system (the alarm file too on the iPhone). Never a Fajr recording in another voice, never a spliced tathwib: the
 *  manifest lists only recordings that passed the segment check (scripts/adhan/check_segments.ts). */
/** A muezzin of FULL_ONLY (decision 425) is offered for the full adhan alone while no Fajr clip of his is offered. Since
 *  add-on 0072-add275 Hakim's is his first «الصلاة خير من النوم» (15.2 s; both take 39.7 s, past a notification's 30 s),
 *  carried in the iPhone app (alert-sounds.ts CARRIED_ENTRIES), so there he is offered for every mode. */
export const fullOnly = (m: SoundManifest, z: Muezzin, os: 'ios' | 'android'): boolean => FULL_ONLY.includes(z) && !usable(m, shortId('fajr', z), os)

export function isComplete(m: SoundManifest, z: Muezzin, os: 'ios' | 'android'): boolean {
  // A full-only muezzin (decision 425): his full adhan (and alarm file) for the five, his clip for the four; no Fajr clip.
  const clip = (p: Prayer) => (FULL_ONLY.includes(z) && p === 'fajr') || !!usable(m, shortId(p, z), os)
  return PRAYERS.every((p) => clip(p) && !!usable(m, fullId(p, z), os) && (os === 'android' || !!usable(m, alarmId(p, z), os)))
}

/** The muezzins that can ring this prayer on this system (with `mode`, for that mode: a full-only muezzin under
 *  «الأذان كاملًا» alone). Another muezzin than Doha's is offered only when complete
 *  (add176 §٢), for every prayer alike, so whoever is chosen for Fajr rings his own Fajr recording and the four his
 *  ordinary one; Doha's, the default since 1.1, as before: those of its files that are usable for this prayer. */
export function muezzinsFor(m: SoundManifest, p: Prayer, os: 'ios' | 'android', mode?: AdhanMode): Muezzin[] {
  return MUEZZINS.filter((z) =>
    z === DEFAULT_MUEZZIN ? !!usable(m, fullId(p, z), os) || !!usable(m, shortId(p, z), os) : isComplete(m, z, os) && (mode === undefined || mode === 'full' || !fullOnly(m, z, os)),
  )
}

/** What the phone can do for the full adhan of one prayer now: ring it as an alarm (iOS 26 AlarmKit allowed, with the
 *  alarm file on the phone; Android with the exact alarm granted and the file on the phone). */
export type Caps = { alarm: Partial<Record<Prayer, boolean>> }

export type EntrySound = {
  /** iOS: the notification's sound file name ('default' for the system's); absent: no sound (only «صامت» chooses that). */
  sound?: string
  /** Android: the channel's id. */
  channelId?: string
  /** The alarm rings this prayer (AlarmKit / the adhan service): on Android the plain notification is not scheduled. */
  alarm?: boolean
  /** The mode that really plays, after any fallback. */
  plays: AdhanMode
}

/** The Android channel key of a prayer's own choice. */
export const prayerChannel = (p: Prayer, what: string) => `p-${p}-${what}`

/**
 * One prayer's entry. `own`: the prayer has a choice of its own (so its Android channels are its own); otherwise the
 * old single setting's channels stand. Every missing file falls back, never to silence: spoken → calm; short → the
 * Doha clip → the system's; full without an alarm → short.
 */
export function entrySound(o: { prayer: Prayer; mode: AdhanMode; muezzin: Muezzin; lang: string; os: 'ios' | 'android' | 'web'; ready: Ready; caps: Caps; own: boolean }): EntrySound {
  const { prayer, mode, os, ready } = o
  if (os === 'web') return { plays: mode }
  const kind = prayer === 'fajr' ? 'fajr' : 'prayer'
  const channel = (key: string) => (ready[`channel:${key}`] ? { channelId: ready[`channel:${key}`] } : null)
  const legacy = (c: 'system' | 'calm' | 'adhan') => soundFor(kind, c, os, ready)
  switch (mode) {
    case 'system':
      return { ...legacy('system'), plays: 'system' }
    case 'calm':
      if (!o.own || os === 'ios') return { ...legacy('calm'), plays: 'calm' }
      return { ...(channel(prayerChannel(prayer, 'calm')) ?? legacy('calm')), plays: 'calm' }
    case 'short': {
      const z = o.muezzin
      const file = ready[shortId(prayer, z)]
      if (z === DEFAULT_MUEZZIN || !file) {
        const base = legacy('adhan')
        const has = os === 'ios' ? base.sound !== 'default' : !!base.channelId && base.channelId !== ready['channel:system']
        return { ...base, plays: has ? 'short' : 'system' }
      }
      if (os === 'ios') return { sound: file, plays: 'short' }
      const c = channel(prayerChannel(prayer, `short-${z}`))
      return c ? { ...c, plays: 'short' } : { ...legacy('adhan'), plays: 'short' }
    }
    case 'full': {
      // The notification always carries the prayer's clip on the iPhone (add-on 0072-add273 §1): build 34 scheduled the
      // full adhan's notification with no sound at all and left the adhan to an AlarmKit alarm whose 140–342 s file was
      // never heard on a phone (and which skips Fajr while «منبّه الفجر» is on), so the prayer came in silent. The clip
      // (< 30 s, Apple's limit for a notification sound) rings with it; the alarm, where AlarmKit allows it, adds the
      // whole adhan. Android keeps its adhan service, which shows its own notification.
      const clip = entrySound({ ...o, mode: 'short' })
      if (o.caps.alarm[prayer]) return os === 'ios' ? { ...(clip.sound ? { sound: clip.sound } : {}), alarm: true, plays: 'full' } : { alarm: true, plays: 'full' }
      return { ...clip, plays: 'short' }
    }
    case 'spoken': {
      const file = ready[spokenId(prayer, o.lang)]
      if (!file) return { ...entrySound({ ...o, mode: 'calm' }), plays: 'calm' }
      if (os === 'ios') return { sound: file, plays: 'spoken' }
      const c = channel(prayerChannel(prayer, `spoken-${o.lang}`))
      return c ? { ...c, plays: 'spoken' } : { ...entrySound({ ...o, mode: 'calm' }), plays: 'calm' }
    }
    case 'vibrate':
      if (os === 'ios') return { sound: SILENCE_IOS, plays: 'vibrate' }
      return { ...(channel(prayerChannel(prayer, 'vibrate')) ?? legacy('system')), plays: channel(prayerChannel(prayer, 'vibrate')) ? 'vibrate' : 'system' }
    case 'silent':
      if (os === 'ios') return { plays: 'silent' }
      return { ...(channel(prayerChannel(prayer, 'silent')) ?? legacy('system')), plays: channel(prayerChannel(prayer, 'silent')) ? 'silent' : 'system' }
  }
}

/** Android's channels for the prayers' own choices: one per prayer and sound (the sound belongs to the channel). */
export type PrayerChannelSpec = { key: string; prayer: Prayer; what: 'calm' | 'short' | 'spoken' | 'vibrate' | 'silent'; file?: string; raw?: string }
export function prayerChannelSpecs(choices: { prayer: Prayer; mode: AdhanMode; muezzin: Muezzin; own: boolean }[], ready: Ready, lang: string): PrayerChannelSpec[] {
  const out: PrayerChannelSpec[] = []
  for (const c of choices) {
    if (!c.own) continue
    const mode = c.mode === 'full' ? 'short' : c.mode
    if (mode === 'calm') out.push({ key: prayerChannel(c.prayer, 'calm'), prayer: c.prayer, what: 'calm', raw: CALM.android })
    if (mode === 'short' && c.muezzin !== DEFAULT_MUEZZIN && ready[shortId(c.prayer, c.muezzin)]) out.push({ key: prayerChannel(c.prayer, `short-${c.muezzin}`), prayer: c.prayer, what: 'short', file: ready[shortId(c.prayer, c.muezzin)] })
    if (c.mode === 'spoken') {
      const f = ready[spokenId(c.prayer, lang)]
      if (f) out.push({ key: prayerChannel(c.prayer, `spoken-${lang}`), prayer: c.prayer, what: 'spoken', file: f })
      else out.push({ key: prayerChannel(c.prayer, 'calm'), prayer: c.prayer, what: 'calm', raw: CALM.android })
    }
    if (mode === 'vibrate') out.push({ key: prayerChannel(c.prayer, 'vibrate'), prayer: c.prayer, what: 'vibrate' })
    if (mode === 'silent') out.push({ key: prayerChannel(c.prayer, 'silent'), prayer: c.prayer, what: 'silent' })
  }
  return out
}
