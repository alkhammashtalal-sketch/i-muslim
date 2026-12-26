import type { Page } from '@playwright/test'

// The home's look a spec was written for (web/src/v2/home/sky/look.ts). Since add-on 0072-add255 §2 the default is
// «السماء في المحراب» (`mihrab`), and before it add220 §4 made it «السماء»: a spec of «الأصلي»'s date card (`.day-date`)
// or of «السماء»'s full sky names its look, as e2e/v2-0072-home-cards.spec.ts and the add255 band specs do. The look is
// merged into the stored settings before the page's own scripts, and into every later write of them that names no look
// (a spec's own seeding, or the app's, which never writes the default), so a spec's other settings stay as they are.
// «الأصلي» was removed by Talal's word of 16 December (sky/look.ts RETIRED_LOOKS): a stored one now opens on the default.
// A spec written for its date card and «يومك» as they were pins «عنكبوت خليل» instead, the nearest look that keeps both
// (today's YourDay and `.day-date`, wcard.css), with the instrument's window above them.
export async function pinLook(page: Page, look: 'khalil' | 'sky' | 'mihrab' = 'khalil') {
  await page.addInitScript((look) => {
    const key = 'imuslim.settings.v1'
    const withLook = (v: string) => {
      try {
        const s = JSON.parse(v) as Record<string, unknown> | null
        return s && typeof s === 'object' && !('look' in s) ? JSON.stringify({ ...s, look }) : v
      } catch {
        return v
      }
    }
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
      return set.call(this, k, k === key && this === window.localStorage ? withLook(String(v)) : v)
    }
    const now = localStorage.getItem(key)
    localStorage.setItem(key, now ?? '{}')
  }, look)
}

/** Opens the settings from the page as it stands: «السماء في المحراب» draws its own settings button in its hero and
 *  hides the app's top bar once its chunk is in, so the button is taken only when the page's look has settled (the
 *  first visible one could otherwise be the top bar's, about to be hidden). */
export async function openSettings(page: Page) {
  const buttons = page.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]')
  const shown = async () => {
    for (const b of await buttons.all()) if (await b.isVisible()) return b
    return null
  }
  let last: Awaited<ReturnType<typeof shown>> = null
  for (let i = 0; i < 100; i++) {
    const b = await shown()
    // on the home under the default look (nothing stored, or «mihrab»), only the mihrab's own button
    const mihrab = await page.evaluate(() => {
      let look: unknown
      try {
        look = JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}')?.look
      } catch {
        look = undefined
      }
      // a conversation on «/» shows the app's top bar, not the mihrab's hero
      const talking = !!document.querySelector('.turn')
      return location.pathname === '/' && !talking && (look === undefined || look === 'mihrab')
    })
    if (b && (!mihrab || (await b.getAttribute('data-testid')) === 'mihrab-settings')) {
      if (last && (await b.evaluate((x, y) => x === y, await last.elementHandle()))) return b.click()
      last = b
    }
    await page.waitForTimeout(150)
  }
  const there = await buttons.evaluateAll((l) => l.map((e) => `${e.getAttribute('data-testid') ?? 'the bar’s'}${e.checkVisibility() ? '' : ' (hidden)'}`))
  throw new Error(`no settings button settled on the page (${there.join(', ') || 'none there'}; the page: ${await page.evaluate(() => [...document.querySelectorAll('main, .mh-page, [role=alert], .error')].map((e) => `${e.tagName}.${e.className}`).join(' > ') || document.body.innerText.slice(0, 200))})`)
}
