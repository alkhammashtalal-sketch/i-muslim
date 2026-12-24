import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type CDPSession, type Download, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

// Add-on 0072-add276: a card of «شارك العلم»'s fan on the whole screen, on a name's page (the page the finger turns, as
// add-on 0072-add273 §4), with real touch events (CDP), right to left and left to right:
//   - a tap on a card opens it; what it shows is the very file «احفظ هذه البطاقة» and «احفظ الكل» save (the same bytes);
//   - a move across turns to the next and the previous card, by the reading's direction; the fan follows underneath;
//   - two fingers or two taps zoom, and while zoomed a move across turns nothing; two taps again, and it turns;
//   - a move down closes it on the card shown, and the fan is on that card;
//   - the mark in the corner leaves a card out: the count in the sheet changes, «احفظ الكل» saves one file fewer;
//   - through all of it, the name's page behind does not change.
//   BASE_URL=http://localhost:5272 PROCESSED_DIR=<repo>/data/processed npx playwright test cards-viewer-276 --project=mobile
// SHOTS=<dir> saves the screens for the review (relay/w1/0072-review-queue/viewer276/).
test.skip(!HAVE_ROWS, 'data/processed (the rows D1 is loaded from) is not in this tree (PROCESSED_DIR)')
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the whole screen is checked on the phone, by touch')
test.describe.configure({ timeout: 240_000 })
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'hadith', 'adhkar', 'sura']))

const SHOTS = process.env.SHOTS ?? ''
const NAME = 44 // «العالم», the page of add-on 0072-add273 §4's recording
const EPOCH = Date.parse('2026-10-22T09:00:00Z')
const AR = (n: number) => new Intl.NumberFormat('ar-u-nu-arab').format(n)

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

async function openSheet(page: Page, lang: 'ar' | 'en', opts: { still?: boolean } = {}) {
  if (opts.still !== false) await page.emulateMedia({ reducedMotion: 'reduce' })
  await namesRoute(page, { quoted: false })
  await page.clock.setFixedTime(new Date(EPOCH + (NAME - 1) * 86_400_000))
  await page.goto(`/today/name/${NAME}?lang=${lang}&theme=light`)
  await expect(page.getByTestId('name-day')).toBeVisible()
  await page.getByTestId('name-cards').click()
  const fan = page.getByTestId('cards-preview')
  await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  return fan
}

/** The name behind the sheet, the path, the fan's card and the count line. */
const behind = (page: Page) =>
  page.evaluate(() => ({
    name: (document.querySelector('[data-testid="name-page"]') as HTMLElement | null)?.dataset.n,
    path: location.pathname,
    fanAt: (document.querySelector('[data-testid="cards-preview"]') as HTMLElement | null)?.dataset.at,
    line: document.querySelector('[data-testid="cards-count"]')?.textContent ?? '',
  }))

const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', pts: { x: number; y: number }[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, id) => ({ x: p.x, y: p.y, id })) })

async function stageMid(page: Page) {
  const b = (await page.getByTestId('cards-viewer-stage').boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

/** One finger from the stage's middle by (dx, dy), in 10 moves 16 ms apart. */
async function swipe(page: Page, cdp: CDPSession, dx: number, dy: number) {
  const m = await stageMid(page)
  await touch(cdp, 'touchStart', [m])
  for (let k = 1; k <= 10; k++) {
    await touch(cdp, 'touchMove', [{ x: m.x + (dx * k) / 10, y: m.y + (dy * k) / 10 }])
    await page.waitForTimeout(16)
  }
  await touch(cdp, 'touchEnd', [])
  await page.waitForTimeout(350)
}

/** Two fingers from 30 px apart to 200 px apart, across the stage's middle. */
async function pinchOut(page: Page, cdp: CDPSession) {
  const m = await stageMid(page)
  const at = (d: number) => [{ x: m.x - d / 2, y: m.y }, { x: m.x + d / 2, y: m.y }]
  await touch(cdp, 'touchStart', at(30))
  for (let k = 1; k <= 10; k++) {
    await touch(cdp, 'touchMove', at(30 + (170 * k) / 10))
    await page.waitForTimeout(16)
  }
  await touch(cdp, 'touchEnd', [])
  await page.waitForTimeout(250)
}

async function doubleTap(page: Page, cdp: CDPSession) {
  const m = await stageMid(page)
  for (let k = 0; k < 2; k++) {
    await touch(cdp, 'touchStart', [m])
    await page.waitForTimeout(40)
    await touch(cdp, 'touchEnd', [])
    await page.waitForTimeout(70)
  }
  await page.waitForTimeout(300)
}

const viewer = (page: Page) => page.getByTestId('cards-viewer')

async function openViewer(page: Page) {
  const fan = page.getByTestId('cards-preview')
  await fan.locator('.cd-card.is-on').tap()
  await expect(viewer(page)).toBeVisible()
  await expect(viewer(page)).toHaveAttribute('data-final', 'true', { timeout: 60_000 })
  return viewer(page)
}

/** The picture shown, as the bytes of its PNG. */
const shownPng = async (page: Page) => {
  const src = (await page.getByTestId('cards-viewer-img').getAttribute('src'))!
  expect(src.startsWith('data:image/png;base64,')).toBe(true)
  return Buffer.from(src.slice('data:image/png;base64,'.length), 'base64')
}

test('a tap opens the card on the whole screen: the very file saved, by «احفظ هذه البطاقة» and by «احفظ الكل»', async ({ page }) => {
  const fan = await openSheet(page, 'ar')
  if (SHOTS) {
    await page.locator('dialog.sheet[open] .sheet-body').first().evaluate((b) => (b.scrollTop = 0))
    await shot(page, 'after-fan-ar')
  }
  const before = await behind(page)
  const at = Number(await fan.getAttribute('data-at'))
  const total = Number(await fan.getAttribute('data-count'))
  const v = await openViewer(page)
  await expect(v).toHaveAttribute('data-at', String(at))
  // «٣ من ٢١» in the reader's digits, and read aloud
  await expect(page.getByTestId('cards-viewer-count')).toHaveText(`${AR(at + 1)} من ${AR(total)}`)
  await expect(v.locator('.sr-only[aria-live="polite"]')).toHaveText(`البطاقة ${AR(at + 1)} من ${AR(total)}`)
  // every control named
  for (const id of ['cards-viewer-close', 'cards-viewer-prev', 'cards-viewer-next', 'cards-viewer-check']) expect(await page.getByTestId(id).getAttribute('aria-label'), id).toBeTruthy()
  await expect(page.getByTestId('cards-viewer-check')).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('cards-viewer-save')).toHaveText('احفظ هذه البطاقة')
  await expect(page.getByTestId('cards-viewer-share')).toHaveText('شارك هذه البطاقة')
  const png = await shownPng(page)
  // the full size of a post, 1080 × 1440
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1440])
  await shot(page, 'after-viewer-ar')
  // «احفظ هذه البطاقة»: the same bytes
  const one = page.waitForEvent('download')
  await page.getByTestId('cards-viewer-save').click()
  const d = await one
  expect(fs.readFileSync((await d.path())!).equals(png)).toBe(true)
  // «احفظ الكل»: its file for this card, the same bytes again
  await page.getByTestId('cards-viewer-close').click()
  await expect(v).toHaveCount(0)
  const got: Download[] = []
  const on = (x: Download) => void got.push(x)
  page.on('download', on)
  await page.getByTestId('cards-save').click()
  await expect.poll(() => got.length, { timeout: 120_000 }).toBe(total)
  page.off('download', on)
  const mine = got.find((x) => x.suggestedFilename() === d.suggestedFilename())
  expect(mine, d.suggestedFilename()).toBeTruthy()
  expect(fs.readFileSync((await mine!.path())!).equals(png)).toBe(true)
  expect(await behind(page)).toEqual({ ...before, fanAt: String(at) })
})

for (const lang of ['ar', 'en'] as const)
  test(`a move across turns to the next and the previous card by the reading's direction (${lang}); the name behind stays`, async ({ page }) => {
    const fan = await openSheet(page, lang, { still: false })
    const before = await behind(page)
    // the fan turns by itself here: the card is the one the viewer opened on
    const at = Number(await (await openViewer(page)).getAttribute('data-at'))
    await expect(fan).toHaveAttribute('data-at', String(at))
    const cdp = await page.context().newCDPSession(page)
    // the next card: the finger to the right in Arabic, to the left in English
    const toNext = lang === 'ar' ? 150 : -150
    await swipe(page, cdp, toNext, 6)
    await expect(viewer(page)).toHaveAttribute('data-at', String(at + 1))
    await expect(fan).toHaveAttribute('data-at', String(at + 1))
    await expect(viewer(page)).toHaveAttribute('data-final', 'true', { timeout: 60_000 })
    await swipe(page, cdp, toNext, -6)
    await expect(viewer(page)).toHaveAttribute('data-at', String(at + 2))
    await swipe(page, cdp, -toNext, 4)
    await expect(viewer(page)).toHaveAttribute('data-at', String(at + 1))
    // a short move is no turn
    await swipe(page, cdp, toNext / 5, 0)
    await expect(viewer(page)).toHaveAttribute('data-at', String(at + 1))
    // the arrows, for whoever does not swipe
    await page.getByTestId('cards-viewer-next').click()
    await expect(viewer(page)).toHaveAttribute('data-at', String(at + 2))
    await page.getByTestId('cards-viewer-prev').click()
    await expect(viewer(page)).toHaveAttribute('data-at', String(at + 1))
    await shot(page, `after-viewer-swiped-${lang}`)
    const now = await behind(page)
    expect([now.name, now.path], 'the name behind').toEqual([before.name, before.path])
    await cdp.detach()
  })

test('two fingers or two taps zoom; zoomed, a move across turns nothing; whole again, it turns', async ({ page }) => {
  const fan = await openSheet(page, 'ar')
  const before = await behind(page)
  const at = Number(await fan.getAttribute('data-at'))
  await openViewer(page)
  const cdp = await page.context().newCDPSession(page)
  await pinchOut(page, cdp)
  const z = Number(await viewer(page).getAttribute('data-zoom'))
  expect(z).toBeGreaterThan(2)
  await shot(page, 'after-viewer-zoomed')
  // zoomed: the finger moves the card, the card shown stays
  await swipe(page, cdp, 150, 0)
  await expect(viewer(page)).toHaveAttribute('data-at', String(at))
  await swipe(page, cdp, -150, 0)
  await expect(viewer(page)).toHaveAttribute('data-at', String(at))
  // nor does a move down close it
  await swipe(page, cdp, 0, 200)
  await expect(viewer(page)).toBeVisible()
  // two taps: whole again; a move across turns
  await doubleTap(page, cdp)
  await expect(viewer(page)).toHaveAttribute('data-zoom', '1')
  await swipe(page, cdp, 150, 0)
  await expect(viewer(page)).toHaveAttribute('data-at', String(at + 1))
  // two taps: zoomed in on the place tapped; again: whole
  await doubleTap(page, cdp)
  await expect(viewer(page)).toHaveAttribute('data-zoom', '2.5')
  await swipe(page, cdp, -150, 0)
  await expect(viewer(page)).toHaveAttribute('data-at', String(at + 1))
  await doubleTap(page, cdp)
  await expect(viewer(page)).toHaveAttribute('data-zoom', '1')
  const now = await behind(page)
  expect([now.name, now.path], 'the name behind').toEqual([before.name, before.path])
  await cdp.detach()
})

test('a move down closes it on the card shown; the fan is on that card, the name behind the same', async ({ page }) => {
  const fan = await openSheet(page, 'ar', { still: false })
  const before = await behind(page)
  const at = Number(await (await openViewer(page)).getAttribute('data-at'))
  const cdp = await page.context().newCDPSession(page)
  await swipe(page, cdp, 150, 0)
  await swipe(page, cdp, 150, 0)
  await expect(viewer(page)).toHaveAttribute('data-at', String(at + 2))
  // a move up does nothing
  await swipe(page, cdp, 0, -200)
  await expect(viewer(page)).toBeVisible()
  // a short move down comes back
  await swipe(page, cdp, 0, 40)
  await expect(viewer(page)).toBeVisible()
  await swipe(page, cdp, 0, 220)
  await expect(viewer(page)).toHaveCount(0)
  await expect(fan).toHaveAttribute('data-at', String(at + 2))
  await expect(fan.locator('.cd-card.is-on')).toHaveAttribute('data-card', String(at + 2))
  const now = await behind(page)
  expect([now.name, now.path], 'the name behind').toEqual([before.name, before.path])
  await cdp.detach()
})

test('the mark in the corner leaves a card out: the count in the sheet changes, «احفظ الكل» one file fewer, and back', async ({ page }) => {
  const fan = await openSheet(page, 'ar')
  const before = await behind(page)
  const total = Number(await fan.getAttribute('data-count'))
  await expect(page.getByTestId('cards-count')).toContainText(AR(total))
  const v = await openViewer(page)
  const at = Number(await v.getAttribute('data-at'))
  const check = page.getByTestId('cards-viewer-check')
  await check.tap()
  await expect(check).toHaveAttribute('aria-checked', 'false')
  await expect(v).toHaveAttribute('data-kept', 'false')
  await shot(page, 'after-viewer-unchecked')
  // the next card: drawn in the set without the one left out («٢ من ٢٠»), still in it
  const cdp = await page.context().newCDPSession(page)
  await swipe(page, cdp, 150, 0)
  await expect(v).toHaveAttribute('data-kept', 'true')
  await cdp.detach()
  await page.getByTestId('cards-viewer-close').click()
  await expect(v).toHaveCount(0)
  // the sheet: one card fewer, that card dimmed in the fan, which shows every card as before
  await expect(page.getByTestId('cards-count')).toContainText(AR(total - 1))
  await expect(fan).toHaveAttribute('data-count', String(total))
  await expect(fan.locator(`.cd-card[data-card="${at}"]`)).toHaveAttribute('data-out', 'true')
  if (SHOTS) {
    await page.locator('dialog.sheet[open] .sheet-body').first().evaluate((b) => (b.scrollTop = 0))
    await shot(page, 'after-fan-one-out')
  }
  const got: Download[] = []
  const on = (x: Download) => void got.push(x)
  page.on('download', on)
  await page.getByTestId('cards-save').click()
  await expect.poll(() => got.length, { timeout: 120_000 }).toBe(total - 1)
  await page.waitForTimeout(1500)
  expect(got.length).toBe(total - 1)
  page.off('download', on)
  // back in: every card again (the fan back to that card by «السابق», its front card tapped)
  await page.getByTestId('cards-prev').click()
  await expect(fan).toHaveAttribute('data-at', String(at))
  await fan.locator('.cd-card.is-on').tap()
  await expect(viewer(page)).toBeVisible()
  await page.getByTestId('cards-viewer-check').tap()
  await expect(page.getByTestId('cards-viewer-check')).toHaveAttribute('aria-checked', 'true')
  await page.getByTestId('cards-viewer-close').click()
  await expect(page.getByTestId('cards-count')).toContainText(AR(total))
  const now = await behind(page)
  expect([now.name, now.path], 'the name behind').toEqual([before.name, before.path])
})
