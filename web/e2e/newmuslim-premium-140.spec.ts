// «المسلم الجديد» in the premium design (relay/w1/topics/newmuslim-premium.md B17; web/src/starter/new-muslim/premium),
// on a build with VITE_POLISH_NEWMUSLIM=on, in Chrome (Playwright, not the simulator: so named in the shots):
//   - the path and a step in Arabic, English, Urdu and the three languages with the longest words here (tl, ta, ml),
//     each in its direction, at 320 and 390 wide: nothing wider than the screen, text ≥ 13 px, targets ≥ 44 px;
//   - at the iPhone 17 Pro Max's and the SE's sizes, Arabic and English, by day (12:30) and by night (22:00): every
//     framed word centred by its ink (helpers/ink.ts), nothing of the page under the status bar, the shots;
//   - the texts letter for letter as base.json has them; the plan with its reminder row (shown on the web by the
//     test's hook, as on the phone), every one of the six steps on the path, the two tiles, IslamHouse.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_NEWMUSLIM=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5413
//   BASE_URL=http://localhost:5413 SHOTS=<dir> npx playwright test e2e/newmuslim-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { workerRoutes } from './helpers/worker-data'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(240_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20 },
] as const
const TIMES = { day: '2026-12-14T12:30:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const FRAMES = '.pe-btn, .pe-chip, .pe-grade, .ph-back, .nmp-gold, .nmp-md, .nmp-tag, .nmp-next, .nmp-ask-btn, .nmp-when-c, .nmp-day-item'
const RTL = new Set(['ar', 'ur'])
const base = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/starter/new-muslim/texts/base.json'), 'utf8'))
const B = base as { ayat: Record<string, { text: string; muyassar: string }>; hadith: Record<string, { text: string; grade: string; attribution: string }> }
const norm = (t: string) => t.replace(/\s+/g, ' ').trim()

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

type Size = { w: number; h: number; safe: number }
async function open(page: Page, d: Size, lang: string, at: keyof typeof TIMES, url: string, o: { day?: number; noPlace?: boolean } = {}) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['passage', 'sura', 'hadith'], { samples: true })
  await page.addInitScript(({ l, day, noPlace }) => {
    ;(globalThis as { __nmRemindersHere?: boolean }).__nmRemindersHere = true
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: true }))
    if (noPlace) localStorage.removeItem('muslim.place.v1')
    else localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    // the plan on day 4, three days seen, the first two steps opened; the reminder on, after Asr
    if (!localStorage.getItem('imuslim.newmuslim.v1'))
      localStorage.setItem('imuslim.newmuslim.v1', JSON.stringify({ steps: ['shahada', 'taharah'], plan: { on: true, paused: false, day, seen: Array.from({ length: day - 1 }, (_, k) => k + 1) }, q: {} }))
    localStorage.setItem('imuslim.newmuslim.remind.v1', JSON.stringify({ on: true, mode: 'asr', clock: '17:00' }))
  }, { l: lang, day: o.day ?? 4, noPlace: !!o.noPlace })
  await page.goto(url)
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}

/** Text ≥ 13 px and targets ≥ 44 px tall (and wide, but for the inline links in a sentence), nothing wider than the screen. */
async function sizes(page: Page, scope: string) {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel)!
    const small: string[] = []
    const tiny: string[] = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const e = n.parentElement!
      if (!n.textContent?.trim() || e.closest('[aria-hidden="true"]')) continue
      const r = e.getBoundingClientRect()
      if (!r.width || getComputedStyle(e).visibility === 'hidden') continue
      const fs = parseFloat(getComputedStyle(e).fontSize)
      if (fs < 12.99) small.push(`${fs}px «${n.textContent.trim().slice(0, 30)}» ${e.className}`)
    }
    for (const e of root.querySelectorAll<HTMLElement>('a[href], button, summary, [role="switch"], [role="radio"], input')) {
      const r = e.getBoundingClientRect()
      if (!r.width) continue
      const inline = getComputedStyle(e).display === 'inline' && !!e.closest('p')
      if (r.height < 43.5 || (!inline && r.width < 43.5)) {
        if (!inline || r.height < 20) tiny.push(`${Math.round(r.width)}×${Math.round(r.height)} ${e.tagName} ${e.className} «${(e.textContent ?? '').trim().slice(0, 20)}»`)
      }
    }
    const pe = document.querySelector('.pe') as HTMLElement
    const wide = Math.max(document.documentElement.scrollWidth, pe.scrollWidth) - window.innerWidth
    return { small, tiny, wide, dir: document.documentElement.dir || getComputedStyle(pe).direction }
  }, scope)
}

/** Nothing of the page under the status bar: scrolled down, what is at the status bar's height is the header's. */
async function underStatusBar(page: Page, safe: number) {
  await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 700 }))
  await page.waitForTimeout(300)
  const r = await page.evaluate((s) => {
    const out: string[] = []
    for (let x = 8; x < window.innerWidth; x += 24)
      for (const y of [1, s / 2, s - 1]) {
        const e = document.elementFromPoint(x, y)
        if (e && e.closest('.pe-main') && !e.closest('[aria-hidden="true"]')) out.push(`${x},${y} ${e.tagName}.${e.className}`)
      }
    const bar = document.querySelector('.ph-back')!.getBoundingClientRect()
    return { out, barTop: bar.top }
  }, safe)
  await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 0 }))
  await page.waitForTimeout(300)
  expect(r.out, 'page content under the status bar').toEqual([])
  expect(r.barTop).toBeGreaterThanOrEqual(safe - 0.5)
}

async function inkAndShot(page: Page, name: string) {
  const r = await inkCentred(page, page.locator(FRAMES), 'both')
  for (const x of r.all as Ink[]) INK.push(`${name} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 0 }))
  await page.waitForTimeout(300)
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true })
    // the page scrolls inside .pe: one shot per screen, top to bottom
    const { total, view } = await page.evaluate(() => {
      const pe = document.querySelector('.pe') as HTMLElement
      return { total: pe.scrollHeight, view: pe.clientHeight }
    })
    const head = await page.evaluate(() => document.querySelector('.ph')?.getBoundingClientRect().height ?? 0)
    const step = Math.max(200, view - Math.max(head, 200) - 40)
    for (let i = 0, y = 0; y < total - 40 && i < 12; i++, y += step) {
      await page.evaluate((t) => document.querySelector('.pe')?.scrollTo({ top: t }), y)
      await page.waitForTimeout(250)
      await page.screenshot({ path: path.join(SHOTS, `${name}-${String(i + 1).padStart(2, '0')}-playwright.png`) })
      if (y + view >= total) break
    }
    await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 0 }))
  }
  // by the Mac's font engine (Linux draws the ink 1.5–2 px off)
  if (process.platform !== 'linux') expect(r.bad, `${name}: centred by ink`).toEqual([])
}

async function checkPath(page: Page) {
  await expect(page.getByTestId('nm-premium')).toBeVisible({ timeout: 90_000 })
  await expect(page.getByTestId('nm-hero')).toBeVisible()
  await expect(page.getByTestId('nm-plan')).toBeVisible()
  await expect(page.getByTestId('nm-steps').locator('li')).toHaveCount(6)
  await expect(page.getByTestId('nm-steps').locator('li.is-open')).toHaveCount(1) // shahada; taharah opened too, but today's (day 4) so «أنت هنا»
  await expect(page.getByTestId('nm-steps').locator('li.is-here')).toHaveCount(1)
  await expect(page.getByTestId('nm-dots').locator('i')).toHaveCount(30)
  await expect(page.getByTestId('nm-remind')).toBeVisible()
  await expect(page.getByTestId('nm-learn').locator('a')).toHaveCount(2)
  await expect(page.getByTestId('nm-islamhouse')).toBeVisible()
  // no number of steps or days done anywhere on the page
  const text = await page.getByTestId('nm-premium').innerText()
  expect(text).not.toMatch(/\d+\s*\/\s*\d+|[%٪]|streak|نقاط|متتالي/i)
}

async function checkStep(page: Page) {
  await expect(page.getByTestId('nm-premium-step')).toBeVisible({ timeout: 90_000 })
  for (const q of await page.getByTestId('nm-ayah').all()) {
    const id = (await q.locator('xpath=ancestor::*[@data-text][1]').getAttribute('data-text'))!
    const a = B.ayat[id]
    expect(norm(await q.innerText()), id).toBe(norm(a.text))
  }
  for (const q of await page.getByTestId('nm-hadith').all()) {
    const id = (await q.locator('xpath=ancestor::*[@data-text][1]').getAttribute('data-text'))!
    const hd = B.hadith[id.replace(/^hadith:/, '')] ?? B.hadith[id]
    expect(norm(await q.innerText()), id).toBe(norm(hd.text))
    const box = q.locator('xpath=ancestor::*[@data-text][1]')
    await expect(box.getByTestId('nm-grade')).toHaveText(hd.grade)
    await expect(box.getByTestId('nm-attribution')).toHaveText(hd.attribution)
  }
  await expect(page.getByTestId('nm-open-ayah').first()).toBeVisible()
  await expect(page.getByTestId('nm-next')).toBeVisible()
}

// 1. The six languages at 320 and 390: direction, widths, text and targets
for (const lang of ['ar', 'en', 'ur', 'tl', 'ta', 'ml'] as const)
  for (const w of [320, 390] as const) {
    test(`sizes ${lang} ${w}: the path and the wudu step, ${RTL.has(lang) ? 'RTL' : 'LTR'}, nothing wider, text ≥ 13, targets ≥ 44`, async ({ page }) => {
      const d = { w, h: 800, safe: 47 }
      await open(page, d, lang, 'day', '/today/newmuslim')
      await checkPath(page)
      await settle(page)
      let s = await sizes(page, '[data-testid="nm-premium"] .pe-main')
      expect(s.dir).toBe(RTL.has(lang) ? 'rtl' : 'ltr')
      expect(s.wide, 'nothing wider than the screen').toBeLessThanOrEqual(0)
      expect(s.small, 'text under 13 px').toEqual([])
      expect(s.tiny, 'targets under 44 px').toEqual([])
      await page.goto('/today/newmuslim/wudu')
      await checkStep(page)
      await settle(page)
      s = await sizes(page, '[data-testid="nm-premium-step"] .pe-main')
      expect(s.wide).toBeLessThanOrEqual(0)
      expect(s.small).toEqual([])
      expect(s.tiny).toEqual([])
      if (SHOTS && (w === 320 || lang !== 'ar')) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: path.join(SHOTS, `sizes-step-${lang}-${w}-playwright.png`) })
      }
    })
  }

// 2. The two phones, Arabic and English, day and night: ink, the status bar, the shots
for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      test(`path ${tag}: the hero, the plan, the six steps, the tiles; centred, nothing under the status bar`, async ({ page }) => {
        await open(page, d, lang, at, '/today/newmuslim')
        await checkPath(page)
        await expect(page.getByTestId('nm-premium')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
        await settle(page)
        await underStatusBar(page, d.safe)
        await inkAndShot(page, `path-${tag}`)
      })
      test(`step ${tag}: the texts letter for letter, al-Muyassar beneath, «التالي»; centred, nothing under the status bar`, async ({ page }) => {
        await open(page, d, lang, at, '/today/newmuslim/wudu')
        await checkStep(page)
        await expect(page.getByTestId('nm-premium-step')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
        await settle(page)
        await underStatusBar(page, d.safe)
        await inkAndShot(page, `step-${tag}`)
      })
    }

// 3. «استمع»: shown online (the chosen reciter has the sura timed); offline with no sura kept on the phone, hidden
for (const lang of ['ar', 'en'] as const)
  test(`listen ${lang}: shown online, hidden offline with nothing on the phone, back when online again`, async ({ page, context }) => {
    await open(page, { w: 390, h: 844, safe: 47 }, lang, 'day', '/today/newmuslim/wudu')
    await checkStep(page)
    const listen = page.getByTestId('nm-listen')
    await expect(listen).toBeVisible()
    await expect(page.getByTestId('nm-listen-stop')).toHaveCount(0)
    // a fresh profile: no sura of the reciter kept on the phone
    await context.setOffline(true)
    await expect(listen).toHaveCount(0)
    await expect(page.getByTestId('nm-open-ayah').first()).toBeVisible()
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `listen-offline-${lang}-playwright.png`) })
    await context.setOffline(false)
    await expect(listen).toBeVisible()
  })

// 4. A day of one question of the starting path shows its question; no city saved with «بعد العصر»: its line
test('day 2 (a question alone): its question under the day’s name; no city: the gentle line', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', '/today/newmuslim', { day: 2, noPlace: true })
  await expect(page.getByTestId('nm-premium')).toBeVisible({ timeout: 90_000 })
  await expect(page.getByTestId('nm-today-q')).toBeVisible({ timeout: 60_000 })
  expect((await page.getByTestId('nm-today-q').innerText()).trim().length).toBeGreaterThan(3)
  await expect(page.getByTestId('nm-remind-place')).toBeVisible()
  if (SHOTS) {
    await page.getByTestId('nm-remind-place').scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(SHOTS, `day2-noplace-ar-playwright.png`) })
  }
})
