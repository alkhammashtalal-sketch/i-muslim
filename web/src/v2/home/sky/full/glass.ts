// The drops on the glass in rain (add-on 0072-add220 §4): raindrop-fx 1.0.8 (npm, MIT, SardineFish; WebGL2; in
// docs/COMPONENTS.csv), never Codrops' RainEffect (its terms forbid redistributing it as it is). Loaded only when it
// rains on the full sky, from the app's own files.
// - Our loop, not the library's: one frame in two of the display at most (30 fps), and none while the sky is off the
//   screen or the app is in the background (`run(false)`); the simulation's step stays the library's own 0.03 s.
// - A tap or a swipe wipes the glass: the drops under the finger go.
// - The app's CSP has no blob: for images, and the library reads its drop texture through a blob: URL. While it loads,
//   that one URL is given as a data: URL of the same bytes (nothing else is touched); after it, as before.
// - No WebGL2 (an old Android web view), or any failure: null, and the still frame stays.
type Fx = {
  options: Record<string, unknown>
  renderer: { loadAssets(): Promise<void>; render(drops: unknown[], t: { dt: number; total: number }): void }
  simulator: { update(t: { dt: number; total: number }): void; raindrops: { pos: { x: number; y: number }; size: { x: number; y: number }; destroied: boolean }[] }
  resize(w: number, h: number): void
}
export type Glass = { run(on: boolean): void; wipe(x: number, y: number): void; destroy(): void }

export function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas')
    const ok = !!c.getContext('webgl2')
    return ok
  } catch {
    return false
  }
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

/** The glass over `canvas` (its CSS size W×H), the rain sky `background` seen through it. */
export async function startGlass(canvas: HTMLCanvasElement, background: HTMLCanvasElement, W: number, H: number): Promise<Glass | null> {
  if (!hasWebGL2()) return null
  try {
    const mod = (await import('raindrop-fx')) as unknown as { default?: new (o: object) => Fx }
    const RaindropFX = (mod.default ?? mod) as unknown as new (o: object) => Fx
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const s = dpr
    const fx = new RaindropFX({
      canvas,
      background,
      // fewer and smaller than the demo: a few dozen drops on a phone's glass, a soft mist, the sky behind still read
      spawnInterval: [0.12, 0.24],
      spawnSize: [30 * s, 60 * s],
      spawnLimit: 320,
      dropletsPerSeconds: 300,
      dropletSize: [8 * s, 16 * s],
      backgroundBlurSteps: 3,
      mist: true,
      mistBlurStep: 4,
      mistTime: 14,
      mistColor: [0.16, 0.18, 0.22, 0.35],
      raindropSpecularLight: [0.55, 0.58, 0.62],
      raindropSpecularShininess: 128,
      raindropDiffuseLight: [0.32, 0.32, 0.34],
      raindropLightBump: 1.2,
      evaporate: 10,
    })
    await withDataUrls(() => fx.renderer.loadAssets())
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
        on = next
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
        const gl = canvas.getContext('webgl2')
        gl?.getExtension('WEBGL_lose_context')?.loseContext()
      },
    }
  } catch (e) {
    console.warn('[sky] glass', e)
    return null
  }
}
