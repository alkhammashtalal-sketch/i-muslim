// The drops on the glass in rain, after the soak of add-on 0072-add252 §1 (§2: fixed at the root, the design as it is).
// raindrop-fx 1.0.8 draws through zogra-renderer, which keeps the FIRST renderer's WebGL context as the page's global
// one and builds every later texture, mesh and buffer on it. The glass used to be made anew at each start and its
// context let go at each stop, so from the second start on it threw («Failed to create vertex buffer», seen in the iOS
// simulator) and never showed again, and each start left a WebGL2 context behind (62 in one 45-minute run). Now one
// glass lives for the app's life (web/src/v2/home/sky/full/glass.ts): made once, placed in the sky at each start and
// taken out at each stop, its textures shrunk to 16 × 16 between the two; the WebGL2 probe is asked once.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
// the library as glass.ts resolves it (web's own node_modules), so the stand-in below replaces that very module
const RAINDROP = fs.realpathSync(createRequire(path.join(ROOT, 'web/package.json')).resolve('raindrop-fx'))

/** A canvas of the fake page: its WebGL2 context counts its own losses. */
type FakeCanvas = { className: string; width: number; height: number; style: Record<string, string>; parent: FakeHost | null; classList: { add(c: string): void; remove(c: string): void; has(c: string): boolean }; remove(): void; getContext(t: string): unknown; lost: number }
type FakeHost = { children: FakeCanvas[]; appendChild(c: FakeCanvas): void }

let canvases: FakeCanvas[] = []
let made: { opts: Record<string, unknown>; resize: number[][]; backgrounds: unknown[]; loads: number; renders: number }[] = []
let frames: ((t: number) => void)[] = []

function fakeCanvas(): FakeCanvas {
  const cls = new Set<string>()
  const c: FakeCanvas = {
    className: '',
    width: 300,
    height: 150,
    style: {},
    parent: null,
    lost: 0,
    classList: { add: (x) => void cls.add(x), remove: (x) => void cls.delete(x), has: (x) => cls.has(x) },
    remove() {
      if (c.parent) c.parent.children = c.parent.children.filter((x) => x !== c)
      c.parent = null
    },
    getContext: (t: string) => (t === 'webgl2' ? { getExtension: (n: string) => (n === 'WEBGL_lose_context' ? { loseContext: () => void c.lost++ } : null) } : null),
  }
  canvases.push(c)
  return c
}
const host = (): FakeHost => {
  const h: FakeHost = {
    children: [],
    appendChild(c) {
      c.remove()
      c.parent = h
      h.children.push(c)
    },
  }
  return h
}

beforeEach(() => {
  vi.resetModules()
  canvases = []
  made = []
  frames = []
  vi.stubGlobal('document', { createElement: () => fakeCanvas() })
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => (frames.push(f), frames.length))
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.doMock(RAINDROP, () => ({
    default: class {
      options: Record<string, unknown>
      renderer: { loadAssets(): Promise<void>; render(): void }
      simulator = { update() {}, raindrops: [{ pos: { x: 1, y: 1 }, size: { x: 1, y: 1 }, destroied: false }] }
      rec: (typeof made)[number]
      constructor(o: Record<string, unknown>) {
        this.options = o
        this.rec = { opts: o, resize: [], backgrounds: [], loads: 0, renders: 0 }
        made.push(this.rec)
        const rec = this.rec
        this.renderer = { loadAssets: async () => void rec.loads++, render: () => void rec.renders++ }
      }
      resize(w: number, h: number) {
        this.rec.resize.push([w, h])
      }
      async setBackground(b: unknown) {
        this.rec.backgrounds.push(b)
      }
    },
  }))
})
afterEach(() => {
  vi.doUnmock(RAINDROP)
  vi.unstubAllGlobals()
})

const load = () => import('../../web/src/v2/home/sky/full/glass')
const flush = () => frames.splice(0).forEach((f) => f(1000))

describe('one glass for the app’s life', () => {
  it('the WebGL2 probe is asked once, and its own context is let go at once', async () => {
    const g = await load()
    expect(g.hasWebGL2()).toBe(true)
    expect(g.hasWebGL2()).toBe(true)
    expect(canvases.length).toBe(1)
    expect(canvases[0].lost).toBe(1)
  })

  it('start, stop, start again, elsewhere: one effect, placed and taken out, fresh each time, never its context lost', async () => {
    const g = await load()
    const bg1 = { id: 'sky at noon' }, bg2 = { id: 'sky at asr' }
    const h1 = host()
    const a = (await g.startGlass(h1 as never, bg1 as never, 390, 400))!
    expect(a).not.toBeNull()
    expect(made.length).toBe(1)
    const canvas = h1.children[0]
    expect(canvas.className).toBe('sf-glass')
    expect([canvas.width, canvas.height]).toEqual([780, 800])
    expect(canvas.style).toEqual({ width: '390px', height: '400px' })
    expect(made[0].opts.background).toBe(bg1)
    expect(made[0].loads).toBe(1)
    flush()
    expect(canvas.classList.has('is-on')).toBe(true) // eased in the frame after it is placed
    a.run(true)
    flush()
    expect(made[0].renders).toBe(1)

    a.destroy()
    expect(h1.children.length).toBe(0)
    expect(canvas.classList.has('is-on')).toBe(false)
    expect(made[0].resize.at(-1)).toEqual([16, 16]) // the GPU's memory back (16 × 16: the blur's halvings stay above zero)
    expect(canvases.reduce((n, c) => n + (c === canvas ? c.lost : 0), 0)).toBe(0) // the context (and the library's global one) kept

    // the home again (a new mount: a new host), another hour's sky: the same effect, sized, its sky, its drops cleared
    const h2 = host()
    const b = (await g.startGlass(h2 as never, bg2 as never, 390, 410))!
    expect(b).not.toBeNull()
    expect(made.length).toBe(1)
    expect(h2.children).toEqual([canvas])
    expect(made[0].resize.at(-1)).toEqual([780, 820])
    expect(made[0].backgrounds).toEqual([bg2])
    flush()
    expect(canvas.classList.has('is-on')).toBe(true)
    b.run(true)
    flush()
    expect(made[0].renders).toBe(2)
    b.destroy()
  })

  it('a stop from an earlier start leaves the later one alone', async () => {
    const g = await load()
    const h1 = host(), h2 = host()
    const a = (await g.startGlass(h1 as never, {} as never, 390, 400))!
    const b = (await g.startGlass(h2 as never, {} as never, 390, 400))!
    a.destroy()
    expect(h2.children.length).toBe(1)
    frames.length = 0
    a.run(true)
    expect(frames.length).toBe(0) // the earlier glass does not draw any more
    b.destroy()
    expect(h2.children.length).toBe(0)
  })
})

describe('the sky gives the glass a place, not a canvas', () => {
  it('SkyFull: an empty host among the layers; the CSS adds no box, so the canvas sits where it did', () => {
    const sky = read('web/src/v2/home/sky/full/SkyFull.tsx')
    expect(sky).toMatch(/const glassEl = useRef<HTMLDivElement>\(null\)/)
    expect(sky).toMatch(/<canvas ref=\{near\} className="sf-near" \/>[\s\S]{0,200}\{wet && <div ref=\{glassEl\} className="sf-glass-host" \/>\}\s*\{wet && <canvas ref=\{rainFar\}/)
    expect(sky).not.toMatch(/<canvas ref=\{glassEl\}/)
    const css = read('web/src/v2/home/sky/full/sky-full.css')
    expect(css).toMatch(/\.sf-glass-host \{\s*display: contents;\s*\}/)
    expect(css).toMatch(/\.sf-glass \{\s*opacity: 0;\s*transition: opacity 200ms ease-out;\s*\}/)
  })
  it('glass.ts never lets the glass’s own context go', () => {
    const glass = read('web/src/v2/home/sky/full/glass.ts')
    // the probe's context only
    expect(glass.match(/loseContext\(\)/g)?.length).toBe(1)
    expect(glass).toMatch(/gl\?\.getExtension\('WEBGL_lose_context'\)\?\.loseContext\(\)/)
    expect(glass).toMatch(/one \?\?= makeOne\(/)
    expect(glass).toMatch(/const SHRUNK = 16/)
    expect(glass).toMatch(/fx\.resize\(SHRUNK, SHRUNK\)/)
  })
})
