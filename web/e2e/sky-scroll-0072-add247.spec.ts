import { expect, test, type Page } from '@playwright/test'
import { pinLook } from './helpers/look'

// «السماء» on the home, add-on 0072-add247 §2 (Talal on build 31: «فيه رعشة … ما في تحرك سموث», «الخط حق الزخرفة مقصوص
// من الجوانب»): the sky scrolls with the page in the same frame (the web view carries it; no script follows the scroll a
// frame late), the date block's lines fade under the header instead of being cut at its edge, the cap comes in behind
// the header when the sky has passed, and the ornament band over «يومك» runs from edge to edge at every width.
//   npm run build:native, then vite preview; BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/sky-scroll-0072-add247.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

async function open(page: Page, at = '2026-10-25T22:30:00+03:00') {
  // The browser's own frames for the page and for this check, as on a phone: the clock below puts frames of its own in their place, told by a
  // timer, and two of those can pass before the browser has drawn one and told of the scroll (run 52356468512: the cap still 0 after two)
  await page.context().addInitScript(() => {
    const w = window as unknown as { __frames: unknown; __framesOf: string }
    w.__framesOf = String(window.requestAnimationFrame) // (read before the binding: a bound function says «native code» whatever it is)
    w.__frames = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)]
  })
  await page.clock.install({ time: new Date(at) })
  await page.clock.resume()
  await page.context().addInitScript(() => {
    const w = window as unknown as { __frames: [typeof requestAnimationFrame, typeof cancelAnimationFrame] }
    window.requestAnimationFrame = w.__frames[0]
    window.cancelAnimationFrame = w.__frames[1]
  })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  // «السماء», the default this spec was written for (add220 §4); the default is «السماء في المحراب» since add255 §2
  await pinLook(page, 'sky')
  await page.goto('/?lang=ar')
  const own = await page.evaluate(() => {
    const w = window as unknown as { __frames: unknown[]; __framesOf: string }
    return window.requestAnimationFrame === w.__frames[0] ? w.__framesOf : 'the clock’s'
  })
  expect(own, 'the browser’s own frames').toContain('[native code]')
  await page.locator('[data-testid=sky-full]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sf-base')
    return !!c && c.width > 200 && !document.querySelector('.sf-wait')
  }, null, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
}

test('the sky moves with the page in the same frame: set the scroll, and before any frame runs it is already there', async ({ page }) => {
  await open(page)
  const drift = await page.evaluate(() => {
    const sc = document.querySelector<HTMLElement>('main.scroll')!
    const sky = document.querySelector<HTMLElement>('[data-testid=sky-full-back]')!
    const sec = document.querySelector<HTMLElement>('[data-testid=sky-full]')!
    const gap = () => sky.getBoundingClientRect().top - sec.getBoundingClientRect().top
    const rest = gap()
    const out: number[] = []
    for (const y of [40, 120, 260, 400, 180, 0]) {
      sc.scrollTop = y
      out.push(Math.abs(gap() - rest)) // read at once: no requestAnimationFrame has run since the scroll
    }
    return { out, transform: getComputedStyle(sky).transform, inScroll: sky.parentElement === sc }
  })
  expect(drift.inScroll).toBe(true)
  expect(drift.transform).toBe('none')
  for (const d of drift.out) expect(d).toBeLessThan(0.5)
})

test('at rest nothing moved: the sky reaches the screen’s top behind the header, the date block where it was', async ({ page }) => {
  await open(page)
  const g = await page.evaluate(() => {
    const col = document.querySelector<HTMLElement>('.column')!.getBoundingClientRect()
    const sky = document.querySelector<HTMLElement>('[data-testid=sky-full-back]')!.getBoundingClientRect()
    const head = document.querySelector<HTMLElement>('.topbar.v2')!.getBoundingClientRect()
    const city = document.querySelector<HTMLElement>('.sf-date > :first-child')!.getBoundingClientRect()
    const hit = document.elementFromPoint(head.right - 30, head.top + head.height / 2)
    return { skyTop: sky.top - col.top, cityBelowHead: city.top - head.bottom, headOnTop: !!hit?.closest('.topbar') }
  })
  expect(g.skyTop).toBe(0)
  expect(g.cityBelowHead).toBeGreaterThan(0)
  expect(g.headOnTop).toBe(true)
})

test('a line fades as it slides under the header, and the cap comes in when the sky has passed', async ({ page }) => {
  await open(page)
  const at = (y: number) =>
    page.evaluate(async (y) => {
      document.querySelector<HTMLElement>('main.scroll')!.scrollTop = y
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const o = (s: string) => Number(getComputedStyle(document.querySelector<HTMLElement>(s)!).opacity)
      return { city: o('.sf-date > :first-child'), cap: o('[data-testid=sky-cap]') }
    }, y)
  const top = await at(0)
  expect(top.city).toBe(1)
  expect(top.cap).toBe(0)
  const mid = await at(160)
  expect(mid.city).toBe(0)
  expect(mid.cap).toBe(0)
  const deep = await at(900)
  expect(deep.cap).toBe(1)
  expect(await page.evaluate(() => 'lookCapped' in document.documentElement.dataset)).toBe(true)
})

for (const [w, h] of [
  [375, 667],
  [390, 844],
  [430, 932],
  [820, 1180],
] as const)
  test(`the ornament band over «يومك» runs from edge to edge of the page at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await open(page)
    const r = await page.evaluate(() => {
      const head = document.querySelector<HTMLElement>('.sc-shortcuts.is-ringed .sc-head')!
      head.scrollIntoView({ block: 'center' })
      const hr = head.getBoundingClientRect()
      const cs = getComputedStyle(head, '::before')
      const col = document.querySelector<HTMLElement>('.column')!.getBoundingClientRect()
      return { left: hr.left + parseFloat(cs.left), right: hr.right - parseFloat(cs.right), colLeft: col.left, colRight: col.right, img: cs.backgroundImage, sw: document.documentElement.scrollWidth, vw: innerWidth }
    })
    expect(r.img).toContain('band.webp')
    // on the iPad the band runs from the screen's edge to its edge (Talal's decision 4, 26 November; components/bleed.ts,
    // e2e/bands-0072-add254.spec.ts), the content in the column; on the phone the column is the screen
    const [L, R] = w >= 700 ? [0, r.vw] : [r.colLeft, r.colRight]
    expect(Math.abs(r.left - L)).toBeLessThan(1)
    expect(Math.abs(r.right - R)).toBeLessThan(1)
    expect(r.sw).toBeLessThanOrEqual(r.vw)
  })
