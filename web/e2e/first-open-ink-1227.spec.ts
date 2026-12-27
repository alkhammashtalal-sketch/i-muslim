// The first opening's page in «حبر» (theme/journey/JourneyInk.tsx), moved: CLAUDE.md §8, «حتى لا يتكرر» 4. What it says and does is the
// page's own in both styles (first-open-1227.spec.ts, the store's build); this is what «حبر» draws by itself: the scroller, its melt, the
// buttons held at the foot. Asked for by the independent review of 27 December before «حبر» ships.
//   VITE_THEME_INK=on npx vite build --outDir <d> && npx vite preview --outDir <d> --port <p>   (web/)
//   BASE_URL=http://localhost:<p> npx playwright test e2e/first-open-ink-1227.spec.ts --project mobile
import { expect, test } from '@playwright/test'
import { asPhone } from './helpers/as-phone'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(() => test.skip(test.info().project.name !== 'mobile', 'the phone alone'))

// «حبر» is the paper from Fajr to Maghrib and the night after it; with no place kept, from 06:00 to 18:00 (theme/ink-engine.ts). «مزخرف»
// has the night's sky with no place at any hour. So an update is opened in the morning here, and a new install in the evening.
const AT = { 'by day': new Date('2026-11-19T10:00:00+03:00'), fresh: new Date('2026-11-19T22:00:00+03:00') }
for (const [w, h, top, foot] of [
  [320, 568, 20, 0],
  [390, 844, 47, 34],
  [440, 660, 62, 34],
] as const)
  for (const lang of ['ar', 'en'] as const)
    for (const kind of ['by day', 'fresh'] as const)
      test(`«حبر», the first opening: it moves to its end, melts under the clock, the status area the same, its two buttons held at the foot (${lang}, ${kind}, ${w})`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: { cookies: [], origins: [] }, baseURL: process.env.BASE_URL })
        const page = await ctx.newPage()
        await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, bottom: foot, left: 0, right: 0 } } as never)
        await asPhone(page, { notifications: 'prompt', place: 'prompt', alarmKit: true })
        await page.clock.setFixedTime(AT[kind])
        await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
        await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
        await page.addInitScript(
          ([lang, old]) => {
            // a new install keeps nothing, and is in «حبر» by the build's own word; anything kept would make it an update
            if (!old || localStorage.getItem('muslim.welcome.v1')) return
            localStorage.setItem('muslim.style.v1', JSON.stringify({ style: 'ink', appearance: 'auto' }))
            localStorage.setItem('muslim.welcome.v1', '1')
            localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
            localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
          },
          [lang, kind === 'by day'] as const,
        )
        await page.goto(`/?lang=${lang}`)
        await page.getByTestId('welcome-start').click()
        await expect(page.getByTestId('journey')).toHaveAttribute('data-kind', kind === 'fresh' ? 'fresh' : 'upgrade')
        await expect(page.getByTestId('journey-perms')).toBeVisible()
        const sc = page.locator('.ji .ji-scroll')
        await expect(sc, 'drawn by «حبر»').toHaveCount(1)
        await expect(page.getByTestId('journey')).toHaveAttribute('data-light', kind === 'fresh' ? 'night' : 'day')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(800)
        const area = () => page.screenshot({ clip: { x: 0, y: 0, width: w, height: top } })
        const mask = () => sc.evaluate((e) => getComputedStyle(e).maskImage)
        const move = async (y: number) => {
          await sc.evaluate((e, y) => void (e.scrollTop = y), y)
          await page.waitForTimeout(300)
        }
        const buttons = async (at: string) => {
          const [a, b] = [(await page.getByTestId('journey-start').boundingBox())!, (await page.getByTestId('journey-later').boundingBox())!]
          for (const x of [a, b]) expect(x.height >= 44 && x.x >= 0 && x.x + x.width <= w && x.y + x.height <= h - foot, `${at}: a button at ${JSON.stringify(x)}`).toBe(true)
          expect(b.y - (a.y + a.height), `${at}: the buttons apart`).toBeGreaterThanOrEqual(8)
        }
        const rest = await area()
        expect(await mask(), 'no melt at the top at rest').not.toMatch(/^linear-gradient\((to bottom, )?rgba\(0, 0, 0, 0\)/)
        await buttons('at rest')
        const most = await sc.evaluate((e) => e.scrollHeight - e.clientHeight)
        expect(await sc.evaluate((e) => e.scrollWidth - e.clientWidth), 'wider than the screen').toBeLessThanOrEqual(0)
        expect(most, 'the page is longer than this screen').toBeGreaterThan(40)
        for (const y of [40, Math.round(most / 2), most]) {
          await move(y)
          expect(await sc.evaluate((e) => Math.round(e.scrollTop)), 'it moves').toBeGreaterThanOrEqual(Math.floor(y))
          expect((await area()).equals(rest), `the status area at ${y}`).toBe(true)
          expect(await mask(), `the melt at ${y}`).toMatch(/^linear-gradient\((to bottom, )?rgba\(0, 0, 0, 0\)/)
        }
        await buttons('at its end')
        await test.info().attach(`journey-ink-${lang}-${kind.replace(' ', '-')}-${w}`, { body: await page.screenshot(), contentType: 'image/png' })
        // its last line is read whole: over the buttons, and not in the melt at the scroller's foot
        const end = (await page.locator('.ji-note').boundingBox())!
        const box = (await sc.boundingBox())!
        expect(end.y + end.height, 'the last line over the melt at the foot').toBeLessThanOrEqual(box.y + box.height - 20)
        // and the measure sees it: the scroller under the clock, its words are in the status area
        await page.addStyleTag({ content: `.ik-page.ji { padding-top: 0 !important } .ji .ji-scroll { -webkit-mask-image: none !important; mask-image: none !important }` })
        let same = 0
        for (const y of [60, 90, 120]) {
          await move(Math.min(most, y))
          if ((await area()).equals(rest)) same++
        }
        expect(same, 'the words under the clock').toBe(0)
        await ctx.close()
      })
