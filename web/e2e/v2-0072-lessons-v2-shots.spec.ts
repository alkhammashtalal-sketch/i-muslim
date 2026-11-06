import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import wudu from '../src/lessons/wudu-data.json' with { type: 'json' }
import prayerData from '../src/lessons/prayer-data.json' with { type: 'json' }
import bundled from '../src/lessons/prayer/prayers-batch-1.json' with { type: 'json' }
import { buildSteps } from '../src/lessons/prayer/prayers.js'
import { HAVE_DATA, openLesson } from './lesson-helpers'

// The review shots of add-on 0072-add156 §3 (relay/w1/0072-review-queue/lessons-v2): every wudu step and the prayer
// steps the add-on names (the hands on the chest, the seven bones, the sitting, the tashahhud and its pointing), in
// Arabic at 390 and 320: the screen's top (the companion and the step's title), and under it each of the step's
// close-ups and real photos as drawn. Only with SHOTS_V2=<dir> (and SHOTS_TAG=before|after); skipped otherwise.
//   npx vite preview --port 5231 && SHOTS_V2=<dir> SHOTS_TAG=after BASE_URL=http://localhost:5231 npx playwright test e2e/v2-0072-lessons-v2-shots.spec.ts --project=mobile
const DIR = process.env.SHOTS_V2 ?? ''
const TAG = process.env.SHOTS_TAG ?? 'after'
test.use({ serviceWorkers: 'block' })
test.skip(!DIR || !HAVE_DATA, 'review shots only: SHOTS_V2=<dir>, with data/processed')

type Def = Parameters<typeof buildSteps>[0]
type Step = { key: string }
const SET = bundled as unknown as Parameters<typeof buildSteps>[1] & { prayers: Def[] }
const ALL = [...prayerData.steps, ...((SET as unknown as { steps?: unknown[] }).steps ?? [])]
const fajr = buildSteps(SET.prayers.find((p) => p.id === 'fajr')!, SET, ALL, 'solo') as unknown as Step[]
const PRAYER_KEYS = ['takbir', 'istiftah', 'ruku', 'itidal', 'sujud1', 'jalsa', 'tashahhud', 'taslim']

async function shoot(page: Page, id: string, n: number, key: string, width: number) {
  const base = path.join(DIR, `${id}-${String(n).padStart(2, '0')}-${key}-${width}-${TAG}`)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${base}.jpg`, type: 'jpeg', quality: 72 })
  // the close-ups (ear, elbow, heel, feet, seven places, hand) and the real photos, each as drawn under the step
  const parts = page.locator(`#lsn-${id} figure.feet, #lsn-${id} figure.lsn-photo`)
  const count = await parts.count()
  for (let i = 0; i < count; i++) {
    const el = parts.nth(i)
    if (!(await el.isVisible())) continue
    await el.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    await el.screenshot({ path: `${base}-part${i + 1}.jpg`, type: 'jpeg', quality: 72 })
  }
}

for (const width of [390, 320]) {
  test(`wudu ${width}: every step`, async ({ page }) => {
    test.setTimeout(240_000)
    fs.mkdirSync(DIR, { recursive: true })
    await openLesson(page, 'wudu', { width, data: wudu })
    for (let n = 1; n <= wudu.steps.length; n++) {
      await page.goto(`/today/lesson/wudu?lang=ar&theme=light&still=1&step=${n}`)
      await expect(page.locator('#lsn-wudu[data-ready="1"] .card h1')).toHaveText(wudu.steps[n - 1].title.ar)
      await expect(page.locator('#lsn-wudu .lsn-pending')).toHaveCount(0)
      await page.waitForTimeout(400)
      await shoot(page, 'wudu', n, wudu.steps[n - 1].key, width)
    }
  })
  test(`prayer ${width}: the add-on's steps`, async ({ page }) => {
    test.setTimeout(240_000)
    fs.mkdirSync(DIR, { recursive: true })
    await openLesson(page, 'prayer', { width, data: prayerData, prayer: 'fajr' })
    for (const key of PRAYER_KEYS) {
      const n = fajr.findIndex((s) => s.key === key) + 1
      expect(n, key).toBeGreaterThan(0)
      await page.goto(`/today/lesson/prayer?lang=ar&theme=light&still=1&prayer=fajr&step=${n}`)
      await expect(page.locator('#lsn-prayer[data-ready="1"] .card h1')).toBeVisible()
      await expect(page.locator('#lsn-prayer .lsn-pending')).toHaveCount(0)
      await page.waitForTimeout(400)
      await shoot(page, 'prayer', n, key, width)
    }
  })
}
