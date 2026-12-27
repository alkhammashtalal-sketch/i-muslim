// Item ب10 of release 1.3 (add-on 0072-add160 §ب10), at 390 px:
//   1. one adhkar page: «المواقف» a tab of it (ar, en, fr), its situations opening whole and «back» returning to the tab;
//   2. the old addresses (/mawaqif, the home card, /mawaqif/auto in a browser) open that tab;
//   3. «التنبيهات» in the iPhone app (Capacitor's platform faked as e2e/v2-0072-reminders.spec.ts): the calendar's seasons
//      off by default, on from one tap, each season's own switch, and what is handed to the system;
//   4. the page a season's reminder opens: its hadiths from the app's own copy, with their grade and link.
// Run on the app's own build (its offline copy answers the hadiths with no network):
//   cd web && npm run build:native && npx vite preview --port <p>
//   BASE_URL=http://127.0.0.1:<p> SHOTS=<dir> npx playwright test e2e/adhkar-merge-1.3.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import data from '../../data/mawaqif.json' with { type: 'json' }
import { MAWAQIF } from '../src/v2/daily/mawaqif/strings-mawaqif'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

/** The build whose copy answers the hadiths, told by its own policy tag (as icloud7-1.3.spec.ts). */
const isNativeBuild = async (request: import('@playwright/test').APIRequestContext) => /http-equiv="Content-Security-Policy"/.test(await (await request.get('/')).text())
// At 390 px (item ب10): the phone project, as the run line above says.
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
const SHOTS = process.env.SHOTS ?? ''
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}
const SITS = (data as unknown as { situations: { id: string; name: Record<string, string> }[] }).situations
// No request leaves the page: the adhkar and the hadiths come from the build's offline copy.
const offline = (page: Page) => Promise.all([page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort()), page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())])

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`${lang}: one adhkar page, «${MAWAQIF[lang].grid}» a tab of it; a situation opens whole and back returns to the tab`, async ({ page }) => {
    await offline(page)
    await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
    const chip = page.getByTestId('chip-mawaqif')
    await expect(chip).toHaveText(MAWAQIF[lang].grid)
    // after the three lists (add-on 0072-add279 §2: «أذكار الليل» the third)
    const chips = await page.locator('.tool-chip').allTextContents()
    expect(chips.indexOf(MAWAQIF[lang].grid)).toBe(3)
    await expect(page.locator('main .tool-card').first()).toBeVisible()
    await shot(page, `${lang}-adhkar-morning-390`)
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(new RegExp(`/today/adhkar\\?lang=${lang}&part=mawaqif$`))
    const tiles = page.locator('[data-testid="mawaqif-tab"] .mq-tile')
    await expect(tiles).toHaveCount(SITS.length)
    expect(await tiles.allTextContents()).toEqual(SITS.map((s) => s.name[lang]))
    // in a browser, no «افتحها تلقائيًا» (add-on 0072-add61 §2)
    await expect(page.getByTestId('mawaqif-auto')).toHaveCount(0)
    // nothing wider than the screen
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await shot(page, `${lang}-adhkar-mawaqif-tab-390`)
    await page.getByTestId('mq-travel').click()
    await expect(page).toHaveURL(/\/mawaqif\/travel/)
    await expect(page.locator('.mq-card')).toBeVisible()
    await page.locator('.dt-head button').click()
    await expect(page).toHaveURL(new RegExp(`/today/adhkar\\?lang=${lang}&part=mawaqif$`))
    await expect(page.getByTestId('chip-mawaqif')).toHaveAttribute('aria-pressed', 'true')
    // another chip: the address names it, or none
    await page.locator('.tool-chip').first().click()
    await expect(page).toHaveURL(new RegExp(`/today/adhkar\\?lang=${lang}&part=morning$`))
  })
}

test('the old addresses open the tab: /mawaqif, the home card, /mawaqif/auto in a browser; a situation keeps its page', async ({ page }) => {
  await offline(page)
  await page.goto('/mawaqif?lang=en')
  await expect(page).toHaveURL(/\/today\/adhkar\?lang=en&part=mawaqif$/)
  await expect(page.locator('.mq-tile')).toHaveCount(SITS.length)
  await page.goto('/mawaqif/auto?lang=ar')
  await expect(page).toHaveURL(/\/today\/adhkar\?lang=ar&part=mawaqif$/)
  await page.goto('/?lang=ar')
  const card = page.getByTestId('home-mawaqif')
  await card.scrollIntoViewIfNeeded()
  await card.click()
  await expect(page).toHaveURL(/\/today\/adhkar\?lang=ar&part=mawaqif$/)
  await expect(page.getByTestId('chip-mawaqif')).toHaveAttribute('aria-pressed', 'true')
  // the widgets', Siri's and NFC's links: imuslim://mawaqif/<situation>?step=<stage>
  await page.goto('/mawaqif/travel?step=dua&lang=ar')
  await expect(page.getByTestId('stage-dua')).toHaveAttribute('aria-pressed', 'true')
  await shot(page, 'ar-old-route-situation-390')
})

type Sched = { id: number; title: string; body: string; extra: { kind: string; url: string }; schedule: { at: string | Date } }
type Call = { plugin: string; method: string; options: { notifications?: Sched[] } }

/** The iPhone app (as e2e/v2-0072-reminders.spec.ts): Riyadh, 12 June 2027 at 10:00, Tasu‘a 1449 on the 14th. */
async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.clock.install({ time: new Date('2027-06-12T10:00:00+03:00') })
  await offline(page)
  await page.addInitScript(() => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'الرياض' }))
    const calls: Call[] = []
    ;(window as unknown as { __calls: Call[] }).__calls = calls
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: { status: () => ({ ready: {} }), prepare: () => ({ ok: true }), channels: () => ({ ready: {} }) },
      TasbihSession: { available: () => ({ supported: true, enabled: true }), active: () => ({ active: false }) },
      LocalNotifications: {
        checkPermissions: () => ({ display: localStorage.getItem('test.perm') ?? 'prompt' }),
        requestPermissions: () => (localStorage.setItem('test.perm', 'granted'), { display: 'granted' }),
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
        calls.push({ plugin, method, options } as Call)
        return answer
      },
      nativeCallback: () => 'cb',
    }
  })
}
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: Call[] }).__calls)
const lastSchedule = async (page: Page) => (await calls(page)).filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').pop()?.options.notifications ?? []

test('settings: the calendar’s seasons turned off on the first opening’s page (past-welcome.ts), on from one tap, a season off by its own switch', async ({ page }) => {
  await asIosApp(page)
  await page.goto('/?lang=ar')
  await openSettings(page)
  const sec = page.getByTestId('alert-settings')
  await expect(sec).toBeVisible()
  const main = sec.getByTestId('alert-occasions')
  await expect(main).toHaveAttribute('aria-checked', 'false')
  await expect(sec.getByText('مساء اليوم الذي قبل كل موسم، الساعة ٨:٠٠ م، بتاريخ التقويم في التطبيق')).toBeVisible()
  await expect(sec.locator('[data-testid^="alert-occasion-"]')).toHaveCount(0)
  expect((await calls(page)).filter((c) => c.method === 'requestPermissions')).toHaveLength(0)
  await main.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot(page, 'ar-settings-off-390')
  await main.click()
  await expect(main).toHaveAttribute('aria-checked', 'true')
  expect((await calls(page)).filter((c) => c.method === 'requestPermissions')).toHaveLength(1)
  const seasons = sec.locator('[data-testid^="alert-occasion-"]')
  await expect(seasons).toHaveCount(7)
  for (const s of await seasons.all()) await expect(s).toHaveAttribute('aria-checked', 'true')
  await expect(sec.getByText('وللأيام البيض والاثنين والخميس تذكيرهما أعلاه')).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('muslim.occasions.v1'))).toBe('{"on":true,"off":[]}')
  let ns = await lastSchedule(page)
  const occ = ns.filter((n) => n.extra.kind === 'occasion')
  expect(occ.map((n) => [n.title, n.body, n.extra.url])).toEqual([
    ['تاسوعاء', 'غدًا تاسوعاء، التاسع من المحرم، بحسب التقويم', '/today/reminder/tasua'],
    ['عاشوراء', 'غدًا عاشوراء، العاشر من المحرم، بحسب التقويم', '/today/reminder/ashura'],
  ])
  expect(new Date(occ[0].schedule.at).toISOString()).toBe('2027-06-13T17:00:00.000Z')
  await sec.getByTestId('alert-occasion-arafah').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot(page, 'ar-settings-on-390')
  // Tasu‘a off: ‘Ashura alone
  await sec.getByTestId('alert-occasion-tasua').click()
  await expect(sec.getByTestId('alert-occasion-tasua')).toHaveAttribute('aria-checked', 'false')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('muslim.occasions.v1'))).toBe('{"on":true,"off":["tasua"]}')
  ns = await lastSchedule(page)
  expect(ns.filter((n) => n.extra.kind === 'occasion').map((n) => n.extra.url)).toEqual(['/today/reminder/ashura'])
  // the switch off: none, and the seasons' switches hidden
  await main.click()
  await expect(main).toHaveAttribute('aria-checked', 'false')
  await expect(seasons).toHaveCount(0)
})

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`${lang}: the page a season's reminder opens: its hadiths whole, their grade and link, the calendar's sighting line`, async ({ page, request }) => {
    test.skip(!(await isNativeBuild(request)), 'the app’s own build only (npm run build:native): its copy of the hadiths is made from data/processed, outside git')
    // the app, as a tapped notification opens it: its hadiths from the app's own copy, no network
    await asIosApp(page)
    await page.goto(`/today/reminder/ashura?lang=${lang}`)
    const p = page.getByTestId('occasion-page')
    await expect(p).toBeVisible()
    for (const id of ['10121', '65874']) {
      const h = page.getByTestId(`occasion-hadith-${id}`)
      await expect(h.locator('.tool-text p[lang="ar"]')).toBeVisible()
      await expect(h.locator('.tool-badge')).toHaveText('صحيح')
    }
    // the fasting calendar's quote marked in the long hadith of Abu Qatada, its text unchanged
    await expect(page.getByTestId('occasion-hadith-65874').locator('mark')).toContainText('عَاشُورَاءَ')
    if (lang !== 'ar') await expect(page.getByTestId('occasion-hadith-10121').locator('.tool-tr')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await shot(page, `${lang}-occasion-ashura-390`)
  })
}
