// The welcome journey's permissions (Talal 10 Dec 21:22, relay/w1/topics/talal-1210-2122.md §4): one «موافق، ابدأ»
// asks what the features that are on by default need, one after another, each in the system's own prompt (neither
// Apple nor Android asks for several at once). Pure (no Capacitor): the device's answers come through JourneyDeps
// (permission-journey-device.ts in the app); worker/test/permission-journey-140.test.ts.
//
// - The journey comes after «ابدأ», as its own step (the welcome page and the first screen of «يومك» stay as locked,
//   CLAUDE.md §8): once for a fresh install, and once for an update whose new defaults are not yet accepted
//   (first-run-defaults.ts). Never twice: its end («موافق، ابدأ» or «لاحقًا») is recorded.
// - Each permission is asked at most once by the journey (`asked`): a refusal is recorded and never asked again here.
//   A feature's own switch may still ask from the person's tap, as before (notify.ts applyLocal).
// - A refusal shows later as one gentle card «فعّل من الإعدادات» (nextCard), for a feature that is on and needs it;
//   one card at a time, never on the day of the journey, and a card closed with «ليس الآن» never comes back.
// - Critical Alerts only if Apple's entitlement is already in the app: it is not today, so never (add-on 0072-add163
//   §٣.2; worker/test/permission-journey-140.test.ts reads App.entitlements)
//   (web/ios/App/App/App.entitlements), so no step asks for it. Nothing here requests the entitlement.
// - «منبّه الفجر» (AlarmKit, iOS 26): on by default, shown in the journey as «منبّه الفجر: مفعّل» with a one-tap off;
//   off there is the person's choice (saved, so touched), and its alarm is never set.
// - Nothing here schedules: after the steps, the app plans again as it does at every open (device.ts rescheduleAlerts),
//   which now finds the permission.
import type { InstallKind } from './first-run-defaults'

/** What the journey may ask, in this order. `exactAlarm` and `dnd` are Android's pages in the system's settings (no
 *  prompt there): `exactAlarm` is opened from the same tap (the adhan's minute depends on it), `dnd` only from its card.
 *  `background` (Android): that the maker lets the app work closed (android/background.ts); never a step, only a card. */
export type Perm = 'location' | 'notifications' | 'alarms' | 'exactAlarm' | 'background' | 'dnd' | 'critical'
export const PERM_ORDER: readonly Perm[] = ['location', 'notifications', 'alarms', 'exactAlarm', 'background', 'critical', 'dnd']
/** As the systems answer: 'prompt' not asked yet; 'unsupported' the phone has no such thing (AlarmKit before iOS 26). */
export type PermState = 'granted' | 'denied' | 'prompt' | 'unsupported'

export type Os = 'ios' | 'android'
export type Device = {
  os: Os
  /** iOS's major version (AlarmKit from 26). */
  iosMajor?: number
  /** Android's API level (POST_NOTIFICATIONS from 33, «Alarms & reminders» from 31). */
  androidApi?: number
  /** Apple's Critical Alerts entitlement is in this build (false: it is not; the test reads App.entitlements). */
  appleCriticalEntitlement?: boolean
}
/** What is on, which decides what is needed. */
export type Features = {
  /** Any prayer's bell, or any reminder (notifications). */
  alerts: boolean
  /** «الأذان يُسمع دائمًا» (adhan-prefs.ts `always`): the adhan as an AlarmKit alarm on iOS 26, DND access on Android. */
  adhanAlways: boolean
  /** «منبّه الفجر». */
  fajrAlarm: boolean
}

/** Apple's Critical Alerts entitlement, read from the app's entitlements file's text. */

/** The steps «موافق، ابدأ» walks, in order, for this phone and these features. */
export function stepsFor(d: Device, f: Features): Perm[] {
  const out: Perm[] = ['location']
  if (d.os === 'ios') {
    if (f.alerts) out.push('notifications')
    if ((d.iosMajor ?? 0) >= 26 && ((f.alerts && f.adhanAlways) || f.fajrAlarm)) out.push('alarms')
    if (d.appleCriticalEntitlement === true && f.alerts) out.push('critical')
  } else {
    // Android 12 and before grant notifications at install; the check answers 'granted' and nothing is shown
    if (f.alerts) out.push('notifications')
    if (f.alerts && (d.androidApi ?? 0) >= 31) out.push('exactAlarm')
  }
  return out
}

/** The journey's record, on the device (a user key, kept with the alert choices). */
export const JOURNEY_KEY = 'muslim.journey.v1'
export type JourneyLedger = {
  v: 1
  /** What the journey asked, the answer and when (ISO). */
  asked: Partial<Record<Perm, { at: string; state: PermState }>>
  /** The journey ended: «موافق، ابدأ» walked to its end, or «لاحقًا». */
  done?: { at: string; how: 'start' | 'later'; kind: InstallKind }
  /** Cards closed with «ليس الآن». */
  dismissed: Partial<Record<Perm, string>>
  /** The card shown last, and when (one card a day at the most). */
  shown?: { perm: Perm; at: string }
}
export const EMPTY_LEDGER: JourneyLedger = { v: 1, asked: {}, dismissed: {} }

const isPerm = (p: unknown): p is Perm => (PERM_ORDER as readonly unknown[]).includes(p)
const isState = (s: unknown): s is PermState => s === 'granted' || s === 'denied' || s === 'prompt' || s === 'unsupported'

/** Anything stored, read safely. */
export function readLedger(raw: string | null): JourneyLedger {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<JourneyLedger> | null
    if (!v || typeof v !== 'object') return { ...EMPTY_LEDGER, asked: {}, dismissed: {} }
    const asked: JourneyLedger['asked'] = {}
    for (const [k, x] of Object.entries(v.asked ?? {})) if (isPerm(k) && x && typeof x.at === 'string' && isState(x.state)) asked[k] = { at: x.at, state: x.state }
    const dismissed: JourneyLedger['dismissed'] = {}
    for (const [k, at] of Object.entries(v.dismissed ?? {})) if (isPerm(k) && typeof at === 'string') dismissed[k] = at
    const done = v.done && typeof v.done.at === 'string' && (v.done.how === 'start' || v.done.how === 'later') && (v.done.kind === 'fresh' || v.done.kind === 'upgrade') ? v.done : undefined
    const shown = v.shown && isPerm(v.shown.perm) && typeof v.shown.at === 'string' ? v.shown : undefined
    return { v: 1, asked, dismissed, ...(done ? { done } : {}), ...(shown ? { shown } : {}) }
  } catch {
    return { ...EMPTY_LEDGER, asked: {}, dismissed: {} }
  }
}

/** The journey shows now: the defaults engine is live, and it has not ended on this device. */
export const journeyDue = (ledger: JourneyLedger, live: boolean): boolean => live && !ledger.done

export type JourneyDeps = {
  check: (p: Perm) => Promise<PermState>
  /** The system's prompt (or, for Android's `exactAlarm`, its settings page opened from the person's tap), and the
   *  answer after it. */
  request: (p: Perm) => Promise<PermState>
  /** After a step: e.g. the place read once location is granted, the Fajr alarm set once alarms are. Never throws into
   *  the journey. */
  after?: (p: Perm, s: PermState) => Promise<void>
  load: () => JourneyLedger
  save: (l: JourneyLedger) => void
  now?: () => Date
}

export type JourneyResult = { steps: { perm: Perm; before: PermState; after: PermState; asked: boolean }[]; ledger: JourneyLedger }

/**
 * «موافق، ابدأ»: each step in turn, awaited, so the prompts come one after another. A permission already answered by
 * the phone is not asked; one this journey already asked is not asked again, whatever the phone says now (iOS's «Allow
 * Once» returns to «not determined»). Each answer is saved as it comes, so a journey cut short (the app killed during a
 * prompt) resumes with the next step and never repeats an answered one.
 */
export async function runJourney(steps: readonly Perm[], deps: JourneyDeps, kind: InstallKind): Promise<JourneyResult> {
  const now = deps.now ?? (() => new Date())
  let ledger = deps.load()
  const out: JourneyResult['steps'] = []
  for (const perm of steps) {
    let before: PermState
    try {
      before = await deps.check(perm)
    } catch {
      before = 'unsupported'
    }
    let after = before
    let asked = false
    if (before === 'prompt' && !ledger.asked[perm]) {
      asked = true
      try {
        after = await deps.request(perm)
      } catch {
        after = 'denied'
      }
      // a prompt closed with no answer counts as asked: it is not shown again by the journey
      if (after === 'prompt') after = 'denied'
      ledger = { ...ledger, asked: { ...ledger.asked, [perm]: { at: now().toISOString(), state: after } } }
      deps.save(ledger)
    }
    out.push({ perm, before, after, asked })
    if (deps.after) await deps.after(perm, after).catch(() => undefined)
  }
  ledger = { ...ledger, done: { at: now().toISOString(), how: 'start', kind } }
  deps.save(ledger)
  return { steps: out, ledger }
}

/** «لاحقًا»: nothing is asked; the defaults stay on; the cards tell later what is missing. */
export function skipJourney(ledger: JourneyLedger, kind: InstallKind, now = new Date()): JourneyLedger {
  return { ...ledger, done: { at: now.toISOString(), how: 'later', kind } }
}

/** A card for this permission: the phone refused it (its button opens the settings), or holds no answer for it (its button asks): the
 *  journey was left with «لاحقًا», or this is another phone, or the app put back from its backup, whose ledger speaks for the one before.
 *  A person who refused is not asked twice: the phone then says «refused», on Android also where it may still be asked once more
 *  (permission-journey-device.ts cardNow). The ledger has no say here: by it the adhan stood on in the app with nothing planned and
 *  nothing said, on a new phone, and on Android after one refusal (the two readings of long-1227, 27 December 2026). */
export const cardWanted = (st: PermState | undefined): boolean => st === 'denied' || st === 'prompt'
/** What the card's button does: the system's own prompt when it was never asked, else the settings page. */
export const cardAction = (st: PermState | undefined): 'ask' | 'settings' => (st === 'prompt' ? 'ask' : 'settings')

/** The card's order: what the adhan needs first. */
const CARD_ORDER: readonly Perm[] = ['notifications', 'location', 'exactAlarm', 'background', 'alarms', 'dnd']
const DAY_MS = 86_400_000
/** Less than a day from `at`. A date more than a day ahead was written while the phone's clock was wrong: it holds nothing back. */
const today = (at: string, now: Date) => Math.abs(now.getTime() - Date.parse(at)) < DAY_MS

export type CardInput = {
  ledger: JourneyLedger
  /** The phone's answers now (checked at the open, never asked). */
  states: Partial<Record<Perm, PermState>>
  /** The permissions the features that are on need now (stepsFor, plus `dnd` on Android with the adhan always on). */
  needed: readonly Perm[]
  /** A place is saved (a city picked makes location's card needless). */
  hasPlace: boolean
  now: Date
}

/**
 * The one gentle card to show now, or null: a needed permission the phone has refused, whose card was not closed
 * with «ليس الآن»; never on the journey's own day, no new card on the day another was shown, and none in the day after the
 * person answered the system's prompt from one (refused there, the same card came back in minutes, now for the settings).
 */
export function nextCard(i: CardInput): Perm | null {
  const { done, shown } = i.ledger
  if (!done || !Number.isFinite(Date.parse(done.at)) || today(done.at, i.now)) return null
  for (const p of CARD_ORDER) {
    if (!i.needed.includes(p) || i.ledger.dismissed[p]) continue
    if (p === 'location' && i.hasPlace) continue
    // refused; or no answer on this phone (its card then asks with the system's prompt)
    if (!cardWanted(i.states[p])) continue
    const asked = i.ledger.asked[p]
    if (asked && today(asked.at, i.now)) return null
    // the card already up today stays; another waits for tomorrow
    if (shown && shown.perm !== p && today(shown.at, i.now)) return null
    return p
  }
  return null
}

/** The card was put on screen (once a day the most). */
export const cardShown = (l: JourneyLedger, perm: Perm, now = new Date()): JourneyLedger => (l.shown?.perm === perm ? l : { ...l, shown: { perm, at: now.toISOString() } })
/** «ليس الآن» on a card: it never comes back (the settings' own rows still say what is off). */
export const dismissCard = (l: JourneyLedger, perm: Perm, now = new Date()): JourneyLedger => ({ ...l, dismissed: { ...l.dismissed, [perm]: now.toISOString() } })
