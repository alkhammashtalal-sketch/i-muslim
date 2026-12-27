// «كل شيء يعمل من أول فتح» in the app (relay/w1/QUEUE.md 27 Dec 01:30 §ب 4: DEFAULTS_LIVE is on in 1.4.0): the page after «ابدأ», told once,
// on an update and on a new install. Its rules are in worker/test/defaults-140.test.ts and permission-journey-140.test.ts; here it is
// opened in a browser, with the phone's bridge stood in for (ليس محاكي).
//   npx vite --port 5230 --strictPort   (web/)
//   BASE_URL=http://localhost:5230 npx playwright test e2e/first-open-1227.spec.ts --project mobile
import { expect, test, type Page } from '@playwright/test'
import { JOURNEY_TEXT } from '../src/native/journey-strings'
import { asPhone, type Rec } from './helpers/as-phone'
import { pastWelcome } from './past-welcome'

test.beforeEach(() => test.skip(test.info().project.name !== 'mobile', 'the phone alone'))

/** The keys 1.3.x left on the phone, once: what the app writes after stays. */
const before = (page: Page, lang: string) =>
  page.addInitScript((l) => {
    if (localStorage.getItem('muslim.welcome.v1')) return
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
  }, lang)
const kept = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: Rec[] }).__calls)
/** What the phone was given to ring. */
const planned = async (page: Page) => (await calls(page)).filter((c) => c.method === 'schedule').flatMap((c) => (c.options.notifications as unknown[] | undefined) ?? []).length
const start = (page: Page) => page.getByTestId('welcome-start').click()
/** The next opening: the welcome, and the home behind it with nothing over it. */
async function nextOpening(page: Page) {
  await page.goto('/')
  await start(page)
  await page.getByTestId('mihrab-settings').click()
  await expect(page.getByTestId('adhan-settings')).toBeVisible()
  await expect(page.getByTestId('journey')).toHaveCount(0)
}

test('an update: what is newly on is told once, each with its switch; «لاحقًا» asks the phone nothing and what was told works', async ({ page }) => {
  await asPhone(page)
  await before(page, 'ar')
  await page.goto('/')
  await start(page)
  const j = page.getByTestId('journey')
  await expect(j).toHaveAttribute('data-kind', 'upgrade')
  await expect(j.getByRole('heading', { level: 1 })).toHaveText(JOURNEY_TEXT.ar.upgradeTitle)
  await expect(j.getByTestId('journey-on').getByRole('switch', { checked: true })).toHaveCount(4)
  // nothing rings before the person has seen it
  expect(await planned(page)).toBe(0)
  await page.getByTestId('journey-later').click()
  await expect(j).toHaveCount(0)
  expect((await kept(page, 'muslim.journey.v1')).done).toMatchObject({ how: 'later', kind: 'upgrade' })
  expect(await kept(page, 'muslim.firstRun.v1')).toMatchObject({ kind: 'upgrade', accepted: expect.any(String) })
  await expect.poll(() => planned(page)).toBeGreaterThan(0)
  expect((await calls(page)).filter((c) => c.method === 'requestPermissions')).toEqual([])
  await nextOpening(page)
})

test('an update, each new thing turned off: kept as the person’s own word, and the phone is given nothing to ring', async ({ page }) => {
  await asPhone(page)
  await before(page, 'ar')
  await pastWelcome(page)
  await page.goto('/')
  await page.getByTestId('mihrab-settings').click()
  await expect(page.getByTestId('adhan-settings')).toBeVisible()
  expect(await kept(page, 'muslim.push.v1')).toMatchObject({ bells: [] })
  expect(await kept(page, 'muslim.adhkarReminders.v1')).toMatchObject({ morning: false, evening: false })
  expect(await kept(page, 'muslim.extraReminders.v1')).toMatchObject({ friday: false, nameDay: false, fastBid: false, fastMonThu: false })
  expect(await kept(page, 'muslim.occasions.v1')).toMatchObject({ on: false })
  await page.waitForTimeout(1500)
  expect(await planned(page)).toBe(0)
})

test('a new install: all of it on and told; «موافق» asks for the place, then the notifications, once each', async ({ page }) => {
  await asPhone(page, { supported: false, notifications: 'prompt' })
  await page.goto('/')
  await start(page)
  const j = page.getByTestId('journey')
  await expect(j).toHaveAttribute('data-kind', 'fresh')
  await expect(j.getByTestId('journey-on').getByRole('listitem')).toHaveCount(4)
  await expect(j.getByRole('switch')).toHaveCount(0)
  expect((await calls(page)).filter((c) => c.method === 'requestPermissions')).toEqual([])
  await page.getByTestId('journey-start').click()
  await expect(j).toHaveCount(0)
  expect((await calls(page)).filter((c) => c.method === 'requestPermissions').map((c) => c.plugin)).toEqual(['Geolocation', 'LocalNotifications'])
  expect((await kept(page, 'muslim.journey.v1')).done).toMatchObject({ how: 'start', kind: 'fresh' })
  await nextOpening(page)
  expect((await calls(page)).filter((c) => c.method === 'requestPermissions')).toEqual([])
})

for (const [w, h] of [
  [320, 568],
  [390, 844],
] as const)
  test(`nothing wider than the screen, and both buttons whole and apart, in six languages (${w})`, async ({ browser }) => {
    test.setTimeout(180_000)
    for (const lang of ['ar', 'en', 'de', 'ur', 'ta', 'bn']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: process.env.BASE_URL })
      const page = await ctx.newPage()
      await asPhone(page)
      await before(page, lang)
      await page.goto('/')
      await start(page)
      const [go, later] = [page.getByTestId('journey-start'), page.getByTestId('journey-later')]
      await later.scrollIntoViewIfNeeded()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), lang).toBeLessThanOrEqual(0)
      const [a, b] = [(await go.boundingBox())!, (await later.boundingBox())!]
      for (const x of [a, b]) {
        expect(x.height, lang).toBeGreaterThanOrEqual(44)
        expect(x.x, lang).toBeGreaterThanOrEqual(0)
        expect(x.x + x.width, lang).toBeLessThanOrEqual(w)
      }
      expect(b.y - (a.y + a.height), lang).toBeGreaterThanOrEqual(8)
      await test.info().attach(`journey-${lang}-${w}`, { body: await page.screenshot(), contentType: 'image/png' })
      await ctx.close()
    }
  })
