// The qibla gem on the home, live (add-on 0072-add247 §4): the pointer's rotation from the heading, the compass stopped
// when the home is hidden or the app in the background, the tap to the qibla screen, each note when the compass cannot be
// trusted (and the Settings button for location), and the light tap once per entry into ±3°.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { qiblaBearing } from '../../web/src/daily/qibla'
import {
  ALIGN_DEG,
  NO_READING_MS,
  NOTE_HOLD_MS,
  QIBLA_PATH,
  createAlignLatch,
  createGem,
  gemRotation,
  isAligned,
  noteOf,
  tiltOf,
  watchActive,
  type GemReading,
  type GemState,
  type HeadingSource,
} from '../../web/src/v2/home/sky/qibla-gem'
import { GEM_TEXT_AR, GEM_TEXT_EN, gemText } from '../../web/src/v2/home/sky/qibla-gem-strings'

const WEB = path.resolve(import.meta.dirname, '../../web')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
const flush = () => new Promise((r) => setTimeout(r, 0))

/** A fake compass: counts its starts and stops, and lets the test send readings. */
function fakeSource(opts: { none?: boolean } = {}) {
  let send: ((r: GemReading) => void) | null = null
  const calls = { start: 0, stop: 0 }
  const source: HeadingSource = async (on) => {
    calls.start++
    if (opts.none) return null
    send = on
    return () => {
      calls.stop++
      send = null
    }
  }
  return { source, calls, send: (r: GemReading) => send?.(r), live: () => send != null }
}

function gemWith(src: HeadingSource | 'needs-gesture', more: { bearing?: number; locationOff?: () => Promise<boolean> } = {}) {
  let t = 0
  const timers: { f: () => void; at: number; id: number }[] = []
  let nextId = 1
  const states: GemState[] = []
  const haptic = vi.fn()
  const gem = createGem({
    bearing: () => more.bearing ?? 100,
    source: src,
    locationOff: more.locationOff,
    haptic,
    onState: (s) => states.push(s),
    now: () => t,
    setTimer: (f, ms) => {
      const id = nextId++
      timers.push({ f, at: t + ms, id })
      return id
    },
    clearTimer: (id) => {
      const i = timers.findIndex((x) => x.id === id)
      if (i >= 0) timers.splice(i, 1)
    },
  })
  const advance = (ms: number) => {
    t += ms
    for (const x of [...timers].filter((x) => x.at <= t)) {
      timers.splice(timers.indexOf(x), 1)
      x.f()
    }
  }
  return { gem, states, haptic, advance, last: () => states[states.length - 1], pendingTimers: () => timers.length }
}

describe('heading → the pointer\'s rotation', () => {
  it('0 when the phone points at the qibla; clockwise positive; the short way round', () => {
    expect(gemRotation(100, 100)).toBe(0)
    expect(gemRotation(0, 90)).toBe(90)
    expect(gemRotation(90, 0)).toBe(-90)
    expect(gemRotation(350, 10)).toBe(20)
    expect(gemRotation(10, 350)).toBe(-20)
    expect(Math.abs(gemRotation(100, 280))).toBe(180)
  })
  it('Riyadh: the qibla at about 243.8°, the phone at 233.8° → turn 10° clockwise', () => {
    const b = qiblaBearing({ lat: 24.7136, lng: 46.6753 })
    expect(gemRotation(b - 10, b)).toBeCloseTo(10, 6)
    expect(gemRotation(b + 2.9, b)).toBeCloseTo(-2.9, 6)
  })
  it('aligned within ±3°', () => {
    expect(ALIGN_DEG).toBe(3)
    expect(isAligned(3)).toBe(true)
    expect(isAligned(-3)).toBe(true)
    expect(isAligned(3.2)).toBe(false)
    expect(isAligned(null)).toBe(false)
  })
  it('the controller smooths the readings and gives the turn to the bearing', async () => {
    const f = fakeSource()
    const g = gemWith(f.source, { bearing: 100 })
    g.gem.setActive(true)
    await flush()
    f.send({ heading: 60 })
    expect(g.last()).toMatchObject({ sensor: 'on', heading: 60, turn: 40, aligned: false })
    f.send({ heading: 100 }) // smoothed: 60 + 0.3 × 40 = 72
    expect(g.last().heading).toBeCloseTo(72, 6)
    expect(g.last().turn).toBeCloseTo(28, 6)
  })
})

describe('stops when the home is hidden or the app in the background (battery)', () => {
  it('setActive(false) stops the sensor and clears the state; true starts it again', async () => {
    const f = fakeSource()
    const g = gemWith(f.source)
    g.gem.setActive(true)
    await flush()
    expect(f.calls.start).toBe(1)
    expect(g.gem.running()).toBe(true)
    g.gem.setActive(false)
    expect(f.calls.stop).toBe(1)
    expect(g.gem.running()).toBe(false)
    expect(g.pendingTimers()).toBe(0)
    expect(g.last()).toMatchObject({ sensor: 'off', turn: null })
    g.gem.setActive(true)
    await flush()
    expect(f.calls.start).toBe(2)
    expect(g.gem.running()).toBe(true)
    g.gem.dispose()
    expect(f.calls.stop).toBe(2)
  })
  it('hidden while the sensor is still starting: it is stopped as soon as it answers', async () => {
    const f = fakeSource()
    const g = gemWith(f.source)
    g.gem.setActive(true)
    g.gem.setActive(false)
    await flush()
    expect(f.calls.start).toBe(1)
    expect(f.calls.stop).toBe(1)
    expect(g.gem.running()).toBe(false)
  })
  it('watchActive: the app to the background, or the gem off screen, turns it off; both back, on', () => {
    const doc = { visibilityState: 'visible', l: null as null | (() => void), addEventListener(_: string, f: () => void) { this.l = f }, removeEventListener() { this.l = null } }
    let io: ((v: boolean) => void) | null = null
    const seen: boolean[] = []
    const un = watchActive(doc, (cb) => ((io = cb), () => (io = null)), (a) => seen.push(a))
    expect(seen).toEqual([true])
    doc.visibilityState = 'hidden'
    doc.l!()
    expect(seen).toEqual([true, false])
    doc.visibilityState = 'visible'
    doc.l!()
    io!(false) // scrolled away
    io!(true)
    expect(seen).toEqual([true, false, true, false, true])
    un() // the home unmounted
    expect(seen.at(-1)).toBe(false)
    expect(doc.l).toBeNull()
    expect(io).toBeNull()
  })
  it('the component wires it: the document\'s visibility and an IntersectionObserver round the gem, disposed on unmount', () => {
    const c = read('src/v2/home/sky/QiblaGem.tsx')
    expect(c).toMatch(/watchActive\(document, observe, gem\.setActive\)/)
    expect(c).toMatch(/new IntersectionObserver/)
    expect(c).toMatch(/unwatch\(\)\s*\n\s*gem\.dispose\(\)/)
  })
  it('no compass (no reading in 3 s, or none at all): the sensor is stopped and the gem keeps its degrees', async () => {
    const f = fakeSource()
    const g = gemWith(f.source)
    g.gem.setActive(true)
    await flush()
    g.advance(NO_READING_MS)
    expect(f.calls.stop).toBe(1)
    expect(g.last().sensor).toBe('none')
    const n = fakeSource({ none: true })
    const h = gemWith(n.source)
    h.gem.setActive(true)
    await flush()
    expect(h.last().sensor).toBe('none')
  })
  it('Safari on iOS (its permission only from a tap): nothing starts, the gem waits («idle»)', async () => {
    const g = gemWith('needs-gesture')
    g.gem.setActive(true)
    await flush()
    expect(g.last().sensor).toBe('idle')
    expect(g.gem.running()).toBe(false)
  })
})

describe('a tap opens the full qibla screen', () => {
  it('the gem is a button to /today/qibla, the route the daily screens serve', () => {
    expect(QIBLA_PATH).toBe('/today/qibla')
    const c = read('src/v2/home/sky/QiblaGem.tsx')
    expect(c).toMatch(/<button[\s\S]*?type="button"[\s\S]*?onClick=\{\(\) => openToday\(QIBLA_PATH\)\}[\s\S]*?data-testid="sky-qibla"/)
    expect(read('src/v2/daily/HomeSlots.tsx')).toMatch(/qibla: '\/today\/qibla'/)
  })
  it('the home\'s sky draws the gem in place of the old still mark', () => {
    const s = read('src/v2/home/sky/full/SkyFull.tsx')
    expect(s).toMatch(/<QiblaGem x=\{marks\.qibla\.x\} y=\{marks\.qibla\.y - geo\.top\}/)
    expect(s).not.toMatch(/className="sf-qibla"/)
  })
})

describe('the notes when the compass cannot be trusted', () => {
  it('noteOf: calibrate, metal, flat, location, in that order', () => {
    expect(noteOf({ accuracy: -1 })).toBe('calibrate')
    expect(noteOf({ accuracy: 35 })).toBe('metal')
    expect(noteOf({ accuracy: 10, beta: 70, gamma: 0 })).toBe('flat')
    expect(noteOf({ beta: 5, gamma: -50 })).toBe('flat')
    expect(noteOf({ accuracy: 10, beta: 5, gamma: 3, locationOff: true })).toBe('location')
    expect(noteOf({ accuracy: -1, beta: 70, gamma: 0, locationOff: true })).toBe('calibrate')
    expect(noteOf({ accuracy: 8, beta: 4, gamma: 2 })).toBeNull()
    expect(noteOf({})).toBeNull()
  })
  it('tilt: flat face up or face down is 0', () => {
    expect(tiltOf(0, 0)).toBe(0)
    expect(tiltOf(178, 0)).toBe(2)
    expect(tiltOf(-178, 0)).toBe(2)
    expect(tiltOf(null, 0)).toBeNull()
  })
  it('a note shows once its cause has held, and goes the same way (no flicker)', async () => {
    const f = fakeSource()
    const g = gemWith(f.source)
    g.gem.setActive(true)
    await flush()
    f.send({ heading: 100, accuracy: -1 })
    expect(g.last().note).toBeNull()
    g.advance(NOTE_HOLD_MS)
    f.send({ heading: 100, accuracy: -1 })
    expect(g.last().note).toBe('calibrate')
    f.send({ heading: 100, accuracy: 5 })
    expect(g.last().note).toBe('calibrate')
    g.advance(NOTE_HOLD_MS)
    f.send({ heading: 100, accuracy: 5 })
    expect(g.last().note).toBeNull()
  })
  it('each of the four through the controller: calibrate, metal, flat, location (the iOS app\'s check)', async () => {
    const cases: [GemReading, boolean, string][] = [
      [{ heading: 1, accuracy: -1 }, false, 'calibrate'],
      [{ heading: 1, accuracy: 40 }, false, 'metal'],
      [{ heading: 1, beta: 80, gamma: 0 }, false, 'flat'],
      [{ heading: 1, accuracy: 5 }, true, 'location'],
    ]
    for (const [r, off, want] of cases) {
      const f = fakeSource()
      const g = gemWith(f.source, { locationOff: async () => off })
      g.gem.setActive(true)
      await flush()
      await flush()
      f.send(r)
      g.advance(NOTE_HOLD_MS)
      f.send(r)
      expect(g.last().note, want).toBe(want)
    }
  })
  it('each note has its words in Arabic and English, and says exactly what to do', () => {
    for (const k of ['location', 'calibrate', 'metal', 'flat'] as const) {
      expect(GEM_TEXT_AR.notes[k]).toBeTruthy()
      expect(GEM_TEXT_EN.notes[k]).toBeTruthy()
    }
    expect(GEM_TEXT_EN.notes.location).toMatch(/Location.*Settings/)
    expect(GEM_TEXT_EN.notes.calibrate).toMatch(/figure 8/)
    expect(GEM_TEXT_EN.notes.metal).toMatch(/metal/)
    expect(GEM_TEXT_EN.notes.flat).toMatch(/flat/)
    expect(GEM_TEXT_AR.notes.calibrate).toMatch(/شكل 8/)
    expect(GEM_TEXT_AR.notes.metal).toMatch(/المعادن/)
    expect(GEM_TEXT_AR.notes.flat).toMatch(/مسطحًا/)
    for (const t of [GEM_TEXT_AR, GEM_TEXT_EN]) expect(Object.values(t.notes).join(' ')).not.toMatch(/!/)
  })
  it('a language with its own words reads them, one with none reads the English, never the Arabic', () => {
    expect(gemText('ar')).toBe(GEM_TEXT_AR)
    expect(gemText('en')).toBe(GEM_TEXT_EN)
    expect(gemText('fr').openSettings).toBe('Ouvrir les Paramètres')
    expect(gemText('ur')).not.toBe(GEM_TEXT_EN)
    expect(gemText('zz')).toBe(GEM_TEXT_EN)
  })
  it('the location note has the button to the app\'s Settings (AppLauncher, «app-settings:»), and a close of 44 px', () => {
    const c = read('src/v2/home/sky/QiblaGem.tsx')
    expect(c).toMatch(/note === 'location' && \(\s*<button[^>]*onClick=\{\(\) => void openSettings\(\)\}/)
    expect(c).toMatch(/AppLauncher\.openUrl\(\{ url: 'app-settings:' \}\)/)
    expect(c).toMatch(/role="status"/)
    const css = read('src/v2/home/sky/qibla-gem.css')
    expect(css).toMatch(/\.sf-qgem-close \{[^}]*width: 44px;[^}]*height: 44px;/)
    expect(css).toMatch(/\.sf-qgem-settings \{[^}]*min-height: 44px;/)
  })
})

describe('the light tap: once per entry into ±3°', () => {
  it('the latch: once on entering, not again inside, armed after more than 8° away', () => {
    const l = createAlignLatch()
    expect(l.hit(10)).toBe(false)
    expect(l.hit(2.5)).toBe(true)
    expect(l.hit(0)).toBe(false)
    expect(l.hit(-2)).toBe(false)
    expect(l.hit(5)).toBe(false) // out of 3° but within 8°: still not armed
    expect(l.hit(1)).toBe(false)
    expect(l.hit(12)).toBe(false)
    expect(l.hit(-1)).toBe(true)
    expect(l.hit(null)).toBe(false)
  })
  it('the controller buzzes once while the phone stays on the qibla, and afresh on a new entry to the home', async () => {
    const f = fakeSource()
    const g = gemWith(f.source, { bearing: 100 })
    g.gem.setActive(true)
    await flush()
    for (let i = 0; i < 10; i++) f.send({ heading: 100 })
    expect(g.haptic).toHaveBeenCalledTimes(1)
    expect(g.last().aligned).toBe(true)
    g.gem.setActive(false)
    g.gem.setActive(true)
    await flush()
    f.send({ heading: 100 })
    expect(g.haptic).toHaveBeenCalledTimes(2)
  })
  it('the component gives the app\'s light tap (ImpactStyle.Light)', () => {
    expect(read('src/v2/home/sky/QiblaGem.tsx')).toMatch(/haptic: tapLight/)
  })
})

describe('quality: label, degrees, touch target, screen reader, reduced motion', () => {
  const c = read('src/v2/home/sky/QiblaGem.tsx')
  const css = read('src/v2/home/sky/qibla-gem.css')
  it('the «القبلة» label and the degrees from north on the gem', () => {
    expect(c).toMatch(/className="sf-qibla-label"[^>]*>\s*\{label\}/)
    expect(c).toMatch(/className="sf-qgem-deg"[^>]*>\s*\{deg\}°/)
  })
  it('a screen reader hears the label with the degrees and where to turn', () => {
    expect(c).toMatch(/aria-label=\{aria\}/)
    expect(GEM_TEXT_AR.aria).toMatch(/\{qibla\}.*\{deg\}.*\{state\}/)
    expect(GEM_TEXT_EN.aria).toMatch(/\{qibla\}.*\{deg\}.*\{state\}/)
  })
  it('touch target 44 px or more', () => {
    expect(css).toMatch(/\.sf-qgem-btn \{[^}]*min-width: 48px;[^}]*min-height: 44px;/)
  })
  it('reduced motion: the pointer jumps to its place, no turning animation or glow fade', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.sf-qgem-pointer,\s*\.sf-qgem-dial \{\s*transition: none;/)
  })
})
