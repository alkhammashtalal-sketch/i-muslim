import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Add-on 0072-add107 §1, add-on 0072-add163 §٤, add-on 0072-add169 §١: the builder's design picker «اختر تصميمك» with the
// designs (twenty-three since the new «إزنيق», src/v2/cards/model.ts STYLES) in one row that scrolls sideways, each a
// small fan of its cards (drawSwatch) with its name and its line
// under it; the chosen design is the fan's (no larger copy of it any more: the fan is the preview); a radio group the
// keyboard moves through; the names at AA contrast; the four shapes and «حجم الخط في البطاقات».
// CARDS_PICKER_SHOT=<file> saves a screenshot of the picker.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-picker --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
// the ayah's panel from the rows D1 is loaded from (as v2-0072-cards-illuminated), so the picker runs on vite dev too
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'sura']))
const NAMES = {
  ar: ['المخطوطة', 'الورق', 'الهندسة', 'تذهيب', 'ورق الذهب', 'تشجير', 'النجمة المملوكية', 'زليج', 'إزنيق', 'إزنيق الكلاسيكي', 'كوفي', 'الروشان', 'الرقعة', 'الليل', 'المحراب', 'الرخام', 'الصحراء', 'البسيط', 'الفجر', 'الواحة', 'النستعليق', 'الأندلس', 'المسجد النبوي'],
  en: ['Manuscript', 'Paper', 'Geometry', 'Illumination', 'Gold leaf', 'Floral Gilding', 'Mamluk Star', 'Zellige', 'Iznik', 'Iznik · Classic', 'Kufic', 'Roshan', 'Ruqʿa', 'Night', 'Mihrab', 'Marble', 'Desert', 'Simple', 'Dawn', 'Oasis', 'Nastaliq', 'Andalus', "The Prophet's Mosque"],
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
  test(`every design in one row, named, the chosen one in the fan (${lang})`, async ({ page }) => {
    const group = await open(page, lang)
    const radios = group.getByRole('radio')
    await expect(radios).toHaveCount(NAMES[lang].length)
    await expect(group.locator('img')).toHaveCount(NAMES[lang].length, { timeout: 90_000 })
    // each design's name under its cover, as the interface writes it
    expect(await group.locator('.cd-style-name').allTextContents()).toEqual(NAMES[lang])
    for (let i = 0; i < NAMES[lang].length; i++) await expect(radios.nth(i)).toHaveAccessibleName(NAMES[lang][i])
    // one row that scrolls sideways inside the sheet (the page itself never wider than the screen); «المخطوطة» first
    const boxes = await radios.evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).map((r) => [Math.round(r.top), r.left, r.right]))
    expect(new Set(boxes.map((b) => b[0])).size).toBe(1)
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
    // the chosen design is the fan's: no larger copy of it under the choices (add-on 0072-add169 §١)
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'madinah') // the last («المسجد النبوي», add-on 0072-add204)
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    await expect(page.getByTestId('cards-style-preview')).toHaveCount(0)
    const shot = lang === 'ar' ? process.env.CARDS_PICKER_SHOT : process.env.CARDS_PICKER_SHOT_EN
    if (shot) {
      await radios.nth(5).click()
      await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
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
  await expect(group.locator('img')).toHaveCount(NAMES.ar.length, { timeout: 90_000 })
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
    for (const name of ['تذهيب', 'الروشان', 'المحراب', 'الفجر']) {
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

// Every design at every size (add-on 0072-add273 §4, Talal 2 December 15:40: «every approved design shows and is chosen at
// every size; one that does not suit a size shows and says so, never hidden»), in place of decision 72's square without
// «زليج» and «إزنيق»: in the square the three say «لا يسع هذه المجموعة» of every set, and chosen, the set is drawn in a last
// resort with the line that names both. And decision 72 as it stands: a design whose frame does not hold the set says it on
// its swatch before it is chosen (a description of the button: its name stays the design's), the builder's own line after it.
test('the square offers every design, «زليج» and the two «إزنيق» with their line; a swatch says it before it is chosen when its frame does not hold the set', async ({ page }) => {
  const group = await open(page, 'ar')
  const tabs = page.locator('.cd-pick .rd-tabs').first().getByRole('tab')
  const strip = page.getByTestId('cards-preview')
  await tabs.nth(3).click()
  await expect(strip).toHaveAttribute('data-shape', 'square')
  await expect(group).toHaveAttribute('data-count', String(NAMES.ar.length))
  await expect(group.getByRole('radio')).toHaveCount(NAMES.ar.length)
  expect(await group.locator('.cd-style-name').allTextContents()).toEqual(NAMES.ar)
  await expect(group.locator('img')).toHaveCount(NAMES.ar.length, { timeout: 90_000 })
  // every design measured for this set and shape: the line on exactly the swatches that do not hold it
  await expect(group).toHaveAttribute('data-measured', 'true', { timeout: 90_000 })
  for (const b of await group.getByRole('radio').all()) {
    const no = (await b.getAttribute('data-fits')) === 'false'
    await expect(b.getByTestId('cards-style-nofit')).toHaveCount(no ? 1 : 0)
    if (no) await expect(b).toHaveAccessibleDescription('لا يسع هذه المجموعة')
  }
  for (const name of ['زليج', 'إزنيق', 'إزنيق الكلاسيكي']) {
    const b = group.getByRole('radio', { name, exact: true })
    await expect(b).toHaveAccessibleDescription('لا يسع هذه المجموعة')
    await b.click()
    await expect(b).toHaveAttribute('aria-checked', 'true')
    const line = page.getByTestId('cards-style-unfit')
    await expect(line).toContainText(`«${name}»`)
    const drawn = (await line.getAttribute('data-drawn'))!
    expect(['manuscript', 'paper', 'geometry'], name).toContain(drawn)
    await expect(line).toContainText(`«${await group.locator(`[data-style="${drawn}"] .cd-style-name`).textContent()}»`)
    await expect(strip).toHaveAttribute('data-style', drawn)
    await expect(strip).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  }
  // the post offers the same, in the same order
  await tabs.nth(0).click()
  await expect(strip).toHaveAttribute('data-shape', 'post')
  await expect(group).toHaveAttribute('data-count', String(NAMES.ar.length))
  expect(await group.locator('.cd-style-name').allTextContents()).toEqual(NAMES.ar)
})
