// «حبر»'s foundation (relay/w1/topics/design-system-ink.md §7, steps 1 and 7; QUEUE 15 Dec 03:45 §2 and §4), in Chrome at
// the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named in the shots, «ليس محاكي»), in
// Arabic and English, by day (11:00) and by night (22:00) in Riyadh:
//   1 the main screens with the style left at its default look exactly as a build without VITE_THEME_INK: a run on that
//     build (INK_MODE=off) records them into INK_BASE, and the run on the build with the flag (INK_MODE=on) finds each
//     shot byte for byte the same, with no «حبر» style sheet or font loaded;
//   2 every main screen in both styles × day and night, with the root's marks, the page's colour, theme-color and
//     color-scheme as the variant asks, the time's light behind the page;
//   3 «نمط التصميم» and «المظهر» in the settings: the two cards, the four choices, the style applied at once, and only
//     muslim.style.v1 written;
//   4 no change while reading: Maghrib passes with the page open and nothing moves; the next screen is night.
// SHOTS=<dir> saves the scenes of 2 and 3.
//   cd web && npx vite build --mode native --outDir <off> && npx vite preview --mode native --outDir <off> --port <p1>
//   BASE_URL=http://localhost:<p1> INK_MODE=off INK_BASE=<dir> npx playwright test e2e/ink-foundation-140.spec.ts --project=mobile
//   cd web && VITE_THEME_INK=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p2>
//   BASE_URL=http://localhost:<p2> INK_MODE=on INK_BASE=<dir> SHOTS=<shots> npx playwright test e2e/ink-foundation-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(900_000)

const SHOTS = process.env.SHOTS ?? ''
const MODE = process.env.INK_MODE === 'off' ? 'off' : 'on'
const BASE = process.env.INK_BASE ?? ''
type Device = { key: string; w: number; h: number; safe: number; bottom: number }
const DEVICES: Device[] = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T11:00:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const LANGS = ['ar', 'en'] as const
/** The main screens: the path, and for the settings the sheet opened over the home. */
const SCREENS: [key: string, path: string][] = [
  ['home', '/'],
  ['settings', '/'],
  ['library', '/books'],
  ['quran', '/quran'],
  ['sura', '/quran/36'],
  ['times', '/today/times'],
  ['qibla', '/today/qibla'],
  ['adhkar', '/today/adhkar'],
  ['sources', '/sources'],
  ['about', '/#about'],
]
type Style = 'ornate' | 'ink'
type Seed = { style?: Style; appearance?: string; reduced?: boolean }

async function open(page: Page, d: Device, lang: string, at: keyof typeof TIMES | Date, route: string, seed: Seed = {}) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  if (seed.reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(at instanceof Date ? at : new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => r.abort())
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
  }
  if (seed.style) store['muslim.style.v1'] = JSON.stringify({ style: seed.style, appearance: seed.appearance ?? 'auto' })
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('ink-seeded')) return
    sessionStorage.setItem('ink-seeded', '1')
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
  }, store)
  await page.goto(route)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}
const openSettings = async (page: Page) => {
  await page.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
  await page.locator('dialog[open]').first().waitFor()
  await page.waitForTimeout(500)
}
const shot = async (page: Page, name: string, dir = SHOTS) => {
  if (!dir) return null
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${name}.png`)
  await page.screenshot({ path: file, animations: 'disabled', caret: 'hide' })
  return file
}
const root = (page: Page) =>
  page.evaluate(() => ({
    style: document.documentElement.dataset.style ?? null,
    ink: document.documentElement.dataset.ink ?? null,
    light: document.documentElement.dataset.inkLight ?? null,
    bg: getComputedStyle(document.documentElement).backgroundColor,
    theme: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
    scheme: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? null,
    inkSheets: [...document.styleSheets].some((s) => {
      try {
        return [...s.cssRules].some((r) => r.cssText.includes('data-style="ink"'))
      } catch {
        return false
      }
    }),
    markazi: [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Markazi Text'),
  }))

test('1. the style left at its default: every main screen as a build without the flag, byte for byte', async ({ page }) => {
  test.skip(!BASE, 'INK_BASE: the folder of the flag-off shots')
  const differ: string[] = []
  for (const d of DEVICES)
    for (const lang of LANGS)
      for (const [key, route] of SCREENS) {
        await open(page, d, lang, 'day', route)
        if (key === 'settings') await openSettings(page)
        const name = `${d.key}-${lang}-${key}`
        const r = await root(page)
        expect(r.inkSheets, name).toBe(false)
        expect(r.markazi, name).toBe(false)
        expect(r.ink, name).toBeNull()
        if (MODE === 'off') {
          expect(r.style, name).toBeNull()
          await shot(page, name, BASE)
          continue
        }
        expect(r.style, name).toBe('ornate')
        const now = await page.screenshot({ animations: 'disabled', caret: 'hide' })
        const was = fs.readFileSync(path.join(BASE, `${name}.png`))
        if (!now.equals(was)) {
          differ.push(name)
          fs.writeFileSync(path.join(BASE, `${name}.on.png`), now)
        }
      }
  expect(differ).toEqual([])
})

test('2. every main screen in both styles, by day and by night (ليس محاكي)', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const want = {
    day: { bg: 'rgb(244, 239, 229)', theme: '#F4EFE5', scheme: 'light', light: 'duha' },
    night: { bg: 'rgb(13, 24, 40)', theme: '#0D1828', scheme: 'dark', light: 'early' },
  }
  for (const d of DEVICES)
    for (const lang of LANGS)
      for (const [key, route] of SCREENS)
        for (const style of ['ornate', 'ink'] as const)
          for (const at of ['day', 'night'] as const) {
            await open(page, d, lang, at, route, { style })
            if (key === 'settings') await openSettings(page)
            const name = `${d.key}-${lang}-${key}-${style}-${at}`
            const r = await root(page)
            expect(r.style, name).toBe(style)
            if (style === 'ink') {
              expect(r, name).toMatchObject({ ink: at, light: want[at].light, bg: want[at].bg, theme: want[at].theme, scheme: want[at].scheme, inkSheets: true })
              expect(await page.locator('body > .ink-light').count(), name).toBe(1)
              // nothing wider than the screen
              expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(d.w)
            } else expect(r, name).toMatchObject({ ink: null, light: null, inkSheets: false, theme: '#9FC0E8' })
            await shot(page, name)
          }
})

test('3. «نمط التصميم» and «المظهر»: the cards, the four choices, at once, and only muslim.style.v1 written', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  for (const d of DEVICES)
    for (const lang of LANGS) {
      await open(page, d, lang, 'day', '/')
      await openSettings(page)
      const block = page.getByTestId('style-settings')
      await block.scrollIntoViewIfNeeded()
      await expect(block.getByRole('radio')).toHaveCount(2)
      await expect(block.locator('[data-style-choice="ornate"]')).toHaveAttribute('aria-checked', 'true')
      // «المظهر» shows with «حبر» only
      await expect(block.locator('[data-appearance]')).toHaveCount(0)
      await shot(page, `${d.key}-${lang}-style-settings-ornate`)
      const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
      await block.locator('[data-style-choice="ink"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.style)).toBe('ink')
      await expect(block.locator('[data-style-choice="ink"]')).toHaveAttribute('aria-checked', 'true')
      await expect(block.locator('[data-appearance]')).toHaveCount(4)
      await expect(block.locator('[data-appearance="auto"]')).toHaveAttribute('aria-checked', 'true')
      await page.waitForTimeout(400)
      await block.scrollIntoViewIfNeeded()
      await shot(page, `${d.key}-${lang}-style-settings-ink-day`)
      await block.locator('[data-appearance="night"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ink)).toBe('night')
      await page.waitForTimeout(400)
      await block.locator('[data-appearance]').first().scrollIntoViewIfNeeded()
      await shot(page, `${d.key}-${lang}-style-settings-ink-night`)
      await block.locator('[data-appearance="day"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ink)).toBe('day')
      await block.locator('[data-appearance="auto"]').click()
      await block.locator('[data-style-choice="ornate"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.style)).toBe('ornate')
      const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
      const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k] && /^(i?muslim\.|ask\.pending)/.test(k))
      expect(changed).toEqual(['muslim.style.v1'])
      expect(JSON.parse(after['muslim.style.v1']!)).toEqual({ style: 'ornate', appearance: 'auto' })
    }
})

test('4. no change while reading: Maghrib passes on an open page; the next screen is the night', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const d = DEVICES[0]
  // Riyadh's Maghrib on 14 December 2026 is 17:12
  await open(page, d, 'ar', new Date('2026-12-14T17:05:00+03:00'), '/today/times', { style: 'ink' })
  expect(await page.evaluate(() => document.documentElement.dataset.ink)).toBe('day')
  await page.clock.setFixedTime(new Date('2026-12-14T17:30:00+03:00'))
  await page.waitForTimeout(1500)
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => document.documentElement.dataset.ink)).toBe('day')
  // a move to another screen
  await page.evaluate(() => {
    history.pushState(null, '', '/books')
    window.dispatchEvent(new Event('imuslim:navigate'))
  })
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ink)).toBe('night')
  // and back from the background
  await page.clock.setFixedTime(new Date('2026-12-15T05:40:00+03:00'))
  await page.evaluate(() => document.dispatchEvent(new Event('resume')))
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ink)).toBe('day')
  // nothing of it moves: with «تقليل الحركة» the light has no animation either
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.ink-light')!).animationName)).toBe('none')
})
