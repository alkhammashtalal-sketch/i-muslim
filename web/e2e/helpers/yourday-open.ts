import { expect, type Page } from '@playwright/test'

// «يومك» since add-on 0072-add177 §0 (Talal, 15 November 20:44): every card folded by default, its one line the card's
// header. A spec about a card's own contents opens it first, as the reader does: one tap on its line.
export async function openCard(page: Page, id: string, timeout = 20_000) {
  const head = page.locator(`.yd-frame[data-card="${id}"] > .yd-kc[aria-expanded]`)
  await expect(head).toBeVisible({ timeout })
  if ((await head.getAttribute('aria-expanded')) === 'false') await head.click()
  await expect(head).toHaveAttribute('aria-expanded', 'true')
}

/** A card of «يومك» at the expanded size («مختصر / موسّع» in «ترتيب», web/src/v2/home/yourday/model.ts setSize), as a
 *  reader who chose it: since add-on 0072-add220 §3 the folded card draws the large widget's pages (NameWCard.tsx and
 *  its kin), and the expanded size draws the whole card as before (NameOfDay.tsx: `NameCard mode="home"`). A spec of
 *  the whole card on the home seeds that choice before the page's scripts, unless the spec stored a layout itself. The
 *  layout's key and version are model.ts LAYOUT_KEY and LAYOUT_VERSION (3, add220 §2). */
export async function expandCard(page: Page, ...ids: string[]) {
  await page.addInitScript((ids) => {
    const key = 'muslim.home.cards.v1'
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ cards: ids.map((id) => ({ id, on: true, size: 'expanded' })), tilesOff: [], v: 3 }))
  }, ids)
}
