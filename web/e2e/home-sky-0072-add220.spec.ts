import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { SKY_TEXT } from '../src/v2/home/sky/strings'

// «السماء» at the top of the home (add-ons 0072-add220 §4, add223, add226 §1): every state on a fixed clock, with its
// screenshot; the gates of add220 §6 and add223 §3 measured on them: the contrast of each line of the date block over
// the sky behind it (relay/w1/home-design/tools/audit2.py's measure: the text made transparent, the background's 90th
// percentile of luminance under each line for the white ink, its 10th for the dark ink; 4.5:1 small, 3:1 large), the
// buttons at least 44 × 44, no clipped line, a still frame with reduced motion, the glass stopped off screen.
//   vite dev, or the native build (npm run build:native, then vite preview: its CSP is kept, bypassCSP false), then:
//   BASE_URL=http://127.0.0.1:<port> [SKY_SHOTS=<dir>] npx playwright test e2e/home-sky-0072-add220.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: false })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SHOTS = process.env.SKY_SHOTS ?? ''
const T = SKY_TEXT.ar
const DAY = '2026-11-20'
/** Riyadh on 20 November 2026: Fajr 04:51, sunrise 06:12, Dhuhr 11:39, Asr 14:44, Maghrib 17:05, Isha 18:35. */
const AT = { fajr: `${DAY}T05:20:00+03:00`, day: `${DAY}T10:00:00+03:00`, asr: `${DAY}T15:30:00+03:00`, maghrib: `${DAY}T17:06:00+03:00`, night: `${DAY}T21:30:00+03:00` }
type Wx = { cloud: number; precip: number; code: number; temp: number }
const WX: Record<string, Wx> = {
  clear: { cloud: 5, precip: 0, code: 0, temp: 27 },
  partly: { cloud: 40, precip: 0, code: 2, temp: 25 },
  cloudy: { cloud: 92, precip: 0, code: 3, temp: 22 },
  rain: { cloud: 96, precip: 0.8, code: 61, temp: 19 },
  thunder: { cloud: 98, precip: 2.4, code: 95, temp: 18 },
  fog: { cloud: 100, precip: 0, code: 45, temp: 16 },
}

async function setup(page: Page, o: { at: string; wx?: Wx | 'after'; dust?: number; place?: object | null; look?: string; lang?: string; history?: string[] }) {
  await page.clock.setFixedTime(new Date(o.at))
  const t0 = Date.parse(o.at) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  await page.route('https://api.open-meteo.com/**', (r) => {
    if (!o.wx) return r.abort()
    const now = Date.parse(o.at)
    const at = (i: number) => Date.parse(time[i] + ':00Z')
    const w = o.wx === 'after' ? WX.partly : o.wx
    // after the rain: rain in the two hours before this one
    const rainy = (i: number) => o.wx === 'after' && at(i) < now - 30 * 60_000 && at(i) > now - 3 * 3600_000
    const col = (k: keyof Wx) => time.map((_, i) => (rainy(i) ? WX.rain[k] : w[k]))
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, cloud_cover: col('cloud'), precipitation: col('precip'), weather_code: col('code'), temperature_2m: col('temp') } }) })
  })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|api\.open-meteo\.com)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  // the dust look (add229 §1.1): Open-Meteo's air quality (CAMS dust near the surface, µg/m³); registered last, so it
  // answers before the abort above; with no `dust` it fails as before, and the sky is not dusty
  await page.route('https://air-quality-api.open-meteo.com/**', (r) =>
    o.dust == null ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, dust: time.map(() => o.dust) } }) }),
  )
  const place = o.place === undefined ? RIYADH : o.place
  await page.addInitScript(
    ([place, look, lang, history]) => {
      if (sessionStorage.getItem('seeded')) return
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      else localStorage.removeItem('muslim.place.v1')
      const s: Record<string, unknown> = { lang, content: lang, fontSize: 'md', simple: false }
      // «السماء», the default this spec was written for (add220 §4); the default is «السماء في المحراب» since add255 §2
      s.look = look ?? 'sky'
      if (history) s.lookHistory = history
      localStorage.setItem('imuslim.settings.v1', JSON.stringify(s))
    },
    [place, o.look ?? null, o.lang ?? 'ar', o.history ?? null] as const,
  )
}
async function open(page: Page, lang = 'ar', drawn = true) {
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=sky-full]').waitFor({ timeout: 30_000 })
  if (drawn)
    await page.waitForFunction(() => {
      const c = document.querySelector<HTMLCanvasElement>('.sf-base')
      return !!c && c.width > 200 && !document.querySelector('.sf-wait')
    }, null, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
}
const shot = async (page: Page, name: string, full = false) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled', fullPage: false, clip: full ? undefined : { x: 0, y: 0, width: page.viewportSize()!.width, height: Math.min(page.viewportSize()!.height, 760) } })
}

/** audit2.py's measure in the page: each line's box, the background under it with the text transparent, its contrast. */
async function contrast(page: Page) {
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.sf-date > p, .sf-date > a, .sf-date > button')].map((e) => {
      const r = e.getBoundingClientRect()
      const cs = getComputedStyle(e)
      // the pill and the chip carry their own background: measured against it, so their own colour counts
      return { t: (e.textContent ?? '').trim().slice(0, 30), x: r.left, y: r.top, w: r.width, h: r.height, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight), color: cs.color, own: e.matches('.sf-pill, .sf-offline') }
    }),
  )
  // the text made transparent by a constructed style sheet (CSSOM): the native build's CSP (style-src 'self', no
  // 'unsafe-inline') refuses the <style> element page.addStyleTag writes, and it is never loosened for a test; a sheet
  // made in script is no inline style, so the same measure runs on the web and the native build
  await page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  }, '.sf-date, .sf-date * { color: transparent !important; text-shadow: none !important; } .sf-date svg { visibility: hidden }')
  await page.waitForTimeout(150)
  const png = (await page.screenshot({ animations: 'disabled', scale: 'css' })).toString('base64')
  const rows = await page.evaluate(
    async ([src, boxes]) => {
      const im = await new Promise<HTMLImageElement>((ok, ko) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, onerror: ko, src }))
      const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
      const g = c.getContext('2d')!
      g.drawImage(im, 0, 0)
      const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const L = (r: number, gg: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
      return boxes.map((o) => {
        const d = g.getImageData(Math.max(0, Math.round(o.x)), Math.max(0, Math.round(o.y)), Math.max(1, Math.round(o.w)), Math.max(1, Math.round(o.h))).data
        const ls: number[] = []
        for (let i = 0; i < d.length; i += 4) ls.push(L(d[i], d[i + 1], d[i + 2]))
        ls.sort((a, b) => a - b)
        const m = o.color.match(/\d+(\.\d+)?/g)!.map(Number)
        const Lt = L(m[0], m[1], m[2])
        const light = Lt > 0.5
        // the worst pixel near the text's own colour: the brightest tenth behind white, the darkest behind dark
        const Lb = light ? ls[Math.floor(ls.length * 0.9)] : ls[Math.floor(ls.length * 0.1)]
        const avg = ls.reduce((a, b) => a + b, 0) / ls.length
        const cr = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        const large = o.fs >= 24 || (o.fs >= 18.66 && o.fw >= 700)
        return { t: o.t, fs: o.fs, worst: Math.round(cr(Lt, Lb) * 100) / 100, avg: Math.round(cr(Lt, avg) * 100) / 100, need: large ? 3 : 4.5 }
      })
    },
    [`data:image/png;base64,${png}`, boxes] as const,
  )
  return rows
}
const results: Record<string, unknown> = {}
test.afterAll(() => {
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'contrast.json'), JSON.stringify(results, null, 1))
})

// the six times of the gates (add220 §6) and the eight weathers (add223)
const CASES: [string, keyof typeof AT, Wx | 'after'][] = [
  ['fajr', 'fajr', WX.clear],
  ['day', 'day', WX.partly],
  ['asr', 'asr', WX.clear],
  ['maghrib', 'maghrib', WX.clear],
  ['night', 'night', WX.clear],
  ['rain', 'day', WX.rain],
  ['day-clear', 'day', WX.clear],
  ['day-cloudy', 'day', WX.cloudy],
  ['day-thunder', 'day', WX.thunder],
  ['day-fog', 'day', WX.fog],
  ['day-after', 'day', 'after'],
  ['night-rain', 'night', WX.rain],
]
// the dust look (add229 §1.1, Talal 21 November 00:03): 600 µg/m³ near the surface, over a clear sky and over a few
// clouds, at the day, the afternoon, Maghrib and night; the dark ink by day (DARK_INK), at 4.5:1 for the small text
const DUST: [string, keyof typeof AT, Wx][] = [
  ['day-dust', 'day', WX.clear],
  ['day-dust-partly', 'day', WX.partly],
  ['asr-dust', 'asr', WX.clear],
  ['fajr-dust', 'fajr', WX.clear],
  ['maghrib-dust', 'maghrib', WX.clear],
  ['night-dust', 'night', WX.clear],
]
for (const [name, at, wx] of DUST)
  test(`«السماء» ${name}: the dust look drawn, the date block at its contrast`, async ({ page }) => {
    await setup(page, { at: AT[at], wx, dust: 600 })
    await open(page)
    await expect(page.locator('[data-testid=sky-weather-line]')).toBeVisible({ timeout: 15_000 })
    await expect(page.locator('[data-testid=sky-full]')).toHaveAttribute('data-weather', 'dust', { timeout: 15_000 })
    await page.waitForTimeout(400)
    await shot(page, `sky-${name}`)
    const rows = await contrast(page)
    results[name] = rows
    for (const r of rows) expect(r.worst, `${name}: «${r.t}» ${r.worst} < ${r.need}`).toBeGreaterThanOrEqual(r.need)
  })
for (const [name, at, wx] of CASES)
  test(`«السماء» ${name}: drawn, the date block over the veil, every line at its contrast`, async ({ page }) => {
    await setup(page, { at: AT[at], wx })
    await open(page)
    await expect(page.locator('[data-testid=sky-weather-line]')).toBeVisible({ timeout: 15_000 })
    const weather = await page.locator('[data-testid=sky-full]').getAttribute('data-weather')
    const want = wx === 'after' ? 'after' : wx === WX.thunder ? 'thunder' : wx === WX.fog ? 'fog' : wx === WX.rain ? 'rain' : wx === WX.cloudy ? 'cloudy' : wx === WX.clear ? 'clear' : 'partly'
    expect(weather).toBe(want)
    if (want === 'rain' || want === 'thunder') await expect(page.locator('[data-testid=sky-rain-line]')).toBeVisible()
    if (want === 'after') await expect(page.locator('[data-testid=sky-after-rain-line]')).toBeVisible()
    await shot(page, `sky-${name}`)
    const rows = await contrast(page)
    results[name] = rows
    for (const r of rows) expect(r.worst, `${name}: «${r.t}» ${r.worst} < ${r.need}`).toBeGreaterThanOrEqual(r.need)
  })

test('night: stars and the Moon to tap with their cards; the qibla on the horizon with its label', async ({ page }) => {
  await setup(page, { at: AT.night, wx: WX.clear })
  await open(page)
  await expect(page.locator('[data-testid=sky-qibla]')).toContainText(T.qiblaLabel)
  const moon = page.locator('[data-testid=sky-moon]')
  if (await moon.count()) {
    await moon.click()
    await expect(page.locator('[data-testid=sky-card-moon]')).toBeVisible()
    await shot(page, 'sky-night-moon')
    await page.keyboard.press('Escape')
    await expect(page.locator('.sky-card')).toHaveCount(0)
  }
  // a star: the brightest drawn, tapped where it is
  const pad = page.locator('[data-testid=sky-pad]')
  const b = (await page.locator('[data-testid=sky-full]').boundingBox())!
  // a bright star where nothing else is pressed (not under the pill or a line of the date)
  const free = await page.evaluate(
    ([list, top]) =>
      list
        .split(' ')
        .filter(Boolean)
        .map((p) => p.split(',').map(Number))
        .find(([x, y]) => document.elementFromPoint(x, top + y)?.classList.contains('sf-pad')) ?? null,
    [(await pad.getAttribute('data-stars')) ?? '', b.y] as const,
  )
  expect(free, "a bright star free of the date block").not.toBeNull()
  if (free) {
    await page.mouse.click(free[0], b.y + free[1])
    await expect(page.locator('[data-testid=sky-card-star]')).toBeVisible()
    await shot(page, 'sky-night-star')
  }
})

test('the night page (add223 NightHome): the page itself turns night, «يومك» and «رتّب» gold, the cards keep their paper', async ({ page }) => {
  await setup(page, { at: AT.night, wx: WX.clear })
  await open(page)
  await expect(page.locator('html')).toHaveAttribute('data-look-night', '')
  const bg = await page.locator('.column').evaluate((e) => getComputedStyle(e).backgroundImage)
  expect(bg).toContain('rgb(10, 16, 32)')
  expect(bg).toContain('rgb(15, 28, 60)')
  const h = page.locator('.sc-head h2')
  if (await h.count()) await expect(h).toHaveCSS('color', 'rgb(226, 194, 124)')
  await shot(page, 'sky-night-page', true)
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, 700))
  await page.waitForTimeout(300)
  await shot(page, 'sky-night-page-scrolled', true)
})

test('Maghrib: the Sun half under the horizon and the pill «حان وقت صلاة المغرب»', async ({ page }) => {
  await setup(page, { at: AT.maghrib, wx: WX.clear })
  await open(page)
  await expect(page.locator('[data-testid=sky-maghrib-pill]')).toContainText('حان وقت صلاة المغرب')
})

test('no city: the sky for Makkah, the line and «حدّد مدينتك لمواقيت الصلاة», no weather line', async ({ page }) => {
  await setup(page, { at: AT.day, place: null })
  await open(page)
  await expect(page.locator('.sf-standin')).toHaveText(T.standIn)
  await expect(page.locator('[data-testid=sky-set-city]')).toBeVisible()
  await expect(page.locator('[data-testid=sky-weather-line]')).toHaveCount(0)
  await shot(page, 'sky-nocity')
  const rows = await contrast(page)
  results.nocity = rows
  for (const r of rows) expect(r.worst, `nocity: «${r.t}» ${r.worst} < ${r.need}`).toBeGreaterThanOrEqual(r.need)
})

test('offline: the chip', async ({ page, context }) => {
  await setup(page, { at: AT.day, wx: WX.partly })
  await open(page)
  await context.setOffline(true)
  await expect(page.locator('[data-testid=sky-offline]')).toHaveText(T.offline)
  await shot(page, 'sky-offline')
  await context.setOffline(false)
  await expect(page.locator('[data-testid=sky-offline]')).toHaveCount(0)
})

test('English: the page mirrored, the app’s own strings', async ({ page }) => {
  await setup(page, { at: AT.day, wx: WX.clear, lang: 'en' })
  await open(page, 'en')
  await expect(page.locator('[data-testid=sky-full]')).toHaveAttribute('dir', 'ltr')
  await expect(page.locator('[data-testid=sky-weather-line]')).toContainText('Clear')
  await shot(page, 'sky-english')
  results.english = await contrast(page)
  for (const r of results.english as Awaited<ReturnType<typeof contrast>>) expect(r.worst, `english: «${r.t}» ${r.worst} < ${r.need}`).toBeGreaterThanOrEqual(r.need)
})

// «السماء المرسومة» removed by Talal's word of 16 December (talal-1216-review.md §3): a reader who kept it opens on the
// default, and its sky is not drawn (worker/test/looks-retired-talal1216.test.ts holds the rest)
test('a kept «السماء المرسومة» opens on the default, silently', async ({ page }) => {
  await setup(page, { at: AT.day, wx: WX.clear, look: 'drawn', history: ['original', 'sky'] })
  await page.goto('/?lang=ar')
  await expect(page.getByTestId('mihrab-settings')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-testid=sky-full]')).toHaveCount(0)
  await expect(page.locator('.sfd-sun')).toHaveCount(0)
  await page.getByTestId('mihrab-settings').click()
  await expect(page.locator('[data-testid=look-prev]')).toContainText('السماء')
  await expect(page.locator('[data-testid=look-prev]')).not.toContainText('الأصلي')
})

test('reduced motion: a still frame (nothing animates, no glass, no flash)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setup(page, { at: AT.day, wx: WX.thunder })
  await open(page)
  await expect(page.locator('[data-testid=sky-full]')).toHaveAttribute('data-still', '1')
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && (a.effect as KeyframeEffect | null)?.target instanceof Element && ((a.effect as KeyframeEffect).target as Element).closest('.sf-back')).length)
  expect(running).toBe(0)
  await expect(page.locator('.sf-glass.is-on')).toHaveCount(0)
})

test('rain: the glass and the streaks run on screen and stop off screen', async ({ page }) => {
  await setup(page, { at: AT.day, wx: WX.rain })
  await open(page)
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest?.('.sf-back')).length)
  await expect.poll(running).toBeGreaterThan(0)
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, 2400))
  await expect(page.locator('[data-testid=sky-full-back]')).toHaveClass(/is-paused/)
  await expect.poll(running).toBe(0)
})

test('the buttons of the top are 44 × 44 at least', async ({ page }) => {
  await setup(page, { at: AT.day, place: null })
  await open(page)
  for (const sel of ['[data-testid=sky-set-city]', '.topbar.v2 .v2-lang-pill', '.topbar.v2 .v2-icon-btn']) {
    const b = (await page.locator(sel).first().boundingBox())!
    expect(b.width, sel).toBeGreaterThanOrEqual(44)
    expect(b.height, sel).toBeGreaterThanOrEqual(44)
  }
})

test('«مظهر يومك»: ten looks, «الشكل السابق» with «ارجع إليه», and the toast with «تراجع» (8 s, a status)', async ({ page }) => {
  await setup(page, { at: AT.day, wx: WX.clear, look: 'viewer', history: ['sky', 'khalil'] })
  await open(page, 'ar', false)
  await page.locator('.topbar.v2 .v2-icon-btn').last().click()
  const sheet = page.locator('[data-testid=home-look-settings]')
  await sheet.scrollIntoViewIfNeeded()
  // the five of add255 first (web/src/v2/home/sky/look.ts HOME_LOOKS), then the earlier five; four removed and six
  // renamed by Talal's word of 16 December (talal-1216-review.md §3)
  await expect(sheet.locator('[role=radio]')).toHaveCount(10)
  expect(await sheet.locator('.v2-look-name').allTextContents()).toEqual(['الافتراضي', 'المخطوطة المذهّبة', 'السماء الممتدّة', 'مسار الشمس', 'مسار الشمس بألوانها', 'السماء', 'عنكبوت خليل', 'حلقة محمد زمان', 'العنكبوت المغربي', 'النجوم'])
  await expect(page.locator('[data-testid=look-prev]')).toContainText('السماء')
  await expect(page.locator('[data-testid=look-prev]')).toContainText('وقبله: عنكبوت خليل')
  const back = (await page.locator('[data-testid=look-back]').boundingBox())!
  expect(back.height).toBeGreaterThanOrEqual(44)
  expect((await page.locator('[data-testid=look-back-2]').boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await shot(page, 'looks-sheet', true)
  await page.locator('[data-testid=look-back]').click()
  const toast = page.locator('[data-testid=look-toast]')
  await expect(toast.locator('[role=status]')).toHaveText('تغيّر المظهر إلى «السماء»')
  expect((await page.locator('[data-testid=look-toast-undo]').boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await shot(page, 'looks-toast', true)
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}'))
  await expect.poll(async () => (await stored()).lookHistory).toEqual(['viewer', 'khalil'])
  await page.locator('[data-testid=look-toast-undo]').click()
  await expect.poll(async () => (await stored()).look).toBe('viewer')
  await expect.poll(async () => (await stored()).lookHistory).toEqual(['sky', 'khalil'])
  await expect(toast).toHaveCount(0)
})

test('loading: the skeleton while the sky’s files come', async ({ page }) => {
  await setup(page, { at: AT.day, wx: WX.clear })
  // the sky's own module held back: vite dev's source file, or the build's chunk (assets/SkyFull-<hash>.js)
  await page.route(/\/(?:v2\/home\/sky\/full\/SkyFull\.tsx|assets\/SkyFull-[\w-]+\.js)(?:\?|$)/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 1500))
    return r.continue()
  })
  await page.goto('/?lang=ar')
  await expect(page.locator('[data-testid=sky-skeleton]')).toBeVisible({ timeout: 15_000 })
  await shot(page, 'sky-loading')
})

for (const [lang, size] of [['ar', 'md'], ['ar', 'lg'], ['en', 'lg'], ['ml', 'lg'], ['de', 'lg'], ['ta', 'lg']] as const)
  test(`no clipped line: ${lang} at ${size}`, async ({ page }) => {
    await setup(page, { at: AT.maghrib, wx: WX.thunder, lang })
    await page.addInitScript((size) => {
      const s = JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ ...s, fontSize: size }))
    }, size)
    await open(page, lang)
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.sf-date > *')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1).map((e) => e.textContent),
    )
    expect(bad).toEqual([])
    await shot(page, `sky-text-${lang}-${size}`)
  })
