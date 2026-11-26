import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// The ornament bands edge to edge on whole motifs, add-on 0072-add254 §2 (Talal 26 November: «أبغاه من أول الصفحة لين
// آخرها يكون خط مكتمل»). The bands of the app:
//   1. the band over «يومك» (band.webp, sky-full.css; the looks «السماء» and «السماء المرسومة»): from the page's left
//      edge to its right edge (the screen on a phone, the page's column on the iPad), a whole number of half tiles;
//   2. the sheets' gilded band (Tashjir, components/Ornaments.tsx, at the top of every sheet): the sheet's width inside
//      its 1 px edge, a whole number of vine tiles from the tile's middle to the tile's middle (the vine crossing its axis,
//      the flowers clear of the sheet's rounded corners, which clip the rope's two ends as they clip the sheet).
// At 375, 390 and 430 wide and on the iPad (820 and 1024). BANDS_SHOTS=<dir> saves each band at each width.
//   npm run build:native, then vite preview; BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/bands-0072-add254.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'the mobile project (the iPad widths set their own viewport)')

const SHOTS = process.env.BANDS_SHOTS ?? ''
const WIDTHS = [
  [375, 667],
  [390, 844],
  [430, 932],
  [820, 1180],
  [1024, 1366],
] as const
const FILE = { w: 1800, h: 176 }

async function open(page: Page, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h })
  await page.clock.install({ time: new Date('2026-10-25T10:00:00+03:00') })
  await page.clock.resume()
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  // the band over «يومك» is «السماء»'s (since add-on 0072-add255 §2 the default «السماء في المحراب» heads «يومك» with its
  // surah-header band instead): «السماء» chosen
  await page.addInitScript(() => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look: 'sky' })))
  await page.goto('/?lang=ar')
  await page.locator('.sc-shortcuts.is-ringed .sc-head').waitFor({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
}

for (const [w, h] of WIDTHS) {
  test(`the band over «يومك» at ${w}: edge to edge of the page, whole motifs at both ends`, async ({ page }) => {
    await open(page, w, h)
    const head = page.locator('.sc-shortcuts.is-ringed .sc-head')
    await head.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(300)
    const r = await head.evaluate((el) => {
      const hr = el.getBoundingClientRect()
      const cs = getComputedStyle(el, '::before')
      const col = document.querySelector<HTMLElement>('.column')!.getBoundingClientRect()
      return {
        left: hr.left + parseFloat(cs.left),
        right: hr.right - parseFloat(cs.right),
        top: hr.top + parseFloat(cs.top),
        height: parseFloat(cs.height),
        img: cs.backgroundImage,
        pos: cs.backgroundPosition,
        size: cs.backgroundSize,
        repeat: cs.backgroundRepeat,
        col: { left: col.left, right: col.right },
        vw: innerWidth,
        sw: document.documentElement.scrollWidth,
      }
    })
    expect(r.img).toContain('band.webp')
    // the page's edges: the screen on a phone; on the iPad the page is its column (the sky and every card stand in it;
    // centred at 820, beside the app's side panel at 1024), and the band runs from its one edge to the other
    if (w < 700) {
      expect(r.left).toBeCloseTo(0, 0)
      expect(r.right).toBeCloseTo(w, 0)
    } else {
      expect(Math.abs(r.left - r.col.left)).toBeLessThan(1)
      expect(Math.abs(r.right - r.col.right)).toBeLessThan(1)
    }
    expect(r.sw).toBeLessThanOrEqual(r.vw)
    // whole half tiles from the left edge: the file at the band's height, uniformly (no stretch)
    expect(r.pos).toBe('0px 0px')
    expect(r.size).toBe('auto 100%')
    expect(r.repeat).toBe('repeat-x')
    const half = (r.height * FILE.w) / FILE.h / 2
    const n = (r.right - r.left) / half
    expect(Math.abs(n - Math.round(n))).toBeLessThan(0.02)
    expect(Math.abs(r.height - 16)).toBeLessThanOrEqual(16 * (0.5 / Math.round(n)) + 0.01)
    // its middle where the 16 px band's was: 20 px under the head's top
    expect(r.top + r.height / 2).toBeCloseTo((await head.boundingBox())!.y + 20, 0)
    if (SHOTS) {
      await page.screenshot({ path: path.join(SHOTS, `home-band-${w}.png`), clip: { x: 0, y: Math.max(0, r.top - 40), width: w, height: 150 } })
      await page.screenshot({ path: path.join(SHOTS, `home-band-${w}-ends.png`), clip: { x: 0, y: Math.max(0, r.top - 4), width: w, height: r.height + 8 }, scale: 'device' })
    }
  })

  test(`the sheets' gilded band at ${w}: the sheet's width, whole vine tiles`, async ({ page }) => {
    await open(page, w, h)
    await page.locator('header').getByRole('button', { name: 'الإعدادات' }).click()
    const sheet = page.locator('dialog.sheet[open]')
    const band = sheet.locator('.tashjir svg')
    await band.waitFor()
    await page.waitForTimeout(400) // the rise, 0.22 s
    const r = await sheet.evaluate((d) => {
      const s = d.getBoundingClientRect()
      const t = d.querySelector<SVGSVGElement>('.tashjir svg')!
      const b = t.getBoundingClientRect()
      const p = t.querySelector('pattern')!.getAttribute('patternTransform')!
      const rect = t.querySelector('rect[fill^="url(#o"]')!
      return { sheet: { left: s.left, right: s.right, top: s.top }, band: { left: b.left, right: b.right, top: b.top, width: b.width }, p, fillW: Number(rect.getAttribute('width')), border: parseFloat(getComputedStyle(d).borderLeftWidth), vw: innerWidth }
    })
    // the sheet: the screen's width on a phone, the page's column on the iPad; the band its whole inner width
    if (w < 700) {
      expect(r.sheet.left).toBeCloseTo(0, 0)
      expect(r.sheet.right).toBeCloseTo(w, 0)
    }
    expect(Math.abs(r.band.left - (r.sheet.left + r.border))).toBeLessThan(1)
    expect(Math.abs(r.band.right - (r.sheet.right - r.border))).toBeLessThan(1)
    // whole vine tiles (42 wide) across the band's width
    const m = /scale\(([\d.]+)\)/.exec(r.p)!
    const scale = Number(m[1])
    // the band starts at the tile's middle (x = 21 of 42), so it ends there too
    const t = /^translate\((-[\d.]+) [\d.]+\) scale\([\d.]+\)$/.exec(r.p)!
    expect(Number(t[1])).toBeCloseTo(-21 * scale, 1)
    const n = r.fillW / (42 * scale)
    expect(Math.abs(n - Math.round(n))).toBeLessThan(0.01)
    expect(Math.abs(scale - 0.64) / 0.64).toBeLessThanOrEqual(0.5 / Math.round(n) + 0.001)
    if (SHOTS) {
      await page.screenshot({ path: path.join(SHOTS, `sheet-band-${w}.png`), clip: { x: 0, y: Math.max(0, r.sheet.top - 30), width: w, height: 110 } })
      await page.screenshot({ path: path.join(SHOTS, `sheet-band-${w}-ends.png`), clip: { x: Math.max(0, r.sheet.left - 4), y: Math.max(0, r.sheet.top - 4), width: Math.min(w, r.sheet.right - r.sheet.left + 8), height: 26 }, scale: 'device' })
    }
  })
}
