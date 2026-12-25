// B12 (relay/w1/topics/times-premium.md): the premium times, month and Ramadan screens on a build with
// VITE_POLISH_TIMES=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named
// in the shots), with a fake clock:
//   1 the times equal the classic screen's letter for letter, in 8 cities (Riyadh, Makkah, Tromsø, Sydney, Jakarta,
//     Cairo, London, New York) on 3 dates (13 December 2026, 20 February 2027 in Ramadan, 21 June 2027): the six times
//     and the night's four, the month's table and Ramadan's (the classic build at OLD_URL, VITE_POLISH_TIMES off; the
//     month table's «ص/م», left out in the new, taken off the old before comparing; Ramadan's kept, compared whole);
//   2 one «الآن» at a time, on the prayer whose time is current, before Fajr, at Dhuhr, at Asr and after Isha; and the
//     classic build's rows never marked twice;
//   3 the card's sky at those moments: night or day, the ring at the next prayer, the sun between Dhuhr's and Asr's marks
//     at noon, none by night; the path from Fajr at the right in Arabic and Urdu, at the left in English;
//   4 every framed word and icon centred by its ink (helpers/ink.ts, ≤ 1.5 px or 4% of the frame), no text under 13 px,
//     no target under 44;
//   5 the shots: both phones × Arabic, English, Urdu × before Fajr (night), noon (day), after Isha (night), the scrolled
//     page, the month and Ramadan.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_TIMES=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   npx vite build --mode native --outDir <off> && npx vite preview --mode native --outDir <off> --port <p2>
//   BASE_URL=http://localhost:<p> OLD_URL=http://localhost:<p2> SHOTS=<dir> npx playwright test e2e/times-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { TP_FRAME_SELECTOR } from '../src/v2/polish/times/frames'
import { PRAYER_NOW } from '../src/v2/daily/strings-prayer-now'
import { ORNATE } from '../playwright.config'

test.use({ storageState: ORNATE })

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.setTimeout(600_000)

const BASE = process.env.BASE_URL ?? ''
const OLD = process.env.OLD_URL ?? ''
const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, dpr: 3 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, dpr: 2 },
] as const
type Device = (typeof DEVICES)[number]
type L = 'ar' | 'en' | 'ur'
type City = { key: string; lat: number; lng: number; timeZone: string; name: string; source: 'city'; country: string }
const CITIES: City[] = [
  { key: 'riyadh', lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'Riyadh', source: 'city', country: 'SA' },
  { key: 'makkah', lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'Makkah', source: 'city', country: 'SA' },
  { key: 'tromso', lat: 69.6496, lng: 18.956, timeZone: 'Europe/Oslo', name: 'Tromsø', source: 'city', country: 'NO' },
  { key: 'sydney', lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney', name: 'Sydney', source: 'city', country: 'AU' },
  { key: 'jakarta', lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', name: 'Jakarta', source: 'city', country: 'ID' },
  { key: 'cairo', lat: 30.0444, lng: 31.2357, timeZone: 'Africa/Cairo', name: 'Cairo', source: 'city', country: 'EG' },
  { key: 'london', lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'London', source: 'city', country: 'GB' },
  { key: 'newyork', lat: 40.7128, lng: -74.006, timeZone: 'America/New_York', name: 'New York', source: 'city', country: 'US' },
]
// noon at each date, in UTC: the city's own day whatever its zone (fixtures of the test, not times of the app)
const DATES = ['2026-12-13', '2027-02-20', '2027-06-21']
const RIYADH = CITIES[0]
// The four moments of the item (Riyadh, +03:00): before Fajr, Dhuhr, Asr, after Isha; the board's noon and night.
const MOMENTS = [
  { key: 'before-fajr', at: '2026-12-13T04:30:00+03:00', current: null, next: 0, night: true },
  { key: 'noon', at: '2026-12-13T12:30:00+03:00', current: 'dhuhr', next: 2, night: false },
  { key: 'asr', at: '2026-12-13T15:30:00+03:00', current: 'asr', next: 3, night: false },
  { key: 'after-isha', at: '2026-12-13T21:38:00+03:00', current: 'isha', next: 0, night: true },
] as const

// the classic screen's lapis tint at each moment: the next prayer's row when it is today's (tomorrow's Fajr after Isha is not)
const CLASSIC_NEXT: Record<string, string[]> = { 'before-fajr': ['fajr'], noon: ['asr'], asr: ['maghrib'], 'after-isha': [] }

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function newPage(browser: Browser, d: Device, timezoneId: string) {
  const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.dpr, isMobile: true, hasTouch: true, timezoneId, serviceWorkers: 'block', bypassCSP: true })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  return page
}

async function open(page: Page, base: string, url: string, lang: L, at: string, city: City, fontSize: 'md' | 'lg' = 'md') {
  await page.clock.setFixedTime(new Date(at))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(
    ([l, c, f]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: f, simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(c))
    },
    // the place as the app keeps it after a search in that language (no Latin name inside Arabic or Urdu)
    [lang, city.key === 'riyadh' && lang !== 'en' ? { ...city, name: 'الرياض' } : city, fontSize] as const,
  )
  await page.addLocatorHandler(page.getByTestId('welcome-start'), (s) => s.click())
  await page.goto(`${base}${url}`)
  await page.evaluate(() => document.fonts.ready)
}

const noPeriod = (s: string) => s.replace(/[\s ]*(AM|PM|ص|م)$/u, '').trim()
const texts = (page: Page, sel: string) => page.locator(sel).allInnerTexts()

// ── 1 the times, letter for letter, against the classic build ──
test.describe('1 equality with the classic screen', () => {
  test.skip(!OLD, 'needs OLD_URL, the classic build')
  for (const city of CITIES)
    test(`1 ${city.key}: the day's ten times, the month and Ramadan, ar and en`, async ({ browser }) => {
      const page = await newPage(browser, DEVICES[0], city.timeZone)
      for (const lang of ['ar', 'en'] as const)
        for (const day of DATES) {
          const at = `${day}T12:00:00Z`
          await open(page, OLD, '/today/times', lang, at, city)
          await page.locator('.dt-time-at').first().waitFor({ timeout: 60_000 })
          const old6 = await texts(page, '.dt-time .dt-time-at')
          const oldNight = await page.locator('.dt-list').first().locator('.dt-row-value').allInnerTexts()
          await open(page, BASE, '/today/times', lang, at, city)
          await page.getByTestId('tp-rows').waitFor({ timeout: 60_000 })
          const new6 = await texts(page, '[data-testid^="tp-at-"]')
          const newNight = await texts(page, '[data-testid="tp-suhoor"] .tp-row-value')
          expect(old6).toHaveLength(6)
          expect(new6, `${city.key} ${day} ${lang} six`).toEqual(old6)
          expect(newNight, `${city.key} ${day} ${lang} night`).toEqual(oldNight)

          await open(page, OLD, '/today/month', lang, at, city)
          await page.getByTestId('month-table').waitFor({ timeout: 60_000 })
          const oldMonth = await page.locator('[data-testid="month-table"] tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].slice(1).map((c) => (c as HTMLElement).innerText)))
          await open(page, BASE, '/today/month', lang, at, city)
          await page.getByTestId('month-table').waitFor({ timeout: 60_000 })
          const newMonth = await page.locator('[data-testid="month-table"] tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td[data-k]')].map((c) => (c as HTMLElement).innerText)))
          expect(newMonth.length).toBeGreaterThanOrEqual(28)
          expect(newMonth, `${city.key} ${day} ${lang} month`).toEqual(oldMonth.map((r) => r.map(noPeriod)))
        }
      // Ramadan 1448's table, on its day 13 (20 February 2027): the whole table (Umm al-Qura's Ramadan Isha as it is)
      for (const lang of ['ar', 'en'] as const) {
        const at = '2027-02-20T12:00:00Z'
        await open(page, OLD, '/today/ramadan', lang, at, city)
        await page.getByTestId('ramadan-table').waitFor({ timeout: 60_000 })
        // (it opens on Fajr, Maghrib and Isha since 25 December; the whole table is «كل المواقيت»)
        await page.getByTestId('ramadan-view-all').click()
        await expect(page.getByTestId('ramadan-table')).toHaveAttribute('data-view', 'all')
        const oldR = await page.locator('[data-testid="ramadan-table"] tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].slice(1).map((c) => (c as HTMLElement).innerText)))
        await open(page, BASE, '/today/ramadan', lang, at, city)
        await page.getByTestId('ramadan-view-all').click()
        await expect(page.getByTestId('ramadan-table')).toHaveAttribute('data-view', 'all')
        const newR = await page.locator('[data-testid="ramadan-table"] tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td[data-k]')].map((c) => (c as HTMLElement).innerText)))
        expect(newR.length).toBeGreaterThanOrEqual(29)
        // the old row: fajr … isha, then the fast's length (kept as it is)
        expect(newR, `${city.key} ramadan ${lang}`).toEqual(oldR)
        // the default view: the end of suhoor (Fajr), iftar (Maghrib) and Isha of the same rows
        await page.getByTestId('ramadan-view-suhoor').click()
        const short = await page.locator('[data-testid="ramadan-table"] tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td[data-k]')].map((c) => (c as HTMLElement).innerText)))
        expect(short).toEqual(oldR.map((r) => [r[0], r[4], r[5]]))
        // the Supreme Court's line, as it is
        await expect(page.getByTestId('ramadan-court')).toHaveText(await (async () => {
          const p2 = await newPage(browser, DEVICES[1], city.timeZone)
          await open(p2, OLD, '/today/ramadan', lang, at, city)
          const t = (await p2.locator('[data-testid="ramadan-head"] .dt-note').last().innerText()).trim()
          await p2.context().close()
          return t
        })())
      }
      await page.context().close()
    })
})

// ── 2 and 3: one «الآن», the card's sky ──
for (const m of MOMENTS)
  test(`2-3 ${m.key}: one mark, on the current prayer; the card's sky`, async ({ browser }) => {
    const page = await newPage(browser, DEVICES[0], RIYADH.timeZone)
    for (const lang of ['ar', 'en', 'ur'] as const) {
      await open(page, BASE, '/today/times', lang, m.at, RIYADH)
      await page.getByTestId('tp-rows').waitFor({ timeout: 60_000 })
      const now = page.getByTestId('tp-now')
      await expect(now).toHaveCount(m.current ? 1 : 0)
      await expect(page.locator('.tp-pr.is-current')).toHaveCount(m.current ? 1 : 0)
      if (m.current) {
        await expect(page.locator('.tp-pr.is-current')).toHaveAttribute('data-row', m.current)
        await expect(now).toHaveText(PRAYER_NOW[lang].nowTag)
        await expect(page.getByTestId('tp-row-line')).toHaveCount(1)
      }
      const hero = page.getByTestId('times-hero')
      await expect(hero).toHaveAttribute('data-next', String(m.next))
      if (m.night) await expect(hero).toHaveAttribute('data-night', '')
      else await expect(hero).not.toHaveAttribute('data-night', '')
      await expect(page.getByTestId('tp-sun')).toHaveCount(m.night ? 0 : 1)
      await expect(page.getByTestId('tp-moon')).toHaveCount(m.night ? 1 : 0)
      // the ring is on the path at the next prayer; the path from Fajr at the right in Arabic and Urdu
      const ring = Number(await page.getByTestId('tp-ring').getAttribute('data-x'))
      if (m.next === 0) expect(lang === 'en' ? ring < 200 : ring > 528).toBe(true)
      if (!m.night) {
        // wait for the opening to end, then the sun is past Fajr's side and before the ring
        await expect(hero).not.toHaveAttribute('data-open', '', { timeout: 2000 })
        const sun = Number(await page.getByTestId('tp-sun').getAttribute('data-x'))
        if (lang === 'en') expect(sun).toBeLessThan(ring)
        else expect(sun).toBeGreaterThan(ring)
      }
      // the words above the path: the line's foot above the path's top (the board's 242 of 330)
      const box = await hero.boundingBox()
      const words = await page.locator('.tp-hero-line').boundingBox()
      expect(words!.y + words!.height).toBeLessThanOrEqual(box!.y + box!.height * (1 - 88 / 330) + 1)
    }
    // the classic build (VITE_POLISH_TIMES off): add271's two marks as at ba5152bdb, the current prayer's gold edge and
    // the next prayer's lapis tint, both between Dhuhr and Asr (row-marks.ts; one mark is the premium design's alone)
    if (OLD) {
      await open(page, OLD, '/today/times', 'ar', m.at, RIYADH)
      await page.locator('.dt-time').first().waitFor({ timeout: 60_000 })
      const rows = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
      const marked = async (cls: string) => (await page.locator('.dt-time').evaluateAll((els, c) => els.map((e, i) => (e.classList.contains(c) ? i : -1)).filter((i) => i >= 0), cls)).map((i) => rows[i])
      expect(await marked('is-current'), `${m.key} classic current`).toEqual(m.current ? [m.current] : [])
      expect(await marked('is-next'), `${m.key} classic next`).toEqual(CLASSIC_NEXT[m.key])
    }
    await page.context().close()
  })

// ── 4 and 5: ink, sizes, targets, shots ──
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}

async function sizes(page: Page, name: string) {
  const r = await page.evaluate(() => {
    const small: string[] = []
    const tiny: string[] = []
    const root = document.querySelector('[data-testid="tp-root"]')!
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      if (!own || !el.offsetParent || el.closest('.sr-only, [aria-hidden="true"]')) continue
      if (parseFloat(getComputedStyle(el).fontSize) < 12.99) small.push(`${el.className} «${el.textContent!.trim().slice(0, 20)}» ${getComputedStyle(el).fontSize}`)
    }
    for (const el of root.querySelectorAll<HTMLElement>('button, a[href]')) {
      const b = el.getBoundingClientRect()
      if (b.width && (b.width < 43.5 || b.height < 43.5) && !el.closest('.dt-differ, .dt-source, .nc-khilaf, .text-link')) tiny.push(`${el.className} ${b.width.toFixed(0)}×${b.height.toFixed(0)}`)
    }
    return { small, tiny }
  })
  expect(r.small, `${name}: no text under 13 px`).toEqual([])
  expect(r.tiny, `${name}: no target under 44`).toEqual([])
}

async function ink(page: Page, name: string) {
  const r = await inkCentred(page, page.locator(TP_FRAME_SELECTOR), 'both')
  for (const x of r.all as Ink[]) INK.push(`${name} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  // (the ink is measured with the Mac's font engine: Linux draws it 1.5–2 px off; here and wherever this file asks it)
  if (process.platform !== 'linux') expect(r.bad, `${name}: centred by ink`).toEqual([])
}

const top = (page: Page) => page.evaluate(() => document.querySelector('.dt-screen')?.scrollTo({ top: 0 }))

for (const d of DEVICES)
  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`4-5 ${d.key} ${lang}: before Fajr, noon, after Isha; scrolled; month; Ramadan`, async ({ browser }) => {
      const page = await newPage(browser, d, RIYADH.timeZone)
      for (const m of MOMENTS.filter((x) => x.key !== 'asr')) {
        const tag = `${d.key}-${lang}-${m.key}`
        await open(page, BASE, '/today/times', lang, m.at, RIYADH)
        await page.getByTestId('tp-rows').waitFor({ timeout: 60_000 })
        await page.waitForTimeout(700)
        await sizes(page, tag)
        await ink(page, `times-${tag}`)
        await top(page)
        await page.waitForTimeout(400)
        await shot(page, `times-${tag}`)
        if (m.key === 'noon') {
          // the scrolled page: the header small, suhoor, the forbidden windows, the month's card, the method
          await page.getByTestId('tp-suhoor').evaluate((e) => e.scrollIntoView({ block: 'start' }))
          await page.waitForTimeout(500)
          await shot(page, `times-scrolled-${tag}`)
        }
      }
      for (const [url, key, wait] of [
        ['/today/month', 'month', 'month-table'],
        ['/today/ramadan', 'ramadan', 'ramadan-table'],
      ] as const)
        for (const m of [MOMENTS[1], MOMENTS[3]]) {
          const tag = `${key}-${d.key}-${lang}-${m.key}`
          await open(page, BASE, url, lang, m.at, RIYADH)
          await page.getByTestId(wait).waitFor({ timeout: 60_000 })
          await page.waitForTimeout(700)
          await sizes(page, tag)
          await ink(page, tag)
          if (key === 'ramadan') await top(page)
          else await page.locator('[data-testid="month-table"] tr.is-today').evaluate((e) => e.scrollIntoView({ block: 'center' }))
          await page.waitForTimeout(300)
          await shot(page, tag)
        }
      // the largest text: the card grows and its words stay above the path
      await open(page, BASE, '/today/times', lang, MOMENTS[1].at, RIYADH, 'lg')
      await page.getByTestId('tp-rows').waitFor({ timeout: 60_000 })
      await page.waitForTimeout(600)
      const hero = await page.getByTestId('times-hero').boundingBox()
      const words = await page.locator('.tp-hero-line').boundingBox()
      const sky = await page.locator('.tp-sky').boundingBox()
      expect(words!.y + words!.height).toBeLessThanOrEqual(sky!.y + sky!.height * (1 - 88 / 330) + 1)
      expect(hero!.height).toBeGreaterThanOrEqual((hero!.width * 330) / 728 - 1)
      await shot(page, `times-${d.key}-${lang}-noon-largetext`)
      await page.context().close()
    })
