// Never a stale time (add-on 0072-add163 §٥, idea #2 of relay/w1/0072-review-queue/research-1.3.md: «ودجت وإشعار أذان
// مستقران: يتحدّثان بعد التحديث والسفر ولا يعرضان وقتًا قديمًا»). While the app is open, the alerts are planned again and
// the widgets' data written again when the time itself changes:
//   - «muslim:timechange» from the app's native part: on the iPhone the system's significant time change (midnight,
//     the carrier's time, daylight saving) and its time zone change, and the first launch of a new version
//     (MuslimBackground.swift, WidgetBridgePlugin.swift); on Android the clock set, the zone changed, the date changed
//     (widget/WidgetBridgePlugin.java). With the app closed, the native parts do their own share (the widgets' timelines
//     and alarms, the full adhan's alarms; the manifest's receivers), and the page does the rest at its next open;
//   - the local midnight while the app stays open (a timer, set again each day), which the browser has no event for;
//   - the phone's time zone found changed when the app comes back to the screen.
// Several in a row are folded into one (2 s): the alerts' queue and the widgets' sync fold their own calls too.
// No location here: a located place is read again by web/src/daily/location.ts, in the foreground, with the permission
// it already has.
import { TIME_EVENT, deviceZone } from '../daily/location'

export { TIME_EVENT }
export type TimeChange = 'native' | 'midnight' | 'zone'

/** Milliseconds from `now` to the next local midnight, a second after it (the day's new times are certain then). */
export function msToNextMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0)
  return Math.max(1000, next.getTime() - now.getTime())
}

type Deps = {
  win?: Pick<Window, 'addEventListener' | 'removeEventListener'>
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>
  now?: () => Date
  zone?: () => string | null
}

/** Calls `onChange` when the time changes under the app (above). Returns the cleanup (for a React effect). */
export function watchTime(onChange: (why: TimeChange) => void, deps: Deps = {}): () => void {
  const win = deps.win ?? (globalThis.window as Window | undefined)
  const doc = deps.doc ?? (globalThis.document as Document | undefined)
  const now = deps.now ?? (() => new Date())
  const zoneOf = deps.zone ?? deviceZone
  let last = -Infinity
  let zone = zoneOf()
  const fire = (why: TimeChange) => {
    const t = now().getTime()
    zone = zoneOf()
    if (Math.abs(t - last) < 2000) return
    last = t
    onChange(why)
  }
  const native = () => fire('native')
  let timer: ReturnType<typeof setTimeout> | undefined
  const arm = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      fire('midnight')
      arm()
    }, msToNextMidnight(now()))
  }
  const back = () => {
    if (doc && doc.visibilityState !== 'visible') return
    const z = zoneOf()
    if (z && zone && z !== zone) fire('zone')
    else zone = z ?? zone
    // a phone that slept through midnight: the timer is set again from the clock as it is now
    arm()
  }
  win?.addEventListener(TIME_EVENT, native)
  doc?.addEventListener('visibilitychange', back)
  arm()
  return () => {
    clearTimeout(timer)
    win?.removeEventListener(TIME_EVENT, native)
    doc?.removeEventListener('visibilitychange', back)
  }
}
