import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { SKY_TEXT } from '../src/v2/home/sky/strings'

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
    const clip = { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.min(b.width, 390 - Math.max(0, b.x)), height: b.height }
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
  page.on('request', (r) => asked.push(new URL(r.url()).pathname))
  await setup(page, null, '2026-11-03T04:00:00+03:00')
  await page.goto('/?lang=ar')
  await page.locator('.day-date').waitFor()
  await page.waitForTimeout(1500)
  expect(asked.filter((p) => p.startsWith('/sky/') || /\/sky\/(SkyTop|SkyViewer|engine\/)/.test(p) || /astronomy-engine/.test(p))).toEqual([])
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
      if (look !== 'zaman') await gate('cardinals', '.sky-cardinals span', true)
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
  await expect(sc).toContainText('HYG v4.1')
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
  await expect(card).toContainText('astronomy-engine')
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'zaman-night-moon-card.png'), animations: 'disabled' })
  const r = await textContrast(page, '[data-testid=sky-card-moon] h3, [data-testid=sky-card-moon] p', false)
  for (const t of r) expect(t.strict, `moon card «${t.text}»`).toBeGreaterThanOrEqual(4.5)
  await card.getByRole('button', { name: T.close }).click()
  await expect(card).toHaveCount(0)
})
