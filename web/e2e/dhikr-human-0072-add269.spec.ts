import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add269: languages that had no human meaning under any dhikr now show Hisn al-Muslim's own edition in the
// reader's content language (IslamHouse, verbatim, its credit and link), the interface in English (a served content
// language outside the 32). At 390 px: a mawaqif situation («الاستيقاظ», whose first dhikr each of the six has) and the morning adhkar. Checks the meaning is the
// book's (data-from="book"), in the reader's language, with the IslamHouse credit, and nothing crosses the screen.
// The /api reads go to the next Worker through vite's proxy (VITE_API_PROXY), never the live one.
//   cd web && BASE_URL=http://127.0.0.1:<port> HUMAN_SHOTS=<dir> npx playwright test e2e/dhikr-human-0072-add269.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const SHOTS = process.env.HUMAN_SHOTS ?? path.join(ROOT, 'test-results/dhikr-human-add269')

async function setup(page: Page, content: string) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript((c) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'en', content: c, fontSize: 'md', simple: false }))
  }, content)
}

async function shot(page: Page, name: string, at: string) {
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.locator(at).first().scrollIntoViewIfNeeded().catch(() => {})
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

// the languages that had none (gu ky si sq ro nl), with their own Hisn al-Muslim edition now
for (const content of ['nl', 'sq', 'ro', 'gu', 'ky', 'si'] as const) {
  test(`${content}: the waking adhkar and the morning list show the book's meaning in ${content}`, async ({ page }) => {
    test.setTimeout(90_000)
    await setup(page, content)
    await page.goto('/mawaqif/waking')
    await expect(page.locator('.mq-card')).toBeVisible({ timeout: 30_000 })
    // the first dhikr of the situation with the language's own edition (the others show the English under «none»)
    const meaning = page.locator(`.mq-card [data-testid="dhikr-meaning"][data-from="book"][lang="${content}"]`)
    await expect(meaning.first()).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.mq-card [data-testid="hisn-credit"]').first()).toContainText('IslamHouse')
    for (const b of await page.locator('.mq-card .dhikr-hisn').all()) {
      const box = await b.boundingBox()
      if (box) expect(box.x + box.width).toBeLessThanOrEqual(391)
    }
    await shot(page, `${content}-mawaqif-waking`, `.mq-card [data-testid="dhikr-meaning"][data-from="book"][lang="${content}"]`)
    await page.goto('/today/adhkar?part=morning')
    await expect(page.locator('.dhikr-box').first()).toBeVisible({ timeout: 30_000 })
    const own = `.tool-card [data-testid="dhikr-meaning"][data-from="book"][lang="${content}"]`
    await expect(page.locator(own).first()).toBeVisible({ timeout: 30_000 })
    await shot(page, `${content}-adhkar-morning`, own)
  })
}
