import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fontsHere, installPrints, routeCdn, routeSync } from './helpers/packages'

// The mushaf in two facing pages in landscape (add-on 0072-add174 #11), and the recitation's follow-along in the
// mushaf (#13's check). Runs as reader-build-0072.spec.ts does: the vite dev server, the page fonts and the Complex's
// materials in web/public (node scripts/qf/mushaf-assets.mjs, outside git), the pages' words from the layouts saved on
// this Mac (helpers/packages.ts), the rest of the API proxied to next:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort
//   BASE_URL=http://localhost:5231 npx playwright test e2e/mushaf-spread-0072-add174.spec.ts --project mobile
// SHOTS=<dir> writes the screenshots of the review (relay …/research-1.3/shots-11).
test.skip(!fontsHere, 'needs the page fonts and the Complex materials (node scripts/qf/mushaf-assets.mjs) and the Uthmanic layer')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS
const SILENCE = fs.readFileSync(path.resolve(import.meta.dirname, 'fixtures/silence-8s.mp3'))

/** The landscape screens of the add-on: two iPads and a large phone. */
const SPREADS = [
  { name: 'iPad 11-inch', width: 1180, height: 820 },
  { name: 'iPad 12.9-inch', width: 1366, height: 1024 },
  { name: 'large phone', width: 932, height: 430 },
]

test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000)
  await routeCdn(page)
  await routeSync(page, 'off')
  await page.goto('/quran?lang=ar')
  const views = await installPrints(page, ['v4'])
  expect(views.map((v) => v.status)).toEqual(['ready'])
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
    localStorage.setItem('imuslim.reader.v1', JSON.stringify({ ...p, edition: 'v4', mode: 'mushaf' }))
  })
})

const reader = (page: Page) => page.getByTestId('mushaf-reader')
const sections = (page: Page) => page.locator('section.mp')
async function open(page: Page, url: string, n = 2) {
  await page.goto(url)
  await expect(reader(page)).toBeVisible()
  await expect(sections(page)).toHaveCount(n)
  for (const s of await sections(page).all()) await expect(s.locator('.mw').first()).toBeVisible({ timeout: 30_000 })
  // The sura names come from a list fetched once; until then the head line reads «سورة ٣».
  if (!url.includes('lang=')) await expect(page.locator('.mp-head span').first()).not.toHaveText(/^سورة [٠-٩]+$/)
}
const shown = (page: Page) => sections(page).evaluateAll((ss) => ss.map((s) => Number(s.getAttribute('data-page'))))
const tapPaper = (page: Page) => page.locator('.mp-foot').first().click()
async function box(page: Page, n: number) {
  return (await page.locator(`section.mp[data-page="${n}"]`).boundingBox())!
}
/** No two lines of a page touch, and no line runs out of its measure. */
async function linesApart(page: Page, n: number) {
  const s = page.locator(`section.mp[data-page="${n}"]`)
  const boxes = await s.locator('.mp-line').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })))
  expect(boxes.length).toBeGreaterThan(7)
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 0.5)
  expect(await s.locator('.mp-line').evaluateAll((ls) => ls.filter((l) => l.scrollWidth > l.clientWidth + 1).length)).toBe(0)
  // The ayah is the largest text on its page (CLAUDE.md §11): the ink of its words (the median of the page's first 60)
  // taller than the head line's. On a phone in landscape the height sets the type, as it did for the one page there.
  const ink = await s.evaluate((sec) => {
    const cv = document.createElement('canvas').getContext('2d')!
    const of = (el: Element) => {
      const cs = getComputedStyle(el)
      cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const m = cv.measureText(el.textContent ?? '')
      return m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    }
    const ws = [...sec.querySelectorAll('.mw')].slice(0, 60).map(of).sort((x, y) => x - y)
    const head = sec.querySelector('.mp-head span')
    return { word: ws[Math.floor(ws.length / 2)], head: head ? of(head) : 0 }
  })
  expect(ink.word).toBeGreaterThan(ink.head)
}

for (const v of SPREADS) {
  test.describe(`${v.name} in landscape, ${v.width}×${v.height}`, () => {
    test.use({ viewport: { width: v.width, height: v.height }, isMobile: false, hasTouch: false })

    test('two facing pages: the odd on the right, the even on the left, each with its own number and label; read right then left', async ({ page }) => {
      await open(page, '/quran/page/50')
      await expect(reader(page).locator('.mr-pages')).toHaveAttribute('data-spread', 'true')
      expect(await shown(page)).toEqual([49, 50])
      const r = await box(page, 49)
      const l = await box(page, 50)
      expect(r.x).toBeGreaterThan(l.x)
      // Side by side, not overlapping, inside the screen.
      expect(l.x + l.width).toBeLessThanOrEqual(r.x + 0.5)
      expect(l.x).toBeGreaterThanOrEqual(0)
      expect(r.x + r.width).toBeLessThanOrEqual(v.width + 0.5)
      await expect(page.locator('section.mp[data-page="49"] .mp-foot')).toHaveText('٤٩')
      await expect(page.locator('section.mp[data-page="50"] .mp-foot')).toHaveText('٥٠')
      await expect(page.locator('section.mp[data-page="49"]')).toHaveAttribute('aria-label', 'صفحة ٤٩، سورة البقرة، الجزء ٣')
      await expect(page.locator('section.mp[data-page="50"]')).toHaveAttribute('aria-label', 'صفحة ٥٠، سورة آل عمران، الجزء ٣')
      // Each page its own head line, number and frame (the 1439 header on page 50 alone).
      await expect(page.locator('section.mp[data-page="49"] .mp-head')).toBeVisible()
      await expect(page.locator('section.mp[data-page="50"] .mp-head')).toBeVisible()
      await expect(page.locator('section.mp[data-page="50"] .mp-frame')).toHaveAttribute('aria-label', 'سورة آل عمران')
      await expect(page.locator('section.mp[data-page="49"] .mp-frame')).toHaveCount(0)
      await linesApart(page, 49)
      await linesApart(page, 50)
      // The keyboard walks the right page's ayat before the left's: the first focusable ayah end is page 49's.
      const order = await page.locator('section.mp .mw-end').evaluateAll((es) => es.map((e) => e.closest('section')!.getAttribute('data-page')))
      expect(order[0]).toBe('49')
      expect(order.at(-1)).toBe('50')
      expect(order.indexOf('50')).toBe(order.lastIndexOf('49') + 1)
      await page.locator('section.mp[data-page="49"] .mw-end').first().focus()
      await expect(page.locator('section.mp[data-page="49"] .mw-end').first()).toBeFocused()
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/spread-49-50-light-ar-${v.width}x${v.height}.png` })
    })

    test('the pages turn two at a time and stay on the mushaf\'s spreads; an even page opens its own spread', async ({ page }) => {
      await open(page, '/quran/page/52')
      expect(await shown(page)).toEqual([51, 52])
      await page.keyboard.press('ArrowLeft')
      await expect.poll(() => shown(page)).toEqual([53, 54])
      await expect(page).toHaveURL(/\/quran\/page\/53$/)
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => shown(page)).toEqual([51, 52])
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => shown(page)).toEqual([49, 50])
      // A swipe to the right brings the next spread (it lies to the left).
      const b = (await page.locator('.mr-pages').boundingBox())!
      await page.mouse.move(b.x + 60, b.y + b.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + 260, b.y + b.height / 2 + 6, { steps: 6 })
      await page.mouse.up()
      await expect.poll(() => shown(page)).toEqual([51, 52])
      // The bars: the head line names both pages; the previous and next buttons turn by two and stop at the ends.
      await tapPaper(page)
      await expect(page.locator('.mr-title span')).toHaveText('صفحة ٥١–٥٢، الجزء ٣')
      await page.getByRole('button', { name: 'الصفحة التالية' }).click()
      await expect.poll(() => shown(page)).toEqual([53, 54])
      await page.getByRole('button', { name: 'الصفحة السابقة' }).click()
      await expect.poll(() => shown(page)).toEqual([51, 52])
      await expect(page.locator('.mr-slider input')).toHaveAttribute('aria-valuetext', 'صفحة ٥١–٥٢')
    })

    test('the first and last spreads: 1–2 and 603–604, the buttons stop there', async ({ page }) => {
      await open(page, '/quran/page/2')
      expect(await shown(page)).toEqual([1, 2])
      await tapPaper(page)
      await expect(page.getByRole('button', { name: 'الصفحة السابقة' })).toBeDisabled()
      await page.goto('/quran/page/604')
      await expect.poll(() => shown(page), { timeout: 30_000 }).toEqual([603, 604])
      await page.locator('section.mp[data-page="604"] .mw').first().waitFor()
      await tapPaper(page)
      await expect(page.getByRole('button', { name: 'الصفحة التالية' })).toBeDisabled()
      await expect(page.locator('.mr-title span')).toHaveText('صفحة ٦٠٣–٦٠٤، الجزء ٣٠')
    })

    test('a tap on an ayah of either page opens its panel and selects it on its own page', async ({ page }) => {
      await open(page, '/quran/page/52')
      // The left page (52): Al Imran 3:18.
      await page.locator('section.mp[data-page="52"] .mw[data-s="3"][data-a="18"]').first().click()
      const dlg = page.locator('dialog[open]')
      await expect(dlg).toBeVisible()
      await expect(dlg).toContainText('آل عمران')
      await expect(page.locator('section.mp[data-page="52"] .mw.is-selected[data-a="18"]').first()).toBeVisible()
      await expect(page.locator('section.mp[data-page="51"] .mw.is-selected')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(dlg).toHaveCount(0)
      // The right page (51): Al Imran 3:12, by the keyboard on its ayah-end mark.
      const end12 = page.locator('section.mp[data-page="51"] .mw-end[data-a="12"]')
      // The closed dialog gives the focus back to where it was; then the keyboard's own focus on the mark.
      await expect.poll(async () => {
        await end12.focus()
        return end12.evaluate((el) => el === document.activeElement)
      }).toBe(true)
      await page.keyboard.press('Enter')
      await expect(page.locator('dialog[open]')).toBeVisible()
      await expect(page.locator('section.mp[data-page="51"] .mw.is-selected[data-a="12"]').first()).toBeVisible()
      await expect(page.locator('section.mp[data-page="52"] .mw.is-selected')).toHaveCount(0)
    })

    test('a bookmark for each page, laid and read right then left, named by its page; each kept apart', async ({ page }) => {
      await open(page, '/quran/page/50')
      await tapPaper(page)
      const right = page.getByTestId('bookmark-49')
      const left = page.getByTestId('bookmark-50')
      await expect(right).toHaveAttribute('aria-label', 'علامة على صفحة ٤٩')
      await expect(left).toHaveAttribute('aria-label', 'علامة على صفحة ٥٠')
      expect((await right.boundingBox())!.x).toBeGreaterThan((await left.boundingBox())!.x)
      const names = await page.locator('.mr-bms button').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-testid')))
      expect(names).toEqual(['bookmark-49', 'bookmark-50'])
      for (const b of [right, left]) {
        const r = (await b.boundingBox())!
        expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44)
      }
      await left.click()
      await expect(left).toHaveAttribute('aria-pressed', 'true')
      await expect(right).toHaveAttribute('aria-pressed', 'false')
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/spread-49-50-bars-bookmark-ar-${v.width}x${v.height}.png` })
      // Kept: after a reload, the left page's bookmark is still on, the right page's still off.
      await page.reload()
      await expect(sections(page)).toHaveCount(2)
      await tapPaper(page)
      await expect(page.getByTestId('bookmark-50')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByTestId('bookmark-49')).toHaveAttribute('aria-pressed', 'false')
      await page.getByTestId('bookmark-50').click()
      await expect(page.getByTestId('bookmark-50')).toHaveAttribute('aria-pressed', 'false')
    })
  })
}

test.describe('the night paper on the iPad spread', () => {
  test.use({ viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: false })
  test('the night paper, each page on it', async ({ page }) => {
    await page.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
      localStorage.setItem('imuslim.reader.v1', JSON.stringify({ ...p, paper: 'night' }))
    })
    await open(page, '/quran/page/50')
    await expect(page.locator('section.mp.paper-night')).toHaveCount(2)
    await linesApart(page, 49)
    await linesApart(page, 50)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/spread-49-50-night-ar-1180x820.png` })
  })
})

test.describe('English interface on the iPad spread', () => {
  test.use({ viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: false })
  test('the pages stay right to left in an English interface; the bookmarks keep the pages\' sides', async ({ page }) => {
    await open(page, '/quran/page/50?lang=en')
    expect((await box(page, 49)).x).toBeGreaterThan((await box(page, 50)).x)
    await tapPaper(page)
    await expect(page.locator('.mr-title span')).toHaveText('Page 49–50, Juz 3')
    expect((await page.getByTestId('bookmark-49').boundingBox())!.x).toBeGreaterThan((await page.getByTestId('bookmark-50').boundingBox())!.x)
    await expect(page.getByTestId('bookmark-49')).toHaveAttribute('aria-label', /49/)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/spread-49-50-bars-en-1180x820.png` })
  })
})

// The recitation on a spread (and #13: the text follows the ayah recited, and its word where the source times words).
// «المعلّم» (a Quran Foundation reciter, whose timings carry words) from the spread's first ayah: page 51 opens at
// Al Imran 3:10, page 52 at 3:16, page 53 at 3:23. The timings here are short (0.3 s an ayah: 3:23 at 6.6 s) so the
// recitation crosses to the left page, and on to the next spread, within the 8 s of silence the audio is answered with.
test.describe('the recitation on the iPad spread', () => {
  test.use({ viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: false })
  test('the ayah recited lights on the right page, then on the left, its word too, without a turn; the spread follows on', async ({ page }) => {
    await page.route(/\/api\/qf\/extras$/, (r) => r.fulfill({ json: { reciters: true, pages: true, sync: false } }))
    await page.route(/\/api\/qf\/reciters$/, (r) => r.fulfill({ json: { reciters: [], muallim: { read: 100012, qf: 12, name: { ar: 'محمود خليل الحصري (المعلّم)', en: 'Mahmoud Khalil Al-Husary (Muallim)' }, suras: Array.from({ length: 114 }, (_, i) => i + 1) }, candidates: [], muallimCandidate: { qf: 12, name: 'Mahmoud Khalil Al-Husary' }, source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } }))
    const words: Record<string, [number, number, number][]> = {}
    for (let a = 1; a <= 200; a++) words[String(a)] = [1, 2, 3, 4].map((i) => [i, (a - 1) * 300 + (i - 1) * 75, (a - 1) * 300 + i * 75] as [number, number, number])
    await page.route(/\/api\/qf\/recitation\/12\/(\d+)$/, (r) => {
      const sura = Number(r.request().url().match(/\/(\d+)$/)![1])
      return r.fulfill({ json: { sura, read: 100012, qf: 12, audio: `https://download.quranicaudio.com/qdc/khalil_al_husary/muallim/${sura}.mp3`, bytes: 1, ayat: Array.from({ length: 200 }, (_, i) => [i + 1, i * 300, i * 300 + 280]), words } })
    })
    await page.route(/download\.quranicaudio\.com/, (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', headers: { 'accept-ranges': 'bytes' }, body: SILENCE }))
    await open(page, '/quran/page/52')
    await tapPaper(page)
    await page.getByRole('button', { name: 'المعلّم' }).click()
    // From the spread's right page: 3:10 lights on page 51.
    await expect(page.locator('section.mp[data-page="51"] .mw.is-reciting[data-s="3"]').first()).toBeVisible({ timeout: 20_000 })
    // Then the left page's ayat (3:16 on), the spread unturned, and the word recited lit inside its ayah.
    await expect(page.locator('section.mp[data-page="52"] .mw.is-reciting[data-s="3"]').first()).toBeVisible({ timeout: 20_000 })
    expect(await shown(page)).toEqual([51, 52])
    await expect(page.locator('section.mp[data-page="52"] .mw.is-word').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.locator('section.mp[data-page="51"] .mw.is-reciting')).toHaveCount(0)
    // The recitation marks no page: both bookmarks as they were.
    await expect(page.getByTestId('bookmark-51')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('bookmark-52')).toHaveAttribute('aria-pressed', 'false')
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/spread-51-52-reciting-ar-1180x820.png` })
    // On past page 52's last ayah: the spread turns to 53–54 by itself.
    await expect.poll(() => shown(page), { timeout: 20_000 }).toEqual([53, 54])
    await expect(page.locator('section.mp[data-page="53"] .mw.is-reciting').first()).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'أوقف التلاوة' }).click()
  })
})

// Turning the iPad (add174 #11 fix round): from two pages to one the page shown is the one holding the ayah recited,
// else the ayah selected; and back to the spread that holds it.
test.describe('turning the iPad between landscape and portrait', () => {
  test.use({ viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: false })
  test('while reciting on the left page: portrait shows that page, landscape its spread again', async ({ page }) => {
    await page.route(/\/api\/qf\/extras$/, (r) => r.fulfill({ json: { reciters: true, pages: true, sync: false } }))
    await page.route(/\/api\/qf\/reciters$/, (r) => r.fulfill({ json: { reciters: [], muallim: { read: 100012, qf: 12, name: { ar: 'محمود خليل الحصري (المعلّم)', en: 'Mahmoud Khalil Al-Husary (Muallim)' }, suras: Array.from({ length: 114 }, (_, i) => i + 1) }, candidates: [], muallimCandidate: { qf: 12, name: 'Mahmoud Khalil Al-Husary' }, source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } }))
    await page.route(/\/api\/qf\/recitation\/12\/(\d+)$/, (r) => {
      const sura = Number(r.request().url().match(/\/(\d+)$/)![1])
      return r.fulfill({ json: { sura, read: 100012, qf: 12, audio: `https://download.quranicaudio.com/qdc/khalil_al_husary/muallim/${sura}.mp3`, bytes: 1, ayat: Array.from({ length: 200 }, (_, i) => [i + 1, i * 300, i * 300 + 280]), words: {} } })
    })
    await page.route(/download\.quranicaudio\.com/, (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', headers: { 'accept-ranges': 'bytes' }, body: SILENCE }))
    await open(page, '/quran/page/52')
    await tapPaper(page)
    await page.getByRole('button', { name: 'المعلّم' }).click()
    // On the left page (52), then paused there: the recitation still holds its ayah.
    await expect(page.locator('section.mp[data-page="52"] .mw.is-reciting').first()).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'إيقاف مؤقت' }).click()
    const aya = Number(await page.locator('section.mp[data-page="52"] .mw.is-reciting').first().getAttribute('data-a'))
    expect(aya).toBeGreaterThanOrEqual(16)
    await page.setViewportSize({ width: 820, height: 1180 })
    await expect.poll(() => shown(page)).toEqual([52])
    await expect(page.locator(`section.mp[data-page="52"] .mw.is-reciting[data-a="${aya}"]`).first()).toBeVisible()
    await page.setViewportSize({ width: 1180, height: 820 })
    await expect.poll(() => shown(page)).toEqual([51, 52])
    await expect(page.locator(`section.mp[data-page="52"] .mw.is-reciting[data-a="${aya}"]`).first()).toBeVisible()
    await page.getByRole('button', { name: 'أوقف التلاوة' }).click()
  })
  test('with an ayah of the left page selected (its panel open): portrait shows that page, landscape its spread', async ({ page }) => {
    await open(page, '/quran/page/51')
    expect(await shown(page)).toEqual([51, 52])
    await page.locator('section.mp[data-page="52"] .mw[data-s="3"][data-a="18"]').first().click()
    await expect(page.locator('dialog[open]')).toBeVisible()
    await page.setViewportSize({ width: 820, height: 1180 })
    await expect.poll(() => shown(page)).toEqual([52])
    await expect(page.locator('section.mp[data-page="52"] .mw.is-selected[data-a="18"]').first()).toBeAttached()
    await page.setViewportSize({ width: 1180, height: 820 })
    await expect.poll(() => shown(page)).toEqual([51, 52])
    // Nothing selected or recited: the page turned to stays (no jump back to the route's page).
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page.setViewportSize({ width: 820, height: 1180 })
    await expect.poll(() => shown(page)).toEqual([52])
  })
})

// The bars never change one page into two (add174 #11 fix round): the reader's whole box decides, not the page box
// between the bars. At 900×960 the page box with the bars shown is wider than tall; the reader's box is not.
test.describe('the bars on a nearly square screen, 900×960', () => {
  test.use({ viewport: { width: 900, height: 960 }, isMobile: false, hasTouch: false })
  test('showing and hiding the bars keeps one page', async ({ page }) => {
    await open(page, '/quran/page/50', 1)
    await tapPaper(page)
    await expect(page.locator('.mr-top')).toBeVisible()
    const b = (await page.locator('.mr-pages').boundingBox())!
    expect(b.width).toBeGreaterThan(b.height)
    expect(await shown(page)).toEqual([50])
    await page.locator('.mp-foot').first().click()
    await expect(page.locator('.mr-top')).toHaveCount(0)
    expect(await shown(page)).toEqual([50])
  })
})

// #13 in one page (portrait, as on a phone): the ayah's panel plays that ayah and the page lights it, word by word.
test.describe('portrait: one page, as before', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('one page in portrait, no spread; the bars and their one bookmark as before', async ({ page }) => {
    await open(page, '/quran/page/50', 1)
    await expect(reader(page).locator('.mr-pages')).not.toHaveAttribute('data-spread', 'true')
    expect(await shown(page)).toEqual([50])
    const b = await box(page, 50)
    expect(b.width).toBe(390)
    await page.locator('.mp-foot').click()
    await expect(page.locator('.mr-title span')).toHaveText('صفحة ٥٠، الجزء ٣')
    await expect(page.locator('.mr-bms')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'علامة على صفحة ٥٠' })).toBeVisible()
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => shown(page)).toEqual([51])
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/portrait-51-bars-ar-390x844.png` })
  })
  test('the iPad in portrait: one page', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 })
    await open(page, '/quran/page/50', 1)
    expect(await shown(page)).toEqual([50])
  })
  test('a small phone in landscape (SE, 667×375): one page, as before', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 })
    await open(page, '/quran/page/50', 1)
    expect(await shown(page)).toEqual([50])
  })
})

test.describe('#13: the ayah\'s panel in the mushaf', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('a tap on an ayah opens its panel; «استمع للآية» there recites that ayah and the page lights it, then stops at its end', async ({ page }) => {
    await page.route(/\/api\/qf\/extras$/, (r) => r.fulfill({ json: { reciters: true, pages: true, sync: false } }))
    await page.route(/\/api\/qf\/reciters$/, (r) => r.fulfill({ json: { reciters: [], muallim: { read: 100012, qf: 12, name: { ar: 'محمود خليل الحصري (المعلّم)', en: 'Mahmoud Khalil Al-Husary (Muallim)' }, suras: Array.from({ length: 114 }, (_, i) => i + 1) }, candidates: [], muallimCandidate: { qf: 12, name: 'Mahmoud Khalil Al-Husary' }, source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } }))
    await page.route(/\/api\/qf\/recitation\/12\/(\d+)$/, (r) => {
      const sura = Number(r.request().url().match(/\/(\d+)$/)![1])
      return r.fulfill({ json: { sura, read: 100012, qf: 12, audio: `https://download.quranicaudio.com/qdc/khalil_al_husary/muallim/${sura}.mp3`, bytes: 1, ayat: Array.from({ length: 200 }, (_, i) => [i + 1, i * 400, i * 400 + 380]), words: {} } })
    })
    await page.route(/download\.quranicaudio\.com/, (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', headers: { 'accept-ranges': 'bytes' }, body: SILENCE }))
    await open(page, '/quran/page/51', 1)
    // Choose «المعلّم» as the voice through the reader's own button, then stop: the ayah's panel uses the chosen voice.
    await page.locator('.mp-foot').click()
    await page.getByRole('button', { name: 'المعلّم' }).click()
    await expect(page.locator('.mw.is-reciting').first()).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'أوقف التلاوة' }).click()
    await expect(page.locator('.mw.is-reciting')).toHaveCount(0)
    await page.locator('.mw[data-s="3"][data-a="13"]').first().click()
    const dlg = page.locator('dialog[open]')
    await expect(dlg).toBeVisible()
    await dlg.locator('.listen-main').click()
    await expect(page.locator('.mw.is-reciting[data-a="13"]').first()).toBeAttached({ timeout: 20_000 })
    await expect(page.locator('.mw.is-reciting:not([data-a="13"])')).toHaveCount(0)
    // One ayah: it ends by itself.
    await expect(page.locator('.mw.is-reciting')).toHaveCount(0, { timeout: 15_000 })
  })
})
