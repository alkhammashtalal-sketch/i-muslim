import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Download, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

// Add-on 0072-add273 §4: «شارك العلم» in 1.3.1 (Talal's recording of 2 December 15:37, on the page of the name «العالم»).
// The sheet lived inside the name's page that the finger turns (paging/usePageTurn.ts). A move along «اختر تصميمك» did
// not scroll the designs, and it turned the name behind the sheet, so the set, its count (8, 16, 0, 100) and the designs'
// pictures changed. In the square, three designs were taken away. Here, on that page, every design at every size:
//   - the designs shown are the approved list (web/src/v2/cards/model.ts STYLES), all of them, each one chosen;
//   - the count is never 0, the preview is never empty, and the count does not change while the content does not
//     (read twice, and again when the same design and size are chosen later; the name never changes);
//   - a move along the designs scrolls them and turns no page;
//   - what is shown is what is saved: the files' count and design are the preview's, and the line names both designs
//     when the set is drawn in another one.
//   BASE_URL=http://localhost:5262 PROCESSED_DIR=<repo>/data/processed npx playwright test cards-sheet-274 --project=mobile
// SHOTS=<dir> saves the sheet at a few points.
test.skip(!HAVE_ROWS, 'data/processed (the rows D1 is loaded from) is not in this tree (PROCESSED_DIR)')
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
test.describe.configure({ timeout: 900_000 })
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'hadith', 'adhkar', 'sura']))

const SHOTS = process.env.SHOTS ?? ''
const APPROVED = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../src/v2/cards/model.ts'), 'utf8').match(/export const STYLES: Style\[\] = (\[[^\]]+\])/)![1].replace(/'/g, '"'),
) as string[]
const SHAPES = ['post', 'story', 'snap', 'square'] as const
const SIZE_PX: Record<(typeof SHAPES)[number], [number, number]> = { post: [1080, 1440], story: [1080, 1920], snap: [1080, 1920], square: [1080, 1080] }
const NAME = 44 // «العالم», the name of the recording
const EPOCH = Date.parse('2026-10-22T09:00:00Z')
const AR_DIGITS = (n: number) => new Intl.NumberFormat('ar-u-nu-arab').format(n)

async function openSheet(page: Page) {
  await namesRoute(page, { quoted: false })
  await page.clock.setFixedTime(new Date(EPOCH + (NAME - 1) * 86_400_000))
  await page.goto(`/today/name/${NAME}?lang=ar&theme=light`)
  await expect(page.getByTestId('name-day')).toBeVisible()
  await page.getByTestId('name-cards').click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
}

/** The sheet as it stands: the name behind it, the preview's own data, the count line, the pictures. */
const state = (page: Page) =>
  page.evaluate(() => {
    const pv = document.querySelector('[data-testid="cards-preview"]') as HTMLElement
    const imgs = [...pv.querySelectorAll('img.cd-thumb')] as HTMLImageElement[]
    return {
      name: (document.querySelector('[data-testid="name-page"]') as HTMLElement | null)?.dataset.n,
      path: location.pathname,
      ready: pv.dataset.ready,
      flip: pv.dataset.flip,
      shape: pv.dataset.shape,
      drawn: pv.dataset.style,
      count: Number(pv.dataset.count),
      line: document.querySelector('[data-testid="cards-count"]')?.textContent ?? '',
      imgs: imgs.length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0 && i.src.length > 1000).length,
      warn: document.querySelector('[data-testid="cards-style-unfit"]')?.textContent ?? null,
      saveOff: (document.querySelector('[data-testid="cards-save"]') as HTMLButtonElement).disabled,
    }
  })

/** Waits for the preview of this shape to be drawn and still. */
async function settled(page: Page, shape: string) {
  await expect
    .poll(async () => {
      const s = await state(page)
      return s.shape === shape && s.ready === 'true' && s.flip === '0' && s.imgs > 0 && s.loaded === s.imgs
    }, { timeout: 60_000 })
    .toBe(true)
  return state(page)
}

const tab = (page: Page, shape: (typeof SHAPES)[number]) => page.locator('.cd-pick .rd-tabs').first().getByRole('tab').nth(SHAPES.indexOf(shape))
const radio = (page: Page, style: string) => page.locator(`[data-testid="cards-styles"] [role="radio"][data-style="${style}"]`)

/** A finger's move across the designs' row (real touch events: the page's turn listens to them). */
async function swipeRow(page: Page, way: 1 | -1) {
  const cdp = await page.context().newCDPSession(page)
  const box = (await page.getByTestId('cards-styles').boundingBox())!
  const y = box.y + 60
  const [a, b] = way > 0 ? [box.x + 40, box.x + box.width - 40] : [box.x + box.width - 40, box.x + 40]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a, y }] })
  for (let k = 1; k <= 12; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a + ((b - a) * k) / 12, y }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

test('every approved design at every size: shown, chosen, a count that is never 0 and does not move, a preview', async ({ page }) => {
  expect(APPROVED.length).toBe(23)
  await openSheet(page)
  const seen = new Map<string, number>()
  for (const shape of SHAPES) {
    await tab(page, shape).click()
    // the designs shown at this size: the approved list, in its order, all of them
    const group = page.getByTestId('cards-styles')
    await expect(group).toHaveAttribute('data-count', String(APPROVED.length))
    expect(await group.getByRole('radio').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-style'))), shape).toEqual(APPROVED)
    for (const style of APPROVED) {
      const r = radio(page, style)
      await r.scrollIntoViewIfNeeded()
      await r.click()
      await expect(r).toHaveAttribute('aria-checked', 'true')
      const a = await settled(page, shape)
      const at = `${shape} ${style} (drawn in ${a.drawn})`
      expect(a.name, at).toBe(String(NAME))
      expect(a.count, at).toBeGreaterThan(0)
      expect(a.saveOff, at).toBe(false)
      expect(a.line, at).toContain(AR_DIGITS(a.count))
      expect(a.line, at).not.toMatch(/^٠|\s٠\s/)
      // drawn in another design: the line says so, naming both; the swatch of a design that does not suit says it
      if (a.drawn !== style) {
        expect(a.warn, at).toBeTruthy()
        const name = await r.locator('.cd-style-name').textContent()
        expect(a.warn!, at).toContain(`«${name}»`)
        const other = await radio(page, a.drawn!).locator('.cd-style-name').textContent()
        expect(a.warn!, at).toContain(`«${other}»`)
        await expect(r.getByTestId('cards-style-nofit'), at).toBeVisible()
      }
      // the same content: the same count a moment later
      await page.waitForTimeout(250)
      const b = await state(page)
      expect([b.count, b.line, b.name, b.drawn], at).toEqual([a.count, a.line, a.name, a.drawn])
      seen.set(`${shape}|${style}`, a.count)
    }
    // every design's own picture at this size (the empty beige boxes of the recording): drawn, none left waiting
    await expect(group.locator('img[data-kind="cover"]')).toHaveCount(APPROVED.length, { timeout: 120_000 })
    await expect.poll(() => group.locator('img[data-kind="cover"]').evaluateAll((xs, sh) => xs.filter((x) => (x as HTMLImageElement).naturalWidth > 0 && x.getAttribute('data-shape') === sh).length, shape), { message: shape }).toBe(APPROVED.length)
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.locator('.cd-pick').screenshot({ path: path.join(SHOTS, `after-designs-${shape}.png`) })
    }
  }
  // the same design and size chosen again: the same count
  for (const [shape, style] of [['post', APPROVED[0]], ['story', 'madinah'], ['square', 'zellige'], ['snap', 'andalus']] as const) {
    await tab(page, shape).click()
    await radio(page, style).click()
    const s = await settled(page, shape)
    expect(s.count, `${shape} ${style} again`).toBe(seen.get(`${shape}|${style}`))
  }
})

test('a move along the designs scrolls them and turns no page; the set stays the same', async ({ page }) => {
  await openSheet(page)
  await radio(page, 'madinah').click()
  await tab(page, 'story').click()
  const before = await settled(page, 'story')
  const group = page.getByTestId('cards-styles')
  await group.scrollIntoViewIfNeeded()
  // «المسجد النبوي», the last, chosen: the row opens at its end, the earlier designs one move away
  const x0 = await group.evaluate((g) => g.scrollLeft)
  for (const way of [-1, -1, 1] as const) {
    await swipeRow(page, way)
    await page.waitForTimeout(900)
    const s = await state(page)
    expect([s.name, s.path, s.count, s.drawn], `after a move ${way}`).toEqual([before.name, before.path, before.count, before.drawn])
  }
  await swipeRow(page, -1)
  await page.waitForTimeout(600)
  expect(Math.abs((await group.evaluate((g) => g.scrollLeft)) - x0)).toBeGreaterThan(100)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'after-row-scrolled.png') })
})

test('what is shown is what is saved: the files are the preview, in the design it names', async ({ page }) => {
  await openSheet(page)
  for (const [shape, style] of [['story', 'andalus'], ['story', 'madinah'], ['square', 'iznik2']] as const) {
    await tab(page, shape).click()
    await radio(page, style).click()
    const s = await settled(page, shape)
    const got: Download[] = []
    const on = (d: Download) => void got.push(d)
    page.on('download', on)
    await page.getByTestId('cards-save').click()
    await expect.poll(() => got.length, { timeout: 60_000 }).toBe(s.count)
    page.off('download', on)
    for (const d of got) expect(d.suggestedFilename(), `${shape} ${style}`).toContain(`-${shape}-${s.drawn}-`)
    const first = fs.readFileSync((await got[0].path())!)
    expect([first.readUInt32BE(16), first.readUInt32BE(20)]).toEqual(SIZE_PX[shape])
    if (s.drawn !== style) expect(s.warn, `${shape} ${style}`).toBeTruthy()
  }
})
