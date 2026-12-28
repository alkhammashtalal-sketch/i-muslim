import { expect, test } from '@playwright/test'
import { ORNATE } from '../playwright.config'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

// Pictures alone, for the religious reviewer's question 14 (docs/SHARIA_REVIEW_QUEUE.md): a dhikr's cards as «شارك كبطاقة» makes them, from the
// adhkar page itself. Never merged.
test.skip(!HAVE_ROWS, 'data/processed is not in this tree')
test.use({ storageState: ORNATE, serviceWorkers: 'block', viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 })

test('the dhikr cards of the morning’s list', async ({ page }, info) => {
  test.setTimeout(600_000)
  await workerRoutes(page)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(() => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
  })
  await page.clock.setFixedTime(new Date('2026-12-13T08:40:00+03:00'))
  await page.goto('/today/adhkar?lang=ar&part=morning&view=list')
  const shares = page.locator('[data-testid^="dhikr-cards-"]')
  await expect(shares.first()).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(3000)
  const ids = await shares.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.testid!))
  const all = await page.locator('main .tool-card[data-hadith]').count()
  console.log(`DHIKR ${ids.length} of ${all} have the button: ${ids.join(' ')}`)
  for (const id of ids) {
    await page.getByTestId(id).first().scrollIntoViewIfNeeded()
    await page.getByTestId(id).first().click()
    const fan = page.getByTestId('cards-preview')
    await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
    await page.waitForTimeout(1500)
    const n = Number(await fan.getAttribute('data-count'))
    console.log(`DHIKR ${id}: ${n} cards, ${await fan.getAttribute('data-style')}`)
    await page.screenshot({ path: info.outputPath(`${id}-1.png`) })
    for (let k = 1; k < Math.min(n, 4); k++) {
      await page.locator('[data-testid="cards-pager"] .cd-turn').last().click()
      await page.waitForTimeout(1500)
      await page.screenshot({ path: info.outputPath(`${id}-${k + 1}.png`) })
    }
    await page.keyboard.press('Escape')
    await expect(fan).toHaveCount(0)
    await page.waitForTimeout(400)
  }
})
