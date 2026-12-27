// «يتوفر إصدار جديد» (Talal 10 Dec 14:36: «ابغا يكون عندي زي كدا إذا نزل اي تحديث»; relay/w1/topics/update-prompt.md
// §(ب)), the pure part: no Capacitor, no clock and no storage of its own; tested in worker/test/update-prompt-144.test.ts.
// The device part (update-check.ts) asks the server, keeps the last reply and the choices on this device, and the
// screen (v2/update/UpdatePrompt.tsx) shows what this file decides.
//
// Who decides: us, not the store alone (§(ب)2). GET /api/app-version (worker/src/app-version.ts) carries for each
// platform `latest`, `minimum` and `prompt_from`, the store's page, and «ما الجديد» per version and language. The
// request carries nothing about the user (no id, no place, no version: everything comes back and the device compares).
//
// Two kinds (§(ب)3):
//   - normal: the installed version is below `latest`, from `prompt_from` on (a staged rollout reaches everyone first);
//     shown once for each version; «لاحقًا» keeps any prompt away for three days;
//   - mandatory: the installed version is below `minimum` (set only on Talal's word): no «لاحقًا», at every launch.
// Never (§(ب)5): on the web (the page updates itself), at the first run after install, offline, while the app is not at
// rest (the welcome page, a reading, a question, a sheet), around an adhan or an alarm (from 10 minutes before each of
// the six bells to 40 after, and the hour and ten minutes before Fajr, where the wake-up alarms ring), or in the half
// hour after an alert was opened.

export const UPDATE_KEY = 'muslim.update.v1'
const DAY_MS = 86_400_000
export const LATER_MS = 3 * DAY_MS
export const BELL_BEFORE_MS = 10 * 60_000
export const BELL_AFTER_MS = 40 * 60_000
/** The wake-up alarms before Fajr (sleep-plan.ts BEFORE_FAJR_MINUTES: up to 60 minutes), with ten to spare. */
export const BEFORE_FAJR_MS = 70 * 60_000
export const ALERT_TAP_MS = 30 * 60_000
/** At most three lines of «ما الجديد», each short (§(ب)4). */
export const NOTE_LINES = 3
export const NOTE_CHARS = 140

export type Platform = 'ios' | 'android'
export type PlatformInfo = { latest: string | null; minimum: string | null; prompt_from: string | null; store: string | null }
/** `share`: the app's link in shared texts and codes (share-served.ts), when it is no longer the store's own; null: the app's own choice. */
export type AppVersionReply = { ios: PlatformInfo; android: PlatformInfo; notes: Record<string, Record<string, string[]>>; share: string | null }

const VERSION = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/

/** «1.3.4» → [1, 3, 4]; anything else null. */
export function parseVersion(v: unknown): [number, number, number] | null {
  if (typeof v !== 'string') return null
  const m = v.trim().match(VERSION)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** Negative when a is older than b, 0 when the same, positive when newer; null when either is not a version. */
export function compareVersions(a: unknown, b: unknown): number | null {
  const x = parseVersion(a)
  const y = parseVersion(b)
  if (!x || !y) return null
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

const isDate = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v))
const storeUrl = (v: unknown): string | null => (typeof v === 'string' && /^(https:\/\/|market:\/\/|itms-apps:\/\/)[^\s]+$/.test(v) ? v : null)

/** An https address of at most 60 characters: what a code of the share pictures holds at the size it is drawn (33 modules). Never one of
 *  workers.dev: that address has a personal name in it, and this is a text people read (reply 0037 §3.3). */
const shareUrl = (v: unknown): string | null =>
  typeof v === 'string' && v.length <= 60 && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/[A-Za-z0-9/_-]*)?$/.test(v) && !/\.workers\.dev(\/|$)/.test(v) ? v : null

function platformInfo(v: unknown): PlatformInfo {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return {
    latest: parseVersion(o.latest) ? (o.latest as string).trim() : null,
    minimum: parseVersion(o.minimum) ? (o.minimum as string).trim() : null,
    prompt_from: isDate(o.prompt_from) ? o.prompt_from : null,
    store: storeUrl(o.store),
  }
}

/** The server's reply as it may be (the server's file and the device's copy both pass here): what is not well formed
 *  is dropped, never guessed. «ما الجديد»: by version, by language, up to three lines of text. */
export function parseReply(raw: unknown): AppVersionReply | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const notes: AppVersionReply['notes'] = {}
  if (o.notes && typeof o.notes === 'object') {
    for (const [ver, byLang] of Object.entries(o.notes as Record<string, unknown>)) {
      if (!parseVersion(ver) || !byLang || typeof byLang !== 'object') continue
      const langs: Record<string, string[]> = {}
      for (const [lang, lines] of Object.entries(byLang as Record<string, unknown>)) {
        if (!/^[a-z]{2,3}$/.test(lang) || !Array.isArray(lines)) continue
        const ok = lines.filter((l): l is string => typeof l === 'string' && l.trim().length > 0 && l.length <= NOTE_CHARS).slice(0, NOTE_LINES)
        if (ok.length) langs[lang] = ok
      }
      notes[ver] = langs
    }
  }
  return { ios: platformInfo(o.ios), android: platformInfo(o.android), notes, share: shareUrl(o.share) }
}

/** «ما الجديد» of a version in the reader's language only: no other language's lines in its place (none: no lines). */
export function notesFor(reply: AppVersionReply, version: string, lang: string): string[] {
  return reply.notes[version]?.[lang] ?? []
}

/** What the device keeps (one key, this device only). */
export type UpdateState = {
  /** The versions whose normal prompt was shown (the last few). */
  shown: string[]
  /** «لاحقًا»: no prompt before this moment (ms). */
  laterUntil: number | null
  /** The last reply of the server and when it came (ms). */
  reply: AppVersionReply | null
  fetched: number | null
}
export const EMPTY_UPDATE: UpdateState = { shown: [], laterUntil: null, reply: null, fetched: null }
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function parseUpdateState(raw: string | null): UpdateState {
  try {
    const v = JSON.parse(raw ?? 'null') as Record<string, unknown> | null
    if (!v || typeof v !== 'object') return { ...EMPTY_UPDATE, shown: [] }
    const shown = Array.isArray(v.shown) ? v.shown.filter((s): s is string => !!parseVersion(s)).slice(-8) : []
    return { shown, laterUntil: num(v.laterUntil), reply: parseReply(v.reply), fetched: num(v.fetched) }
  } catch {
    return { ...EMPTY_UPDATE, shown: [] }
  }
}

/** The quiet windows of the adhan and the alarms from the six bells of three days ([fajr, sunrise, dhuhr, asr,
 *  maghrib, isha] × days, in that order, as review.ts bellTimes writes them). */
export function quietWindows(bells: readonly number[]): [number, number][] {
  const out: [number, number][] = bells.map((t) => [t - BELL_BEFORE_MS, t + BELL_AFTER_MS])
  for (let i = 0; i < bells.length; i += 6) out.push([bells[i] - BEFORE_FAJR_MS, bells[i]])
  return out
}
export const inQuiet = (now: number, windows: readonly [number, number][]) => windows.some(([a, b]) => now >= a && now <= b)

export type UpdateContext = {
  now: number
  native: boolean
  platform: Platform | 'web'
  /** The installed version (App.getInfo().version). */
  installed: string | null
  /** This launch is the first run after install (the welcome page not yet seen when it started). */
  firstRun: boolean
  online: boolean
  /** At rest: the home page, past the welcome page, no question asked or running, no sheet, no reading open. */
  atRest: boolean
  /** quietWindows of the bells around now. */
  quiet: readonly [number, number][]
  /** The last alert opened (ms), or null. */
  alertTap: number | null
}

export type UpdateRefusal = 'web' | 'firstRun' | 'offline' | 'busy' | 'prayer' | 'alert' | 'noReply' | 'noVersion' | 'current' | 'notYet' | 'shown' | 'later' | 'noStore'
export type UpdateDecision =
  | { show: 'normal' | 'mandatory'; version: string; store: string }
  | { show: false; why: UpdateRefusal }

/** Whether the screen shows now, which kind, and for which version; or why not. Every «never» first. */
export function updateDecision(s: UpdateState, reply: AppVersionReply | null, c: UpdateContext): UpdateDecision {
  const no = (why: UpdateRefusal): UpdateDecision => ({ show: false, why })
  if (!c.native || c.platform === 'web') return no('web')
  if (c.firstRun) return no('firstRun')
  if (!c.online) return no('offline')
  if (!c.atRest) return no('busy')
  if (inQuiet(c.now, c.quiet)) return no('prayer')
  if (c.alertTap != null && c.now - c.alertTap >= 0 && c.now - c.alertTap < ALERT_TAP_MS) return no('alert')
  if (!reply) return no('noReply')
  const p = reply[c.platform]
  if (!parseVersion(c.installed)) return no('noVersion')
  if (!p.store) return no('noStore')
  const latest = p.latest
  // mandatory: below `minimum` (and `latest` at least `minimum`, or the store would have nothing newer to give)
  if (p.minimum && (compareVersions(c.installed, p.minimum) ?? 0) < 0) {
    const target = latest && (compareVersions(latest, p.minimum) ?? -1) >= 0 ? latest : p.minimum
    return { show: 'mandatory', version: target, store: p.store }
  }
  if (!latest || (compareVersions(c.installed, latest) ?? 0) >= 0) return no('current')
  if (p.prompt_from && c.now < Date.parse(p.prompt_from)) return no('notYet')
  if (s.shown.includes(latest)) return no('shown')
  if (s.laterUntil != null && c.now < s.laterUntil) return no('later')
  return { show: 'normal', version: latest, store: p.store }
}

/** The normal prompt was shown for a version (once each). */
export const noteShown = (s: UpdateState, version: string): UpdateState => (s.shown.includes(version) ? s : { ...s, shown: [...s.shown, version].slice(-8) })
/** «لاحقًا»: no prompt for three days. */
export const noteLater = (s: UpdateState, now: number): UpdateState => ({ ...s, laterUntil: now + LATER_MS })
