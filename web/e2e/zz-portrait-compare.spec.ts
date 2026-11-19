import { expect, test, type Page } from '@playwright/test'
import { installPrints, routeCdn, routeSync } from './helpers/packages'
// Not committed: the portrait pages of this branch against the integration commit's (2cd3c0ff), pixel for pixel.
test.use({ serviceWorkers: 'block' })
const OUT = process.env.OUT!
const ORIGINS = { base: 'http://localhost:5232', branch: 'http://localhost:5231' }
const VIEWS = [
  { w: 390, h: 844, mobile: true },
  { w: 430, h: 932, mobile: true },
  { w: 375, h: 667, mobile: true },
  { w: 820, h: 1180, mobile: false },
  { w: 667, h: 375, mobile: true },
]
const PAGES = [1, 50, 52, 300, 604]
for (const v of VIEWS)
  test.describe(`${v.w}x${v.h}`, () => {
    test.use({ viewport: { width: v.w, height: v.h }, isMobile: v.mobile, hasTouch: v.mobile, deviceScaleFactor: 2 })
    test('same pixels', async ({ page }) => {
      test.setTimeout(600_000)
      const fs = await import('node:fs')
      for (const [k, o] of Object.entries(ORIGINS)) {
        await routeCdn(page)
        await routeSync(page, 'off')
        await page.goto(`${o}/quran?lang=ar`)
        await installPrints(page, ['v4'])
        await page.evaluate(() => {
          localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'v4', mode: 'mushaf' }))
          localStorage.setItem('muslim.welcome.v1', '1')
        })
        for (const n of PAGES) {
          await page.goto(`${o}/quran/page/${n}`)
          await expect(page.locator('section.mp .mw').first()).toBeVisible({ timeout: 30_000 })
          await page.evaluate(() => document.fonts.ready)
          // The sura names come from a list fetched once: until then the head line reads «سورة ٣».
          await expect(page.locator('.mp-head span').first()).not.toHaveText(/^سورة [٠-٩]+$/)
          await page.mouse.move(1, 1)
          await page.waitForTimeout(1200)
          await page.screenshot({ path: `${OUT}/${k}-${v.w}x${v.h}-p${n}.png`, animations: 'disabled', caret: 'hide' })
          await page.locator('.mp-foot').first().click()
          await expect(page.locator('.mr-top')).toBeVisible()
          await page.mouse.move(1, 1)
          await page.waitForTimeout(1200)
          await page.screenshot({ path: `${OUT}/${k}-${v.w}x${v.h}-p${n}-bars.png`, animations: 'disabled', caret: 'hide' })
        }
      }
      const diff: string[] = []
      for (const n of PAGES) for (const s of ['', '-bars']) {
        const a = fs.readFileSync(`${OUT}/base-${v.w}x${v.h}-p${n}${s}.png`)
        const b = fs.readFileSync(`${OUT}/branch-${v.w}x${v.h}-p${n}${s}.png`)
        if (!a.equals(b)) diff.push(`p${n}${s}`)
      }
      console.log(`${v.w}x${v.h} differing: ${diff.join(',') || 'none'} of ${PAGES.length * 2}`)
      expect(diff).toEqual([])
    })
  })
