import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Add-on 0072-add107 §1, add-on 0072-add163 §٤: the builder's design picker with the twenty designs, in two rows that
// scroll sideways, each its real cover small and its name under it; the chosen design larger before «احفظ الكل»; a
// radio group the keyboard moves through; the names at AA contrast; the four shapes and «حجم الخط في الكروت».
// CARDS_PICKER_SHOT=<file> saves a screenshot of the picker.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-picker --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
// the ayah's panel from the rows D1 is loaded from (as v2-0072-cards-illuminated), so the picker runs on vite dev too
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'sura']))
const NAMES = {
  ar: ['المخطوطة', 'الورق', 'الهندسة', 'تذهيب', 'ورق الذهب', 'تشجير', 'النجمة المملوكية', 'زليج', 'إزنيق', 'كوفي', 'السدو', 'الرقعة', 'الليل', 'المحراب', 'الرخام', 'الصحراء', 'البسيط', 'الفجر', 'الواحة', 'النستعليق'],
  en: ['Manuscript', 'Paper', 'Geometry', 'Illumination', 'Gold leaf', 'Floral Gilding', 'Mamluk Star', 'Zellige', 'Iznik', 'Kufic', 'Sadu weave', 'Ruqʿa', 'Night', 'Mihrab', 'Marble', 'Desert', 'Simple', 'Dawn', 'Oasis', 'Nastaliq'],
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
  test(`the twenty designs in two rows, named, with the chosen one previewed (${lang})`, async ({ page }) => {
    const group = await open(page, lang)
    const radios = group.getByRole('radio')
    await expect(radios).toHaveCount(NAMES[lang].length)
    await expect(group.locator('img')).toHaveCount(NAMES[lang].length, { timeout: 90_000 })
    // each design's name under its cover, as the interface writes it
    expect(await group.locator('.cd-style-name').allTextContents()).toEqual(NAMES[lang])
    for (let i = 0; i < NAMES[lang].length; i++) await expect(radios.nth(i)).toHaveAccessibleName(NAMES[lang][i])
    // two rows that scroll sideways inside the sheet (the page itself never wider than the screen); «المخطوطة» first
    const boxes = await radios.evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).map((r) => [Math.round(r.top), r.left, r.right]))
    expect(new Set(boxes.map((b) => b[0])).size).toBe(2)
    expect(await group.evaluate((g) => g.scrollWidth > g.clientWidth + 100)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true')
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
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'nastaliq')
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    await expect(preview).toHaveAttribute('data-style', 'nastaliq')
    await expect(preview.locator('img')).toBeVisible()
    await expect(preview.locator('figcaption')).toHaveText(lang === 'ar' ? 'المعاينة: النستعليق' : 'Preview: Nastaliq')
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

// Add-on 0072-add112 §6 (and 0072-add163 §٤): the picker keeps the last design chosen, for the next set and after the
// app is opened again, and the font size with it; the chosen design brought into view.
test('the last design chosen is the one chosen next time (a new design, «الواحة»), and the font size', async ({ page }) => {
  let group = await open(page, 'ar')
  await group.getByRole('radio', { name: 'الواحة', exact: true }).click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'oasis')
  await page.getByTestId('cards-size').getByRole('tab', { name: 'أكبر' }).click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  await page.reload()
  await page.locator('dialog.sheet[open]').getByTestId('make-cards').click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  group = page.getByTestId('cards-styles')
  const oasis = group.getByRole('radio', { name: 'الواحة', exact: true })
  await expect(oasis).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'oasis')
  await expect(page.getByTestId('cards-size').getByRole('tab', { name: 'أكبر' })).toHaveAttribute('aria-selected', 'true')
  await expect(group.locator('img')).toHaveCount(20, { timeout: 90_000 })
  // brought into view in the sideways scroll
  const [l, r, gl, gr] = await oasis.evaluate((x) => {
    const a = x.getBoundingClientRect()
    const g = x.parentElement!.getBoundingClientRect()
    return [a.left, a.right, g.left, g.right]
  })
  expect(l >= gl - 1 && r <= gr + 1).toBe(true)
})

// Add-on 0072-add163 §٤ الوضوح 2: four shapes, «قصة إنستغرام» and «سناب» each 9:16; a few designs drawn at each, the set
// made in the design chosen (no switch to «المخطوطة»).
test('the four shapes, and a few designs drawn in each, none switched', async ({ page }) => {
  const group = await open(page, 'ar')
  const tabs = page.locator('.cd-pick .rd-tabs').first().getByRole('tab')
  await expect(tabs).toHaveText(['منشور ٣:٤', 'قصة إنستغرام', 'سناب', 'مربع'])
  for (const [k, shape] of [[1, 'story'], [2, 'snap'], [3, 'square'], [0, 'post']] as const) {
    await tabs.nth(k).click()
    for (const name of ['تذهيب', 'السدو', 'المحراب', 'الفجر']) {
      await group.getByRole('radio', { name, exact: true }).click()
      const strip = page.getByTestId('cards-preview')
      await expect(strip).toHaveAttribute('data-shape', shape)
      await expect(strip).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      await expect(page.getByTestId('cards-style-unfit')).toHaveCount(0)
      const fits = await strip.locator('img').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-fits')))
      expect(fits.every((f) => f === 'true'), `${name} ${shape}`).toBe(true)
    }
  }
})

// Decision 72 (the review of add-on 0072-add171): «زليج» and «إزنيق» are not offered in the square, whose window holds
// no set of theirs; and a design whose frame does not hold the set says «لا يسع هذه المجموعة» on its swatch before it is
// chosen (a description of the button: its name stays the design's), the builder's own line after it.
test('the square offers eighteen designs, not «زليج» nor «إزنيق»; a swatch says it before it is chosen when its frame does not hold the set', async ({ page }) => {
  const group = await open(page, 'ar')
  const tabs = page.locator('.cd-pick .rd-tabs').first().getByRole('tab')
  await tabs.nth(3).click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-shape', 'square')
  await expect(group).toHaveAttribute('data-count', '18')
  await expect(group.getByRole('radio')).toHaveCount(18)
  expect(await group.locator('.cd-style-name').allTextContents()).toEqual(NAMES.ar.filter((n) => n !== 'زليج' && n !== 'إزنيق'))
  await expect(group.locator('img')).toHaveCount(18, { timeout: 90_000 })
  // every design measured for this set and shape: the line on exactly the swatches that do not hold it
  await expect(group).toHaveAttribute('data-measured', 'true', { timeout: 90_000 })
  for (const b of await group.getByRole('radio').all()) {
    const no = (await b.getAttribute('data-fits')) === 'false'
    await expect(b.getByTestId('cards-style-nofit')).toHaveCount(no ? 1 : 0)
    if (no) await expect(b).toHaveAccessibleDescription('لا يسع هذه المجموعة')
  }
  // the post offers the twenty again
  await tabs.nth(0).click()
  await expect(group).toHaveAttribute('data-count', '20')
  await expect(group.getByRole('radio', { name: 'زليج', exact: true })).toHaveCount(1)
})
