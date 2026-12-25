import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

// Pictures alone, on a branch that is never merged: the occasions' look as a phone draws it (the list at the end of the
// independent review of 25 December). The built app: (in web/) npx vite build && npx vite preview --port 5291 &   then
//   SHOTS=<dir> BASE_URL=http://localhost:5291 npx playwright test e2e/zz-occ-pictures.spec.ts --project=mobile

test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', deviceScaleFactor: 2 })
const DIR = process.env.SHOTS || 'zz-shots'
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
const TOP: Record<number, [number, number]> = { 320: [640, 0], 375: [667, 20], 390: [844, 47], 440: [956, 62] }

async function open(first: Page, at: string, route: string, width: number, o: { look?: string; big?: boolean; offline?: boolean } = {}) {
  const page = await first.context().newPage()
  const [h, top] = TOP[width]
  await page.setViewportSize({ width, height: h })
  const cdp = await page.context().newCDPSession(page)
  const bottom = top > 20 ? 34 : 0
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
  await page.clock.setFixedTime(new Date(`${at}:00+03:00`))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
  await page.addInitScript(
    ([p, look, big]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('muslim.welcome.v1', '1')
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
      if (!big) return
      const apply = () => (document.documentElement ? (document.documentElement.style.setProperty('font-size', '200%', 'important'), true) : false)
      if (!apply()) new MutationObserver((_, m) => apply() && m.disconnect()).observe(document, { childList: true })
    },
    [RIYADH, o.look ?? '', !!o.big] as const,
  )
  await page.goto(route)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  return page
}
async function shot(page: Page, name: string) {
  fs.mkdirSync(DIR, { recursive: true })
  await page.waitForTimeout(900)
  await page.screenshot({ path: path.join(DIR, `${name}.png`), animations: 'disabled' })
}
async function home(first: Page, at: string, lang: string, width: number, o: { look?: string; big?: boolean } = {}) {
  const p = await open(first, at, `/?lang=${lang}`, width, o)
  // the welcome stands over the home at a launch
  const start = p.locator('[data-testid=welcome-start]')
  if (await start.isVisible().catch(() => false)) await start.click()
  await p.waitForSelector('[data-testid=mihrab-next]')
  await p.waitForTimeout(600)
  await shot(p, `home-${at.replace(/:/g, '')}-${lang}-${width}${o.look ? `-look-${o.look}` : ''}${o.big ? '-200' : ''}`)
  await p.close()
}

test('home: the eve, the first nights and the last ten', async ({ page }) => {
  test.setTimeout(600_000)
  for (const w of [375, 390, 440]) for (const at of ['2027-02-07T18:30', '2027-02-07T21:30', '2027-02-08T21:30']) await home(page, at, 'ar', w)
  for (const at of ['2027-02-15T21:00', '2027-02-28T22:00']) await home(page, at, 'ar', 390)
})
test('home: Ramadan by day', async ({ page }) => {
  test.setTimeout(600_000)
  for (const w of [320, 375, 440]) for (const lang of ['ar', 'ur', 'en']) for (const at of ['2027-02-08T10:00', '2027-02-08T16:30']) await home(page, at, lang, w)
})
test('home: the two Eids', async ({ page }) => {
  test.setTimeout(600_000)
  for (const w of [375, 390]) for (const lang of ['ar', 'en', 'tl']) for (const at of ['2027-03-09T10:00', '2027-05-16T10:00']) for (const look of ['', 'off']) await home(page, at, lang, w, { look })
})
test('home: text at 200 %', async ({ page }) => {
  test.setTimeout(600_000)
  for (const w of [320, 390]) for (const lang of ['ar', 'ur']) for (const at of ['2027-02-08T16:30', '2027-03-09T10:00']) await home(page, at, lang, w, { big: true })
})
for (const lang of ['ar', 'en', 'ta'])
  test(`the Ramadan page, ${lang}: at rest and moved`, async ({ page }) => {
    test.setTimeout(600_000)
    for (const w of [375, 440])
      for (const at of ['2026-12-25T10:00', '2026-12-25T21:00', '2027-02-15T10:00', '2027-02-15T21:00']) {
        const p = await open(page, at, `/today/ramadan?lang=${lang}`, w)
        await p.waitForSelector('[data-testid=ramadan-mihrab]')
        for (const y of [0, 300, 800]) {
          await p.evaluate((to) => {
            const long = [...document.querySelectorAll<HTMLElement>('[data-testid=ramadan-page], .column, main')].find((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) ?? document.scrollingElement!
            long.scrollTop = to
          }, y)
          await shot(p, `ramadan-${at.replace(/:/g, '')}-${lang}-${w}-y${y}`)
        }
        await p.close()
      }
  })
test('the Ramadan page with no internet, and the settings’ row', async ({ page }) => {
  test.setTimeout(600_000)
  for (const at of ['2026-12-25T10:00', '2026-12-25T21:00']) {
    const p = await open(page, at, '/today/ramadan?lang=ar', 390)
    await p.waitForSelector('[data-testid=ramadan-mihrab]')
    await p.context().setOffline(true)
    await p.evaluate(() => window.dispatchEvent(new Event('offline')))
    await shot(p, `ramadan-offline-${at.replace(/:/g, '')}`)
    await p.context().setOffline(false)
    await p.close()
  }
  for (const w of [320, 390])
    for (const lang of ['ar', 'ur', 'de']) {
      const h = await open(page, '2027-02-15T10:00', `/?lang=${lang}`, w)
      const start = h.locator('[data-testid=welcome-start]')
      if (await start.isVisible().catch(() => false)) await start.click()
      await h.locator('[data-testid=mihrab-settings]').click()
      const row = h.locator('[data-testid=set-occasion-look]')
      await row.waitFor({ timeout: 20_000 })
      await row.scrollIntoViewIfNeeded()
      await shot(h, `settings-${lang}-${w}`)
      await h.close()
    }
  expect(true).toBe(true)
})
