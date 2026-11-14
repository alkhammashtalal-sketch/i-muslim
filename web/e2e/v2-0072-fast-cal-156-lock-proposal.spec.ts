import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// The first screen of «يومك» with the date card's «غدًا» line on (add-on 0072-add156 §2), for the coordinator's approval
// line (CLAUDE.md §8): the same day, sizes, clip and quiet network as e2e/v2-0072-first-screen-lock.spec.ts's «today»
// test, written as plain pictures to LOCK_PROPOSAL_OUT; nothing here touches the lock's references or its record.
// Run on a build made with VITE_FAST_TOMORROW_CARD=1 (build:native), then:
//   LOCK_PROPOSAL_OUT=relay/w1/0072-review-queue/fast-cal-156/lock-proposal BASE_URL=http://localhost:<port> \
//     npx playwright test e2e/v2-0072-fast-cal-156-lock-proposal.spec.ts --project=mobile
const OUT = process.env.LOCK_PROPOSAL_OUT
test.skip(({ isMobile }) => !OUT || !isMobile, 'only when LOCK_PROPOSAL_OUT is given, on the mobile project')

const SIZES = [
  ['16promax', 440, 956, 3],
  ['se', 375, 667, 2],
] as const
const DAY = new Date('2026-10-25T10:00:00+03:00')

async function quiet(page: Page) {
  await page.clock.install({ time: DAY })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => r.abort())
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
}

for (const [name, width, height, scale] of SIZES)
  test.describe(`the first screen on ${name}, the «غدًا» line on`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale, storageState: { cookies: [], origins: [] } })
    test('as the lock clips it, and the whole first screen', async ({ page }) => {
      await quiet(page)
      await page.goto('/?lang=ar')
      const date = page.locator('.day-date')
      await date.waitFor({ timeout: 15000 })
      await page.clock.runFor(1500)
      await expect(page.locator('.dc-fast')).toBeVisible()
      const box = (await date.boundingBox())!
      fs.mkdirSync(OUT!, { recursive: true })
      // The lock's own clip: from the top to the date card's foot.
      await page.screenshot({ path: path.join(OUT!, `today-${name}-mobile-darwin.png`), animations: 'disabled', caret: 'hide', clip: { x: 0, y: 0, width, height: Math.min(height, Math.ceil(box.y + box.height)) } })
      // The whole first screen, where the line shows under the card.
      await page.screenshot({ path: path.join(OUT!, `today-${name}-first-screen.png`), animations: 'disabled', caret: 'hide' })
    })
  })
