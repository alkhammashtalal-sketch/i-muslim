import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Add-on 0072-add169 §١ (with add-on 0072-add172 §١): «شارك العلم» with «انشرها» under it, the set's cards in a fan (the
// approved board, relay/w1/0072-review-queue/cards-fan-1.3/fan-mockup.dc.html):
//   - the card shown in the middle, the others leaning on either side (62 px and 9° a card, 14 px lower, 7% smaller),
//     the next one at the reading's end (the left in Arabic);
//   - it turns by itself every 3.4 s; it stops while the pointer or the focus is on it and while a card is open;
//   - the finger drags it to a card, in both reading directions (the board's drag fixed: handoff 3b0afdba §3);
//   - a tap on a card opens it on the whole screen (add-on 0072-add276; it was its sheet): what it holds read to a screen
//     reader (the ayah in the Complex's Hafs face), «افتحه في التطبيق» with its place; closed, the fan on the same card;
//   - choosing a design turns the cards over to it (rotateY, one after another, data-flip 1 then 2 then 0);
//   - «تقليل الحركة»: no turning and no turning over;
//   - «اختر تصميمك»: the twenty-two designs (add-ons 0072-add203/add204), each a small fan of three cards (the middle one an <img> drawn by drawSwatch,
//     the two beside it CSS backgrounds), its name and its line; «لا يسع هذه المجموعة» where its frame does not hold the
//     set; no «زليج» or «إزنيق» in the square;
//   - «احفظ الكل» and «شارك» as they were; «احفظ فيديو» between them (add-on 0072-add169 §٢, its own spec).
// FAN_SHOTS=<dir> saves the review's screenshots (the fan at rest in ar, en, ur at 390 and on the desktop, the flip
// half-way, the card's sheet, the strip with a «لا يسع» swatch, «تقليل الحركة»).
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-fan --workers=2
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
// the ayah's panel from the rows D1 is loaded from (as v2-0072-cards-picker), so the fan runs on vite dev too
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'sura']))
const SHOTS = process.env.FAN_SHOTS ?? ''

async function shot(page: Page, name: string, el?: ReturnType<Page['locator']>, top = true) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  // the builder's sheet at its top (its fan under its title)
  if (top) await page.locator('dialog.sheet[open] .sheet-body').first().evaluate((b) => (b.scrollTop = 0))
  if (el) await el.screenshot({ path: path.join(SHOTS, `${name}.png`) })
  else await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

async function open(page: Page, lang: string, opts: { still?: boolean } = {}) {
  if (opts.still) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/quran/2/255?lang=${lang}&theme=light`)
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.locator('[data-ayah="quran:2:255"]')).toBeVisible()
  await panel.getByTestId('make-cards').click()
  const fan = page.getByTestId('cards-preview')
  await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return fan
}

/** Each card's box and its turn (from its computed transform), by its place in the fan. */
async function placesOf(page: Page) {
  return page.locator('.cd-card').evaluateAll((xs) =>
    xs.map((x) => {
      const r = x.getBoundingClientRect()
      const m = new DOMMatrix(getComputedStyle(x).transform)
      return { k: Number(x.getAttribute('data-card')), cx: r.left + r.width / 2, tx: m.e, ty: m.f, scale: Math.hypot(m.a, m.b), turn: (Math.atan2(m.b, m.a) * 180) / Math.PI, opacity: Number(getComputedStyle(x).opacity), on: x.classList.contains('is-on') }
    }),
  )
}

test.describe('the fan (add-on 0072-add169 §١)', () => {
  test.skip(({ isMobile }) => !isMobile, 'checked on the phone; the desktop takes its screenshots below')

  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`at rest: the card in the middle, the next at the reading's end, 62 px and 9° a card; the title «شارك العلم» with «انشرها» (${lang})`, async ({ page }) => {
      const fan = await open(page, lang, { still: true })
      const n = Number(await fan.getAttribute('data-count'))
      expect(n).toBeGreaterThan(2)
      // only the cards near the middle are drawn (add-on 0072-add253 §1.2): the front card and three each side
      await expect(fan.locator('img.cd-thumb')).toHaveCount(Math.min(n, 7))
      // it opens on the first text card (add-on 0072-add173), the cover before it
      await expect(fan).toHaveAttribute('data-at', '1')
      const ps = await placesOf(page)
      const box = (await fan.boundingBox())!
      const mid = ps.find((p) => p.k === 1)!
      expect(mid.on).toBe(true)
      expect(Math.abs(mid.cx - (box.x + box.width / 2))).toBeLessThan(1.5)
      expect(Math.abs(mid.turn)).toBeLessThan(0.01)
      const rtl = lang !== 'en'
      const next = ps.find((p) => p.k === 2)!
      const prev = ps.find((p) => p.k === 0)!
      // the next card toward the reading's end, the one before toward its start: 62 px each, turned 9°
      expect(next.tx).toBeCloseTo(rtl ? -62 : 62, 0)
      expect(prev.tx).toBeCloseTo(rtl ? 62 : -62, 0)
      expect(next.ty).toBeCloseTo(14, 0)
      expect(next.scale).toBeCloseTo(0.93, 2)
      expect(Math.sign(next.cx - mid.cx)).toBe(rtl ? -1 : 1)
      expect(Math.abs(next.turn)).toBeCloseTo(9, 1)
      expect(Math.sign(next.turn)).toBe(rtl ? -1 : 1)
      // cards further than 2.4 from the middle (the shortest way round) are gone
      for (const p of ps) {
        const d = Math.abs(p.k - 1)
        if (Math.min(d, n - d) > 2.4) expect(p.opacity).toBe(0)
      }
      // the sheet's title and its line (add-on 0072-add172 §١)
      const head = page.locator('dialog.sheet[open] .sheet-title').last()
      await expect(head.locator('h2')).toHaveText(lang === 'ar' ? 'شارك العلم' : lang === 'en' ? 'Share knowledge' : 'علم بانٹیں')
      await expect(head.locator('.sheet-sub')).toHaveText(lang === 'ar' ? 'انشرها' : lang === 'en' ? 'Spread it' : 'اسے پھیلائیں')
      // «احفظ الكل» and «شارك» as they were; «احفظ فيديو» between them (add-on 0072-add169 §٢, v2-0072-cards-video.spec.ts)
      await expect(page.getByTestId('cards-save')).toHaveText(lang === 'ar' ? 'احفظ الكل' : lang === 'en' ? 'Save all' : 'سب محفوظ کریں')
      await expect(page.getByTestId('cards-share')).toBeVisible()
      await expect(page.getByTestId('cards-video')).toHaveText(lang === 'ar' ? 'احفظ فيديو' : lang === 'en' ? 'Save video' : 'ویڈیو محفوظ کریں')
      await expect(page.getByTestId('cards-video')).toBeEnabled()
      // the page never wider than the screen
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
      await page.waitForTimeout(100)
      await shot(page, `fan-rest-${lang}-390`)
    })

  test('it turns by itself every 3.4 s, and stops while a card is open', async ({ page }) => {
    const fan = await open(page, 'ar')
    await expect(fan).toHaveAttribute('data-turning', 'true')
    // each turn one card on, 3.4 s after the one before (measured in the page: the run's own pace does not count)
    await fan.evaluate((el) => {
      const log: [number, string][] = []
      ;(window as unknown as { __turns: [number, string][] }).__turns = log
      new MutationObserver(() => log.push([performance.now(), el.getAttribute('data-at') ?? ''])).observe(el, { attributes: true, attributeFilter: ['data-at'] })
    })
    await expect.poll(() => page.evaluate(() => (window as unknown as { __turns: unknown[] }).__turns.length), { timeout: 12_000 }).toBeGreaterThanOrEqual(2)
    const turns = await page.evaluate(() => (window as unknown as { __turns: [number, string][] }).__turns)
    const n = Number(await fan.getAttribute('data-count'))
    expect((Number(turns[1][1]) - Number(turns[0][1]) + n) % n).toBe(1)
    const gap = turns[1][0] - turns[0][0]
    expect(gap).toBeGreaterThanOrEqual(3350)
    expect(gap).toBeLessThan(5000)
    // a tap on the card: the card on the whole screen (add-on 0072-add276), and the fan still
    await fan.locator('.cd-card.is-on').click()
    const sheet = page.getByTestId('cards-viewer')
    await expect(sheet).toBeVisible()
    await expect(fan).toHaveAttribute('data-turning', 'false')
    const at = await fan.getAttribute('data-at')
    await page.waitForTimeout(3800)
    await expect(fan).toHaveAttribute('data-at', at!)
    await page.getByTestId('cards-viewer-close').click()
    await expect(sheet).toHaveCount(0)
    // closed: it turns again (the pointer off it)
    await page.mouse.move(2, 2)
    await expect(fan).toHaveAttribute('data-turning', 'true')
  })

  for (const lang of ['ar', 'en'] as const)
    test(`the finger drags it to a card, both ways (${lang})`, async ({ page }) => {
      const fan = await open(page, lang, { still: true })
      const box = (await fan.boundingBox())!
      const y = box.y + box.height / 2
      // held still before the release (no fling): the cards follow the finger 1:1 (add-on 0072-add253 §1.1), 62 px a card
      const drag = async (dx: number) => {
        await page.mouse.move(box.x + box.width / 2, y)
        await page.mouse.down()
        for (let k = 1; k <= 6; k++) await page.mouse.move(box.x + box.width / 2 + (dx * k) / 6, y)
        await page.waitForTimeout(80)
        await page.mouse.up()
        await page.waitForTimeout(400)
      }
      // toward the reading's start brings the next card: to the right in Arabic, to the left in English
      const toNext = lang === 'ar' ? 66 : -66
      await expect(fan).toHaveAttribute('data-at', '1')
      await drag(toNext)
      await expect(fan).toHaveAttribute('data-at', '2')
      await drag(toNext)
      await expect(fan).toHaveAttribute('data-at', '3')
      await drag(-toNext)
      await expect(fan).toHaveAttribute('data-at', '2')
      // a short move is no drag: the card stays
      await drag(lang === 'ar' ? 20 : -20)
      await expect(fan).toHaveAttribute('data-at', '2')
    })

  test('a tap on a card opens it on the whole screen: the card as saved, what it holds read aloud, «افتحه في التطبيق»', async ({ page }) => {
    const fan = await open(page, 'ar', { still: true })
    await expect(fan).toHaveAttribute('data-at', '1')
    await fan.locator('.cd-card.is-on').click()
    // add-on 0072-add276: the card sheet of add-on 0072-add169 §١ became the whole screen; its text is there for a screen
    // reader (the ayah in Hafs), and «افتحه في التطبيق» is kept
    const viewer = page.getByTestId('cards-viewer')
    await expect(viewer).toBeVisible()
    await expect(viewer).toHaveAttribute('data-at', '1')
    await expect(viewer).toHaveAttribute('data-final', 'true', { timeout: 30_000 })
    const ayah = viewer.locator('.sr-only .cd-card-ayah').first()
    await expect(ayah).toHaveCount(1)
    expect(await ayah.evaluate((x) => getComputedStyle(x).fontFamily)).toMatch(/Cards Hafs/)
    await expect(viewer.locator('.sr-only .cd-card-source').first()).not.toBeEmpty()
    const openIn = page.getByTestId('cards-viewer-open-in-app')
    await expect(openIn).toHaveText('افتحه في التطبيق')
    await shot(page, 'card-viewer-ar-390', undefined, false)
    // closed: back to the fan, on the same card
    await page.getByTestId('cards-viewer-close').click()
    await expect(viewer).toHaveCount(0)
    await expect(page.getByTestId('cards-sheet')).toBeVisible()
    await expect(fan).toHaveAttribute('data-at', '1')
    // «افتحه في التطبيق» from the ayah's own page: the builder closes on the place it came from
    await fan.locator('.cd-card.is-on').click()
    await page.getByTestId('cards-viewer-open-in-app').click()
    await expect(page.getByTestId('cards-sheet')).toHaveCount(0)
    await expect(page).toHaveURL(/\/quran\/2\/255/)
  })

  test('choosing a design turns the cards over to it, one after another; «تقليل الحركة» changes them at once', async ({ page }) => {
    let fan = await open(page, 'ar')
    await fan.hover()
    const group = page.getByTestId('cards-styles')
    // every value data-flip takes, in order
    await fan.evaluate((el) => {
      const seen: string[] = []
      ;(window as unknown as { __flips: string[] }).__flips = seen
      new MutationObserver(() => seen.push(el.getAttribute('data-flip') ?? '')).observe(el, { attributes: true, attributeFilter: ['data-flip'] })
    })
    await group.getByRole('radio', { name: 'الليل', exact: true }).click()
    await expect(fan).toHaveAttribute('data-style', 'night')
    await expect(fan).toHaveAttribute('data-flip', '1', { timeout: 30_000 })
    // half-way: the cards turned edge-on, each after the one nearer the middle
    await page.waitForTimeout(260)
    const turns = await page.locator('.cd-card').evaluateAll((xs) => xs.map((x) => getComputedStyle(x).transitionDelay))
    // the front card (the first text card, 1) first, those beside it 70 ms after
    expect(turns[1]).toBe('0s')
    expect(turns[0]).toBe('0.07s')
    expect(turns[2]).toBe('0.07s')
    await shot(page, 'fan-flip-ar-390')
    // turned edge-on, the pictures changed, turned back: 1, 2, 0
    await expect(fan).toHaveAttribute('data-flip', '0', { timeout: 3_000 })
    await expect(fan).toHaveAttribute('data-ready', 'true')
    expect(await page.evaluate(() => (window as unknown as { __flips: string[] }).__flips)).toEqual(['1', '2', '0'])
    // «تقليل الحركة»: no turning over, no turning by itself
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    await page.locator('dialog.sheet[open]').getByTestId('make-cards').click()
    fan = page.getByTestId('cards-preview')
    await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    await expect(fan).toHaveAttribute('data-turning', 'false')
    expect(await fan.locator('.cd-card').first().evaluate((x) => getComputedStyle(x).transitionDuration)).toMatch(/^0s/)
    const seen = new Set<string>()
    const watch = setInterval(() => void fan.getAttribute('data-flip').then((v) => v && seen.add(v)).catch(() => {}), 50)
    await group.getByRole('radio', { name: 'الواحة', exact: true }).click()
    await expect(fan).toHaveAttribute('data-style', 'oasis')
    await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
    clearInterval(watch)
    expect([...seen].filter((v) => v !== '0')).toEqual([])
    await page.waitForTimeout(3800)
    await expect(fan).toHaveAttribute('data-at', '1')
    await shot(page, 'fan-still-ar-390')
  })

  test('«اختر تصميمك»: twenty-three small fans with their names and lines; «لا يسع» where the frame does not hold the set; twenty in the square', async ({ page }) => {
    await open(page, 'ar', { still: true })
    const group = page.getByTestId('cards-styles')
    await expect(page.locator('.cd-pick-title')).toHaveText('اختر تصميمك')
    // twenty-two designs: the twenty, «الأندلس» (add-on 0072-add203) and «المدينة» (add-on 0072-add204) after them
    // (cards/model.ts STYLES); the test said twenty from before those two; twenty-three with the new «إزنيق» beside «إزنيق الكلاسيكي» (Talal, 1 December)
    await expect(group.getByRole('radio')).toHaveCount(23)
    await expect(group.locator('img')).toHaveCount(23, { timeout: 90_000 })
    // each: its middle card an <img> (drawSwatch), the two beside it CSS backgrounds of its own card
    for (const b of (await group.getByRole('radio').all()).slice(0, 4)) {
      const bg = await b.locator('.cd-mini.is-a').evaluate((x) => getComputedStyle(x).backgroundImage)
      expect(bg).toMatch(/^url\("data:image\/png/)
    }
    await expect(group.locator('.cd-style-about')).toHaveCount(23)
    expect((await group.locator('.cd-style-about').allTextContents()).slice(0, 3)).toEqual(['إطار ذهبي مزدوج', 'ورق مكتوب بعناية', 'هندسة وخط كوفي'])
    // one row that scrolls sideways, the page itself never wider than the screen
    const tops = await group.getByRole('radio').evaluateAll((xs) => xs.map((x) => Math.round(x.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
    expect(await group.evaluate((g) => g.scrollWidth > g.clientWidth + 100)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    // the line on exactly the swatches whose frame does not hold the set (Ayat al-Kursi with its tafsir: some do not)
    await expect(group).toHaveAttribute('data-measured', 'true', { timeout: 90_000 })
    const no = group.locator('.cd-style[data-fits="false"]')
    expect(await no.count()).toBeGreaterThan(0)
    for (const b of await group.getByRole('radio').all()) {
      const nofit = (await b.getAttribute('data-fits')) === 'false'
      await expect(b.getByTestId('cards-style-nofit')).toHaveCount(nofit ? 1 : 0)
      if (nofit) await expect(b).toHaveAccessibleDescription('لا يسع هذه المجموعة')
    }
    if (SHOTS) {
      await no.first().scrollIntoViewIfNeeded()
      await page.locator('.cd-pick').screenshot({ path: path.join(SHOTS, 'strip-nofit-ar-390.png') })
    }
    // the square: all twenty-three (add-on 0072-add273 §4, the test left at twenty then), «زليج» and the two «إزنيق»
    // with their line «لا يسع هذه المجموعة» (CardsSheet.tsx NOT_SQUARE)
    await page.locator('.cd-pick .rd-tabs').first().getByRole('tab').nth(3).click()
    await expect(group).toHaveAttribute('data-count', '23')
    for (const st of ['zellige', 'iznik', 'iznik2']) await expect(group.locator(`.cd-style[data-style="${st}"]`).getByTestId('cards-style-nofit')).toHaveCount(1)
  })
})

test.describe('the review’s screenshots on the desktop', () => {
  test.skip(({ isMobile }) => isMobile || !SHOTS, 'the desktop screenshots only (FAN_SHOTS)')
  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`the fan at rest on the desktop (${lang})`, async ({ page }) => {
      const fan = await open(page, lang, { still: true })
      await expect(fan.locator('img.cd-thumb')).toHaveCount(Number(await fan.getAttribute('data-count')))
      await expect(fan).toHaveAttribute('data-at', '1')
      await page.waitForTimeout(100)
      await shot(page, `fan-rest-${lang}-desktop`)
    })
})
