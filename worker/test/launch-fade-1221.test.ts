// The pale frame between the launch screen and the page (21 Dec, relay/w1/0072-review-queue/launch-fade-1221): on iOS
// @capacitor/splash-screen's own limit (launchShowDuration, counted from the app's start) always goes in a 200 ms fade,
// and on a slow first launch it went before the page had drawn: the painting faded into the page's bare paper. Now the
// same launch screen stands under the splash's from the start (AppViewController.swift launchCover) and goes, at once,
// when the page lets the launch screen go (native/launch.ts sets window.__muslimLaunched), or after 8 s at the most.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

vi.mock('@capacitor/splash-screen', () => ({ SplashScreen: { hide: async () => undefined } }))
vi.mock('../../web/src/native/platform', () => ({ isNative: () => true, isAndroid: () => false }))

describe('launch.ts: the page says it let the launch screen go, once', () => {
  const g = globalThis as Record<string, unknown>
  beforeEach(() => {
    vi.useFakeTimers()
    g.window = g
    vi.resetModules()
  })
  afterEach(() => {
    vi.useRealTimers()
    delete g.__muslimLaunched
    delete g.window
  })
  it('launchReady: the mark for the native cover, set as it lets the splash go', async () => {
    const m = await import('../../web/src/native/launch')
    expect(g.__muslimLaunched).toBeUndefined()
    m.launchReady()
    expect(g.__muslimLaunched).toBe(true)
  })
  it('the fixed limit marks it too, whatever else waits (0072-add29 §4)', async () => {
    const m = await import('../../web/src/native/launch')
    vi.advanceTimersByTime(m.LAUNCH_LIMIT_MS - 1)
    expect(g.__muslimLaunched).toBeUndefined()
    vi.advanceTimersByTime(1)
    expect(g.__muslimLaunched).toBe(true)
  })
})

describe('AppViewController: the launch screen under the splash’s from the start, gone when the page lets it go', () => {
  const s = read('web/ios/App/App/AppViewController.swift')
  const body = (name: string) => {
    const i = s.indexOf(`func ${name}(`)
    expect(i).toBeGreaterThan(0)
    return s.slice(i, s.indexOf('\n    }\n', i))
  }
  it('capacitorDidLoad puts it up, before the plugins load their own', () => {
    const load = body('capacitorDidLoad')
    expect(load).toMatch(/launchCover\(\)/)
    expect(load.indexOf('launchCover()')).toBeLessThan(load.indexOf('registerPluginInstance'))
    expect(body('launchCover')).toMatch(/showCover\(\)\n\s+waitForLaunch\(since: Date\(\)\)/)
  })
  it('pinned to the web view’s edges (no size yet at the launch), touches held while it shows', () => {
    const show = body('showCover')
    expect(show).toMatch(/translatesAutoresizingMaskIntoConstraints = false/)
    for (const a of ['top', 'bottom', 'leading', 'trailing']) expect(show).toContain(`launch.${a}Anchor.constraint(equalTo: host.${a}Anchor)`)
    expect(show).toMatch(/isUserInteractionEnabled = true/)
  })
  it('waits for the page’s mark (or pageCoverMax), and yields to the net once a process has ended', () => {
    const wait = body('waitForLaunch')
    expect(wait).toMatch(/window\.__muslimLaunched === true/)
    expect(wait).toMatch(/self\.pageEnded == 0/)
    expect(wait).toMatch(/AppViewController\.pageCoverMax/)
    expect(wait).toMatch(/hideCover\(fade: !launched\)/)
    expect(s).toMatch(/pageCoverMax = 8\.0/)
  })
  it('goes at once once the page let the splash go; else the net’s 200 ms, none with Reduce Motion', () => {
    const h = body('hideCover')
    expect(h).toMatch(/guard fade else \{ return launch\.removeFromSuperview\(\) \}/)
    expect(h).toMatch(/isReduceMotionEnabled/)
    expect(h).toMatch(/withDuration: still \? 0 : 0\.2/)
  })
  it('the page sets the mark before it hides the splash, and the splash still hides with no fade', () => {
    const l = read('web/src/native/launch.ts')
    expect(l.indexOf('__muslimLaunched = true')).toBeGreaterThan(0)
    expect(l.indexOf('__muslimLaunched = true')).toBeLessThan(l.indexOf('SplashScreen.hide({ fadeOutDuration: 0 })'))
    expect(read('web/capacitor.config.ts')).toMatch(/SplashScreen: \{ launchShowDuration: 4000, launchAutoHide: true, showSpinner: false \}/)
  })
})
