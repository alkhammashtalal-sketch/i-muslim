// The home's measure and the keyboard (web/src/v2/home/mihrab/foot.ts restHeight, notWhileTyping; review-ink-1226.md, the fourth and
// fifth readings): on a window of its own, the paths no browser check can walk (Android's Back, the iPhone that tells the visual
// viewport alone, two fingers in Safari).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class El extends EventTarget {}
class Field extends El {
  type = 'text'
}
let win: EventTarget & { innerWidth: number; innerHeight: number; visualViewport: EventTarget & { scale: number }; setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout }
let doc: { activeElement: unknown }
let page: EventTarget & { contains: (e: unknown) => boolean }
const field = new Field()
const sheet = new Field()

let foot: typeof import('../../web/src/v2/home/mihrab/foot')
beforeEach(async () => {
  vi.useFakeTimers()
  win = Object.assign(new EventTarget(), { innerWidth: 411, innerHeight: 914, visualViewport: Object.assign(new EventTarget(), { scale: 1 }), setTimeout, clearTimeout })
  doc = { activeElement: null }
  page = Object.assign(new EventTarget(), { contains: (e: unknown) => e === field })
  for (const [k, v] of Object.entries({ window: win, document: doc, HTMLElement: El, HTMLInputElement: Field, HTMLTextAreaElement: class {} })) vi.stubGlobal(k, v)
  vi.resetModules()
  foot = await import('../../web/src/v2/home/mihrab/foot')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** The page measured, and at what height each time. */
function start() {
  const at: number[] = []
  const [again, end] = foot.notWhileTyping(page as never, () => void at.push(foot.restHeight()))
  const height = (h: number, tell: 'window' | 'viewport' | 'none' = 'window') => {
    win.innerHeight = h
    if (tell === 'window') again()
    if (tell !== 'none') win.visualViewport.dispatchEvent(new Event('resize'))
  }
  const focus = (e: unknown) => {
    doc.activeElement = e
    if (!e) page.dispatchEvent(new Event('focusout'))
  }
  return { at, again, end, height, focus }
}

describe('the home is not measured under a keyboard, and never stays unmeasured', () => {
  it('typing: held through the minutes, however the height comes; once the keyboard is down, once', () => {
    const p = start()
    p.focus(field)
    for (const h of [880, 830, 700, 578]) p.height(h)
    for (let i = 0; i < 3; i++) p.again()
    expect(p.at).toEqual([])
    expect(foot.restHeight()).toBe(914)
    p.height(914)
    expect(p.at.length).toBeGreaterThan(0)
    expect(new Set(p.at)).toEqual(new Set([914]))
  })
  it('Android’s Back: the field keeps its focus, and each minute measures again', () => {
    const p = start()
    p.focus(field)
    p.height(578)
    p.height(914)
    const n = p.at.length
    for (let i = 0; i < 5; i++) p.again()
    expect(p.at.length).toBe(n + 5)
  })
  it('the iPhone: the end of the keyboard told to the visual viewport alone, or to nobody', () => {
    for (const tell of ['viewport', 'none'] as const) {
      const p = start()
      p.focus(field)
      p.height(578, 'viewport')
      p.again()
      expect(p.at, tell).toEqual([])
      p.focus(null)
      p.height(914, tell)
      vi.advanceTimersByTime(600)
      expect(p.at.at(-1), tell).toBe(914)
      p.end()
    }
  })
  it('a city typed in a sheet over the home: laid for the whole window, and again if the window was short when the sheet closed', () => {
    const p = start()
    p.focus(sheet)
    p.height(578)
    expect(new Set(p.at.length ? p.at : [914])).toEqual(new Set([914]))
    doc.activeElement = null
    p.again()
    p.height(914, 'viewport')
    expect(p.at.at(-1)).toBe(914)
  })
  it('the phone turned: measured at once', () => {
    const p = start()
    p.focus(field)
    win.innerWidth = 914
    p.height(411)
    expect(p.at.at(-1)).toBe(411)
  })
  it('two fingers in Safari: the page’s own height, and nothing measured at each step', () => {
    const p = start()
    for (const [scale, h] of [[1.2, 760], [1.8, 508], [2.4, 381]]) {
      win.visualViewport.scale = scale
      p.height(h, 'viewport')
      expect(foot.restHeight()).toBe(914)
    }
    expect(p.at).toEqual([])
    win.visualViewport.scale = 1
    p.height(914, 'viewport')
    expect(foot.restHeight()).toBe(914)
  })
  it('ended: nothing is heard any more', () => {
    const p = start()
    p.end()
    p.height(578, 'viewport')
    p.focus(null)
    vi.advanceTimersByTime(600)
    expect(p.at).toEqual([])
  })
})
