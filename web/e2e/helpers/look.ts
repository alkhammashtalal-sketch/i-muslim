import type { Page } from '@playwright/test'

// The home's look a spec was written for (web/src/v2/home/sky/look.ts). Since add-on 0072-add255 §2 the default is
// «السماء في المحراب» (`mihrab`), and before it add220 §4 made it «السماء»: a spec of «الأصلي»'s date card (`.day-date`)
// or of «السماء»'s full sky names its look, as e2e/v2-0072-home-cards.spec.ts and the add255 band specs do. The look is
// merged into the stored settings before the page's own scripts, and into every later write of them that names no look
// (a spec's own seeding, or the app's, which never writes the default), so a spec's other settings stay as they are.
export async function pinLook(page: Page, look: 'original' | 'sky' | 'mihrab' = 'original') {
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
