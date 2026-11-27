import { expect, test } from '@playwright/test'
import { pinLook } from './helpers/look'

// «الأصلي»'s home (its date card `.day-date`), the look this spec was written for: the default is «السماء في المحراب»
// since add-on 0072-add255 §2 (e2e/helpers/look.ts)
test.beforeEach(({ page }) => pinLook(page))

// The second wave of interface languages (add-on 0072-add152 §3 ب3; shared/langs.ts, wave 2): the picker finds each by
// its own name or its English one, and picking one turns the interface into it. Central Kurdish (Sorani) is written in
// Arabic script, right to left, with Arabic-Indic digits and the tag ckb (its content code stays the sources' «ku»);
// Japanese carries lang="ja" so the system draws its characters in Japanese forms; Italian, which waited for Talal's word
// on its QuranEnc key, is built since add-on 0072-add158 §1.6.
test.use({ serviceWorkers: 'block' })

test('the picker: search by the language’s own name, pick Tamil: the interface in Tamil, left to right', async ({ page }) => {
  await page.goto('/language')
  await page.getByRole('searchbox').fill('தமிழ்')
  const row = page.locator('button.lp-row', { hasText: 'தமிழ்' }).first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.locator('header .v2-lang-pill')).toHaveText('தமிழ்')
  await page.goto('/')
  await expect(page.getByText('«முஸ்லிம்» இடம் கேளுங்கள்').first()).toBeVisible()
})

test('the picker by keyboard alone: type «sorani», Tab to the result, Enter: Central Kurdish right to left, tag ckb, Arabic-Indic digits', async ({ page }) => {
  await page.goto('/language')
  await page.getByRole('searchbox').focus()
  await page.keyboard.type('sorani')
  const row = page.locator('button.lp-row', { hasText: 'کوردی' }).first()
  await expect(row).toBeVisible()
  await expect(row).toHaveAttribute('aria-pressed', 'false')
  for (let i = 0; i < 6 && !(await row.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(row).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ckb')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.goto('/')
  await expect(page.getByText('لە «مسلم» بپرسن').first()).toBeVisible()
  // the date card writes its numbers in Arabic-Indic digits, never Latin or Persian ones; where the engine has no
  // Central Kurdish dates (Chrome, Android's WebView) the month is Iraqi Arabic's (تشرين الثاني), not «نوفمبر»
  const date = await page.locator('.day-date').first().innerText()
  expect(date).toMatch(/[٠-٩]/)
  expect(date).not.toMatch(/[0-9۰-۹]/)
  expect(date).not.toMatch(/نوفمبر|أكتوبر|ديسمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر/)
  await page.goto('/quran')
  await expect(page.getByText('پێڕستی سورەتەکان').first()).toBeVisible()
})

test('Japanese: lang="ja", left to right, the interface in Japanese', async ({ page }) => {
  await page.goto('/?lang=ja')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByText('「ムスリム」に質問する').first()).toBeVisible()
  await page.goto('/quran')
  await expect(page.getByText('スーラ一覧').first()).toBeVisible()
})

test('Filipino by its English name: «Tagalog» finds it, the tag is fil', async ({ page }) => {
  await page.goto('/language')
  await page.getByRole('searchbox').fill('Tagalog')
  const row = page.locator('button.lp-row', { hasText: 'Filipino' }).first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil')
})

test('Italian is built (add-on 0072-add158 §1.6): the picker finds «Italiano», the interface turns Italian and stays so', async ({ page }) => {
  await page.goto('/language')
  await page.getByRole('searchbox').fill('Italiano')
  const row = page.locator('button.lp-row', { hasText: 'Italiano' }).first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await expect(page.getByText('Chiedi a «Muslim»').first()).toBeVisible()
})

test('Yoruba and Azerbaijani dates never fall to the device language: the date card has no Arabic letters on an Arabic phone', async ({ page }) => {
  for (const code of ['yo', 'az']) {
    await page.goto(`/?lang=${code}`)
    await expect(page.locator('html')).toHaveAttribute('lang', code)
    const date = await page.locator('.day-date').first().innerText()
    expect(date, code).not.toMatch(/[\u0600-\u06FF]/)
    expect(date, code).not.toMatch(/\bM\d+\b|\bFri\b/)
  }
})
