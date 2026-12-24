// Add-on 0072-add271 (go.md, 2 December 09:10; Talal's picture IMG_0412): under the question box of the home, a strip
// of pre-written suggested questions the finger drags (config/suggestions-more.ts), in place of the one chip that
// repeated the box's own suggestion. Held here in Arabic, English and Urdu, at 390 and 320 wide and at the largest text:
// - many chips, none of them the box's turning suggestions, the order the same all day and another the next day;
// - from the line's start (the right in Arabic and Urdu), dragged towards its end, a chip to the start at a time;
// - the end faded where more follow; every chip 44 pt tall at least, whole on one line;
// - inside the frame, and clear of the floating bar; a tap asks that question.
//   BASE_URL=http://localhost:<port> [STRIP_SHOTS=<dir>] [STRIP_LOOK=1] npx playwright test e2e/ask-strip-0072-add271.spec.ts --project mobile
import { expect, test, type Page } from '@playwright/test'
import { SUGGESTIONS } from '../src/config/suggestions'
import { pastWelcome } from './past-welcome'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.STRIP_SHOTS ?? ''
const LOOK = process.env.STRIP_LOOK === '1'
type L = 'ar' | 'en' | 'ur'

async function open(page: Page, lang: L, width: number, big: boolean, day = '2026-12-02T09:00:00+03:00') {
  await page.setViewportSize({ width, height: 844 })
  await page.clock.install({ time: new Date(day) })
  await page.addInitScript((l) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false })), lang)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await pastWelcome(page)
  await page.goto('/')
  await page.locator('.ask-card textarea#q').waitFor()
  await page.evaluate(() => document.fonts.ready)
  // the phone's Text Size as the app reads it (src/text-size.ts), at Apple's AX3, 200 %
  if (big) await page.evaluate(() => document.documentElement.style.setProperty('--phone-scale', '2'))
  const frame = page.getByTestId('mihrab-ask')
  await frame.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }))
  await page.waitForTimeout(300)
  return frame
}

for (const lang of ['ar', 'en', 'ur'] as L[])
  for (const width of [390, 320])
    for (const big of [false, true])
      test(`the strip, ${lang}, ${width}, ${big ? '200 %' : 'normal text'}`, async ({ page }) => {
        const frame = await open(page, lang, width, big)
        if (SHOTS) await frame.screenshot({ path: `${SHOTS}/strip-${lang}-${width}${big ? '-big' : ''}.png` })
        if (LOOK) return
        const strip = page.getByTestId('mihrab-ask-strip')
        const chips = strip.getByTestId('mihrab-ask-chip')
        const texts = await chips.allTextContents()
        expect(texts.length).toBeGreaterThanOrEqual(10)
        // add-on 0072-add286 §3: the box shows the short «اكتب سؤالك» alone, and its four examples are in the strip
        const placeholder = await page.locator('.ask-card textarea#q').getAttribute('placeholder')
        for (const q of SUGGESTIONS[lang]) expect(texts).toContain(q)
        for (const q of texts) expect(q).not.toBe(placeholder)
        // each chip 44 pt tall at least, its words on one line
        for (const b of await chips.evaluateAll((els) => els.map((e) => ({ h: e.getBoundingClientRect().height, one: e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(e).whiteSpace === 'nowrap' }))))
          expect(b.h >= 44 && b.one).toBe(true)
        // the start: the first chip at the strip's start edge, the right in Arabic and Urdu
        const g = await strip.evaluate((s) => {
          const r = s.getBoundingClientRect()
          const c = s.querySelector('button')!.getBoundingClientRect()
          return { right: r.right - c.right, left: c.left - r.left, mask: getComputedStyle(s).maskImage || getComputedStyle(s).webkitMaskImage, dir: getComputedStyle(s).direction }
        })
        if (lang === 'en') expect(g.left).toBeLessThan(12)
        else expect(g.right).toBeLessThan(12)
        expect(g.mask).toContain('linear-gradient')
        // held by a touch (add-on 0072-add286 §4: it drifts by itself until then), dragged towards the end, it moves, and snaps
        await strip.dispatchEvent('pointerdown')
        const moved = await strip.evaluate(async (s) => {
          const before = s.scrollLeft
          s.scrollBy({ left: getComputedStyle(s).direction === 'rtl' ? -160 : 160, behavior: 'instant' as ScrollBehavior })
          await new Promise((r) => setTimeout(r, 150))
          return { before, after: s.scrollLeft, snap: getComputedStyle(s).scrollSnapType }
        })
        expect(moved.after).not.toBe(moved.before)
        expect(moved.snap).toContain('x')
        // inside the frame, and clear of the floating bar
        const fr = (await frame.boundingBox())!
        const sr = (await strip.boundingBox())!
        expect(sr.x).toBeGreaterThanOrEqual(fr.x - 0.5)
        expect(sr.x + sr.width).toBeLessThanOrEqual(fr.x + fr.width + 0.5)
        const nav = page.locator('.v2-nav')
        if (await nav.isVisible()) {
          const nr = (await nav.boundingBox())!
          expect(sr.y + sr.height <= nr.y || sr.y >= nr.y + nr.height).toBe(true)
        }
      })

test('the order: the same all day, another the next day', async ({ page, browser }) => {
  await open(page, 'ar', 390, false, '2026-12-02T09:00:00+03:00')
  const a = await page.getByTestId('mihrab-ask-chip').allTextContents()
  const p2 = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await open(p2, 'ar', 390, false, '2026-12-02T21:00:00+03:00')
  const b = await p2.getByTestId('mihrab-ask-chip').allTextContents()
  const p3 = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await open(p3, 'ar', 390, false, '2026-12-03T09:00:00+03:00')
  const c = await p3.getByTestId('mihrab-ask-chip').allTextContents()
  if (LOOK) return
  expect(b).toEqual(a)
  expect(c).not.toEqual(a)
  expect([...c].sort()).toEqual([...a].sort())
})

test('a tap asks that question', async ({ page }) => {
  await open(page, 'ar', 390, false)
  const chip = page.getByTestId('mihrab-ask-chip').first()
  const q = (await chip.textContent())!
  if (LOOK) return
  await chip.click()
  // the conversation opens on that question (its turn reads «أنت: …»; the server is not reached here)
  await expect(page.getByRole('log').getByText(q)).toBeVisible()
  await expect(page.getByTestId('mihrab-ask-strip')).toHaveCount(0)
})
