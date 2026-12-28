import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { TODAY } from '../src/v2/daily/strings-today'
import { pinLook } from './helpers/look'
import { numberLocale } from '../src/i18n/digits'

// «الأصلي»'s home (its date card `.day-date`), the look this spec was written for: the default is «السماء في المحراب»
// since add-on 0072-add255 §2 (e2e/helpers/look.ts)
test.beforeEach(({ page }) => pinLook(page))

// The sky with the time of day (add-on 0071-add16), Team B's page tests (relay/w1/0071-market/sky-review/sky-teamB.md):
//   T3 the line and the sky change in the same frame, one write of data-sky;  T4 the fade, none with reduced motion, none
//   on the first paint or a return;  T5 the edges on the page;  T6 the contrast gate (worst pixel, every text over the
//   painting, six states and mid-fade, 390/375/320, 2x and 3x);  T7 the corner dates' layout matrix (four widths, four
//   text sizes, ten languages, the year's longest weekday and date);  T8 the painting untouched outside the sky and in
//   the disc;  T9 the settings that take the layer away;  T12 the accessibility tree the same at every time.
// Riyadh, 22 October 2026: Fajr 04:36, sunrise 05:54, Dhuhr 11:38, Asr 14:54, Maghrib 17:20, Isha 18:50.
//   BASE_URL=http://localhost:8853 [SKY_SHOTS=<dir>] npx playwright test e2e/probe-sky-1228.spec.ts --project=mobile
// bypassCSP: the contrast gates hide the corners and the disc with a style tag of the test's own, which next's CSP (style-src 'self')
// blocks; the page under test is unchanged.
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SIX = [
  ['night', '21:30'],
  ['fajr', '05:05'],
  ['morning', '08:00'],
  ['dhuhr', '12:15'],
  ['asr', '15:45'],
  ['maghrib', '17:40'],
] as const
const at = (hhmm: string, d = 22) => new Date(`2026-10-${d}T${hhmm.length === 5 ? `${hhmm}:00` : hhmm}+03:00`)
const SHOTS = process.env.SKY_SHOTS ?? ''
// Contexts made here (browser.newContext) do not take the config's baseURL.
const BASE = process.env.BASE_URL ?? ''
const HEIGHT: Record<number, number> = { 320: 568, 375: 812, 390: 844, 430: 932 }
const frames = (page: Page) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
/** With the clock paused, animation frames wait too: settle through MessageChannel (React renders through it, and the
 *  clock does not hold it), a few rounds. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 4; i++)
      await new Promise<void>((r) => {
        const c = new MessageChannel()
        c.port1.onmessage = () => r()
        c.port2.postMessage(0)
      })
  })

async function setup(page: Page, o: { place?: object | null; prefs?: object } = {}) {
  // the pages made here are not the fixture's: «الأصلي» pinned on each (the date card's look)
  await pinLook(page)
  await page.addInitScript(
    ([place, prefs]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      else localStorage.removeItem('muslim.place.v1')
      if (prefs) localStorage.setItem('muslim.prayer.v1', JSON.stringify(prefs))
    },
    [o.place === undefined ? RIYADH : o.place, o.prefs ?? null] as const,
  )
}
async function open(page: Page, lang: string, width = 390, scale = '') {
  await page.setViewportSize({ width, height: HEIGHT[width] ?? 844 })
  await page.goto(`${BASE}/?lang=${lang}&theme=light`)
  await expect(page.locator('.day-date .dc-day')).toBeVisible()
  if (scale) await page.evaluate((s) => document.documentElement.style.setProperty('font-size', s), scale)
  await page.evaluate(async () => {
    await document.fonts.ready
    for (const u of ['/art/card-date-B4.webp', '/art/sky-lapis-mask.png', '/art/sky-gold-mask.png']) {
      const i = new Image()
      i.src = u
      await i.decode().catch(() => undefined)
    }
  })
  await page.locator('.day-date').evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await frames(page)
  await frames(page)
}
const layers = (page: Page) =>
  page.locator('.day-date .sky-l').evaluateAll((els) =>
    els.map((e) => {
      const cs = getComputedStyle(e)
      return { sky: (e as HTMLElement).dataset.sky, cls: e.className.replace(/sky-l sky-\w+ ?/, ''), anim: cs.animationName, dur: cs.animationDuration, shown: cs.display !== 'none' }
    }),
  )
const pill = (page: Page) => page.locator('.dt-nextline-main').textContent()


const HIDE = '.day-date .dd-corner { color: transparent !important; text-shadow: none !important; } .day-date .dc-disc span { color: transparent !important; }'
type D = { max: number; n: number; box: number[]; at: number[] }
test('probe: where the painting differs outside the sky, and between two pictures of one thing', async ({ browser }) => {
  test.setTimeout(600_000)
  for (let round = 0; round < 3; round++)
    for (const [state, hhmm] of SIX) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' })
      const page = await ctx.newPage()
      await setup(page)
      await page.clock.setFixedTime(at(hhmm))
      await open(page, 'ar', 390)
      await page.addStyleTag({ content: HIDE })
      await frames(page)
      const box = (await page.locator('.day-date').boundingBox())!
      const shot = async () => (await page.screenshot({ clip: box })).toString('base64')
      const a1 = await shot()
      const a2 = await shot()
      await page.waitForTimeout(600)
      const a3 = await shot()
      const bare = await page.addStyleTag({ content: '.sky-l { display: none !important; }' })
      await frames(page)
      const b1 = await shot()
      await page.waitForTimeout(600)
      const b2 = await shot()
      await bare.evaluate((t) => t.remove())
      const d = await ctx.newPage()
      const cmp = (A: string, B: string) =>
        d.evaluate(
          async ([A, B]) => {
            const load = async (b: string) => {
              const im = new Image()
              im.src = `data:image/png;base64,${b}`
              await im.decode()
              const c = document.createElement('canvas')
              c.width = im.naturalWidth
              c.height = im.naturalHeight
              const g = c.getContext('2d')!
              g.drawImage(im, 0, 0)
              return g.getImageData(0, 0, c.width, c.height)
            }
            const a = await load(A)
            const b = await load(B)
            const w = a.width, h = a.height
            const o = { max: 0, n: 0, box: [1e9, 1e9, -1, -1], at: [0, 0] }
            const band = (1.5 * 1200) / w
            const R = 40
            for (let y = 0; y < h; y++)
              for (let x = 0; x < w; x++) {
                const cx = x < R ? R : x > w - R ? w - R : x + 0.5
                const cy = y < R ? R : y > h - R ? h - R : y + 0.5
                if (x < 1.5 || y < 1.5 || x > w - 2.5 || y > h - 2.5 || ((x < R || x > w - R) && (y < R || y > h - R) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > R - 1.5)) continue
                const u = ((x + 0.5) / w) * 1200, v = ((y + 0.5) / h) * 865
                if (u > 83 - band && u < 1117 + band && v > 75 - band && v < 786 + band) continue
                const i = 4 * (y * w + x)
                const dd = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]))
                if (dd > 1) {
                  o.n++
                  o.box = [Math.min(o.box[0], x), Math.min(o.box[1], y), Math.max(o.box[2], x), Math.max(o.box[3], y)]
                }
                if (dd > o.max) (o.max = dd), (o.at = [x, y])
              }
            return { ...o, size: [w, h] }
          },
          [A, B] as const,
        ) as Promise<D>
      const say = (x: D) => `${x.max} n${x.n} [${x.box}] @${x.at}`
      console.log(`SKYPROBE ${round} ${state} box ${box.x},${box.y} ${box.width}x${box.height} | with/with ${say(await cmp(a1, a2))} | with/later ${say(await cmp(a1, a3))} | first ${say(await cmp(a1, b1))} | settled ${say(await cmp(a3, b2))} | without/later ${say(await cmp(b1, b2))}`)
      if (state === 'maghrib' && round === 0) for (const [n, x] of [['with', a1], ['without', b1]] as const) test.info().attach(`${state}-${n}.png`, { body: Buffer.from(x, 'base64'), contentType: 'image/png' })
      await ctx.close()
    }
})
