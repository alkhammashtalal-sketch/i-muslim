// Item 7 reached inside the app (review of B11): the tasbih opened once (its fonts in), the home page for longer than
// the floating bar's start-up rechecks (2.5 s), then the tasbih again with its hadiths arriving late (1.5 s) and NO
// scroll: the bar is hidden, or nowhere over «بعد الصلاة». Either design: the current card (.tasbih-after) on a build
// without VITE_POLISH_TASBIH, the premium one (.tb-after) on a build with it. 17 Pro Max, SE and a 390 phone, Arabic
// and English (Playwright, not the simulator). Draft by the B11 reviewer.
//   BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/tasbih-inapp-140.spec.ts --project=mobile
import { expect, test } from '@playwright/test'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'the hadith rows (data/processed) are not on this machine')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

const CARD = '.tasbih-after, .tb-after'
const go = (page: import('@playwright/test').Page, p: string) =>
  page.evaluate((to) => {
    history.pushState(null, '', to)
    window.dispatchEvent(new Event('imuslim:navigate'))
  }, p)

for (const d of [
  { k: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { k: 'iphone-se', w: 375, h: 667, safe: 20 },
  { k: '390', w: 390, h: 844, safe: 47 },
])
  for (const lang of ['ar', 'en'] as const)
    test(`in-app ${d.k} ${lang}: the bar never over «بعد الصلاة» at rest, the hadiths late`, async ({ page }) => {
      await page.setViewportSize({ width: d.w, height: d.h })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
      await page.clock.setFixedTime(new Date('2026-12-13T12:30:00+03:00'))
      await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      await workerRoutes(page, ['adhkar', 'hadith'])
      let slow = false
      await page.route(/^https?:\/\/[^/]+\/api\//, async (r) => {
        if (slow) await new Promise((f) => setTimeout(f, 1500))
        await r.fallback()
      })
      await page.addInitScript((l) => {
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
        localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      }, lang)
      await page.goto('/today/tasbih')
      await expect(page.locator(CARD).first()).toBeVisible({ timeout: 90_000 })
      await page.evaluate(() => document.fonts.ready)
      await go(page, '/')
      await page.waitForTimeout(3500)
      slow = true
      await go(page, '/today/tasbih')
      await expect(page.locator(CARD).first()).toBeAttached({ timeout: 30_000 })
      // the bar's own move (≤ 200 ms) over
      await page.waitForTimeout(1200)
      const r = await page.evaluate((sel) => {
        const nav = document.querySelector<HTMLElement>('nav.v2-nav')!
        const card = document.querySelector<HTMLElement>(sel)!
        const a = nav.getBoundingClientRect()
        const c = card.getBoundingClientRect()
        return { hidden: nav.classList.contains('is-hidden'), nav: [Math.round(a.top), Math.round(a.bottom)], card: [Math.round(c.top), Math.round(c.bottom)], vh: innerHeight }
      }, CARD)
      const over = !r.hidden && r.nav[0] < Math.min(r.vh, r.card[1]) && r.nav[1] > Math.max(0, r.card[0])
      expect(over, JSON.stringify(r)).toBe(false)
    })
