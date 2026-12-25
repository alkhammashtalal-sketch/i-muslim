// «القبلة» in the premium design (relay/w1/topics/qibla-premium.md B20 and its addendum 15 Dec 01:10;
// web/src/v2/polish/qibla), on a build with VITE_POLISH_QIBLA=on, in Chrome at the iPhone 17 Pro Max's and the SE's
// sizes (Playwright, not the simulator: so named in the shots, «ليس محاكي»), by day (14:00) and by night (22:00):
// The third look (addendum 15 Dec 01:55 «البوصلة هي الشاشة»: the sky the whole top, the compass 350 wide, one sheet):
//   1 the compass states in the browser: no sensor (no reading in 2 s), the compass refused, a weak calibration, facing
//     the qibla (the gold glow and the gold advice), with the place pill, the sky, the two facts, the Sun's row and its
//     switch, «لدقة أكثر» and the privacy line on the one sheet;
//   2 no place: the dial faint under «حدّد مكانك لنحسب القبلة» with its two buttons, the sheet with the Sun's row in
//     Makkah's time only;
//   3 widths 320 and 390 in ar, en and ur: nothing wider than the screen, text ≥ 13 px, targets ≥ 44, ink centred;
//   4 «تقليل الحركة»: no transition on the compass's glow, the page without its slide;
//   nothing under the clock or the island (the title and the back button below the status area) in every test.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_QIBLA=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> SHOTS=<dir> npx playwright test e2e/qibla-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
type Device = { key: string; w: number; h: number; safe: number; bottom: number }
const DEVICES: Device[] = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T14:00:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps' }
/** The magnetic heading that faces the qibla in Riyadh (243.9° true − the WMM2025 declination 3.1° east). */
const FACING = 240.8

type Sensor = 'none' | 'denied' | 'weak' | 'facing' | 'turning' | 'far'
type Seed = { place?: boolean; sensor?: Sensor; remind?: boolean; reduced?: boolean }

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function open(page: Page, d: Device, lang: string, at: keyof typeof TIMES, seed: Seed = {}) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  if (seed.reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
  }
  if (seed.place !== false) store['muslim.place.v1'] = JSON.stringify(PLACE)
  if (seed.remind) store['imuslim.qibla.remind.v1'] = JSON.stringify({ on: true })
  await page.addInitScript(
    ([s, sensor, facing]) => {
      ;(globalThis as { __qiblaRemindersHere?: boolean }).__qiblaRemindersHere = true
      if (!sessionStorage.getItem('qp-seeded')) {
        sessionStorage.setItem('qp-seeded', '1')
        for (const [k, v] of Object.entries(s as Record<string, string>)) localStorage.setItem(k, v)
      }
      // the browser's compass as iOS Safari gives it: the permission, then webkitCompassHeading (magnetic) and its accuracy
      if (sensor === 'none') return
      const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
      D.requestPermission = async () => (sensor === 'denied' ? 'denied' : 'granted')
      if (sensor === 'denied') return
      const add = window.addEventListener.bind(window)
      window.addEventListener = ((type: string, fn: EventListenerOrEventListenerObject, o?: AddEventListenerOptions) => {
        add(type, fn, o)
        if (type !== 'deviceorientation') return
        const h = sensor === 'turning' ? (facing as number) - 12 : sensor === 'far' ? (facing as number) - 40 : (facing as number)
        const acc = sensor === 'weak' ? 35 : 5
        const tick = () => {
          const e = new Event('deviceorientation')
          Object.defineProperties(e, { alpha: { value: null }, webkitCompassHeading: { value: h }, webkitCompassAccuracy: { value: acc } })
          window.dispatchEvent(e)
        }
        for (let i = 0; i < 40; i++) setTimeout(tick, 20 + i * 25)
      }) as typeof window.addEventListener
    },
    [store, seed.sensor ?? 'none', FACING] as const,
  )
  await page.goto('/today/qibla')
  await expect(page.getByTestId('qp-page')).toBeVisible({ timeout: 90_000 })
  if (seed.place !== false) await expect(page.getByTestId('qp-page')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
  await settle(page)
}
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}
async function start(page: Page) {
  await page.getByTestId('qp-start').click()
  await page.waitForTimeout(1600)
}
async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  if (!(await page.locator(sel).count())) return []
  const r = await inkCentred(page, page.locator(sel), axes)
  for (const x of r.all as Ink[])
    INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  return r.bad
}
/** The centre disc (CLAUDE.md §8): its words' ink (the .qd-ink texts and ✓, hidden for the second shot) in the disc's
 *  own circle, the gap above and under within 1.5 px or 4 % of the disc; across, the same. */
async function discInk(page: Page, tag: string) {
  const disc = page.locator('[data-testid="qd-centre"] circle[r="66"], [data-testid="qd-ok"] circle[r="66"]').first()
  await disc.evaluate((x) => x.closest('.qp-dial')?.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(300)
  const bb = (await disc.boundingBox())!
  const clip = { x: Math.floor(bb.x) - 2, y: Math.floor(bb.y) - 2, width: Math.ceil(bb.width) + 4, height: Math.ceil(bb.height) + 4 }
  const a = await page.screenshot({ clip, animations: 'disabled' })
  const st = await page.addStyleTag({ content: '.qd-ink { visibility: hidden !important }' })
  const b = await page.screenshot({ clip, animations: 'disabled' })
  await st.evaluate((x) => x.remove())
  const r = await page.evaluate(
    async ([a, b]) => {
      const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
      const [ia, ib] = await Promise.all([load(a), load(b)])
      const px = (im: HTMLImageElement) => {
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d')!
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, c.width, c.height)
      }
      const da = px(ia)
      const db = px(ib)
      const diff = new Float32Array(da.width * da.height)
      let max = 0
      for (let k = 0; k < diff.length; k++) {
        const i = k * 4
        diff[k] = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2])
        max = Math.max(max, diff[k])
      }
      const th = Math.max(60, max / 3)
      let first = -1, last = -1, left = da.width, right = -1
      for (let y = 0; y < da.height; y++)
        for (let x = 0; x < da.width; x++)
          if (diff[y * da.width + x] > th) {
            if (first < 0) first = y
            last = y
            left = Math.min(left, x)
            right = Math.max(right, x)
          }
      return { w: da.width, first, last, left, right }
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
  )
  expect(r.first, `${tag}: the disc has ink`).toBeGreaterThanOrEqual(0)
  const s = r.w / clip.width
  const above = r.first / s - (bb.y - clip.y)
  const under = bb.y + bb.height - (clip.y + (r.last + 1) / s)
  const start = r.left / s - (bb.x - clip.x)
  const end = bb.x + bb.width - (clip.x + (r.right + 1) / s)
  const tol = Math.max(1.5, 0.04 * bb.height)
  const off = Math.abs(above - under) > tol + 1e-6
  INK.push(`${tag} disc above/under ${above.toFixed(2)}/${under.toFixed(2)} start/end ${start.toFixed(2)}/${end.toFixed(2)} h ${Math.round(bb.height)}${off ? ' OFF' : ''}`)
  return off ? [`${tag} disc: above/under ${above.toFixed(1)}/${under.toFixed(1)} px in ${Math.round(bb.height)}`] : []
}
async function inkAll(page: Page, tag: string) {
  return [
    ...(await ink(page, tag, '.qp-pill', 'both')),
    ...(await ink(page, tag, '.qp-chip', 'both')),
    ...(await ink(page, tag, '.qp-go', 'both')),
    ...(await ink(page, tag, '.qp-gbtn', 'both')),
    ...(await ink(page, tag, '.qp-ghb', 'both')),
    ...(await ink(page, tag, '.qp-med', 'both')),
  ]
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-ليس-محاكي.png`) })
}
const toView = (page: Page, testId: string) => page.getByTestId(testId).first().evaluate((x) => x.scrollIntoView({ block: 'center' }))

/** Nothing under the clock and the island: the title and the back button below the status area. */
async function clearOfTop(page: Page, d: { safe: number }) {
  await page.evaluate(() => (document.querySelector('.dt-screen') as HTMLElement | null)?.scrollTo(0, 0))
  await page.waitForTimeout(120)
  const title = await page.locator('.qp-title').first().boundingBox()
  expect(title!.y, 'the title under the status bar').toBeGreaterThanOrEqual(d.safe)
  const back = await page.locator('.qp-back').first().boundingBox()
  expect(back!.y, 'the back button under the status bar').toBeGreaterThanOrEqual(d.safe)
}
/** Every text at least 13 px; every target at least 44. */
async function sizes(page: Page) {
  const small = await page.getByTestId('qp-page').evaluate((main) => {
    const out: string[] = []
    for (const el of main.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg') || !el.getClientRects().length || el.closest('.sr-only') || el.closest('[role="dialog"]')) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden') continue
      if (parseFloat(st.fontSize) < 12.99) out.push(`${el.className} ${st.fontSize} «${el.textContent!.trim().slice(0, 20)}»`)
    }
    return out
  })
  expect(small, 'text under 13 px').toEqual([])
  const tiny = await page
    .locator('.qp-go, .qp-gbtn, .qp-ghb, .qp-placebtn, .qp-sw, .qp-back')
    .evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => (r as DOMRect).height < 43.5 || (r as DOMRect).width < 43.5).map(([c, r]) => `${c} ${(r as DOMRect).width}×${(r as DOMRect).height}`))
  expect(tiny, 'targets under 44').toEqual([])
}
/** AA on the sky (the review of 15 Dec): each text of the top shot with its text hidden, the ground's luminance at its
 *  95th percentile (the lightest of it, but for a star's speck) against the text's own colour, at least 4.5. */
const CONTRAST: string[] = []
async function contrastAA(page: Page, tag: string) {
  const bad: string[] = []
  for (const sel of ['.qp-chip', '.qp-hnow', '.qp-pill b', '.qp-pill i', '.qp-adv', '.qp-cts']) {
    for (const el of await page.locator(sel).all()) {
      if (!(await el.isVisible())) continue
      await el.evaluate((x) => x.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(60)
      const bb = (await el.boundingBox())!
      const clip = { x: Math.max(0, Math.floor(bb.x)), y: Math.max(0, Math.floor(bb.y)), width: Math.ceil(bb.width), height: Math.ceil(bb.height) }
      await el.evaluate((x) => x.setAttribute('data-ink-off', ''))
      const tagEl = await page.addStyleTag({ content: '[data-ink-off], [data-ink-off] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important } [data-ink-off] svg { visibility: hidden }' })
      const png = await page.screenshot({ clip, animations: 'disabled' })
      await tagEl.evaluate((x) => x.remove())
      await el.evaluate((x) => x.removeAttribute('data-ink-off'))
      const r = await page.evaluate(
        async ([src, color]) => {
          const im = await new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          const d = g.getImageData(0, 0, c.width, c.height).data
          const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          const L = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
          const ls: number[] = []
          for (let i = 0; i < d.length; i += 4) ls.push(L(d[i], d[i + 1], d[i + 2]))
          ls.sort((a, b) => a - b)
          const lo = ls[Math.floor(ls.length * 0.05)]
          const hi = ls[Math.floor(ls.length * 0.95)]
          const [tr, tg, tb] = (color.match(/\d+(\.\d+)?/g) ?? ['0', '0', '0']).map(Number)
          const lt = L(tr, tg, tb)
          const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
          // a light text against the lightest of its ground, a dark one against the darkest
          return lt > (hi + lo) / 2 ? ratio(lt, hi) : ratio(lt, lo)
        },
        [`data:image/png;base64,${png.toString('base64')}`, await el.evaluate((x) => getComputedStyle(x).color)] as const,
      )
      const label = (await el.innerText()).trim().slice(0, 24)
      CONTRAST.push(`${tag} ${sel} «${label}» ${r.toFixed(2)}`)
      if (r < 4.5) bad.push(`${sel} «${label}» ${r.toFixed(2)}`)
    }
  }
  return bad
}
test.afterAll(() => {
  if (!SHOTS || !CONTRAST.length) return
  fs.appendFileSync(path.join(SHOTS, 'contrast.txt'), `${CONTRAST.join('\n')}\n`)
})

/** Nothing wider than the screen. */
async function fits(page: Page) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const wide: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('[data-testid="qp-page"] *')) {
      if (el.closest('svg') || !el.getClientRects().length || el.closest('.sr-only') || el.closest('[role="dialog"]')) continue
      const b = el.getBoundingClientRect()
      if (b.right > vw + 0.5 || b.left < -0.5) wide.push(`${el.className} ${b.left.toFixed(1)}–${b.right.toFixed(1)}`)
    }
    return wide.slice(0, 12)
  })
  expect(r, 'wider than the screen').toEqual([])
  // the sheet is as tall as its rows: none clipped inside it, whatever the phone's height
  const clipped = await page.getByTestId('qp-sheet').evaluate((x) => x.scrollHeight - x.clientHeight)
  expect(clipped, 'rows clipped inside the sheet').toBeLessThanOrEqual(1)
}
/** The approved compass is there, 350 wide at most and in the middle, with its Kaaba drawn by the app, on the sky. */
async function compassThere(page: Page, lang: string) {
  const svg = page.locator('.qp-dial svg.dt-compass')
  await expect(svg).toHaveCount(1)
  await expect(svg).toHaveAttribute('viewBox', '0 0 360 372')
  await expect(svg).toHaveAttribute('data-testid', 'qp-dial-v4')
  await expect(page.getByTestId('qd-kaaba')).toHaveCount(1)
  await expect(svg).toHaveAttribute('aria-label', new RegExp(lang === 'ar' ? '٢٤٤° من الشمال' : '244° from north'))
  const b = (await svg.boundingBox())!
  const vw = await page.evaluate(() => document.documentElement.clientWidth)
  expect(b.width).toBeLessThanOrEqual(350.5)
  expect(Math.abs(b.x + b.width / 2 - vw / 2)).toBeLessThan(1)
  // the sky behind the top: the delivered image, cover from the top, under the status bar too
  const sky = page.getByTestId('qp-sky')
  expect(await sky.evaluate((x) => getComputedStyle(x).backgroundImage)).toMatch(/qibla_night.*\.jpg/)
  expect(await sky.evaluate((x) => getComputedStyle(x).backgroundPosition)).toBe('50% 0%')
  expect((await sky.boundingBox())!.y).toBeLessThanOrEqual(0.5)
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`

      test(`1 the screen ${tag}: the place row, the compass on the sky, the tiles, the Sun's card; no sensor in the browser`, async ({ page }) => {
        await open(page, d, lang, at, { sensor: 'none', remind: at === 'night' })
        await clearOfTop(page, d)
        await compassThere(page, lang)
        await expect(page.getByTestId('qp-placerow')).toContainText(lang === 'ar' ? 'الرياض' : 'Riyadh')
        await expect(page.getByTestId('qp-change')).toHaveAttribute('aria-label', lang === 'ar' ? /الرياض/ : /Riyadh/)
        await expect(page.getByTestId('qp-advice')).toContainText(lang === 'ar' ? 'اتجه ٢٤٤° من الشمال' : 'Face 244° from north')
        await expect(page.getByTestId('qp-start')).toBeVisible()
        await expect(page.getByTestId('qp-distance')).toContainText(lang === 'ar' ? '٧٩٠ كم' : '790 km')
        await expect(page.getByTestId('qp-declination')).toContainText(lang === 'ar' ? '٣° شرقًا' : '3° east')
        await shot(page, `screen-${tag}-1-top`)
        expect(await contrastAA(page, tag), `${tag}: AA on the sky`).toEqual([])
        await sizes(page)
        await fits(page)
        expect(await inkAll(page, tag), `${tag}: centred by ink`).toEqual([])
        // the sheet: the Sun's row, the two moments in the phone's time, the switch
        await toView(page, 'qp-sun')
        await settle(page)
        await expect(page.getByTestId('qp-moment-0')).toBeInViewport()
        await expect(page.getByTestId('qp-moment-0')).toContainText(lang === 'ar' ? '٢٨ مايو ٢٠٢٧' : 'May 28, 2027')
        await expect(page.getByTestId('qp-moment-0')).toContainText(lang === 'ar' ? '١٢:١٨' : '12:18')
        await expect(page.getByTestId('qp-moment-1')).toContainText(lang === 'ar' ? '١٦ يوليو ٢٠٢٧' : 'July 16, 2027')
        await expect(page.getByTestId('qp-moment-1')).toContainText(lang === 'ar' ? '١٢:٢٧' : '12:27')
        await expect(page.getByTestId('qp-remind-switch')).toHaveAttribute('aria-checked', at === 'night' ? 'true' : 'false')
        await shot(page, `screen-${tag}-2-sun`)
        await toView(page, 'qp-accuracy')
        await settle(page)
        await shot(page, `screen-${tag}-3-accuracy`)
        // no sensor: after the tap and two seconds, the degrees stay and the button goes
        await page.evaluate(() => (document.querySelector('.dt-screen') as HTMLElement | null)?.scrollTo(0, 0))
        await page.getByTestId('qp-start').click()
        await page.waitForTimeout(2600)
        await expect(page.getByTestId('qp-start')).toHaveCount(0)
        await expect(page.getByTestId('qp-advice')).toContainText(lang === 'ar' ? 'اتجه ٢٤٤° من الشمال' : 'Face 244° from north')
      })

      test(`2 facing the qibla ${tag}: the gold advice and its dot, the glow, the reading`, async ({ page }) => {
        await open(page, d, lang, at, { sensor: 'facing' })
        await start(page)
        await expect(page.getByTestId('qp-page')).toHaveClass(/is-ok/)
        await expect(page.getByTestId('qp-advice')).toContainText(lang === 'ar' ? 'أنت مستقبل القبلة' : 'You are facing the qibla')
        await expect(page.getByTestId('qp-advice')).toHaveClass(/is-ok/)
        expect(await page.locator('.qp-dial .dt-compass').evaluate((x) => getComputedStyle(x).filter)).toMatch(/drop-shadow\(rgba\(240, 205, 120/)
        await expect(page.locator('svg.dt-compass-aligned')).toHaveCount(1)
        await expect(page.getByTestId('qd-ok')).toContainText(lang === 'ar' ? 'القبلة' : 'Qibla')
        await expect(page.getByTestId('qd-arc')).toHaveCount(0)
        expect(await contrastAA(page, `${tag}-facing`), `${tag}: AA on the sky`).toEqual([])
        await expect(page.getByTestId('qp-flat')).toBeVisible()
        await shot(page, `facing-${tag}`)
        await clearOfTop(page, d)
        await sizes(page)
        await fits(page)
        expect(await inkAll(page, `${tag}-facing`), `${tag}: centred by ink`).toEqual([])
      })
    }

test.describe('the compass states and the place', () => {
  const d = DEVICES[0]
  for (const lang of ['ar', 'en', 'ur'] as const) {
    test(`turning ${lang}: «أدِر جوالك قليلًا…» in lapis, the reading, «ضع الجوال مسطحًا»`, async ({ page }) => {
      await open(page, d, lang, 'day', { sensor: 'turning' })
      await start(page)
      await expect(page.getByTestId('qp-page')).not.toHaveClass(/is-ok/)
      await expect(page.getByTestId('qp-advice')).not.toHaveClass(/is-ok/)
      await expect(page.locator('.qp-hnow')).toBeVisible()
      await expect(page.getByTestId('qp-calibrate')).toHaveCount(0)
      // under 20°: «قليلًا» as before; the arc and the degrees with their side in the middle
      await expect(page.getByTestId('qd-arc')).toHaveCount(1)
      await expect(page.getByTestId('qd-centre')).toContainText(lang === 'ar' ? '١٢°' : lang === 'en' ? '12°' : '°')
      await expect(page.getByTestId('qd-centre')).toContainText(lang === 'ar' ? 'لليمين' : lang === 'en' ? 'to the right' : 'دائیں طرف')
      if (lang === 'ar') await expect(page.getByTestId('qp-advice')).toHaveText('أدِر جوالك قليلًا لليمين')
      expect(await contrastAA(page, `turning-${lang}`)).toEqual([])
      await shot(page, `turning-${lang}`)
      await sizes(page)
      await fits(page)
    })
    test(`refused ${lang}: «لم يُسمح بالبوصلة…», the degrees and the button again`, async ({ page }) => {
      await open(page, d, lang, 'day', { sensor: 'denied' })
      await page.getByTestId('qp-start').click()
      await expect(page.getByTestId('qp-denied')).toBeVisible()
      await expect(page.getByTestId('qp-start')).toBeVisible()
      await shot(page, `denied-${lang}`)
      await sizes(page)
      await fits(page)
    })
    test(`weak calibration ${lang}: the calibration line in the glass pill`, async ({ page }) => {
      await open(page, d, lang, 'day', { sensor: 'weak' })
      await start(page)
      await expect(page.getByTestId('qp-calibrate')).toBeVisible()
      await expect(page.getByTestId('qp-flat')).toHaveCount(0)
      expect(await contrastAA(page, `calibrate-${lang}`)).toEqual([])
      await expect(page.getByTestId('qp-calibrate')).toHaveAttribute('role', 'status')
      await shot(page, `calibrate-${lang}`)
      await sizes(page)
      await fits(page)
      expect(await ink(page, `calibrate-${lang}`, '.qp-chip', 'both')).toEqual([])
    })
    for (const at of ['day', 'night'] as const)
      test(`no place ${lang} ${at}: the card with its two buttons, the Sun's card in Makkah time`, async ({ page }) => {
        await open(page, d, lang, at, { place: false })
        await expect(page.getByTestId('qp-noplace')).toBeVisible()
        await expect(page.getByTestId('qp-compass-card')).toHaveCount(0)
        expect(await page.locator('.qp-ghost').evaluate((x) => getComputedStyle(x).opacity)).toBe('0.28')
        await expect(page.getByTestId('qp-distance')).toHaveCount(0)
        await expect(page.getByTestId('qp-accuracy')).toHaveCount(0)
        await expect(page.getByTestId('qd-kaaba')).toHaveCount(0)
        await expect(page.getByTestId('qd-arc')).toHaveCount(0)
        expect(await contrastAA(page, `noplace-${lang}-${at}`)).toEqual([])
        await expect(page.getByTestId('qp-use-location')).toBeVisible()
        await expect(page.getByTestId('qp-search-city')).toBeVisible()
        await expect(page.getByTestId('qp-moment-0')).toContainText(lang === 'ar' ? 'بتوقيت مكة' : lang === 'en' ? 'Makkah time' : 'مکہ کے وقت سے')
        await clearOfTop(page, d)
        await shot(page, `noplace-${lang}-${at}-1`)
        await sizes(page)
        await fits(page)
        expect(await inkAll(page, `noplace-${lang}-${at}`)).toEqual([])
        await toView(page, 'qp-sun')
        await settle(page)
        await shot(page, `noplace-${lang}-${at}-2-sun`)
        // «ابحث عن مدينة» opens the place sheet with its search and GeoNames
        await page.getByTestId('qp-search-city').click()
        const sheet = page.getByRole('dialog')
        await expect(sheet).toBeVisible()
        await expect(sheet.locator('input[type="search"]')).toBeVisible()
        await expect(sheet.locator('.dt-attrib a')).toHaveAttribute('href', 'https://www.geonames.org/')
      })
  }
  test('past 20°: «أدِر جوالك لليمين», the arc, «٤٠°» and «لليمين» in the middle', async ({ page }) => {
    await open(page, d, 'ar', 'day', { sensor: 'far' })
    await start(page)
    await expect(page.getByTestId('qp-advice')).toHaveText('أدِر جوالك لليمين')
    await expect(page.getByTestId('qd-arc')).toHaveCount(1)
    await expect(page.getByTestId('qd-centre')).toContainText('٤٠°')
    await expect(page.getByTestId('qd-centre')).toContainText('لليمين')
    await shot(page, 'far-ar')
  })
  test('«غيّر المكان» opens the place sheet', async ({ page }) => {
    await open(page, d, 'ar', 'day', {})
    await page.getByTestId('qp-change').click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})

test.describe('widths 320 and 390', () => {
  for (const w of [320, 390])
    for (const lang of ['ar', 'en', 'ur'] as const)
      test(`${w} ${lang}: nothing wider than the screen, text and targets, ink`, async ({ page }) => {
        const dev = { key: `w${w}`, w, h: 760, safe: 47, bottom: 34 }
        await open(page, dev, lang, 'day', { sensor: 'facing' })
        await clearOfTop(page, dev)
        await fits(page)
        await sizes(page)
        await shot(page, `width-${w}-${lang}-1`)
        await start(page)
        await fits(page)
        await sizes(page)
        expect(await inkAll(page, `w${w}-${lang}`)).toEqual([])
        expect(await contrastAA(page, `w${w}-${lang}`)).toEqual([])
        await toView(page, 'qp-sun')
        await settle(page)
        await fits(page)
        await shot(page, `width-${w}-${lang}-2-sun`)
      })
})

test.describe('«تقليل الحركة»', () => {
  test('no transition on the glow or the switch; the page does not slide', async ({ page }) => {
    const d = DEVICES[1]
    await open(page, d, 'ar', 'day', { sensor: 'facing', reduced: true })
    expect(await page.locator('.qp-dial .dt-compass').evaluate((x) => getComputedStyle(x).transitionDuration)).toMatch(/^0s/)
    expect(await page.locator('.qp-sw-knob').evaluate((x) => getComputedStyle(x).transitionDuration)).toMatch(/^0s/)
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && /pe-in/.test((a as CSSAnimation).animationName ?? '')).length)
    expect(moving).toBe(0)
    await start(page)
    await expect(page.getByTestId('qp-page')).toHaveClass(/is-ok/)
    expect(await page.locator('.qd .qd-glow').first().evaluate((x) => getComputedStyle(x).animationName)).toBe('none')
    await shot(page, 'reduced-motion-facing')
  })
})

// the centre disc centred by its ink, turning and facing, in ar, en, ur, fa (RTL) and fr (LTR), at 390 (§8)
const W390: Device = { key: 'w390', w: 390, h: 844, safe: 47, bottom: 34 }
for (const lang of ['ar', 'en', 'ur', 'fa', 'fr'] as const)
  for (const sensor of ['turning', 'facing'] as const)
    test(`disc ${sensor} ${lang}: ${sensor === 'turning' ? 'the degrees and the side' : '✓ and «القبلة»'} centred in the disc by their ink`, async ({ page }) => {
      await open(page, W390, lang, 'day', { sensor })
      await start(page)
      await expect(page.getByTestId(sensor === 'turning' ? 'qd-centre' : 'qd-ok')).toBeVisible()
      expect(await discInk(page, `disc-${sensor}-${lang}`)).toEqual([])
      await shot(page, `disc-${sensor}-${lang}`)
    })
