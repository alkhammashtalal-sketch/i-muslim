// «حبر»'s foundation (relay/w1/topics/design-system-ink.md §7, steps 1 and 7; QUEUE 15 Dec 03:45 §2 and §4), in Chrome at
// the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named in the shots, «ليس محاكي»), in
// Arabic and English, by day (11:00) and by night (22:00) in Riyadh:
//   1 the main screens with «مزخرف» chosen look exactly as a build without VITE_THEME_INK: a run on that build
//     (INK_MODE=off) records them into INK_BASE, and the run on the build with the flag (INK_MODE=on) finds each shot
//     byte for byte the same (but the settings and «المصادر والشكر», where the flag adds its rows), with no «حبر» style
//     sheet or font loaded;
//   1b «حبر» the default (Talal 15 Dec 10:13): a reader with no choice kept opens in it; and the home in «حبر» is the home
//     in «مزخرف», the whole screen pixel for pixel, the bottom bar with it (Talal 10:16 «لا خل الرأيسية مثل ما هي», 10:21
//     «طيب عدل الشريط السفلي»), by day and by night;
//   2 every main screen in both styles × day and night, with the root's marks, the page's colour, theme-color and
//     color-scheme as the variant asks, the time's light behind the page, and the bottom bar's every computed style the
//     same in «حبر» as in «مزخرف» (Talal 10:21);
//   3 «نمط التصميم» and «المظهر» in the settings: the two cards, the four choices, the style applied at once, and only
//     muslim.style.v1 written;
//   4 no change while reading: Maghrib passes with the page open and nothing moves; the next screen is night;
//   5 the bar never covers the last row: on each of the 10 screens in «حبر», by day and by night, the last focusable
//     element at the page's end stands clear of the bar where it shows (Talal 10:21);
//   6 the bar's words over the night of «حبر», measured on the screen: the pill's own colour under them, ≥ 4.5:1.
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
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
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

/** The bottom bar's computed styles: the pill, each word, each icon. */
const barLook = (page: Page) =>
  page.evaluate(() => {
    const n = document.querySelector('.v2-nav')
    if (!n) return null
    const pick = (e: Element, ks: string[]) => Object.fromEntries(ks.map((k) => [k, getComputedStyle(e).getPropertyValue(k)]))
    const a = [...n.querySelectorAll('a')]
    return {
      bar: pick(n, ['background-color', 'border-top', 'border-radius', 'box-shadow', 'backdrop-filter', 'padding', 'width', 'height', 'bottom', 'transform']),
      words: a.map((x) => pick(x, ['color', 'background-color', 'font-family', 'font-size', 'font-weight', 'padding', 'border-radius', 'width', 'height'])),
      icons: a.map((x) => (x.querySelector('svg') ? pick(x.querySelector('svg')!, ['stroke-width', 'width', 'height', 'color']) : null)),
      after: a.map((x) => getComputedStyle(x, '::after').content),
      focus: getComputedStyle(n).getPropertyValue('--focus').trim(),
    }
  })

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

test('1b. «حبر» the default; the home in «حبر» is the home in «مزخرف», the whole screen and its bottom bar, by day and by night', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const differ: string[] = []
  const same: string[] = []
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
          // the whole screen, the bottom bar in it: nothing masked
          shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide' }))
          await shot(page, name)
        }
        if (shots[0].equals(shots[1])) {
          same.push(`${d.key}-${lang}-${at} byte for byte`)
          continue
        }
        const px = await pixels(page, shots[1], shots[0])
        same.push(`${d.key}-${lang}-${at} ${JSON.stringify(px)}`)
        // zero pixels apart beyond the rasteriser's own noise of the same build (NOISE, FAR)
        if (px.size || px.over > px.all * NOISE || px.far > px.all * FAR) differ.push(`${d.key}-${lang}-${at} ${JSON.stringify(px)}`)
      }
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'home-ink-vs-ornate.txt'), `${same.join('\n')}\n`)
  expect(differ).toEqual([])
})

test('2. every main screen in both styles, by day and by night (ليس محاكي)', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const want = {
    day: { bg: 'rgb(244, 239, 229)', theme: '#F4EFE5', scheme: 'light', light: 'duha' },
    night: { bg: 'rgb(13, 24, 40)', theme: '#0D1828', scheme: 'dark', light: 'early' },
  }
  const ornateBar: Record<string, unknown> = {}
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
            // the bottom bar as it is in «مزخرف», every computed style of it (Talal 10:21)
            const look = await barLook(page)
            if (style === 'ornate') ornateBar[at] = look
            else expect(look, `${name} the bottom bar`).toEqual(ornateBar[at])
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
      await expect(block.locator('[data-style-choice]')).toHaveCount(2)
      // no choice kept: «حبر», with «المظهر» and its four choices, the automatic one chosen
      await expect(block.locator('[data-style-choice="ink"]')).toHaveAttribute('aria-checked', 'true')
      await expect(block.locator('[data-appearance]')).toHaveCount(4)
      await expect(block.locator('[data-appearance="auto"]')).toHaveAttribute('aria-checked', 'true')
      const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
      await page.waitForTimeout(400)
      await shot(page, `${d.key}-${lang}-style-settings-ink-day`)
      // «المظهر» is one row, as the approved board has it: its four choices once it is opened
      const row = block.getByTestId('style-appearance')
      await expect(row).toHaveAttribute('aria-expanded', 'false')
      await expect(block.locator('[data-appearance="night"]')).toBeHidden()
      await row.click()
      await expect(row).toHaveAttribute('aria-expanded', 'true')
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

test('5. the bar never covers the last row: each of the 10 screens in «حبر», by day and by night, to its end', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const under: string[] = []
  const seen: string[] = []
  for (const d of DEVICES)
    for (const lang of LANGS)
      for (const [key, route] of SCREENS)
        for (const at of ['day', 'night'] as const) {
          await open(page, d, lang, at, route)
          if (key === 'settings') await openSettings(page)
          const name = `${d.key}-${lang}-${key}-ink-${at}`
          expect(await page.evaluate(() => document.documentElement.dataset.style), name).toBe('ink')
          // the screens of «يومك» (the times, the qibla, the adhkar) and «المصادر والشكر» have no bar (App.tsx showNav)
          if ((await page.locator('.v2-nav').count()) === 0) {
            seen.push(`${name}: no bottom bar on this screen`)
            continue
          }
          // where the bar shows: it is fixed, so its place before the page moves is its place at the end too
          const bar = await page.locator('.v2-nav').boundingBox()
          expect(bar, name).not.toBeNull()
          // to the very end of every scrolling box, and once more when what loads late has come
          for (let i = 0; i < 3; i++) {
            await page.evaluate(() => {
              for (const e of document.querySelectorAll<HTMLElement>('*')) {
                const o = getComputedStyle(e).overflowY
                if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1) {
                  e.style.scrollBehavior = 'auto'
                  e.scrollTop = e.scrollHeight
                }
              }
              document.documentElement.style.scrollBehavior = 'auto'
              window.scrollTo(0, document.documentElement.scrollHeight)
            })
            await page.waitForTimeout(400)
          }
          const last = await page.evaluate(() => {
            const nav = document.querySelector('.v2-nav')
            const dlg = document.querySelector('dialog[open]')
            const scope = dlg ?? document.querySelector('.shell') ?? document.body
            const sel = 'a[href], button:not([disabled]), input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])'
            // the page's own rows: not the bar, nothing pinned (a top bar, a floating button), nothing hidden
            const pinned = (e: Element) => {
              for (let x: Element | null = e; x && x !== dlg; x = x.parentElement) {
                const p = getComputedStyle(x).position
                if (p === 'fixed' || p === 'sticky') return true
              }
              return false
            }
            const all = [...scope.querySelectorAll(sel)].filter(
              (e) =>
                !nav?.contains(e) &&
                !e.closest('[inert], [aria-hidden="true"]') &&
                e.getClientRects().length > 0 &&
                getComputedStyle(e).visibility !== 'hidden' &&
                !pinned(e),
            )
            const e = all.at(-1)
            if (!e) return null
            const r = e.getBoundingClientRect()
            // what the eye sees at the row's middle: the row itself (or inside it), not the bar
            const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            return {
              what: `${e.tagName.toLowerCase()} «${(e.textContent ?? e.getAttribute('aria-label') ?? '').trim().slice(0, 40)}»`,
              x: r.left,
              y: r.top,
              w: r.width,
              h: r.height,
              byBar: !!(top && nav?.contains(top)),
              inDialog: !!dlg,
            }
          })
          expect(last, name).not.toBeNull()
          const b = bar!
          const l = last!
          const meets = l.x < b.x + b.width && l.x + l.w > b.x && l.y < b.y + b.height && l.y + l.h > b.y
          seen.push(`${name}: ${l.what} ends at ${Math.round(l.y + l.h)}, the bar from ${Math.round(b.y)}${l.inDialog ? ' (in the sheet, over the bar)' : ''}`)
          // a sheet stands over the bar (its top layer), so there the eye's test alone; on a page, no overlap at all
          if (l.byBar || (!l.inDialog && meets)) under.push(`${name}: ${l.what} ${JSON.stringify(l)} bar ${JSON.stringify(b)}`)
        }
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'last-row-vs-bar.txt'), `${seen.join('\n')}\n`)
  expect(under).toEqual([])
})

test('6. the bar\'s words over the night of «حبر», measured on the screen: ≥ 4.5:1 on the pill under them', async ({ page }) => {
  test.skip(MODE !== 'on', 'the build with VITE_THEME_INK=on')
  const out: string[] = []
  const low: string[] = []
  for (const d of DEVICES)
    for (const [key, route] of SCREENS.filter(([k]) => k !== 'home' && k !== 'settings'))
      for (const t of ['2026-12-14T22:00:00+03:00', '2026-12-15T02:30:00+03:00'] as const) {
        await open(page, d, 'ar', new Date(t), route)
        const name = `${d.key}-${key}-${t.slice(11, 16)}`
        expect(await page.evaluate(() => document.documentElement.dataset.ink), name).toBe('night')
        if ((await page.locator('.v2-nav').count()) === 0) continue // no bar on this screen (App.tsx showNav)
        // a word not chosen: its pill's colour is the one most of its box shows; the word's own is the bar's ink
        const a = page.locator('.v2-nav a:not([aria-current])').first()
        const png = await a.screenshot({ animations: 'disabled', caret: 'hide' })
        const m = await page.evaluate(async (b64) => {
          const i = new Image()
          i.src = `data:image/png;base64,${b64}`
          await i.decode()
          const c = document.createElement('canvas')
          c.width = i.width
          c.height = i.height
          const k = c.getContext('2d')!
          k.drawImage(i, 0, 0)
          const p = k.getImageData(0, 0, c.width, c.height).data
          const n = new Map<string, number>()
          for (let j = 0; j < p.length; j += 4) {
            const key = `${p[j]},${p[j + 1]},${p[j + 2]}`
            n.set(key, (n.get(key) ?? 0) + 1)
          }
          const pill = [...n.entries()].sort((x, y) => y[1] - x[1])[0][0].split(',').map(Number)
          const ink = getComputedStyle(document.querySelector('.v2-nav a:not([aria-current])')!).color.match(/\d+/g)!.map(Number)
          const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          const L = ([r, g, b]: number[]) => 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
          const [x, y] = [L(pill), L(ink)].sort((p1, q1) => q1 - p1)
          return { pill, ink, ratio: (x + 0.05) / (y + 0.05), ground: getComputedStyle(document.documentElement).backgroundColor }
        }, png.toString('base64'))
        out.push(`${name}: words rgb(${m.ink}) on the pill rgb(${m.pill}) over ${m.ground}: ${m.ratio.toFixed(2)}:1`)
        if (m.ratio < 4.5) low.push(out.at(-1)!)
      }
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'bar-contrast-night.txt'), `${out.join('\n')}\n`)
  expect(low).toEqual([])
})

// PROBE, never merged
test.only('PROBE home and settings', async ({ page }, info) => {
  const d = DEVICES[0]
  const shots: Buffer[] = []
  for (const style of ['ink', 'ornate', 'ink'] as const) {
    await open(page, d, 'ar', 'day', '/', { style })
    shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide' }))
    console.log('SEEN home', style, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.mh-top, .mh-next, .mh-next-name, .mh-next-in, .mh-occ, .mh-times, .mh-hero, .mh-ask, .mh-label, [data-testid=home-occasion], .mh-band-title, .mh-date, .mh-page > *')].map((e) => { const b = e.getBoundingClientRect(); return `${e.className || e.tagName}|${b.x.toFixed(1)},${b.y.toFixed(1)} ${b.width.toFixed(1)}x${b.height.toFixed(1)}|${getComputedStyle(e).transform}|${(e.textContent ?? '').slice(0, 40)}` }))))
  }
  await info.attach('home-ink', { body: shots[0], contentType: 'image/png' })
  await info.attach('home-ornate', { body: shots[1], contentType: 'image/png' })
  await info.attach('home-ink-again', { body: shots[2], contentType: 'image/png' })
  const { inflateSync } = await import('node:zlib')
  void inflateSync
  for (const [a, b, n] of [[shots[0], shots[1], 'ink-ornate'], [shots[0], shots[2], 'ink-ink']] as const)
    console.log('SEEN diff', n, JSON.stringify(await page.evaluate(async ([a, b]) => {
      const load = (s: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + s })
      const px = async (s: string) => { const i = await load(s); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const k = c.getContext('2d')!; k.drawImage(i, 0, 0); return { w: i.width, h: i.height, d: k.getImageData(0, 0, i.width, i.height).data } }
      const [p, q] = [await px(a), await px(b)]
      const rows: Record<number, [number, number, number]> = {}
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4; if (Math.max(Math.abs(p.d[i] - q.d[i]), Math.abs(p.d[i + 1] - q.d[i + 1]), Math.abs(p.d[i + 2] - q.d[i + 2])) > 16) { const k = Math.floor(y / 40) * 20; const r = (rows[k] ??= [0, 9999, 0]); r[0]++; r[1] = Math.min(r[1], x / 2); r[2] = Math.max(r[2], x / 2) } }
      return rows
    }, [a.toString('base64'), b.toString('base64')] as const)))
  for (const style of ['ink', 'ornate'] as const) {
    await open(page, d, 'ar', 'day', '/ask', { style })
    await page.locator('[data-testid=aq-settings], [data-testid=ak-settings]').filter({ visible: true }).first().click()
    await page.waitForTimeout(1200)
    console.log('SEEN settings', style, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((e) => [e.className, [...e.querySelectorAll('[data-testid]')].map((x) => x.getAttribute('data-testid')).slice(0, 60)]))))
    await info.attach(`settings-${style}`, { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' })
  }
})
