// add174 #3 «كيف تُحسب المواقيت» with the question after a journey, and #15 the gentle reminder of the day's wird.
// - The prayer times page (the web build): the row «كيف تُحسب المواقيت» opens its sheet, which reads the method in use
//   (its name, the Fajr and Isha angles or Isha's minutes, Maghrib, the Asr of the chosen school, the minutes the
//   method adds), and its button opens the method sheet on each prayer's own minutes.
// - The question «يبدو أنك في مدينة أخرى، هل نحدّث المواقيت؟»: a located place (Riyadh) read again at the open with the
//   browser's emulated position in Jeddah (850 km): the card shows, the saved place and the times stay as they were
//   until «نعم، حدّثها»; «ليس الآن» is remembered (the same city is not asked about again); a move of 15 km asks nothing.
// - «التنبيهات» in the app's settings (the web build with Capacitor's platform set to «ios» and the native plugins
//   answered in the page, as v2-0072-alerts.spec.ts): the wird's reminder off by default, its prayer and minutes once
//   on, «بعد العصر بـ١٠ دقائق», and the plan carries it the minutes after the prayer chosen, with the same words.
//   BASE_URL=http://localhost:<port> [TW_SHOTS=<dir>] npx playwright test e2e/times-wird-1.3.spec.ts --project mobile
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { TIMES_EXPLAIN } from '../src/v2/daily/strings-times-explain'
import { TODAY } from '../src/v2/daily/strings-today'
import { WIRD_REMINDER_TEXT } from '../src/native/wird-reminder-strings'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block' })

type L = 'ar' | 'en' | 'ur'
const SHOTS = process.env.TW_SHOTS ?? ''
/** A shot of the element whole: a tall page (so a sheet, 88vh, holds it), the element just below the sheet's bar. */
const shot = async (el: Locator, name: string) => {
  if (!SHOTS) return
  const page = el.page()
  const vp = page.viewportSize()!
  await page.setViewportSize({ width: vp.width, height: 2400 })
  await page.waitForTimeout(250)
  await el.evaluate((e) => {
    e.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior })
    let s: HTMLElement | null = e.parentElement
    while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
    ;(s ?? document.scrollingElement)?.scrollBy({ top: -120, behavior: 'instant' as ScrollBehavior })
  })
  await page.waitForTimeout(250)
  const b = (await el.boundingBox())!
  await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: 0, y: Math.max(0, b.y - 12), width: vp.width, height: b.height + 24 } })
  await page.setViewportSize(vp)
  await page.waitForTimeout(200)
}
const quiet = (page: Page) => page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
async function axe(page: Page, selector: string) {
  const r = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`))
}
/** Lines that touch (CLAUDE.md §8): glyph boxes of one line running into the next line's, within each block. */
const touching = (el: Locator) =>
  el.evaluate((root) => {
    const out: string[] = []
    for (const b of [...root.querySelectorAll('li, p, h2, h3, button, span.row-label')].filter((b) => b.getBoundingClientRect().height > 0)) {
      const rects: DOMRect[] = []
      const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.textContent?.trim()) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        for (const x of r.getClientRects()) if (x.width >= 1) rects.push(x)
      }
      rects.sort((x, y) => x.top - y.top)
      const lines: DOMRect[] = []
      for (const x of rects) {
        const last = lines[lines.length - 1]
        if (last && Math.abs(x.top + x.height / 2 - (last.top + last.height / 2)) < Math.min(x.height, last.height) / 2) continue
        lines.push(x)
      }
      for (let i = 1; i < lines.length; i++) if (lines[i].top < lines[i - 1].bottom - 2) out.push(`${b.tagName} line ${i}: ${(b.textContent ?? '').slice(0, 30)}`)
    }
    return out
  })

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'gps' }
const RIYADH_CITY = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA', name: 'الرياض' }
const JEDDAH = { latitude: 21.5433, longitude: 39.1728 }
const LONDON = { lat: 51.508, lng: -0.126, timeZone: 'Europe/London', source: 'city', country: 'GB', name: 'London' }

async function seed(page: Page, lang: L, place: object, prayer?: object, extra: Record<string, string> = {}) {
  await page.addInitScript(
    ({ lang, place, prayer, extra }) => {
      if (sessionStorage.getItem('seeded')) return
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      if (prayer) localStorage.setItem('muslim.prayer.v1', JSON.stringify(prayer))
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v)
      sessionStorage.setItem('seeded', '1')
    },
    { lang, place, prayer, extra },
  )
}
const openTimes = async (page: Page) => {
  await page.goto('/today/times')
  await expect(page.getByTestId('times-explain-open')).toBeVisible()
}
const explainSheet = (page: Page) => page.getByRole('dialog').filter({ has: page.getByTestId('times-explain') })

test.describe('#3 «كيف تُحسب المواقيت»', () => {
  test.beforeEach(({ page }) => quiet(page))

  test('Umm al-Qura (Riyadh, automatic): 18.5°, Isha 90 minutes after Maghrib, Maghrib at sunset, the Asr of the majority', async ({ page }) => {
    const x = TIMES_EXPLAIN.ar
    await seed(page, 'ar', RIYADH_CITY)
    await openTimes(page)
    await page.getByTestId('times-explain-open').click()
    const sheet = explainSheet(page)
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('heading', { name: x.title })).toBeVisible()
    const body = sheet.getByTestId('times-explain')
    await expect(body).toHaveAttribute('data-method', 'UmmAlQura')
    await expect(body.locator('[data-fact="method"]')).toHaveText(x.method.replace('{m}', TODAY.ar.methods.UmmAlQura))
    await expect(body.locator('[data-fact="fajr"]')).toHaveText(x.fajr.replace('{a}', '١٨٫٥°'))
    await expect(body.locator('[data-fact="isha"]')).toHaveText(x.ishaInterval.replace('{n}', '٩٠'))
    await expect(body.locator('[data-fact="maghrib"]')).toHaveText(x.maghribSunset)
    await expect(body.locator('[data-fact="asr"]')).toHaveText(x.asrOne)
    await expect(body.locator('[data-fact="ramadan"]')).toHaveText(TODAY.ar.ramadanIsha)
    await expect(body.locator('[data-fact="adjust"]')).toHaveText(TODAY.ar.adjustHint)
  })

  test('Muslim World League with the Hanafi Asr: 18° and 17°, «الظهر +١», the Asr line follows the school chosen', async ({ page }) => {
    const x = TIMES_EXPLAIN.ar
    await seed(page, 'ar', LONDON, { v: 2, method: 'MuslimWorldLeague', asr: 'shafi' })
    await openTimes(page)
    await page.getByTestId('times-explain-open').click()
    let body = explainSheet(page).getByTestId('times-explain')
    await expect(body).toHaveAttribute('data-method', 'MuslimWorldLeague')
    await expect(body.locator('[data-fact="fajr"]')).toHaveText(x.fajr.replace('{a}', '١٨°'))
    await expect(body.locator('[data-fact="isha"]')).toHaveText(x.ishaAngle.replace('{a}', '١٧°'))
    await expect(body.locator('[data-fact="asr"]')).toHaveText(x.asrOne)
    await expect(body.locator('[data-fact="adds"]')).toContainText(TODAY.ar.prayers.dhuhr)
    await expect(body.locator('[data-fact="adds"] bdi')).toHaveText(['+١'])
    // London at 51.5° N: the high latitude line
    await expect(body.locator('[data-fact="highLat"]')).toHaveText(x.highLat)
    await page.keyboard.press('Escape')
    await expect(explainSheet(page)).toHaveCount(0)
    // the Hanafi Asr in the method sheet: the explainer's Asr line follows
    await page.getByRole('button', { name: new RegExp(TODAY.ar.methods.MuslimWorldLeague) }).first().click()
    await page.getByRole('dialog').getByText(TODAY.ar.asrHanafi).click()
    await page.keyboard.press('Escape')
    await page.getByTestId('times-explain-open').click()
    body = explainSheet(page).getByTestId('times-explain')
    await expect(body.locator('[data-fact="asr"]')).toHaveText(x.asrTwo)
  })

  test('the button «تعديل دقائق كل صلاة» opens the method sheet on each prayer’s minutes; the keyboard reaches it', async ({ page }) => {
    await seed(page, 'ar', RIYADH_CITY)
    await openTimes(page)
    await page.getByTestId('times-explain-open').focus()
    await page.keyboard.press('Enter')
    const sheet = explainSheet(page)
    const go = sheet.getByRole('button', { name: TODAY.ar.adjustOpen })
    await go.focus()
    await page.keyboard.press('Enter')
    await expect(explainSheet(page)).toHaveCount(0)
    const method = page.getByRole('dialog').filter({ hasText: TODAY.ar.methodTitle })
    await expect(method).toBeVisible()
    const fs = method.locator('#dt-adjust')
    await expect(fs).toBeFocused()
    await expect(fs.locator('legend')).toHaveText(TODAY.ar.adjustTitle)
    await expect(fs).toBeInViewport()
  })

  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`${lang}: AA contrast, names, no lines touching; the shot`, async ({ page }) => {
      await seed(page, lang, lang === 'ar' ? RIYADH_CITY : LONDON, lang === 'ar' ? undefined : { v: 2, method: 'MuslimWorldLeague', asr: 'shafi' })
      await openTimes(page)
      await page.getByTestId('times-explain-open').click()
      const sheet = explainSheet(page)
      await expect(sheet).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(await axe(page, '[data-testid="times-explain"]')).toEqual([])
      expect(await touching(sheet.getByTestId('times-explain'))).toEqual([])
      if (lang !== 'ar') await expect(sheet.locator('[data-fact="adds"] bdi')).toHaveAttribute('dir', 'ltr')
      await shot(sheet, `explain-sheet-${lang}`)
    })
})

test.describe('#3 the question after a journey', () => {
  // A phone in Riyadh or Jeddah keeps their clock. On a server's UTC clock every reading is in «another time zone» too, and
  // the question for a move of 15 km was the right answer (otherCity, daily/location.ts).
  test.use({ timezoneId: 'Asia/Riyadh' })
  test.beforeEach(async ({ page, context }) => {
    await quiet(page)
    await context.grantPermissions(['geolocation'])
  })
  const seedGps = (page: Page, lang: L = 'ar') => seed(page, lang, RIYADH, undefined, { 'muslim.place.gpsAt.v1': String(Date.now() - 4 * 3600_000) })
  const savedPlace = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.place.v1') ?? 'null'))
  const fajrText = (page: Page) => page.locator('.dt-card').filter({ hasText: TODAY.ar.prayers.fajr }).first().innerText()

  test('another city: the card shows, nothing changes by itself; «ليس الآن» hides it and is remembered', async ({ page, context }) => {
    const x = TIMES_EXPLAIN.ar
    await context.setGeolocation(JEDDAH)
    await seedGps(page)
    await openTimes(page)
    const before = await fajrText(page)
    const ask = page.getByTestId('city-ask')
    await expect(ask).toBeVisible({ timeout: 15_000 })
    await expect(ask).toContainText(x.cityAsk)
    await expect(ask.getByRole('button', { name: x.cityYes })).toBeVisible()
    await expect(ask.getByRole('button', { name: x.cityNo })).toBeVisible()
    // never applied by itself
    await page.waitForTimeout(1500)
    expect(await savedPlace(page)).toMatchObject({ lat: RIYADH.lat, lng: RIYADH.lng })
    expect(await fajrText(page)).toBe(before)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.place.pending.v1') ?? 'null'))).toMatchObject({ lat: JEDDAH.latitude, lng: JEDDAH.longitude })
    expect(await axe(page, '[data-testid="city-ask"]')).toEqual([])
    await shot(ask, 'city-card-ar')
    await ask.getByRole('button', { name: x.cityNo }).click()
    await expect(ask).toHaveCount(0)
    expect(await savedPlace(page)).toMatchObject({ lat: RIYADH.lat, lng: RIYADH.lng })
    expect(await fajrText(page)).toBe(before)
    // the next open, due again and still in Jeddah: not asked again
    await page.evaluate(() => localStorage.setItem('muslim.place.gpsAt.v1', String(Date.now() - 4 * 3600_000)))
    await page.reload()
    await expect(page.getByTestId('times-explain-open')).toBeVisible()
    await page.waitForTimeout(4000)
    await expect(page.getByTestId('city-ask')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('muslim.place.gpsAt.v1'))).not.toBeNull()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.place.declined.v1') ?? 'null'))).toMatchObject({ lat: JEDDAH.latitude })
    expect(await savedPlace(page)).toMatchObject({ lat: RIYADH.lat })
  })

  test('«نعم، حدّثها»: the place and the times become the new city’s', async ({ page, context }) => {
    await context.setGeolocation(JEDDAH)
    await seedGps(page)
    await openTimes(page)
    const before = await fajrText(page)
    const ask = page.getByTestId('city-ask')
    await expect(ask).toBeVisible({ timeout: 15_000 })
    await ask.getByTestId('city-ask-yes').click()
    await expect(ask).toHaveCount(0)
    await expect.poll(() => savedPlace(page)).toMatchObject({ lat: JEDDAH.latitude, lng: JEDDAH.longitude, source: 'gps' })
    await expect.poll(() => fajrText(page)).not.toBe(before)
  })

  test('a move of 15 km within the city: no question', async ({ page, context }) => {
    await context.setGeolocation({ latitude: RIYADH.lat + 0.135, longitude: RIYADH.lng })
    await seedGps(page)
    await openTimes(page)
    await page.waitForTimeout(5000)
    await expect(page.getByTestId('city-ask')).toHaveCount(0)
  })

  for (const lang of ['en', 'ur'] as const)
    test(`${lang}: the card, AA, the shot`, async ({ page, context }) => {
      await context.setGeolocation(JEDDAH)
      await seedGps(page, lang)
      await openTimes(page)
      const ask = page.getByTestId('city-ask')
      await expect(ask).toBeVisible({ timeout: 15_000 })
      await expect(ask).toContainText(TIMES_EXPLAIN[lang].cityAsk)
      expect(await axe(page, '[data-testid="city-ask"]')).toEqual([])
      expect(await touching(ask)).toEqual([])
      await shot(ask, `city-card-${lang}`)
    })
})

/** The iPhone app's native plugins, answered in the page; every call kept in window.__calls (v2-0072-alerts.spec.ts). */
async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.addInitScript(() => {
    const calls: { plugin: string; method: string; options: unknown }[] = []
    ;(window as unknown as { __calls: typeof calls }).__calls = calls
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: { status: () => ({ ready: {} }), prepare: () => ({ ok: true }), channels: () => ({ ready: {} }) },
      LocalNotifications: {
        checkPermissions: () => ({ display: 'granted' }),
        requestPermissions: () => ({ display: 'granted' }),
        getPending: () => ({ notifications: [] }),
        cancel: () => ({}),
        schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
        checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }),
      },
      // The iPhone's plan (alert-plan-ios.ts, AlertPlan.swift; b76322bcd, 7 Dec): the whole set in one apply, never the
      // plugin's schedule. Refused as AlertPlan.swift's `wanted` refuses: no whole, non-negative id or no numeric extra.at.
      AlertPlan: {
        apply: (o) => {
          const ns = (o as { notifications: { id?: unknown; extra?: { at?: unknown } }[] }).notifications
          const ok = ns.filter((n) => Number.isInteger(n.id) && (n.id as number) >= 0 && Number.isFinite(n.extra?.at))
          if (ok.length !== ns.length) throw new Error(`AlertPlan would refuse ${ns.length - ok.length}`)
          return { added: ok.length, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: 0 }
        },
        log: () => ({ text: '', count: 0 }),
        late: () => ({ count: 0, maxSec: 0 }),
      },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
    }
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, options: unknown) => {
        // kept once it is answered: what the phone would refuse was never set
        const answer = answers[plugin]?.[method]?.(options) ?? {}
        calls.push({ plugin, method, options })
        return answer
      },
      nativeCallback: () => 'cb',
    }
  })
}
type Note = { id: number; title: string; body: string; schedule: { at: string }; extra: { url: string; kind: string } }
const scheduled = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __calls: { plugin: string; method: string; options: { notifications?: unknown[] } }[] }).__calls
      .filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply')
      .flatMap((c) => c.options.notifications ?? []),
  ) as Promise<Note[]>

test.describe('#15 the wird’s reminder in «التنبيهات» (the app)', () => {
  test.beforeEach(async ({ page }) => {
    await quiet(page)
    await asIosApp(page)
  })
  const openAlerts = async (page: Page, lang: L = 'ar') => {
    await page.goto('/')
    await openSettings(page)
    const sec = page.getByTestId('alert-settings')
    await expect(sec).toBeVisible()
    const group = sec.getByTestId('alert-wird-group')
    await group.scrollIntoViewIfNeeded()
    return group
  }

  test('off by default, «بعد العصر بـ١٠ دقائق»; on: the prayers and the minutes; the plan carries it after the prayer chosen', async ({ page }) => {
    const w = WIRD_REMINDER_TEXT.ar
    // the bells on, by one the sound's sheet has asked already (it opens by itself once, over the settings' button)
    await seed(page, 'ar', RIYADH_CITY, undefined, { 'muslim.push.v1': JSON.stringify({ bells: ['asr', 'maghrib'], ward: false }), 'muslim.alertSound.v1': JSON.stringify({ prayer: 'system', asked: true }) })
    const group = await openAlerts(page)
    const sw = group.getByRole('switch', { name: w.title })
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(group.getByText('بعد العصر بـ١٠ دقائق', { exact: true })).toBeVisible()
    await expect(group.getByRole('radiogroup')).toHaveCount(0)
    await expect(group.getByText(w.note)).toHaveCount(0)
    await shot(group, 'alerts-wird-off-ar')
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.wirdReminder.v1') ?? 'null'))).toMatchObject({ on: true, prayer: 'asr', min: 10 })
    // the five prayers, Asr chosen; the minutes, 10 chosen
    const prayers = group.getByRole('radiogroup', { name: w.afterWhich })
    await expect(prayers.getByRole('radio')).toHaveText(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p) => TODAY.ar.prayers[p as 'fajr']))
    await expect(group.getByTestId('alert-wird-asr')).toHaveAttribute('aria-checked', 'true')
    await expect(group.getByTestId('alert-wird-min-10')).toHaveAttribute('aria-checked', 'true')
    await expect(group.getByText(w.note)).toBeVisible()
    // the plan: each wird reminder 10 minutes after that day's Asr, the same words, opening the wird
    await expect.poll(async () => (await scheduled(page)).filter((n) => n.extra?.kind === 'wird').length).toBeGreaterThan(0)
    let notes = await scheduled(page)
    const asrAt = new Set(notes.filter((n) => n.extra?.kind === 'asr').map((n) => new Date(n.schedule.at).getTime()))
    const wird = notes.filter((n) => n.extra?.kind === 'wird')
    for (const n of wird) {
      expect(n.body).toBe(w.body)
      expect(n.extra.url).toBe('/today/wird')
      expect(asrAt.has(new Date(n.schedule.at).getTime() - 10 * 60_000), n.schedule.at).toBe(true)
    }
    // Maghrib and 20 minutes
    await group.getByTestId('alert-wird-maghrib').click()
    await group.getByTestId('alert-wird-min-20').click()
    await expect(group.getByText('بعد المغرب بـ٢٠ دقيقة', { exact: true })).toBeVisible()
    await group.getByTestId('alert-wird-min-5').click()
    await expect(group.getByText('بعد المغرب بـ٥ دقائق', { exact: true })).toBeVisible()
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.wirdReminder.v1') ?? 'null'))).toMatchObject({ on: true, prayer: 'maghrib', min: 5 })
    await page.evaluate(() => ((window as unknown as { __calls: unknown[] }).__calls.length = 0))
    await group.getByTestId('alert-wird-min-15').click()
    await expect.poll(async () => (await scheduled(page)).filter((n) => n.extra?.kind === 'wird').length).toBeGreaterThan(0)
    notes = await scheduled(page)
    const maghribAt = new Set(notes.filter((n) => n.extra?.kind === 'maghrib').map((n) => new Date(n.schedule.at).getTime()))
    for (const n of notes.filter((n) => n.extra?.kind === 'wird')) expect(maghribAt.has(new Date(n.schedule.at).getTime() - 15 * 60_000), n.schedule.at).toBe(true)
    // off: the choices hide, the plan drops it
    await page.evaluate(() => ((window as unknown as { __calls: unknown[] }).__calls.length = 0))
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(group.getByRole('radiogroup')).toHaveCount(0)
    await expect.poll(async () => (await scheduled(page)).length).toBeGreaterThan(0)
    expect((await scheduled(page)).filter((n) => n.extra?.kind === 'wird')).toEqual([])
  })

  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`${lang}: AA contrast, names, no lines touching; the shots off and on`, async ({ page }) => {
      const w = WIRD_REMINDER_TEXT[lang]
      await seed(page, lang, RIYADH_CITY)
      const group = await openAlerts(page, lang)
      await expect(group.getByRole('switch', { name: w.title })).toHaveAttribute('aria-checked', 'false')
      await shot(group, `alerts-wird-off-${lang}`)
      await group.getByRole('switch', { name: w.title }).click()
      await expect(group.getByRole('radiogroup', { name: w.afterWhich })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(await axe(page, '[data-testid="alert-wird-group"]')).toEqual([])
      expect(await touching(group)).toEqual([])
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(sw).toBeLessThanOrEqual(1)
      await shot(group, `alerts-wird-on-${lang}`)
    })
})
