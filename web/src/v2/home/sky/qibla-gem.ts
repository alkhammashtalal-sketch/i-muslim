// The qibla gem on the home's horizon, live (add-on 0072-add247 §4, Talal 24 November 01:17): the gem's pointer turns
// toward the qibla with the phone's compass while the home is on screen and the app in front, and stops otherwise
// (battery). A tap opens the full qibla screen (/today/qibla). When the compass cannot be trusted, one short note says
// exactly what to do. No React and no plugin here (QiblaGem.tsx wires them), so the rules are tested in node
// (worker/test/qibla-gem-0072-add247.test.ts). The bearing and the heading are the qibla screen's own
// (web/src/daily/qibla.ts): adhan's great circle, the device's heading (true, or magnetic + WMM2025), smoothed on the circle.
import { smoothHeading, turnBy } from '../../../daily/qibla'

/** Facing the qibla: within ±3° (add247 §4.4), the light tap once on entering it. */
export const ALIGN_DEG = 3
/** The tap is armed again only after the phone has turned more than this away (no buzzing at the edge of 3°). */
export const REARM_DEG = 8
/** No reading this long after starting: no compass here (a desktop, a phone without one); the gem keeps the degrees. */
export const NO_READING_MS = 3000
/** A note shows (or goes) only once its cause has held this long, so a trembling reading does not flicker it. */
export const NOTE_HOLD_MS = 1200
/** iOS's headingAccuracy (degrees of error) above this: the reading is disturbed (metal nearby, or not yet calibrated). */
export const WEAK_ACCURACY_DEG = 20
/** Tilted more than this from flat (front-back or sideways): the reading is unreliable, «hold it flat». */
export const FLAT_DEG = 35

/** One reading from a source. `accuracy`: iOS's headingAccuracy (negative = invalid, needs calibrating); `beta`/`gamma`:
 *  the tilt from the orientation event where there is one (the Android app, a browser); none in the iOS app. */
export type GemReading = { heading: number; accuracy?: number | null; beta?: number | null; gamma?: number | null }
/** Starts a source; resolves the function that stops it, or null when the device has no compass. */
export type HeadingSource = (on: (r: GemReading) => void) => Promise<(() => void) | null>

/** idle: a compass that may start only from a tap (Safari on iOS asks its permission then): the gem shows the degrees
 *  and the tap opens the qibla screen, which asks; off: not running (hidden); none: no compass; on: running. */
export type GemSensor = 'off' | 'starting' | 'on' | 'idle' | 'none'
export type GemNote = 'location' | 'calibrate' | 'metal' | 'flat'
export type GemState = { sensor: GemSensor; heading: number | null; turn: number | null; aligned: boolean; note: GemNote | null }

/** The pointer's rotation (degrees, clockwise from the top of the screen, −180…180): where the qibla is from where the
 *  phone points. The top of the phone facing the bearing gives 0. */
export const gemRotation = (heading: number, bearing: number) => turnBy(heading, bearing)

export const isAligned = (turn: number | null) => turn != null && Math.abs(turn) <= ALIGN_DEG

/** The tilt from flat (0 = lying flat, face up or down), from the orientation event's beta and gamma. */
export function tiltOf(beta: number | null | undefined, gamma: number | null | undefined): number | null {
  if (beta == null || gamma == null || Number.isNaN(beta) || Number.isNaN(gamma)) return null
  const b = Math.abs(beta) > 90 ? 180 - Math.abs(beta) : Math.abs(beta)
  return Math.max(b, Math.abs(gamma))
}

/** What the person should do now, the most urgent first: calibrate (iOS says the heading is invalid), move away from
 *  metal (the error is large), hold it flat (tilted), turn on location (the iOS app gives the true heading only with
 *  it; without it the magnetic heading + WMM2025 still points, so it comes last). null: nothing to say. */
export function noteOf(r: { accuracy?: number | null; beta?: number | null; gamma?: number | null; locationOff?: boolean }): GemNote | null {
  if (r.accuracy != null && r.accuracy < 0) return 'calibrate'
  if (r.accuracy != null && r.accuracy > WEAK_ACCURACY_DEG) return 'metal'
  const tilt = tiltOf(r.beta, r.gamma)
  if (tilt != null && tilt > FLAT_DEG) return 'flat'
  if (r.locationOff) return 'location'
  return null
}

/** The light tap: true once on entering ±ALIGN_DEG; armed again after more than REARM_DEG away, or by reset (a new
 *  entry to the home). */
export function createAlignLatch() {
  let armed = true
  return {
    hit(turn: number | null): boolean {
      if (turn == null) return false
      if (Math.abs(turn) <= ALIGN_DEG && armed) {
        armed = false
        return true
      }
      if (Math.abs(turn) > REARM_DEG) armed = true
      return false
    },
    reset() {
      armed = true
    },
  }
}

/** Holds a note's change until it has lasted NOTE_HOLD_MS. */
export function createNoteHold(hold = NOTE_HOLD_MS) {
  let shown: GemNote | null = null
  let cand: GemNote | null = null
  let since = 0
  return {
    next(want: GemNote | null, now: number): GemNote | null {
      if (want === shown) {
        cand = want
        return shown
      }
      if (want !== cand) {
        cand = want
        since = now
      }
      if (now - since >= hold) shown = want
      return shown
    },
    reset() {
      shown = cand = null
      since = 0
    },
  }
}

export type GemDeps = {
  /** The qibla's bearing from true north, or a getter (the place may change while it runs). */
  bearing: () => number
  /** The heading source, or 'needs-gesture' where a compass may start only from a tap (Safari on iOS). */
  source: HeadingSource | 'needs-gesture'
  /** Whether location is turned off for the app (asked, never prompting); only the iOS app passes it. */
  locationOff?: () => Promise<boolean>
  haptic: () => void
  onState: (s: GemState) => void
  now?: () => number
  setTimer?: (f: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
}

/** The gem's compass: setActive(true) when the home is on screen and the app in front, false otherwise. While inactive
 *  nothing runs (no sensor, no timer). Each entry starts afresh (the smoothing, the tap, the note). */
export function createGem(d: GemDeps) {
  const now = d.now ?? Date.now
  const setTimer = d.setTimer ?? ((f: () => void, ms: number) => setTimeout(f, ms))
  const clearTimer = d.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>))
  const latch = createAlignLatch()
  const hold = createNoteHold()
  let gen = 0
  let active = false
  let stop: (() => void) | null = null
  let timer: unknown = null
  let locationOff = false
  let state: GemState = { sensor: 'off', heading: null, turn: null, aligned: false, note: null }
  const emit = (s: Partial<GemState>) => {
    state = { ...state, ...s }
    d.onState(state)
  }
  const halt = () => {
    stop?.()
    stop = null
    if (timer != null) clearTimer(timer)
    timer = null
  }

  const start = async () => {
    const my = ++gen
    latch.reset()
    hold.reset()
    locationOff = false
    if (d.source === 'needs-gesture') return emit({ sensor: 'idle', heading: null, turn: null, aligned: false, note: null })
    emit({ sensor: 'starting', heading: null, turn: null, aligned: false, note: null })
    let got = false
    const off = await d
      .source((r) => {
        if (my !== gen || !Number.isFinite(r.heading)) return
        got = true
        const heading = smoothHeading(state.heading, r.heading)
        const turn = gemRotation(heading, d.bearing())
        const aligned = isAligned(turn)
        if (latch.hit(turn)) d.haptic()
        const note = hold.next(noteOf({ ...r, locationOff }), now())
        emit({ sensor: 'on', heading, turn, aligned, note })
      })
      .catch(() => null)
    if (my !== gen) return off?.() // hidden while starting: stop at once
    if (!off) return emit({ sensor: 'none' })
    stop = off
    timer = setTimer(() => {
      timer = null
      if (my === gen && !got) {
        halt()
        emit({ sensor: 'none' })
      }
    }, NO_READING_MS)
    if (d.locationOff)
      void d
        .locationOff()
        .catch(() => false)
        .then((v) => {
          if (my === gen) locationOff = v
        })
  }

  return {
    setActive(on: boolean) {
      if (on === active) return
      active = on
      if (on) void start()
      else {
        gen++
        halt()
        emit({ sensor: 'off', heading: null, turn: null, aligned: false, note: null })
      }
    },
    /** Whether a sensor is running now (for the tests and the battery check). */
    running: () => stop != null,
    state: () => state,
    dispose() {
      active = false
      gen++
      halt()
    },
  }
}

type VisDoc = { visibilityState: string; addEventListener(t: 'visibilitychange', f: () => void): void; removeEventListener(t: 'visibilitychange', f: () => void): void }

/** Calls onChange(active) with whether the gem should run: the app in front (document visible) and the gem on screen
 *  (observe: an IntersectionObserver round the gem; it reports true until told otherwise). Returns the unsubscribe;
 *  calls onChange(false) on it. */
export function watchActive(doc: VisDoc, observe: (cb: (onScreen: boolean) => void) => () => void, onChange: (active: boolean) => void) {
  let front = doc.visibilityState === 'visible'
  let onScreen = true
  let last: boolean | null = null
  const push = () => {
    const a = front && onScreen
    if (a !== last) onChange((last = a))
  }
  const vis = () => {
    front = doc.visibilityState === 'visible'
    push()
  }
  doc.addEventListener('visibilitychange', vis)
  const unobserve = observe((v) => {
    onScreen = v
    push()
  })
  push()
  return () => {
    doc.removeEventListener('visibilitychange', vis)
    unobserve()
    if (last) onChange((last = false))
  }
}

/** The route a tap on the gem opens: the full qibla screen. */
export const QIBLA_PATH = '/today/qibla'
