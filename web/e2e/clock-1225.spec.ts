import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HOME_LOOKS } from '../src/v2/home/sky/look'
import { openSettings } from './helpers/look'
import { keepWhatWas } from './past-welcome'

// The phone's clock, signal and battery over every page of the iPhone app, at every light of the day, at rest and with the page
// moved: they are drawn in the ink that reads better on what is under them (25 December 2026: on the home's default look,
// lapis from its top, they were black by day and at night alike, since the default had been the light blue sky's).
// The app's own word (Capacitor's StatusBar.setStyle, kept by the stand-in phone below; «DARK» is a dark ground, so white
// letters) against the pixels of the status area where iOS draws them, on an iPhone 17 Pro Max's safe area (62 pt): the
// clock's place on the left and the signs' on the right.
//   cd web && npx vite --port <port>; BASE_URL=http://localhost:<port> npx playwright test e2e/clock-1225.spec.ts --project=mobile
// SHOTS=<dir> keeps each state's top, and every state measured in clock.txt.
// On the premium build (RELEASE_FLAGS=premium) every page twice, in «حبر» and in «مزخرف»: the painted heads are the second's.
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the size is set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', viewport: { width: 440, height: 956 }, deviceScaleFactor: 1 })
test.describe.configure({ mode: 'parallel' })

const SHOTS = process.env.SHOTS ?? ''
const TOP = 62
const PREMIUM = process.env.RELEASE_FLAGS === 'premium'
/** «نمط التصميم» (theme/style.ts): the premium build has both, the store's has neither and stands as «مزخرف». */
const STYLES = PREMIUM ? (['ink', 'ornate'] as const) : (['ornate'] as const)
type Style = 'ink' | 'ornate'
// the six lights of a day (native/widgets/times.ts), each at an hour of its middle; `day` and `night` for the pages
const TIMES = {
  fajr: '2026-11-25T05:30:00+03:00',
  day: '2026-11-25T10:00:00+03:00',
  dhuhr: '2026-11-25T12:30:00+03:00',
  asr: '2026-11-25T16:00:00+03:00',
  maghrib: '2026-11-25T17:25:00+03:00',
  night: '2026-11-25T22:00:00+03:00',
} as const
/** Where iOS draws them on that phone (points): the clock, then the signal, the network and the battery. */
const PLACES = [
  { x: 48, y: 22, width: 66, height: 24 },
  { x: 326, y: 22, width: 78, height: 24 },
]

async function asIosApp(page: Page, look: string, style: Style) {
  await page.addInitScript(
    ([look, style]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.style.v1', JSON.stringify({ style, appearance: 'auto' }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true }))
      localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: 'system', asked: true }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look }))
      const w = window as unknown as Record<string, unknown>
      const bars: string[] = []
      w.__bars = bars
      w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
      const answers: Record<string, Record<string, (o?: { style?: string }) => unknown>> = {
        AlertSounds: { status: () => ({ ready: {} }), prepare: () => ({ ok: true }), channels: () => ({ ready: {} }) },
        LocalNotifications: { checkPermissions: () => ({ display: 'granted' }), getPending: () => ({ notifications: [] }), cancel: () => ({}), schedule: () => ({ notifications: [] }) },
        WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
        StatusBar: { setStyle: (o) => (bars.push(o?.style ?? ''), {}), show: () => ({}), hide: () => ({}) },
      }
      w.Capacitor = {
        PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
        nativePromise: async (plugin: string, method: string, o?: { style?: string }) => answers[plugin]?.[method]?.(o) ?? {},
        nativeCallback: () => 'cb',
      }
    },
    [look, style] as const,
  )
}

async function open(page: Page, route: string, time: keyof typeof TIMES, look: string, style: Style = STYLES[0], told = false) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: TOP, bottom: 34, left: 0, right: 0 } } as never)
  await page.clock.install({ time: new Date(TIMES[time]) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"offline"}' }))
  await asIosApp(page, look, style)
  await page.goto(route)
  await page.locator('.shell').first().waitFor({ state: 'attached', timeout: 30000 })
  await page.clock.runFor(3000)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  // the welcome stands over the home at every launch (CLAUDE.md §8), its own status bar hidden: entered as a person enters
  const start = page.locator('[data-testid=welcome-start]')
  if (await start.count()) {
    await start.click()
    await page.clock.runFor(3000)
    await expect(page.locator('[data-testid=welcome]')).toHaveCount(0)
    // and what the first opening tells is newly on, once in this browser's storage: passed as well, or stayed on (`told`)
    if (!(await page.evaluate(() => localStorage.getItem('muslim.journey.v1')))) {
      await page.getByTestId('journey-later').waitFor()
      if (!told) {
        await keepWhatWas(page)
        await page.clock.runFor(3000)
        await expect(page.getByTestId('journey')).toHaveCount(0)
      }
    }
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}

/** The page moved by that much, its own scroller (the largest there is); where it stands. */
const moved = (page: Page, y: number) =>
  page.evaluate((y) => {
    const s = [document.scrollingElement as HTMLElement, ...document.querySelectorAll<HTMLElement>('*')]
      .filter((e) => e && e.scrollHeight > e.clientHeight + 40 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY)))
      .sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth || b.scrollHeight - a.scrollHeight)[0]
    if (!s) return 0
    s.scrollTop = y
    return Math.round(s.scrollTop)
  }, y)

/** The contrast of white and of black on each place of the status area (the mean of its pixels, relative luminance). */
async function inks(page: Page): Promise<{ white: number; black: number }[]> {
  const out = []
  for (const clip of PLACES) {
    const png = await page.screenshot({ clip, animations: 'disabled' })
    const l = await page.evaluate(async (src) => {
      const im = new Image()
      await new Promise((ok, ko) => ((im.onload = ok), (im.onerror = ko), (im.src = src)))
      const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
      const g = c.getContext('2d', { colorSpace: 'srgb' })!
      g.drawImage(im, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      let s = 0
      for (let i = 0; i < d.length; i += 4) s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
      return s / (d.length / 4)
    }, `data:image/png;base64,${png.toString('base64')}`)
    out.push({ white: 1.05 / (l + 0.05), black: (l + 0.05) / 0.05 })
  }
  return out
}

/** One state: what the app asked for reads on both places, or reads better than the other ink would. */
async function state(page: Page, name: string, bad: string[]) {
  const asked = (await page.evaluate(() => (window as unknown as { __bars: string[] }).__bars.at(-1))) ?? 'LIGHT'
  const ink = asked === 'DARK' ? 'white' : 'black'
  const k = await inks(page)
  const least = (i: 'white' | 'black') => Math.min(...k.map((x) => x[i]))
  const other = ink === 'white' ? 'black' : 'white'
  const ok = least(ink) >= 4.5 || least(ink) >= least(other)
  const row = `${ok ? 'reads' : 'LOST '} ${name}: ${ink} ${least(ink).toFixed(1)}, ${other} ${least(other).toFixed(1)}`
  if (!ok) bad.push(row)
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true })
    fs.appendFileSync(path.join(SHOTS, 'clock.txt'), `${row}\n`)
    await page.screenshot({ path: path.join(SHOTS, `clock-${name.replace(/[^\w-]+/g, '-')}.png`), clip: { x: 0, y: 0, width: 440, height: 300 }, animations: 'disabled' })
  }
}

for (const look of HOME_LOOKS)
  test(`the clock over «يومك», look ${look}`, async ({ page: first }) => {
    test.setTimeout(480_000)
    const bad: string[] = []
    for (const time of Object.keys(TIMES) as (keyof typeof TIMES)[]) {
      const page = await first.context().newPage()
      await page.setViewportSize({ width: 440, height: 956 })
      await open(page, '/', time, look)
      await state(page, `home ${look} ${time}`, bad)
      // at every light the top; the page moved by day and at night
      if (time !== 'day' && time !== 'night') {
        await page.close()
        continue
      }
      for (const y of [300, 800, 1600]) {
        const at = await moved(page, y)
        await page.waitForTimeout(400)
        await state(page, `home ${look} ${time} at ${at}`, bad)
      }
      await moved(page, 0)
      await page.waitForTimeout(400)
      await state(page, `home ${look} ${time} back at the top`, bad)
      await page.close()
    }
    expect(bad).toEqual([])
  })

for (const style of STYLES)
  test(`the clock over what the first opening tells is newly on${PREMIUM ? `, ${style}` : ''}`, async ({ page: first }) => {
    test.setTimeout(300_000)
    const bad: string[] = []
    for (const time of Object.keys(TIMES) as (keyof typeof TIMES)[]) {
      const page = await first.context().newPage()
      await page.setViewportSize({ width: 440, height: 956 })
      await open(page, '/', time, 'mihrab', style, true)
      await expect(page.getByTestId('journey')).toBeVisible()
      await state(page, `journey ${style} ${time}`, bad)
      await page.close()
    }
    expect(bad).toEqual([])
  })

/** The pages, by the app's own links. */
const PAGES = {
  reading: ['/quran', '/quran/36', '/quran/112', '/quran/page/50', '/quran/mushaf/50', '/quran/saved', '/quran/ward', '/quran/reciters', '/quran/downloads', '/quran/display'],
  library: ['/books', '/book/usul', '/hadith/4196', '/today/forty', '/today/riyad', '/ask', '/#about', '/language', '/sources'],
  daily: ['/today/times', '/today/month', '/today/qibla', '/today/calendar', '/today/goals', '/today/adhkar', '/today/tasbih', '/today/names', '/today/name/5', '/today/words'],
  more: ['/mawaqif', '/mawaqif/graves', '/today/salaf/1', '/today/qudsi/1', '/today/reminder/friday', '/today/ramadan', '/today/lesson/prayer', '/today/lesson/wudu', '/today/lesson/tajweed', '/today/wird', '/today/newmuslim', '/start/salah'],
} as const
for (const style of STYLES)
  for (const [group, routes] of Object.entries(PAGES))
    for (const time of ['day', 'night'] as const)
      test(`the clock over the pages, ${group}, ${time}${PREMIUM ? `, ${style}` : ''}`, async ({ page }) => {
        test.setTimeout(420_000)
        const bad: string[] = []
        for (const route of routes) {
          const p = await page.context().newPage()
          await p.setViewportSize({ width: 440, height: 956 })
          await open(p, route, time, 'mihrab', style)
          const name = `${route} ${time}${PREMIUM ? ` ${style}` : ''}`
          await state(p, name, bad)
          const at = await moved(p, 300)
          if (at > 60) (await p.waitForTimeout(400), await state(p, `${name} at ${at}`, bad))
          await p.close()
        }
        expect(bad).toEqual([])
      })

/** What covers the whole page, each opened as a person opens it, and the page it opens from. */
const COVERS: Record<string, { from: string; look?: string; up: (p: Page) => Promise<void>; shown: string; away: (p: Page) => Promise<unknown> }> = {
  'the settings': { from: '/', up: openSettings, shown: 'dialog[open]', away: (p) => p.keyboard.press('Escape') },
  '«صمّم صفحتك»': {
    from: '/',
    up: async (p) => {
      await openSettings(p)
      // the settings that ship, and the new ones, each with its own way to it
      await p.locator('[data-testid=build-start]:visible, [data-testid=sp-build]:visible').first().click()
    },
    shown: '[data-testid=builder]',
    away: (p) => p.locator('.bd-back').click(),
  },
  'the whole sky': { from: '/', look: 'viewer', up: (p) => p.locator('[data-testid=sky-open-whole]').click(), shown: '.sv3', away: (p) => p.locator('[data-testid=sky-whole-close]').click() },
  'the sky’s window': {
    from: '/',
    look: 'maghribi',
    // the window drawn nearer, then the whole of it
    up: async (p) => {
      await p.locator('[data-testid=sky-pad]').focus()
      await p.keyboard.press('+')
      await p.locator('[data-testid=sky-wide]').click()
    },
    shown: '.sky-viewer',
    away: (p) => p.locator('[data-testid=sky-viewer-close]').click(),
  },
  'the voice': { from: '/?voicemode=1', up: (p) => p.locator('.voice-toggle').first().click(), shown: 'dialog.voicemode[open]', away: (p) => p.keyboard.press('Escape') },
}
for (const style of STYLES)
  for (const [name, c] of Object.entries(COVERS))
    test(`the clock over ${name}, and over the page again once it closes${PREMIUM ? `, ${style}` : ''}`, async ({ page: first }) => {
      test.setTimeout(300_000)
      const bad: string[] = []
      for (const time of ['day', 'night'] as const) {
        const p = await first.context().newPage()
        await p.setViewportSize({ width: 440, height: 956 })
        await open(p, c.from, time, c.look ?? 'mihrab', style)
        const as = `${name} ${time}${PREMIUM ? ` ${style}` : ''}`
        await c.up(p)
        await p.locator(c.shown).first().waitFor({ timeout: 30_000 })
        await p.clock.runFor(1500)
        await p.waitForTimeout(700)
        await state(p, `over ${as}`, bad)
        await c.away(p)
        await expect(p.locator(c.shown)).toHaveCount(0, { timeout: 15_000 })
        await p.clock.runFor(1500)
        await p.waitForTimeout(500)
        await state(p, `after ${as}`, bad)
        // (and moved down, where the page under the clock is the home's own: a layer that is kept once closed must have gone silent)
        const at = await moved(p, 800)
        if (at > 60) {
          await p.waitForTimeout(400)
          await state(p, `after ${as} at ${at}`, bad)
        }
        await p.close()
      }
      expect(bad).toEqual([])
    })

for (const style of STYLES)
  test(`the clock from the home to a page and back${PREMIUM ? `, ${style}` : ''}`, async ({ page: first }) => {
    test.setTimeout(300_000)
    const bad: string[] = []
    for (const time of ['day', 'night'] as const) {
      const p = await first.context().newPage()
      await p.setViewportSize({ width: 440, height: 956 })
      await open(p, '/', time, 'mihrab', style)
      const as = `${time}${PREMIUM ? ` ${style}` : ''}`
      for (const [n, route] of ['/today/adhkar', '/quran', '/today/times'].entries()) {
        // the app's own move between its pages (quran/route.ts), as its links make it
        await p.evaluate((to) => {
          history.pushState({}, '', to)
          window.dispatchEvent(new Event('imuslim:navigate'))
        }, route)
        await p.clock.runFor(1500)
        await p.waitForTimeout(600)
        await state(p, `${route} from the home ${as}`, bad)
        await p.goBack()
        await p.clock.runFor(1500)
        await p.waitForTimeout(600)
        await expect(p.locator('[data-testid=mihrab-home]')).toBeVisible()
        await state(p, `home again ${n + 1} ${as}`, bad)
      }
      await p.close()
    }
    expect(bad).toEqual([])
  })
