import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add264 (Talal's vote 30 Nov): under each Arabic dhikr of «أذكار المواقف», outside Arabic, how to say it
// in the reader's letters and its meaning in the reader's language, in the block the adhkar already use for Hisn
// al-Muslim's meaning (.dhikr-hisn), the Arabic above as it is. English (Hisn al-Muslim's printed reading and its
// meaning) and Hindi (no edition prints a reading in Devanagari: the rule's reading, on since add266, and the meaning), at
// 390 px: the situation's page and the adhkar page's section «النوم». No request leaves the page.
//   cd web && BASE_URL=http://localhost:<port> npx playwright test e2e/adhkar-say-0072-add264.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
type Rows = { source: { url: string; by: string | null }; rows: Record<string, { text: string }> }
const read = (f: string): Rows | null => (fs.existsSync(path.join(ROOT, f)) ? (JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as Rows) : null)
const SHOTS = process.env.SAY_SHOTS ?? path.join(ROOT, 'relay/w1/0072-review-queue/widget-say/app')
const KEY = 'mq:sleep-0'

async function quiet(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
}

for (const lang of ['en', 'hi'] as const)
  test(`${lang}: under the dhikr, how to say it and its meaning, from Hisn al-Muslim`, async ({ page }) => {
    const pron = read(`data/hisn-pron/${lang}.json`)
    const own = read(`data/hisn-meanings/${lang}.json`)
    const en = read('data/hisn-meanings/en.json')!
    const meaning = own?.rows[KEY]?.text ?? en.rows[KEY].text
    await quiet(page)
    fs.mkdirSync(SHOTS, { recursive: true })
    for (const [where, url, card] of [
      ['situation', `/mawaqif/sleep?lang=${lang}`, '.mq-card'],
      ['section', `/today/adhkar?lang=${lang}&part=sleep`, `#card-sleep-0, .tool-card:has([data-testid="hisn-${KEY}"])`],
    ] as const) {
      await page.goto(url)
      const block = page.locator(card).first().getByTestId(`hisn-${KEY}`)
      await expect(block).toBeVisible()
      // the Arabic above stays as it is
      await expect(page.locator(card).first().locator('[lang="ar"]').first()).toBeVisible()
      const say = block.getByTestId('dhikr-say')
      if (pron?.rows[KEY]) {
        await expect(say).toHaveText(pron.rows[KEY].text)
        await expect(say).toHaveAttribute('data-from', 'book')
      } else {
        // add-on 0072-add266: no edition prints a Devanagari reading: HadeethEnc's, else the rule's, unmarked
        await expect(say).toHaveAttribute('data-from', /^(hadeethenc|auto)$/)
        await expect(say).not.toContainText('·')
      }
      await expect(block.getByTestId('dhikr-meaning')).toHaveText(meaning)
      await expect(block.getByTestId('hisn-credit').first()).toHaveAttribute('href', (own?.rows[KEY] ? own : en).source.url)
      // inside the screen at 390 px
      const box = await block.boundingBox()
      expect(box!.x + box!.width).toBeLessThanOrEqual(390)
      await block.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, `${lang}-${where}-390.png`) })
    }
  })

test('Arabic: neither line', async ({ page }) => {
  await quiet(page)
  await page.goto('/mawaqif/sleep?lang=ar')
  await expect(page.locator('.mq-card')).toBeVisible()
  await expect(page.getByTestId('dhikr-say')).toHaveCount(0)
  await expect(page.getByTestId('dhikr-meaning')).toHaveCount(0)
})
