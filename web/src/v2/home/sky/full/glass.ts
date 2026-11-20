// The drops on the glass in rain (add-on 0072-add220 §4): raindrop-fx 1.0.8 (npm, MIT, SardineFish; WebGL2; in
// docs/COMPONENTS.csv), never Codrops' RainEffect (its terms forbid redistributing it as it is). Loaded only when it
// rains on the full sky, from the app's own files.
// - Our loop, not the library's: one frame in two of the display at most (30 fps), and none while the sky is off the
//   screen or the app is in the background (`run(false)`); the simulation's step stays the library's own 0.03 s.
// - A tap or a swipe wipes the glass: the drops under the finger go.
// - The app's CSP has no blob: for images, and the library reads its drop texture through a blob: URL. While it loads,
//   that one URL is turned into a data: URL on its way to the image (and nothing else is touched); after it, as before.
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

/** Runs `load` with blob: image URLs read as data: URLs (the CSP's img-src is 'self' data:). */
async function withDataUrls<T>(load: () => Promise<T>): Promise<T> {
  const realCreate = URL.createObjectURL
  const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!
  const blobs = new Map<string, Blob>()
  let n = 0
  URL.createObjectURL = (o: Blob | MediaSource) => {
    if (!(o instanceof Blob)) return realCreate.call(URL, o)
    const key = `about:blank#glass-${n++}`
    blobs.set(key, o)
    return key
  }
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    enumerable: desc.enumerable,
    get(this: HTMLImageElement) {
      return desc.get!.call(this)
    },
    set(this: HTMLImageElement, v: string) {
      const b = blobs.get(v)
      if (!b) return desc.set!.call(this, v)
      const fr = new FileReader()
      fr.onload = () => desc.set!.call(this, String(fr.result))
      fr.onerror = () => desc.set!.call(this, v)
      fr.readAsDataURL(b)
    },
  })
  try {
    return await load()
  } finally {
    URL.createObjectURL = realCreate
    Object.defineProperty(HTMLImageElement.prototype, 'src', desc)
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
      spawnInterval: [0.25, 0.4],
      spawnSize: [26 * s, 52 * s],
      spawnLimit: 260,
      dropletsPerSeconds: 260,
      dropletSize: [6 * s, 14 * s],
      backgroundBlurSteps: 2,
      mist: true,
      mistBlurStep: 3,
      mistTime: 18,
      mistColor: [0.05, 0.06, 0.08, 0.6],
      evaporate: 12,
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
