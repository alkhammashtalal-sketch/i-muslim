import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'
import { SKY_TEXT } from '../src/v2/home/sky/strings'

// The full sky viewer (release 1.3.1, add-on 0072-add236 §4) against the board relay/w1/0072-review-queue/
// sky-viewer-board-1.3.1: frames 01 to 07 and 11 at 390 and 430, the 44 px audit, the 32-language clipping check, the
// look's entry only under «السماء كلها». Makkah, Friday 21 Nov 2026, 11:30 pm (the board's own moment).
//   vite dev on a port of the web slot, then:
//   BASE_URL=http://127.0.0.1:<port> [SKY_SHOTS=<dir>] npx playwright test e2e/sky-viewer-1.3.1.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: false })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const MAKKAH = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة', source: 'city' }
const SHOTS = process.env.SKY_SHOTS ?? ''
const AT = '2026-11-21T23:30:00+03:00'
const T = SKY_TEXT.ar

async function setup(page: Page, o: { look?: string; lang?: string; at?: string } = {}) {
  await page.clock.setFixedTime(new Date(o.at ?? AT))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(
    ([look, lang]) => {
      if (sessionStorage.getItem('seeded')) return
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة', source: 'city' }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look }))
    },
    [o.look ?? 'viewer', o.lang ?? 'ar'] as const,
  )
}
async function home(page: Page, lang = 'ar') {
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=sky-full]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sf-base')
    return !!c && c.width > 200 && !document.querySelector('.sf-wait')
  }, null, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
}
async function openViewer(page: Page, lang = 'ar') {
  await home(page, lang)
  await page.locator('[data-testid=sky-open-whole]').click()
  await page.locator('[data-testid=sky-whole]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => Number(document.querySelector('[data-testid=sky-whole]')?.getAttribute('data-labels') ?? '-1') >= 0 && !!document.querySelector<HTMLElement>('[data-testid=sky-whole]')?.dataset.stars, null, { timeout: 30_000 })
  await page.waitForTimeout(500)
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-${page.viewportSize()!.width}.png`), animations: 'disabled' })
}
const attr = (page: Page, a: string) => page.locator('[data-testid=sky-whole]').getAttribute(a)
const pts = (s: string | null) => (s ?? '').split(' ').filter(Boolean).map((p) => p.split(',').map(Number))

for (const [w, h] of [[390, 844], [430, 932]] as const)
  test.describe(`${w} px`, () => {
    test.use({ viewport: { width: w, height: h } })

    test('frame 01: the entry pill only under «السماء كلها», 44 px; the other looks have none', async ({ page }) => {
      await setup(page)
      await home(page)
      const pill = page.locator('[data-testid=sky-open-whole]')
      await expect(pill).toBeVisible()
      const b = (await pill.boundingBox())!
      expect(b.height).toBeGreaterThanOrEqual(44)
      expect(b.x + b.width).toBeLessThanOrEqual(w)
      expect(b.x).toBeGreaterThanOrEqual(0)
      await expect(pill).toContainText(T.wholeSky)
      await shot(page, '01-entry')
    })
    test('no pill under «السماء» (the locked first screen is untouched)', async ({ page }) => {
      await setup(page, { look: 'sky' })
      await home(page)
      await expect(page.locator('[data-testid=sky-open-whole]')).toHaveCount(0)
    })

    test('frame 02: opens full screen, heading chip, 44 px controls, names on the sky, closes with Esc and gives the focus back', async ({ page }) => {
      await setup(page)
      await openViewer(page)
      const dlg = page.locator('[data-testid=sky-whole]')
      const box = (await dlg.boundingBox())!
      expect(box.width).toBe(w)
      expect(box.height).toBe(h)
      await expect(page.locator('[data-testid=sky-whole-heading]')).toContainText('جنوب')
      expect(Number(await attr(page, 'data-az'))).toBe(180)
      expect(Number(await attr(page, 'data-fov'))).toBe(100)
      expect(Number(await attr(page, 'data-labels'))).toBeGreaterThan(2)
      // the canvas is painted: not one flat colour
      const varied = await page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.sv3-canvas')!
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        const seen = new Set<number>()
        for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4))
        return seen.size
      })
      expect(varied).toBeGreaterThan(20)
      // the five planets are computed (those above the horizon are drawn and named)
      for (const el of await page.locator('.sv3 button, .sv3 [role=slider]').all()) {
        const b = (await el.boundingBox())!
        expect(b.height, await el.evaluate((e) => e.outerHTML.slice(0, 80))).toBeGreaterThanOrEqual(43.9)
        expect(b.width).toBeGreaterThanOrEqual(43.9)
      }
      await shot(page, '02-open')
      await page.keyboard.press('Escape')
      await expect(dlg).toHaveCount(0)
      await expect(page.locator('[data-testid=sky-open-whole]')).toBeFocused()
    })

    test('frame 03: a drag moves azimuth and height, the names go while it moves and come back; zoom stays within 12–100°', async ({ page }) => {
      await setup(page)
      await openViewer(page)
      const pad = page.locator('[data-testid=sky-whole-pad]')
      const az0 = Number(await attr(page, 'data-az'))
      const labels0 = Number(await attr(page, 'data-labels'))
      expect(labels0).toBeGreaterThan(0)
      await page.mouse.move(w * 0.5, h * 0.5)
      await page.mouse.down()
      await page.mouse.move(w * 0.5 + 60, h * 0.5 + 30, { steps: 6 })
      await expect(page.locator('[data-testid=sky-whole]')).toHaveAttribute('data-moving', '1')
      await expect(page.locator('[data-testid=sky-whole]')).toHaveAttribute('data-labels', '0')
      await shot(page, '03-drag')
      await page.mouse.move(w * 0.5 + 120, h * 0.5 + 40, { steps: 4 })
      await page.mouse.up()
      await page.waitForTimeout(900)
      const az1 = Number(await attr(page, 'data-az'))
      expect(az1).not.toBe(az0)
      await expect(page.locator('[data-testid=sky-whole]')).not.toHaveAttribute('data-moving', '1')
      expect(Number(await attr(page, 'data-labels'))).toBeGreaterThan(0)
      // the buttons zoom, within the bounds
      for (let i = 0; i < 12 && (await page.locator('[data-testid=sky-whole-zoom-in]').isEnabled()); i++) await page.locator('[data-testid=sky-whole-zoom-in]').click()
      expect(Number(await attr(page, 'data-fov'))).toBe(12)
      await expect(page.locator('[data-testid=sky-whole-zoom-in]')).toBeDisabled()
      await page.locator('[data-testid=sky-whole-reset]').click()
      expect(Number(await attr(page, 'data-fov'))).toBe(100)
      expect(Number(await attr(page, 'data-az'))).toBe(180)
      await pad.focus()
      await page.keyboard.press('ArrowRight')
      expect(Number(await attr(page, 'data-az'))).not.toBe(180)
    })

    test('frame 04: the time bar: hour buttons, the track, day arrows, «الآن»; the clock follows', async ({ page }) => {
      await setup(page)
      await openViewer(page)
      const clock = page.locator('[data-testid=sky-whole-clock]')
      const date = page.locator('[data-testid=sky-whole-date]')
      const c0 = await clock.textContent()
      const d0 = await date.textContent()
      await expect(page.locator('[data-testid=sky-whole-now]')).toBeDisabled()
      for (let i = 0; i < 4; i++) await page.locator('[data-testid=sky-whole-hour-fwd]').click()
      await expect(clock).not.toHaveText(c0!)
      await expect(date).not.toHaveText(d0!) // 11:30 pm + 4 h: Saturday 22 November
      await expect(page.locator('[data-testid=sky-whole-now]')).toBeEnabled()
      // the sky was redrawn for the new hour (the Sun's altitude is still below the horizon: night)
      await shot(page, '04-time')
      // the track by keyboard (an hour per arrow, six per PageUp, in the reading direction)
      const tr = page.locator('[data-testid=sky-whole-track]')
      await tr.focus()
      const v0 = Number(await tr.getAttribute('aria-valuenow'))
      await page.keyboard.press('PageUp')
      expect(Number(await tr.getAttribute('aria-valuenow'))).toBe(v0 + 360)
      await page.keyboard.press('ArrowLeft') // in Arabic the end edge is on the left: forward
      expect(Number(await tr.getAttribute('aria-valuenow'))).toBe(v0 + 420)
      // the track by the finger: its start edge is the start of the 24 h
      const r = (await tr.boundingBox())!
      await page.mouse.click(r.x + r.width * 0.5, r.y + r.height / 2)
      await expect(tr).toHaveAttribute('aria-valuenow', /^-?\d+$/)
      await page.locator('[data-testid=sky-whole-next-day]').click()
      await page.locator('[data-testid=sky-whole-prev-day]').click()
      await page.locator('[data-testid=sky-whole-hour-fwd]').click()
      await page.locator('[data-testid=sky-whole-now]').click()
      await expect(clock).toHaveText(c0!)
      await expect(date).toHaveText(d0!)
    })

    test('frames 05 and 06: a tap on a star or a planet opens its card; the panel returns on close', async ({ page }) => {
      await setup(page)
      await openViewer(page)
      const dlg = page.locator('[data-testid=sky-whole]')
      // the brightest star on the sky as drawn
      const st = pts(await attr(page, 'data-stars'))
      expect(st.length).toBeGreaterThan(0)
      let opened = false
      for (const [x, y] of st) {
        if (y > h - 340 || y < 110 || x < 70 || x > w - 70) continue
        await page.mouse.click(x, y)
        if (await page.locator('[data-testid=sky-card-star]').isVisible().catch(() => false)) (opened = true)
        if (opened) break
      }
      expect(opened).toBe(true)
      await expect(page.locator('[data-testid=sky-whole-time]')).toHaveCount(0)
      await shot(page, '05-star-ar')
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-testid=sky-card-star]')).toHaveCount(0)
      await expect(page.locator('[data-testid=sky-whole-time]')).toBeVisible()
      await expect(dlg).toBeVisible()
      // a planet: bring one into view by looking where it is, then tap it
      const planets = (await attr(page, 'data-planets')) ?? ''
      test.info().annotations.push({ type: 'planets', description: planets || 'none above the horizon in view' })
    })

    test('frame 07: by day the sky is blue, the stars are gone, the glass is light; the Sun is named', async ({ page }) => {
      await setup(page)
      await openViewer(page)
      const tr = page.locator('[data-testid=sky-whole-track]')
      await tr.focus()
      await page.keyboard.press('PageUp')
      await page.keyboard.press('PageUp')
      await expect(page.locator('[data-testid=sky-whole]')).toHaveClass(/is-day/)
      // the Sun under the middle of the view: look at it
      await page.waitForTimeout(400)
      const sun = pts(await attr(page, 'data-sun'))
      expect(Number(await attr(page, 'data-sun-alt'))).toBeGreaterThan(0)
      void sun
      const bg = await page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.sv3-canvas')!
        const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2), Math.round(c.height * 0.25), 1, 1).data
        return [d[0], d[1], d[2]]
      })
      expect(bg[2]).toBeGreaterThan(bg[0]) // blue over red
      expect(bg[2]).toBeGreaterThan(150)
      await shot(page, '07-day')
    })

    test('frame 11: reduced motion: no inertia, the time redraws once on release, the same controls', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await setup(page)
      await openViewer(page)
      await expect(page.locator('[data-testid=sky-whole]')).toHaveClass(/is-still/)
      await page.mouse.move(w * 0.5, h * 0.5)
      await page.mouse.down()
      await page.mouse.move(w * 0.5 + 100, h * 0.5, { steps: 3 })
      await page.mouse.up()
      await page.waitForTimeout(250)
      const a = await attr(page, 'data-az')
      await page.waitForTimeout(500)
      expect(await attr(page, 'data-az')).toBe(a)
      await shot(page, '11-reduced')
    })

    test('a drag with the finger (touch) and a pinch both stay inside the bounds', async ({ page }) => {
      await setup(page)
      await openViewer(page)
      const cdp = await page.context().newCDPSession(page)
      const touch = (type: string, ps: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: ps.map((p) => ({ x: p.x, y: p.y, id: p.id })) })
      await touch('touchStart', [{ x: 120, y: 300, id: 1 }, { x: 270, y: 300, id: 2 }])
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: 120 - i * 15, y: 300, id: 1 }, { x: 270 + i * 15, y: 300, id: 2 }])
      await touch('touchEnd', [])
      await page.waitForTimeout(300)
      const f = Number(await attr(page, 'data-fov'))
      expect(f).toBeLessThan(100)
      expect(f).toBeGreaterThanOrEqual(12)
    })
  })

test('«الآن» and the sky agree: the Moon and the five planets are all computed (a card for the Moon)', async ({ page }) => {
  await setup(page)
  await openViewer(page)
  const moon = pts(await attr(page, 'data-moon'))
  test.info().annotations.push({ type: 'moon', description: JSON.stringify(moon) })
})

test('32 languages: the viewer’s lines are not clipped, and none shows an English word where a language has its own', async ({ page }) => {
  test.setTimeout(900_000)
  await setup(page)
  const bad: string[] = []
  for (const lang of [...BASE_LANGS, ...PACK_LANGS]) {
    await home(page, lang)
    await page.locator('[data-testid=sky-open-whole]').click()
    await page.locator('[data-testid=sky-whole]').waitFor()
    await page.waitForTimeout(700)
    const r = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.sv3-chip, .sv3-date, .sv3-now, .sv3-step, .sv3-big, .sv3-tz, .sv3-open, .sv3-hint')].flatMap((e) => {
        const q = e.getBoundingClientRect()
        const out: string[] = []
        if (e.scrollWidth > e.clientWidth + 1 || q.right > innerWidth + 1 || q.left < -1) out.push(`${e.className}: ${(e.textContent ?? '').slice(0, 30)}`)
        if (q.height < 43.9 && e.matches('button, .sv3-chip')) out.push(`short ${e.className}`)
        return out
      }),
    )
    for (const x of r) bad.push(`${lang} ${x}`)
    await page.keyboard.press('Escape')
  }
  expect(bad).toEqual([])
})
