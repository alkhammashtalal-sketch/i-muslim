import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { openSettings } from './helpers/look'

// 1.4.0 option (b) (Talal, 10 Dec 2026): the nine languages aa dag kbd nqo yao mos luy ilp mdh. Eight have a partial draft
// machine pack of interface strings and wear «ترجمة آلية — تحتاج مراجعة» in their own words and in Arabic on the home page, in the
// settings and under their name in the language picker; nqo keeps the English interface but its name must draw in N'Ko (no tofu).
//   cd web && BASE_URL=http://localhost:<port> SHOTS=<dir> npx playwright test e2e/draft-mt-140.spec.ts --project=mobile
test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })
test.skip(({ isMobile }) => !isMobile, '390 px only')
const SHOTS = process.env.SHOTS ?? ''
const NINE = ['aa', 'dag', 'kbd', 'nqo', 'yao', 'mos', 'luy', 'ilp', 'mdh']
const DIR: Record<string, 'rtl' | 'ltr'> = { nqo: 'rtl' }
const quiet = (page: Page) => page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())

for (const code of NINE) {
  test(`${code}: home, settings and the picker at 390`, async ({ page }) => {
    await quiet(page)
    await page.addInitScript((c) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'en', world: c, content: c, fontSize: 'md', simple: false }))
    }, code)
    const draft = code !== 'nqo'
    const shot = async (name: string) => {
      if (!SHOTS) return
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: path.join(SHOTS, `${name}-${code}-390.png`) })
    }
    await page.goto('/')
    await expect(page.locator('.v2-home')).toBeVisible()
    await page.waitForTimeout(1200)
    const root = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, w: document.documentElement.scrollWidth, win: window.innerWidth }))
    // the direction follows the script: nqo is right to left, the others left to right
    if (draft) expect(root.dir).toBe(DIR[code] ?? 'ltr')
    expect(root.w).toBeLessThanOrEqual(root.win)
    if (draft) {
      await expect(page.getByTestId('draft-mt').first()).toBeVisible()
      await expect(page.getByTestId('draft-mt').first()).toContainText('ترجمة آلية — تحتاج مراجعة')
    }
    await shot('home')
    // the label sits under the sky on the home page: a second shot with it scrolled into view
    if (draft) {
      await page.getByTestId('draft-mt').first().scrollIntoViewIfNeeded()
      await shot('home-label')
    }
    await openSettings(page)
    if (draft) await expect(page.getByRole('dialog').getByTestId('draft-mt')).toBeVisible()
    await shot('settings')
    await page.keyboard.press('Escape')
    await page.goto('/language')
    const row = page.getByRole('button', { name: new RegExp(code === 'nqo' ? 'ߒߞߏ' : '.') }).filter({ has: page.locator(`.lp-name[lang="${code}"]`) }).first()
    await row.scrollIntoViewIfNeeded()
    await expect(row).toBeVisible()
    if (draft) await expect(row.getByTestId('draft-mt')).toContainText('ترجمة آلية — تحتاج مراجعة')
    if (code === 'nqo') {
      // no tofu: the bundled face is loaded for the N'Ko name
      const ok = await page.evaluate(async () => {
        await document.fonts.load("16px 'Noto Sans NKo'", 'ߒߞߏ')
        return document.fonts.check("16px 'Noto Sans NKo'", 'ߒߞߏ') && [...document.fonts].some((f) => f.family.includes('Noto Sans NKo') && f.status === 'loaded')
      })
      expect(ok).toBe(true)
    }
    await shot('picker')
    if (SHOTS) await row.screenshot({ path: path.join(SHOTS, `picker-row-${code}-390.png`) })
  })
}
