// The alerts' sounds (add-ons 0072-add18 §1, 0072-add20 §1, 0072-add21 §3): what plays with a prayer bell, a portion
// reminder and an adhkar reminder in the iOS/Android app. Pure (no Capacitor): worker/test/alerts-0072.test.ts.
//
// Three choices for the prayer alert:
//   - «صوت النظام» (the default): the phone's own notification sound;
//   - «نغمة هادئة»: our own tone, made in code (web/scripts/make-calm-tone.py), shipped inside the app;
//   - «مطلع الأذان»: a slot. Its file comes from our server (/sounds/manifest.json, served by the Worker's static
//     assets) into Library/Sounds on the iPhone (UNNotificationSound looks there, in the App Group's Library/Sounds,
//     and in the bundle) or the app's files on Android (one notification channel per sound). It is offered only when
//     the server's manifest lists it with `approved: true`, which is written only after Talal has listened to it
//     (add-on 0072-add21 §3: «لا يُشغَّل خيار الأذان إلا بعد موافقته على السماع»).
//     Since 1.3.1 the Doha opening (the regular and the Fajr clip) is also carried inside the iPhone app (BUNDLED_SOUNDS,
//     add-on 0072-add245 §1.3) and answers its slots first, with no download, so it rings offline on a fresh install;
//     and the full Doha adhan of each prayer (its alarm file, add-on 0072-add251 §1.2), offered from the bundle
//     (withCarried) when the server's manifest lacks it.
// The spoken announcements («حان الآن موعد صلاة …», add-on 0072-add20 §2) are slots of the same kind: present here,
// hidden until their files are in the manifest and approved.
//
// Every file is checked before use: its SHA-256 against the manifest, and its length under 30 seconds (Apple:
// «Sound files must be less than 30 seconds in length. If the sound file is longer than 30 seconds, the system plays
// the default sound instead.»). Any failure, at any step, leaves the phone's own sound.
import { deviceStorage } from '../storage/device'

export type SoundChoice = 'system' | 'calm' | 'adhan'
export const SOUND_CHOICES: readonly SoundChoice[] = ['system', 'calm', 'adhan']

/** The recorded slots (add-on 0072-add20 §2). `alert`: may ring with a notification (under 30 s); `inApp`: listened to
 *  inside the app only (the full adhan), never a notification sound. */
export const SOUND_SLOTS = {
  'adhan-short': 'alert',
  'adhan-fajr-short': 'alert',
  'adhan-full': 'inApp',
  'adhan-fajr-full': 'inApp',
  // «الصلاة خير من النوم» twice, longer than a notification's 30 s (add-on 0072-add275: Hakim's, 39.7 s), carried in
  // the iPhone app for its own playback only; his notification rings his first tathwib (adhan-fajr-short--hakim).
  'adhan-fajr-tathwib': 'inApp',
  // Each prayer's own full adhan, as the Doha recordings come (add-on 0072-add21 §4: «لكل صلاة أذانها»).
  'adhan-full-fajr': 'inApp',
  'adhan-full-dhuhr': 'inApp',
  'adhan-full-asr': 'inApp',
  'adhan-full-maghrib': 'inApp',
  'adhan-full-isha': 'inApp',
  // The full adhan as an alarm's sound on the iPhone (add-on 0072-add163 §٣.1: AlarmKit for the five prayers): CAF IMA4,
  // kept in Library/Sounds like the alert clips but longer than 30 seconds (MAX_ALARM_SECONDS); never a notification's.
  'adhan-alarm-fajr': 'alarm',
  'adhan-alarm-dhuhr': 'alarm',
  'adhan-alarm-asr': 'alarm',
  'adhan-alarm-maghrib': 'alarm',
  'adhan-alarm-isha': 'alarm',
  'adhan-alarm': 'alarm',
  'adhan-fajr-alarm': 'alarm',
  'call-fajr': 'alert',
  'call-sunrise': 'alert',
  'call-dhuhr': 'alert',
  'call-asr': 'alert',
  'call-maghrib': 'alert',
  'call-isha': 'alert',
  'adhkar-morning': 'alert',
  'adhkar-evening': 'alert',
  ward: 'alert',
} as const
export type SoundSlot = keyof typeof SOUND_SLOTS
/** A slot's id with its language: «call-fajr» is Arabic, «call-fajr-en» English (add-on 0072-add20 §2), and the other
 *  eight languages' recorded announcements (§3) take their code the same way. A recording other than Doha's takes its
 *  muezzin after two hyphens (add-on 0072-add163 §٣.4): «adhan-full--egypt», «adhan-short--egypt»; an app from
 *  before it drops such an entry (its slot test wants a language code), so it keeps the Doha files it knows. */
export type SoundId = SoundSlot | `${SoundSlot}-${string}`

/** The longest alert file, in seconds: Apple's limit is «less than 30 seconds». */
export const MAX_ALERT_SECONDS = 30
/** The longest full adhan kept for an alarm (AlarmKit on the iPhone, the adhan service on Android). Our own line, not
 *  Apple's: 360 since decision 425, for the slow Madinah adhan (Hakim's Fajr, 342 s). */
export const MAX_ALARM_SECONDS = 360
/** The calm tone inside the app: web/ios/App/App/muslim-calm.caf, web/android/app/src/main/res/raw/muslim_calm.ogg. */
export const CALM = { ios: 'muslim-calm.caf', android: 'muslim_calm' } as const
/** The server's list of sounds: a static file of the Worker (web/public/sounds/manifest.json). */
export const MANIFEST_PATH = '/sounds/manifest.json'

export type SoundFile = { path: string; sha256: string; bytes: number; seconds: number }
export type SoundEntry = {
  id: SoundId
  /** Talal has listened and approved (add-on 0072-add21 §3). Without it the sound is never offered. */
  approved: boolean
  /** iOS: CAF/WAV/AIFF in Linear PCM, IMA4, µLaw or aLaw (UNNotificationSound's formats); Android: OGG or M4A. */
  files: { ios?: SoundFile; android?: SoundFile }
  /** Who recorded it and on what terms, as shown in «عن التطبيق» and licenses/. */
  credit: { source: string; url: string; license: string }
}
export type SoundManifest = { v: 1; sounds: SoundEntry[] }
export const EMPTY_MANIFEST: SoundManifest = { v: 1, sounds: [] }

const HEX64 = /^[0-9a-f]{64}$/
const IOS_EXT = /\.(caf|wav|aiff?)$/i
/** Listened to inside the app, never a notification sound: AAC is fine there. */
const IOS_IN_APP_EXT = /\.(caf|wav|aiff?|m4a)$/i
const ANDROID_EXT = /\.(ogg|m4a|wav)$/i
const isSlotId = (id: string) =>
  Object.keys(SOUND_SLOTS).some((s) => id === s || (id.startsWith(`${s}-`) && (/^[a-z]{2}$/.test(id.slice(s.length + 1)) || /^-[a-z]{3,12}$/.test(id.slice(s.length + 1)))))
export const slotOf = (id: string): SoundSlot | null => (Object.keys(SOUND_SLOTS) as SoundSlot[]).sort((a, b) => b.length - a.length).find((s) => id === s || id.startsWith(`${s}-`)) ?? null

/** Why a file of the manifest is refused, or null when it may be used. */
export function fileProblem(f: unknown, os: 'ios' | 'android', alert: boolean, alarm = false): string | null {
  if (!f || typeof f !== 'object') return 'missing'
  const x = f as Partial<SoundFile>
  if (typeof x.path !== 'string' || !/^\/sounds\/[a-z0-9-]+\.[a-z0-9]+$/.test(x.path)) return 'path'
  if (!(os === 'ios' ? (alert || alarm ? IOS_EXT : IOS_IN_APP_EXT) : ANDROID_EXT).test(x.path)) return 'format'
  if (typeof x.sha256 !== 'string' || !HEX64.test(x.sha256)) return 'sha256'
  if (typeof x.bytes !== 'number' || !(x.bytes > 0) || x.bytes > 5_000_000) return 'bytes'
  if (typeof x.seconds !== 'number' || !(x.seconds > 0)) return 'seconds'
  if (alert && x.seconds >= MAX_ALERT_SECONDS) return 'too_long'
  if (alarm && x.seconds >= MAX_ALARM_SECONDS) return 'too_long'
  return null
}

/** The manifest as the app may use it: anything malformed is dropped, never thrown (the phone's sound stays). */
export function parseManifest(raw: unknown): SoundManifest {
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 1 || !Array.isArray((raw as { sounds?: unknown }).sounds)) return EMPTY_MANIFEST
  const sounds: SoundEntry[] = []
  for (const s of (raw as { sounds: unknown[] }).sounds) {
    if (!s || typeof s !== 'object') continue
    const e = s as Partial<SoundEntry>
    if (typeof e.id !== 'string' || !isSlotId(e.id) || typeof e.approved !== 'boolean' || !e.files || typeof e.files !== 'object') continue
    const c = e.credit as Partial<SoundEntry['credit']> | undefined
    if (!c || typeof c.source !== 'string' || typeof c.url !== 'string' || typeof c.license !== 'string') continue
    const kind = SOUND_SLOTS[slotOf(e.id)!]
    const alert = kind === 'alert'
    const alarm = kind === 'alarm'
    const files: SoundEntry['files'] = {}
    if (!fileProblem(e.files.ios, 'ios', alert, alarm)) files.ios = e.files.ios
    if (!fileProblem(e.files.android, 'android', alert, alarm)) files.android = e.files.android
    if (!files.ios && !files.android) continue
    sounds.push({ id: e.id as SoundId, approved: e.approved, files, credit: { source: c.source, url: c.url, license: c.license } })
  }
  return { v: 1, sounds }
}

/** The recordings' production record (relay/w1/0072-alerts/adhan/manifest.json: one row per file, with name, file,
 *  duration_s, bytes, sha256, source_page and license) as the server's manifest: each slot's files by system (CAF/WAV
 *  for the iPhone, OGG for Android, M4A for both inside the app). `approved` is Talal's word after listening
 *  (add-on 0072-add21 §3); until then it stays false and the app offers nothing. web/scripts/sounds-manifest.mjs. */
export function fromProductionRecord(raw: unknown, approved: boolean): SoundManifest {
  const rows = (raw as { files?: unknown[] } | null)?.files
  if (!Array.isArray(rows)) return EMPTY_MANIFEST
  const by = new Map<string, SoundEntry>()
  for (const r of rows as { name?: string; file?: string; duration_s?: number; bytes?: number; sha256?: string; source_page?: string; license?: { name?: string } }[]) {
    if (!r?.name || !r.file || !isSlotId(r.name)) continue
    const f: SoundFile = { path: `/sounds/${r.file}`, sha256: r.sha256 ?? '', bytes: r.bytes ?? 0, seconds: r.duration_s ?? 0 }
    const e = by.get(r.name) ?? { id: r.name as SoundId, approved, files: {}, credit: { source: 'Adhan Recordings from Doha, Qatar', url: r.source_page ?? '', license: r.license?.name ?? '' } }
    if (/\.(caf|wav|aiff?)$/i.test(r.file)) e.files.ios = f
    else if (/\.ogg$/i.test(r.file)) e.files.android = f
    else if (/\.m4a$/i.test(r.file)) {
      e.files.ios ??= f
      e.files.android ??= f
    }
    by.set(r.name, e)
  }
  return parseManifest({ v: 1, sounds: [...by.values()] })
}

/** The sound of a slot that may be offered on this phone: listed, approved, with a valid file for its system. */
export function usable(m: SoundManifest, id: SoundId, os: 'ios' | 'android'): SoundEntry | null {
  const e = m.sounds.find((s) => s.id === id)
  return e && e.approved && e.files[os] ? e : null
}

/** The choices the settings show: the system's and the calm tone always; the adhan only once its file is usable. */
export function offeredChoices(m: SoundManifest, os: 'ios' | 'android' | 'web'): SoundChoice[] {
  if (os === 'web') return []
  return SOUND_CHOICES.filter((c) => c !== 'adhan' || !!usable(m, 'adhan-short', os))
}

/** The file name a downloaded sound gets on the phone (Library/Sounds on iOS, files/sounds on Android). It carries
 *  the first 12 hex digits of its SHA-256, so a new edition never meets the old file under the same name. */
export const localName = (id: SoundId, f: SoundFile) => `muslim-${id}-${f.sha256.slice(0, 12)}${f.path.slice(f.path.lastIndexOf('.'))}`
/** Android's channel of a sound (one channel per sound: on Android 8+ the sound belongs to the channel). */
export const channelOf = (key: string, file?: string) => `alert-${key}${file ? `-${/-([0-9a-f]{12})\./.exec(file)?.[1] ?? ''}` : ''}`

/** The recordings carried inside the iPhone app (add-on 0072-add245 §1.3): the Doha adhan's opening, the regular clip
 *  and the Fajr clip (byte for byte web/public/sounds/adhan-short.caf and adhan-fajr-short.caf, same SHA-256), at the
 *  bundle's root under the name a download would get (localName), so the default adhan rings on a fresh install with no
 *  connection. AlertSoundsPlugin.swift `status` lists what the bundle really holds (`bundled`); these names are what
 *  the build is expected to carry (worker/test/doha-adhan-bundled-1.3.1.test.ts). Android carries none yet. */
export const BUNDLED_SOUNDS: { ios: Partial<Record<SoundId, string>>; android: Partial<Record<SoundId, string>> } = {
  ios: {
    'adhan-short': 'muslim-adhan-short-6dee51f16e84.caf',
    // Every approved muezzin's opening clip, carried too (add-on 0072-add284, Talal 4 Dec 18:43): an AlarmKit alarm plays
    // a custom sound only from the main bundle (a file in Library/Sounds falls back to the default tone, Apple Developer
    // Forums 798140), and a prayer must ring in the chosen voice with no download and no connection. Byte for byte
    // web/public/sounds/adhan-short--<muezzin>.caf (CAF IMA4 44.1 kHz mono, 16.4–23.4 s), the names a download would get.
    'adhan-short--daghriri': 'muslim-adhan-short--daghriri-0654bed8114f.caf',
    'adhan-short--khoj': 'muslim-adhan-short--khoj-5167f0233a70.caf',
    'adhan-short--afifi': 'muslim-adhan-short--afifi-b7a5f43f7c7b.caf',
    'adhan-short--surayhi': 'muslim-adhan-short--surayhi-60cd4aeac813.caf',
    'adhan-short--hakim': 'muslim-adhan-short--hakim-9deb57db5074.caf',
    // The Fajr clip (add-ons 0072-add267 §1, 0072-add275, Talal 2 Dec 18:30: «أبغى بس المقطع حق الصلاة خير من النوم»):
    // «الصلاة خير من النوم» twice and nothing else, cut from each muezzin's own Fajr adhan where his voice starts and
    // after the echo of the second «النوم» dies (relay/w1/0072-review-queue/adhan275/clips.md), under 30 s. Every
    // muezzin's is carried, so the Fajr rings his voice offline and with no server deploy. Hakim's two take 39.7 s:
    // his notification rings his first one (15.2 s), the app plays both (adhan-fajr-tathwib--hakim).
    'adhan-fajr-short': 'muslim-adhan-fajr-short-269013e1affc.caf',
    'adhan-fajr-short--daghriri': 'muslim-adhan-fajr-short--daghriri-3f96b59c0bf5.caf',
    'adhan-fajr-short--khoj': 'muslim-adhan-fajr-short--khoj-0fcb04e5f855.caf',
    'adhan-fajr-short--afifi': 'muslim-adhan-fajr-short--afifi-6437ca5bfb4a.caf',
    'adhan-fajr-short--surayhi': 'muslim-adhan-fajr-short--surayhi-437b36ed51c0.caf',
    'adhan-fajr-short--hakim': 'muslim-adhan-fajr-short--hakim-2a2c6a638c40.caf',
    'adhan-fajr-tathwib--hakim': 'muslim-adhan-fajr-tathwib--hakim-15b6e17539d6.caf',
    // The full Doha adhan, one recording per prayer as on the server (add-on 0072-add251 §1.2: «بلا نشر على الخادم»,
    // the offline rule of add236 §2): byte for byte web/public/sounds/adhan-alarm-<prayer>.caf (CAF IMA4, 22.05 kHz
    // mono, 139–162 s, under MAX_ALARM_SECONDS), the AlarmKit alarm's sound by this name and the in-app full adhan's file.
    'adhan-alarm-fajr': 'muslim-adhan-alarm-fajr-77c4aff10043.caf',
    'adhan-alarm-dhuhr': 'muslim-adhan-alarm-dhuhr-11f37fde635e.caf',
    'adhan-alarm-asr': 'muslim-adhan-alarm-asr-ca4bea51e9c0.caf',
    'adhan-alarm-maghrib': 'muslim-adhan-alarm-maghrib-283f42f1ebb3.caf',
    'adhan-alarm-isha': 'muslim-adhan-alarm-isha-73d5baa7d387.caf',
  },
  android: {},
}

const DOHA_CREDIT = { source: 'Adhan Recordings from Doha, Qatar', url: 'https://archive.org/details/adhan.recordings.from.doha.qatar', license: 'Public Domain Mark 1.0' }
const carried = (id: string, path: string, sha256: string, bytes: number, seconds: number, credit = DOHA_CREDIT): SoundEntry => ({
  id: id as SoundId,
  approved: true,
  files: { ios: { path, sha256, bytes, seconds } },
  credit,
})
/** The manifest's entries of the full Doha adhan the iPhone app carries (add-on 0072-add251 §1.2), exactly as in the
 *  repository's web/public/sounds/manifest.json (worker/test/fulladhan-251.test.ts): each prayer's alarm file (in the
 *  bundle) and its in-app recording (the M4A the server streams; on the iPhone the carried CAF of the same recording
 *  plays in its place, adhan-player.ts nativeSteps). */
export const CARRIED_ENTRIES: readonly SoundEntry[] = [
  carried('adhan-alarm-fajr', '/sounds/adhan-alarm-fajr.caf', '77c4aff1004381b217d5cc34c17e6b6cb87d7a4bc582c0312c7a0f72f38c87c3', 1902384, 162.052),
  carried('adhan-alarm-dhuhr', '/sounds/adhan-alarm-dhuhr.caf', '11f37fde635eb64280d0e3a9c4a5da3754d085377de8d86666031c4dd72fdff9', 1640754, 139.715),
  carried('adhan-alarm-asr', '/sounds/adhan-alarm-asr.caf', 'ca4bea51e9c09f6750b56e3ae864e37fc5ac7c2aa7fbd61d913da26526c473d3', 1634770, 139.204),
  carried('adhan-alarm-maghrib', '/sounds/adhan-alarm-maghrib.caf', '283f42f1ebb3abc81c6a2b73aa42e16428126cda7cfd8f857189e427f2156e59', 1644290, 140.017),
  carried('adhan-alarm-isha', '/sounds/adhan-alarm-isha.caf', '73d5baa7d387288b22fbe6e6ba45108353fa36c6840874441b256d772ec2c097', 1637728, 139.459),
  carried('adhan-full-fajr', '/sounds/adhan-full-fajr.m4a', '0b0c03e5fb76b743985092fe886de48c75262e34b4983b367921def3960c70e9', 2622660, 162.052),
  carried('adhan-full-dhuhr', '/sounds/adhan-full-dhuhr.m4a', '610d1877e1e209e2daca858fac197e9094ae15c9bd8fb6ef224f1d69b667d497', 2261410, 139.715),
  carried('adhan-full-asr', '/sounds/adhan-full-asr.m4a', '7760c09b8dfffe39eae857c945c85650a973cd049e58933e461d88f276c38042', 2253149, 139.204),
  carried('adhan-full-maghrib', '/sounds/adhan-full-maghrib.m4a', 'b9a341cb20f414a77d4ec76566cf617c0d484504f86fe01c40126728834899d0', 2266292, 140.017),
  carried('adhan-full-isha', '/sounds/adhan-full-isha.m4a', 'df1f49632a8ddc0c00e7de9e6275927bfb4f980f97ee5d99087945b53a7edde2', 2257279, 139.459),
  // Hakim's Fajr clip (add-on 0072-add275): new in the repository's manifest, not yet on the server's, and carried in
  // the app, so his Fajr is offered and rings in his voice before any deploy.
  carried('adhan-fajr-short--hakim', '/sounds/adhan-fajr-short--hakim.caf', '2a2c6a638c402a495bb97b26e228e8d7cfa0ad4d6e2df2514f35b3f6b12305cd', 360212, 15.2, { source: 'Internet Archive: y-2mate.com-1-1445_20230719_2224 (Fajr, 1 Muharram 1445)', url: 'https://archive.org/details/y-2mate.com-1-1445_20230719_2224', license: 'Used with permission (decision 425, 1 Dec 2026)' }),
]

/** The alarm file's slot of an in-app full adhan's path: /sounds/adhan-full-dhuhr.m4a → adhan-alarm-dhuhr, and another
 *  muezzin's /sounds/adhan-fajr-full--egypt.m4a → adhan-fajr-alarm--egypt (adhan-sound.ts alarmId); null otherwise. */
export function alarmOfFull(path: string): SoundId | null {
  const m = /^\/sounds\/(adhan-(?:fajr-)?)full(-[a-z]+|--[a-z]{3,12})\.m4a$/.exec(path)
  return m ? (`${m[1]}alarm${m[2]}` as SoundId) : null
}

/** The manifest the iPhone app offers from (add-on 0072-add251 §1.2): the server's, with the carried full Doha adhan
 *  added where the server lists no entry of that id (the deployed next manifest lists none, 24 November), only when the
 *  bundle really holds the prayer's alarm file (`bundled`, AlertSoundsPlugin.status). An entry the server lists, approved
 *  or not, stands as the server says. So «الأذان كاملًا» and its alarm are offered with no server and no connection. */
export function withCarried(m: SoundManifest, bundled: Ready): SoundManifest {
  const have = new Set(m.sounds.map((s) => s.id as string))
  const add: SoundEntry[] = []
  for (const e of CARRIED_ENTRIES) {
    if (have.has(e.id)) continue
    const alarm = (e.id as string).replace('adhan-full-', 'adhan-alarm-') as SoundId
    const a = CARRIED_ENTRIES.find((x) => x.id === alarm)!
    if (bundled[alarm] !== localName(alarm, a.files.ios!)) continue
    add.push(e)
  }
  return add.length ? { v: 1, sounds: [...m.sounds, ...add] } : m
}

/** The phone's ready files with the app's own carried first: a slot the bundle holds is answered by the bundle's file
 *  (no network), whatever Library/Sounds holds; the rest as downloaded. Only names of the slot pattern are taken. */
export function withBundled(ready: Ready, bundled: unknown): Ready {
  if (!bundled || typeof bundled !== 'object' || Array.isArray(bundled)) return ready
  const out: Ready = { ...ready }
  for (const [id, name] of Object.entries(bundled as Record<string, unknown>)) {
    if (typeof name === 'string' && isSlotId(id) && name.startsWith(`muslim-${id}-`) && /^muslim-[a-z0-9-]+-[0-9a-f]{12}\.(caf|wav|aiff?|ogg|m4a)$/.test(name)) out[id] = name
  }
  return out
}

/** Whether a slot must be fetched from our server: never when the app carries it (the bundle comes first); else when
 *  the phone does not hold the manifest's edition yet. */
export const needsDownload = (id: SoundId, ready: Ready, bundled: Ready, name: string) => !bundled[id] && ready[id] !== name

/** What the native side has verified: a slot id → the local file name of its checked download; and on Android
 *  `channel:<key>` → the id of the channel it has made for that sound (system, calm, or a slot id). A downloaded
 *  sound's channel id carries its file's hash: Android keeps a channel's sound for good (a deleted channel comes back
 *  with its old settings), so a new edition gets a new channel. */
export type Ready = { [id: string]: string }
export type AlertSoundKind = 'prayer' | 'fajr' | 'sunrise' | 'ward' | 'adhkar'

/**
 * What one alert rings with, for the notification plugin:
 *   iOS: `sound` is a file name (the bundle's calm tone, or a verified file in Library/Sounds); the system's own sound
 *        is asked with a name no file has («default»), which UNNotificationSound answers with the default sound
 *        (without any `sound`, @capacitor/local-notifications 8 rings nothing on iOS);
 *   Android: `channelId` is the sound's channel, made by the app (AlertSoundsPlugin) from the same file, and only once
 *        it is made (a notification on a channel that does not exist is never shown); otherwise the plugin's own
 *        default channel, which rings the phone's sound.
 * The adhan is the prayers' only (never sunrise, the portion or the adhkar: «يُسمع عند دخول وقت الصلاة فقط»), and
 * plays only when its verified file is on the phone; otherwise the phone's sound.
 */
export function soundFor(kind: AlertSoundKind, choice: SoundChoice, os: 'ios' | 'android' | 'web', ready: Ready): { sound?: string; channelId?: string } {
  if (os === 'web') return {}
  const channel = (key: string) => (ready[`channel:${key}`] ? { channelId: ready[`channel:${key}`] } : null)
  const system = os === 'ios' ? { sound: 'default' } : (channel('system') ?? {})
  if (choice === 'calm') return os === 'ios' ? { sound: CALM.ios } : (channel('calm') ?? system)
  if (choice === 'adhan' && (kind === 'prayer' || kind === 'fajr')) {
    // Fajr rings its own clip, with «الصلاة خير من النوم» (add-on 0072-add267 §1), or the phone's sound: never the
    // regular adhan's opening, which build 33 could ring at Fajr.
    const id = kind === 'fajr' ? 'adhan-fajr-short' : 'adhan-short'
    const file = ready[id]
    if (!file) return system
    return os === 'ios' ? { sound: file } : (channel(id) ?? system)
  }
  return system
}

// The saved choice, on the device only. «حساس للوقت» (add-on 0072-add34 §ب5) rides in the same key, so the storage
// inventory does not grow; a key saved before it reads as on (its default).
export type AlertSoundPrefs = { prayer: SoundChoice; timeSensitive: boolean }
const KEY = 'muslim.alertSound.v1'
export function loadSoundPrefs(): AlertSoundPrefs {
  try {
    const v = JSON.parse(deviceStorage.getItem(KEY) ?? '{}') as Partial<AlertSoundPrefs>
    return { prayer: SOUND_CHOICES.includes(v.prayer as SoundChoice) ? (v.prayer as SoundChoice) : 'system', timeSensitive: v.timeSensitive !== false }
  } catch {
    return { prayer: 'system', timeSensitive: true }
  }
}
/** The key as stored, whatever it holds (an object, else nothing). */
const storedSound = (): Record<string, unknown> => {
  try {
    const v = JSON.parse(deviceStorage.getItem(KEY) ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
const writeSound = (p: AlertSoundPrefs, asked: boolean) => {
  try {
    deviceStorage.setItem(KEY, JSON.stringify({ prayer: p.prayer, ...(p.timeSensitive ? {} : { timeSensitive: false }), ...(asked ? { asked: true } : {}) }))
  } catch {}
}
/** Saves what is given; what is left out keeps its saved value. The switch is written only when off, and the sheet's
 *  mark only when set, so a saved choice reads as before (`{"prayer":"calm"}`). */
export function saveSoundPrefs(p: Partial<AlertSoundPrefs>) {
  writeSound({ ...loadSoundPrefs(), ...p }, soundSheetAsked())
}

// «بأي صوت ينبّهك وقت الصلاة؟» (add-on 0072-add172 §٣, adhan-sheet.ts): the sheet is shown once, and this mark says it
// has been. It rides in the same key as the choice («asked»), as «حساس للوقت» does, so the storage inventory does not
// grow; the key stays on the device (not in iCloud: storage/cloud.ts CLOUD_KEYS), so each phone asks once.
export const soundSheetAsked = (): boolean => storedSound().asked === true
export const markSoundSheetAsked = () => writeSound(loadSoundPrefs(), true)

// «حساس للوقت» (add-on 0072-add34 §ب5): the five prayers' entry alerts may show through a Focus and the notification
// summary, on by default, with a switch in the settings. On the iPhone the system honours the level when the app carries
// the entitlement com.apple.developer.usernotifications.time-sensitive and the person allows it (UNNotificationSettings
// timeSensitiveSetting; a Focus lets it through when its own «Time Sensitive» is on). On Android the same five go to a
// channel of their own, of high importance (web/src/native/android/alert-channels.ts). Never sunrise, the portion, the
// adhkar or any reminder; the time, the sound and the rest of the alert stay as they are.
export const TIME_SENSITIVE_KINDS: readonly string[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
/** The system's answer: enabled, disabled (by the person), notSupported (no entitlement), notDetermined. */
export type TimeSensitiveSetting = 'enabled' | 'disabled' | 'notSupported' | 'notDetermined'
export const TIME_SENSITIVE_SETTINGS: readonly TimeSensitiveSetting[] = ['enabled', 'disabled', 'notSupported', 'notDetermined']
/** Whether an alert asks for the level: an entry of the five, the switch on, and the system able to (the entitlement). */
export const timeSensitiveFor = (kind: string, on: boolean, setting: TimeSensitiveSetting | null) =>
  on && setting !== null && setting !== 'notSupported' && TIME_SENSITIVE_KINDS.includes(kind)
/** The notification's interruption level (@capacitor/local-notifications `interruptionLevel`, iOS only): `timeSensitive`
 *  for the five entries when timeSensitiveFor says so; otherwise nothing, so the alert stays as it was (active). */
export const interruptionLevelFor = (kind: string, os: 'ios' | 'android' | 'web' | undefined, ts?: { on: boolean; setting: TimeSensitiveSetting | null }) =>
  os === 'ios' && timeSensitiveFor(kind, ts?.on ?? false, ts?.setting ?? null) ? ('timeSensitive' as const) : undefined
export const loadTimeSensitive = (): boolean => loadSoundPrefs().timeSensitive
export const saveTimeSensitive = (on: boolean) => saveSoundPrefs({ timeSensitive: on })
