import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Add-on 0072-add173: the fan of «شارك العلم» whole under the sheet's head. When the builder opens, and after the cards
// turn over to a design chosen in «اختر تصميمك», the front card's box lies entirely inside what the sheet shows under
// its head (the sheet's scrolling body, inside the screen), with its picture loaded, and the two cards beside it show an
// edge; on the phone 390×844, the iPhone SE 375×667 (the fan made smaller by one fixed ratio, never cut) and an Android
// phone 360×800. And «اختر تصميمك»'s small fans are the design's own cover with the set's text (draw.ts drawCover), not
// a word alone.
// FAN173_SHOTS=<dir> saves the review's screenshots (on open at the three sizes in Arabic, in Urdu, after turning over to
// «تذهيب»).
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-fan-whole --project=mobile --workers=2
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the phones’ sizes')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'sura']))
const SHOTS = process.env.FAN173_SHOTS ?? ''

const SIZES = [
  ['390x844', 390, 844],
  ['se-375x667', 375, 667],
  ['android-360x800', 360, 800],
] as const

async function open(page: Page, lang: string, ayah = '2/255') {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/quran/${ayah}?lang=${lang}&theme=light`)
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.locator(`[data-ayah="quran:${ayah.replace('/', ':')}"]`)).toBeVisible()
  await panel.getByTestId('make-cards').click()
  const fan = page.getByTestId('cards-preview')
  await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  await expect(fan.locator('.cd-card.is-on img.cd-thumb')).toBeVisible()
  return fan
}

/** The front card's box against what the builder's sheet shows under its head: inside it whole (1 px of rounding); and
 *  how much of each card beside it shows outside the front card. */
async function placed(page: Page) {
  return page.evaluate(() => {
    const sheet = document.querySelector('[data-testid="cards-sheet"]')!
    const dialog = sheet.closest('dialog')!
    const body = sheet.closest('.sheet-body')!
    const head = dialog.querySelector(':scope > .sheet-head')!.getBoundingClientRect()
    const b = body.getBoundingClientRect()
    const area = { top: Math.max(head.bottom, b.top, 0), bottom: Math.min(b.bottom, innerHeight), left: Math.max(b.left - 20, 0), right: Math.min(b.right + 20, innerWidth) }
    const front = document.querySelector('.cd-card.is-on')!
    const at = Number(front.getAttribute('data-card'))
    const f = front.getBoundingClientRect()
    const inside = f.top >= area.top - 1 && f.bottom <= area.bottom + 1 && f.left >= area.left - 1 && f.right <= area.right + 1
    // a card beside it: the part of its box outside the front card's, inside the area
    const edge = (k: number) => {
      const c = document.querySelector(`.cd-card[data-card="${k}"]`)
      if (!c || Number(getComputedStyle(c).opacity) === 0) return 0
      const r = c.getBoundingClientRect()
      const l = Math.max(r.left, area.left)
      const rr = Math.min(r.right, area.right)
      return Math.max(0, f.left - l, rr - f.right)
    }
    const n = document.querySelectorAll('.cd-card').length
    return { inside, front: [f.left, f.top, f.right, f.bottom].map(Math.round), area: [area.left, area.top, area.right, area.bottom].map(Math.round), scrollTop: body.scrollTop, before: edge((at - 1 + n) % n), after: edge((at + 1) % n) }
  })
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

for (const [name, w, h] of SIZES)
  test(`${name}: on open the front card whole under the head, the two beside it at its edges; after turning over to «تذهيب» too`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    // al-Ikhlas 1 with its tafsir: a set «تذهيب» holds (Ayat al-Kursi's it gives to «المخطوطة», decision 90)
    const fan = await open(page, 'ar', '112/1')
    let p = await placed(page)
    expect(p.scrollTop).toBe(0)
    expect(p.inside, JSON.stringify(p)).toBe(true)
    expect(p.before, JSON.stringify(p)).toBeGreaterThan(8)
    expect(p.after, JSON.stringify(p)).toBeGreaterThan(8)
    await shot(page, `open-ar-${name}`)
    // the design chosen far down in the strip: the sheet brings the fan back whole for the cards to turn over
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const radio = page.getByTestId('cards-styles').getByRole('radio', { name: 'تذهيب', exact: true })
    await radio.scrollIntoViewIfNeeded()
    await radio.click()
    await expect(fan).toHaveAttribute('data-style', 'tadhhib')
    await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    await expect(fan).toHaveAttribute('data-flip', '0', { timeout: 3_000 })
    await page.waitForTimeout(800)
    p = await placed(page)
    expect(p.inside, JSON.stringify(p)).toBe(true)
    if (name === '390x844') await shot(page, `flip-tadhhib-ar-${name}`)
  })

test('Urdu at 390×844: the front card whole under the head', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'ur')
  const p = await placed(page)
  expect(p.inside, JSON.stringify(p)).toBe(true)
  await shot(page, 'open-ur-390x844')
})

test('«اختر تصميمك»: each small fan is its design’s own cover with the set’s text, its name and its line', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'ar', '112/1')
  const group = page.getByTestId('cards-styles')
  await group.scrollIntoViewIfNeeded()
  // the twenty-two designs since add-ons 0072-add203/add204 («الأندلس», «المسجد النبوي»), twenty-three with the new «إزنيق» beside «إزنيق الكلاسيكي»
  await expect(group.locator('img.cd-mini')).toHaveCount(23, { timeout: 90_000 })
  // the middle card is the design's cover (drawCover), and the two beside it the same picture
  for (const b of await group.getByRole('radio').all()) {
    await expect(b.locator('img.cd-mini')).toHaveAttribute('data-kind', 'cover')
    const [mid, side] = await b.evaluate((x) => [x.querySelector('img.cd-mini')!.getAttribute('src'), getComputedStyle(x.querySelector('.cd-mini.is-a')!).backgroundImage])
    expect(side).toContain(mid!.slice(0, 64))
    await expect(b.locator('.cd-style-name')).not.toBeEmpty()
    await expect(b.locator('.cd-style-about')).not.toBeEmpty()
  }
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true })
    await page.locator('.cd-pick').screenshot({ path: path.join(SHOTS, 'strip-covers-ar-390.png') })
  }
})
