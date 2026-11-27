import { expect, test } from '@playwright/test'
import { pinLook } from './helpers/look'

// «الأصلي»'s home (its date card `.day-date`), the look this spec was written for: the default is «السماء في المحراب»
// since add-on 0072-add255 §2 (e2e/helpers/look.ts)
test.beforeEach(({ page }) => pinLook(page))

// The later interface languages (shared/langs.ts; add-on 0072-add130 §2, add-on 0072-add152 §3): the language list
// in the settings with each name in its own script and a search (§3 ب), by keyboard as well as by touch; picking a
// built language turns the interface into it, right to left for Persian, with its own digits (§1); Chinese with the
// tag that names its characters; Russian, which waited for Talal's word on its QuranEnc key, is built since add-on
// 0072-add158 §1.6.
test.use({ serviceWorkers: 'block' })

test('the picker: search by the language’s own name, pick Persian: the interface right to left, in Persian, Persian digits', async ({ page }) => {
  await page.goto('/language')
  const search = page.getByRole('searchbox')
  await search.fill('فارسی')
  const row = page.locator('button.lp-row', { hasText: 'فارسی' }).first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa')
  await expect(page.locator('header .v2-lang-pill')).toHaveText('فارسی')
  await page.goto('/')
  await expect(page.getByText('از «مسلم» بپرسید').first()).toBeVisible()
  // the date card writes its numbers in Persian digits, never Latin ones
  const date = await page.locator('.day-date').first().innerText()
  expect(date).toMatch(/[۰-۹]/)
  expect(date).not.toMatch(/[0-9٠-٩]/)
})

test('the picker by keyboard alone: type «farsi», Tab to the result, Enter', async ({ page }) => {
  await page.goto('/language')
  await page.getByRole('searchbox').focus()
  await page.keyboard.type('farsi')
  const row = page.locator('button.lp-row', { hasText: 'فارسی' }).first()
  await expect(row).toBeVisible()
  // the result is a button with its state for screen readers
  await expect(row).toHaveAttribute('aria-pressed', 'false')
  for (let i = 0; i < 6 && !(await row.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(row).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa')
})

test('Chinese: the interface in simplified characters, lang="zh-Hans", left to right', async ({ page }) => {
  await page.goto('/?lang=zh')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByText('向“穆斯林”提问').first()).toBeVisible()
  await page.goto('/quran')
  await expect(page.getByText('章目录').or(page.getByText('章')).first()).toBeVisible()
})

test('Russian is built (add-on 0072-add158 §1.6): the picker finds «Русский», the interface turns Russian and stays so', async ({ page }) => {
  await page.goto('/language')
  await page.getByRole('searchbox').fill('Русский')
  const row = page.locator('button.lp-row', { hasText: 'Русский' }).first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await expect(page.getByText('Спросите «Муслим»').first()).toBeVisible()
})
