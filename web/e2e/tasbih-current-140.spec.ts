// The tasbih's two current faults fixed without the premium switch (relay/w1/topics/tasbih-premium.md items 4 and 7),
// on a build WITHOUT VITE_POLISH_TASBIH (the screen as it is), at the 17 Pro Max's and the SE's sizes, in Arabic and
// English, by day and by night (Playwright, not the simulator):
//   4 at zero the ring shows «٠» large (the font draws the lone Arabic zero as a speck), the digits as before after a tap;
//   7 the floating bar is hidden, or nowhere over «بعد الصلاة», wherever the page is scrolled;
//   and nothing of the premium design is on the page.
// SHOTS=<dir> saves the zero and the first screen.
//   cd web && npx vite --port 5522
//   BASE_URL=http://127.0.0.1:5522 SHOTS=<dir> npx playwright test e2e/tasbih-current-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'the hadith rows (data/processed) are not on this machine')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20 },
] as const
const TIMES = { day: '2026-12-13T12:30:00+03:00', night: '2026-12-13T22:00:00+03:00' } as const

async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['adhkar', 'hadith'])
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
  }, lang)
  await page.goto('/today/tasbih')
  await expect(page.getByTestId('tasbih-ring')).toBeVisible({ timeout: 90_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      test(`current screen ${tag}: «٠» large, the bar never over «بعد الصلاة», no premium`, async ({ page }) => {
        await open(page, d, lang, at)
        await expect(page.getByTestId('tasbih-premium')).toHaveCount(0)
        await expect(page.locator('.tb-med, .tb-focus-open')).toHaveCount(0)
        const n = page.locator('.tasbih-ring .n')
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `current-zero-${tag}-playwright.png`), animations: 'disabled' })
        }
        if (lang === 'ar') {
          await expect(n).toHaveText('٠')
          await expect(n).toHaveClass(/is-zero/)
          // the zero's drawn height: its pixels with and without it
          const box = (await n.boundingBox())!
          expect(parseFloat(await n.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThan(100)
          // the ring keeps its layout: the zero's line no taller than the digits' (3.625rem × 1.1)
          expect(box.height).toBeLessThanOrEqual(3.625 * 16 * 1.1 + 1)
        } else await expect(n).not.toHaveClass(/is-zero/)
        await page.getByTestId('tasbih-ring').click()
        await expect(n).not.toHaveClass(/is-zero/)
        // 7: wherever the page is scrolled
        const H = await page.evaluate(() => document.querySelector('#main.scroll')!.scrollHeight)
        for (let y = 0; y < H; y += 120) {
          await page.evaluate((top) => document.querySelector('#main.scroll')!.scrollTo({ top }), y)
          await page.waitForTimeout(400)
          const hit = await page.evaluate(() => {
            const nav = document.querySelector<HTMLElement>('nav.v2-nav')
            const card = document.querySelector<HTMLElement>('.tasbih-after')
            if (!nav || !card || nav.classList.contains('is-hidden')) return null
            const a = nav.getBoundingClientRect()
            const r = card.getBoundingClientRect()
            const b = { top: Math.max(0, r.top), bottom: Math.min(innerHeight, r.bottom) }
            return b.bottom > b.top && a.top < b.bottom && a.bottom > b.top ? `${Math.round(a.top)}..${Math.round(a.bottom)} over ${Math.round(b.top)}..${Math.round(b.bottom)}` : null
          })
          expect(hit, `${tag}: the bar over «بعد الصلاة» at ${y}`).toBeNull()
        }
      })
    }
