import type { Page } from '@playwright/test'

// The home's look a spec was written for (web/src/v2/home/sky/look.ts). Since add-on 0072-add255 §2 the default is
// «السماء في المحراب» (`mihrab`), and before it add220 §4 made it «السماء»: a spec of «الأصلي»'s date card (`.day-date`)
// or of «السماء»'s full sky names its look, as e2e/v2-0072-home-cards.spec.ts and the add255 band specs do. The look is
// merged into the stored settings before the page's own scripts, so a spec's other settings stay as they are.
export async function pinLook(page: Page, look: 'original' | 'sky' | 'mihrab' = 'original') {
  await page.addInitScript((look) => {
    const key = 'imuslim.settings.v1'
    let s: Record<string, unknown> = {}
    try {
      s = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}
    } catch {
      s = {}
    }
    if (s.look !== look) localStorage.setItem(key, JSON.stringify({ ...s, look }))
  }, look)
}
