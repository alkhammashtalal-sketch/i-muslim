// «أيقونة المناسبات» (Talal, 27 December 2026 15:30: «حتى أيقونة التطبيق لو تسوي لها شيء لرمضان وتتعدل تلقائيا مع دخلة رمضان أو
// العيد وزي كذا أنا موافق، وبعد العيد وبعد رمضان وكذا خلاص ترجع زي ما كانت»): the icon follows the occasion the app shows
// (occasions/occasion-store.ts: the server's announcement, its switch, «مظهر المناسبات»), and returns to the person's own.
//
// It is asked once, at the first occasion, and never again: the icon is the person's own Home Screen, and iOS shows its own notice
// at every change, which nobody should meet unasked. After one «نعم» it changes and returns by itself. What it cannot do, and
// says so: neither system lets it change with the app never opened, so it follows the first opening after Maghrib.
//
// This file is the rule and what is kept; OccasionIcon.tsx asks, at rest on the home page alone.
import { deviceStorage } from '../storage/device'
import { firstRun } from './first-run-defaults'
import { JOURNEY_KEY, readLedger } from './permission-journey'
import { platform } from './platform'
import { APP_ICONS, currentAppIcon, isOccIcon, setAppIcon, type AnyIconId, type AppIconId, type OccIconId } from './app-icon'

/** Kept with the other choices (a `muslim.*` key, so the backup file holds it). */
export const ICON_KEY = 'muslim.occasions.icon.v1'
/** `wish`: the answer, or none yet; `own`: the icon to return to, while an occasion's is up. */
export type Kept = { wish?: 'on' | 'off'; own?: AppIconId }

export function keptIcon(): Kept {
  try {
    const k = JSON.parse(deviceStorage.getItem(ICON_KEY) ?? '{}') as Kept
    return { ...((k.wish === 'on' || k.wish === 'off') && { wish: k.wish }), ...(APP_ICONS.some((i) => i.id === k.own) && { own: k.own }) }
  } catch {
    return {}
  }
}
const subs = new Set<() => void>()
export function keepIcon(k: Kept) {
  try {
    deviceStorage.setItem(ICON_KEY, JSON.stringify(k))
  } catch {
    // no storage: asked again another day
  }
  for (const f of subs) f()
}
export const onKeptIcon = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}

/** Whether this build changes the icon on this phone: `VITE_OCC_ICON` «on» for both, «ios» or «android» for that one alone. */
export const iconInBuild = (phone: string = platform()): boolean =>
  import.meta.env.VITE_OCC_ICON === 'on' || (import.meta.env.VITE_OCC_ICON === 'ios' && phone === 'ios') || (import.meta.env.VITE_OCC_ICON === 'android' && phone === 'android')

export type Step = { do: 'nothing' } | { do: 'ask'; icon: OccIconId } | { do: 'set'; icon: AnyIconId; kept: Kept }

/** Not on the day the app was installed, nor on the day an update's own first pages were shown: that day has its questions already. */
export const SETTLED_MS = 24 * 3_600_000
export function newHere(now = Date.now()): boolean {
  const f = firstRun(deviceStorage)
  const near = (at: string | undefined) => {
    const t = at ? Date.parse(at) : NaN
    return Number.isFinite(t) && now >= t && now - t < SETTLED_MS
  }
  return near(f?.kind === 'fresh' ? f.at : undefined) || near(readLedger(deviceStorage.getItem(JOURNEY_KEY)).done?.at)
}

/** What is due: `now` the icon up, `kept` what is kept, `occ` the occasion shown (null: none, or this build changes no icon). */
export function iconStep(now: AnyIconId, kept: Kept, occ: OccIconId | null): Step {
  if (occ && kept.wish === 'on') return now === occ ? { do: 'nothing' } : { do: 'set', icon: occ, kept: { ...kept, own: isOccIcon(now) ? (kept.own ?? 'ornate') : now } }
  // over, called off, or turned off: the person's own again, whatever put it there (a build without the switch too)
  if (isOccIcon(now)) return { do: 'set', icon: kept.own ?? 'ornate', kept: { ...(kept.wish && { wish: kept.wish }) } }
  return occ && !kept.wish ? { do: 'ask', icon: occ } : { do: 'nothing' }
}

/** Which icon to return to, or none; the answer stays as it is now, whatever it was when the change began. */
function keepOwn(own?: AppIconId) {
  const { wish } = keptIcon()
  keepIcon({ ...(wish && { wish }), ...(own && { own }) })
}

let busy: Promise<unknown> | null = null
/** Does what is due; gives the icon to ask about, or null. Where the phone refuses the change, what is kept stays as it was, and it says so:
 *  iOS shows one notice of a change at a time, and refuses every other while that one stands («Resource temporarily unavailable», seen in
 *  the phone's own log on 27 December 2026). OccasionIcon.tsx tries again a minute on, and the next opening after it. */
export async function followOccasion(occ: OccIconId | null): Promise<OccIconId | 'refused' | null> {
  // (the phone still at the last change, whose answer once took 20 s: looked at again)
  if (busy) return 'refused'
  const due = follow(occ)
  busy = due
  try {
    return await due
  } finally {
    busy = null
  }
}
async function follow(occ: OccIconId | null): Promise<OccIconId | 'refused' | null> {
  const now = await currentAppIcon()
  if (now === null) return null
  const kept = keptIcon()
  const s = iconStep(now, kept, iconInBuild() ? occ : null)
  if (s.do === 'ask') return newHere() ? null : s.icon
  if (s.do !== 'set') return null
  // the person's own is kept before it is taken down (the app may be closed under the phone's notice of the change); on the way back it is
  // let go only once it is up
  const going = isOccIcon(s.icon)
  if (going) keepOwn(s.kept.own)
  const done = await setAppIcon(s.icon)
  if (done !== going) keepOwn(done ? undefined : kept.own)
  else if (done) for (const f of subs) f()
  return done ? null : 'refused'
}

const SETTLE_MS = 3_000
/** Where the phone refused the change, or a prayer's time was near: a minute on, the home still at rest. Three refusals, and it waits for the
 *  next opening. */
const AGAIN_MS = 60_000
const REFUSALS = 3

/** The home has come to rest: three seconds on, what is due is done. The question belongs to that moment alone: a look taken later (after a
 *  prayer's time, or a refusal) changes the icon, and leaves the question for the next time the home comes to rest, so that no page opens
 *  over what the person has begun to read. Returns the clean-up. */
export function watchIcon(o: { hidden: () => boolean; covered: () => boolean; quiet: () => boolean; follow: () => ReturnType<typeof followOccasion>; ask: (icon: OccIconId) => void }): () => void {
  let alive = true
  let late = false
  let refused = 0
  let timer = setTimeout(look, SETTLE_MS)
  function again() {
    late = true
    timer = setTimeout(look, AGAIN_MS)
  }
  function look() {
    if (!alive || o.hidden()) return
    // another page over the home (a new version's, a permission's): after it
    if (o.covered()) {
      timer = setTimeout(look, SETTLE_MS)
      return
    }
    // round a prayer's time neither the question nor the phone's own notice of a change: after it
    if (o.quiet()) return again()
    void o.follow().then((r) => {
      if (!alive || !r) return
      if (r !== 'refused') {
        if (!late) o.ask(r)
      } else if (++refused < REFUSALS) again()
    })
  }
  return () => {
    alive = false
    clearTimeout(timer)
  }
}

/** The answer, or the settings' switch: kept, then followed at once; a change under way is waited for, and the last answer is the one followed. */
export async function wishIcon(on: boolean, occ: OccIconId | null): Promise<void> {
  keepIcon({ ...keptIcon(), wish: on ? 'on' : 'off' })
  while (busy) await busy.catch(() => undefined)
  await followOccasion(occ)
}

/** The person chose one of the four while an occasion's icon was up: that choice stands, and the occasions leave it alone. */
export function ownIconChosen() {
  const k = keptIcon()
  if (k.own) keepIcon({ wish: 'off' })
}
