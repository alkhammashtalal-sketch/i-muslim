import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add107 §1: the builder's design picker with the ten designs («تشجير» as r8 drew it, add-on 0072-add110), in two rows, each its cover small and its
// name under it; the chosen design larger before «احفظ الكل»; a radio group the keyboard moves through; the names at
// AA contrast. CARDS_PICKER_SHOT=<file> saves a screenshot of the picker.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-picker --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
const NAMES = {
  ar: ['المخطوطة', 'الورق', 'الهندسة', 'تذهيب', 'ورق الذهب', 'تشجير', 'النجمة المملوكية', 'زليج', 'إزنيق', 'كوفي'],
  en: ['Manuscript', 'Paper', 'Geometry', 'Illumination', 'Gold leaf', 'Floral Gilding', 'Mamluk Star', 'Zellige', 'Iznik', 'Kufic'],
}

async function open(page: Page, lang: 'ar' | 'en') {
  await page.goto(`/quran/112/1?lang=${lang}&theme=light`)
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.locator('[data-ayah="quran:112:1"]')).toBeVisible()
  await panel.getByTestId('make-cards').click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return page.getByTestId('cards-styles')
}

/** WCAG contrast of two CSS colours (rgb()/rgba() on an opaque ground). */
function contrast(fg: string, bg: string) {
  const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  const lum = (c: number[]) => {
    const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const [a, b] = [lum(rgb(fg)), lum(rgb(bg))]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

for (const lang of ['ar', 'en'] as const)
  test(`the designs in two rows, named, with the chosen one previewed (${lang})`, async ({ page }) => {
    const group = await open(page, lang)
    const radios = group.getByRole('radio')
    await expect(radios).toHaveCount(NAMES[lang].length)
    await expect(group.locator('img')).toHaveCount(NAMES[lang].length, { timeout: 45_000 })
    // each design's name under its cover, as the interface writes it
    expect(await group.locator('.cd-style-name').allTextContents()).toEqual(NAMES[lang])
    for (let i = 0; i < NAMES[lang].length; i++) await expect(radios.nth(i)).toHaveAccessibleName(NAMES[lang][i])
    // two rows of five, every one on the screen's width
    const boxes = await radios.evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).map((r) => [Math.round(r.top), r.left, r.right]))
    expect(new Set(boxes.map((b) => b[0])).size).toBe(2)
    for (const [, l, r] of boxes) expect(l >= 0 && r <= 390).toBe(true)
    // the names at AA contrast on their buttons, chosen or not
    for (const b of await radios.all()) {
      const [fg, bg] = await b.evaluate((x) => [getComputedStyle(x.querySelector('.cd-style-name')!).color, getComputedStyle(x).backgroundColor])
      expect(contrast(fg, bg), await b.textContent()).toBeGreaterThanOrEqual(4.5)
    }
    // one stop in the tab order; the arrows move the choice and the focus; Home and End
    const first = radios.nth(0)
    await radios.nth(3).click()
    await expect(radios.nth(3)).toHaveAttribute('aria-checked', 'true')
    expect(await radios.evaluateAll((xs) => xs.filter((x) => x.getAttribute('tabindex') === '0').length)).toBe(1)
    await radios.nth(3).focus()
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight')
    await expect(radios.nth(4)).toHaveAttribute('aria-checked', 'true')
    await expect(radios.nth(4)).toBeFocused()
    await page.keyboard.press('Home')
    await expect(first).toHaveAttribute('aria-checked', 'true')
    await page.keyboard.press('End')
    await expect(radios.nth(NAMES[lang].length - 1)).toHaveAttribute('aria-checked', 'true')
    // the chosen design larger, before the buttons, with its name
    const preview = page.getByTestId('cards-style-preview')
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'kufic')
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    await expect(preview).toHaveAttribute('data-style', 'kufic')
    await expect(preview.locator('img')).toBeVisible()
    await expect(preview.locator('figcaption')).toHaveText(lang === 'ar' ? 'المعاينة: كوفي' : 'Preview: Kufic')
    const above = await page.evaluate(() => {
      const f = document.querySelector('[data-testid="cards-style-preview"]')!.getBoundingClientRect().top
      const b = document.querySelector('[data-testid="cards-save"]')!.getBoundingClientRect().top
      return f < b
    })
    expect(above).toBe(true)
    const shot = lang === 'ar' ? process.env.CARDS_PICKER_SHOT : process.env.CARDS_PICKER_SHOT_EN
    if (shot) {
      await radios.nth(5).click()
      await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      await expect(preview.locator('img')).toBeVisible()
      await page.locator('.cd-pick').scrollIntoViewIfNeeded()
      fs.mkdirSync(path.dirname(shot), { recursive: true })
      await page.locator('.cd-pick').screenshot({ path: shot })
    }
  })

// Add-on 0072-add112 §6: the picker keeps the last design chosen, for the next set and after the app is opened again.
test('the last design chosen is the one chosen next time (a new design, «كوفي»)', async ({ page }) => {
  let group = await open(page, 'ar')
  await group.getByRole('radio', { name: 'كوفي', exact: true }).click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'kufic')
  await page.reload()
  await page.locator('dialog.sheet[open]').getByTestId('make-cards').click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  group = page.getByTestId('cards-styles')
  await expect(group.getByRole('radio', { name: 'كوفي', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'kufic')
})
