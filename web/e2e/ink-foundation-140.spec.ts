// «حبر»'s foundation (relay/w1/topics/design-system-ink.md §7, steps 1 and 7; QUEUE 15 Dec 03:45 §2 and §4), in Chrome at
// the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named in the shots, «ليس محاكي»), in
// Arabic and English, by day (11:00) and by night (22:00) in Riyadh:
//   1 the main screens with «مزخرف» chosen look exactly as a build without VITE_THEME_INK: a run on that build
//     (INK_MODE=off) records them into INK_BASE, and the run on the build with the flag (INK_MODE=on) finds each shot
//     byte for byte the same (but the settings and «المصادر والشكر», where the flag adds its rows), with no «حبر» style
//     sheet or font loaded;
//   1b «حبر» the default (Talal 15 Dec 10:13): a reader with no choice kept opens in it; and the home in «حبر» is the home
//     in «مزخرف», pixel for pixel but the bottom bar (Talal 10:16 «لا خل الرأيسية مثل ما هي»), by day and by night;
//   2 every main screen in both styles × day and night, with the root's marks, the page's colour, theme-color and
//     color-scheme as the variant asks, the time's light behind the page;
//   3 «نمط التصميم» and «المظهر» in the settings: the two cards, the four choices, the style applied at once, and only
//     muslim.style.v1 written;
//   4 no change while reading: Maghrib passes with the page open and nothing moves; the next screen is night.
// SHOTS=<dir> saves the scenes of 1b, 2 and 3. The first screens' lock (e2e/v2-0072-first-screen-lock.spec.ts) runs on
// the build with the flag as it is, with «حبر» the default.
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
  // the settings over the library: over the home they keep the home's look
  ['settings', '/books'],
  ['library', '/books'],
  ['quran', '/quran'],
  ['sura', '/quran/36'],
  ['times', '/today/times'],
  ['qibla', '/today/qibla'],
  ['adhkar', '/today/adhkar'],
  ['sources', '/sources'],
  ['about', '/#about'],
]
/** The screens where the flag shows its own new rows (test 1 records them; it compares the others). */
const ADDS = new Set(['settings', 'sources'])
type Style = 'ornate' | 'ink'
type Seed = { style?: Style; appearance?: string; reduced?: boolean }

let seeds = 0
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
  // Each open starts from its own storage: the tab (and its init scripts) lives through the whole test, so each seed
  // carries a rising number and only the newest one writes, once (a reload inside the same open keeps what it wrote).
  const n = ++seeds
  await page.addInitScript(
    ([s, n]) => {
      if (Number(sessionStorage.getItem('ink-seeded') ?? 0) >= n) return
      sessionStorage.setItem('ink-seeded', String(n))
      localStorage.clear()
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    },
    [store, n] as const,
  )
  // a full load each time (the same path with a hash, /#about twice, would only move inside the page)
  await page.goto('about:blank')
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
    home: document.documentElement.hasAttribute('data-ink-home'),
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

/**
 * The rasteriser's own noise: two runs of the same flag-off build differ on the sky's soft textures (at most 6 pixels
 * past 16 of 255 out of 1.7 million; on the Quran's index 14 past 16 and the farthest 65, 15 December). A shot of the
 * build with the flag passes when it is byte for byte the same, or within that noise: the same size, under 0.05% of
 * the pixels off by more than 16 and under 0.005% by more than 64. A new row, a moved line or another colour is far
 * past it.
 */
const NOISE = 0.0005
const FAR = 0.00005
async function pixels(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
    async ([a, b]) => {
      const load = (s: string) =>
        new Promise<HTMLImageElement>((ok) => {
          const i = new Image()
          i.onload = () => ok(i)
          i.src = 'data:image/png;base64,' + s
        })
      const [x, y] = await Promise.all([load(a), load(b)])
      const data = (i: HTMLImageElement) => {
        const c = document.createElement('canvas')
        c.width = i.width
        c.height = i.height
        const k = c.getContext('2d')!
        k.drawImage(i, 0, 0)
        return k.getImageData(0, 0, i.width, i.height).data
      }
      const size = x.width !== y.width || x.height !== y.height
      if (size) return { size, all: 0, over: 0, far: 0, max: 255 }
      const p = data(x)
      const q = data(y)
      let over = 0
      let far = 0
      let max = 0
      for (let i = 0; i < p.length; i += 4) {
        const m = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]))
        if (m > 16) over++
        if (m > 64) far++
        if (m > max) max = m
      }
      return { size, all: p.length / 4, over, far, max }
    },
    [a.toString('base64'), b.toString('base64')] as const,
  )
}

test('1. «مزخرف» chosen: every main screen as a build without the flag, byte for byte or within the rasteriser\'s noise', async ({ page }) => {
  test.skip(!BASE, 'INK_BASE: the folder of the flag-off shots')
  const differ: string[] = []
  for (const d of DEVICES)
    for (const lang of LANGS)
      for (const [key, route] of SCREENS) {
        await open(page, d, lang, 'day', route, MODE === 'on' ? { style: 'ornate' } : {})
        if (key === 'settings') await openSettings(page)
        const name = `${d.key}-${lang}-${key}`
        const r = await root(page)
        expect(r.inkSheets, name).toBe(false)
        // the settings' preview card of «حبر» is drawn in its font; nowhere else
        expect(r.markazi, name).toBe(MODE === 'on' && key === 'settings')
        expect(r.ink, name).toBeNull()
        if (MODE === 'off') {
          expect(r.style, name).toBeNull()
          await shot(page, name, BASE)
          continue
        }
        expect(r.style, name).toBe('ornate')
        // the two places the flag adds its own rows to by design: the settings («نمط التصميم») and «المصادر والشكر»
        // (Markazi Text's line); every other pixel of them is test 2's and the reviewer's
        if (ADDS.has(key)) continue
        const now = await page.screenshot({ animations: 'disabled', caret: 'hide' })
        const was = fs.readFileSync(path.join(BASE, `${name}.png`))
        if (now.equals(was)) continue
        const px = await pixels(page, was, now)
        if (px.size || px.over > px.all * NOISE || px.far > px.all * FAR) {
          differ.push(`${name} ${JSON.stringify(px)}`)
          fs.writeFileSync(path.join(BASE, `${name}.on.png`), now)
        }
      }
  expect(differ).toEqual([])
})

test('1b. «حبر» the default; the home in «حبر» is the home in «مزخرف» but the bottom bar, by day and by night', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const differ: string[] = []
  for (const d of DEVICES)
    for (const lang of LANGS)
      for (const at of ['day', 'night'] as const) {
        // no choice kept: «حبر»
        await open(page, d, lang, at, '/books')
        expect(await page.evaluate(() => document.documentElement.dataset.style), `${d.key} ${lang} ${at}`).toBe('ink')
        const shots: Buffer[] = []
        for (const style of ['ink', 'ornate'] as const) {
          await open(page, d, lang, at, '/', style === 'ink' ? {} : { style })
          const name = `${d.key}-${lang}-home-${style}-${at}`
          const r = await root(page)
          expect(r.style, name).toBe(style)
          // the home's mark, its own bars and meta tags, and no light of «حبر» behind it
          if (style === 'ink') expect(r, name).toMatchObject({ home: true, theme: '#9FC0E8', scheme: 'light' })
          if (style === 'ink') expect(await page.locator('body > .ink-light').evaluate((e) => getComputedStyle(e).display), name).toBe('none')
          shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide', mask: [page.locator('.v2-nav')], maskColor: '#FF00FF' }))
          await shot(page, name)
        }
        if (shots[0].equals(shots[1])) continue
        const px = await pixels(page, shots[1], shots[0])
        if (px.size || px.over > px.all * NOISE || px.far > px.all * FAR) differ.push(`${d.key}-${lang}-${at} ${JSON.stringify(px)}`)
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
            // the home keeps its look (1b): its mark, its own bars
            if (style === 'ink' && key === 'home') expect(r, name).toMatchObject({ ink: at, home: true, theme: '#9FC0E8', inkSheets: true })
            else if (style === 'ink') {
              expect(r, name).toMatchObject({ ink: at, home: false, light: want[at].light, bg: want[at].bg, theme: want[at].theme, scheme: want[at].scheme, inkSheets: true })
              expect(await page.locator('body > .ink-light').count(), name).toBe(1)
              // nothing wider than the screen
              expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(d.w)
            } else expect(r, name).toMatchObject({ ink: null, light: null, inkSheets: false, theme: '#9FC0E8' })
            await shot(page, name)
          }
})

test('3. «نمط التصميم» and «المظهر»: «حبر» the default, the cards, the four choices, at once, and only muslim.style.v1 written', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  for (const d of DEVICES)
    for (const lang of LANGS) {
      await open(page, d, lang, 'day', '/books')
      await openSettings(page)
      const block = page.getByTestId('style-settings')
      await block.scrollIntoViewIfNeeded()
      await expect(block.getByRole('radio')).toHaveCount(2)
      // no choice kept: «حبر», with «المظهر» and its four choices, the automatic one chosen
      await expect(block.locator('[data-style-choice="ink"]')).toHaveAttribute('aria-checked', 'true')
      await expect(block.locator('[data-appearance]')).toHaveCount(4)
      await expect(block.locator('[data-appearance="auto"]')).toHaveAttribute('aria-checked', 'true')
      const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
      await page.waitForTimeout(400)
      await shot(page, `${d.key}-${lang}-style-settings-ink-day`)
      await block.locator('[data-appearance="night"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ink)).toBe('night')
      await page.waitForTimeout(400)
      await block.locator('[data-appearance]').first().scrollIntoViewIfNeeded()
      await shot(page, `${d.key}-${lang}-style-settings-ink-night`)
      await block.locator('[data-appearance="day"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ink)).toBe('day')
      await block.locator('[data-appearance="auto"]').click()
      // «مزخرف» chosen: at once, and «المظهر» goes with «حبر»
      await block.locator('[data-style-choice="ornate"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.style)).toBe('ornate')
      await expect(block.locator('[data-style-choice="ornate"]')).toHaveAttribute('aria-checked', 'true')
      await expect(block.locator('[data-appearance]')).toHaveCount(0)
      await page.waitForTimeout(400)
      await block.scrollIntoViewIfNeeded()
      await shot(page, `${d.key}-${lang}-style-settings-ornate`)
      await block.locator('[data-style-choice="ink"]').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.style)).toBe('ink')
      const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
      const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k] && /^(i?muslim\.|ask\.pending)/.test(k))
      expect(changed).toEqual(['muslim.style.v1'])
      expect(JSON.parse(after['muslim.style.v1']!)).toEqual({ style: 'ink', appearance: 'auto' })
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
