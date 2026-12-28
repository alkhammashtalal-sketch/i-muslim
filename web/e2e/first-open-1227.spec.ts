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
const asked = async (page: Page) => (await calls(page)).filter((c) => /^(requestPermissions|authorize|ask)$/.test(c.method)).map((c) => c.plugin)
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
/** From its top to its foot, half a screen at a time, §8's rules on what is up (rules-screens-1225's own walk): the page, or `within`,
 *  a layer over it. `bottom` is the phone's safe area at the foot (none here), not a height: given the screen's it looks at nothing. */
async function walk(page: Page, lang: string, within?: string, seen?: (y: number, most: number) => Promise<void>) {
  const found = new Set(await measure(page, lang))
  const box = await page.evaluateHandle((within) => {
    const top = within ? document.querySelector(within)! : document
    const all = [...top.querySelectorAll('*'), ...(within ? [top as Element] : [])].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
    all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
    return (all[0] ?? (within ? top : document.scrollingElement)) as Element
  }, within)
  const most = await box.evaluate((e) => e.scrollHeight - e.clientHeight)
  const step = Math.max(200, Math.floor(page.viewportSize()!.height / 2))
  for (let y = 0; ; y = Math.min(most, y + step)) {
    await box.evaluate((e, y) => void (e.scrollTop = y), y)
    await page.waitForTimeout(150)
    for (const f of (await page.evaluate(scan, { at: Math.round(y), decor: DECOR, top: 0, bottom: 0, asks: [], within })) as { kind: string; detail: string }[]) found.add(`${f.kind}: ${f.detail}`)
    await seen?.(y, most)
    if (y >= most) break
  }
  await box.evaluate((e) => void (e.scrollTop = 0))
  return found
}
/** What a screen reader and a weak eye would stop at, on what is up. */
async function axe(page: Page, within?: string) {
  let a = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  if (within) a = a.include(within)
  return (await a.analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').flatMap((v) => v.nodes.map((n) => `axe ${v.id}: ${n.target.join(' ')}`))
}
/** Both, but what is known and answered (rules-screens-1225-known.json). */
async function sound(page: Page, name: string, lang: string) {
  const sheet = (await page.locator('dialog[open]').count()) ? 'dialog[open]' : undefined
  const found = [...(await walk(page, lang, sheet)), ...(await axe(page, sheet))]
  return found.filter((f) => !KNOWN.some((k) => letsOff(k, name, 'ornate', f)))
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
  expect(await asked(page)).toEqual(['PlaceAsk', 'LocalNotifications', 'AdhanAlarm'])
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
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    // it is all on: what follows is measured with its rows open
    for (const k of ['morning', 'evening', 'friday', 'nameDay', 'occasions']) await expect(alerts.getByTestId(`alert-${k}`), k).toHaveAttribute('aria-checked', 'true')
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

// the page at its longest: iOS 26, nothing allowed yet, on an update and on a new install; its light is the night's while no place is kept,
// so an update that kept its place stands beside them, on the day's paper
for (const [w, h] of [
  [320, 568],
  [390, 844],
] as const)
  for (const kind of ['upgrade', 'fresh', 'by day'] as const)
    test(`the page at its longest: nothing past its side, cut, glued or a card in a card, and both buttons whole, in six languages (${kind}, ${w})`, async ({ browser }) => {
      test.setTimeout(300_000)
      const bad: string[] = []
      for (const lang of ['ar', 'en', 'de', 'ur', 'ta', 'bn']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: NOTHING, baseURL: process.env.BASE_URL })
        const page = await ctx.newPage()
        await asPhone(page, { notifications: 'prompt', place: 'prompt', alarmKit: true })
        await at(page)
        if (kind !== 'fresh') await before(page, lang, kind === 'by day')
        await page.goto(`/?lang=${lang}`)
        await start(page)
        const j = page.getByTestId('journey')
        await expect(j).toHaveAttribute('data-kind', kind === 'fresh' ? 'fresh' : 'upgrade')
        if (kind === 'by day') await expect(j).not.toHaveAttribute('data-light', 'night')
        else await expect(j).toHaveAttribute('data-light', 'night')
        await expect(j).toHaveAttribute('lang', lang)
        await expect(j.getByTestId('journey-fajr')).toBeVisible()
        await expect(j.getByTestId('journey-perms')).toBeVisible()
        if (kind !== 'by day') await expect(j.getByTestId('journey-perms').getByRole('listitem')).toHaveCount(3)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        const say = (x: string) => bad.push(`${lang}: ${x}`)
        // its own scroller: the page behind it is never the wider
        const sc = j.locator('.jr-sc')
        const over = await sc.evaluate((e) => e.scrollWidth - e.clientWidth)
        if (over > 0) say(`wider than the screen by ${over}`)
        const seen = async (y: number, most: number) => {
          if (y === 0 || y >= most) await test.info().attach(`journey-${kind.replace(' ', '-')}-${lang}-${w}-${y ? 'foot' : 'top'}`, { body: await page.screenshot(), contentType: 'image/png' })
        }
        for (const f of await walk(page, lang, '[data-testid="journey"]', seen)) say(f)
        if (w === 390) for (const f of await axe(page, '[data-testid="journey"]')) say(f)
        // the measure sees what it is there for: two buttons set 3 px apart are found
        if (lang === 'ar') {
          await j.evaluate((e) => {
            const p = document.createElement('p')
            p.id = 'planted'
            p.style.cssText = 'position:absolute;inset-block-start:200px;inset-inline-start:24px;margin:0;display:flex;gap:3px;z-index:9'
            p.innerHTML = '<button style="background:#fff;color:#000;height:44px;width:80px">1</button><button style="background:#fff;color:#000;height:44px;width:80px">2</button>'
            e.append(p)
          })
          expect([...(await walk(page, lang, '[data-testid="journey"]'))], 'the planted pair').toContain('near: button and button 3.0 px apart')
          await j.evaluate(() => document.getElementById('planted')!.remove())
        }
        await sc.evaluate((e) => (e.scrollTop = e.scrollHeight))
        const [a, b] = [(await page.getByTestId('journey-start').boundingBox())!, (await page.getByTestId('journey-later').boundingBox())!]
        for (const x of [a, b]) if (x.height < 44 || x.x < 0 || x.x + x.width > w || x.y + x.height > h) say(`a button at ${JSON.stringify(x)}`)
        if (b.y - (a.y + a.height) < 8) say(`the buttons ${(b.y - (a.y + a.height)).toFixed(1)} apart`)
        await ctx.close()
      }
      expect([...new Set(bad)]).toEqual([])
    })

// the phone's clock over the page (CLAUDE.md §8, «حتى لا يتكرر» 4): what moves up is gone before it, softly. Seen on the iPhone 17 Pro Max
// (run 52050805569): the page's own words ran through 9:41. The status area and the home indicator are the phone's own here
for (const [w, h, top, foot] of [
  [320, 568, 20, 0],
  [390, 844, 47, 34],
  [440, 660, 62, 34],
] as const)
  for (const kind of ['by day', 'fresh'] as const)
    test(`nothing of the page passes under the clock: the status area is the same at rest and moved, and the words melt under it (${kind}, ${w})`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: NOTHING, baseURL: process.env.BASE_URL })
      const page = await ctx.newPage()
      await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, bottom: foot, left: 0, right: 0 } } as never)
      await asPhone(page, { notifications: 'prompt', place: 'prompt', alarmKit: true })
      await at(page)
      if (kind === 'by day') await before(page, 'ar')
      await page.goto('/?lang=ar')
      await start(page)
      await expect(page.getByTestId('journey-perms')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(800)
      const sc = page.locator('.jr-sc')
      const area = () => page.screenshot({ clip: { x: 0, y: 0, width: w, height: top } })
      const move = async (y: number) => {
        await sc.evaluate((e, y) => void (e.scrollTop = y), y)
        await page.waitForTimeout(300)
      }
      const mask = () => sc.evaluate((e) => getComputedStyle(e).maskImage)
      const rest = await area()
      expect(await mask(), 'nothing over the page at rest').toBe('none')
      const most = await sc.evaluate((e) => e.scrollHeight - e.clientHeight)
      expect(most, 'the page is longer than this screen').toBeGreaterThan(40)
      for (const y of [40, Math.round(most / 2), most]) {
        await move(y)
        expect((await area()).equals(rest), `the status area at ${y}`).toBe(true)
        expect(await mask(), `the melt at ${y}`).toBe(`linear-gradient(rgba(0, 0, 0, 0), rgb(0, 0, 0) ${Math.min(24, top)}px)`)
      }
      await test.info().attach(`journey-clock-${kind.replace(' ', '-')}-${w}`, { body: await page.screenshot(), contentType: 'image/png' })
      // the page's end clear of the home indicator
      const last = (await page.locator('.jr-note').boundingBox())!
      expect(last.y + last.height, 'the last line over the home indicator').toBeLessThanOrEqual(h - foot)
      // and the measure sees it: the scroller under the clock, as it was, and the words are in the status area
      await page.addStyleTag({ content: `.jr { padding-top: 0 !important } .jr-sc { -webkit-mask-image: none !important; mask-image: none !important }` })
      let same = 0
      for (const y of [60, 90, 120]) {
        await move(Math.min(most, y))
        if ((await area()).equals(rest)) same++
      }
      expect(same, 'as it was: the words under the clock').toBe(0)
      await ctx.close()
    })
