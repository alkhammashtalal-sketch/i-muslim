import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { SKY_TEXT } from '../src/v2/home/sky/strings'
import RAIN from '../../data/sky-rain.json' with { type: 'json' }

// «سماء» options of «مظهر يومك» (relay/w1/0072-talal-sky-options.md): the picker in the settings and its keeping; the
// default «الأصلي» loading nothing of the sky; each instrument at night and at 08:30 on a fixed clock; the still scene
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
async function setup(page: Page, look: string | null, at: string, place: object | null = RIYADH) {
  await page.clock.setFixedTime(new Date(at))
  await page.addInitScript(
    ([look, place]) => {
      // once per test: a reload keeps what the page itself saved
      if (sessionStorage.getItem('sky-seeded')) return
      sessionStorage.setItem('sky-seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      else localStorage.removeItem('muslim.place.v1')
      const s: Record<string, unknown> = { lang: 'ar', content: 'ar', fontSize: 'md', simple: false }
      if (look) s.look = look
      localStorage.setItem('imuslim.settings.v1', JSON.stringify(s))
    },
    [look, place] as const,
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

test('«مظهر يومك»: «الأصلي» first and chosen by default; a choice shows the sky and is kept; «الأصلي» takes it away', async ({ page }) => {
  await setup(page, null, '2026-11-03T04:00:00+03:00')
  await page.goto('/?lang=ar')
  await page.locator('.day-date').waitFor()
  await expect(page.locator('[data-testid=sky-top]')).toHaveCount(0)
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const group = page.locator('[data-testid=home-look-settings]')
  await expect(group.getByRole('heading', { name: T.section })).toBeVisible()
  const radios = group.getByRole('radio')
  await expect(radios).toHaveCount(4)
  await expect(radios.nth(0)).toHaveAccessibleName(new RegExp(T.names.original))
  await expect(group.locator('[data-testid=home-look-original]')).toHaveAttribute('aria-checked', 'true')
  for (const id of LOOKS) await expect(group.locator(`[data-testid=home-look-${id}] img`)).toHaveAttribute('src', `/sky/thumb-${id}.webp`)
  if (SHOTS) await group.screenshot({ path: path.join(SHOTS, 'settings-picker.png') })
  await group.locator('[data-testid=home-look-maghribi]').click()
  await expect(group.locator('[data-testid=home-look-maghribi]')).toHaveAttribute('aria-checked', 'true')
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!).look).toBe('maghribi')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid=sky-top]')).toBeVisible()
  await page.reload()
  await expect(page.locator('[data-testid=sky-top]')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  await page.locator('[data-testid=home-look-original]').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid=sky-top]')).toHaveCount(0)
  // «الأصلي» is not written: the stored settings are as a user who never chose
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.settings.v1')))!)).not.toHaveProperty('look')
})

test('the default path loads nothing of the sky: no /sky/ file, no sky chunk, no data-look', async ({ page }) => {
  const asked: string[] = []
  const hosts: string[] = []
  page.on('request', (r) => (asked.push(new URL(r.url()).pathname), hosts.push(new URL(r.url()).host)))
  await setup(page, null, '2026-11-03T04:00:00+03:00')
  await page.goto('/?lang=ar')
  await page.locator('.day-date').waitFor()
  await page.waitForTimeout(1500)
  expect(asked.filter((p) => p.startsWith('/sky/') || /\/sky\/(SkyTop|SkyViewer|engine\/)/.test(p) || /astronomy-engine/.test(p))).toEqual([])
  expect(hosts.filter((h) => h.includes('open-meteo'))).toEqual([])
  expect(await page.evaluate(() => document.documentElement.dataset.look ?? null)).toBeNull()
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
        await expect(page.locator('[data-dir=q]')).toHaveAttribute('aria-label', 'القبلة')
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
    await expect(tp).toHaveAttribute('aria-label', `الحرارة الآن ${new Intl.NumberFormat('ar-SA').format(w.temp)}°`)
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
  await expect(page.getByRole('button', { name: 'استخدم موقعي' })).toBeVisible()
}

test('automatic place (GPS, the app’s own flow, granted): the sky and its weather follow it, rounded to 0.1°', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 24.71361, longitude: 46.67532 })
  await setup(page, 'maghribi', '2026-11-03T08:30:00+03:00', null)
  await weather(page, WX.partly, '2026-11-03T08:30:00+03:00')
  await openPlaceSheet(page)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'location-sheet.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'استخدم موقعي' }).click()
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
  await page.getByRole('button', { name: 'استخدم موقعي' }).click()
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

test('the qibla mark, two styles (A the cube at the end of its line, B the seal on the rim): named «القبلة», no word on screen', async ({ page }) => {
  for (const v of ['A', 'B'] as const) {
    await page.addInitScript((v) => localStorage.setItem('sky-qibla-variant.v1', v), v)
    await setup(page, 'maghribi', '2026-11-03T04:00:00+03:00')
    await openSky(page)
    const q = page.locator('[data-dir=q]')
    await expect(q).toHaveAttribute('aria-label', 'القبلة')
    await expect(q).toHaveClass(new RegExp(`q-${v}`))
    expect(await q.innerText()).toBe('')
    expect(await markContrast(page, '[data-dir=q]')).toBeGreaterThanOrEqual(3)
    if (SHOTS) {
      await page.screenshot({ path: path.join(SHOTS, `qibla-${v}.png`), animations: 'disabled' })
      const b = (await q.boundingBox())!
      await page.screenshot({ path: path.join(SHOTS, `qibla-${v}-closeup.png`), clip: { x: Math.max(0, b.x - 50), y: b.y - 40, width: Math.min(140, 390 - Math.max(0, b.x - 50)), height: 110 }, scale: 'device', animations: 'disabled' })
    }
    await page.evaluate(() => sessionStorage.clear())
  }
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
