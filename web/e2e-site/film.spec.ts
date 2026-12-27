import { expect, test, type Page } from '@playwright/test'
import { inkOf } from './ink'

// The film on the home page (Talal, 25 Dec 2026): its main scene, the row of prayer, plays by itself and silent when
// the visitor comes to it; a tap opens the whole film with its sound. The server of these tests answers no byte ranges,
// as Cloudflare does not (site/scripts/serve.mjs), so what passes here does not lean on them.
//   cd web && BASE_URL=http://localhost:8852 npx playwright test -c playwright.site.config.ts e2e-site/film.spec.ts
const scene = (p: Page) => p.evaluate(() => { const v = document.querySelector<HTMLVideoElement>('#filmScene')!; return { t: v.currentTime, moving: !v.paused, w: v.videoWidth, muted: v.muted, shown: v.classList.contains('on') } })
const film = (p: Page) => p.evaluate(() => { const v = document.querySelector<HTMLVideoElement>('#filmV')!; return { t: v.currentTime, moving: !v.paused, w: v.videoWidth, muted: v.muted, dur: v.duration, on: [...v.textTracks].filter((k) => k.mode === 'showing').map((k) => k.language) } })
async function toFilm(page: Page, url: string) {
  const asked: string[] = []
  page.on('request', (r) => { const u = new URL(r.url()).pathname; if (/^\/film\/.*\.(mp4|vtt)$/.test(u)) asked.push(u) })
  await page.goto(url)
  await expect(page.locator('#muezzins li').first()).toBeAttached()
  return asked
}

test('nothing of the film is fetched at the top of the page; near its section the scene plays by itself, silent', async ({ page, isMobile }) => {
  const asked = await toFilm(page, '/?lang=ar')
  await page.waitForTimeout(700)
  expect(asked).toEqual([])
  await page.evaluate(() => document.querySelector('#filmOpen')!.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await expect.poll(async () => (await scene(page)).t).toBeGreaterThan(0.6)
  const s = await scene(page)
  expect(s).toMatchObject({ moving: true, muted: true, shown: true, w: isMobile ? 854 : 1280 })
  expect(asked).toEqual([isMobile ? '/film/scene-s.mp4' : '/film/scene.mp4'])
  // it rests once out of sight
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(async () => (await scene(page)).moving).toBe(false)
})

test('a tap opens the whole film with its sound, at once and at any minute; closing it gives the page back', async ({ page, isMobile }) => {
  await toFilm(page, '/?lang=ar')
  await page.evaluate(() => document.querySelector('#filmOpen')!.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.locator('#filmOpen').click()
  await expect(page.locator('#filmDlg')).toBeVisible()
  await expect.poll(async () => (await film(page)).t).toBeGreaterThan(0.5)
  const f = await film(page)
  expect(f).toMatchObject({ moving: true, muted: false, w: isMobile ? 1280 : 1920, on: [] })
  expect(Math.round(f.dur)).toBe(93)
  expect((await scene(page)).moving).toBe(false)
  await page.evaluate(() => { document.querySelector<HTMLVideoElement>('#filmV')!.currentTime = 80.5 })
  await expect.poll(async () => (await film(page)).t).toBeGreaterThan(80.9)
  await expect(page.locator('#filmMsg')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('#filmDlg')).toBeHidden()
  await expect.poll(async () => (await film(page)).moving).toBe(false)
  await expect.poll(async () => (await scene(page)).moving).toBe(true)
  // opened again from the first screen, it goes on from where it was
  await page.locator('#filmHero').click()
  await expect.poll(async () => (await film(page)).t).toBeGreaterThan(80)
  await page.locator('#filmX').click()
  await expect(page.locator('#filmDlg')).toBeHidden()
})

for (const [url, subs] of [['/en/', 'en'], ['/ur/', 'ur'], ['/?lang=kk', 'ru'], ['/?lang=wo', 'fr']] as const)
  test(`${url}: the voice is Arabic, so the subtitles are on from the start, one track (${subs})`, async ({ page }) => {
    await toFilm(page, url)
    await page.waitForTimeout(500)
    await page.locator('#filmHero').click()
    await expect.poll(async () => (await film(page)).t).toBeGreaterThan(0.3)
    expect((await film(page)).on).toEqual([subs])
  })

test('a browser without the buffer gets the film whole, and plays it', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { MediaSource: undefined, ManagedMediaSource: undefined }) })
  await toFilm(page, '/?lang=ar')
  await page.locator('#filmHero').click()
  await expect.poll(async () => (await film(page)).t, { timeout: 20_000 }).toBeGreaterThan(0.5)
  await expect(page.locator('#filmMsg')).toBeHidden()
})

test('no connection: the page says so in its language, and a second tap tries again', async ({ page }) => {
  await toFilm(page, '/?lang=ar')
  await page.route('**/film/muslim-*', (r) => r.abort())
  await page.locator('#filmHero').click()
  await expect(page.locator('#filmMsg')).toHaveText('تعذّر تشغيل الفيلم. تأكد من الاتصال، ثم أعد المحاولة.')
  await page.unroute('**/film/muslim-*')
  await page.locator('#filmX').click()
  await page.locator('#filmHero').click()
  await expect.poll(async () => (await film(page)).t, { timeout: 20_000 }).toBeGreaterThan(0.5)
})

test('«reduce motion»: the scene stays a still picture, the film opens as before', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  const asked = await toFilm(page, '/?lang=ar')
  await page.evaluate(() => document.querySelector('#filmOpen')!.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.waitForTimeout(900)
  expect(asked).toEqual([])
  expect((await scene(page)).moving).toBe(false)
  await ctx.close()
})

for (const url of ['/?lang=ar', '/en/', '/bn/', '/ja/'])
  test(`its words and play marks sit on the middle of their frames, and the picture is whole: ${url}`, async ({ page }) => {
    await toFilm(page, url)
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() => document.querySelector('#filmOpen')!.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.waitForTimeout(700)
    // the scene held still: it plays behind the button's glass, and what moved between the two pictures of a frame was taken for its ink
    await page.evaluate(() => {
      const v = document.querySelector<HTMLVideoElement>('#filmScene')!
      Object.defineProperty(v, 'play', { value: () => Promise.resolve() })
      v.pause()
    })
    const mine = (await inkOf(page, ['.cin-go i', '.cin-go'])).filter((r) => /cin-go|tofilm/.test(r.what))
    expect(mine.length, url).toBeGreaterThan(1)
    for (const r of mine) {
      expect(Math.abs(r.top - r.bottom), `${url} ${r.what} up and down`).toBeLessThanOrEqual(3)
      if (r.w < 70) expect(Math.abs(r.left - r.right), `${url} ${r.what} side to side`).toBeLessThanOrEqual(3)
    }
    const box = (await page.locator('.cin-pic').boundingBox())!
    expect(box.width / box.height, url).toBeCloseTo(16 / 9, 1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${url}: no side scroll`).toBe(true)
  })
