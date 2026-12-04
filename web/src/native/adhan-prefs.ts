// «لكل صلاة صوتها» (add-ons 0072-add161 §١ and 0072-add163 §٣, «اختيار المنسّق بتفويض طلال»): for each of the five
// prayers, what its entry rings with, whose adhan, how loud, an alert before it and an iqama reminder after it. Pure (no
// Capacitor): worker/test/adhan-prefs-0072.test.ts.
//
// The choices, per prayer (add161 §١.1), and «صوت النظام» kept as the first because it is what every phone does today:
//   system   the phone's own notification sound (today's default);
//   full     the full adhan: iOS 26 an AlarmKit alarm (web/ios/App/App/AdhanAlarm.swift), Android an exact alarm and a
//            foreground service (web/android/…/adhan/AdhanService.java); where neither can, the short adhan in the
//            notification and the full one inside the app;
//   short    the opening of the adhan (under 30 s, a notification sound);
//   calm     the calm tone made in code;
//   spoken   «حان الآن موعد صلاة …» in the person's language, spoken by the phone's own voice into a sound file at setup
//            (add163 §٣.6; never a machine voice for the adhan itself); with no voice on the phone, the calm tone;
//   vibrate  no sound, the phone vibrates;
//   silent   the notification alone.
//
// Defaults equal today's behaviour exactly: a prayer with no choice of its own follows the one setting the app has had
// since 1.1 (muslim.alertSound.v1: system / calm / adhan, the last being the short adhan), the muezzin is the Doha
// recordings, the volume full, the alert before off at 15 minutes (pre-prayer.ts), the iqama reminder off.
import { deviceStorage } from '../storage/device'
import type { SoundChoice } from './alert-sounds'

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type Prayer = (typeof PRAYERS)[number]
export const isPrayer = (k: unknown): k is Prayer => (PRAYERS as readonly unknown[]).includes(k)

export const ADHAN_MODES = ['system', 'full', 'short', 'calm', 'spoken', 'vibrate', 'silent'] as const
export type AdhanMode = (typeof ADHAN_MODES)[number]
export const isMode = (m: unknown): m is AdhanMode => (ADHAN_MODES as readonly unknown[]).includes(m)

/** The modes that play a recorded human adhan (a muezzin is chosen for them). */
export const ADHAN_VOICE_MODES: readonly AdhanMode[] = ['full', 'short']

/** The one setting of 1.1–1.2 as a mode: «مطلع الأذان» is the short adhan. */
export const legacyMode = (c: SoundChoice): AdhanMode => (c === 'adhan' ? 'short' : c === 'calm' ? 'calm' : 'system')

/** Minutes for the iqama reminder (after the adhan), and each prayer's default: the common practice in the Gulf (Fajr
 *  25, Maghrib 10, the others 20). A setting, not a ruling: the person changes it to their mosque's. */
export const IQAMA_MINUTES = [5, 10, 15, 20, 25, 30] as const
export const IQAMA_DEFAULTS: Record<Prayer, number> = { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 }

export const VOLUME_STEPS = [0.25, 0.5, 0.75, 1] as const

/** The muezzins (recordings) the app knows. The interface names each by its place (CLAUDE.md §14), never the person:
 *  the person's name, when the source page gives one, is on the sources page alone («عن التطبيق», About.tsx). Doha:
 *  the five prayers, Fajr with «الصلاة خير من النوم»; Egypt: the four (its recording is not a Fajr adhan). The other
 *  candidates of add-on 0072-add163 §٣.4 did not pass the wording check (relay/w1/0072-review-queue/adhan-1.3/build.md). */
//
// Decision 425 (Talal 1 Dec 15:32: «حطهم كلهم بأسمائهم وصورهم … زي ما احنا مسويين مع القراء»): the muezzins of the Two
// Holy Mosques of decision 411 join, each by his name and mosque (muezzins.ts) as the reciters are named; Doha stays the
// default until the person chooses. Hakim's Fajr tathwib takes 43 s, past a notification's 30 s: he is offered for
// «الأذان كاملًا» alone (FULL_ONLY), never as an alert clip for Fajr.
export const MUEZZINS = ['doha', 'egypt', 'daghriri', 'khoj', 'afifi', 'surayhi', 'hakim'] as const
export type Muezzin = (typeof MUEZZINS)[number]
/** Muezzins offered for the full adhan only (adhan-sound.ts muezzinsFor). */
export const FULL_ONLY: readonly Muezzin[] = ['hakim']
export const isMuezzin = (m: unknown): m is Muezzin => (MUEZZINS as readonly unknown[]).includes(m)
export const DEFAULT_MUEZZIN: Muezzin = 'doha'

export type AdhanPrefs = {
  /** Each prayer's own choice; a prayer missing here follows the old single setting. */
  modes: Partial<Record<Prayer, AdhanMode>>
  /** Each prayer's muezzin; Fajr apart, since only a Fajr recording with «الصلاة خير من النوم» may ring it. */
  muezzin: Partial<Record<Prayer, Muezzin>>
  /** 0.25–1 of the playing volume: the in-app adhan, the previews, and on Android the full adhan's service. A
   *  notification's sound and an AlarmKit alarm follow the phone's own volume (Apple gives an app no control of it). */
  volume: number
  /** The iqama reminder: off by default; minutes after each prayer's adhan. */
  iqama: { on: boolean; min: Record<Prayer, number> }
  /** The spoken reminder's voice per interface language: a voice id of the phone (AVSpeechSynthesisVoice.identifier /
   *  android Voice.getName()); none: the phone's default voice for the language. */
  voice: Record<string, string>
  /** «الأذان يُسمع دائمًا (حتى على الصامت)» (add-on 0072-add284, Talal 4 Dec 18:43): on by default. A prayer with no choice
   *  of its own rings the chosen muezzin's adhan, never the phone's tone, and on iOS 26 an AlarmKit alarm rings that same
   *  clip (carried in the app's bundle, under 30 s) through the silent switch and Focus, with the notification beside it.
   *  Off: everything as in 1.3.4. Only the person's tap changes it. */
  always: boolean
}

export const ADHAN_DEFAULTS: AdhanPrefs = { modes: {}, muezzin: {}, volume: 1, iqama: { on: false, min: { ...IQAMA_DEFAULTS } }, voice: {}, always: true }

/** The mark of add-on 0072-add275's one-time move of Fajr from the whole adhan to its tathwib clip (readAdhanPrefs). */
export const FAJR_MOVED = 'fajr275'

/** In the storage layer like the other settings, and copied to the person's iCloud (storage/cloud.ts CLOUD_KEYS). */
export const ADHAN_KEY = 'muslim.adhan.v1'

/** Anything stored, read safely: what is not one of the choices is left out (the default stands). */
export function readAdhanPrefs(raw: unknown): AdhanPrefs {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof AdhanPrefs, unknown>>
  const modes: AdhanPrefs['modes'] = {}
  const muezzin: AdhanPrefs['muezzin'] = {}
  const m = (v.modes && typeof v.modes === 'object' ? v.modes : {}) as Record<string, unknown>
  const z = (v.muezzin && typeof v.muezzin === 'object' ? v.muezzin : {}) as Record<string, unknown>
  for (const p of PRAYERS) {
    if (isMode(m[p])) modes[p] = m[p] as AdhanMode
    if (isMuezzin(z[p])) muezzin[p] = z[p] as Muezzin
  }
  // The Fajr is «الصلاة خير من النوم» alone (add-on 0072-add275, Talal 2 Dec 18:30): a Fajr saved as «الأذان كاملًا»
  // before it moves, once, to that clip («short», now the tathwib); a choice saved since carries the mark (FAJR_MOVED)
  // and stands, so the person can go back to the whole adhan.
  if (modes.fajr === 'full' && v[FAJR_MOVED as keyof typeof v] !== true) modes.fajr = 'short'
  const volume = typeof v.volume === 'number' && (VOLUME_STEPS as readonly number[]).includes(v.volume) ? v.volume : ADHAN_DEFAULTS.volume
  const iq = (v.iqama && typeof v.iqama === 'object' ? v.iqama : {}) as { on?: unknown; min?: Record<string, unknown> }
  const min = { ...IQAMA_DEFAULTS }
  for (const p of PRAYERS) {
    const n = iq.min?.[p]
    if ((IQAMA_MINUTES as readonly unknown[]).includes(n)) min[p] = n as number
  }
  const voice: Record<string, string> = {}
  if (v.voice && typeof v.voice === 'object')
    for (const [k, id] of Object.entries(v.voice as Record<string, unknown>)) if (/^[a-z]{2,3}$/.test(k) && typeof id === 'string' && id.length > 0 && id.length <= 200) voice[k] = id
  return { modes, muezzin, volume, iqama: { on: iq.on === true, min }, voice, always: v.always !== false }
}

export function loadAdhanPrefs(): AdhanPrefs {
  try {
    return readAdhanPrefs(JSON.parse(deviceStorage.getItem(ADHAN_KEY) ?? 'null'))
  } catch {
    return readAdhanPrefs(null)
  }
}

/** The stored form: only what differs from the defaults, so a person who changes nothing has nothing stored (and the
 *  key never reaches iCloud). */
export function adhanStored(p: AdhanPrefs): Record<string, unknown> | null {
  const out: Record<string, unknown> = {}
  if (Object.keys(p.modes).length) out.modes = p.modes
  if (p.modes.fajr) out[FAJR_MOVED] = true
  if (Object.keys(p.muezzin).length) out.muezzin = p.muezzin
  if (p.volume !== ADHAN_DEFAULTS.volume) out.volume = p.volume
  const minChanged = PRAYERS.some((x) => p.iqama.min[x] !== IQAMA_DEFAULTS[x])
  if (p.iqama.on || minChanged) out.iqama = minChanged ? p.iqama : { on: p.iqama.on }
  if (Object.keys(p.voice).length) out.voice = p.voice
  if (p.always === false) out.always = false
  return Object.keys(out).length ? out : null
}

export function saveAdhanPrefs(p: AdhanPrefs) {
  try {
    // what is saved now is the person's choice: never moved again (FAJR_MOVED)
    const s = adhanStored(readAdhanPrefs({ ...p, [FAJR_MOVED]: true }))
    if (s) deviceStorage.setItem(ADHAN_KEY, JSON.stringify(s))
    else deviceStorage.removeItem(ADHAN_KEY)
  } catch {}
}

/** What a prayer rings with: its own choice, else the old single setting; with «الأذان يُسمع دائمًا» on (the default,
 *  add-on 0072-add284) the old setting's «صوت النظام» reads as the adhan («مطلع الأذان»): Talal 4 Dec 18:43, «يكون
 *  الأذان دائمًا … مو منبه الجوال». A prayer's own «صوت النظام», picked in its row, stays. */
export const modeFor = (p: AdhanPrefs, prayer: Prayer, legacy: SoundChoice): AdhanMode => p.modes[prayer] ?? (p.always !== false && legacy === 'system' ? 'short' : legacyMode(legacy))
export const muezzinFor = (p: AdhanPrefs, prayer: Prayer): Muezzin => p.muezzin[prayer] ?? DEFAULT_MUEZZIN

/** One prayer's choice changed; the rest as they were. */
export const withMode = (p: AdhanPrefs, prayer: Prayer, mode: AdhanMode): AdhanPrefs => ({ ...p, modes: { ...p.modes, [prayer]: mode } })
export const withMuezzin = (p: AdhanPrefs, prayer: Prayer, m: Muezzin): AdhanPrefs => ({ ...p, muezzin: { ...p.muezzin, [prayer]: m } })

/** The prayers whose choice is the full adhan. */
export const fullPrayers = (p: AdhanPrefs, legacy: SoundChoice): Prayer[] => PRAYERS.filter((x) => modeFor(p, x, legacy) === 'full')

/** The three choices of each prayer under the switch (Talal 18:43: «أذان / تنبيه هادئ / بدون صوت»), read from its
 *  mode; null for a mode of the detailed list that is none of them (the phone's sound). */
export type Simple = 'adhan' | 'calm' | 'none'
export const SIMPLE: readonly Simple[] = ['adhan', 'calm', 'none']
export function simpleOf(mode: AdhanMode): Simple | null {
  if (mode === 'short' || mode === 'full') return 'adhan'
  if (mode === 'calm' || mode === 'spoken') return 'calm'
  if (mode === 'silent' || mode === 'vibrate') return 'none'
  return null
}
/** One of the three picked: the prayer's own mode («أذان» keeps «الأذان كاملًا» when that was it). */
export function withSimple(prefs: AdhanPrefs, legacy: SoundChoice, prayer: Prayer, s: Simple): AdhanPrefs {
  const now = modeFor(prefs, prayer, legacy)
  const mode: AdhanMode = s === 'adhan' ? (now === 'full' ? 'full' : 'short') : s === 'calm' ? 'calm' : 'silent'
  return withMode(prefs, prayer, mode)
}

