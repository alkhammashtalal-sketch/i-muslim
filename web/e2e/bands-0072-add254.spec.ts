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
// On the iPad, Talal's decision 4 (26 November 23:03: «شريط الزخرفة في الآيباد من حافة الشاشة للحافة والمحتوى في
// العمود»; components/bleed.ts): every band runs from the screen's left edge to its right edge on whole motifs, the
// content stays in the column. Checked at 768, 820 and 1024 upright and 1024, 1180 and 1366 lying, in every look's
// bands (the default's band with the golden Kaaba, the Codex and Sky looks' bands, «السماء»'s). Where the side panel
// shows (1000 px and wider) the band stops at the panel's inner edge and never crosses its text (the coordinator's
// follow-up, 27 November). The sheets keep their form (a centred card on the iPad, add252), their band its width.
//   npm run build:native, then vite preview; BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/bands-0072-add254.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'the mobile project (the iPad widths set their own viewport)')

const SHOTS = process.env.BANDS_SHOTS ?? ''
const WIDTHS = [
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
  [820, 1180],
  [1024, 1366],
  [1024, 768],
  [1180, 820],
  [1366, 1024],
] as const
const IPAD = 700
const FILE = { w: 1800, h: 176 }

async function open(page: Page, w: number, h: number, look = 'sky', lang = 'ar') {
  await page.setViewportSize({ width: w, height: h })
  await page.clock.install({ time: new Date('2026-10-25T10:00:00+03:00') })
  await page.clock.resume()
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  // the band over «يومك» is «السماء»'s (since add-on 0072-add255 §2 the default «السماء في المحراب» heads «يومك» with its
  // surah-header band instead): «السماء» chosen
  await page.addInitScript(([look, lang]) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look })), [look, lang])
  await page.goto(`/?lang=${lang}`)
  await page.locator('.sc-shortcuts.is-ringed .sc-head').waitFor({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
}

/** The page's content box: the home scroll's content box, which must be the column's (inside its 10 px sides). */
async function contentBox(page: Page) {
  return page.evaluate(() => {
    const col = document.querySelector<HTMLElement>('.shell > .column')!
    const sc = document.querySelector<HTMLElement>('.scroll.is-home')!
    const c = col.getBoundingClientRect(), r = sc.getBoundingClientRect(), cs = getComputedStyle(sc), cc = getComputedStyle(col)
    return {
      col: { left: c.left + parseFloat(cc.paddingLeft), right: c.right - parseFloat(cc.paddingRight), width: c.width },
      content: { left: r.left + parseFloat(cs.paddingLeft), right: r.left + sc.clientWidth - parseFloat(cs.paddingRight) },
      vw: document.documentElement.clientWidth,
      sw: document.documentElement.scrollWidth,
      bleed: document.documentElement.hasAttribute('data-bleed'),
    }
  })
}
/** Where a band on the home runs: the screen's two edges, but on the side panel's side its inner edge, where it shows. */
async function bandSpan(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const col = document.querySelector<HTMLElement>('.shell > .column')!.getBoundingClientRect()
    const aside = document.querySelector<HTMLElement>('.shell > .aside')
    const p = aside && getComputedStyle(aside).display !== 'none' ? aside.getBoundingClientRect() : null
    let left = 0
    let right = vw
    if (p && p.width > 0) {
      if (p.left >= col.right) right = p.left
      else if (p.right <= col.left) left = p.right
    }
    return { left, right, panel: p ? { left: p.left, right: p.right } : null }
  })
}
async function expectContentInColumn(page: Page, w: number) {
  const b = await contentBox(page)
  // the column: 480 px on the iPad, the screen on a phone; the content in it, inside the scroll's 10 px sides
  expect(b.col.width).toBe(w < IPAD ? w : 480)
  expect(Math.abs(b.content.left - (b.col.left + 10))).toBeLessThan(1)
  expect(Math.abs(b.content.right - (b.col.right - 10))).toBeLessThan(1)
  expect(b.bleed).toBe(w >= IPAD)
  expect(b.sw).toBeLessThanOrEqual(b.vw)
}

for (const [w, h] of WIDTHS) for (const lang of w < IPAD ? ['ar'] : ['ar', 'en']) {
  test(`the band over «يومك» at ${w}×${h} (${lang}): edge to edge of the screen, whole motifs at both ends`, async ({ page }) => {
    await open(page, w, h, 'sky', lang)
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
    // the screen's edges, on a phone (the column) and on the iPad (decision 4: the band past the column, which stays);
    // beside the side panel, its inner edge
    const span = await bandSpan(page)
    if (w >= 1000) expect(span.panel).not.toBeNull()
    expect(Math.abs(r.left - span.left)).toBeLessThan(1)
    expect(Math.abs(r.right - span.right)).toBeLessThan(1)
    expect(r.sw).toBeLessThanOrEqual(r.vw)
    await expectContentInColumn(page, w)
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
      const tag = w < IPAD ? `${w}` : `sky-${lang}-${w}x${h}`
      await page.screenshot({ path: path.join(SHOTS, `home-band-${tag}.png`), clip: { x: 0, y: Math.max(0, r.top - 40), width: w, height: 150 } })
      await page.screenshot({ path: path.join(SHOTS, `home-band-${tag}-ends.png`), clip: { x: 0, y: Math.max(0, r.top - 4), width: w, height: r.height + 8 }, scale: 'device' })
      if (w >= IPAD) await page.screenshot({ path: path.join(SHOTS, `screen-${tag}.png`) })
    }
  })

  if (lang === 'ar') test(`the sheets' gilded band at ${w}×${h}: the sheet's width, whole vine tiles`, async ({ page }) => {
    await open(page, w, h)
    await page.getByRole('button', { name: 'الإعدادات' }).filter({ visible: true }).first().click()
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
    // the sheet: the screen's width on a phone, the page's column on the iPad (its own centred card: the sheets keep
    // their form, add252); the band its whole inner width
    if (w < IPAD) {
      expect(r.sheet.left).toBeCloseTo(0, 0)
      expect(r.sheet.right).toBeCloseTo(w, 0)
    } else expect(Math.abs(r.sheet.right - r.sheet.left - 480)).toBeLessThan(1)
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
      if (w >= IPAD) await page.screenshot({ path: path.join(SHOTS, `sheet-${w}x${h}.png`) })
      await page.screenshot({ path: path.join(SHOTS, `sheet-band-${w}${w < IPAD ? '' : `x${h}`}.png`), clip: { x: 0, y: Math.max(0, r.sheet.top - 30), width: w, height: 110 } })
      await page.screenshot({ path: path.join(SHOTS, `sheet-band-${w}${w < IPAD ? '' : `x${h}`}-ends.png`), clip: { x: Math.max(0, r.sheet.left - 4), y: Math.max(0, r.sheet.top - 4), width: Math.min(w, r.sheet.right - r.sheet.left + 8), height: 26 }, scale: 'device' })
    }
  })
}

// The looks of add255 (the default «السماء في المحراب», the Codex and Sky looks): the row of the golden Kaaba and the
// band.webp bands under the question box and over the colophon. On the iPad (decision 4) each from the screen's left
// edge to its right edge, a whole number of half tiles from the left edge at a uniform scale near its phone height, the
// Kaaba on the column's middle, the content in the column. On a phone they are as before (the phone references).
const LOOKS = ['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3'] as const
const SHOT_LOOKS = new Set(['mihrab', 'codex2', 'sky1'])
for (const [w, h] of WIDTHS.filter(([w]) => w >= IPAD))
  for (const look of LOOKS)
    for (const lang of SHOT_LOOKS.has(look) ? ['ar', 'en'] : ['ar']) {
      test(`the bands of «${look}» at ${w}×${h} (${lang}): screen edge to screen edge, whole motifs, the content in the column`, async ({ page }) => {
        await open(page, w, h, look, lang)
        await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 30_000 })
        await page.waitForTimeout(500)
        const bands = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.scroll.is-home .mh-orn, .scroll.is-home .mh-orn-band')]
            .filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0)
            .map((e) => {
              const r = e.getBoundingClientRect(), cs = getComputedStyle(e)
              return { cls: e.className, left: r.left, right: r.right, top: r.top, h: r.height, base: parseFloat(cs.getPropertyValue('--band-base')), pos: cs.backgroundPosition, size: cs.backgroundSize, img: cs.backgroundImage }
            }),
        )
        expect(bands.length).toBeGreaterThan(0)
        const span = await bandSpan(page)
        if (w >= 1000) expect(span.panel).not.toBeNull()
        for (const b of bands) {
          expect(b.img, b.cls).toContain('band.webp')
          // the screen's edges; beside the side panel its inner edge (the band never crosses the panel's text)
          expect(Math.abs(b.left - span.left), b.cls).toBeLessThan(1)
          expect(Math.abs(b.right - span.right), b.cls).toBeLessThan(1)
          expect(b.pos, b.cls).toBe('0px 0px')
          expect(b.size, b.cls).toBe('auto 100%')
          const half = (b.h * FILE.w) / FILE.h / 2
          const n = (b.right - b.left) / half
          expect(Math.abs(n - Math.round(n)), b.cls).toBeLessThan(0.02)
          expect(Math.abs(b.h - b.base), b.cls).toBeLessThanOrEqual(b.base * (0.5 / Math.round(n)) + 0.01)
        }
        // the golden Kaaba on the column's middle
        // (the looks without the Kaaba's band: codex1, the Sky looks)
        const medalAt = page.locator('.scroll.is-home .mh-medal-at')
        if (await medalAt.count()) {
          const medal = (await medalAt.boundingBox())!
          const b = await contentBox(page)
          expect(Math.abs(medal.x + medal.width / 2 - (b.col.left + b.col.right) / 2)).toBeLessThan(1)
        }
        await expectContentInColumn(page, w)
        if (SHOTS) {
          await page.screenshot({ path: path.join(SHOTS, `screen-${look}-${lang}-${w}x${h}.png`) })
          let i = 0
          for (const b of bands) {
            i++
            await page.evaluate((y) => document.querySelector('.scroll.is-home')!.scrollBy(0, y - innerHeight / 2), b.top)
            await page.waitForTimeout(250)
            await page.screenshot({ path: path.join(SHOTS, `band-${look}-${lang}-${w}x${h}-${i}.png`) })
            await page.evaluate(() => document.querySelector('.scroll.is-home')!.scrollTo(0, 0))
            await page.waitForTimeout(150)
          }
        }
      })
    }
