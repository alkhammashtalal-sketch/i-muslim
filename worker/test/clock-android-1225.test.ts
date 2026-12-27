// The Android app's clock after the phone is turned, or its dark theme comes on at sunset with the app open (the review of 25
// December 2026). At every change of the configuration two of Capacitor's plugins put the status bar's icons back, each to the
// last style it was told: StatusBar (StatusBarPlugin.java), then SystemBars (SystemBars.java handleOnConfigurationChanged),
// whose word stays; the app told that one the navigation bar's alone, so its word for the clock was the theme's at the launch.
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Style = 'DARK' | 'LIGHT'
const phone = vi.hoisted(() => ({
  /** what each plugin was last told for the clock, and what the window has */
  statusBar: 'LIGHT' as Style,
  systemBars: { StatusBar: 'LIGHT', NavigationBar: 'LIGHT' } as Record<string, Style>,
  clock: 'LIGHT' as Style,
  calls: [] as string[],
  /** a busy phone: its answer to a style, waited for */
  answers: null as Promise<void> | null,
}))
vi.mock('../../web/src/native/platform', () => ({ platform: () => 'android', isNative: () => true, isAndroid: () => true }))
vi.mock('../../web/node_modules/@capacitor/status-bar/dist/plugin.cjs.js', () => ({
  Style: { Dark: 'DARK', Light: 'LIGHT' },
  Animation: { None: 'NONE' },
  StatusBar: { setStyle: async (o: { style: Style }) => void (phone.clock = phone.statusBar = o.style) },
}))
vi.mock('../../web/node_modules/@capacitor/core/dist/index.cjs.js', () => ({
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' },
  SystemBarType: { StatusBar: 'StatusBar', NavigationBar: 'NavigationBar' },
  SystemBars: {
    setStyle: async (o: { style: Style; bar: string }) => {
      phone.calls.push(o.bar)
      phone.systemBars[o.bar] = o.style
      if (o.bar === 'StatusBar') phone.clock = o.style
      await phone.answers
    },
  },
  registerPlugin: () => ({ setBehind: async () => void phone.calls.push('setBehind') }),
}))

/** Until the plugins have been told the page's word (android/bars.ts is read at the first), its last part the two colours. */
const said = () => vi.waitFor(() => expect(phone.calls.at(-1)).toBe('setBehind'), { timeout: 5000 })
/** Until they have been told nothing new for a while. */
const settled = async () => {
  for (let still = 0, n = -1; still < 4; still = phone.calls.length === n ? still + 1 : 0) {
    n = phone.calls.length
    await new Promise((r) => setTimeout(r, 10))
  }
}
/** The phone turned, split, or its theme changed: both plugins' handlers, in Bridge.java's order. */
const changed = () => {
  phone.clock = phone.statusBar
  phone.clock = phone.systemBars.StatusBar
}

describe('Android: a change of the phone’s configuration with the app open', () => {
  let clockOver: typeof import('../../web/src/native/status-bar').clockOver
  beforeEach(async () => {
    vi.resetModules()
    phone.calls.length = 0
    ;({ clockOver } = await import('../../web/src/native/status-bar'))
  })
  it.each([
    ['the home’s lapis, the phone light at the launch', 'night', 'LIGHT', 'DARK'],
    ['a page of paper, the phone dark at the launch', 'paper', 'DARK', 'LIGHT'],
  ] as const)('%s: the clock stays as the page has it', async (_n, ground, launch, reads) => {
    Object.assign(phone, { statusBar: launch, clock: launch, systemBars: { StatusBar: launch, NavigationBar: launch } })
    const page = clockOver(ground)
    await said()
    await settled()
    expect(phone.clock).toBe(reads)
    changed()
    expect(phone.clock).toBe(reads)
    page.drop()
    await settled()
  })
  it('the colours behind the bars after the styles, which put the theme’s own back', async () => {
    const page = clockOver('night', undefined, { foot: 'paper' })
    await said()
    await settled()
    expect(phone.calls.at(-1)).toBe('setBehind')
    expect(phone.systemBars.NavigationBar).toBe('LIGHT')
    page.drop()
    await settled()
  })
  it('the colours sent with the styles, not once a busy phone has answered for them: no clock white on the page before’s paper', async () => {
    let answer = () => {}
    phone.answers = new Promise((r) => (answer = r))
    const page = clockOver('night')
    await said()
    expect(phone.calls).toEqual(['StatusBar', 'NavigationBar', 'setBehind'])
    answer()
    phone.answers = null
    page.drop()
    await settled()
  })
})
