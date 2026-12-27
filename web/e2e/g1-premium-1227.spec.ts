// What polish-g1.spec.ts measures with its switch on, in the build where that switch ships beside «حبر» (release-flags.json «premium»).
// There its own pages are drawn by other code, and since 27 December 2026 it runs on the store's build alone; the independent review
// of that day named five things no other spec of the premium round measures. In both styles, 320 and 390:
//   1 nothing of the page's words shows inside the app's bar, on the home and further down (day and night);
//   2 a goal's reminder: seven days in one row, of one width, their names whole and centred by their ink; the sheet's band clear of
//     its rounded corners;
//   3 a city kept in English (its place a little off its row) has no Latin letter in Arabic and Urdu: the times, the qibla;
//   4 no green but the grade's, and no line under the named buttons: «أهدافي», the settings, the adhkar;
//   5 the names' list in «مزخرف»: one header row, its language button centred by its ink.
//   VITE_THEME_INK=on npx vite build --outDir <d> && npx vite preview --outDir <d> --port <p>   (web/; RELEASE_FLAGS=premium)
//   BASE_URL=http://localhost:<p> npx playwright test e2e/g1-premium-1227.spec.ts --project mobile
import { expect, test, type Page } from '@playwright/test'
import { ORNATE, WELCOMED } from '../playwright.config'
import { asPhone } from './helpers/as-phone'
import { farOff, inkCentred } from './helpers/ink'
import { openSettings } from './helpers/look'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'
import { appOpen, pastWelcome } from './past-welcome'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

const TIMES = { day: '2026-12-13T10:20:00+03:00', night: '2026-12-13T21:30:00+03:00' } as const
const H = { 390: 844, 320: 568 } as const
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
/** Taif as a phone may hold it: its English name, and a place a little off the list's own row (21.27, 40.416). */
const TAIF = { lat: 21.2703, lng: 40.4158, timeZone: 'Asia/Riyadh', name: 'Taif', source: 'city', country: 'SA' }
const bad = (r: { bad: string[] }) => (process.platform === 'darwin' ? r.bad : farOff(r.bad))

type Look = 'ink' | 'ornate'
type W = keyof typeof H
async function open(page: Page, url: string, o: { look: Look; lang: string; w: W; at?: keyof typeof TIMES; place?: unknown; goals?: unknown[] }) {
  await page.setViewportSize({ width: o.w, height: H[o.w] })
  await page.clock.setFixedTime(new Date(TIMES[o.at ?? 'day']))
  await pastWelcome(page)
  await asPhone(page)
  await workerRoutes(page, undefined, { samples: true })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(
    ([look, lang, place, goals]) => {
      if (sessionStorage.getItem('g1p')) return
      sessionStorage.setItem('g1p', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.style.v1', JSON.stringify({ style: look, appearance: 'auto' }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      if ((goals as unknown[]).length) localStorage.setItem('muslim.goals.v1', JSON.stringify(goals))
    },
    [o.look, o.lang, o.place ?? RIYADH, o.goals ?? []] as const,
  )
  await page.goto(url)
  await ready(page)
  await expect(page.locator('html')).toHaveAttribute('data-style', o.look === 'ink' ? 'ink' : /^(?!ink)/)
}
/** The page itself, past the welcome and what the first opening tells. */
async function ready(page: Page) {
  await expect(page.locator('#main')).toBeAttached()
  await rest(page)
  await expect(page.getByTestId('welcome-start')).toBeHidden()
  await appOpen(page)
  await expect(page.getByTestId('journey')).toHaveCount(0)
  await rest(page, 1500)
}
async function rest(page: Page, ms = 900) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(ms)
}
/** What of the page's words shows inside the bar's box: the box as it is and with every word of the page made transparent; the 99th
 *  percentile of the difference (the sum of red, green and blue, 0 to 765). */
async function behindBar(page: Page) {
  const bb = (await page.locator('nav.v2-nav').boundingBox())!
  const clip = { x: Math.max(0, Math.floor(bb.x)), y: Math.floor(bb.y), width: Math.ceil(bb.width), height: Math.ceil(bb.height) }
  const a = await page.screenshot({ clip, animations: 'disabled' })
  const tag = await page.addStyleTag({ content: '#main, #main * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
  const b = await page.screenshot({ clip, animations: 'disabled' })
  await tag.evaluate((x) => (x as HTMLElement).remove())
  return page.evaluate(
    async ([a, b]) => {
      const px = async (src: string) => {
        const im = new Image()
        im.src = src
        await im.decode()
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d')!
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const [da, db] = [await px(a), await px(b)]
      const d: number[] = []
      for (let i = 0; i < da.length; i += 4) d.push(Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]))
      return d.sort((x, y) => x - y)[Math.floor(d.length * 0.99)]
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
  )
}
/** Green (#2f6b57 or its tint) on anything but a hadith's grade, inside `within`. */
const greens = (page: Page, within = '#main') =>
  page.evaluate((root) => {
    const green = (v: string) => /rgba?\(47, 107, 87|rgba?\(210, 236, 224/.test(v)
    return [...document.querySelectorAll<HTMLElement>(`${root} *`)]
      .filter((el) => el.getClientRects().length && !el.closest('.grade-badge, .dt-grade, .tool-badge, .tool-badge-tr, .ss-grade, .lp-badge, [data-grade]') && !el.matches('.tile-glow'))
      .filter((el) => {
        const cs = getComputedStyle(el)
        return [cs.backgroundColor, cs.borderTopColor, cs.backgroundImage].some(green) || (green(cs.color) && !!el.textContent?.trim())
      })
      .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}: ${(el.textContent ?? '').trim().slice(0, 24)}`)
  }, within)
/** A button of the page with a line under its words (a source's reference, a link inside a text, keeps its line). «حبر»'s own text link
 *  has a hairline under it by its approved design (topics/design-system-ink.md, «الرابط النصي: خط رفيع تحته»): the settings' «كل
 *  التصاميم» alone (`.sp-link`), and in the colour of that hairline, `--edge`; any other line, or that one in any other colour, is a fault. */
const lined = (page: Page, within = '#main') =>
  page.evaluate(
    (root) =>
      [...document.querySelectorAll<HTMLElement>(`${root} button, ${root} .text-link, ${root} .dhikr-virtue .src a, ${root} .adhkar-times .src a, ${root} .dhikr-hisn .src a, ${root} .dhikr-wording a`)]
        .filter((el) => el.getClientRects().length && !!el.textContent?.trim() && getComputedStyle(el).textDecorationLine.includes('underline'))
        .filter((el) => {
          if (document.documentElement.dataset.style !== 'ink' || !el.matches('.sp-link')) return true
          const was = el.style.outlineColor
          el.style.outlineColor = 'var(--edge)'
          const edge = getComputedStyle(el).outlineColor
          el.style.outlineColor = was
          return getComputedStyle(el).textDecorationColor !== edge
        })
        .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}: ${(el.textContent ?? '').trim().slice(0, 24)}`),
    within,
  )

const GOALS = (lang: string) => [
  { id: 'pg1', title: lang === 'en' ? 'Read a juz' : 'قراءة جزء', createdAt: '2026-12-01', doneDays: ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08'], target: 30, reminder: { on: true, times: ['18:30'], repeat: 'weekdays', weekdays: [4], start: '2026-12-01', span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot: 0 } },
]
for (const look of ['ink', 'ornate'] as const) {
  test.describe(look === 'ink' ? '«حبر»' : '«مزخرف»', () => {
    test.use({ storageState: look === 'ink' ? WELCOMED : ORNATE })
    for (const [lang, w] of [['ar', 390], ['en', 320], ['ur', 320]] as const) {
      for (const at of ['day', 'night'] as const)
        test(`1 no word of the page inside the app's bar (${lang}, ${w}, ${at})`, async ({ page }) => {
          await open(page, `/?lang=${lang}`, { look, lang, w, at })
          expect(await behindBar(page), 'the home at rest').toBeLessThanOrEqual(12)
          for (const y of [180, 420]) {
            await page.evaluate((y) => void (document.querySelector('#main')!.scrollTop = y), y)
            // the bar goes while the page moves and is back when it rests (bar-hide.ts)
            await page.waitForTimeout(1500)
            expect(await behindBar(page), `the home ${y} down`).toBeLessThanOrEqual(12)
          }
        })
      test(`2 4 a goal's reminder, and the page and the settings: days, band, green, lines (${lang}, ${w})`, async ({ page }) => {
        await open(page, `/today/goals?lang=${lang}`, { look, lang, w, goals: GOALS(lang) })
        await page.getByTestId('goal-remind').first().waitFor()
        expect(await greens(page), 'no green on «أهدافي»').toEqual([])
        expect(await lined(page), 'no line under a button on «أهدافي»').toEqual([])
        await page.getByTestId('goal-remind').first().click()
        const sheet = page.getByTestId('goal-reminder')
        const days = sheet.locator('.gr-days .dt-chip')
        await expect(days).toHaveCount(7)
        await days.first().evaluate((x) => x.scrollIntoView({ block: 'center' }))
        await rest(page, 700)
        const geo = await days.evaluateAll((els) => els.map((e) => ({ top: e.getBoundingClientRect().top, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, sw: e.scrollWidth, cw: e.clientWidth, on: e.getAttribute('aria-pressed') === 'true' })))
        // Urdu at 320 alone: «جمعرات» is wider than a seventh of the row at its least size, two even rows of four
        expect(new Set(geo.map((g) => Math.round(g.top))).size, 'one row').toBe(lang === 'ur' && w === 320 ? 2 : 1)
        expect(Math.max(...geo.map((g) => g.w)) - Math.min(...geo.map((g) => g.w)), 'one width').toBeLessThanOrEqual(1)
        for (const g of geo) expect(g.sw, 'the day’s name whole').toBeLessThanOrEqual(g.cw + 1)
        for (const g of geo) expect(g.h, 'high enough for the finger').toBeGreaterThanOrEqual(43.5)
        expect(geo.filter((g) => g.on)).toHaveLength(1)
        expect(bad(await inkCentred(page, days, 'both')), 'the days centred by their ink').toEqual([])
        const dlg = page.locator('dialog.sheet[open]').last()
        await dlg.locator('.sheet-body').evaluate((x) => x.scrollTo(0, 0))
        await page.waitForTimeout(300)
        const db = (await dlg.boundingBox())!
        const band = dlg.locator('.tashjir')
        if (look === 'ornate') await expect(band).toHaveCount(1)
        if (await band.count()) {
          const bb = (await band.first().boundingBox())!
          expect(Math.min(bb.x - db.x, db.x + db.width - bb.x - bb.width), 'the band begins after the 28 of the corners').toBeGreaterThanOrEqual(27.5)
        }
        await page.keyboard.press('Escape')
        await page.goto(`/?lang=${lang}`)
        await ready(page)
        await openSettings(page)
        await rest(page, 900)
        expect(await greens(page, 'dialog[open]'), 'no green in the settings').toEqual([])
        expect(await lined(page, 'dialog[open]'), 'no line under a button of the settings').toEqual([])
      })
      if (lang !== 'en')
        test(`3 a city kept in English is written in the page's own language (${lang}, ${w})`, async ({ page }) => {
          await open(page, `/today/times?lang=${lang}`, { look, lang, w, place: TAIF })
          for (const at of ['times', 'qibla']) {
            if (at === 'qibla') {
              await page.goto(`/today/qibla?lang=${lang}`)
              await ready(page)
            }
            // the qibla's page in «مزخرف» has the place in a button over its main part (QiblaPremium.tsx qp-placebtn)
            const whole = at === 'qibla' && look === 'ornate' ? page.getByTestId('qp-page') : page.locator('#main')
            await expect(whole, at).toContainText('طائف')
            await rest(page, 900)
            expect(await whole.innerText(), `${at}: the city's English name`).not.toMatch(/\bTa['’]?if\b/i)
          }
        })
      test(`4 the adhkar: no green but the grade's, no line under a button (${lang}, ${w})`, async ({ page }) => {
        test.skip(!HAVE_ROWS, 'data/processed (the rows the adhkar come from) is not in this tree')
        await open(page, `/today/adhkar?lang=${lang}&part=morning`, { look, lang, w })
        await rest(page, 1500)
        expect(await greens(page)).toEqual([])
        expect(await lined(page)).toEqual([])
      })
      if (look === 'ornate')
        test(`5 the names' list has one header row, its language button centred (${lang}, ${w})`, async ({ page }) => {
          await open(page, `/today/names?lang=${lang}`, { look, lang, w })
          await expect(page.locator('header.topbar')).toHaveCount(0)
          const head = page.getByTestId('polish-head')
          const hb = (await head.boundingBox())!
          expect(hb.height, 'one row').toBeLessThanOrEqual(52.5)
          for (const part of ['.ph-back', '.ph-title', '.v2-lang-pill', '.ph-end .v2-icon-btn']) {
            const b = (await head.locator(part).boundingBox())!
            expect(b.y >= hb.y - 0.5 && b.y + b.height <= hb.y + hb.height + 0.5, `${part} in the row`).toBe(true)
          }
          expect(bad(await inkCentred(page, head.locator('.v2-lang-pill'), 'both')), 'the language button by its ink').toEqual([])
        })
    }
  })
}
