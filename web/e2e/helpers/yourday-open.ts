import { expect, type Page } from '@playwright/test'

// «يومك» since add-on 0072-add177 §0 (Talal, 15 November 20:44): every card folded by default, its one line the card's
// header. A spec about a card's own contents opens it first, as the reader does: one tap on its line.
export async function openCard(page: Page, id: string, timeout = 20_000) {
  const head = page.locator(`.yd-frame[data-card="${id}"] > .yd-kc[aria-expanded]`)
  await expect(head).toBeVisible({ timeout })
  if ((await head.getAttribute('aria-expanded')) === 'false') await head.click()
  await expect(head).toHaveAttribute('aria-expanded', 'true')
}
