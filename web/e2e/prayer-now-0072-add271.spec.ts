// Add-on 0072-add271 §2, §3, §5: the prayer page and the home with the clock set (Taif, Wednesday 2 December 2026, the
// morning of Talal's picture at 05:44, and the other periods of that day), in Arabic, English and Urdu:
// - the card says which prayer is current and when it ends (Fajr until sunrise), then the next prayer with its time
//   left; between sunrise and Dhuhr a wait in the dark gold; after Isha its end at the middle of the night; after it
//   the wait until Fajr; the bar measures that span from the line's start in both directions;
// - the row of the current prayer carries «الآن»; each unit of «قبلها ٤، الفرض ٤، بعدها ٢» stays whole (one line
//   box each), at the normal and the largest text, and no row's name runs into its time;
// - the last prayer's row can be scrolled into view, whole, inside the screen;
// - the home's line says the same.
//   BASE_URL=http://localhost:<port> [P271_SHOTS=<dir>] [P271_LOOK=1] npx playwright test e2e/prayer-now-0072-add271.spec.ts --project mobile
// P271_LOOK=1 takes the pictures only (the same scenes on the build before the change, for the before/after pairs).
import { expect, test, type Page } from '@playwright/test'
import { TODAY } from '../src/v2/daily/strings-today'
import { PRAYER_NOW } from '../src/v2/daily/strings-prayer-now'
import { pastWelcome } from './past-welcome'
import { INTERFACE_LANGS } from '../../shared/langs'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.P271_SHOTS ?? ''
const LOOK = process.env.P271_LOOK === '1'
// Taif (GeoNames, data/processed/cities.json), as the app saves a chosen city.
const TAIF = { lat: 21.2703, lng: 40.4158, timeZone: 'Asia/Riyadh', name: 'Taif', source: 'city', country: 'SA' }
// The instants of the scenes, in Taif's own time (+03:00): fixtures of the test, not times of the app.
const SCENES = [
  { key: 'fajr-0544', at: '2026-12-02T05:44:00+03:00', current: 'fajr' },
  { key: 'wait-0800', at: '2026-12-02T08:00:00+03:00', current: null },
  { key: 'asr-1600', at: '2026-12-02T16:00:00+03:00', current: 'asr' },
  { key: 'isha-2000', at: '2026-12-02T20:00:00+03:00', current: 'isha' },
  { key: 'night-0200', at: '2026-12-03T02:00:00+03:00', current: null },
] as const
type L = 'ar' | 'en' | 'ur'

async function open(page: Page, path: string, lang: L, at: string, fontSize: 'md' | 'lg' = 'md') {
  await page.clock.install({ time: new Date(at) })
  await page.addInitScript(
    ([p, l, f]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: f, simple: false }))
    },
    [TAIF, lang, fontSize] as const,
  )
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await pastWelcome(page)
  await page.goto(path)
  await page.evaluate(() => document.fonts.ready)
}

const shot = async (page: Page, name: string, full = false) => {
  if (!SHOTS) return
  await page.waitForTimeout(300)
  if (!full) return void (await page.screenshot({ path: `${SHOTS}/${name}.png` }))
  // The whole page, the scroll area opened to its height (the screen scrolls inside .dt-screen).
  const h = await page.evaluate(() => (document.querySelector('.dt-screen') as HTMLElement | null)?.scrollHeight ?? document.body.scrollHeight)
  const vp = page.viewportSize()!
  await page.setViewportSize({ width: vp.width, height: Math.min(4000, h + 120) })
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
  await page.setViewportSize(vp)
}

for (const lang of ['ar', 'en', 'ur'] as L[])
  for (const sc of SCENES) {
    if (lang !== 'ar' && !['fajr-0544', 'wait-0800'].includes(sc.key)) continue
    test(`the prayer page, ${lang}, ${sc.key}`, async ({ page }) => {
      const s = TODAY[lang]
      await open(page, '/today/times', lang, sc.at)
      await page.locator('.dt-time').first().waitFor()
      await shot(page, `times-${lang}-${sc.key}`)
      await shot(page, `times-${lang}-${sc.key}-full`, true)
      if (LOOK) return
      const card = page.locator('.dt-next')
      const line = page.getByTestId('prayer-now-line')
      const bar = page.getByTestId('prayer-bar')
      if (sc.current) {
        await expect(card).toHaveAttribute('data-current', sc.current)
        await expect(line).not.toHaveClass(/is-wait/)
        // The row of the current prayer, today's, carries «الآن».
        if (sc.key !== 'night-0200') await expect(page.locator('.dt-time.is-current .dt-now-tag')).toHaveText(PRAYER_NOW[lang].nowTag)
      } else {
        await expect(line).toHaveClass(/is-wait/)
        await expect(page.locator('.dt-time.is-current')).toHaveCount(0)
      }
      if (sc.key === 'fajr-0544') {
        // Fajr until sunrise, never until Dhuhr; the next prayer Dhuhr.
        await expect(line).toContainText(s.prayers.fajr)
        await expect(line).toContainText(s.prayers.sunrise)
        await expect(bar).toHaveAttribute('aria-valuetext', new RegExp(s.prayers.sunrise))
        await expect(bar).not.toHaveAttribute('aria-valuetext', new RegExp(s.prayers.dhuhr))
        await expect(page.locator('.dt-next-name')).toHaveText(s.prayers.dhuhr)
        await expect(page.locator('.dt-time.is-current')).toHaveCount(1)
        await expect(page.locator('.dt-time.is-current .dt-time-name')).toHaveAttribute('data-row-name', 'fajr')
      }
      if (sc.key === 'wait-0800') {
        await expect(line).toHaveText(PRAYER_NOW[lang].afterSunriseLine.replace('{p}', s.prayers.dhuhr))
        // Duha (voluntary) in the wait, from Ibn Baz's two bounds (docs/prayer-windows.md §7)
        await expect(page.getByTestId('prayer-duha')).toBeVisible()
      }
      // go.md §1: Asr and Isha never «end»: their chosen time, and Asr's necessity until Maghrib
      if (sc.key === 'asr-1600') {
        await expect(line).toContainText('اصفرار الشمس')
        await expect(line).toContainText('الضرورة')
        await expect(line).toContainText(s.prayers.maghrib)
        await expect(line).not.toContainText('ينتهي')
      }
      if (sc.key === 'isha-2000') {
        await expect(line).toContainText('آخر الوقت المختار')
        await expect(line).not.toContainText('ينتهي')
      }
      // after midnight, more than one saying (rule 11): folded under Isha's line and the line after midnight, both sayings
      // with their links, Ibn Baz first
      if (sc.key === 'isha-2000' || sc.key === 'night-0200') {
        const box = page.getByTestId('isha-differ')
        await box.locator('summary').click()
        await expect(box.locator('.nc-view')).toHaveCount(2)
        await expect(box.locator('.nc-view').nth(0)).toHaveAttribute('data-view', '31571')
        await expect(box.locator('a[href^="https://binbaz.org.sa/fatwas/31571/"]')).toHaveCount(1)
        await expect(box.locator('a[href*="36716d0b-d7e7-4df4-8fe4-4049cd5d2e28"]')).toHaveCount(1)
        await shot(page, `times-${lang}-${sc.key}-differ-open`, true)
      } else await expect(page.getByTestId('isha-differ')).toHaveCount(0)
      // The bar fills from the line's start: the right edge in Arabic and Urdu, the left in English.
      const g = await bar.evaluate((b) => {
        const f = b.querySelector('span')!.getBoundingClientRect()
        const r = b.getBoundingClientRect()
        return { left: Math.abs(f.left - r.left), right: Math.abs(r.right - f.right), width: f.width }
      })
      expect(g.width).toBeGreaterThan(0)
      if (lang === 'en') expect(g.left).toBeLessThan(1)
      else expect(g.right).toBeLessThan(1)
    })
  }

for (const lang of ['ar', 'en', 'ur'] as L[])
  for (const size of ['md', 'lg', 'narrow'] as const)
    test(`the rows, ${lang}, ${size}: units whole, nothing overlaps, the last row reachable`, async ({ page }) => {
      // 'narrow': the smallest phone the app is laid out for (320 wide, iPhone SE 1st generation's width).
      if (size === 'narrow') await page.setViewportSize({ width: 320, height: 640 })
      await open(page, '/today/times', lang, SCENES[0].at, size === 'narrow' ? 'md' : size)
      await page.locator('.dt-time').first().waitFor()
      if (size === 'lg') await page.evaluate(() => (document.documentElement.style.fontSize = '150%'))
      await page.waitForTimeout(200)
      await shot(page, `rows-${lang}-${size}`, true)
      if (LOOK) return
      // Each unit one line box: never «بعدها» on one line and «٢» on the next.
      const broken = await page.locator('.dt-sunan-fard, .dt-sunan-side:not(.dt-sunan-sep)').evaluateAll((els) =>
        els.filter((e) => new Set([...e.getClientRects()].map((r) => Math.round(r.top))).size > 1).map((e) => e.textContent),
      )
      expect(broken).toEqual([])
      // No row's name and sunnah line runs into its time, its adhan or its bell.
      const overlaps = await page.locator('.dt-time').evaluateAll((rows) =>
        rows.flatMap((row) => {
          const name = row.querySelector('.dt-time-name')!.getBoundingClientRect()
          return [...row.querySelectorAll('.dt-time-at, .dt-adhan, .dt-bell')]
            .map((x) => x.getBoundingClientRect())
            .filter((r) => r.width > 0 && r.left < name.right - 0.5 && r.right > name.left + 0.5 && r.top < name.bottom && r.bottom > name.top)
            .map(() => row.querySelector('.dt-time-name')!.getAttribute('data-row-name'))
        }),
      )
      expect(overlaps).toEqual([])
      // The last prayer, Isha, scrolled into view whole inside the screen.
      const isha = page.locator('.dt-time').nth(5)
      await isha.scrollIntoViewIfNeeded()
      const b = (await isha.boundingBox())!
      expect(b.y).toBeGreaterThanOrEqual(0)
      expect(b.y + b.height).toBeLessThanOrEqual(page.viewportSize()!.height)
    })

for (const lang of ['ar', 'en'] as L[])
  test(`the home's next prayer, ${lang}, 05:44: Dhuhr next, and Fajr until sunrise`, async ({ page }) => {
    const s = TODAY[lang]
    await open(page, '/', lang, SCENES[0].at)
    // The default look's card («السماء في المحراب»), or the line of the older look.
    const card = page.getByTestId('mihrab-next').or(page.locator('.dt-nextline')).first()
    await card.waitFor()
    await card.scrollIntoViewIfNeeded()
    await shot(page, `home-${lang}-fajr-0544`)
    if (LOOK) return
    await expect(card).toContainText(s.prayers.dhuhr)
    await expect(card.getByTestId('home-prayer-now').or(card.locator('.dt-nextline-sub')).first()).toContainText(s.prayers.fajr)
  })

// 25 December (the iPhone SE's picture in German at Asr, the longest line): «Asr: bevorzugt bis die Sonne gelb wird, Notwendigkeit
// bis 17:50» was as wide as the screen, 2 px from each edge
test('the lines under the home’s next prayer keep clear of the screen’s edges, in every language, at Asr', async ({ page }) => {
  test.setTimeout(240_000)
  const bad: string[] = []
  await page.clock.install({ time: new Date(SCENES[2].at) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await pastWelcome(page)
  for (const lang of INTERFACE_LANGS) {
    await page.addInitScript(
      ([p, l]) => {
        localStorage.setItem('muslim.place.v1', JSON.stringify(p))
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      },
      [TAIF, lang] as const,
    )
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/')
    await expect(page.getByTestId('home-prayer-now'), lang).toBeAttached({ timeout: 30_000 })
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 375, 440]) {
      await page.setViewportSize({ width, height: 844 })
      const got = await page.evaluate(async () => {
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
        return [...document.querySelectorAll('[data-testid=mihrab-next] .mh-next-sunan')].map((el) => {
          const r = document.createRange()
          r.selectNodeContents(el)
          const lines = [...r.getClientRects()].filter((x) => x.width > 0)
          return { text: (el.textContent ?? '').slice(0, 24), air: Math.min(...lines.map((x) => Math.min(x.left, innerWidth - x.right))) }
        })
      })
      if (!got.length) bad.push(`${lang} ${width}: no line`)
      for (const g of got) if (g.air < 16) bad.push(`${lang} ${width} «${g.text}»: ${g.air.toFixed(1)} px from the edge`)
    }
  }
  expect(bad).toEqual([])
})
