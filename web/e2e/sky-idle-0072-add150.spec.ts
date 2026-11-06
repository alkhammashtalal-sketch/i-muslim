import { expect, test, type Page } from '@playwright/test'

// «سماء» at rest after 30 s without a touch (add-on 0072-add150 §2; web/src/v2/home/sky/idle.ts): on the page's own clock,
// the drift, the twinkle and the rain pause in place after 30 s; a touch, then a scroll, bring them back from where
// they were; reduced motion is the still scene it was. The clock's logic itself: worker/test/sky-idle-0072-add150.test.ts.
//   vite dev on 5241 (web lock 2), then:
//   BASE_URL=http://localhost:5241 npx playwright test e2e/sky-idle-0072-add150.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const AT = '2026-11-03T21:30:00+03:00'
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
/** The motions of the sky: the clouds' drift, the stars' twinkle, the rain. */
const MOVING = '.sky-far, .sky-near, .sky-twinkle, .sky-rain'

async function setup(page: Page, look = 'maghribi') {
  await page.clock.install({ time: new Date(AT) })
  await page.addInitScript(
    ([look, place]) => {
      if (sessionStorage.getItem('sky-seeded')) return
      sessionStorage.setItem('sky-seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look }))
    },
    [look, RIYADH] as const,
  )
  // nothing leaves the page but the dev server itself; it rains, so the rain's motion is there too
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  const t0 = Date.parse(AT) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  const n = (v: number) => time.map(() => v)
  await page.route('https://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, cloud_cover: n(96), precipitation: n(0.8), weather_code: n(61), temperature_2m: n(19) } }) }))
}
async function openSky(page: Page) {
  await page.goto('/?lang=ar')
  await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>('.sky-win')
    return !!c && c.width > 300
  }, null, { timeout: 30_000 })
  await expect(page.locator('[data-testid=sky-top]')).toHaveAttribute('data-weather', 'rain')
}
/** Each motion of the sky: its name, its play state and where it is in its loop (ms). */
const motions = (page: Page) =>
  page.evaluate((sel) => {
    const out: { name: string; state: string; t: number }[] = []
    for (const el of Array.from(document.querySelectorAll(sel)))
      for (const a of el.getAnimations()) out.push({ name: (a as CSSAnimation).animationName, state: a.playState, t: Number(a.currentTime ?? 0) })
    return out
  }, MOVING)

test('after 30 s without a touch the motions pause in place; a touch brings them back from there; then a scroll', async ({ page }) => {
  await setup(page)
  await openSky(page)
  const sky = page.locator('[data-testid=sky-top]')
  // moving: the clouds' two drifts, the three twinkles and the rain
  const first = await motions(page)
  expect(first.map((m) => m.name).sort()).toEqual(['sky-drift-far', 'sky-drift-near', 'sky-rain', 'sky-twinkle', 'sky-twinkle', 'sky-twinkle'])
  expect(first.every((m) => m.state === 'running')).toBe(true)
  await expect(sky).not.toHaveAttribute('data-idle', /.*/)

  // they move on real time (the page's clock below moves the app's timers, not the compositor): a second later, each
  // is further in its loop
  await page.waitForTimeout(1_000)
  const later = await motions(page)
  for (const [i, m] of later.entries()) expect(m.t - first[i].t, m.name).toBeGreaterThan(500)
  // the app's clock held still from here (it moves only by runFor), and the 30 s counted from a known moment: a sign
  // of the reader now (a scroll event, as the page's column sends)
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10)
  await page.evaluate(() => document.dispatchEvent(new Event('scroll')))
  // 29 s later: still moving
  await page.clock.runFor(29_000)
  await expect(sky).not.toHaveAttribute('data-idle', /.*/)
  expect((await motions(page)).every((m) => m.state === 'running')).toBe(true)
  // 30 s: at rest, every motion paused (not removed: the same six, held where they are)
  await page.clock.runFor(1_000)
  await expect(sky).toHaveAttribute('data-idle', '1')
  await expect.poll(async () => (await motions(page)).map((m) => m.state)).toEqual(Array(6).fill('paused'))
  // the pause settles on the next frames; then nothing moves while it rests: the same place in each loop 2 s later
  await page.waitForTimeout(300)
  const held = await motions(page)
  await page.waitForTimeout(2_000)
  expect(await motions(page)).toEqual(held)

  // a touch on the page (at the sky's corner, outside its map and its controls: nothing opens): moving again, from
  // where it stopped
  const b = (await sky.boundingBox())!
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a, button, [role=application]') ?? null, [8, b.y + b.height - 12])).toBeNull()
  await page.touchscreen.tap(8, b.y + b.height - 12)
  await expect(sky).not.toHaveAttribute('data-idle', /.*/)
  const woke = await motions(page)
  expect(woke.every((m) => m.state === 'running')).toBe(true)
  for (const [i, m] of woke.entries()) {
    // no jump: a little past where it was held, never back to the start of its loop or far ahead
    expect(m.t - held[i].t, m.name).toBeGreaterThanOrEqual(0)
    expect(m.t - held[i].t, m.name).toBeLessThan(1500)
  }
  await page.waitForTimeout(1_000)
  for (const [i, m] of (await motions(page)).entries()) expect(m.t - woke[i].t, m.name).toBeGreaterThan(500)

  // the 30 s count again from the touch; then a scroll of the page wakes it too
  await page.clock.runFor(30_000)
  await expect(sky).toHaveAttribute('data-idle', '1')
  await page.evaluate(() => {
    const sc = document.querySelector<HTMLElement>('.scroll')!
    sc.scrollTop = 40
  })
  await expect(sky).not.toHaveAttribute('data-idle', /.*/)
  expect((await motions(page)).every((m) => m.state === 'running')).toBe(true)
})

test('the app coming back to the screen wakes a resting sky', async ({ page }) => {
  await setup(page)
  await openSky(page)
  const sky = page.locator('[data-testid=sky-top]')
  await page.clock.runFor(30_000)
  await expect(sky).toHaveAttribute('data-idle', '1')
  // Capacitor's resume (the app from the background), as the native shell sends it to the document
  await page.evaluate(() => document.dispatchEvent(new Event('resume')))
  await expect(sky).not.toHaveAttribute('data-idle', /.*/)
  await page.clock.runFor(30_000)
  await expect(sky).toHaveAttribute('data-idle', '1')
  // the page shown again
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(sky).not.toHaveAttribute('data-idle', /.*/)
})

test('reduced motion: the still scene it was, before and after the 30 s', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setup(page)
  await openSky(page)
  await expect(page.locator('[data-testid=sky-top]')).toHaveClass(/is-still/)
  expect(await motions(page)).toEqual([])
  await page.clock.runFor(30_000)
  expect(await motions(page)).toEqual([])
})
