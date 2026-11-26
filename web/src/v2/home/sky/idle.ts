// «سماء» rests after 30 s without a touch (add-on 0072-add150 §2, Talal's option B, on every device): the clouds'
// drift, the stars' twinkle and the rain stop where they are (CSS animation-play-state: paused, so nothing jumps), and
// go on from there at the reader's next sign: a touch, a key, a scroll, or the app coming back to the screen. On
// Android 10 (im29) the running animations kept the web view drawing 60 frames a second at rest: 44 % of a core for
// the app's process against 9 % in 1.1.2 (relay/w1/0072-review-queue/integration-1.2/README.md). Reduced motion is
// as it was: a still scene from the start (sky-top.css, is-still and the media query).

/** How long the sky moves after the reader's last sign. */
export const IDLE_MS = 30_000

/** The reader's signs that wake the sky and start the 30 s again. `scroll` does not bubble: the listeners are on the
 *  document in the capture phase, so the page's own scrolling column (.scroll) is heard too. */
export const WAKE_EVENTS = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'] as const

type Timers = { set: (f: () => void, ms: number) => unknown; clear: (id: unknown) => void }
const TIMERS: Timers = {
  set: (f, ms) => setTimeout(f, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
}

/** The rest's clock. It starts counting at once; `poke()` (a sign of the reader) wakes a resting sky and counts the
 *  30 s again; when they pass with no sign, `onRest(true)`, and the next sign `onRest(false)`. Each change is told
 *  once. `stop()` ends it (nothing is told after). The timers are a parameter for the tests. */
export function idleClock(onRest: (resting: boolean) => void, ms = IDLE_MS, timers: Timers = TIMERS) {
  let id: unknown = null
  let resting = false
  let stopped = false
  const fire = () => {
    id = null
    if (stopped || resting) return
    resting = true
    onRest(true)
  }
  const poke = () => {
    if (stopped) return
    if (id !== null) timers.clear(id)
    id = timers.set(fire, ms)
    if (resting) {
      resting = false
      onRest(false)
    }
  }
  const stop = () => {
    stopped = true
    if (id !== null) timers.clear(id)
    id = null
  }
  poke()
  return {
    poke,
    stop,
    get resting() {
      return resting
    },
  }
}

type Target = Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>

/** The clock on the page: the signs heard on the document; the app coming back (the page shown again, or
 *  Capacitor's `resume`, which the app already hears in NativeDevice.tsx and day-clock.ts) counts as one. Returns
 *  the clean-up. */
export function watchIdle(onRest: (resting: boolean) => void, doc: Target = document, ms = IDLE_MS, timers: Timers = TIMERS) {
  // «صمّم صفحتك» (add-on 0072-add256 §6) holds every sky at rest while it is open (holdSky): the watcher is told
  // «resting» while held, whatever its own clock says, and its own state again when the hold ends
  let own = false
  const tell = () => onRest(own || held)
  const clock = idleClock((r) => ((own = r), tell()), ms, timers)
  holders.add(tell)
  const poke = () => clock.poke()
  const shown = () => doc.visibilityState === 'visible' && clock.poke()
  const opts: AddEventListenerOptions = { capture: true, passive: true }
  for (const e of WAKE_EVENTS) doc.addEventListener(e, poke, opts)
  doc.addEventListener('visibilitychange', shown)
  doc.addEventListener('resume', poke)
  if (held) tell()
  return () => {
    holders.delete(tell)
    clock.stop()
    for (const e of WAKE_EVENTS) doc.removeEventListener(e, poke, opts)
    doc.removeEventListener('visibilitychange', shown)
    doc.removeEventListener('resume', poke)
  }
}

let held = false
const holders = new Set<() => void>()
/** add-on 0072-add256 §6: «صمّم صفحتك» pauses the home's sky (its drift, its twinkle, the full sky's WebGL frames)
 *  while it is open, so its preview never runs a second sky beside it; `holdSky(false)` lets each go on from there. */
export function holdSky(on: boolean) {
  if (held === on) return
  held = on
  for (const f of holders) f()
}
export const skyHeld = () => held
