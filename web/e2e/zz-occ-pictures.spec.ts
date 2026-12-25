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

async function open(first: Page, at: string, route: string, width: number, o: { look?: string; big?: boolean; offline?: boolean; eids?: object } = {}) {
  const page = await first.context().newPage()
  const [h, top] = TOP[width]
  await page.setViewportSize({ width, height: h })
  const cdp = await page.context().newCDPSession(page)
  const bottom = top > 20 ? 34 : 0
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
  await page.clock.setFixedTime(new Date(`${at}:00+03:00`))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: o.eids ?? EIDS } }))
  await page.addInitScript(
    ([p, look, big]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('muslim.welcome.v1', '1')
      // (the pages of a test share their storage)
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
      else localStorage.removeItem('muslim.occasions.look.v1')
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
async function home(first: Page, at: string, lang: string, width: number, o: { look?: string; big?: boolean; eids?: object } = {}) {
  const p = await open(first, at, `/?lang=${lang}`, width, o)
  // the welcome stands over the home at a launch
  const start = p.locator('[data-testid=welcome-start]')
  if (await start.isVisible().catch(() => false)) await start.click()
  await p.waitForSelector('[data-testid=mihrab-next]')
  await p.waitForTimeout(600)
  await shot(p, `home-${at.replace(/:/g, '')}-${lang}-${width}${o.look ? `-look-${o.look}` : ''}${o.big ? '-200' : ''}`)
  await p.close()
}

test('home: the two Eids', async ({ page }) => {
  test.setTimeout(600_000)
  for (const w of [375, 390]) for (const lang of ['ar', 'en', 'tl']) for (const at of ['2027-03-09T10:00', '2027-05-16T10:00']) for (const look of ['', 'off']) await home(page, at, lang, w, { look })
})
test('the evening of the 29th of Ramadan, nothing said', async ({ page }) => {
  test.setTimeout(600_000)
  for (const lang of ['ar', 'en']) await home(page, '2027-03-08T18:50', lang, 390, { eids: {} })
  const p = await open(page, '2027-03-08T18:50', '/today/ramadan?lang=ar', 390, { eids: {} })
  await p.waitForSelector('[data-testid=ramadan-mihrab]')
  await shot(p, 'ramadan-doubt-ar-390')
  expect(await p.locator('[data-testid=ramadan-head]').getAttribute('data-phase')).toBe('off')
})
