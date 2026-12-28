import { expect, test, type Page } from '@playwright/test'
import { pinLook } from './helpers/look'

// «السماء» on the home, add-on 0072-add247 §2 (Talal on build 31: «فيه رعشة … ما في تحرك سموث», «الخط حق الزخرفة مقصوص
// من الجوانب»): the sky scrolls with the page in the same frame (the web view carries it; no script follows the scroll a
// frame late), the date block's lines fade under the header instead of being cut at its edge, the cap comes in behind
// the header when the sky has passed, and the ornament band over «يومك» runs from edge to edge at every width.
//   npm run build:native, then vite preview; BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/sky-scroll-0072-add247.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

async function open(page: Page, own: boolean, at = '2026-10-25T22:30:00+03:00') {
  if (own) {
  await page.context().addInitScript(() => {
    ;(window as unknown as { __frames: unknown }).__frames = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)]
  })
  }
  await page.clock.install({ time: new Date(at) })
  await page.clock.resume()
  if (own) {
  await page.context().addInitScript(() => {
    const w = window as unknown as { __frames: [typeof requestAnimationFrame, typeof cancelAnimationFrame] }
    window.requestAnimationFrame = w.__frames[0]
    window.cancelAnimationFrame = w.__frames[1]
  })
  }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  // «السماء», the default this spec was written for (add220 §4); the default is «السماء في المحراب» since add255 §2
  await pinLook(page, 'sky')
  await page.goto('/?lang=ar')
  await page.locator('[data-testid=sky-full]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sf-base')
    return !!c && c.width > 200 && !document.querySelector('.sf-wait')
  }, null, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
}

for (const own of [false, true])
  test(`probe: the cap after two frames, forty times, ${own ? 'the browser’s own frames' : 'the clock’s frames'}`, async ({ page }) => {
    test.setTimeout(120_000)
    await open(page, own)
    const late = await page.evaluate(async () => {
      const sc = document.querySelector<HTMLElement>('main.scroll')!
      const cap = document.querySelector<HTMLElement>('[data-testid=sky-cap]')!
      const two = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      let n = 0
      for (let i = 0; i < 40; i++) {
        sc.scrollTop = 0
        await new Promise((r) => setTimeout(r, 120))
        sc.scrollTop = 900
        await two()
        if (getComputedStyle(cap).opacity !== '1') n++
        await new Promise((r) => setTimeout(r, 40 + i * 3))
      }
      return n
    })
    console.log(`PROBE ${own ? 'own' : 'clock'}: late ${late} of 40`)
    if (own) expect(late).toBe(0)
  })
