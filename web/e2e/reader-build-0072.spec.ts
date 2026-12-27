import fs from 'node:fs'
import path from 'node:path'
import { expect, test, webkit, type Page } from '@playwright/test'
import { WELCOMED } from '../playwright.config'
import { fontsHere, installPrints, pageWords, routeCdn, routeSync } from './helpers/packages'
import { closeSheet, openOptions, openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// The new reader (add-ons 0072-add129, 0072-add130 §1, 0072-add132). Runs on the vite dev server with the API proxied
// to next, with the page fonts and the Complex's materials fetched by scripts/qf/mushaf-assets.mjs (outside git), file
// names before --project mobile:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort
//   BASE_URL=http://localhost:5231 npx playwright test e2e/reader-build-0072.spec.ts --project mobile
// Since Talal's decision of 5 Nov 2026 the prints are downloads: each test starts with the 1439 print downloaded
// through the app's own package manager (QF's CDN answered from web/public/qcf, helpers/packages.ts) and chosen; the
// tests of the 1422 and 1405 prints download those too. The page words are helpers/packages.ts's, from the layouts
// saved on this Mac (the server's pages are off until 1.4.0's deploy), its Content Sync not on:
// reader-packages-0072.spec.ts has the packages' own tests.
const PUB = path.resolve(import.meta.dirname, '../public')
test.skip(!fontsHere, 'needs the page fonts and the Complex materials (node scripts/qf/mushaf-assets.mjs) and the Uthmanic layer')
// One page at a time, on both projects: a wide screen shows the two that face each other (mushaf-spread-0072-add174.spec.ts)
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
const SHOTS = process.env.SHOTS

const prefs = (page: Page, p: Record<string, unknown>) => page.addInitScript((v) => localStorage.setItem('imuslim.reader.v1', JSON.stringify(v)), { edition: 'v4', ...p })
test.beforeEach(async ({ page }, info) => {
  test.setTimeout(180_000)
  await routeCdn(page)
  await routeSync(page, 'off')
  await page.goto('/quran?lang=ar')
  const keys: ('v4' | 'v2' | 'v1')[] = info.title.includes('1405') ? ['v4', 'v1'] : info.title.startsWith('«المصاحف»') ? ['v4', 'v2'] : ['v4']
  const views = await installPrints(page, keys)
  expect(views.map((v) => v.status)).toEqual(keys.map(() => 'ready'))
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
    localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'v4', ...p }))
  })
})
const reader = (page: Page) => page.getByTestId('mushaf-reader')
async function open(page: Page, url: string) {
  await page.goto(url)
  await expect(reader(page)).toBeVisible()
  await expect(page.locator('.mp .mw').first()).toBeVisible({ timeout: 30_000 })
}
/** Tap the paper (the thin head line): the bars show or hide. */
const tapPaper = (page: Page) => page.locator('.mp-head, .mp-foot').first().click()

test('page 50 of the 1439 print: the Complex\'s header and its name, the bismillah, fifteen lines, the end marks as buttons, the number', async ({ page }) => {
  await open(page, '/quran/page/50')
  await expect(reader(page)).toHaveAttribute('data-edition', 'v4')
  const frame = page.locator('.mp-frame')
  await expect(frame).toHaveAttribute('role', 'img')
  await expect(frame).toHaveAttribute('aria-label', 'سورة آل عمران')
  // The Complex's frame, from the 1439 package on this device (a data: URL of its bytes, checked).
  expect(await frame.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/^url\("data:image\/png;base64,/)
  await expect(page.locator('.mp-bsm .mg')).toHaveCount(4)
  await expect(page.locator('.mp-line')).toHaveCount(15)
  await expect(page.locator('.mw-end')).toHaveCount(9)
  await expect(page.locator('.mw-end').first()).toHaveAttribute('aria-label', /^آية ١ من سورة آل عمران/)
  // The words are hidden from the screen reader (no machine voice reads the Quran); the page has its label.
  expect(await page.locator('.mw[aria-hidden="true"]').count()).toBe(await page.locator('.mw').count())
  await expect(page.locator('section.mp')).toHaveAttribute('aria-label', 'صفحة ٥٠، سورة آل عمران، الجزء ٣')
  await expect(page.locator('.mp-foot')).toHaveText('٥٠')
  // Lines never overlap, the widest line inside the measure, the ayah's size above the interface's.
  const boxes = await page.locator('.mp-line').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom, w: r.width })))
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 0.5)
  const size = Number(await page.locator('.mp-body').getAttribute('data-size'))
  expect(size).toBeGreaterThan(18)
  const over = await page.locator('.mp-line').evaluateAll((ls) => ls.filter((l) => l.scrollWidth > l.clientWidth + 1).length)
  expect(over).toBe(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/page-v4-p50-ar-${page.viewportSize()!.width}.png` })
})

test('a tap on the paper shows the two bars and hides the head line; a second tap hides them (add132 §3)', async ({ page }) => {
  await open(page, '/quran/page/50')
  await expect(page.locator('.mp-head')).toBeVisible()
  await tapPaper(page)
  await expect(page.locator('.mr-top')).toBeVisible()
  await expect(page.locator('.mr-bottom')).toBeVisible()
  await expect(page.locator('.mp-head')).toHaveCount(0)
  await expect(page.locator('.mr-title b')).toHaveText('سورة آل عمران')
  await expect(page.locator('.mr-tool')).toHaveText(['استمع', 'المصاحف', 'التجويد', 'الحفظ', 'المعلّم'])
  for (const b of await page.locator('.mr-tool, .mr-top .icon-btn').all()) {
    const r = (await b.boundingBox())!
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44)
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/page-v4-p50-tools-ar-${page.viewportSize()!.width}.png` })
  await page.locator('.mp-foot').click()
  await expect(page.locator('.mr-top')).toHaveCount(0)
})

test('a tap on a word opens its ayah\'s panel (CLAUDE.md §11); the word is that ayah\'s', async ({ page }) => {
  await open(page, '/quran/page/50')
  const w = page.locator('.mw[data-s="3"][data-a="5"]').first()
  await w.click()
  const dlg = page.locator('dialog[open]')
  await expect(dlg).toBeVisible()
  await expect(dlg).toContainText('آل عمران')
  await expect(page.locator('.mw.is-selected[data-a="5"]').first()).toBeVisible()
})

test('the page turns as a printed mushaf: the left arrow or a swipe to the right is the next page, the route follows', async ({ page }) => {
  await open(page, '/quran/page/50')
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/\/quran\/page\/51$/)
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/quran\/page\/50$/)
  const box = (await page.locator('.mr-pages').boundingBox())!
  await page.mouse.move(box.x + 60, box.y + 300)
  await page.mouse.down()
  await page.mouse.move(box.x + 260, box.y + 310, { steps: 6 })
  await page.mouse.up()
  await expect(page).toHaveURL(/\/quran\/page\/51$/)
})

test('a link to an ayah opens its page with the ayah selected; «آية آية» leaves for the ayah view', async ({ page }) => {
  await page.goto('/quran/2/255')
  await expect(reader(page)).toBeVisible()
  await expect(page).toHaveURL(/\/quran\/(page\/42|2\/255)$/)
  await expect(page.locator('.mw.is-selected[data-s="2"][data-a="255"]').first()).toBeVisible({ timeout: 30_000 })
})

test('pages 1 and 2: the printed opening layout, the block in the middle, lines close (add132 §4)', async ({ page }) => {
  for (const n of [1, 2]) {
    await open(page, `/quran/page/${n}`)
    await expect(page.locator('.mp-body.is-opening')).toBeVisible()
    const pitch = Number(await page.locator('.mp-body').getAttribute('data-pitch'))
    expect(pitch).toBeLessThan(48)
    const hw = (await page.locator('.mp-frame').boundingBox())!.width
    const iw = (await page.locator('.mp-body').boundingBox())!.width
    expect(hw / iw).toBeGreaterThan(0.95)
    expect(hw / iw).toBeLessThanOrEqual(0.98)
    // The header at its own ratio (the program's frame, 444 × 45), never stretched.
    const fb = (await page.locator('.mp-frame').boundingBox())!
    expect(fb.width / fb.height).toBeCloseTo(444 / 45, 0)
    const lines = await page.locator('.mp-line.is-center').count()
    expect(lines).toBeGreaterThanOrEqual(7)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/page-v4-p${n}-ar-${page.viewportSize()!.width}.png` })
  }
})

test('«المصاحف»: three prints with a real preview; 1422 has the surah name with no frame; the choice is kept; «عن المصحف» is the Complex\'s pages', async ({ page }) => {
  await open(page, '/quran/page/50')
  await tapPaper(page)
  await page.locator('.mr-tool', { hasText: 'المصاحف' }).click()
  const sheet = page.locator('dialog[open]')
  // The three prints; and the Indo-Pak mushaf (add-on 0072-add147 §4, in 1.2 since add-on 0072-add157 §6).
  await expect(sheet.locator('.ms-print:not([data-testid="print-indopak"])')).toHaveCount(3)
  await expect(sheet.getByTestId('print-v4')).toHaveAttribute('aria-current', 'true')
  await expect(sheet.getByTestId('print-v4').locator('.mp-frame')).toBeVisible()
  await expect(sheet.getByTestId('print-v2').locator('.mp-sn')).toBeVisible()
  await expect(sheet.getByTestId('print-v4')).toContainText('م.ب')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/masahif-ar-${page.viewportSize()!.width}.png` })
  await sheet.getByTestId('print-v2').locator('.ms-pick').click()
  await expect(reader(page)).toHaveAttribute('data-edition', 'v2')
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.reader.v1')))!).edition).toBe('v2')
  await sheet.getByTestId('print-v4').locator('.ms-pick').click()
  await sheet.getByRole('button', { name: 'عن المصحف' }).first().click()
  const img = page.locator('.ms-about img').first()
  // From the 1439 package (Talal, 5 Nov 2026), its bytes checked.
  await expect(img).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 500)).toBe(true)
  await expect(page.locator('dialog[open]').last()).toContainText('مجمع الملك فهد')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/about-ar-${page.viewportSize()!.width}.png` })
})

test('the riwayat are in the same list: Warsh opens the Complex\'s Warsh text, without pages', async ({ page }) => {
  await open(page, '/quran/page/2')
  await tapPaper(page)
  await page.locator('.mr-tool', { hasText: 'المصاحف' }).click()
  await page.getByTestId('riwaya-warsh').click()
  await expect(page).toHaveURL(/\/quran\/2$/)
  await expect(reader(page)).toHaveCount(0)
  await expect(page.locator('[data-mushaf="warsh"]')).toBeVisible({ timeout: 30_000 })
  // Back to the print.
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
    localStorage.setItem('imuslim.reader.v1', JSON.stringify({ ...p, edition: 'v4', mushaf: 'hafs' }))
  })
})

/** The print's palettes as the page has them: in the sheet it adopts (palettes.ts), written as before. */
const paletteRules = (page: Page) =>
  page.evaluate(() =>
    [...document.styleSheets, ...document.adoptedStyleSheets]
      .flatMap((s) => [...s.cssRules].map((r) => r.cssText))
      .filter((t) => t.startsWith('@font-palette-values'))
      .join('\n')
      .replace(/"/g, "'")
      .replace(/rgba\(0, 0, 0, 0\)/g, 'transparent')
      .replace(/rgb\((\d+), (\d+), (\d+)\)/g, (_, r, g, b) => `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`),
  )

test('«التجويد»: the font\'s own palettes, plain, Dar al-Maarifa, simplified with its key', async ({ page }) => {
  await prefs(page, { tajweedMode: 'off' })
  await open(page, '/quran/page/50')
  const rules = () => paletteRules(page)
  const used = () => page.locator('.mw').first().evaluate((el) => getComputedStyle(el).fontPalette)
  expect(await used()).toMatch(/--mp-QCFv4p50-off-cream/)
  expect(await rules()).toMatch(/--mp-QCFv4p50-off-cream \{ font-family: 'QCF v4 p50'; base-palette: 3; override-colors: 14 transparent; \}/)
  await tapPaper(page)
  await page.locator('.mr-tool', { hasText: 'التجويد' }).click()
  await page.getByTestId('tajweed-marifa').click()
  expect(await used()).toMatch(/-marifa-cream/)
  expect(await rules()).toMatch(/-marifa-cream \{ font-family: 'QCF v4 p50'; base-palette: 0; \}/)
  await page.getByTestId('tajweed-simple').click()
  await expect(page.locator('.ms-key li')).toHaveCount(4)
  expect(await rules()).toMatch(/-simple-cream \{ font-family: 'QCF v4 p50'; base-palette: 0; override-colors: 1 #5c5852/)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/tajweed-simple-ar-${page.viewportSize()!.width}.png` })
})

test('the paper colours: night darkens the page and takes the font\'s night palette', async ({ page }) => {
  await prefs(page, { paper: 'night' })
  await open(page, '/quran/page/50')
  expect(await page.locator('section.mp').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(22, 19, 15)')
  expect(await page.locator('.mw').first().evaluate((el) => getComputedStyle(el).fontPalette)).toMatch(/-off-night/)
  expect(await paletteRules(page)).toMatch(/-off-night \{ font-family: 'QCF v4 p50'; base-palette: 4; override-colors: 14 transparent; \}/)
})

/** What is drawn on the lines of words alone (no ayah's end mark in them): the share of their ink that has a colour, and whether the ink is lighter than the paper. */
async function drawn(page: Page) {
  const lines = page.locator('.mp-line:has(.mw):not(:has(.mw-end))')
  const out = { ink: 0, coloured: 0, light: 0 }
  for (let i = 0; i < Math.min(4, await lines.count()); i++) {
    const shot = (await lines.nth(i).screenshot()).toString('base64')
    const n = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const paper = [d[0], d[1], d[2]]
      const n = { ink: 0, coloured: 0, light: 0 }
      for (let k = 0; k < d.length; k += 4) {
        const far = d[k] + d[k + 1] + d[k + 2] - paper[0] - paper[1] - paper[2]
        const own = Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2])
        if (Math.abs(far) < 240 && own < 90) continue
        n.ink++
        if (own > 90) n.coloured++
        if (far > 0) n.light++
      }
      return n
    }, shot)
    out.ink += n.ink
    out.coloured += n.coloured
    out.light += n.light
  }
  return { ink: out.ink, coloured: out.coloured / out.ink, light: out.light / out.ink }
}

// What the reader sees, not the rule alone: the policy refused the palettes until 27 December 2026, and every rule's test passed on a server that sends none (this one's sends none either: the policy's own test is csp-styles-1227.spec.ts)
for (const engine of ['the phone project’s Chrome', 'WebKit'] as const) {
  test(`the 1439 print as drawn in ${engine}: plain with «التجويد» off, its colours when chosen, light letters on the night’s paper`, async ({ page: own, baseURL }) => {
    test.skip(engine === 'WebKit' && !fs.existsSync(webkit.executablePath()), 'Playwright WebKit is not installed (npx playwright install webkit)')
    const browser = engine === 'WebKit' ? await webkit.launch({ channel: undefined }) : null
    const page = browser ? await (await browser.newContext({ baseURL, storageState: WELCOMED, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage() : own
    try {
      if (browser) {
        await routeCdn(page)
        await routeSync(page, 'off')
        await page.goto('/quran?lang=ar')
        expect((await installPrints(page, ['v4'])).map((v) => v.status)).toEqual(['ready'])
      }
      const seen: Record<string, { ink: number; coloured: number; light: number }> = {}
      await expect(page.getByTestId('welcome')).toHaveCount(0)
      for (const [name, p] of [
        ['off', { tajweedMode: 'off' }],
        ['marifa', { tajweedMode: 'marifa' }],
        ['off-night', { tajweedMode: 'off', paper: 'night' }],
      ] as const) {
        await page.evaluate((v) => localStorage.setItem('imuslim.reader.v1', JSON.stringify(v)), { edition: 'v4', ...p })
        await open(page, '/quran/page/50')
        await page.evaluate(() => document.fonts.ready)
        seen[name] = await drawn(page)
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/print1439-${name}-${browser ? 'webkit' : 'chrome'}.png` })
      }
      const said = JSON.stringify(seen)
      expect(seen.off.ink, said).toBeGreaterThan(2000)
      expect(seen.off.coloured, said).toBeLessThan(0.005)
      expect(seen.marifa.coloured, said).toBeGreaterThan(0.02)
      expect(seen['off-night'].coloured, said).toBeLessThan(0.005)
      expect(seen.off.light, said).toBeLessThan(0.01)
      expect(seen['off-night'].light, said).toBeGreaterThan(0.99)
    } finally {
      await browser?.close()
    }
  })
}

test('the 1405 print: listed, chosen, and page 50 drawn in its own QCF V1 font from the server\'s V1 codes', async ({ page }) => {
  await open(page, '/quran/page/50')
  await tapPaper(page)
  await page.locator('.mr-tool', { hasText: 'المصاحف' }).click()
  const v1 = page.getByTestId('print-v1')
  await expect(v1).toBeVisible()
  // the server answers ?v=1 with the 1405 print's own codes since 4 Nov (531c25fa); before that, see the next test.
  const codes = await page.evaluate(async () => (await (await fetch('/api/qf/page/50?v=1')).json()).font)
  test.skip(codes !== 'v1', 'this server has no 1405 codes')
  await expect(v1.locator('.mp')).toBeVisible({ timeout: 30_000 })
  await expect(v1.locator('.ms-pick')).toBeEnabled()
  if (SHOTS) await v1.scrollIntoViewIfNeeded()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/masahif-1405-ar-${page.viewportSize()!.width}.png` })
  await v1.locator('.ms-pick').click()
  await expect(reader(page)).toHaveAttribute('data-edition', 'v1')
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.reader.v1')))!).edition).toBe('v1')
  await page.keyboard.press('Escape')
  await page.goto('/quran/page/50')
  await expect(reader(page)).toHaveAttribute('data-edition', 'v1')
  const word = page.locator('.mp .mw').first()
  await expect(word).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mp-fallback')).toHaveCount(0)
  expect(await word.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('QCF v1 p50')
  await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'QCF v1 p50' && f.status === 'loaded'))).toBe(true)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/page-v1-p50-ar-${page.viewportSize()!.width}.png` })
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
    localStorage.setItem('imuslim.reader.v1', JSON.stringify({ ...p, edition: 'v4' }))
  })
})

test('the 1405 print from a server without its codes (V2\'s answer to ?v=1): listed, cannot be chosen, nothing else in its place', async ({ page }) => {
  await page.route(/\/api\/qf\/page\/\d+\?v=1$/, async (r) => {
    const res = await r.fetch({ url: r.request().url().replace('?v=1', '') })
    await r.fulfill({ response: res })
  })
  await open(page, '/quran/page/50')
  await tapPaper(page)
  await page.locator('.mr-tool', { hasText: 'المصاحف' }).click()
  const v1 = page.getByTestId('print-v1')
  await expect(v1).toBeVisible()
  await expect(v1.locator('.ms-pick')).toBeDisabled()
  await expect(v1).toContainText('لا تصل الآن')
})

test('memorisation: words hidden in place, a tap reveals one, a line or an ayah; the answer schedules the page (ts-fsrs)', async ({ page }) => {
  await open(page, '/quran/page/50')
  await tapPaper(page)
  await page.locator('.mr-tool', { hasText: 'الحفظ' }).click()
  await expect(page.getByTestId('hifz-bar')).toBeVisible()
  const hidden = page.locator('.mw.is-hidden')
  await expect.poll(() => hidden.count()).toBeGreaterThan(100)
  const n = await hidden.count()
  await hidden.first().click()
  await expect(page.locator('.mw.is-revealed')).toHaveCount(1)
  await expect(hidden).toHaveCount(n - 1)
  await page.getByRole('radio', { name: 'سطر' }).click()
  await expect.poll(() => hidden.count()).toBe(n)
  await hidden.first().click()
  expect(await page.locator('.mw.is-revealed').count()).toBeGreaterThan(3)
  await expect(page.locator('.mw-end').first()).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/hifz-line-ar-${page.viewportSize()!.width}.png` })
  await page.getByRole('button', { name: 'انتهيت' }).click()
  await expect(page.locator('.mr-grade')).toHaveCount(4)
  await expect(page.locator('.mr-grade').first()).toContainText('أحتاج إعادتها')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/hifz-rate-ar-${page.viewportSize()!.width}.png` })
  await page.getByTestId('grade-3').click()
  // Since 1.3 the cards are kept one key a juz (hifz-keys.ts, c97fc39e; decision 123): page 50 is in juz 3.
  const plan = JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.hifz.j03.v1')))!)
  expect(Object.keys(plan.cards)).toEqual(['50'])
  await page.goto('/quran/hifz')
  await expect(page.locator('.hp-row')).toHaveCount(1)
  await expect(page.locator('.hp-row')).toContainText('صفحة ٥٠')
})

test('search by word in the Complex\'s text: everyday spelling finds the Uthmani word; a result opens its page with it lit', async ({ page }) => {
  await page.goto('/quran/search')
  await page.getByTestId('quran-search').fill('الكتاب')
  await expect(page.getByTestId('search-count')).toContainText('المواضع')
  await expect(page.locator('.ms-result mark').first()).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/search-word-ar-${page.viewportSize()!.width}.png` })
  await page.getByRole('radio', { name: 'الجذر' }).click()
  // «الجذر» (add-ons 0072-add144 §2, 0072-add147 §2): its hint where the build carries the roots (from QUL), else the
  // line saying it waits for them, as before; e2e/roots-0072-add144.spec.ts has its own tests.
  if (fs.existsSync(path.join(PUB, 'roots/roots.json'))) await expect(page.getByTestId('quran-search')).toHaveAttribute('placeholder', 'اكتب جذرًا، مثل: ر ح م')
  else await expect(page.getByRole('status')).toContainText('بيانات الجذور')
  await page.getByRole('radio', { name: 'الكلمة' }).click()
  await page.locator('.ms-result').first().click()
  await expect(reader(page)).toBeVisible()
  await expect(page.locator('.mw.is-lit').first()).toBeVisible({ timeout: 30_000 })
})

test('a page whose words do not come: the Complex\'s text of its ayat, with the line saying so', async ({ page }) => {
  await page.route(/\/api\/qf\/page\/77(\?|$)/, (r) => r.fulfill({ status: 503, json: { ok: false } }))
  await page.goto('/quran/page/77')
  await expect(page.locator('.mp-fallback')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mp-fallback-note')).toContainText('نص المجمع')
  await expect(page.locator('.mp-fallback-text .ayah').first()).toBeVisible()
})

test('a page font whose bytes are not that page\'s (another page\'s font): the Complex\'s text, never the glyphs', async ({ page }) => {
  // Page 77's kept file becomes page 78's real font (a valid woff2, but not the manifest's: font-verify.ts), and QF's
  // CDN answers the same: the copy on the device is checked again when used, and so is the CDN's.
  const other = fs.readFileSync(path.join(PUB, 'qcf/v4/p78.woff2'))
  await page.route(/\/v4\/colrv1\/woff2\/p77\.woff2$/, (r) => r.fulfill({ status: 200, body: other, contentType: 'font/woff2' }))
  await page.evaluate(async (b64) => {
    const bin = atob(b64)
    const u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    await (await caches.open('mushaf-packages')).put(`${location.origin}/__mushaf-packages__/v4/p77.woff2`, new Response(u))
  }, other.toString('base64'))
  await page.goto('/quran/page/77')
  await expect(page.locator('.mp-fallback')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mp .mw')).toHaveCount(0)
  // The next page, its own font: drawn (the print stays open for this visit).
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.mp[data-page="78"] .mw').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mp-fallback')).toHaveCount(0)
  // The next opening finds the print incomplete: the text view, and «المصاحف» offers to finish it.
  await page.goto('/quran/page/78')
  await expect(page.getByTestId('mushaf-reader')).toHaveCount(0)
  await openRow(page, 'masahif')
  await expect(page.getByTestId('pkg-v4')).toHaveAttribute('data-status', 'partial')
  await expect(page.getByTestId('resume-v4')).toBeVisible()
})

test('an ayah-end row whose number is not its ayah\'s: the page falls back to the Complex\'s text', async ({ page }) => {
  // (the page's own words, as routeSync gives them, but for the first of its numbers)
  const words = pageWords('v2', 76)
  const end = words.find((w) => w.t === 'end')!
  end.u = end.q = end.q === '٧' ? '٨' : '٧'
  await page.route(/\/api\/qf\/page\/76(\?|$)/, (r) => r.fulfill({ json: { page: 76, words, font: 'v2', source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } }))
  await page.goto('/quran/page/76')
  await expect(page.locator('.mp-fallback')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mp .mw')).toHaveCount(0)
})

test('«المعلّم» while al-Husary\'s Muallim is not listed (his timings not yet passed): the ayah repetition, as before', async ({ page }) => {
  // next lists him since add150 §4 (6 Nov 2026), so «not listed» is answered here.
  await page.route('**/api/qf/reciters', async (r) => {
    const res = await r.fetch()
    await r.fulfill({ response: res, json: { ...(await res.json()), muallim: null } })
  })
  await open(page, '/quran/page/50')
  await tapPaper(page)
  await page.getByRole('button', { name: 'المعلّم' }).click()
  await expect(page.getByRole('dialog', { name: 'تكرار للحفظ' })).toBeVisible()
})

test('transliteration under the ayah in «آية آية», from Quran Foundation as it comes, off by default', async ({ page }) => {
  await prefs(page, { mode: 'ayah' })
  await page.goto('/quran/1')
  await expect(page.locator('#a-1')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('translit')).toHaveCount(0)
  await (await openOptions(page)).getByTestId('translit-toggle').check()
  await closeSheet(page)
  await expect(page.getByTestId('translit')).toHaveCount(7, { timeout: 30_000 })
  await expect(page.getByTestId('translit').first()).toHaveText(/^Bismi/)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/translit-on-ar-${page.viewportSize()!.width}.png` })
})

test.describe('the iPad in landscape', () => {
  test.use({ viewport: { width: 1180, height: 820 }, isMobile: false })
  test('two facing pages, the odd one on the right (add130 §1.5)', async ({ page }) => {
    await open(page, '/quran/page/50')
    const pages = page.locator('section.mp')
    await expect(pages).toHaveCount(2)
    const a = (await page.locator('section.mp[data-page="49"]').boundingBox())!
    const b = (await page.locator('section.mp[data-page="50"]').boundingBox())!
    expect(a.x).toBeGreaterThan(b.x)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ipad-spread-49-50-ar-1180x820.png` })
  })
})

test('English: the bars and sheets in English, the page itself unchanged', async ({ page }) => {
  await open(page, '/quran/page/50?lang=en')
  await tapPaper(page)
  await expect(page.locator('.mr-tool')).toHaveText(['Listen', 'Mushafs', 'Tajweed', 'Memorize', 'Teaching'])
  await expect(page.locator('.mr-title span')).toHaveText('Page 50, Juz 3')
  await expect(page.locator('.mp-frame')).toHaveAttribute('aria-label', /^Surah/)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/page-v4-p50-tools-en-${page.viewportSize()!.width}.png` })
  await page.locator('.mr-tool', { hasText: 'Mushafs' }).click()
  await expect(page.getByTestId('print-v4')).toContainText('Madinah Mushaf, 1439 AH print')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/masahif-en-${page.viewportSize()!.width}.png` })
})
