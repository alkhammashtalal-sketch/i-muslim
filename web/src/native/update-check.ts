// «يتوفر إصدار جديد» on the device (relay/w1/topics/update-prompt.md §(ب); the rules in update-rules.ts): asks the
// server's GET /api/app-version with nothing about the person (no id, no place, no version, no language, no cookie, no
// referrer), keeps its last reply and the person's choices on this device under one key (muslim.update.v1, never in the
// backup or iCloud), and opens the store's page with the app's own launcher (@capacitor/app-launcher, already in both
// apps). The installed version is the system's (@capacitor/app getInfo). Nothing here runs on the web, and nothing at
// launch waits for it: the screen asks only once the home page is at rest (v2/update/UpdatePrompt.tsx).
import { API_BASE } from '../api/base'
import { deviceStorage } from '../storage/device'
import { isNative, platform } from './platform'
import { bellTimes, launchFirstRun } from './review'
import { parseReview, REVIEW_KEY } from './review-rules'
import { noteLater, noteShown, parseReply, parseUpdateState, quietWindows, UPDATE_KEY, updateDecision, type AppVersionReply, type UpdateDecision, type UpdateState } from './update-rules'

const FETCH_MS = 8_000

const load = (): UpdateState => {
  try {
    return parseUpdateState(deviceStorage.getItem(UPDATE_KEY))
  } catch {
    return parseUpdateState(null)
  }
}
const save = (s: UpdateState) => {
  try {
    deviceStorage.setItem(UPDATE_KEY, JSON.stringify(s))
  } catch {
    // no storage: the next launch asks again
  }
}

/** The server's reply now, kept on the device; the last kept one when it does not answer. */
export async function fetchReply(net: typeof fetch = fetch, now = Date.now()): Promise<AppVersionReply | null> {
  const s = load()
  const ctl = typeof AbortController === 'function' ? new AbortController() : null
  const timer = setTimeout(() => ctl?.abort(), FETCH_MS)
  try {
    const r = await net(`${API_BASE}/api/app-version`, { method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: ctl?.signal })
    if (!r.ok) return s.reply
    const reply = parseReply(await r.json())
    if (reply) save({ ...load(), reply, fetched: now })
    return reply ?? s.reply
  } catch {
    return s.reply
  } finally {
    clearTimeout(timer)
  }
}

/** The installed version («1.3.4»), or null outside the apps. */
export async function installedVersion(): Promise<string | null> {
  if (!isNative()) return null
  try {
    const { App } = await import('@capacitor/app')
    return (await App.getInfo()).version
  } catch {
    return null
  }
}

/** Whether the screen shows now (the home page at rest, online). Never throws. */
export async function checkUpdate(atRest: () => boolean, online: () => boolean, now = () => new Date()): Promise<UpdateDecision & { reply: AppVersionReply | null }> {
  const p = platform()
  if (!isNative() || p === 'web') return { show: false, why: 'web', reply: null }
  const installed = await installedVersion()
  const reply = online() ? await fetchReply() : load().reply
  const at = now()
  let alertTap: number | null = null
  try {
    alertTap = parseReview(deviceStorage.getItem(REVIEW_KEY)).alertTap
  } catch {
    alertTap = null
  }
  const d = updateDecision(load(), reply, {
    now: at.getTime(),
    native: true,
    platform: p,
    installed,
    firstRun: launchFirstRun(),
    online: online(),
    atRest: atRest(),
    quiet: quietWindows(bellTimes(at)),
    alertTap,
  })
  return { ...d, reply }
}

/** The normal screen was shown for this version: once each. */
export const markShown = (version: string) => save(noteShown(load(), version))
/** «لاحقًا»: not before three days. */
export const markLater = (now = Date.now()) => save(noteLater(load(), now))

/** «حدّث الآن»: the app's page in the store (App Store on iOS, Google Play on Android), from the server's reply. */
export async function openStore(url: string): Promise<boolean> {
  try {
    const { AppLauncher } = await import('@capacitor/app-launcher')
    await AppLauncher.openUrl({ url })
    return true
  } catch {
    return false
  }
}
