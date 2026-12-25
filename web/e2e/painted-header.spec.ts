// The painted header (relay/w1/topics/header-safe-area.md, Talal 13 Dec 21:14; web/src/v2/polish/header) on the drawn
// page, in Chrome with the phone's status area emulated (CDP Emulation.setSafeAreaInsetsOverride, so the page's own
// env(safe-area-inset-top) is the device's): Playwright emulation, not the simulator, so marked in the shots' names.
// On six screens (iPhone 17 Pro Max, 13 mini, SE, iPad portrait and landscape, an Android phone with a notch), in Arabic
// and English (the back button at either end):
//   big: the crescent's, the sun's and the roses' rectangles, from header-geometry.ts's fixed map over the painting's
//     drawn box, overlap neither the status area, nor the island's column down to 8 under it, nor the back button, nor
//     the bar's pill;
//   small (the page scrolled): the moon and the sun beside the title 14 from it, at least 64 from the edges, clear of
//     the status area, the island and the back button; the sky with nothing painted in it.
// SHOTS=<dir> saves each state.
//   cd web && VITE_POLISH_EMPTY=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5413
//   BASE_URL=http://localhost:5413 SHOTS=<dir> npx playwright test e2e/painted-header.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { overlaps, paintedOn, type Rect } from '../src/v2/polish/header/header-geometry'
import { workerRoutes } from './helpers/worker-data'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.setTimeout(180_000)

const SHOTS = process.env.SHOTS ?? ''
/** CSS size, status area and the island's or notch's width (0: none), pt. */
const SCREENS = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, island: 126, dpr: 3 },
  { key: 'iphone-13-mini', w: 375, h: 812, safe: 50, island: 162, dpr: 3 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, island: 0, dpr: 2 },
  { key: 'ipad', w: 820, h: 1180, safe: 24, island: 0, dpr: 2 },
  { key: 'ipad-landscape', w: 1180, h: 820, safe: 24, island: 0, dpr: 2 },
  { key: 'android-notch', w: 412, h: 915, safe: 48, island: 110, dpr: 2.625 },
] as const

async function open(page: Page, sc: (typeof SCREENS)[number], lang: string, at: string) {
  await page.setViewportSize({ width: sc.w, height: sc.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: sc.safe, bottom: sc.island ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date('2026-12-13T12:30:00+03:00'))
  // nothing leaves the machine; the Worker's routes (registered after, so tried first) answer from the rows
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['passage', 'sura'], { samples: true }) // PROCESSED_DIR=<main tree>/data/processed for the full rows
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    // Riyadh saved, so the time light is the clock's (with no place the sky stays night)
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
  }, lang)
  await page.goto(at)
  const head = page.getByTestId('painted-header')
  await expect(head).toHaveAttribute('data-hb', /\d/, { timeout: 90_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
  expect(Number(await head.getAttribute('data-safe')), 'the emulated status area reaches the page').toBe(sc.safe)
}

const rectOf = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const b = e.getBoundingClientRect()
    return [b.left, b.top, b.right, b.bottom] as [number, number, number, number]
  }, sel)

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

for (const sc of SCREENS)
  for (const lang of ['ar', 'en'] as const)
    test(`${sc.key} ${lang}: nothing painted under the clock, the island or the back button, big and small`, async ({ page }) => {
      await open(page, sc, lang, '/today/words')
      const status: Rect = [0, 0, sc.w, sc.safe]
      const island: Rect = [(sc.w - Math.max(sc.island, 1)) / 2, 0, (sc.w + Math.max(sc.island, 1)) / 2, sc.safe + 8]
      const check = async (where: string) => {
        const big = (await rectOf(page, '[data-testid=ph-big]'))!
        const head = (await rectOf(page, '[data-testid=painted-header]'))!
        const back = (await rectOf(page, '[data-testid=ph-back]'))!
        const pill = await rectOf(page, '.ph-bar .pe-tag, .ph-bar .pe-pill')
        // its sky from the very top of the screen, under the clock: never a band of plain paper there (24 December: the
        // sheet of another screen gave these pages a second status area, seen on the simulator)
        expect(Math.abs(head[1]), `${where}: the head begins at the very top`).toBeLessThanOrEqual(0.5)
        const painted = paintedOn(big[2] - big[0], big[3] - big[1])
          .map((p) => ({ ...p, r: [p.r[0] + big[0], p.r[1] + big[1], p.r[2] + big[0], Math.min(p.r[3] + big[1], head[3])] as Rect }))
          .filter((p) => p.r[3] > p.r[1])
        expect(painted.length, `${where}: the map's elements are on the header`).toBeGreaterThan(2)
        for (const p of painted) {
          expect(overlaps(p.r, status), `${where} ${p.what} ${p.r.map(Math.round)} in the status area`).toBe(false)
          expect(overlaps(p.r, island), `${where} ${p.what} in the island's column`).toBe(false)
          expect(overlaps(p.r, back), `${where} ${p.what} under the back button`).toBe(false)
          if (pill) expect(overlaps(p.r, pill), `${where} ${p.what} under the pill`).toBe(false)
        }
        // the buttons themselves below the status area
        expect(back[1]).toBeGreaterThanOrEqual(sc.safe)
      }
      await check('words')
      await shot(page, `${sc.key}-${lang}-big-playwright`)
      // the prayer times bring the sheet of their own light with them (times-light.css); then «من أقوال السلف» after them,
      // in the same visit, so that sheet is still there
      await page.goto('/today/times')
      await expect(page.getByTestId('painted-header')).toHaveAttribute('data-hb', /\d/, { timeout: 90_000 })
      await page.waitForTimeout(500)
      await check('times')

      // the small header, on a page long enough to scroll it away: «من أقوال السلف»
      await page.evaluate(() => (history.pushState({}, '', '/today/salaf'), window.dispatchEvent(new PopStateEvent('popstate'))))
      await expect(page.getByTestId('salaf-premium').getByTestId('painted-header')).toHaveAttribute('data-hb', /\d/, { timeout: 90_000 })
      await page.waitForTimeout(500)
      await check('salaf big')
      await page.evaluate(() => {
        const s = document.querySelector('.pe') as HTMLElement
        s.scrollTop = 600
      })
      await page.waitForTimeout(400)
      const k = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid=painted-header]')!).getPropertyValue('--ph-k').trim())
      expect(k).toBe('1')
      const moon = (await rectOf(page, '[data-testid=ph-moon]'))!
      const sun = (await rectOf(page, '[data-testid=ph-sun]'))!
      const title = (await rectOf(page, '.ph-title'))!
      const back = (await rectOf(page, '[data-testid=ph-back]'))!
      expect(moon[0], 'the moon at the left, 64 from the edge at least').toBeGreaterThanOrEqual(64 - 0.5)
      expect(sc.w - sun[2], 'the sun at the right, 64 from the edge at least').toBeGreaterThanOrEqual(64 - 0.5)
      expect(Math.abs(title[0] - moon[2] - 14), 'moon to title 14').toBeLessThanOrEqual(1.5)
      expect(Math.abs(sun[0] - title[2] - 14), 'title to sun 14').toBeLessThanOrEqual(1.5)
      for (const [what, r] of [['moon', moon], ['sun', sun]] as const) {
        expect(overlaps(r, status), `${what} in the status area`).toBe(false)
        expect(overlaps(r, island), `${what} in the island's column`).toBe(false)
        expect(overlaps(r, back), `${what} under the back button`).toBe(false)
      }
      await shot(page, `${sc.key}-${lang}-small-playwright`)
    })
