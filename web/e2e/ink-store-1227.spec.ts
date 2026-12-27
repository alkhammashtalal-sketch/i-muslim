// The shell's watch over every page's frames (v2/ink-frames-rules8.ts PAGE_INK) on the longest page it measures: the 99 names in Urdu.
// WebKit draws each marked or right-to-left text on a canvas to read it (ink-centre.ts drawnLetters) and keeps what it read; at 400 kept
// the store was emptied whole, and this page, some 490 texts, was drawn again at every turn of the scroll (the bar's class changes in the
// shell). Judged in the Mac's WebKit, the phone's own engine (dev server).
//   npx playwright test e2e/ink-store-1227.spec.ts --project mobile
import fs from 'node:fs'
import { expect, test, webkit } from '@playwright/test'
import { WELCOMED } from '../playwright.config'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.skip(process.platform === 'linux', 'Playwright’s WebKit is the phone’s engine on the Mac alone')
test.skip(!fs.existsSync(webkit.executablePath()), 'Playwright WebKit is not installed (npx playwright install webkit)')

test('the 99 names in Urdu: once read, a pass over the page draws no word again', async ({ baseURL }) => {
  test.setTimeout(120_000)
  const browser = await webkit.launch()
  try {
    const page = await (await browser.newContext({ baseURL, storageState: WELCOMED, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage()
    await page.addInitScript(() => {
      const w = window as unknown as { __reads: number }
      w.__reads = 0
      const read = CanvasRenderingContext2D.prototype.getImageData
      CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof read>) {
        w.__reads++
        return read.apply(this, a)
      }
    })
    await page.goto('/today/names?lang=ur')
    await expect.poll(() => page.locator('.nm-list a').count(), { timeout: 40_000 }).toBeGreaterThanOrEqual(99)
    const reads = () => page.evaluate(() => (window as unknown as { __reads: number }).__reads)
    let before = -1
    await expect.poll(async () => { const now = await reads(); const same = now === before && now > 0; before = now; return same }, { timeout: 60_000, intervals: [1500] }).toBe(true)
    const pass = await page.evaluate(async () => {
      const { nudgeAll } = (await import('/src/v2/ink-nudge.ts' as string)) as typeof import('../src/v2/ink-nudge')
      const { PAGE_INK } = (await import('/src/v2/ink-frames-rules8.ts' as string)) as typeof import('../src/v2/ink-frames-rules8')
      const t = performance.now()
      nudgeAll(document.querySelector<HTMLElement>('.shell')!, PAGE_INK)
      return Math.round(performance.now() - t)
    })
    const after = await reads()
    console.log(`the 99 names in Urdu, WebKit: ${before} texts drawn once; a pass after them ${pass} ms, ${after - before} drawn again`)
    expect(before, 'the page is one that is drawn to be read').toBeGreaterThan(200)
    expect(after - before, 'drawn again by one pass').toBeLessThan(5)
  } finally {
    await browser.close()
  }
})
