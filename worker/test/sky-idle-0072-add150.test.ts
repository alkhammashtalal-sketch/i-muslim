// «سماء» at rest after 30 s without a touch (add-on 0072-add150 §2): the clock's logic (web/src/v2/home/sky/idle.ts),
// its wiring in SkyTop.tsx and the CSS that pauses the motions in place. The page itself (paused after 30 s on the
// page's clock, back on a touch and a scroll) is web/e2e/sky-idle-0072-add150.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { IDLE_MS, WAKE_EVENTS, idleClock, watchIdle } = await import('../../web/src/v2/home/sky/idle')

/** A hand-turned clock: `run(ms)` moves time on and fires what is due. */
function fakeTimers() {
  let now = 0
  let next = 1
  const due = new Map<number, { at: number; f: () => void }>()
  return {
    timers: {
      set: (f: () => void, ms: number) => {
        const id = next++
        due.set(id, { at: now + ms, f })
        return id
      },
      clear: (id: unknown) => void due.delete(id as number),
    },
    run(ms: number) {
      const end = now + ms
      for (;;) {
        const first = [...due.entries()].filter(([, d]) => d.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!first) break
        due.delete(first[0])
        now = first[1].at
        first[1].f()
      }
      now = end
    },
    pending: () => due.size,
  }
}

describe('the rest clock', () => {
  it('30 s, the same on every device', () => {
    expect(IDLE_MS).toBe(30_000)
  })
  it('rests 30 s after it starts with no sign, and not a moment before', () => {
    const t = fakeTimers()
    const told: boolean[] = []
    const c = idleClock((r) => told.push(r), IDLE_MS, t.timers)
    t.run(29_999)
    expect(told).toEqual([])
    expect(c.resting).toBe(false)
    t.run(1)
    expect(told).toEqual([true])
    expect(c.resting).toBe(true)
    // nothing more while it rests: no timer left running
    t.run(600_000)
    expect(told).toEqual([true])
    expect(t.pending()).toBe(0)
  })
  it('each sign counts the 30 s again', () => {
    const t = fakeTimers()
    const told: boolean[] = []
    const c = idleClock((r) => told.push(r), IDLE_MS, t.timers)
    for (let i = 0; i < 5; i++) {
      t.run(20_000)
      c.poke()
    }
    expect(told).toEqual([])
    t.run(29_000)
    expect(told).toEqual([])
    t.run(1_000)
    expect(told).toEqual([true])
    // one timer at a time, however many signs
    expect(t.pending()).toBe(0)
  })
  it('a sign wakes a resting sky at once, told once, and the 30 s count again from it', () => {
    const t = fakeTimers()
    const told: boolean[] = []
    const c = idleClock((r) => told.push(r), IDLE_MS, t.timers)
    t.run(IDLE_MS)
    c.poke()
    c.poke()
    c.poke()
    expect(told).toEqual([true, false])
    expect(t.pending()).toBe(1)
    t.run(IDLE_MS - 1)
    expect(told).toEqual([true, false])
    t.run(1)
    expect(told).toEqual([true, false, true])
  })
  it('stopped, it tells nothing more and leaves no timer', () => {
    const t = fakeTimers()
    const told: boolean[] = []
    const c = idleClock((r) => told.push(r), IDLE_MS, t.timers)
    c.stop()
    expect(t.pending()).toBe(0)
    c.poke()
    t.run(IDLE_MS * 3)
    expect(told).toEqual([])
  })
})

describe('the clock on the page', () => {
  /** A document's listeners, kept by name. */
  function fakeDoc() {
    const on = new Map<string, Set<EventListener>>()
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: vi.fn((type: string, f: EventListener) => {
        if (!on.has(type)) on.set(type, new Set())
        on.get(type)!.add(f)
      }),
      removeEventListener: vi.fn((type: string, f: EventListener) => void on.get(type)?.delete(f)),
      fire: (type: string) => on.get(type)?.forEach((f) => f(new Event(type))),
      count: () => [...on.values()].reduce((n, s) => n + s.size, 0),
    }
    return doc
  }
  it('a touch, a key, a wheel and a scroll wake it, heard in the capture phase and passive', () => {
    expect([...WAKE_EVENTS].sort()).toEqual(['keydown', 'pointerdown', 'scroll', 'touchstart', 'wheel'])
    for (const type of WAKE_EVENTS) {
      const t = fakeTimers()
      const d = fakeDoc()
      const told: boolean[] = []
      watchIdle((r) => told.push(r), d as unknown as Document, IDLE_MS, t.timers)
      expect(d.addEventListener).toHaveBeenCalledWith(type, expect.any(Function), { capture: true, passive: true })
      t.run(IDLE_MS)
      d.fire(type)
      expect(told, type).toEqual([true, false])
    }
  })
  it('the app coming back wakes it: the page shown again, or Capacitor\'s resume; a page hidden does not', () => {
    const t = fakeTimers()
    const d = fakeDoc()
    const told: boolean[] = []
    watchIdle((r) => told.push(r), d as unknown as Document, IDLE_MS, t.timers)
    t.run(IDLE_MS)
    d.visibilityState = 'hidden'
    d.fire('visibilitychange')
    expect(told).toEqual([true])
    d.visibilityState = 'visible'
    d.fire('visibilitychange')
    expect(told).toEqual([true, false])
    t.run(IDLE_MS)
    d.fire('resume')
    expect(told).toEqual([true, false, true, false])
  })
  it('the clean-up takes every listener away and stops the clock', () => {
    const t = fakeTimers()
    const d = fakeDoc()
    const told: boolean[] = []
    const off = watchIdle((r) => told.push(r), d as unknown as Document, IDLE_MS, t.timers)
    expect(d.count()).toBe(WAKE_EVENTS.length + 2)
    off()
    expect(d.count()).toBe(0)
    expect(t.pending()).toBe(0)
    t.run(IDLE_MS * 2)
    expect(told).toEqual([])
  })
})

describe('the wiring', () => {
  it('SkyTop marks the sky data-idle while it rests, and takes the mark away on its way out', () => {
    const top = read('web/src/v2/home/sky/SkyTop.tsx')
    expect(top).toContain("import { watchIdle } from './idle'")
    expect(top).toMatch(/const stop = watchIdle\(\(rest\) => \{\n\s+if \(rest\) el\.dataset\.idle = '1'\n\s+else delete el\.dataset\.idle\n\s+\}\)/)
    expect(top).toMatch(/stop\(\)\n\s+delete el\.dataset\.idle/)
  })
  it('the CSS pauses the four motions in place (paused, not none: no jump on either side)', () => {
    const css = read('web/src/v2/home/sky/sky-top.css')
    for (const layer of ['sky-far', 'sky-near', 'sky-twinkle', 'sky-rain']) expect(css).toContain(`.sky-top[data-idle] .${layer}`)
    const rule = css.match(/\.sky-top\[data-off\] \.sky-far,[\s\S]*?\{([^}]*)\}/)![1]
    expect(rule.trim()).toBe('animation-play-state: paused;')
  })
  it('reduced motion is as it was: a still scene, its rules untouched', () => {
    const css = read('web/src/v2/home/sky/sky-top.css')
    expect(css).toMatch(/\.sky-top\.is-still \.sky-far,\n\.sky-top\.is-still \.sky-near,\n\.sky-top\.is-still \.sky-twinkle \{\n {2}animation: none;\n\}/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n {2}\.sky-far,\n {2}\.sky-near,/)
  })
})
