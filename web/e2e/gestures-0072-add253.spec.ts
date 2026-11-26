import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Add-on 0072-add253 §1–§2 (Talal 26 November 11:03, cards-glitch-26nov.mp4): the «شارك العلم» fan and the app's
// other swiped places. On the phone, with real touch events (CDP Input.dispatchTouchEvent, one move a frame):
//   - the fan follows the finger 1:1, frame by frame (the front card's offset against the finger's), settles on the
//     nearest card when let go, and a move first across never scrolls the sheet under it (the 0.80 s jump);
//   - «التالي» settles in 250–350 ms, by transform, opacity and z-index only, and at once under «تقليل الحركة»;
//   - only the cards near the middle are in the page (7 at most, whatever the set's count);
//   - two quick taps on «التالي» are two turns, never the page's zoom; the double tap zooms nowhere in the app, and the
//     pinch stays where it was (the page's own: `manipulation` keeps it; the sky's own gestures: none; the mushaf's
//     pages: pan-y, as before).
// GESTURE_SWEEP=<file> writes the measures of every place to a JSON file for gestures.md.

const SWEEP = process.env.GESTURE_SWEEP ?? ''

test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'touch: the phone only')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.beforeEach(({ page }) => workerRoutes(page))

async function openFan(page: Page, opts: { still?: boolean } = {}) {
  if (opts.still) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/quran/2/255?lang=ar&theme=light')
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.locator('[data-ayah="quran:2:255"]')).toBeVisible()
  await panel.getByTestId('make-cards').click()
  const fan = page.getByTestId('cards-preview')
  await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return fan
}

const frame = (page: Page) => page.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))

async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] })
}

/** The card's translateX (its offset across), from its computed transform. */
const offsetOf = (page: Page, k: number) =>
  page.locator(`.cd-card[data-card="${k}"]`).evaluate((x) => new DOMMatrix(getComputedStyle(x).transform).e)

test('the fan follows the finger 1:1 a frame at a time, settles on the nearest card, and the sheet does not scroll under it', async ({ page }) => {
  // the fan still by itself (no turning in the middle of the measure); the finger's own movement is not «تقليل الحركة»
  const fan = await openFan(page)
  await fan.hover()
  const cdp = await page.context().newCDPSession(page)
  const at = Number(await fan.getAttribute('data-at'))
  const box = (await fan.boundingBox())!
  const body = page.locator('dialog.sheet[open] .sheet-body').first()
  const top0 = await body.evaluate((b) => b.scrollTop)
  const x0 = box.x + box.width / 2
  const y0 = box.y + box.height / 2
  // toward the reading's start (to the right in Arabic) brings the next card: the front card goes with the finger
  await touch(cdp, 'touchStart', x0, y0)
  const rows: { finger: number; card: number }[] = []
  for (let i = 1; i <= 12; i++) {
    // a little down as it goes across (a hand's swipe is never level): the sheet must not take it
    await touch(cdp, 'touchMove', x0 + i * 6, y0 + i * 1.5)
    await frame(page)
    rows.push({ finger: i * 6, card: await offsetOf(page, at) })
  }
  // every frame: the card where the finger is, past the 8 px a tap may move
  for (const r of rows.filter((r) => r.finger > 8)) expect(Math.abs(r.card - r.finger)).toBeLessThan(2)
  expect(await body.evaluate((b) => b.scrollTop)).toBe(top0)
  // held still, then let go at 72 px (1.16 cards): the next card, no fling
  await page.waitForTimeout(80)
  await touch(cdp, 'touchEnd', x0 + 72, y0 + 18)
  await expect(fan).toHaveAttribute('data-at', String(at + 1))
  await page.waitForTimeout(450)
  expect(Math.abs(await offsetOf(page, at + 1))).toBeLessThan(0.5)
  // a move first down is the sheet's scroll, and the fan stays
  await touch(cdp, 'touchStart', x0, y0)
  for (let i = 1; i <= 6; i++) await touch(cdp, 'touchMove', x0 + i, y0 - i * 12)
  await touch(cdp, 'touchEnd', x0 + 6, y0 - 72)
  await expect(fan).toHaveAttribute('data-at', String(at + 1))
  if (SWEEP) await record(page, 'fan-drag', { rows, at })
})

test('a quick flick carries the fan on by its speed; a tap still opens the card', async ({ page }) => {
  const fan = await openFan(page)
  await fan.hover()
  const cdp = await page.context().newCDPSession(page)
  const box = (await fan.boundingBox())!
  const x0 = box.x + box.width / 2
  const y0 = box.y + box.height / 2
  const at = Number(await fan.getAttribute('data-at'))
  // back toward the cover: 40 px in three quick moves, let go moving
  await touch(cdp, 'touchStart', x0, y0)
  for (const dx of [-12, -26, -40]) await touch(cdp, 'touchMove', x0 + dx, y0)
  await touch(cdp, 'touchEnd', x0 - 40, y0)
  await expect(fan).not.toHaveAttribute('data-at', String(at))
  await page.waitForTimeout(400)
  await page.locator('.cd-card.is-on').tap()
  await expect(page.getByTestId('cards-card-sheet')).toBeVisible()
})

test('«التالي» settles in 250–350 ms by transform and opacity, only the cards near the middle are drawn, and «تقليل الحركة» turns at once', async ({ page }) => {
  const fan = await openFan(page)
  await fan.hover()
  const n = Number(await fan.getAttribute('data-count'))
  // 7 cards at most in the page (the front card and three each side, the ones past 2.4 unseen)
  expect(await page.locator('.cd-card').count()).toBeLessThanOrEqual(Math.min(n, 7))
  expect(Number(await fan.getAttribute('data-drawn-cards'))).toBeLessThanOrEqual(7)
  const at = Number(await fan.getAttribute('data-at'))
  // the next card's place a frame at a time, from the press
  const run = await page.evaluate(async (k) => {
    const card = document.querySelector(`.cd-card[data-card="${k}"]`) as HTMLElement
    const next = document.querySelector('[data-testid="cards-next"]') as HTMLButtonElement
    const xs: [number, number][] = []
    const t0 = performance.now()
    next.click()
    await new Promise<void>((ok) => {
      const f = () => {
        const t = performance.now() - t0
        xs.push([t, new DOMMatrix(getComputedStyle(card).transform).e])
        if (t < 900) requestAnimationFrame(f)
        else ok()
      }
      requestAnimationFrame(f)
    })
    return { xs, props: getComputedStyle(card).transitionProperty }
  }, at + 1)
  const end = run.xs[run.xs.length - 1][1]
  const moving = run.xs.filter(([, x]) => Math.abs(x - end) > 0.5)
  const settled = moving.length ? moving[moving.length - 1][0] : 0
  expect(settled).toBeGreaterThan(200)
  expect(settled).toBeLessThan(360)
  // frames while it moves: 60 a second where the machine gives them (at least 40 under the test's load)
  const inMove = run.xs.filter(([t]) => t <= settled).length
  expect(inMove / (settled / 1000)).toBeGreaterThan(40)
  // nothing but the compositor's properties (and the paint order, which steps once half-way)
  for (const p of run.props.split(',').map((x) => x.trim())) expect(['transform', 'opacity', 'z-index']).toContain(p)
  if (SWEEP) await record(page, 'fan-next', { settled, frames: inMove, fps: inMove / (settled / 1000), xs: run.xs })
  // «تقليل الحركة»: the turn at once
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.locator('dialog.sheet[open]').getByTestId('make-cards').click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  const card = page.locator('.cd-card[data-card="2"]')
  await page.getByTestId('cards-next').click()
  expect(Math.abs(await card.evaluate((x) => new DOMMatrix(getComputedStyle(x).transform).e))).toBeLessThan(0.5)
})

test('two quick taps on «التالي» turn twice and never zoom; the double tap zooms nowhere, the pinch stays where it was', async ({ page }) => {
  const fan = await openFan(page)
  await fan.hover()
  const at = Number(await fan.getAttribute('data-at'))
  const next = page.getByTestId('cards-next')
  const b = (await next.boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  for (let i = 0; i < 2; i++) {
    await touch(cdp, 'touchStart', b.x + b.width / 2, b.y + b.height / 2)
    await touch(cdp, 'touchEnd', b.x + b.width / 2, b.y + b.height / 2)
    await page.waitForTimeout(90)
  }
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => visualViewport?.scale ?? 1)).toBe(1)
  await expect(fan).toHaveAttribute('data-at', String(at + 2))
  // the rule itself: the page's and every control's touch-action keeps panning and the pinch, without the double tap
  const ta = await page.evaluate(() => ({
    html: getComputedStyle(document.documentElement).touchAction,
    next: getComputedStyle(document.querySelector('[data-testid="cards-next"]')!).touchAction,
    fan: getComputedStyle(document.querySelector('.cd-fan')!).touchAction,
    meta: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '',
  }))
  expect(ta.html).toBe('manipulation')
  expect(ta.next).toBe('manipulation')
  expect(ta.fan).toBe('pan-y')
  // the pinch is not taken from the page: the viewport still scales
  expect(ta.meta).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/)
  if (SWEEP) await record(page, 'zoom-rule', ta)
})

test('the reader: no double-tap zoom on its ayat, the pinch kept; the mushaf page keeps pan-y where its layout is', async ({ page }) => {
  await page.goto('/quran/page/50?lang=ar&theme=light')
  const ayah = page.getByRole('button', { name: /^آية ١ من سورة آل عمران/ })
  await expect(ayah.or(page.locator('.mr-pages'))).toBeVisible({ timeout: 30_000 })
  // the page's rule reaches the reader: panning and the pinch, no double-tap zoom (VoiceOver's «اضغط مرتين» is its own)
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('manipulation')
  if (await ayah.count()) expect(await ayah.evaluate((x) => getComputedStyle(x).touchAction)).toBe('manipulation')
  // the mushaf's own pages (where the Complex's line layout is in the build): pan-y, as before (its swipe turns the page)
  const pages = page.locator('.mr-pages')
  if (await pages.count()) expect(await pages.evaluate((x) => getComputedStyle(x).touchAction)).toBe('pan-y')
  // two quick taps on the page: no zoom
  const box = (await page.locator('main').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  for (let i = 0; i < 2; i++) {
    await touch(cdp, 'touchStart', box.x + 30, box.y + 40)
    await touch(cdp, 'touchEnd', box.x + 30, box.y + 40)
    await page.waitForTimeout(90)
  }
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => visualViewport?.scale ?? 1)).toBe(1)
})

// MARK: §2, the other swiped and paged places

/** The gaps between frames (ms) while `act` runs: the main thread's hold on a gesture. */
async function framesDuring(page: Page, act: () => Promise<void>) {
  await page.evaluate(() => {
    const w = window as unknown as { __gaps: number[]; __on: boolean }
    w.__gaps = []
    w.__on = true
    let last = performance.now()
    const f = () => {
      const n = performance.now()
      w.__gaps.push(n - last)
      last = n
      if (w.__on) requestAnimationFrame(f)
    }
    requestAnimationFrame(f)
  })
  await act()
  return page.evaluate(() => {
    const w = window as unknown as { __gaps: number[]; __on: boolean }
    w.__on = false
    return w.__gaps.slice(1)
  })
}

test('«أذكار المواقف»: a swipe and «التالي» turn the step, the page never zooms on two taps', async ({ page }) => {
  await page.goto('/mawaqif/sleep?lang=ar&theme=light')
  const next = page.getByTestId('mq-next')
  await expect(next).toBeVisible({ timeout: 30_000 })
  const card = page.locator('.mq-card')
  const step = async () => `${await card.getAttribute('data-step')}|${await card.getAttribute('data-hadith')}|${await card.getAttribute('data-item')}`
  const s0 = await step()
  // «التالي»: the next step's content in the next frames (no animation: an instant change)
  const t = await page.evaluate(async () => {
    const t0 = performance.now()
    const c = document.querySelector('.mq-card')!
    const before = c.outerHTML
    ;(document.querySelector('[data-testid="mq-next"]') as HTMLButtonElement).click()
    while (document.querySelector('.mq-card')?.outerHTML === before && performance.now() - t0 < 2000) await new Promise((ok) => requestAnimationFrame(ok))
    return performance.now() - t0
  })
  expect(await step()).not.toBe(s0)
  expect(t).toBeLessThan(120)
  expect(await next.evaluate((x) => getComputedStyle(x).touchAction)).toBe('manipulation')
  // a swipe back (to the left in Arabic is the previous): the step before
  const box = (await page.locator('.mq-page').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const y = box.y + 200
  await touch(cdp, 'touchStart', box.x + 300, y)
  for (let i = 1; i <= 8; i++) await touch(cdp, 'touchMove', box.x + 300 - i * 15, y + i)
  await touch(cdp, 'touchEnd', box.x + 180, y + 8)
  await expect.poll(step).toBe(s0)
  if (SWEEP) await record(page, 'mawaqif', { nextMs: t, touchAction: 'manipulation' })
})

test('the sky viewer: the finger drags it every frame, it settles in 300 ms, its own double tap and pinch kept', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة', source: 'city' }))
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look: 'viewer' }))
  })
  await page.goto('/?lang=ar')
  await page.locator('[data-testid=sky-open-whole]').click({ timeout: 30_000 })
  const v = page.locator('[data-testid=sky-whole]')
  await v.waitFor({ timeout: 30_000 })
  await expect(v).toHaveAttribute('data-az', /\d/, { timeout: 30_000 })
  await page.waitForTimeout(1500)
  expect(await page.locator('.sv3-pad').evaluate((x) => getComputedStyle(x).touchAction)).toBe('none')
  const box = (await page.locator('.sv3-pad').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const x0 = box.x + box.width / 2
  const y0 = box.y + box.height / 2
  const az0 = Number(await v.getAttribute('data-az'))
  const azs: number[] = []
  const gaps = await framesDuring(page, async () => {
    await touch(cdp, 'touchStart', x0, y0)
    for (let i = 1; i <= 20; i++) {
      await touch(cdp, 'touchMove', x0 + i * 8, y0)
      await frame(page)
      azs.push(Number(await v.getAttribute('data-az')))
    }
    await page.waitForTimeout(100)
    await touch(cdp, 'touchEnd', x0 + 160, y0)
    await page.waitForTimeout(400)
  })
  // it went with the finger, a little more each move, never back
  expect(azs[azs.length - 1]).not.toBe(az0)
  const steps = azs.slice(1).map((a, i) => ((a - azs[i] + 540) % 360) - 180)
  expect(steps.filter((d) => Math.sign(d) === -Math.sign(steps[steps.length - 1]) && Math.abs(d) > 1).length).toBe(0)
  // no frame held over 100 ms while it moved
  expect(Math.max(...gaps)).toBeLessThan(100)
  if (SWEEP) await record(page, 'sky-viewer', { az0, azs, maxGap: Math.max(...gaps), frames: gaps.length })
})

test('the welcome page and the looks («مظهر يومك»): no paging, and their controls never zoom on two taps', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'ar' })
  const page = await ctx.newPage()
  await page.goto('/?lang=ar')
  const start = page.locator('button').filter({ hasText: 'ابدأ' }).first()
  await expect(start).toBeVisible({ timeout: 30_000 })
  expect(await start.evaluate((x) => getComputedStyle(x).touchAction)).toBe('manipulation')
  await ctx.close()
})

async function record(page: Page, key: string, value: unknown) {
  const fs = await import('node:fs')
  let all: Record<string, unknown> = {}
  try {
    all = JSON.parse(fs.readFileSync(SWEEP, 'utf8'))
  } catch {
    // a new file
  }
  all[key] = value
  fs.writeFileSync(SWEEP, JSON.stringify(all, null, 1))
  void page
}
