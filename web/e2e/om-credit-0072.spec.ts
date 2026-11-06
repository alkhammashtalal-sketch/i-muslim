import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { CREDIT_TEXT } from '../src/v2/home/sky/weather-credit'

// Open-Meteo's credit (D6 and D7; web/src/v2/home/sky/weather-credit.ts), approved by Talal and ON in every build (add-on
// 0072-add150 §5); build switches turn them off.
//   - BASE_URL: a vite dev server with no switch (the default build): the same number, drawn the same to the pixel, is a
//     button named with its source (keyboard and screen reader), 44 px or more each way, that opens the weather's card
//     with its source linked; the line under the looks in «مظهر يومك».
//   - OFF_URL: one with VITE_OM_CREDIT_CARD=off VITE_OM_CREDIT_LOOK=off: the temperature and «مظهر يومك» exactly as
//     before (a quiet number, no control, no link, no line); the reference for the pixels.
//   - LINK_URL: one with VITE_OM_CREDIT_CARD=off VITE_OM_CREDIT_LINK=on: the same number is the link to open-meteo.com.
//   VITE_API_PROXY=…next… npx vite --port 5241 --strictPort
//   VITE_OM_CREDIT_CARD=off VITE_OM_CREDIT_LOOK=off VITE_API_PROXY=…next… npx vite --port 5242 --strictPort
//   VITE_OM_CREDIT_CARD=off VITE_OM_CREDIT_LINK=on VITE_API_PROXY=…next… npx vite --port 5243 --strictPort
//   BASE_URL=http://localhost:5241 OFF_URL=http://localhost:5242 LINK_URL=http://localhost:5243 \
//     npx playwright test e2e/om-credit-0072.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const OFF_URL = process.env.OFF_URL ?? ''
const LINK_URL = process.env.LINK_URL ?? ''
const SHOTS = process.env.SHOTS ?? ''
const AT = '2026-11-03T08:30:00+03:00'
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const C = CREDIT_TEXT.ar
const TEMP = new Intl.NumberFormat('ar-SA').format(24) + '°'

async function setup(page: Page) {
  // a still scene (no drift, no twinkle), so two loads draw the same pixels
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(AT))
  await page.addInitScript((place) => {
    if (sessionStorage.getItem('sky-seeded')) return
    sessionStorage.setItem('sky-seeded', '1')
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('muslim.place.v1', JSON.stringify(place))
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look: 'khalil' }))
  }, RIYADH)
  // nothing leaves the page but the dev server itself, and Open-Meteo answered here (registered last: it wins)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  const t0 = Date.parse(AT) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  const n = (v: number) => time.map(() => v)
  await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, cloud_cover: n(40), precipitation: n(0), weather_code: n(2), temperature_2m: n(24) } }) }))
}
async function openSky(page: Page, origin = '') {
  await page.goto(`${origin}/?lang=ar`)
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sky-win')
    return !!c && c.width > 300
  }, null, { timeout: 30_000 })
  await expect(page.locator('[data-testid=sky-temp]')).toHaveText(TEMP)
  await page.waitForTimeout(300)
}
/** The temperature's box and its pixels on the screen (its band included). */
async function tempLook(page: Page) {
  const el = page.locator('[data-testid=sky-temp]')
  const box = (await el.boundingBox())!
  const style = await el.evaluate((e) => {
    const s = getComputedStyle(e)
    return [s.fontSize, s.fontWeight, s.lineHeight, s.color, s.backgroundColor, s.paddingLeft, s.paddingRight, s.height, s.width, s.top, s.right, s.boxShadow, s.textDecorationLine, s.borderTopWidth].join('|')
  })
  const png = await page.screenshot({ clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 }, animations: 'disabled' })
  return { box, style, png }
}

test('switches off: the temperature is the quiet number it was; no control, no link, no line', async ({ page }) => {
  test.skip(!OFF_URL, 'needs OFF_URL (a server with VITE_OM_CREDIT_CARD=off VITE_OM_CREDIT_LOOK=off)')
  await setup(page)
  await openSky(page, OFF_URL)
  const tp = page.locator('[data-testid=sky-temp]')
  expect(await tp.evaluate((e) => e.tagName)).toBe('SPAN')
  await expect(tp).toHaveAttribute('role', 'img')
  await expect(tp).toHaveAttribute('aria-label', `الحرارة الآن ${TEMP}`)
  await expect(tp).not.toHaveAttribute('aria-haspopup', /.*/)
  expect(await tp.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
  await expect(page.locator('a[href*="open-meteo"]')).toHaveCount(0)
  await expect(page.locator('[data-testid=sky-card-weather]')).toHaveCount(0)
  await expect(page.getByText(C.name)).toHaveCount(0)
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  await expect(page.locator('[data-testid=home-look-settings]')).toBeVisible()
  await expect(page.locator('[data-testid=look-weather-source]')).toHaveCount(0)
})

test('D6 by default: the same number to the pixel, now a button named with its source; a tap opens the weather\'s card with the link', async ({ page }) => {
  await setup(page)
  let off: Awaited<ReturnType<typeof tempLook>> | null = null
  if (OFF_URL) {
    await openSky(page, OFF_URL)
    off = await tempLook(page)
  }
  await openSky(page)
  const on = await tempLook(page)
  // no visible change: the same box, the same computed look, the same pixels
  if (off) {
    expect(on.box).toEqual(off.box)
    expect(on.style).toBe(off.style)
    expect(on.png.equals(off.png), 'the temperature looks the same as before').toBe(true)
  }
  const tp = page.locator('[data-testid=sky-temp]')
  expect(await tp.evaluate((e) => e.tagName)).toBe('BUTTON')
  await expect(tp).toHaveAccessibleName(`الحرارة الآن ${TEMP}، بيانات الطقس من ${C.name}`)
  await expect(tp).toHaveAttribute('aria-haspopup', 'dialog')
  // a 44 × 44 px target or more around the small number, centred on it, nothing drawn
  const hit = await tp.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const b = getComputedStyle(e, '::before')
    return { w: parseFloat(b.width), h: parseFloat(b.height), bw: r.width, bg: b.backgroundColor, content: b.content }
  })
  expect(hit.h).toBeGreaterThanOrEqual(44)
  expect(hit.w).toBeGreaterThanOrEqual(44)
  expect(hit.w).toBeGreaterThanOrEqual(hit.bw)
  expect(hit.bg).toBe('rgba(0, 0, 0, 0)')
  // the touch area answers a tap at its edge, 21 px above the number's middle
  const box = (await tp.boundingBox())!
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-testid=sky-temp]'), [box.x + box.width / 2, box.y + box.height / 2 - 21])).toBe(true)
  await tp.click()
  const card = page.locator('[data-testid=sky-card-weather]')
  await expect(card).toBeVisible()
  await expect(card.getByRole('heading')).toHaveText(C.title)
  await expect(card).toContainText(`الحرارة الآن ${TEMP}`)
  await expect(card).toContainText(C.states.partly)
  const link = card.getByTestId('sky-card-link')
  await expect(link).toHaveText(`بيانات الطقس من ${C.name}`)
  await expect(link).toHaveAttribute('href', 'https://open-meteo.com/')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  await expect(card.getByTestId('sky-card-sources')).toBeVisible()
  // no Latin letter in the Arabic card (CLAUDE.md §8)
  expect(/[A-Za-z]/.test(await card.innerText())).toBe(false)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'd6-card-ar-390.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
})

test('D6 with the keyboard: the number takes the focus, Enter opens the card on its close button, Escape closes it and gives the focus back', async ({ page }) => {
  await setup(page)
  await openSky(page)
  const tp = page.locator('[data-testid=sky-temp]')
  await tp.focus()
  await expect(tp).toBeFocused()
  await page.keyboard.press('Enter')
  const card = page.locator('[data-testid=sky-card-weather]')
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute('role', 'dialog')
  await expect(card.locator('.sky-card-close')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await expect(tp).toBeFocused()
  await page.keyboard.press(' ')
  await expect(card).toBeVisible()
  await card.locator('.sky-card-close').click()
  await expect(card).toHaveCount(0)
  await expect(tp).toBeFocused()
})

test('D7 by default: one quiet line under the looks, Talal\'s words, the service\'s name linked; not on «الأصلي»', async ({ page }) => {
  await setup(page)
  await openSky(page)
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const line = page.locator('[data-testid=look-weather-source]')
  await expect(line).toHaveText('طقس مكانك من خدمة أوبن ميتيو، بموضع تقريبي')
  await expect(line.getByRole('link', { name: C.name })).toHaveAttribute('href', 'https://open-meteo.com/')
  if (SHOTS) await page.locator('[data-testid=home-look-settings]').screenshot({ path: path.join(SHOTS, 'd7-look-line-ar-390.png') })
  await page.locator('[data-testid=home-look-original]').click()
  await expect(line).toHaveCount(0)
})

test('the quieter option (card off, link on): the same number to the pixel is the link to the source, named with it', async ({ page }) => {
  test.skip(!LINK_URL || !OFF_URL, 'needs LINK_URL (VITE_OM_CREDIT_CARD=off VITE_OM_CREDIT_LINK=on) and OFF_URL')
  await setup(page)
  await openSky(page, OFF_URL)
  const off = await tempLook(page)
  await openSky(page, LINK_URL)
  const on = await tempLook(page)
  expect(on.box).toEqual(off.box)
  expect(on.style).toBe(off.style)
  expect(on.png.equals(off.png), 'the temperature looks the same with the switch on').toBe(true)
  const tp = page.locator('[data-testid=sky-temp]')
  expect(await tp.evaluate((e) => e.tagName)).toBe('A')
  await expect(tp).toHaveAttribute('href', 'https://open-meteo.com/')
  await expect(tp).toHaveAccessibleName(`الحرارة الآن ${TEMP}، بيانات الطقس من ${C.name}`)
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'link-temp-ar-390.png'), on.png)
})
