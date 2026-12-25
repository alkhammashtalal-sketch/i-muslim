import { expect, type Locator, type Page } from '@playwright/test'

// «…» of the reading screen (approved by Talal 24 December 2026, reader-1224): the options that stood as buttons before
// the first ayah («خيارات التلاوة», «تغيير القارئ», «طريقة القراءة», «المصاحف», «القراءات», «الخط والحجم», «تنزيل») are
// its rows now, each opening the sheet it always opened. The specs of those sheets reach them through here.

/** Opens «…» and gives its sheet. */
export async function openOptions(page: Page): Promise<Locator> {
  await page.getByTestId('reading-options').click()
  const sheet = page.locator('dialog[open]').filter({ has: page.getByTestId('reading-options-sheet') })
  await expect(sheet).toBeVisible()
  return sheet
}

/** Opens «…» and presses one row: the row's own sheet takes its place. */
export async function openRow(page: Page, id: 'reciter' | 'mode' | 'masahif' | 'qiraat' | 'display' | 'repeat' | 'start' | 'about') {
  await openOptions(page)
  await page.getByTestId(`open-${id}`).click()
  await expect(page.getByTestId('reading-options-sheet')).toHaveCount(0)
}

/** «طريقة القراءة»: the page, or the ayat. */
export async function chooseMode(page: Page, mode: 'mushaf' | 'ayah') {
  await openRow(page, 'mode')
  await page.getByTestId(`mode-${mode}`).click()
}

/** Closes the sheet that is up. */
export async function closeSheet(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
}

/** «عن هذه الطبعة والتلاوة»: the recitation's source, a link with the reciter's name (it stood under «استمع»). */
export async function openCredit(page: Page): Promise<Locator> {
  await openRow(page, 'about')
  return page.getByTestId('about-reading').locator('.listen-credit a')
}
