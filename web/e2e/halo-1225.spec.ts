import { expect, test, webkit, type Page } from '@playwright/test'

// The prayers' names on the home's path are read at every hour, in both engines (CLAUDE.md §8, AA for every text; the council's
// second round, item 4). Over the pale horizon of dawn and dusk they take a deep halo; WebKit, the iPhone's engine, drew the
// shadow of a word in an SVG a third as wide and only the last of its shades, so «العشاء» stood over the dusk at 1.5 to 1 on
// the iPhone's pictures of 25 December 2026 (Hero.tsx: there the halo is a filter's now).
// Measured on the page as drawn: a name's own colour against the pixels 0.6 to 1.1 points off its letters.
// On the dev server; the WebKit half on the Mac.
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'الرياض', country: 'SA' }
const HOURS = [['fajr', '05:30'], ['noon', '10:00'], ['maghrib', '17:20'], ['dusk', '19:30'], ['night', '21:00']] as const
/** Each name's contrast with what stands round its letters: the middle pixel's, and the tenth's from the lowest. */
type Edge = { k: string; mid: number; low: number }

async function edges(page: Page): Promise<Edge[]> {
  const names = await page.locator('[data-testid=mihrab-sunpath] [data-label]').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      return { k: e.getAttribute('data-label')!, fill: e.getAttribute('fill')!, clip: { x: r.x - 4, y: r.y - 2, width: r.width + 8, height: r.height + 4 } }
    }),
  )
  const out: Edge[] = []
  for (const n of names) {
    const png = (await page.screenshot({ clip: n.clip, animations: 'disabled' })).toString('base64')
    const e = await page.evaluate(
      async ({ png, fill, wide }) => {
        const img = new Image()
        img.src = `data:image/png;base64,${png}`
        await img.decode()
        const [w, h] = [img.naturalWidth, img.naturalHeight]
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, w, h).data
        const hex = fill.length === 4 ? fill.replace(/[\da-f]/gi, '$&$&') : fill
        const own = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
        const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
        const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
        const mine = lum(own[0], own[1], own[2])
        const px = w / wide
        const letter = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && Math.hypot(d[(y * w + x) * 4] - own[0], d[(y * w + x) * 4 + 1] - own[1], d[(y * w + x) * 4 + 2] - own[2]) < 30
        const far = Math.round(1.1 * px)
        const near = Math.round(0.6 * px)
        const all: number[] = []
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let off = 99
            for (let j = -far; j <= far; j++) for (let i = -far; i <= far; i++) if (letter(x + i, y + j)) off = Math.min(off, Math.hypot(i, j))
            if (off < near || off > far) continue
            const o = (y * w + x) * 4
            const l = lum(d[o], d[o + 1], d[o + 2])
            all.push((Math.max(l, mine) + 0.05) / (Math.min(l, mine) + 0.05))
          }
        all.sort((a, b) => a - b)
        return { mid: all[all.length >> 1] ?? 0, low: all[Math.floor(all.length / 10)] ?? 0 }
      },
      { png, fill: n.fill, wide: n.clip.width },
    )
    out.push({ k: n.k, ...e })
  }
  return out
}

async function open(page: Page, lang: string, hm: string) {
  await page.clock.install({ time: new Date(`2027-03-08T${hm}:00+03:00`) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  await page.addInitScript(
    ([lang, place]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
    },
    [lang, RIYADH] as const,
  )
  await page.goto(`/?lang=${lang}`)
  await page.getByTestId('mihrab-sunpath').waitFor({ timeout: 30_000 })
  await page.clock.runFor(4500)
  await page.evaluate(() => document.fonts.ready)
}

const LANGS = ['ar', 'en'] as const
/** AA at every hour, and the deep halo where the sky behind the letters is pale. */
const read = (sky: string, e: Edge[], where: string) => {
  console.log(`HALO ${where} ${sky} ${e.map((x) => `${x.k}:${x.low.toFixed(1)}/${x.mid.toFixed(1)}`).join(' ')}`)
  expect(e.length, where).toBe(5)
  expect(e.filter((x) => x.mid < (sky === 'dusk' || sky === 'fajr' ? 7 : 4.5) || x.low < 4.5).map((x) => `${x.k} ${x.low.toFixed(1)}/${x.mid.toFixed(1)}`), `${where} ${sky}`).toEqual([])
}
for (const lang of LANGS)
  for (const [sky, hm] of HOURS)
    test(`${lang}, ${sky}: the five names read over their sky`, async ({ browser, baseURL }, info) => {
      test.skip(info.project.name !== 'mobile', 'one project')
      const c = await browser.newContext({ baseURL, viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, reducedMotion: 'reduce', bypassCSP: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
      const page = await c.newPage()
      await open(page, lang, hm)
      await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-sky', sky)
      await expect(page.locator('[data-halo]')).toHaveCount(0)
      read(sky, await edges(page), `chrome ${lang}`)
      await c.close()
    })

for (const lang of LANGS)
  test(`${lang}: and in WebKit, the iPhone’s engine, at every hour`, async ({ baseURL }, info) => {
    test.skip(info.project.name !== 'mobile', 'one project')
    test.skip(process.platform === 'linux', 'Playwright’s WebKit is the Mac’s here')
    const b = await webkit.launch({ channel: undefined }).catch(() => null)
    test.skip(!b, 'Playwright’s WebKit is not installed here (npx playwright install webkit)')
    test.slow()
    try {
      for (const [sky, hm] of HOURS) {
        const c = await b!.newContext({ baseURL, viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce', bypassCSP: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
        const page = await c.newPage()
        await open(page, lang, hm)
        await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-sky', sky)
        await expect(page.locator('[data-halo]')).toHaveCount(5)
        read(sky, await edges(page), `webkit ${lang}`)
        await c.close()
      }
    } finally {
      await b!.close()
    }
  })
