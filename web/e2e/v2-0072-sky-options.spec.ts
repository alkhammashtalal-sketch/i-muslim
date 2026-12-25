import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { SKY_TEXT, lookName } from '../src/v2/home/sky/strings'
import { HOME_LOOKS } from '../src/v2/home/sky/look'
import RAIN from '../../data/sky-rain.json' with { type: 'json' }
import { qiblaBearing } from '../src/daily/qibla'
import { openSettings as openSettingsSettled } from './helpers/look'

// «سماء» options of «مظهر يومك» (relay/w1/0072-talal-sky-options.md): the picker in the settings and its keeping; the
// «السماء» the default since add-on 0072-add220 §4, «الأصلي» loading nothing of the sky; each instrument at night and at 08:30 on a fixed clock; the still scene
// with reduced motion; the contrast of every text over the sky at its worst pixel; the map's zoom, reset and cards.
// The first screen's own lock (v2-0072-first-screen-lock.spec.ts) runs on a build and stays as it is.
//   vite dev on 5241 (VITE_API_PROXY=…next…), then:
//   BASE_URL=http://localhost:5241 [SKY_SHOTS=<dir>] npx playwright test e2e/v2-0072-sky-options.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SHOTS = process.env.SKY_SHOTS ?? ''
const LOOKS = ['khalil', 'zaman', 'maghribi'] as const
const T = SKY_TEXT.ar

type Wx = { cloud: number; precip: number; code: number; temp: number }
const WX: Record<string, Wx> = { clear: { cloud: 5, precip: 0, code: 0, temp: 24 }, partly: { cloud: 40, precip: 0, code: 2, temp: 23 }, cloudy: { cloud: 92, precip: 0, code: 3, temp: 21 }, rain: { cloud: 96, precip: 0.8, code: 61, temp: 19 } }
/** Open-Meteo answered with one state for every hour around the test's moment (the app's own request, unchanged). */
const meteo: string[] = []
async function weather(page: Page, w: Wx, at: string) {
  const t0 = Date.parse(at) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  const n = (v: number) => time.map(() => v)
  await page.route('https://api.open-meteo.com/**', (r) => {
    meteo.push(r.request().url())
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, cloud_cover: n(w.cloud), precipitation: n(w.precip), weather_code: n(w.code), temperature_2m: n(w.temp) } }) })
  })
}
async function setup(page: Page, look: string | null, at: string, place: object | null = RIYADH, extra: Record<string, unknown> = {}) {
  await page.clock.setFixedTime(new Date(at))
  await page.addInitScript(
    ([look, place, extra]) => {
      // once per test: a reload keeps what the page itself saved
      if (sessionStorage.getItem('sky-seeded')) return
      sessionStorage.setItem('sky-seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      else localStorage.removeItem('muslim.place.v1')
      const s: Record<string, unknown> = { lang: 'ar', content: 'ar', fontSize: 'md', simple: false }
      if (look) s.look = look
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ ...s, ...extra }))
    },
    [look, place, extra] as const,
  )
  // nothing leaves the page but the dev server itself
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
}
async function openSky(page: Page) {
  await page.goto('/?lang=ar')
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sky-win')
    return !!c && c.width > 300
  }, null, { timeout: 30_000 })
  await page.waitForTimeout(300)
}
/** The canvas holds a drawing: some of its pixels are not transparent. */
const drawn = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const c = document.querySelector<HTMLCanvasElement>(sel)!
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++
    return n
  }, sel)

// ---- contrast at the worst pixel
const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
async function pixels(page: Page, png: Buffer) {
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth; c.height = img.naturalHeight
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    return Array.from(g.getImageData(0, 0, c.width, c.height).data)
  }, png.toString('base64'))
}
const rgb = (css: string) => css.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number)
/** Every text of `sel`: its own colour against the pixels under its glyphs once the glyphs are taken away (their halo,
 *  if any, kept: what the eye reads against), the worst of them; and `strict`, against every pixel of its box with no
 *  halo. */
async function textContrast(page: Page, sel: string, halo: boolean) {
  const els = await page.locator(sel).all()
  const out: { text: string; worst: number; strict: number }[] = []
  for (const el of els) {
    if (!(await el.isVisible())) continue
    // the six looks (add223) put the qibla's picker lower in the sheet: each text measured where it is seen
    await el.scrollIntoViewIfNeeded()
    const b = (await el.boundingBox())!
    // the device pixels wholly inside the box (a clip is rounded outwards, which would take in a row of what is beyond it)
    const dpr = await page.evaluate(() => devicePixelRatio)
    const x0 = Math.ceil(Math.max(0, b.x) * dpr) / dpr, y0 = Math.ceil(Math.max(0, b.y) * dpr) / dpr
    const x1 = Math.floor(Math.min(390, b.x + b.width) * dpr) / dpr, y1 = Math.floor((b.y + b.height) * dpr) / dpr
    const clip = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
    const ink = rgb(await el.evaluate((e) => getComputedStyle(e).color))
    const a = await pixels(page, await page.screenshot({ clip }))
    await el.evaluate((e, halo) => {
      ;(e as HTMLElement).dataset.was = (e as HTMLElement).style.cssText
      ;(e as HTMLElement).style.color = 'transparent'
      if (!halo) (e as HTMLElement).style.textShadow = 'none'
      for (const c of e.querySelectorAll<HTMLElement>('*')) c.style.color = 'transparent'
    }, halo)
    const bg = await pixels(page, await page.screenshot({ clip }))
    await el.evaluate((e) => {
      ;(e as HTMLElement).style.cssText = (e as HTMLElement).dataset.was ?? ''
      for (const c of e.querySelectorAll<HTMLElement>('*')) c.style.color = ''
    })
    let worst = Infinity, strict = Infinity
    for (let i = 0; i < a.length; i += 4) {
      const p = [bg[i], bg[i + 1], bg[i + 2]]
      strict = Math.min(strict, ratio(ink, p))
      if (Math.abs(a[i] - bg[i]) + Math.abs(a[i + 1] - bg[i + 1]) + Math.abs(a[i + 2] - bg[i + 2]) > 60) worst = Math.min(worst, ratio(ink, p))
    }
    out.push({ text: (await el.textContent())?.trim().slice(0, 30) ?? '', worst: Math.round(worst * 100) / 100, strict: Math.round(strict * 100) / 100 })
  }
  return out
}

/** Non-text contrast (WCAG 1.4.11) of a mark drawn in two inks (`data-ink`: its body and its edge): for each pixel of its
 *  box with the mark hidden, the better of the two against it; the worst over the box. */
async function markContrast(page: Page, sel: string) {
  const el = page.locator(sel)
  const b = (await el.boundingBox())!
  const dpr = await page.evaluate(() => devicePixelRatio)
  const x0 = Math.ceil(b.x * dpr) / dpr, y0 = Math.ceil(b.y * dpr) / dpr, x1 = Math.floor(Math.min(390, b.x + b.width) * dpr) / dpr, y1 = Math.floor((b.y + b.height) * dpr) / dpr
  const inks = (await el.getAttribute('data-ink'))!.split(' ').map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
  await el.evaluate((e) => ((e as HTMLElement).style.visibility = 'hidden'))
  const bg = await pixels(page, await page.screenshot({ clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } }))
  await el.evaluate((e) => ((e as HTMLElement).style.visibility = ''))
  let worst = Infinity
  for (let i = 0; i < bg.length; i += 4) worst = Math.min(worst, Math.max(...inks.map((k) => ratio(k, [bg[i], bg[i + 1], bg[i + 2]]))))
  return Math.round(worst * 100) / 100
}

// Since add-on 0072-add255 §2 the default is «السماء في المحراب» (`mihrab`), first of the fourteen looks (web/src/v2/home/sky/
// look.ts HOME_LOOKS: the seven of add255, then the seven of add220 §4 and add223 as they were); «السماء» is one of them.
test('«مظهر يومك» (add-on 0072-add220 §4, add223, add255 §2): «السماء في المحراب» first and chosen by default; an instrument shows its sky and is kept; «الأصلي» takes the sky away and is kept', async ({ page }) => {
  await setup(page, null, '2026-11-03T04:00:00+03:00')
  await page.goto('/?lang=ar')
  await expect(page.getByTestId('mihrab-settings')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-testid=sky-full]')).toHaveCount(0)
  await expect(page.locator('[data-testid=sky-top]')).toHaveCount(0)
  await openSettingsSettled(page)
  const group = page.locator('[data-testid=home-look-settings]')
  await expect(group.getByRole('heading', { name: T.section })).toBeVisible()
  const radios = group.locator('.v2-looks').getByRole('radio')
  await expect(radios).toHaveCount(HOME_LOOKS.length)
  await expect(radios.nth(0)).toHaveAccessibleName(new RegExp(lookName('ar', 'mihrab')))
  await expect(group.locator('[data-testid=home-look-mihrab]')).toHaveAttribute('aria-checked', 'true')
  await expect(group.locator('[data-testid=home-look-sky]')).toHaveAttribute('aria-checked', 'false')
  for (const id of ['sky', ...LOOKS]) await expect(group.locator(`[data-testid=home-look-${id}] img`)).toHaveAttribute('src', `/sky/thumb-${id}.webp`)
  if (SHOTS) await group.screenshot({ path: path.join(SHOTS, 'settings-picker.png') })
  await group.locator('[data-testid=home-look-maghribi]').click()
  await expect(group.locator('[data-testid=home-look-maghribi]')).toHaveAttribute('aria-checked', 'true')
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!).look).toBe('maghribi')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid=sky-top]')).toBeVisible()
  await page.reload()
  await expect(page.locator('[data-testid=sky-top]')).toBeVisible({ timeout: 30_000 })
  await openSettingsSettled(page)
  await page.locator('[data-testid=home-look-mihrab]').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid=sky-top]')).toHaveCount(0)
  await expect(page.locator('[data-testid=sky-full]')).toHaveCount(0)
  // the default is never written («الأصلي», chosen here before, was removed on 16 December, talal-1216-review.md §3)
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!).look).toBeUndefined()
})

// «الأصلي» removed by Talal's word of 16 December (talal-1216-review.md §3): a reader who kept it opens on the default
test('a kept «الأصلي» opens on the default, silently', async ({ page }) => {
  await setup(page, 'original', '2026-11-03T04:00:00+03:00')
  await page.goto('/?lang=ar')
  await expect(page.getByTestId('mihrab-settings')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-testid=sky-top]')).toHaveCount(0)
})

for (const look of LOOKS)
  for (const [time, at, want] of [
    ['night', '2026-11-03T04:00:00+03:00', 'night'],
    ['fajr', '2026-11-03T05:10:00+03:00', 'fajr'],
    ['0830', '2026-11-03T08:30:00+03:00', 'day'],
    ['maghrib', '2026-11-03T17:35:00+03:00', 'maghrib'],
  ] as const)
    test(`${look} at ${time}: the sky of that time, drawn, with its frame and clouds; texts at 4.5:1`, async ({ page }) => {
      await setup(page, look, at)
      await openSky(page)
      await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-time', want)
      expect(await drawn(page, '.sky-win')).toBeGreaterThan(200)
      expect(await drawn(page, '.sky-frame')).toBeGreaterThan(20)
      expect(await drawn(page, '.sky-far')).toBeGreaterThan(20)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${look}-${time}.png`), animations: 'disabled' })
      const report: Record<string, unknown> = {}
      const gate = async (name: string, sel: string, halo: boolean) => {
        const r = await textContrast(page, sel, halo)
        report[name] = r
        for (const t of r) expect(t.worst, `${look} ${time} ${name} «${t.text}»`).toBeGreaterThanOrEqual(4.5)
      }
      await gate('brand', '.v2-brand .wordmark', false)
      await gate('nextline', '.dt-nextline-main, .dt-nextline-sub', false)
      // the direction marks (Talal, 4 November): at their true directions (option 3 the map, east on the right; options
      // 1 and 2 overhead, east on the left), each named, each 3:1 or more against every pixel of its box (WCAG 1.4.11)
      const pos = Object.fromEntries(await Promise.all(['n', 'e', 's', 'w'].map(async (d) => [d, (await page.locator(`[data-dir=${d}]`).boundingBox())!] as const)))
      const cx = (b: { x: number; width: number }) => b.x + b.width / 2, cy = (b: { y: number; height: number }) => b.y + b.height / 2
      expect(cy(pos.n)).toBeLessThan(cy(pos.s))
      if (look === 'maghribi') expect(cx(pos.e)).toBeGreaterThan(cx(pos.w))
      else expect(cx(pos.e)).toBeLessThan(cx(pos.w))
      for (const [d, name] of [['n', T.points.n], ['e', T.points.e], ['s', T.points.s], ['w', T.points.w]]) await expect(page.locator(`[data-dir=${d}]`)).toHaveAttribute('aria-label', name)
      const marks = await textContrast(page, '.sky-mark:not(.is-q)', false)
      report.marks = marks
      for (const x of marks) expect(x.strict, `${look} ${time} direction mark (every pixel of its box)`).toBeGreaterThanOrEqual(3)
      if (look !== 'zaman') {
        await expect(page.locator('[data-dir=q]')).toHaveAttribute('aria-label', T.points.q)
        const q = await markContrast(page, '[data-dir=q]')
        report.qibla = q
        expect(q, `${look} ${time} qibla mark: its brass or its dark edge against every pixel of its box`).toBeGreaterThanOrEqual(3)
      }
      // no time with a weather answer here: no temperature, and no placeholder
      await expect(page.locator('[data-testid=sky-temp]')).toHaveCount(0)
      // no word for the four directions, nor «القبلة», on the screen any more
      expect(await page.locator('[data-testid=sky-top]').innerText()).not.toMatch(/شمال|جنوب|شرق|غرب|القبلة/)
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `contrast-${look}-${time}.json`), JSON.stringify(report, null, 1))
      test.info().attach('contrast.json', { body: JSON.stringify(report, null, 1), contentType: 'application/json' })
    })

test('reduced motion: a still scene (no animation; two frames 2 s apart the same)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  for (const sel of ['.sky-far', '.sky-near', '.sky-twinkle']) expect(await page.locator(sel).first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
  const box = (await page.locator('[data-testid=sky-top]').boundingBox())!
  await page.waitForTimeout(1500) // the late layers (the frame's labels, the fonts) settle first
  const a = await page.screenshot({ clip: box })
  await page.waitForTimeout(2000)
  const b = await page.screenshot({ clip: box })
  expect(a.equals(b)).toBe(true)
})

test('motion without reduction: the clouds drift by transform only, under 6 px a second', async ({ page }) => {
  await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  const x = () => page.locator('.sky-near').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41)
  const x0 = await x()
  await page.waitForTimeout(1000)
  const x1 = await x()
  expect(Math.abs(x1 - x0)).toBeLessThan(6)
  expect(await page.locator('.sky-near').evaluate((e) => getComputedStyle(e).animationName)).toBe('sky-drift-near')
})

test('the map: a double tap zooms, more names, «رجوع إلى البوصلة» comes back; the Moon’s card; the whole sky', async ({ page }) => {
  await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  const pad = page.locator('[data-testid=sky-pad]')
  const pb = (await pad.boundingBox())!
  await pad.dblclick({ position: { x: pb.width / 2, y: pb.height / 2 } })
  await expect(page.locator('[data-testid=sky-reset]')).toBeVisible()
  await expect(page.locator('[data-testid=sky-wide]')).toBeVisible()
  expect(await drawn(page, '.sky-labels')).toBeGreaterThan(0)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'maghribi-night-zoom2.png'), animations: 'disabled' })
  await page.locator('[data-testid=sky-reset]').click()
  await expect(page.locator('[data-testid=sky-reset]')).toHaveCount(0)
  // the keyboard: + zooms, Esc comes back
  await pad.focus()
  await page.keyboard.press('+')
  await expect(page.locator('[data-testid=sky-reset]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid=sky-reset]')).toHaveCount(0)
  // the whole sky
  await page.keyboard.press('+')
  await page.locator('[data-testid=sky-wide]').click()
  await expect(page.locator('[data-testid=sky-viewer]')).toBeVisible()
  await page.waitForTimeout(300)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'maghribi-night-whole-sky.png'), animations: 'disabled' })
  // a star: the brightest drawn (the pad lists them)
  const vp = page.locator('[data-testid=sky-viewer-pad]')
  const vb = (await vp.boundingBox())!
  const [sx, sy] = (await vp.getAttribute('data-stars'))!.split(' ')[0].split(',').map(Number)
  await page.mouse.click(vb.x + sx, vb.y + sy)
  const sc = page.locator('[data-testid=sky-card-star]')
  await expect(sc).toBeVisible()
  await expect(sc).toContainText(T.magnitude)
  // Arabic words only (CLAUDE.md §8), the sources' Latin names on «المصادر والشكر» (the card's link)
  expect(await sc.innerText()).not.toMatch(/[A-Za-z]/)
  await expect(sc.locator('[data-testid=sky-card-sources]')).toHaveText(T.allSources)
  // Sirius's −1.44: a true minus before the digits, left to right in its own isolate
  const num = sc.locator('.sky-card-num').first()
  expect(await num.textContent()).toBe('\u2212١٫٤٤')
  expect(await num.evaluate((e) => getComputedStyle(e).direction)).toBe('ltr')
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'whole-sky-star-card.png'), animations: 'disabled' })
  // measured once the card has settled: held to the screen's foot, it grows upward as its lower parts come in (the
  // heritage fold, «المصادر والشكر»); measured while it grew, the title's box lay 40 px under the title, on the first
  // row's «الاسم العربي» (1.53 against #5d4f3a, F-reg2), where the settled title reads #1b3466 on the card's ivory
  await expect
    .poll(async () => {
      const a = await sc.boundingBox()
      await page.waitForTimeout(200)
      const b = await sc.boundingBox()
      return !!a && !!b && a.y === b.y && a.height === b.height
    })
    .toBe(true)
  const r = await textContrast(page, '[data-testid=sky-card-star] h3, [data-testid=sky-card-star] dt, [data-testid=sky-card-star] dd', false)
  for (const t of r) expect(t.strict, `star card «${t.text}»`).toBeGreaterThanOrEqual(4.5)
  await sc.getByRole('button', { name: T.close }).click()
  await page.locator('[data-testid=sky-viewer-close]').click()
  await expect(page.locator('[data-testid=sky-viewer]')).toHaveCount(0)
})

test('a tap on the Moon opens its card: the Hijri night and the phase; on a star its names and data with sources', async ({ page }) => {
  await setup(page, 'zaman', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  const pad = page.locator('[data-testid=sky-pad]')
  const pb = (await pad.boundingBox())!
  const mp = (await pad.getAttribute('data-moon'))!
  expect(mp, 'the Moon is drawn in the window').toBeTruthy()
  const [mx, my] = mp.split(',').map(Number)
  await page.mouse.click(pb.x + mx, pb.y + my)
  const card = page.locator('[data-testid=sky-card-moon]')
  await expect(card).toBeVisible()
  await expect(card).toContainText('٢٣')
  await expect(card).toContainText('جمادى الأولى')
  await expect(card).toContainText(T.phases.waningCrescent)
  expect(await card.innerText()).not.toMatch(/[A-Za-z]/)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'zaman-night-moon-card.png'), animations: 'disabled' })
  const r = await textContrast(page, '[data-testid=sky-card-moon] h3, [data-testid=sky-card-moon] p', false)
  for (const t of r) expect(t.strict, `moon card «${t.text}»`).toBeGreaterThanOrEqual(4.5)
  await card.getByRole('button', { name: T.close }).click()
  await expect(card).toHaveCount(0)
})

for (const [state, w] of Object.entries(WX))
  test(`the weather «${state}» (Open-Meteo for the city): its sky; the rain alone brings the supplication as stored`, async ({ page }) => {
    await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00')
    await weather(page, w, '2026-11-03T08:30:00+03:00')
    await openSky(page)
    await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', state, { timeout: 15_000 })
    await page.waitForTimeout(400)
    const line = page.locator('[data-testid=sky-rain-line]')
    if (state === 'rain') {
      await expect(line).toBeVisible()
      await expect(line.locator('.sky-rain-text')).toHaveText(RAIN.hadeeth)
      await expect(line.locator('.sky-rain-ref')).toHaveText(`${RAIN.grade} · ${RAIN.attribution}`)
      await expect(line).toHaveAttribute('href', '/hadith/65527')
      for (const t of await textContrast(page, '.sky-rain-text, .sky-rain-ref', false)) expect(t.strict, `rain line «${t.text}»`).toBeGreaterThanOrEqual(4.5)
      expect(await drawn(page, '.sky-rain')).toBeGreaterThan(10)
    } else await expect(line).toHaveCount(0)
    // only what the sky needs, the city rounded to 0.1°
    const u = new URL(meteo.at(-1)!)
    expect(u.searchParams.get('hourly')).toBe('cloud_cover,precipitation,weather_code,temperature_2m')
    expect(u.searchParams.get('latitude')).toBe('24.7')
    // the temperature now, one small number, readable in every state
    const tp = page.locator('[data-testid=sky-temp]')
    await expect(tp).toHaveText(new Intl.NumberFormat('ar-SA').format(w.temp) + '°')
    // its name says the source too (D6, on in every build: add-on 0072-add150 §5)
    await expect(tp).toHaveAttribute('aria-label', `الحرارة الآن ${new Intl.NumberFormat('ar-SA').format(w.temp)}°، بيانات الطقس من أوبن ميتيو`)
    for (const x of await textContrast(page, '[data-testid=sky-temp]', false)) expect(x.strict, `temperature (${state})`).toBeGreaterThanOrEqual(4.5)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `weather-${state}.png`), animations: 'disabled' })
  })

for (const motion of ['full', 'reduce'] as const)
  test(`the scroll (${motion}): the instrument recedes and fades, the clouds part; the page's sky stays`, async ({ page }) => {
    if (motion === 'reduce') await page.emulateMedia({ reducedMotion: 'reduce' })
    await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
    await openSky(page)
    const sc = page.locator('main.scroll')
    const frames: string[] = []
    for (const [k, y] of [0, 110, 220, 330].entries()) {
      await sc.evaluate((e, y) => e.scrollTo(0, y), y)
      await page.waitForTimeout(150)
      const st = await page.locator('.sky-instr').first().evaluate((e) => ({ o: Number(getComputedStyle(e).opacity), t: (e as HTMLElement).style.transform }))
      frames.push(JSON.stringify(st))
      if (k === 0) expect(st.o).toBe(1)
      if (k === 3) expect(st.o).toBeLessThan(0.05)
      if (k === 2) {
        if (motion === 'full') expect(st.t).toMatch(/scale\(0\.[6-9]/)
        else expect(st.t).toBe('')
      }
      if (SHOTS && motion === 'full') await page.screenshot({ path: path.join(SHOTS, `scroll-${k + 1}.png`), animations: 'disabled' })
    }
    // the page's own sky stays behind everything
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.column')!).backgroundImage)).toMatch(/gradient/)
    test.info().attach('scroll.json', { body: frames.join('\n'), contentType: 'application/json' })
  })

const PLACE_BTN = 'مكانك'
async function openPlaceSheet(page: Page) {
  await page.goto('/today/times?lang=ar')
  await page.getByRole('button', { name: PLACE_BTN }).first().click()
  await expect(page.getByRole('button', { name: 'استعمل موقعي' })).toBeVisible()
}

test('automatic place (GPS, the app’s own flow, granted): the sky and its weather follow it, rounded to 0.1°', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 24.71361, longitude: 46.67532 })
  await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00', null)
  await weather(page, WX.partly, '2026-11-03T08:30:00+03:00')
  await openPlaceSheet(page)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'location-sheet.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'استعمل موقعي' }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.place.v1') ?? 'null')?.source)).toBe('gps')
  await page.goto('/?lang=ar')
  await page.locator('[data-testid=sky-top]').waitFor()
  await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'partly', { timeout: 15_000 })
  const u = new URL(meteo.at(-1)!)
  expect([u.searchParams.get('latitude'), u.searchParams.get('longitude')]).toEqual(['24.7', '46.7'])
  await expect(page.locator('[data-testid=sky-temp]')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'location-automatic.png'), animations: 'disabled' })
})

test('automatic place refused: the message, and the manual city list still there and working', async ({ page }) => {
  await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00', null)
  await weather(page, WX.clear, '2026-11-03T08:30:00+03:00')
  await openPlaceSheet(page)
  await page.getByRole('button', { name: 'استعمل موقعي' }).click()
  await expect(page.getByText('لم يُسمح بالموقع. اختر مدينة من القائمة.')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'location-denied.png'), animations: 'disabled' })
  await page.getByPlaceholder('ابحث عن مدينة').fill('الرياض')
  const city = page.locator('.dt-city-list button').first()
  await expect(city).toBeVisible({ timeout: 20_000 })
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'location-manual.png'), animations: 'disabled' })
  await city.click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.place.v1') ?? 'null')?.source)).toBe('city')
  await page.goto('/?lang=ar')
  await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'clear', { timeout: 15_000 })
})

test('no weather answer: no temperature and no placeholder; the approved sky as it is', async ({ page }) => {
  await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00')
  await page.route('https://api.open-meteo.com/**', (r) => r.abort())
  await openSky(page)
  await page.waitForTimeout(1500)
  await expect(page.locator('[data-testid=sky-temp]')).toHaveCount(0)
  await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', '')
})

for (const look of LOOKS)
  for (const [time, at] of [['night', '2026-11-03T04:00:00+03:00'], ['0830', '2026-11-03T08:30:00+03:00']] as const)
    test(`${look} at ${time} with the weather's answer: the temperature beside the instrument, readable`, async ({ page }) => {
      await setup(page, look, at)
      await weather(page, WX.partly, at)
      await openSky(page)
      const tp = page.locator('[data-testid=sky-temp]')
      await expect(tp).toBeVisible({ timeout: 15_000 })
      for (const x of await textContrast(page, '[data-testid=sky-temp]', false)) expect(x.strict, `${look} ${time} temperature`).toBeGreaterThanOrEqual(4.5)
      await page.waitForTimeout(300)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${look}-${time}-temp.png`), animations: 'disabled' })
    })

// ---- «رمز القبلة» (Talal's consolidated decision 1.2): B for everyone by default, A the person's choice, kept
const LONDON = { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'لندن', source: 'city' }
const QNAME = T.points.q
/** The qibla mark's place and turn in the block: its bearing from the ring's centre (degrees from the top, clockwise)
 *  and the seal's own rotation. */
async function qiblaGeometry(page: Page) {
  return page.evaluate(() => {
    const top = document.querySelector<HTMLElement>('[data-testid=sky-top]')!
    const q = document.querySelector<HTMLElement>('[data-dir=q]')!
    const CX = Math.max(320, Math.round(top.clientWidth)) / 2, CY = 200
    const x = parseFloat(q.style.left) - CX, y = parseFloat(q.style.top) - CY
    const svg = q.querySelector('svg')!
    const m = /rotate\((-?[\d.]+)deg\)/.exec(svg.style.transform)
    return { at: (((Math.atan2(x, -y) * 180) / Math.PI) + 360) % 360, rot: m ? Number(m[1]) : null, r: Math.hypot(x, y) }
  })
}
/** The stored settings changed as the picker would, then the app opened again (a restart). */
async function restartWith(page: Page, patch: Record<string, unknown>) {
  await page.evaluate((patch) => {
    const s = JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}')
    for (const [k, v] of Object.entries(patch)) if (v == null) delete s[k]; else s[k] = v
    localStorage.setItem('imuslim.settings.v1', JSON.stringify(s))
  }, patch)
  await page.reload()
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => (document.querySelector<HTMLCanvasElement>('.sky-win')?.width ?? 0) > 300, null, { timeout: 30_000 })
  await page.waitForTimeout(300)
}
const angleDiff = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)
async function openSettings(page: Page, name = 'الإعدادات') {
  await page.getByRole('button', { name }).click()
  await expect(page.locator('[data-testid=home-look-settings]')).toBeVisible()
}

test('the qibla mark: B (the seal) by default, named «اتجاه القبلة», no word on the screen, 3:1 on its sky', async ({ page }) => {
  await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  const q = page.locator('[data-dir=q]')
  await expect(q).toHaveClass(/q-B/)
  await expect(q).toHaveAttribute('role', 'img')
  await expect(q).toHaveAttribute('aria-label', QNAME)
  await expect(page.getByRole('img', { name: QNAME })).toHaveCount(1)
  expect(await q.innerText()).toBe('')
  expect(await page.locator('[data-testid=sky-top]').innerText()).not.toMatch(/القبلة/)
  expect(await markContrast(page, '[data-dir=q]')).toBeGreaterThanOrEqual(3)
  // nothing written for the default
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!)).not.toHaveProperty('qibla')
})

for (const [label, city] of [['Riyadh', RIYADH], ['London', LONDON]] as const)
  for (const look of ['maghribi', 'khalil'] as const)
    test(`the qibla's two marks at the same computed bearing (${label}, ${look})`, async ({ page }) => {
      const want = qiblaBearing(city)
      // the map view (option 3) has east on the right; the looking-up view (option 1) mirrors it
      const shown = look === 'maghribi' ? want : (360 - want) % 360
      const got: Record<string, Awaited<ReturnType<typeof qiblaGeometry>>> = {}
      await setup(page, look, '2026-11-03T04:00:00+03:00', city)
      await openSky(page)
      for (const v of ['B', 'A'] as const) {
        if (v === 'A') await restartWith(page, { qibla: 'A' })
        await expect(page.locator('[data-dir=q]')).toHaveClass(new RegExp(`q-${v}`))
        got[v] = await qiblaGeometry(page)
        expect(angleDiff(got[v].at, shown), `${v} at ${got[v].at.toFixed(2)}°, the qibla ${shown.toFixed(2)}°`).toBeLessThan(0.25)
      }
      // the seal turns its notch along the same bearing; the cube stands upright at the end of its line
      expect(angleDiff(got.B.rot!, shown)).toBeLessThan(0.25)
      expect(got.A.rot).toBeNull()
      expect(angleDiff(got.A.at, got.B.at)).toBeLessThan(0.25)
      test.info().attach('qibla.json', { body: JSON.stringify({ want, shown, got }, null, 1), contentType: 'application/json' })
    })

test('«رمز القبلة» in Arabic (RTL): a named radio group, B chosen; A and back by tap and by arrows; kept after a reload', async ({ page }) => {
  await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  await openSettings(page)
  const pick = page.locator('[data-testid=qibla-mark-settings]')
  await expect(pick).toBeVisible()
  const group = page.getByRole('radiogroup', { name: T.qiblaMark })
  await expect(group).toBeVisible()
  await expect(group).toHaveAccessibleDescription(T.qiblaHint)
  const B = group.getByRole('radio', { name: new RegExp(`^${T.qiblaStyles.B}`) })
  const A = group.getByRole('radio', { name: new RegExp(`^${T.qiblaStyles.A}`) })
  await expect(B).toBeChecked()
  await expect(A).not.toBeChecked()
  // the default named as such, and no Latin letter in the Arabic picker
  await expect(pick.locator('[data-testid=qibla-mark-B]')).toContainText(T.isDefault)
  expect(await pick.innerText()).not.toMatch(/[A-Za-z]/)
  // right to left: B (first) on the right
  expect(await pick.evaluate((e) => getComputedStyle(e).direction)).toBe('rtl')
  const bb = (await pick.locator('[data-testid=qibla-mark-B]').boundingBox())!, ab = (await pick.locator('[data-testid=qibla-mark-A]').boundingBox())!
  expect(bb.x).toBeGreaterThan(ab.x)
  // touch targets of 44 px or more; the names at 4.5:1
  for (const b of [bb, ab]) expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
  for (const t of await textContrast(page, '.v2-qibla-name, [data-testid=qibla-mark-settings] .v2-look-default, [data-testid=qibla-mark-settings] h4, #set-qibla-hint', false)) expect(t.strict, `«${t.text}»`).toBeGreaterThanOrEqual(4.5)
  // the preview is the sky's own glyph
  await expect(pick.locator('[data-testid=qibla-mark-B] svg rect[width="13.2"]')).toHaveCount(1)
  await expect(pick.locator('[data-testid=qibla-mark-A] svg path[d="M3.5-2.5 7-5.5V4.5L3.5 7.5Z"]')).toHaveCount(1)
  if (SHOTS) await page.locator('[data-testid=home-look-settings]').screenshot({ path: path.join(SHOTS, 'selector-ar.png') })
  // a tap on A: chosen and kept, the sky shows the cube
  await A.check()
  await expect(A).toBeChecked()
  await expect(B).not.toBeChecked()
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!).qibla).toBe('A')
  if (SHOTS) await page.locator('[data-testid=home-look-settings]').screenshot({ path: path.join(SHOTS, 'selector-ar-A.png') })
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-dir=q]')).toHaveClass(/q-A/)
  await expect(page.locator('[data-dir=q]')).toHaveAttribute('aria-label', QNAME)
  // a restart keeps it
  await page.reload()
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await expect(page.locator('[data-dir=q]')).toHaveClass(/q-A/, { timeout: 30_000 })
  // the keyboard: an arrow moves the choice back to B
  await openSettings(page)
  await expect(A).toBeChecked()
  await A.focus()
  await page.keyboard.press('ArrowRight')
  await expect(B).toBeChecked()
  await expect(B).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-dir=q]')).toHaveClass(/q-B/)
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!)).not.toHaveProperty('qibla')
  await page.reload()
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await expect(page.locator('[data-dir=q]')).toHaveClass(/q-B/, { timeout: 30_000 })
})

test('«رمز القبلة» in English (LTR): B first on the left, its words in English; hidden on Zaman’s ring', async ({ page }) => {
  const E = SKY_TEXT.en
  await setup(page, 'khalil', '2026-11-03T04:00:00+03:00')
  await page.goto('/?lang=en')
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await openSettings(page, 'Settings')
  const pick = page.locator('[data-testid=qibla-mark-settings]')
  const group = page.getByRole('radiogroup', { name: E.qiblaMark })
  await expect(group.getByRole('radio', { name: new RegExp(`^${E.qiblaStyles.B}`) })).toBeChecked()
  await expect(group.getByRole('radio', { name: new RegExp(`^${E.qiblaStyles.A}`) })).not.toBeChecked()
  expect(await pick.evaluate((e) => getComputedStyle(e).direction)).toBe('ltr')
  const bb = (await pick.locator('[data-testid=qibla-mark-B]').boundingBox())!, ab = (await pick.locator('[data-testid=qibla-mark-A]').boundingBox())!
  expect(bb.x).toBeLessThan(ab.x)
  await expect(pick).toContainText(E.qiblaHint)
  if (SHOTS) await page.locator('[data-testid=home-look-settings]').screenshot({ path: path.join(SHOTS, 'selector-en.png') })
  // the arrows in LTR too
  await group.getByRole('radio', { name: new RegExp(`^${E.qiblaStyles.B}`) }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(group.getByRole('radio', { name: new RegExp(`^${E.qiblaStyles.A}`) })).toBeChecked()
  // the qibla mark's name in English
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-dir=q]')).toHaveAttribute('aria-label', E.points.q)
  // Zaman's ring draws no qibla: no picker («الأصلي», the other, removed on 16 December)
  await openSettings(page, 'Settings')
  await page.locator('[data-testid=home-look-zaman]').click()
  await expect(pick).toHaveCount(0)
  // and the choice is still kept for when a compass look comes back
  await page.locator('[data-testid=home-look-maghribi]').click()
  await expect(page.getByRole('radiogroup', { name: E.qiblaMark }).getByRole('radio', { name: new RegExp(`^${E.qiblaStyles.A}`) })).toBeChecked()
})

for (const width of [390, 412])
  test(`rain at ${width} px: the supplication and the next prayer both shown, apart, neither hiding the other`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 915 })
    await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00')
    await weather(page, WX.rain, '2026-11-03T08:30:00+03:00')
    await openSky(page)
    await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'rain', { timeout: 15_000 })
    const rain = page.locator('[data-testid=sky-rain-line]')
    const next = page.locator('.dt-nextline').first()
    await expect(rain).toBeVisible()
    await expect(next).toBeVisible()
    await expect(next.locator('.dt-nextline-main')).toBeVisible()
    await expect(next.locator('.dt-nextline-main')).not.toHaveText('')
    const rb = (await rain.boundingBox())!, nb = (await next.boundingBox())!
    // in the page's order: the sky, the supplication, then the next prayer, with no overlap
    expect(rb.y + rb.height).toBeLessThanOrEqual(nb.y + 0.5)
    expect(nb.y + nb.height).toBeLessThanOrEqual(width === 390 ? 844 : 915)
    // the topmost element at the next prayer's centre is the line itself
    const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.dt-nextline'), [nb.x + nb.width / 2, nb.y + nb.height / 2])
    expect(hit).toBe(true)
    expect(await page.evaluate(() => document.querySelectorAll('.dt-nextline').length)).toBe(1)
    if (SHOTS && width === 390) await page.screenshot({ path: path.join(SHOTS, 'weather-rain-next-prayer.png'), animations: 'disabled' })
    if (SHOTS && width === 412) await page.screenshot({ path: path.join(SHOTS, 'weather-rain-next-prayer-412.png'), animations: 'disabled' })
  })

test('no weather request without a saved place; and no GPS prompt on any load', async ({ page }) => {
  const hosts: string[] = []
  page.on('request', (r) => hosts.push(new URL(r.url()).host))
  await page.addInitScript(() => {
    ;(window as unknown as { __geo: number }).__geo = 0
    const g = navigator.geolocation
    if (g) {
      const count = () => void ((window as unknown as { __geo: number }).__geo += 1)
      g.getCurrentPosition = ((..._a: unknown[]) => count()) as Geolocation['getCurrentPosition']
      g.watchPosition = ((..._a: unknown[]) => (count(), 0)) as Geolocation['watchPosition']
    }
  })
  await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00', null)
  await openSky(page)
  await page.waitForTimeout(1500)
  expect(hosts.filter((h) => h.includes('open-meteo'))).toEqual([])
  await expect(page.locator('[data-dir=q]')).toHaveCount(0) // no city: the sky is Makkah's, no qibla
  await page.reload()
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(800)
  expect(await page.evaluate(() => (window as unknown as { __geo: number }).__geo)).toBe(0)
  expect(hosts.filter((h) => h.includes('open-meteo'))).toEqual([])
})

test('offline: the weather kept on the device is drawn, its temperature too, and nothing breaks', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const at = '2026-11-03T08:30:00+03:00'
  const t0 = Date.parse(at) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  // kept from an earlier hour (so a fetch is due), and the network then fails
  const kept = { lat: 24.7, lng: 46.7, fetched: Date.parse(at) - 2 * 3600_000, time, cloud: time.map(() => 92), precip: time.map(() => 0), code: time.map(() => 3), temp: time.map(() => 17) }
  await page.addInitScript((k) => localStorage.setItem('sky-weather-cache.v1', k), JSON.stringify(kept))
  await setup(page, 'maghribi', at)
  await page.route('https://api.open-meteo.com/**', (r) => r.abort('internetdisconnected'))
  await openSky(page)
  await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'cloudy')
  await expect(page.locator('[data-testid=sky-temp]')).toHaveText('١٧°')
  await context.setOffline(true)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(800)
  await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'cloudy')
  await expect(page.locator('[data-dir=q]')).toBeVisible()
  await expect(page.locator('.dt-nextline-main')).toBeVisible()
  expect(errors).toEqual([])
  await context.setOffline(false)
})

// ---- add-on 0072-add141 §1: the temperature whole on the screen, 16 px or more from each edge (Android 10 cut it)
for (const [width, height] of [[360, 640], [390, 844], [412, 915]] as const)
  for (const lang of ['ar', 'en'] as const)
    test(`the temperature at ${width} px (${lang}): its whole box on the screen, 16 px or more inside`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const at = '2026-11-03T04:00:00+03:00'
      await setup(page, 'maghribi', at, RIYADH, { lang, content: lang })
      await weather(page, WX.clear, at)
      await page.goto(`/?lang=${lang}`)
      const tp = page.locator('[data-testid=sky-temp]')
      await expect(tp).toBeVisible({ timeout: 30_000 })
      const b = (await tp.boundingBox())!
      expect(b.x, 'start edge').toBeGreaterThanOrEqual(16)
      expect(b.x + b.width, 'end edge').toBeLessThanOrEqual(width - 16)
      expect(b.y).toBeGreaterThanOrEqual(0)
      expect(b.y + b.height).toBeLessThanOrEqual(height)
      // at the reading side's start: the right in Arabic, the left in English
      if (lang === 'ar') expect(b.x).toBeGreaterThan(width / 2)
      else expect(b.x + b.width).toBeLessThan(width / 2)
    })

// ---- add-on 0072-add141 §2: on a small phone the next prayer is whole on the first screen, above the tab bar. 360×640
// and 375×667, and 360×568 (Android 10's web view on a 360×640 phone, under its status and navigation bars).
async function firstScreen(page: Page) {
  return page.evaluate(() => {
    const r = (s: string) => {
      const b = document.querySelector(s)!.getBoundingClientRect()
      return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }
    }
    const next = r('.dt-nextline'), nav = r('.v2-nav')
    // the topmost element at the card's four inner corners and centre is the card itself
    const pts = [[next.left + 24, next.top + 6], [next.right - 24, next.top + 6], [next.left + 24, next.bottom - 6], [next.right - 24, next.bottom - 6], [(next.left + next.right) / 2, (next.top + next.bottom) / 2]]
    const own = pts.every(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.dt-nextline'))
    const fit = Number(document.querySelector<HTMLElement>('.sky-fit')?.dataset.fit ?? 'NaN')
    return { next, nav, own, fit, scroll: document.querySelector('.scroll')!.scrollTop, vh: innerHeight }
  })
}
for (const [width, height] of [[360, 640], [375, 667], [360, 568]] as const)
  for (const look of LOOKS)
    for (const rain of [false, true])
      test(`first screen ${width}×${height}, ${look}${rain ? ', rain' : ''}: the next prayer whole, above the tab bar, without a scroll`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        const at = '2026-11-03T17:35:00+03:00'
        await setup(page, look, at)
        await weather(page, rain ? WX.rain : WX.clear, at)
        await openSky(page)
        await expect(page.locator('[data-testid=sky-temp]')).toBeVisible({ timeout: 15_000 })
        if (rain) await expect(page.locator('[data-testid=sky-rain-line]')).toBeVisible()
        await page.waitForTimeout(400)
        const g = await firstScreen(page)
        expect(g.scroll).toBe(0)
        expect(g.next.top, 'below the top').toBeGreaterThanOrEqual(0)
        expect(g.next.bottom, 'above the tab bar').toBeLessThanOrEqual(g.nav.top)
        expect(g.own, 'nothing over the card').toBe(true)
        // The least the sky is drawn at. In the rain on the smallest one it gives up a little more than anywhere else since
        // the next prayer's line says the current prayer too and has a second row at 360 px (add-on 0072-add271 §4).
        expect(g.fit).toBeGreaterThanOrEqual(rain && height === 568 ? 0.55 : 0.6)
        expect(g.fit).toBeLessThanOrEqual(1)
        if (rain) {
          // the hadith in the app's own Naskh (CLAUDE.md §8), not in the system's: it named a face the app does not have
          expect(await page.locator('.sky-rain-text').evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"Amiri Arabic"/)
          const rb = (await page.locator('[data-testid=sky-rain-line]').boundingBox())!
          expect(rb.y + rb.height).toBeLessThanOrEqual(g.next.top + 0.5)
        }
        if (SHOTS && look === 'maghribi') await page.screenshot({ path: path.join(SHOTS, `first-screen-${width}x${height}${rain ? '-rain' : ''}.png`), animations: 'disabled' })
      })
test('the first screen follows the page: something new above the next prayer\'s line, the sky gives up that much, and back', async ({ page }) => {
  // in the apps the line itself comes after the sky (the saved place is read from the device after the first paint):
  // a node added to the column, which the line's own size does not show
  await page.setViewportSize({ width: 360, height: 568 })
  await setup(page, 'maghribi', '2026-11-03T17:35:00+03:00')
  await openSky(page)
  let g = await firstScreen(page)
  expect(g.fit).toBeLessThan(1)
  expect(g.next.bottom).toBeLessThanOrEqual(g.nav.top)
  const f0 = g.fit
  // something more above the line: the sky gives up that much again
  await page.evaluate(() => {
    const d = document.createElement('div')
    d.id = 'more'
    d.style.cssText = 'height: 30px; flex: none'
    document.querySelector('.dt-nextline')!.before(d)
  })
  await expect.poll(async () => (await firstScreen(page)).fit).toBeLessThan(f0)
  g = await firstScreen(page)
  expect(g.next.bottom).toBeLessThanOrEqual(g.nav.top)
  await page.evaluate(() => document.getElementById('more')!.remove())
  await expect.poll(async () => (await firstScreen(page)).fit).toBe(f0)
})
test('a window that shortens after the launch (Android\'s system bars) shrinks the sky; a keyboard does not', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await setup(page, 'khalil', '2026-11-03T17:35:00+03:00')
  await openSky(page)
  expect((await firstScreen(page)).fit).toBe(1)
  await page.setViewportSize({ width: 360, height: 568 })
  await expect.poll(async () => (await firstScreen(page)).fit).toBeLessThan(1)
  const g = await firstScreen(page)
  expect(g.next.bottom).toBeLessThanOrEqual(g.nav.top)
  // typing in «اسأل»: a keyboard takes 250 px of the window, the sky stays as it is
  await page.locator('.ask-card textarea, .ask-card input').first().focus()
  await page.setViewportSize({ width: 360, height: 318 })
  await page.waitForTimeout(400)
  expect((await firstScreen(page)).fit).toBe(g.fit)
})
test('a phone where it already fits (390×844, 412×915): the sky at its full size, as approved', async ({ page }) => {
  for (const [width, height] of [[390, 844], [412, 915]] as const) {
    await page.setViewportSize({ width, height })
    await setup(page, 'maghribi', '2026-11-03T17:35:00+03:00')
    await openSky(page)
    const g = await firstScreen(page)
    expect(g.fit).toBe(1)
    await expect(page.locator('[data-testid=sky-top]')).toHaveCSS('height', '386px')
    expect(g.next.bottom).toBeLessThanOrEqual(g.nav.top)
  }
})
test('a smaller sky still answers a tap where it is drawn: the Moon’s card at its drawn place (360×540)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 540 })
  await setup(page, 'zaman', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  const g = await firstScreen(page)
  expect(g.fit).toBeLessThan(1)
  const pad = page.locator('[data-testid=sky-pad]')
  const moon = await pad.getAttribute('data-moon')
  expect(moon, 'the Moon is drawn in the window').toBeTruthy()
  const [mx, my] = moon!.split(',').map(Number)
  const b = (await pad.boundingBox())!
  // the pad's own pixels to the screen: by its drawn scale
  const k = b.width / (await pad.evaluate((e) => (e as HTMLElement).offsetWidth))
  expect(k).toBeLessThan(1)
  await page.mouse.click(b.x + mx * k, b.y + my * k)
  await expect(page.locator('[data-testid=sky-card-moon]')).toBeVisible({ timeout: 5_000 })
})

// ---- add-on 0072-add141 §4: the scroll moves still pictures. At rest no CSS clip and no CSS mask (Android 10 drew them
// again at every frame of the receding scale); the window's canvases hold its outline and the clouds their fade; the CSS
// clip comes back only while the drawing is moved (zoomed in)
for (const look of LOOKS)
  test(`${look}: at rest no CSS clip or mask; the window clipped in its canvas, the clouds faded in theirs; zoomed, the CSS clip`, async ({ page }) => {
    await setup(page, look, '2026-11-03T04:00:00+03:00')
    await weather(page, WX.rain, '2026-11-03T04:00:00+03:00')
    await openSky(page)
    await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'rain', { timeout: 15_000 })
    const css = await page.evaluate(() => {
      const st = (s: string) => getComputedStyle(document.querySelector(s)!)
      const m = (s: string) => st(s).getPropertyValue('mask-image') || st(s).getPropertyValue('-webkit-mask-image')
      return { clip: st('.sky-clip').clipPath, far: m('.sky-far'), near: m('.sky-near'), rain: m('.sky-rain') }
    })
    expect(css).toEqual({ clip: 'none', far: 'none', near: 'none', rain: 'none' })
    const alpha = await page.evaluate(() => {
      const a = (sel: string, fx: number, fy: number) => {
        const c = document.querySelector<HTMLCanvasElement>(sel)!
        return c.getContext('2d')!.getImageData(Math.floor(fx * (c.width - 1)), Math.floor(fy * (c.height - 1)), 1, 1).data[3]
      }
      // the window's square canvas: its corners are outside the outline, its centre inside; the clouds: their top row
      // and foot row are fully faded, their middle is not
      return { corner: a('.sky-win', 0.02, 0.02), centre: a('.sky-win', 0.5, 0.5), farTop: a('.sky-far', 0.5, 0), farFoot: a('.sky-far', 0.5, 1), rainTop: a('.sky-rain', 0.5, 0) }
    })
    expect(alpha.corner).toBe(0)
    expect(alpha.centre).toBeGreaterThan(200)
    expect(alpha.farTop).toBe(0)
    expect(alpha.farFoot).toBe(0)
    expect(alpha.rainTop).toBe(0)
    const pad = page.locator('[data-testid=sky-pad]')
    const pb = (await pad.boundingBox())!
    await pad.dblclick({ position: { x: pb.width / 2, y: pb.height / 2 } })
    await expect(page.locator('[data-testid=sky-reset]')).toBeVisible()
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.sky-clip')!).clipPath)).toMatch(/^polygon\(/)
    await page.locator('[data-testid=sky-reset]').click()
    await expect(page.locator('[data-testid=sky-reset]')).toHaveCount(0)
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.sky-clip')!).clipPath)).toBe('none')
  })

// the review's pictures of the qibla (SKY_SHOTS only): B and A on the Moroccan rete at night, and B on the light sky
test('v9 pictures: the qibla B and A at night, B at Fajr and by day', async ({ page }) => {
  test.skip(!SHOTS, 'pictures only')
  await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
  await openSky(page)
  for (const [v, at, name] of [['B', '2026-11-03T04:00:00+03:00', 'night'], ['A', '2026-11-03T04:00:00+03:00', 'night'], ['B', '2026-11-03T05:10:00+03:00', 'fajr'], ['B', '2026-11-03T08:30:00+03:00', 'day']] as const) {
    await page.clock.setFixedTime(new Date(at))
    await restartWith(page, { qibla: v === 'A' ? 'A' : null })
    const q = page.locator('[data-dir=q]')
    await expect(q).toHaveClass(new RegExp(`q-${v}`))
    await page.screenshot({ path: path.join(SHOTS, `qibla-${v}-${name}.png`), animations: 'disabled' })
    const b = (await q.boundingBox())!
    const x = Math.max(0, b.x + b.width / 2 - 60), y = Math.max(0, b.y + b.height / 2 - 50)
    await page.screenshot({ path: path.join(SHOTS, `qibla-${v}-${name}-crop.png`), clip: { x, y, width: Math.min(120, 390 - x), height: 100 }, scale: 'device', animations: 'disabled' })
  }
})
