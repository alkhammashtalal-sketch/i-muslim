import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// The visual lock of the first thing the reader sees (add-on 0072-add28 §4, 0072-add29 §5; CLAUDE.md §8): the welcome
// page, its language picker, and the first screen of «يومك» down to the blue date card, at the two phone sizes, against
// reference images taken from build 17 (1071514), the build Talal approved; since decision 260(أ) the first screen of
// «يومك» ends at the foot of «السماء», the default top (its four references in first-screen-lock.json «home-1.3»). The run fails when one of them changes by
// more than a small amount. The references in e2e/v2-0072-first-screen-lock.spec.ts-snapshots/ change only with an
// approval line from the coordinator in relay, named in e2e/first-screen-lock.json (worker/test/first-screen-lock.test.ts
// checks their hashes against it).
// Run on the app's own build (npm run build:native, then vite preview): BASE_URL=http://localhost:<port>.
// The day is fixed and the network refused, so the sky, the date and the cards are the same on every run.

// The references are the mobile project's (…-mobile-darwin.png): a desktop run would write new ones, so it skips
// (the mobile project is the one with isMobile, playwright.config.ts).
test.skip(({ isMobile }) => !isMobile, 'the lock references are mobile-only')

const SIZES = [
  ['16promax', 440, 956, 3],
  ['se', 375, 667, 2],
] as const
const DAY = new Date('2026-10-25T10:00:00+03:00')
const DIFF = { maxDiffPixelRatio: 0.01, animations: 'disabled' as const, caret: 'hide' as const }

/** `look`: the reader's chosen look. Since add-on 0072-add255 §2 the default is «السماء في المحراب», so the references of
 *  «السماء» (home-1.3, merge32-1.3.1, add254) are checked with «السماء» chosen; the new default has its own (add255). */
async function quiet(page: Page, seen: boolean, look?: string) {
  await page.clock.install({ time: DAY })
  if (look) await page.addInitScript((look) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look })), look)
  // Nothing leaves the page: the server, the fonts' and the images' own origins are the page's, so they still load.
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => r.abort())
  if (seen) await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  else await page.addInitScript(() => localStorage.removeItem('muslim.welcome.v1'))
}

/** The top of «يومك» drawn, the end of its first screen: «السماء», the default look since add-on 0072-add220 §4, with the
 *  dates in its sky (the blue date card is hidden under it, decision 257(ب)); its four references taken again under
 *  decision 260(أ) (first-screen-lock.json «home-1.3»). Under «الأصلي» the blue date card stays the end. */
async function topOf(page: Page) {
  const sky = page.locator('[data-testid=sky-full]')
  await sky.waitFor({ timeout: 15000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sf-base')
    return !!c && c.width > 200 && !document.querySelector('.sf-wait')
  }, null, { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.day-date')).toBeHidden()
  return sky
}

for (const [name, width, height, scale] of SIZES)
  test.describe(`the first screens on ${name}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale, storageState: { cookies: [], origins: [] } })

    test('the welcome page as in build 17: «العربية» and «ابدأ»', async ({ page }) => {
      await quiet(page, false)
      await page.goto('/?lang=ar')
      await page.locator('.wl-drawn').waitFor({ timeout: 15000 })
      await expect(page.locator('.wl-start')).toBeVisible()
      await expect(page.locator('.wl-lang')).toBeVisible()
      await page.clock.runFor(1500)
      // B8 (first-screen-lock.json «welcome-flower-140»): a flower-arch build has its own references; since
      // «welcome-island-140» (Talal 15 December 10:45) the flower arch is the default, so the default build is checked
      // against them, and welcome-16promax / welcome-se stay the garden's (a VITE_WELCOME_DESIGN=premium build)
      const flower = (await page.locator('.wl').getAttribute('data-design')) === 'flower'
      await expect(page).toHaveScreenshot(`welcome${flower ? '-flower' : ''}-${name}.png`, DIFF)
    })

    test('the language picker from the welcome page, as in build 17', async ({ page }) => {
      await quiet(page, false)
      await page.goto('/?lang=ar')
      await page.locator('.wl-drawn').waitFor({ timeout: 15000 })
      await page.locator('.wl-lang').click()
      await page.clock.runFor(1500)
      await expect(page).toHaveScreenshot(`language-${name}.png`, DIFF)
    })

    // Add-on 0072-add177 §0 (Talal, 15 November 20:44; the approval line in e2e/first-screen-lock.json, «قرار طلال 15/11
    // 20:44 (0072-add177 §٠)»): every card of «يومك» folded. Above the top's foot nothing changes: the region is compared
    // pixel by pixel with the approved «today» reference (build 17's until decision 260(أ), the sky's since: the count
    // of differing pixels, written to the run, at most the lock's own tolerance); the cards under it are the next
    // reference, scrolled to the top's foot.
    test('«يومك» under its top with every card folded, and above it the approved first screen’s pixels (add177 §0, decision 260(أ))', async ({ page, request }) => {
      // The folded cards include «الحديث القدسي لليوم» and the hadith of the day, which the app carries only when it was
      // built with data/processed (scripts/ingest/qudsi-bundle.mjs and hadith-day-bundle.mjs, --if-data): a build without
      // it drops both cards and this reference differs by 17% (stage D, 26 Nov). Say so instead of a picture diff.
      for (const f of ['/qudsi/ar.json', '/hadith-day/ar.json', '/offline/manifest.json']) {
        const r = await request.get(f)
        expect(r.ok() && (r.headers()['content-type'] ?? '').includes('json'), `${f}: run on build:native made with data/processed (link data/processed in the worktree)`).toBe(true)
      }
      await quiet(page, true, 'sky')
      await page.goto('/?lang=ar')
      const date = await topOf(page)
      await page.clock.runFor(1500)
      const box = (await date.boundingBox())!
      const h = Math.min(height, Math.ceil(box.y + box.height))
      const shot = await page.screenshot({ clip: { x: 0, y: 0, width, height: h }, animations: 'disabled', caret: 'hide', scale: 'css' })
      const ref = fs.readFileSync(path.resolve(`e2e/v2-0072-first-screen-lock.spec.ts-snapshots/today-${name}-mobile-darwin.png`))
      // both images decoded by the same canvas, every pixel's four channels compared
      const { diff, total, same } = await page.evaluate(async ([a, b]) => {
        const load = (src: string) => new Promise<HTMLImageElement>((ok, ko) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, onerror: ko, src }))
        const [x, y] = await Promise.all([load(a), load(b)])
        const px = (im: HTMLImageElement) => {
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d', { colorSpace: 'srgb' })!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, c.width, c.height).data
        }
        const p = px(x)
        const q = px(y)
        let d = 0
        for (let i = 0; i < p.length; i += 4) if (p[i] !== q[i] || p[i + 1] !== q[i + 1] || p[i + 2] !== q[i + 2] || p[i + 3] !== q[i + 3]) d++
        return { diff: d, total: p.length / 4, same: x.naturalWidth === y.naturalWidth && x.naturalHeight === y.naturalHeight }
      }, [`data:image/png;base64,${ref.toString('base64')}`, `data:image/png;base64,${shot.toString('base64')}`] as const)
      expect(same).toBe(true)
      test.info().annotations.push({ type: 'pixels above the top’s foot that differ from the approved reference', description: `${diff} of ${total}` })
      console.log(`${name}: pixels above the top's foot that differ from the approved reference: ${diff} of ${total}`)
      expect(diff / total).toBeLessThanOrEqual(DIFF.maxDiffPixelRatio)
      // the cards: each a folded line, none opened
      await expect(page.locator('.yd-body')).toHaveCount(0)
      await page.evaluate((y) => {
        const s = document.querySelector('[data-testid=sky-full]')!.closest('.scroll') as HTMLElement | null
        if (s) s.scrollTop += y
        else window.scrollBy(0, y)
      }, Math.floor(box.y + box.height))
      await page.clock.runFor(500)
      await expect(page).toHaveScreenshot(`today-cards-${name}.png`, DIFF)
    })

    test('the first screen of «يومك» down to its top’s foot, as approved (build 17, then «السماء» by decision 260(أ))', async ({ page }) => {
      await quiet(page, true, 'sky')
      await page.goto('/?lang=ar')
      const date = await topOf(page)
      await page.clock.runFor(1500)
      const box = (await date.boundingBox())!
      await expect(page).toHaveScreenshot(`today-${name}.png`, { ...DIFF, clip: { x: 0, y: 0, width, height: Math.min(height, Math.ceil(box.y + box.height)) } })
    })

    // Add-on 0072-add255 §2 (Talal, 26 November 14:19 «موافق», 14:25 «نضيفها في 1.3.1»; the coordinator's line in
    // first-screen-lock.json «add255»): the new default «السماء في المحراب», its first screen as approved. The welcome and
    // the language picker above are untouched (0 pixels).
    test('the first screen of «يومك» under the new default «السماء في المحراب» (add255)', async ({ page }) => {
      await quiet(page, true)
      await page.goto('/?lang=ar')
      await page.locator('[data-testid=mihrab-hero]').waitFor({ timeout: 15000 })
      await page.evaluate(() => document.fonts.ready)
      await page.clock.runFor(5000)
      await expect(page.locator('.day-date')).toBeHidden()
      await expect(page).toHaveScreenshot(`today-mihrab-${name}.png`, DIFF)
    })
  })

// add-on 0072-add29 §5: the app comes up with no network and with a slow one within two seconds; nothing at launch waits
// for the network. A later launch of the app shows the whole welcome again (Talal, 1 November 12:31, add-on 0072-add62
// §1, in place of «يومك» at once): the installed app is emulated (display-mode: standalone), as the iOS app.
for (const net of ['none', 'slow'] as const)
  test.describe(`launch with ${net === 'none' ? 'no network' : 'a slow network'}`, () => {
    test.use({ storageState: { cookies: [], origins: [] } })
    const cut = async (page: Page) => {
      const away = /^https?:\/\/(?!localhost|127\.0\.0\.1)|\/api\//
      if (net === 'none') await page.route(away, (r) => r.abort())
      else await page.route(away, async (r) => (await new Promise((s) => setTimeout(s, 8000)), r.abort()))
    }
    test('first run: the welcome with «ابدأ» within two seconds', async ({ page }) => {
      await cut(page)
      const t0 = Date.now()
      await page.goto('/?lang=ar', { waitUntil: 'commit' })
      await expect(page.locator('.wl-start')).toBeVisible({ timeout: 2000 })
      expect(Date.now() - t0).toBeLessThan(2500)
    })
    test('a later launch of the app: the welcome with «ابدأ» again within two seconds, then «يومك»', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('muslim.welcome.v1', '1')
        const mm = window.matchMedia.bind(window)
        window.matchMedia = (q: string) =>
          q === '(display-mode: standalone)'
            ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } as MediaQueryList)
            : mm(q)
      })
      await cut(page)
      const t0 = Date.now()
      await page.goto('/?lang=ar', { waitUntil: 'commit' })
      await expect(page.locator('.wl-start')).toBeVisible({ timeout: 2000 })
      expect(Date.now() - t0).toBeLessThan(2500)
      await page.locator('.wl-start').click()
      await expect(page.locator('#q')).toBeVisible({ timeout: 2000 })
    })
  })

// The lock's own record is read by the worker test; here only that it exists beside the references.
test('the lock record exists', () => {
  expect(fs.existsSync(path.resolve('e2e/first-screen-lock.json'))).toBe(true)
})
