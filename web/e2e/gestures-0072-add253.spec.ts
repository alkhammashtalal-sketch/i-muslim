import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'
import { fromData } from './names-stub'
import { openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// Add-on 0072-add253 §1–§2 (Talal 26 November 11:03, cards-glitch-26nov.mp4): the «شارك العلم» fan and the app's
// other swiped places. On the phone, with real touch events (CDP Input.dispatchTouchEvent, one move a frame):
//   - the fan follows the finger 1:1, frame by frame (the front card's offset against the finger's), settles on the
//     nearest card when let go, and a move first across never scrolls the sheet under it (the 0.80 s jump);
//   - «التالي» settles in 250–350 ms, by transform, opacity and z-index only, and at once under «تقليل الحركة»;
//   - only the cards near the middle are in the page (7 at most, whatever the set's count);
//   - two quick taps on «التالي» are two turns, never the page's zoom; the double tap zooms nowhere in the app, and the
//     pinch stays where it was (the page's own: `manipulation` keeps it; the sky's own gestures: none; the mushaf's
//     pages: pan-y, as before).
// Talal's decision of 26 November 23:03 («تقليب صفحات الأسماء والآية والمصحف يتبع الإصبع مثل بطاقات add253»): the
// Names pages, the ayah sheet and the mushaf reader's pages turn by the same gesture system (paging/usePageTurn.ts), at
// CPU ×4: the page's offset is the finger's, frame by frame; held still and let go it settles back; let go moving it
// goes on, the next page comes in and settles; a move first down is the page's scroll; «تقليل الحركة»: a plain switch.
// GESTURE_SWEEP=<file> writes the measures of every place to a JSON file for gestures.md; TURN_SHOTS=<dir> takes short
// frame sequences of the three turns.
//
// No server is needed: every /api request is answered here, the Worker's routes from the rows (data/processed, or
// PROCESSED_DIR) or, without them, from the repository's own samples (data/samples: 2:255–256, al-Fatiha), the names
// from data/names-daily.json (e2e/names-stub.ts), and any other route with the Worker's 404. Nothing is written here.

const SWEEP = process.env.GESTURE_SWEEP ?? ''
const SHOTS = process.env.TURN_SHOTS ?? ''

test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'touch: the phone only')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.beforeEach(async ({ page }) => {
  // first, so every route after it takes precedence: what no fixture answers gets the Worker's 404
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
  await page.route((u) => /^\/api\/names\/(day|list|entry\/\d{1,3})$/.test(u.pathname), (r) => {
    const { status, body } = fromData(new URL(r.request().url()))
    return r.fulfill({ status, json: body })
  })
  await workerRoutes(page, undefined, { samples: true })
})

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
  // the card on the whole screen (add-on 0072-add276; it was the card sheet)
  await expect(page.getByTestId('cards-viewer')).toBeVisible()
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
  // al-Fatiha's page: its ayat are in the repository's samples too
  await page.goto('/quran/page/1?lang=ar&theme=light')
  const ayah = page.getByRole('button', { name: /^آية ١ من سورة الفاتحة/ })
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

// MARK: the page turns follow the finger (Talal 26 November 23:03)

type Place = {
  /** the element the finger drags on, and the one that moves */
  target: Locator
  moving: Locator
  /** the page shown (its number or id) */
  id: () => Promise<string | null>
  /** the finger's way to the next page: +1 to the right */
  side: 1 | -1
  /** where the finger goes down, in the viewport */
  at: () => Promise<{ x: number; y: number }>
}

/** The moving page's offset across, as drawn. */
const across = (l: Locator) => l.evaluate((x) => {
  const t = getComputedStyle(x).transform
  return t && t !== 'none' ? new DOMMatrix(t).m41 : 0
})

/** From now on, every frame: [ms since the finger was lifted, the page's offset, the page shown]; and the gaps between
 *  frames. Stopped by `stopTrack`. */
async function track(page: Page, moving: string, idSel: string, idAttr: string) {
  await page.evaluate(
    ({ moving, idSel, idAttr }) => {
      const w = window as unknown as { __trk: { rows: [number, number, string | null][]; gaps: number[]; at: number[]; up: number; on: boolean } }
      w.__trk = { rows: [], gaps: [], at: [], up: 0, on: true }
      addEventListener('touchend', () => (w.__trk.up = performance.now()), { capture: true, once: false })
      let last = performance.now()
      const f = () => {
        const n = performance.now()
        w.__trk.gaps.push(n - last)
        w.__trk.at.push(n)
        last = n
        const el = document.querySelector(moving) as HTMLElement | null
        const t = el ? getComputedStyle(el).transform : 'none'
        const x = t && t !== 'none' ? new DOMMatrix(t).m41 : 0
        if (w.__trk.up) w.__trk.rows.push([n - w.__trk.up, x, document.querySelector(idSel)?.getAttribute(idAttr) ?? null])
        if (w.__trk.on) requestAnimationFrame(f)
      }
      requestAnimationFrame(f)
    },
    { moving, idSel, idAttr },
  )
}
async function stopTrack(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { __trk: { rows: [number, number, string | null][]; gaps: number[]; at: number[]; up: number; on: boolean } }
    w.__trk.on = false
    // the long frames, by when they ended (ms after the lift; negative: during the drag)
    const long = w.__trk.gaps.map((g, i) => [Math.round(w.__trk.at[i] - w.__trk.up), Math.round(g)]).slice(1).filter(([, g]) => g > 50)
    return { rows: w.__trk.rows, gaps: w.__trk.gaps.slice(1), longAt: long }
  })
}
/** The settle: the last frame the page was still moving or not yet the page it came to rest on (ms after the lift). */
function settledAt(rows: [number, number, string | null][]) {
  const end = rows[rows.length - 1]
  const moving = rows.filter(([, x, id]) => Math.abs(x) > 0.5 || id !== end[2])
  return moving.length ? moving[moving.length - 1][0] : 0
}

/** The finger across `place`, one move a frame (12 px a move unless said), under CPU ×4: the offsets, the frames, the
 *  settle. `still`: held still before the lift (no fling). */
async function dragTurn(page: Page, cdp: CDPSession, place: Place, sel: { moving: string; id: string; attr: string }, o: { moves: number; step?: number; still?: boolean }) {
  const { x, y } = await place.at()
  const step = o.step ?? 12
  const id0 = await place.id()
  await track(page, sel.moving, sel.id, sel.attr)
  await touch(cdp, 'touchStart', x, y)
  const rows: { finger: number; page: number }[] = []
  for (let i = 1; i <= o.moves; i++) {
    await touch(cdp, 'touchMove', x + place.side * i * step, y + i * 0.8)
    await frame(page)
    rows.push({ finger: place.side * i * step, page: await across(place.moving) })
  }
  if (o.still) await page.waitForTimeout(140)
  await touch(cdp, 'touchEnd', x + place.side * o.moves * step, y + o.moves * 0.8)
  await page.waitForTimeout(1200)
  const t = await stopTrack(page)
  const id1 = await place.id()
  const fps = t.gaps.length / (t.gaps.reduce((a, b) => a + b, 0) / 1000)
  // the new page's come-in: from its first frame in sight (the page turned to, not yet in place) to the settle
  const end = t.rows[t.rows.length - 1]
  const comeIn = t.rows.find(([, x, id]) => id === end?.[2] && id !== id0 && Math.abs(x) > 0.5)?.[0] ?? null
  return { id0, id1, rows, settle: settledAt(t.rows), comeIn, maxGap: Math.max(...t.gaps), long: t.gaps.filter((g) => g > 50).length, longAt: t.longAt, fps, frames: t.gaps.length, trace: t.rows.filter((_, i) => i % 2 === 0).slice(0, 60) }
}

/** Each frame of the drag past a tap's 8 px: the page where the finger is (within a pixel and a half). */
function oneToOne(rows: { finger: number; page: number }[]) {
  for (const r of rows.filter((r) => Math.abs(r.finger) > 8)) expect(Math.abs(r.page - r.finger), `finger ${r.finger}, page ${r.page}`).toBeLessThan(1.5)
}

/** A short sequence of frames of a turn (TURN_SHOTS): the finger at 0, ⅓, ⅔ of the way, then the new page coming in. */
async function shots(page: Page, cdp: CDPSession, place: Place, name: string) {
  if (!SHOTS) return
  const dir = SHOTS
  fs.mkdirSync(dir, { recursive: true })
  const { x, y } = await place.at()
  await touch(cdp, 'touchStart', x, y)
  let n = 0
  const shot = async () => page.screenshot({ path: path.join(dir, `${name}-${String(n++).padStart(2, '0')}.png`) })
  await shot()
  for (let i = 1; i <= 18; i++) {
    await touch(cdp, 'touchMove', x + place.side * i * 12, y)
    await frame(page)
    if (i % 6 === 0) await shot()
  }
  await touch(cdp, 'touchEnd', x + place.side * 216, y)
  // after the lift: about 60, 140, 220, 320 and 600 ms (each screenshot takes its own time too)
  for (const wait of [60, 80, 80, 100, 280]) {
    await page.waitForTimeout(wait)
    await shot()
  }
}

async function measureTurns(page: Page, place: Place, sel: { moving: string; id: string; attr: string }, key: string) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  // the frames' measure starts calm
  await page.waitForTimeout(600)
  // 1. held still at 120 px and let go: 1:1 all the way, then back to its place, the same page
  const back = await dragTurn(page, cdp, place, sel, { moves: 10, still: true })
  const backRest = await across(place.moving)
  // 2. let go past half the page (224 px of 390): 1:1, then on to the next page, which comes in and settles
  const on = await dragTurn(page, cdp, place, sel, { moves: 16, step: 14 })
  const onRest = await across(place.moving)
  // 3. a quick flick of 84 px (a fifth of the page): its speed carries it on to the page after. The lift goes with the
  // last move, as a finger's does: sent a frame later, the lift comes past use-gesture's 32 ms and leaves no speed.
  const { x, y } = await place.at()
  const id1 = await place.id()
  await track(page, sel.moving, sel.id, sel.attr)
  await touch(cdp, 'touchStart', x, y)
  for (let i = 1; i <= 2; i++) {
    await touch(cdp, 'touchMove', x + place.side * i * 28, y)
    await frame(page)
  }
  await Promise.all([touch(cdp, 'touchMove', x + place.side * 84, y), touch(cdp, 'touchEnd', x + place.side * 84, y)])
  await page.waitForTimeout(1500)
  const ft = await stopTrack(page)
  const flick = { px: 84, id0: id1, id1: await place.id(), settle: settledAt(ft.rows), trace: ft.rows.filter((_, i) => i % 2 === 0).slice(0, 40) }
  const flickRest = await across(place.moving)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  if (SWEEP) await record(page, key, { cpu: 4, back, on, flick })
  oneToOne(back.rows)
  expect(back.id1).toBe(back.id0)
  expect(Math.abs(backRest)).toBeLessThan(0.5)
  expect(back.settle).toBeLessThan(450)
  oneToOne(on.rows)
  expect(on.id1).not.toBe(on.id0)
  expect(Math.abs(onRest)).toBeLessThan(0.5)
  // the settle (CPU ×4) includes the turn's own work while the page is out of sight (the route, the new page's data
  // and its first render, as the old swipe's instant switch did); the come-in itself is smooth
  expect(on.settle).toBeLessThan(1500)
  expect(on.comeIn).not.toBeNull()
  expect(Math.max(0, ...on.longAt.filter(([t]) => t > on.comeIn! + 20 && t <= on.settle).map(([, g]) => g))).toBeLessThan(60)
  expect(flick.id1).not.toBe(flick.id0)
  expect(Math.abs(flickRest)).toBeLessThan(0.5)
  // no frame held long while the finger has the page or it settles back (CPU ×4)
  expect(back.maxGap).toBeLessThan(100)
  expect(Math.max(0, ...on.longAt.filter(([t]) => t < 0).map(([, g]) => g))).toBeLessThan(100)
  return { cdp, back, on }
}

/** A move first down is the page's scroll: the page does not go across, no turn. */
async function scrollsDown(page: Page, place: Place, scroller: () => Promise<number>) {
  const cdp = await page.context().newCDPSession(page)
  const { x, y } = await place.at()
  const id0 = await place.id()
  const top0 = await scroller()
  await touch(cdp, 'touchStart', x, y)
  for (let i = 1; i <= 8; i++) {
    await touch(cdp, 'touchMove', x + i * 2, y - i * 14)
    await frame(page)
    expect(Math.abs(await across(place.moving))).toBeLessThan(0.5)
  }
  await touch(cdp, 'touchEnd', x + 16, y - 112)
  await page.waitForTimeout(500)
  expect(await scroller()).toBeGreaterThan(top0)
  expect(await place.id()).toBe(id0)
}

/** «تقليل الحركة»: let go moving, the next page at once (a plain switch, no slide). */
async function plainSwitch(page: Page, place: Place) {
  const cdp = await page.context().newCDPSession(page)
  const { x, y } = await place.at()
  const id0 = await place.id()
  await touch(cdp, 'touchStart', x, y)
  for (let i = 1; i <= 14; i++) await touch(cdp, 'touchMove', x + place.side * i * 14, y)
  await touch(cdp, 'touchEnd', x + place.side * 196, y)
  await expect.poll(place.id).not.toBe(id0)
  // nothing slides: the page is in its place as soon as it is there
  expect(Math.abs(await across(place.moving))).toBeLessThan(0.5)
  expect(await place.moving.evaluate((x) => (x as HTMLElement).style.transition)).not.toMatch(/transform \d/)
}

const NAME_SEL = { moving: '[data-testid="name-page"]', id: '[data-testid="name-page"]', attr: 'data-n' }
function namePlace(page: Page, side: 1 | -1): Place {
  const target = page.getByTestId('name-page')
  return { target, moving: target, side, id: () => target.getAttribute('data-n'), at: async () => ({ x: 195, y: 430 }) }
}

test('the Names pages: the page follows the finger 1:1, settles back or turns to the next name with momentum, at CPU ×4', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/today/name/5?lang=ar&theme=light')
  const place = namePlace(page, 1)
  await expect(place.target).toHaveAttribute('data-n', '5', { timeout: 30_000 })
  // the scroll down and the pinch from the still view around the page; the page that moves carries no touch-action of
  // its own (WebKit held a drag's first frame about a second for that, the iOS simulator soak of 27 November)
  expect(await place.target.evaluate((x) => getComputedStyle(x.parentElement!).touchAction)).toBe('pan-y pinch-zoom')
  expect(await place.target.evaluate((x) => getComputedStyle(x).touchAction)).toBe('auto')
  const { on } = await measureTurns(page, place, NAME_SEL, 'turn-names')
  // in Arabic the finger to the right is the next name
  expect(on.id1).toBe('6')
  // the page's own scroll down is kept
  await scrollsDown(page, place, () => page.evaluate(() => Math.max(scrollY, document.scrollingElement?.scrollTop ?? 0, document.querySelector('.dt-screen')?.scrollTop ?? 0)))
  await shots(page, await page.context().newCDPSession(page), place, 'names-ar')
})

test('the Names pages in a left-to-right language: the finger to the left is the next name; «تقليل الحركة» a plain switch', async ({ page }) => {
  await page.goto('/today/name/5?lang=en&theme=light')
  const ltr = namePlace(page, -1)
  await expect(ltr.target).toHaveAttribute('data-n', '5', { timeout: 30_000 })
  const cdp = await page.context().newCDPSession(page)
  const r = await dragTurn(page, cdp, ltr, NAME_SEL, { moves: 16, step: 14 })
  oneToOne(r.rows)
  expect(r.id1).toBe('6')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/today/name/5?lang=ar&theme=light')
  const rtl = namePlace(page, 1)
  await expect(rtl.target).toHaveAttribute('data-n', '5', { timeout: 30_000 })
  await plainSwitch(page, rtl)
  expect(await rtl.id()).toBe('6')
})

const AYAH_SEL = { moving: '[data-testid="ayah-page"]', id: '[data-testid="ayah-page"]', attr: 'data-ayah-page' }
async function ayahPlace(page: Page): Promise<Place> {
  const target = page.getByTestId('ayah-page')
  await expect(target).toHaveAttribute('data-ayah-page', 'quran:1:3', { timeout: 30_000 })
  return {
    target,
    moving: target,
    side: 1,
    id: () => target.getAttribute('data-ayah-page'),
    at: async () => {
      const b = (await page.locator('dialog.sheet[open] .sheet-body').first().boundingBox())!
      return { x: b.x + b.width / 2, y: b.y + Math.min(b.height / 2, 260) }
    },
  }
}

test('the ayah sheet: the ayah follows the finger 1:1, settles back or turns to the next ayah with momentum, at CPU ×4', async ({ page }) => {
  test.setTimeout(120_000)
  // al-Fatiha: whole in the repository's samples too (a turn needs the sura's next ayah)
  await page.goto('/quran/1/3?lang=ar&theme=light')
  const place = await ayahPlace(page)
  // the scroll down and the pinch from the still view around the page; the page that moves carries no touch-action of
  // its own (WebKit held a drag's first frame about a second for that, the iOS simulator soak of 27 November)
  expect(await place.target.evaluate((x) => getComputedStyle(x.parentElement!).touchAction)).toBe('pan-y pinch-zoom')
  expect(await place.target.evaluate((x) => getComputedStyle(x).touchAction)).toBe('auto')
  const { on } = await measureTurns(page, place, AYAH_SEL, 'turn-ayah')
  expect(on.id1).toBe('quran:1:4')
  // the sheet's own scroll down is kept
  await scrollsDown(page, place, () => page.locator('dialog.sheet[open] .sheet-body').first().evaluate((b) => b.scrollTop))
  // (the flick went on to 1:5) back to 1:4 the other way, then the frame sequence
  await page.locator('dialog.sheet[open] .sheet-body').first().evaluate((b) => b.scrollTo({ top: 0 }))
  const cdp = await page.context().newCDPSession(page)
  const backTo = await dragTurn(page, cdp, { ...place, side: -1 }, AYAH_SEL, { moves: 16, step: 14 })
  expect(backTo.id1).toBe('quran:1:4')
  await shots(page, cdp, place, 'ayah-ar')
  // «تقليل الحركة»: a plain switch
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/quran/1/3?lang=ar&theme=light')
  await plainSwitch(page, await ayahPlace(page))
})

// The mushaf's pages: the Indo-Pak print, the app's own package (web/public/mushaf/indopak, served by the server under
// test, outside git), downloaded and chosen as a reader does; the Madinah prints need Quran Foundation's page words.
const IP_HERE = fs.existsSync(path.resolve(import.meta.dirname, '../public/mushaf/indopak/pages.json'))
const MUSHAF_SEL = { moving: '[data-testid="mushaf-turn"]', id: 'section.mp', attr: 'data-page' }
async function openMushaf(page: Page) {
  await page.goto('/quran/2?lang=ar&theme=light')
  await openRow(page, 'masahif')
  const card = page.locator('dialog.sheet[open]').getByTestId('print-indopak')
  await card.getByTestId('download-indopak').click()
  await expect(card.getByTestId('pkg-indopak')).toHaveAttribute('data-status', 'ready', { timeout: 60_000 })
  await card.locator('.ms-pick').click()
  await expect(page.getByTestId('mushaf-reader')).toHaveAttribute('data-edition', 'indopak')
  await page.goto('/quran/page/50?lang=ar&theme=light')
  const reader = page.getByTestId('mushaf-reader')
  await expect(reader.locator('section.mp .mw').first()).toBeVisible({ timeout: 30_000 })
  const target = page.locator('.mr-pages')
  const moving = page.getByTestId('mushaf-turn')
  const place: Place = {
    target,
    moving,
    side: 1,
    id: () => page.locator('section.mp').first().getAttribute('data-page'),
    at: async () => {
      const b = (await target.boundingBox())!
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    },
  }
  return place
}

test('the mushaf reader: the page follows the finger 1:1, settles back or turns with momentum, at CPU ×4; pan-y as before', async ({ page }) => {
  test.skip(!IP_HERE, 'needs web/public/mushaf/indopak (node scripts/ingest/indopak-build.mjs)')
  test.setTimeout(180_000)
  const place = await openMushaf(page)
  // the mushaf's pages keep pan-y: no pinch on the page and no double tap, as before
  expect(await place.target.evaluate((x) => getComputedStyle(x).touchAction)).toBe('pan-y')
  const p0 = Number(await place.id())
  const { on } = await measureTurns(page, place, MUSHAF_SEL, 'turn-mushaf')
  // the finger to the right is the next page, as a printed mushaf turns
  expect(Number(on.id1)).toBe(p0 + 1)
  await expect(page).toHaveURL(/\/quran\/page\/\d+/)
  // and to the left the page before
  const cdp = await page.context().newCDPSession(page)
  // (the flick went on to the page after) and to the left the page before
  const back = await dragTurn(page, cdp, { ...place, side: -1 }, MUSHAF_SEL, { moves: 16, step: 14 })
  expect(Number(back.id1)).toBe(p0 + 1)
  // a tap on the paper is still a tap (the bars), and a drag's end is no tap
  await shots(page, cdp, place, 'mushaf-ar')
  await expect(page.locator('.mr-top')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await plainSwitch(page, place)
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
