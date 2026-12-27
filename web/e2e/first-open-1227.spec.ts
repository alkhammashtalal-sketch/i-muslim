// «كل شيء يعمل من أول فتح» in the app (relay/w1/QUEUE.md 27 Dec 01:30 §ب 4: DEFAULTS_LIVE is on in 1.4.0): the page after «ابدأ», told once,
// on an update and on a new install, and the app after it with all of it on. Its rules are in worker/test/defaults-140.test.ts and
// permission-journey-140.test.ts; here it is opened in a browser, with the phone's bridge stood in for (ليس محاكي).
//   npx vite --port 5230 --strictPort   (web/)
//   BASE_URL=http://localhost:5230 npx playwright test e2e/first-open-1227.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { JOURNEY_TEXT } from '../src/native/journey-strings'
import { asPhone, type Rec } from './helpers/as-phone'
import { letsOff, type Known } from './helpers/rules-known'
import { DECOR, measure, scan } from './helpers/rules-scan'
import { pastWelcome } from './past-welcome'

// nothing kept beforehand: the shared configuration's own «welcomed» would make every install an update (playwright.config.ts WELCOMED)
const NOTHING = { cookies: [], origins: [] }
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: NOTHING })
test.beforeEach(() => test.skip(test.info().project.name !== 'mobile', 'the phone alone'))
const KNOWN = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'rules-screens-1225-known.json'), 'utf8')) as Known[]

// Thursday 19 November 2026, 10:00 in Riyadh: Friday tomorrow, the White Days from Monday, the 13th of Jumada al-Akhirah 1448
const DAY = new Date('2026-11-19T10:00:00+03:00')
/** The app at that minute, nothing of it asked outside. */
async function at(page: Page, time = DAY) {
  await page.clock.setFixedTime(time)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
}
/** The keys 1.3.x left on the phone, once: what the app writes after stays. */
const before = (page: Page, lang: string, place = true) =>
  page.addInitScript(
    ([l, place]) => {
      if (localStorage.getItem('muslim.welcome.v1')) return
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    },
    [lang, place] as const,
  )
const kept = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: Rec[] }).__calls)
const asked = async (page: Page) => (await calls(page)).filter((c) => /^(requestPermissions|authorize)$/.test(c.method)).map((c) => c.plugin)
/** The plans the iPhone was given (AlertPlan.apply, native/alert-plan-ios.ts), each by the kinds of its alerts. */
const plans = async (page: Page) =>
  (await calls(page)).filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').map((c) => (c.options.notifications as { extra: { kind: string } }[]).map((n) => n.extra.kind))
const last = async (page: Page) => (await plans(page)).at(-1)
/** Of the four told on the page, which the last plan holds. */
const TOLD: Record<string, RegExp> = { adhan: /^(fajr|dhuhr|asr|maghrib|isha)$/, adhkar: /^adhkar(Morning|Evening)$/, reminders: /^(friday|fastBid|fastMonThu)$/, name: /^nameDay$/ }
const works = async (page: Page) => {
  const plan = (await last(page)) ?? []
  return Object.keys(TOLD).filter((k) => plan.some((x) => TOLD[k].test(x)))
}
const start = (page: Page) => page.getByTestId('welcome-start').click()
/** The next opening: the welcome, and the home behind it with nothing over it. */
async function nextOpening(page: Page) {
  await page.goto('/')
  await start(page)
  await page.getByTestId('mihrab-settings').click()
  await expect(page.getByTestId('adhan-settings')).toBeVisible()
  await expect(page.getByTestId('journey')).toHaveCount(0)
}
/** §8's rules and the accessibility check on what is up, but what is known and answered. */
async function sound(page: Page, name: string, lang: string) {
  const sheet = (await page.locator('dialog[open]').count()) > 0
  const found = new Set(await measure(page, lang))
  const wide = page.viewportSize()!
  const how = { decor: DECOR, top: 0, bottom: wide.height, asks: [], ...(sheet ? { within: 'dialog[open]' } : {}) }
  for (const f of (await page.evaluate(scan, { at: 0, ...how })) as { kind: string; detail: string }[]) found.add(`${f.kind}: ${f.detail}`)
  let axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  if (sheet) axe = axe.include('dialog[open]')
  for (const v of (await axe.analyze()).violations) if (v.impact === 'serious' || v.impact === 'critical') for (const n of v.nodes) found.add(`axe ${v.id}: ${n.target.join(' ')}`)
  return [...found].filter((f) => !KNOWN.some((k) => letsOff(k, name, 'ornate', f)))
}

test('an update: what is newly on is told once, each with its switch; «لاحقًا» asks the phone nothing, and all four told work', async ({ page }) => {
  await asPhone(page)
  await at(page)
  await before(page, 'ar')
  await page.goto('/')
  await start(page)
  const j = page.getByTestId('journey')
  await expect(j).toHaveAttribute('data-kind', 'upgrade')
  await expect(j.getByRole('heading', { level: 1 })).toHaveText(JOURNEY_TEXT.ar.upgradeTitle)
  await expect(j.getByTestId('journey-on').getByRole('switch', { checked: true })).toHaveCount(4)
  // the opening's own plan is given, and nothing rings before the person has seen it
  await expect.poll(async () => (await plans(page)).length).toBeGreaterThan(0)
  expect((await plans(page)).flat()).toEqual([])
  await page.getByTestId('journey-later').click()
  await expect(j).toHaveCount(0)
  expect((await kept(page, 'muslim.journey.v1')).done).toMatchObject({ how: 'later', kind: 'upgrade' })
  expect(await kept(page, 'muslim.firstRun.v1')).toMatchObject({ kind: 'upgrade', accepted: expect.any(String) })
  await expect.poll(() => works(page)).toEqual(Object.keys(TOLD))
  expect(await asked(page)).toEqual([])
  await nextOpening(page)
})

test('an update, each new thing turned off: kept as the person’s own word, and the phone is given nothing to ring', async ({ page }) => {
  await asPhone(page)
  await at(page)
  await before(page, 'ar')
  await pastWelcome(page)
  await page.goto('/')
  await page.getByTestId('mihrab-settings').click()
  await expect(page.getByTestId('adhan-settings')).toBeVisible()
  // the place is known, so the prayers could be planned: nothing below is empty for want of it
  expect(await kept(page, 'muslim.place.v1')).toMatchObject({ lat: 24.6877 })
  expect(await kept(page, 'muslim.push.v1')).toMatchObject({ bells: [] })
  expect(await kept(page, 'muslim.adhkarReminders.v1')).toMatchObject({ morning: false, evening: false })
  expect(await kept(page, 'muslim.extraReminders.v1')).toMatchObject({ friday: false, nameDay: false, fastBid: false, fastMonThu: false })
  expect(await kept(page, 'muslim.occasions.v1')).toMatchObject({ on: false })
  // the plan made after the page's answer, and the one of an opening after it
  await expect.poll(async () => (await plans(page)).length).toBeGreaterThan(1)
  expect((await plans(page)).flat()).toEqual([])
  await page.goto('/today/times')
  await expect.poll(async () => (await plans(page)).length).toBeGreaterThan(0)
  expect((await plans(page)).flat()).toEqual([])
})

test('a new install on iOS 26: all of it told; «موافق» asks for the place, the notifications and the alarms, once each; with a yes all four work', async ({ page }) => {
  await asPhone(page, { notifications: 'prompt', place: 'prompt', alarmKit: true, says: 'yes' })
  await at(page)
  await page.goto('/')
  await start(page)
  const j = page.getByTestId('journey')
  await expect(j).toHaveAttribute('data-kind', 'fresh')
  await expect(j.getByTestId('journey-on').getByRole('listitem')).toHaveCount(4)
  await expect(j.getByTestId('journey-perms').getByRole('listitem')).toHaveCount(3)
  // «منبّه الفجر» alone has a switch here
  await expect(j.getByRole('switch')).toHaveCount(1)
  await expect(j.getByTestId('journey-fajr').getByRole('switch', { checked: true })).toHaveCount(1)
  expect(await asked(page)).toEqual([])
  await page.getByTestId('journey-start').click()
  await expect(j).toHaveCount(0)
  expect(await asked(page)).toEqual(['Geolocation', 'LocalNotifications', 'AdhanAlarm'])
  expect((await kept(page, 'muslim.journey.v1')).done).toMatchObject({ how: 'start', kind: 'fresh' })
  await expect.poll(async () => (await works(page)).filter((k) => k !== 'adhan')).toEqual(['adhkar', 'reminders', 'name'])
  // the adhan by the alarms of iOS 26, or by its notification
  const alarms = (await calls(page)).filter((c) => c.plugin === 'AdhanAlarm' && c.method === 'configure').at(-1)?.options
  expect((await works(page)).includes('adhan') || JSON.stringify(alarms ?? {}).includes('dhuhr'), JSON.stringify(alarms ?? {}).slice(0, 300)).toBe(true)
  await nextOpening(page)
  expect(await asked(page)).toEqual([])
})

for (const lang of ['ar', 'en'] as const)
  test(`the app after it with all of it on: the alerts’ settings and the times under §8 and the accessibility check; the gentle card a day later (${lang})`, async ({ page }) => {
    test.setTimeout(180_000)
    await asPhone(page, { notifications: 'prompt', place: 'granted' })
    await at(page)
    await before(page, lang)
    await page.goto('/')
    await start(page)
    await page.getByTestId('journey-later').click()
    await expect(page.getByTestId('journey')).toHaveCount(0)
    await page.getByTestId('mihrab-settings').click()
    const alerts = page.getByTestId('alert-settings')
    await expect(alerts).toBeVisible()
    await alerts.scrollIntoViewIfNeeded()
    await page.waitForTimeout(700)
    expect(await sound(page, 'settings', lang), 'the settings').toEqual([])
    await page.goto('/today/times')
    await expect(page.locator('.dt-time').first()).toBeVisible()
    await page.waitForTimeout(1500)
    await expect(page.getByTestId('journey-card')).toHaveCount(0)
    expect(await sound(page, 'times', lang), 'the times').toEqual([])
    // a day later
    await page.clock.setFixedTime(new Date(DAY.getTime() + 25 * 3600_000))
    await page.goto('/today/times')
    const card = page.getByTestId('journey-card')
    await expect(card).toHaveAttribute('data-perm', 'notifications')
    await expect(card).toHaveAttribute('data-action', 'ask')
    expect(await asked(page)).toEqual([])
    await card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(700)
    await test.info().attach(`card-${lang}`, { body: await page.screenshot(), contentType: 'image/png' })
    expect(await sound(page, 'times', lang), 'the times with the card').toEqual([])
    await page.getByTestId('journey-card-later').click()
    await expect(card).toHaveCount(0)
    await page.goto('/today/times')
    await expect(page.locator('.dt-time').first()).toBeVisible()
    await page.waitForTimeout(1500)
    await expect(card).toHaveCount(0)
  })

// the page at its longest: iOS 26, nothing allowed yet, on an update and on a new install
for (const [w, h] of [
  [320, 568],
  [390, 844],
] as const)
  for (const kind of ['upgrade', 'fresh'] as const)
    test(`the page at its longest: nothing past its side, cut, glued or a card in a card, and both buttons whole, in six languages (${kind}, ${w})`, async ({ browser }) => {
      test.setTimeout(240_000)
      const bad: string[] = []
      for (const lang of ['ar', 'en', 'de', 'ur', 'ta', 'bn']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: NOTHING, baseURL: process.env.BASE_URL })
        const page = await ctx.newPage()
        await asPhone(page, { notifications: 'prompt', place: 'prompt', alarmKit: true })
        await at(page)
        if (kind === 'upgrade') await before(page, lang, false)
        await page.goto(`/?lang=${lang}`)
        await start(page)
        const j = page.getByTestId('journey')
        await expect(j).toHaveAttribute('data-kind', kind)
        await expect(j.getByTestId('journey-fajr')).toBeVisible()
        await expect(j.getByTestId('journey-perms').getByRole('listitem')).toHaveCount(3)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        const say = (x: string) => bad.push(`${lang}: ${x}`)
        // its own scroller: the page behind it is never the wider
        const over = await j.evaluate((e) => e.scrollWidth - e.clientWidth)
        if (over > 0) say(`wider than the screen by ${over}`)
        for (const f of await measure(page, lang)) say(f)
        const most = await j.evaluate((e) => e.scrollHeight - e.clientHeight)
        for (let y = 0; ; y = Math.min(y + h * 0.6, most)) {
          await j.evaluate((e, y) => (e.scrollTop = y), y)
          await page.waitForTimeout(150)
          for (const f of (await page.evaluate(scan, { at: Math.round(y), decor: DECOR, top: 0, bottom: h, asks: [], within: '[data-testid="journey"]' })) as { kind: string; detail: string }[]) say(`${f.kind}: ${f.detail}`)
          if (y === 0 || y >= most) await test.info().attach(`journey-${kind}-${lang}-${w}-${y ? 'foot' : 'top'}`, { body: await page.screenshot(), contentType: 'image/png' })
          if (y >= most) break
        }
        const [a, b] = [(await page.getByTestId('journey-start').boundingBox())!, (await page.getByTestId('journey-later').boundingBox())!]
        for (const x of [a, b]) if (x.height < 44 || x.x < 0 || x.x + x.width > w || x.y + x.height > h) say(`a button at ${JSON.stringify(x)}`)
        if (b.y - (a.y + a.height) < 8) say(`the buttons ${(b.y - (a.y + a.height)).toFixed(1)} apart`)
        await ctx.close()
      }
      expect([...new Set(bad)]).toEqual([])
    })
