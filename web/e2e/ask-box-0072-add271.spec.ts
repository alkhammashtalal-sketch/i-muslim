// Add-on 0072-add271 (go.md §3): the question box of the home («اسأل «مسلم»», the default look), Talal's picture
// IMG_0410: the suggestion cramped on two lines, its second line cut at the capsule's foot, the send arrow left of its
// circle's centre. Held here, in Arabic, English and Urdu, at 390 and 320 wide, at the normal text and at 200 %
// (Dynamic Type), RTL and LTR, on the pixels drawn (the box's screenshot), not on the boxes:
// - a one-line suggestion sits in the capsule's vertical middle;
// - a longer one wraps whole: its ink never reaches the capsule's top or foot, and the box grows with it;
// - the three round buttons stand at equal gaps;
// - each icon's ink sits at its circle's centre (the bounding box of the pixels drawn, within 1 px).
//   BASE_URL=http://localhost:<port> [ASK_SHOTS=<dir>] [ASK_LOOK=1] npx playwright test e2e/ask-box-0072-add271.spec.ts --project mobile
// ASK_LOOK=1: the pictures and the numbers only (the build before the change, for the before/after pairs).
import fs from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.ASK_SHOTS ?? ''
const LOOK = process.env.ASK_LOOK === '1'
type L = 'ar' | 'en' | 'ur'

async function open(page: Page, lang: L, width: number, big: boolean) {
  await page.setViewportSize({ width, height: 844 })
  // the clock held, so the suggestion shown does not turn between the two pictures
  await page.clock.install({ time: new Date('2026-12-02T09:00:00+03:00') })
  await page.addInitScript((l) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false })), lang)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await pastWelcome(page)
  await page.goto('/')
  const box = page.locator('.ask-card textarea#q')
  await box.waitFor()
  await page.evaluate(() => document.fonts.ready)
  // the phone's Text Size as the app reads it (src/text-size.ts: --phone-scale on the root), at Apple's AX3, 200 %
  if (big) await page.evaluate(() => document.documentElement.style.setProperty('--phone-scale', '2'))
  await box.scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  return box
}

/** The element's pixels at the page's scale, decoded by the page's own canvas (no image library here), from a picture cut
 *  on the screen's own pixel grid round the element's box: `cut` is how far that grid's edges stand outside the box (CSS
 *  px), so rows are read against the box itself, not a picture a fraction of a pixel taller at its foot or top (at 320
 *  the box at y = 395.08 gave a foot 0.5 px too deep, add-on 0072-add286). */
async function shotOf(el: Locator) {
  const r = await el.evaluate((e) => {
    const b = e.getBoundingClientRect()
    // the field's own place in its frame: the home's box moves the field by a translate to centre its ink (AskCard.tsx)
    const t = getComputedStyle(e).translate
    const ty = t && t !== 'none' ? parseFloat(t.split(' ')[1] ?? '0') || 0 : 0
    return { x: b.x, y: b.y - ty, w: b.width, h: b.height, k: window.devicePixelRatio || 1 }
  })
  const x0 = Math.floor(r.x * r.k) / r.k
  const y0 = Math.floor(r.y * r.k) / r.k
  const x1 = Math.ceil((r.x + r.w) * r.k) / r.k
  const y1 = Math.ceil((r.y + r.h) * r.k) / r.k
  const b64 = (await el.page().screenshot({ clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, animations: 'disabled', caret: 'hide' })).toString('base64')
  const png = await el.page().evaluate(async (src) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    return { width: c.width, height: c.height, data: Array.from(g.getImageData(0, 0, c.width, c.height).data) }
  }, b64)
  return { png, scale: png.width / (x1 - x0), box: { x: r.x, y: r.y, width: r.w, height: r.h }, cut: { top: r.y - y0, bottom: y1 - r.y - r.h, left: r.x - x0, right: x1 - r.x - r.w } }
}
/** The element's pixels at the page's scale: its screenshot, decoded by the page's own canvas (no image library here). */
async function pixels(el: Locator) {
  // in the screen's middle, clear of the floating bar at its foot and the status strip at its top
  await el.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }))
  await el.page().waitForTimeout(150)
  const b64 = (await el.screenshot({ animations: 'disabled' })).toString('base64')
  const png = await el.page().evaluate(async (src) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return { width: c.width, height: c.height, data: Array.from(ctx.getImageData(0, 0, c.width, c.height).data) }
  }, b64)
  const b = (await el.boundingBox())!
  return { png, scale: png.width / b.width, box: b }
}
const lum = (d: number[], i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]

/** The rows of the text's ink inside the capsule (dark pixels on its cream), in CSS px from the capsule's top. */
async function textInk(page: Page) {
  const ta = page.locator('.ask-card textarea#q')
  await ta.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }))
  await page.waitForTimeout(150)
  const { png, scale, cut } = await shotOf(ta)
  // the capsule's own ring and the buttons lie outside the text's columns: only the field's inner columns are read
  const pad = await ta.evaluate((e) => {
    const cs = getComputedStyle(e)
    return { start: parseFloat(cs.paddingInlineStart), end: parseFloat(cs.paddingInlineEnd) }
  })
  const x0 = Math.ceil(Math.min(pad.start, pad.end) * scale)
  const x1 = png.width - x0
  let top = -1
  let bottom = -1
  const d = png.data
  const all: number[] = []
  for (let k = 0; k < d.length; k += 16) all.push(lum(d, k))
  const ground = all.sort((a, b) => a - b)[Math.floor(all.length / 2)]
  // the text's ink, darker than the cream by 40 and not gold: the capsule's ring (#b8913f, #e2c27c: red far above blue)
  // is never taken for a letter
  const ink = (k: number) => lum(d, k) < ground - 40 && d[k] - d[k + 2] < 60
  for (let y = 0; y < png.height; y++)
    for (let x = x0; x < x1; x++)
      if (ink((y * png.width + x) * 4)) {
        if (top < 0) top = y
        bottom = y
        break
      }
  // `foot`: from the ink's last row to the box's foot; `mid`: the ink's middle from the field's top
  return { top: top / scale - cut.top, bottom: bottom / scale - cut.top, foot: (png.height - bottom - 1) / scale - cut.bottom, height: png.height / scale - cut.top - cut.bottom, mid: (top + bottom + 1) / 2 / scale - cut.top }
}

/** The round buttons of the box, in their order on the screen, with the bounding box of each icon's ink. */
async function buttons(page: Page) {
  const els = page.locator('.ask-card .ask-actions .voice-toggle, .ask-card .ask-actions .mic-btn, .ask-card .ask-actions .ask-now.send')
  const out: { name: string; box: { x: number; y: number; width: number; height: number }; ink: { cx: number; cy: number } }[] = []
  for (let k = 0; k < (await els.count()); k++) {
    const el = els.nth(k)
    if (!(await el.isVisible())) continue
    // the glyph alone on a plain fill of the button's own colour: the send's painted lapis has stars that are not the icon
    const before = await el.evaluate((e) => {
      const was = (e as HTMLElement).style.backgroundImage
      ;(e as HTMLElement).style.backgroundImage = 'none'
      return was
    })
    const { png, scale, box } = await pixels(el)
    await el.evaluate((e, was) => ((e as HTMLElement).style.backgroundImage = was), before)
    const w = png.width
    const h = png.height
    const r = Math.min(w, h) / 2
    // inside the circle, clear of its rim (the ring and the inset lines): 62 % of the radius
    const inner = (x: number, y: number) => (x - w / 2) ** 2 + (y - h / 2) ** 2 <= (r * 0.62) ** 2
    const ls: number[] = []
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inner(x, y)) ls.push(lum(png.data, (y * w + x) * 4))
    const sorted = [...ls].sort((a, b) => a - b)
    const ground = sorted[Math.floor(sorted.length / 2)]
    let x0 = w
    let x1 = -1
    let y0 = h
    let y1 = -1
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (inner(x, y) && Math.abs(lum(png.data, (y * w + x) * 4) - ground) > 70) {
          x0 = Math.min(x0, x)
          x1 = Math.max(x1, x)
          y0 = Math.min(y0, y)
          y1 = Math.max(y1, y)
        }
    const name = (await el.getAttribute('class')) ?? ''
    out.push({ name, box, ink: { cx: ((x0 + x1 + 1) / 2 - w / 2) / scale, cy: ((y0 + y1 + 1) / 2 - h / 2) / scale } })
  }
  return out.sort((a, b) => a.box.x - b.box.x)
}

const report: Record<string, unknown> = {}
test.afterAll(() => {
  if (SHOTS) fs.writeFileSync(`${SHOTS}/ask-box-numbers${LOOK ? '-look' : ''}.json`, JSON.stringify(report, null, 1))
})

for (const lang of ['ar', 'en', 'ur'] as L[])
  for (const width of [390, 320])
    for (const big of [false, true])
      test(`the question box, ${lang}, ${width}, ${big ? '200 %' : 'normal text'}`, async ({ page }) => {
        const box = await open(page, lang, width, big)
        const tag = `${lang}-${width}${big ? '-big' : ''}`
        const form = page.locator('.ask-card form')
        if (SHOTS) await form.screenshot({ path: `${SHOTS}/ask-${tag}.png` })
        const ink = await textInk(page)
        const bs = await buttons(page)
        const lh = await box.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))
        const lines = Math.round((ink.bottom - ink.top) / lh + 0.4)
        const gaps = bs.slice(1).map((b, k) => b.box.x - (bs[k].box.x + bs[k].box.width))
        report[tag] = { ink, lines, stacked: await page.locator('.ask-card form').evaluate((f) => f.classList.contains('is-stacked')), gaps, icons: bs.map((b) => ({ name: b.name, dx: +b.ink.cx.toFixed(2), dy: +b.ink.cy.toFixed(2) })) }
        if (LOOK) return
        expect(ink.top, 'text ink found').toBeGreaterThanOrEqual(0)
        // never touching the capsule's top or foot
        expect(ink.top).toBeGreaterThanOrEqual(8)
        expect(ink.height - ink.bottom).toBeGreaterThanOrEqual(8)
        // one line: its ink in the middle of the field (|top − foot| ≤ 1 px), and, in the one-row capsule, on the
        // buttons' centre line
        const stacked = await page.locator('.ask-card form').evaluate((f) => f.classList.contains('is-stacked'))
        if (lines <= 1) {
          // CLAUDE.md §8 (Talal 3 Dec 09:43): the difference above and below at most 1.5 px (or 4 % of the frame)
          expect(Math.abs(ink.top - ink.foot), `ink top ${ink.top} foot ${ink.foot}`).toBeLessThanOrEqual(Math.max(1.5, 0.04 * ink.height))
          if (!stacked) {
            // the buttons' centres from the field's top, in one reading of the page
            const centres = await page.locator('.ask-card form').evaluate((f) => {
              // the field's place in its frame (the home's box moves the field by a translate to centre its ink)
              const field = f.querySelector('textarea')!
              const tr = getComputedStyle(field).translate
              const top = field.getBoundingClientRect().top - (tr && tr !== 'none' ? parseFloat(tr.split(' ')[1] ?? '0') || 0 : 0)
              return [...f.querySelectorAll('.voice-toggle, .mic-btn, .ask-now.send')].map((b) => {
                const r = b.getBoundingClientRect()
                return r.top + r.height / 2 - top
              })
            })
            for (const c of centres) expect(Math.abs(ink.mid - c), `centre line ${ink.mid} / ${c}`).toBeLessThanOrEqual(1)
          }
        }
        // the round buttons (three where the browser can record, the mic hidden where it cannot) at one gap, as circles
        expect(bs.length).toBeGreaterThanOrEqual(2)
        for (const g of gaps) expect(Math.abs(g - gaps[0])).toBeLessThanOrEqual(1)
        expect(gaps[0]).toBeLessThanOrEqual(12)
        for (const b of bs) expect(Math.abs(b.box.width - b.box.height), `${b.name} round`).toBeLessThanOrEqual(0.5)
        // each icon at its circle's centre
        for (const b of bs) {
          expect(Math.abs(b.ink.cx), `${b.name} dx`).toBeLessThanOrEqual(1)
          expect(Math.abs(b.ink.cy), `${b.name} dy`).toBeLessThanOrEqual(1)
        }
      })

// The looks whose box turns the suggestions itself: each of them whole in its field, which cannot be scrolled (25 December:
// «السماء» at the largest text cut the second line of «اسلام کے ارکان کیا ہیں؟», its sheet's 140 px for a typed question).
for (const look of ['sky', 'khalil', 'viewer'] as const)
  test(`every suggestion whole in its field at the largest text, in the look «${look}» (ar, en, ur)`, async ({ page }) => {
    test.setTimeout(120_000)
    if (LOOK) return
    await page.setViewportSize({ width: 390, height: 844 })
    await page.clock.install({ time: new Date('2026-12-02T09:00:00+03:00') })
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
    await pastWelcome(page)
    const cut: string[] = []
    let seen = 0
    for (const lang of ['ar', 'en', 'ur'] as L[]) {
      await page.addInitScript(([l, k]) => {
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false, look: k }))
        const big = () => document.documentElement && (document.documentElement.style.setProperty('font-size', '200%', 'important'), true)
        if (!big()) new MutationObserver((_, mo) => big() && mo.disconnect()).observe(document, { childList: true, subtree: true })
      }, [lang, look] as const)
      await page.goto('/')
      const box = page.locator('.ask-card textarea#q')
      await box.waitFor()
      await page.evaluate(() => document.fonts.ready)
      const names = new Set<string>()
      for (let i = 0; i < 12; i++) {
        const m = await box.evaluate((e) => {
          const f = e as HTMLTextAreaElement
          const [q, h] = [f.placeholder, f.clientHeight]
          f.value = q
          const need = f.scrollHeight
          f.value = ''
          return { q, h, need }
        })
        if (names.has(m.q) && names.size > 1) break
        names.add(m.q)
        seen++
        if (m.need > m.h + 1) cut.push(`${lang} «${m.q}»: ${m.need} px in ${m.h}`)
        await page.clock.runFor(4000)
      }
    }
    expect(seen).toBeGreaterThan(6)
    expect(cut).toEqual([])
  })

test('a longer question wraps whole and the box grows with it (ar, 320)', async ({ page }) => {
  const box = await open(page, 'ar', 320, false)
  const h0 = (await box.boundingBox())!.height
  const whole = () => box.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)
  // one line over the buttons since 25 December (the field's sides gave it eight points): whole, the box as it was
  await box.fill('ما الحكمة من خلق الله الإنسان؟')
  await page.waitForTimeout(200)
  expect(await whole()).toBe(true)
  // two lines and more in the field at 320: under the 140 px past which a typed question scrolls
  await box.fill('ما الحكمة من خلق الله الإنسان؟ وما الفرق بين الفرض والسنة؟')
  await page.waitForTimeout(200)
  if (SHOTS) await page.locator('.ask-card form').screenshot({ path: `${SHOTS}/ask-ar-320-big-long${LOOK ? '' : ''}.png` })
  if (LOOK) return
  const h1 = (await box.boundingBox())!.height
  expect(h1).toBeGreaterThan(h0)
  const ink = await textInk(page)
  expect(ink.top).toBeGreaterThanOrEqual(8)
  expect(ink.height - ink.bottom).toBeGreaterThanOrEqual(8)
  expect(await whole()).toBe(true)
})
