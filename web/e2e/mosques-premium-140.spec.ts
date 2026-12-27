// «المساجد» in the premium design, version 2 (relay/w1/topics/mosques-premium.md B18, addendum 14 Dec 18:40;
// web/src/v2/polish/mosques), on a build with VITE_POLISH_MOSQUES=on, in Chrome at the iPhone 17 Pro Max's and the SE's
// sizes (Playwright, not the simulator: so named in the shots, «ليس محاكي»), by day (14:00) and by night (22:00), with
// /api/mosques answered here (25 mosques around Riyadh, long names among them):
//   1 the list: «مسجدي» on the painting (day or night), the walk, «طريقك إلى الصلاة» leave → arrive → adhan, the switch and
//     its sheet, «جامع الجمعة» with «قبل الجمعة» and the lesson's link, «مساجد قريبة», the virtue; nothing under the
//     clock; ink; text ≥ 13 px; targets ≥ 44; the attribution and the privacy lines;
//   2 «حولك»: the disc, its rings and letters, the Qibla, a mosque tapped shows its card;
//   3 the states: no place, zero results, an error (with and without saved mosques), offline with and without saved
//     mosques (the error card alone when nothing is saved), «مسجدي» beyond 3 km and outside the results;
//   4 widths 320 and 390 in ar, en and ur, long names: nothing wider than the screen.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_MOSQUES=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5418
//   BASE_URL=http://localhost:5418 SHOTS=<dir> npx playwright test e2e/mosques-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
type Device = { key: string; w: number; h: number; safe: number; bottom: number }
const DEVICES: Device[] = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T14:00:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

// 25 mosques within 3 km, deterministic; two with long names and one unnamed with its street
const NAMES = ['جامع الإمام تركي بن عبدالله', 'مسجد الملك عبدالعزيز', 'جامع الراجحي', 'مسجد الحي', 'جامع الملك خالد الكبير بحي أم الحمام الشرقي في مدينة الرياض', 'مسجد التقوى', 'مسجد النور', 'جامع الفيصلية']
const MOSQUES = Array.from({ length: 25 }, (_, i) => {
  const r = 0.0025 + i * 0.00095 // ~280 m to ~2.8 km
  const t = (i * 137.5 * Math.PI) / 180
  return {
    id: `osm:node/${1000 + i}`,
    name: i === 7 ? null : i === 4 ? NAMES[4] : `${NAMES[i % NAMES.length]}${i >= 8 ? ` ${i}` : ''}`,
    street: i === 7 ? 'شارع الأمير محمد بن عبدالعزيز' : null,
    lat: +(PLACE.lat + r * Math.cos(t)).toFixed(6),
    lng: +(PLACE.lng + (r * Math.sin(t)) / Math.cos((PLACE.lat * Math.PI) / 180)).toFixed(6),
  }
})
const keep = (m: (typeof MOSQUES)[number]) => ({ id: m.id, name: m.name, street: m.street, lat: m.lat, lng: m.lng })
const MINE = keep(MOSQUES[2])
const JUMUA = keep(MOSQUES[0])
const FAR = { id: 'osm:node/9', name: 'جامع بعيد خارج الدائرة', street: null, lat: PLACE.lat + 0.05, lng: PLACE.lng } // ~5.5 km
const LEAVE = { on: true, min: 10, prayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] }

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

type Api = 'ok' | 'none' | 'error' | 'offline'
type Seed = { place?: boolean; saved?: 'both' | 'far' | null }
async function open(page: Page, d: Device | { key: string; w: number; h: number; safe: number; bottom: number }, lang: string, at: keyof typeof TIMES, api: Api, seed: Seed) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/\/api\/mosques(\?|$)/, (r) =>
    api === 'ok' ? r.fulfill({ json: { mosques: MOSQUES } }) : api === 'none' ? r.fulfill({ json: { mosques: [] } }) : api === 'error' ? r.fulfill({ status: 500, body: 'x' }) : r.abort('internetdisconnected'),
  )
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
  }
  if (seed.place !== false) store['muslim.place.v1'] = JSON.stringify(PLACE)
  if (seed.saved === 'both') store['muslim.mosques.v1'] = JSON.stringify({ mine: MINE, jumua: JUMUA, leave: LEAVE })
  if (seed.saved === 'far') store['muslim.mosques.v1'] = JSON.stringify({ mine: FAR, jumua: null, leave: LEAVE })
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('mp-seeded')) return
    sessionStorage.setItem('mp-seeded', '1')
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
  }, store)
  await page.goto('/today/mosques')
  await expect(page.getByTestId('mp-page')).toBeVisible({ timeout: 90_000 })
  // the light of the time follows the place's times: with no place there is none to follow
  if (seed.place !== false) await expect(page.getByTestId('mp-page')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
  await settle(page)
}
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}
async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  if (!(await page.locator(sel).count())) return []
  const r = await inkCentred(page, page.locator(sel), axes)
  for (const x of r.all as Ink[])
    INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  return r.bad
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}
const toView = (page: Page, testId: string) => page.getByTestId(testId).first().evaluate((x) => x.scrollIntoView({ block: 'center' }))

/** The header clear of the clock and the island. */
async function clearOfTop(page: Page, d: { safe: number }) {
  const title = await page.locator('.ph-title, [data-testid="painted-header"] h1').first().boundingBox()
  expect(title!.y, 'the title under the status bar').toBeGreaterThanOrEqual(d.safe)
  const back = await page.locator('.ph-back').first().boundingBox()
  expect(back!.y, 'the back button under the status bar').toBeGreaterThanOrEqual(d.safe)
}
/** Every text at least 13 px; every target at least 44. */
async function sizes(page: Page) {
  const small = await page.locator('.pe-main').evaluate((main) => {
    const out: string[] = []
    for (const el of main.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg') || !el.getClientRects().length) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden') continue
      if (parseFloat(st.fontSize) < 12.99) out.push(`${el.className} ${st.fontSize} «${el.textContent!.trim().slice(0, 20)}»`)
    }
    return out
  })
  expect(small, 'text under 13 px').toEqual([])
  const tiny = await page
    .locator('.pe-btn, .pe-cta, .mp-place, .mp-star, .mp-dir-apple, .mp-switch, .mp-leave-t, .mp-link, .mp-dot, .mq-seg button, .ph-back, .mp-attrib a')
    .evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => (r as DOMRect).height < 43.5 || (r as DOMRect).width < 43.5).map(([c, r]) => `${c} ${(r as DOMRect).width}×${(r as DOMRect).height}`))
  expect(tiny, 'targets under 44').toEqual([])
}
/** Nothing wider than the screen. */
async function fits(page: Page) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const wide: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('.pe-main *')) {
      if (el.closest('svg') || !el.getClientRects().length) continue
      const b = el.getBoundingClientRect()
      if (b.right > vw + 0.5 || b.left < -0.5) wide.push(`${el.className} ${b.left.toFixed(1)}–${b.right.toFixed(1)}`)
    }
    return wide.slice(0, 12)
  })
  expect(r, 'wider than the screen').toEqual([])
}
async function inkAll(page: Page, tag: string) {
  return [
    ...(await ink(page, tag, '.mq-seg button', 'both')),
    ...(await ink(page, tag, '.mp-dir-go', 'both')),
    ...(await ink(page, tag, '.mp-chip', 'both')),
    ...(await ink(page, tag, '.mp-change', 'both')),
    ...(await ink(page, tag, '.mp-stop-l', 'both')),
    ...(await ink(page, tag, '.pe-btn', 'both')),
  ]
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`

      test(`1 the list ${tag}: «مسجدي», the walk, the trip, the alert, «جامع الجمعة», nearby, the virtue`, async ({ page }) => {
        await open(page, d, lang, at, 'ok', { saved: 'both' })
        await clearOfTop(page, d)
        await expect(page.getByTestId(at === 'night' ? 'mp-hero-night' : 'mp-hero-day')).toBeVisible()
        await expect(page.getByTestId('mp-hero-name')).toHaveText(MINE.name!)
        // ~334 m → «نحو ٤ دقائق مشيًا» / "about 4 minutes on foot"
        await expect(page.getByTestId('mp-hero-sub')).toContainText(lang === 'ar' ? 'نحو' : 'about')
        await expect(page.getByTestId('mp-row')).toHaveCount(24)
        await shot(page, `list-${tag}-1-top`)
        await toView(page, 'mp-trip')
        await settle(page)
        await expect(page.getByTestId('mp-leave-switch')).toHaveAttribute('aria-checked', 'true')
        await shot(page, `list-${tag}-2-trip`)
        // the options' sheet: margins and prayers
        await page.getByTestId('mp-leave-options').click()
        const sheet = page.getByRole('dialog')
        await expect(sheet).toBeVisible()
        await expect(sheet.getByRole('radio', { checked: true })).toHaveAttribute('data-testid', 'mp-margin-10')
        await sheet.getByTestId('mp-margin-15').click()
        await expect(sheet.getByTestId('mp-margin-15')).toHaveAttribute('aria-checked', 'true')
        await page.waitForTimeout(250)
        await shot(page, `list-${tag}-3-leave-sheet`)
        await page.keyboard.press('Escape')
        await expect(sheet).toBeHidden()
        expect(JSON.parse((await page.evaluate(() => localStorage.getItem('muslim.mosques.v1')))!).leave.min).toBe(15)
        await toView(page, 'mp-jumua')
        await settle(page)
        await expect(page.getByTestId('mp-jumua-name')).toHaveText(JUMUA.name!)
        await expect(page.getByTestId('mp-jumua-lesson')).toHaveAttribute('href', '/today/lesson/prayer?prayer=jumua&step=3')
        await shot(page, `list-${tag}-4-jumua`)
        await toView(page, 'mp-list')
        await settle(page)
        await shot(page, `list-${tag}-5-nearby`)
        await toView(page, 'mp-virtue')
        await settle(page)
        await expect(page.getByTestId('mp-virtue-ar')).toContainText('مَنْ غَدَا إِلَى الْمَسْجِدِ')
        if (lang === 'en') await expect(page.getByTestId('mp-virtue-tr')).toBeVisible()
        await shot(page, `list-${tag}-6-virtue`)
        await expect(page.locator('.mp-attrib a')).toHaveText(/OpenStreetMap/)
        await sizes(page)
        await fits(page)
        expect(await inkAll(page, tag), `${tag}: centred by ink`).toEqual([])
      })

      if (at === 'night')
        test(`1b the switch held ${tag}: it has the night's band under it, and none before it is held`, async ({ page }) => {
          await open(page, d, lang, at, 'ok', { saved: 'both' })
          const wrap = page.locator('.mp-segwrap')
          await expect(page.getByTestId('mp-row')).toHaveCount(24)
          await expect(wrap).not.toHaveAttribute('data-stuck', '')
          await page.locator('.pe').first().evaluate((e) => e.scrollTo({ top: 900 }))
          await expect(wrap).toHaveAttribute('data-stuck', '')
          await settle(page)
          await expect(wrap).toHaveCSS('background-color', 'rgba(13, 28, 64, 0.97)')
          // the head stays, and the band reaches under its foot, which melts over its last 14
          const hd = await page.getByTestId('painted-header').boundingBox()
          expect(Math.round(hd!.y)).toBe(0)
          expect((await wrap.boundingBox())!.y).toBeLessThanOrEqual(hd!.y + hd!.height - 14)
          expect((await page.getByTestId('mp-switch').boundingBox())!.y).toBeGreaterThanOrEqual(hd!.y + hd!.height - 0.5)
          await shot(page, `list-${tag}-7-held`)
        })

      test(`2 «حولك» ${tag}: the disc, the rings, the letters, the Qibla, a mosque's card`, async ({ page }) => {
        await open(page, d, lang, at, 'ok', { saved: 'both' })
        await page.getByTestId('mp-tab-around').click()
        await expect(page.getByTestId('mp-switch')).toHaveClass(/is-second/)
        await expect(page.getByTestId('mp-disc')).toBeVisible()
        await expect(page.locator('.mp-dot')).toHaveCount(25)
        await expect(page.locator('.mp-ring')).toHaveCount(4)
        await expect(page.locator('.mp-card')).toHaveCount(4)
        await expect(page.locator('.mp-qlabel')).toBeVisible()
        await expect(page.getByTestId('mp-compass')).toBeVisible()
        await shot(page, `around-${tag}-1`)
        await page.getByTestId(`mp-dot-${MOSQUES[10].id}`).click()
        await expect(page.getByTestId('mp-sel')).toBeVisible()
        await expect(page.locator('.mp-selline')).toHaveCount(1)
        await toView(page, 'mp-sel')
        await settle(page)
        await shot(page, `around-${tag}-2-selected`)
        await sizes(page)
        await fits(page)
        // the disc's labels stay inside it
        const out = await page.getByTestId('mp-disc').evaluate((disc) => {
          const b = disc.getBoundingClientRect()
          return [...disc.querySelectorAll<HTMLElement>('.mp-card, .mp-ring-l, .mp-qlabel')].filter((l) => {
            const r = l.getBoundingClientRect()
            return r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5
          }).map((l) => l.textContent)
        })
        expect(out).toEqual([])
        expect(await ink(page, tag, '.mq-seg button', 'both')).toEqual([])
      })
    }

// with «تقليل الحركة» the head stays big: its painting melts by night over its last 22%, and on a wide column it is taller than on a phone
for (const [w, safe] of [[390, 47], [480, 24]] as const)
  for (const at of ['day', 'night'] as const)
    test(`1c the switch held under the head that stays big, ${w} ${at}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await open(page, { key: String(w), w, h: 844, safe, bottom: 0 }, 'ar', at, 'ok', { saved: 'both' })
      const wrap = page.locator('.mp-segwrap')
      await expect(page.getByTestId('mp-row')).toHaveCount(24)
      const y0 = (await page.getByTestId('mp-row').first().boundingBox())!.y
      await expect(wrap).not.toHaveAttribute('data-stuck', '')
      await page.locator('.pe').first().evaluate((e) => e.scrollTo({ top: 900 }))
      await expect(wrap).toHaveAttribute('data-stuck', '')
      const hd = (await page.getByTestId('painted-header').boundingBox())!
      expect(hd.height).toBeGreaterThanOrEqual(safe + 176)
      if (w > 450) expect(hd.height).toBeGreaterThan(safe + 176)
      const foot = hd.y + hd.height
      expect((await wrap.boundingBox())!.y).toBeLessThanOrEqual(at === 'night' ? hd.y + hd.height * 0.78 + 0.5 : foot - 15.5)
      const sw = (await page.getByTestId('mp-switch').boundingBox())!.y
      expect(sw).toBeGreaterThanOrEqual(foot - 0.5)
      expect(sw).toBeLessThan(foot + 12)
      // held or not, what follows it stands in the same place
      expect((await page.getByTestId('mp-row').first().boundingBox())!.y).toBeCloseTo(y0 - 900, 0)
      await shot(page, `calm-${w}-${at}`)
    })

test.describe('3 the states', () => {
  const d = DEVICES[0]
  for (const lang of ['ar', 'en'] as const) {
    test(`no place ${lang}`, async ({ page }) => {
      await open(page, d, lang, 'day', 'ok', { place: false })
      await expect(page.getByTestId('mp-noplace')).toBeVisible()
      await shot(page, `state-noplace-${lang}`)
    })
    test(`zero results ${lang}`, async ({ page }) => {
      await open(page, d, lang, 'day', 'none', {})
      await expect(page.getByTestId('mp-none')).toBeVisible()
      await expect(page.getByTestId('mp-hero')).toHaveCount(0)
      await shot(page, `state-none-${lang}`)
    })
    test(`error, nothing saved ${lang}: the card with «أعد المحاولة»; retry asks again`, async ({ page }) => {
      await open(page, d, lang, 'day', 'error', {})
      await expect(page.getByTestId('mp-error')).toBeVisible()
      await expect(page.getByTestId('mp-hero')).toHaveCount(0)
      let asked = 0
      page.on('request', (r) => void (/\/api\/mosques/.test(r.url()) && asked++))
      await page.getByTestId('mp-retry').click()
      await expect.poll(() => asked).toBeGreaterThan(0)
      await shot(page, `state-error-${lang}`)
    })
    for (const at of ['day', 'night'] as const) {
      test(`offline with saved mosques ${lang} ${at}: the error card, «مسجدي» and «جامع الجمعة» from the device, the trip`, async ({ page }) => {
        await open(page, d, lang, at, 'offline', { saved: 'both' })
        await expect(page.getByTestId('mp-error')).toBeVisible()
        await expect(page.getByTestId('mp-hero-name')).toHaveText(MINE.name!)
        await expect(page.getByTestId('mp-trip')).toBeVisible()
        await expect(page.getByTestId('mp-jumua-name')).toHaveText(JUMUA.name!)
        await shot(page, `state-offline-saved-${lang}-${at}`)
        await toView(page, 'mp-trip')
        await settle(page)
        await shot(page, `state-offline-saved-${lang}-${at}-2`)
        await sizes(page)
        await fits(page)
      })
    }
    test(`offline on first run, nothing saved ${lang}: the error card alone`, async ({ page }) => {
      await open(page, d, lang, 'day', 'offline', {})
      await expect(page.getByTestId('mp-error')).toBeVisible()
      await expect(page.getByTestId('mp-hero')).toHaveCount(0)
      await expect(page.getByTestId('mp-trip')).toHaveCount(0)
      await expect(page.getByTestId('mp-jumua')).toHaveCount(0)
      await expect(page.getByTestId('mp-virtue')).toHaveCount(0)
      await shot(page, `state-offline-first-${lang}`)
    })
    test(`«مسجدي» beyond 3 km and outside the results ${lang}`, async ({ page }) => {
      await open(page, d, lang, 'day', 'ok', { saved: 'far' })
      await expect(page.getByTestId('mp-hero-name')).toHaveText(FAR.name)
      await expect(page.getByTestId('mp-far')).toBeVisible()
      await expect(page.getByTestId('mp-row')).toHaveCount(25)
      await shot(page, `state-far-${lang}`)
      await page.getByTestId('mp-tab-around').click()
      await expect(page.locator('.mp-dot')).toHaveCount(26)
      await shot(page, `state-far-around-${lang}`)
      await fits(page)
    })
  }
})

test.describe('4 widths 320 and 390, long names', () => {
  for (const w of [320, 390])
    for (const lang of ['ar', 'en', 'ur'] as const)
      test(`${w} ${lang}: nothing wider than the screen, text and targets`, async ({ page }) => {
        const dev = { key: `w${w}`, w, h: 760, safe: 47, bottom: 34 }
        await open(page, dev, lang, 'day', 'ok', { saved: 'both' })
        await clearOfTop(page, dev)
        await fits(page)
        await sizes(page)
        await toView(page, 'mp-trip')
        await fits(page)
        await shot(page, `width-${w}-${lang}`)
        await page.getByTestId('mp-tab-around').click()
        await fits(page)
        await shot(page, `width-${w}-${lang}-around`)
      })
})
