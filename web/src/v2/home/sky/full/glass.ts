// The drops on the glass in rain (add-on 0072-add220 §4): raindrop-fx 1.0.8 (npm, MIT, SardineFish; WebGL2; in
// docs/COMPONENTS.csv), never Codrops' RainEffect (its terms forbid redistributing it as it is). Loaded only when it
// rains on the full sky, from the app's own files.
// - Our loop, not the library's: one frame in two of the display at most (30 fps), and none while the sky is off the
//   screen or the app is in the background (`run(false)`); the simulation's step stays the library's own 0.03 s.
// - A tap or a swipe wipes the glass: the drops under the finger go.
// - The app's CSP has no blob: for images, and the library reads its drop texture through a blob: URL. While it loads,
//   that one URL is given as a data: URL of the same bytes (nothing else is touched); after it, as before.
// - No WebGL2 (an old Android web view), or any failure: null, and the still frame stays.
// - One glass for the app's life (add-on 0072-add252 §2, found by the soak of §1). raindrop-fx draws through
//   zogra-renderer, which takes the first renderer's WebGL context as the page's global one and builds every later
//   texture, mesh and buffer on it. The glass used to be made anew at each start and its context let go at each stop
//   (loseContext): from the second start on, the new glass built on that lost context, threw («Failed to create vertex
//   buffer») and never showed, and each try left a WebGL2 context behind. So the glass is made once, on a canvas of
//   its own that each start places in the sky (`host`) and each stop takes out; a stop also shrinks its textures to
//   16 × 16 pixels (the GPU's memory goes back), a start sizes them again, gives it the sky as drawn now and clears the
//   drops: the glass of each start is as before, fresh, over the sky of that moment.
type Fx = {
  options: Record<string, unknown>
  renderer: { loadAssets(): Promise<void>; render(drops: unknown[], t: { dt: number; total: number }): void }
  simulator: { update(t: { dt: number; total: number }): void; raindrops: { pos: { x: number; y: number }; size: { x: number; y: number }; destroied: boolean }[] }
  resize(w: number, h: number): void
  setBackground(background: HTMLCanvasElement): Promise<void>
}
export type Glass = { run(on: boolean): void; wipe(x: number, y: number): void; destroy(): void }

let webgl2: boolean | null = null
/** Whether the web view has WebGL2: asked once, and the asking canvas's context let go at once (a page keeps only a few
 *  live WebGL contexts, and a probe at each start piled them up). */
export function hasWebGL2(): boolean {
  if (webgl2 !== null) return webgl2
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2')
    webgl2 = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webgl2 = false
  }
  return webgl2
}

/** Runs `load` with blob: image URLs given as data: URLs (the CSP's img-src is 'self' data:). The library makes its
 *  drop texture's Blob from bytes it carries and hands its URL to an image at once, so the URL must be ready at once:
 *  the Blobs made meanwhile keep their bytes, and their URL is those bytes as a data: URL, written synchronously. */
async function withDataUrls<T>(load: () => Promise<T>): Promise<T> {
  const RealBlob = globalThis.Blob
  const realCreate = URL.createObjectURL
  const parts = new WeakMap<Blob, { bytes: Uint8Array; type: string }>()
  class KeptBlob extends RealBlob {
    constructor(p?: BlobPart[], o?: BlobPropertyBag) {
      super(p, o)
      const one = p && p.length === 1 ? p[0] : null
      const bytes = one instanceof Uint8Array ? one : one instanceof ArrayBuffer ? new Uint8Array(one) : null
      if (bytes) parts.set(this, { bytes, type: o?.type || 'image/png' })
    }
  }
  globalThis.Blob = KeptBlob as typeof Blob
  URL.createObjectURL = (o: Blob | MediaSource) => {
    const k = o instanceof RealBlob ? parts.get(o) : undefined
    if (!k) return realCreate.call(URL, o)
    let bin = ''
    for (let i = 0; i < k.bytes.length; i += 0x8000) bin += String.fromCharCode(...k.bytes.subarray(i, i + 0x8000))
    return `data:${k.type};base64,${btoa(bin)}`
  }
  try {
    return await load()
  } finally {
    globalThis.Blob = RealBlob
    URL.createObjectURL = realCreate
  }
}

/** The glass's size between a stop and the next start, in device pixels. */
const SHRUNK = 16
/** The one glass: its canvas, the library's effect and the size it is drawn at (device pixels). */
type One = { canvas: HTMLCanvasElement; fx: Fx; w: number; h: number }
let one: Promise<One | null> | null = null
/** The start that holds the glass now: a stop from an earlier start leaves it alone. */
let holder: object | null = null

async function makeOne(background: HTMLCanvasElement, w: number, h: number, dpr: number): Promise<One | null> {
  try {
    const mod = (await import('raindrop-fx')) as unknown as { default?: new (o: object) => Fx }
    const RaindropFX = (mod.default ?? mod) as unknown as new (o: object) => Fx
    const canvas = document.createElement('canvas')
    canvas.className = 'sf-glass'
    canvas.width = w
    canvas.height = h
    const s = dpr
    const fx = new RaindropFX({
      canvas,
      background,
      // Tuned to the Rain board (add-on 0072-add229 §1.2; relay/w1/home-design/Rain.dc.html, shots/shot-Rain.png and
      // tools/rain.py), compared on screenshots of the native build at 390 px:
      // - beads, not smears: no mist (the board's glass is the blurred sky itself, and the mist's cleared paths read as
      //   dark bands), little spread on landing or sliding, so the drops stay round;
      // - the small beads about 3–5 px across and as dense as the board's, lit from the upper left (a light body and a
      //   highlight, as its beads), the refraction kept small (the sky behind is one soft grey);
      // - a few large drops at a time (the board's sixteen), slow to slip, leaving a line of small beads 5–8 px apart
      //   above them as they slide, as the board's trails.
      spawnInterval: [0.25, 0.6],
      spawnSize: [34 * s, 50 * s],
      spawnLimit: 90,
      slipRate: 0.1,
      initialSpread: 0.15,
      velocitySpread: 0.15,
      trailDistance: [5 * s, 8 * s],
      trailDropSize: [0.25, 0.4],
      dropletsPerSeconds: 120,
      dropletSize: [7 * s, 13 * s],
      backgroundBlurSteps: 3,
      mist: false,
      refractBase: 0.15,
      refractScale: 0.25,
      raindropShadowOffset: 0.6,
      raindropSpecularLight: [1, 1, 1],
      raindropSpecularShininess: 32,
      raindropDiffuseLight: [0.5, 0.5, 0.53],
      raindropLightBump: 0.5,
      evaporate: 4,
    })
    await withDataUrls(() => fx.renderer.loadAssets())
    return { canvas, fx, w, h }
  } catch (e) {
    console.warn('[sky] glass', e)
    return null
  }
}

/** The glass in `host` (an empty element in the sky, between the clouds and the streaks), its CSS size W×H, the rain
 *  sky `background` seen through it. */
export async function startGlass(host: HTMLElement, background: HTMLCanvasElement, W: number, H: number): Promise<Glass | null> {
  if (!hasWebGL2()) return null
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.round(W * dpr), h = Math.round(H * dpr)
  const first = !one
  one ??= makeOne(background, w, h, dpr)
  const g = await one
  if (!g) {
    one = null // tried again at the next start
    return null
  }
  const me = {}
  holder = me
  const { canvas, fx } = g
  try {
    if (!first) {
      fx.resize(w, h) // a stop shrank it
      g.w = w
      g.h = h
      await fx.setBackground(background)
      // a fresh glass, as each start had: the drops of the last rain go
      for (const d of fx.simulator.raindrops) d.destroied = true
    }
  } catch (e) {
    console.warn('[sky] glass', e)
    return null
  }
  if (holder !== me) return null
  canvas.style.width = `${W}px`
  canvas.style.height = `${H}px`
  host.appendChild(canvas)
  // shown the next frame, so its opacity eases in (sky-full.css .sf-glass.is-on, 200 ms) as before
  requestAnimationFrame(() => holder === me && canvas.classList.add('is-on'))
  let on = false, raf = 0, last = 0, total = 0
  const frame = (t: number) => {
    raf = 0
    if (!on) return
    // 30 fps at most: a frame is drawn when 33 ms have passed since the last one
    if (t - last >= 33) {
      last = t
      total += 0.03
      const time = { dt: 0.03, total }
      fx.simulator.update(time)
      fx.renderer.render(fx.simulator.raindrops, time)
    }
    raf = requestAnimationFrame(frame)
  }
  return {
    run(next) {
      on = next && holder === me
      if (on && !raf) raf = requestAnimationFrame(frame)
      if (!on && raf) (cancelAnimationFrame(raf), (raf = 0))
    },
    wipe(x, y) {
      // the simulation's units are the canvas's pixels, y up from the foot (its viewport's own)
      const px = x * dpr, py = (H - y) * dpr, r = 34 * dpr
      for (const d of fx.simulator.raindrops) if (Math.hypot(d.pos.x - px, d.pos.y - py) < r + d.size.x / 2) d.destroied = true
    },
    destroy() {
      on = false
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      if (holder !== me) return
      holder = null
      canvas.classList.remove('is-on')
      canvas.remove()
      // its textures and drawing buffer down to 16 × 16 until the next start (the blur's three halvings stay above zero,
      // so WebGL has nothing to refuse): the GPU's memory goes back, the context (and the library's global one) stays
      try {
        fx.resize(SHRUNK, SHRUNK)
        g.w = g.h = SHRUNK
      } catch {
        // a lost context (the system's): the next start fails and the still frame stays, as without WebGL2
      }
    },
  }
}
