import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Decision 410 question 3: the fixed pronunciations where the reader sees them, in the scripts the fix touched most
// (hi bn ta ml ru th am), at 390 px: the Names (the list and a card), the morning adhkar, the tasbih (its words are the
// tasbih widget's and the Live Activity's own lines, widget-data.ts sayLine) and a mawaqif situation. Each page's
// reading lines are read back by scripts/audit/pron-faults.mjs in the unit tests; here they are seen, and none is empty.
//   vite dev (VITE_API_PROXY to the next Worker), then:
//   BASE_URL=http://127.0.0.1:<port> [SAY410_SHOTS=<dir>] npx playwright test e2e/say410-shots.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })
test.describe.configure({ mode: 'parallel' })

const SHOTS = process.env.SAY410_SHOTS ?? path.resolve(import.meta.dirname, '../../test-results/say410')
const LANGS = (process.env.SAY410_LANGS ?? 'hi,bn,ta,ml,ru,th,am').split(',')

async function setup(page: Page, lang: string) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
  }, lang)
}
async function shot(page: Page, name: string) {
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

for (const lang of LANGS) {
  test(`${lang}: the Names, a card and the list, with their pronunciation`, async ({ page }) => {
    await setup(page, lang)
    await page.goto(`/today/name/14?lang=${lang}&theme=light`)
    await expect(page.locator('.ng-pron').first()).toBeVisible({ timeout: 20_000 })
    await shot(page, `names-card-${lang}`)
    await page.goto(`/today/names?lang=${lang}&theme=light`)
    await expect(page.locator('.ng-pron').first()).toBeVisible({ timeout: 20_000 })
    await shot(page, `names-list-${lang}`)
  })
  test(`${lang}: the morning adhkar, the tasbih and a mawaqif situation, with their readings`, async ({ page }) => {
    await setup(page, lang)
    await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
    const say = page.getByTestId('dhikr-say').first()
    await expect(say).toBeVisible({ timeout: 20_000 })
    expect((await say.textContent())?.trim()).toBeTruthy()
    await say.scrollIntoViewIfNeeded()
    await shot(page, `adhkar-morning-${lang}`)
    await page.goto(`/today/tasbih?lang=${lang}`)
    await expect(page.getByTestId('dhikr-say').first()).toBeVisible({ timeout: 20_000 })
    await shot(page, `tasbih-${lang}`)
    await page.goto(`/mawaqif/sleep?lang=${lang}`)
    await expect(page.locator('.mq-card .dhikr-hisn [data-testid=dhikr-say]').first()).toBeVisible({ timeout: 20_000 })
    await page.locator('.mq-card').first().scrollIntoViewIfNeeded()
    await shot(page, `mawaqif-sleep-${lang}`)
  })
}
