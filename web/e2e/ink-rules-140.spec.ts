// CLAUDE.md §8's rules on every screen «حبر» draws (item ink-foundation-140, after the ramadan-148 merge), in Chrome at
// the iPhone 17 Pro Max's and the SE's sizes, in Arabic and English, by day and by night (ليس محاكي). Each rule is
// measured in «حبر» and in «مزخرف» on the same screen: a finding in «حبر» alone is the style's and fails the run; one in
// both styles is the screen's own, older than «حبر», and is listed (INK_RULES_OUT) for the screens' own work. The books of a
// shelf, spine to spine by design, are let off by their own rows of rules-screens-1225-known.json, and nothing else of it is.
//   centre   a framed control's text centred by its ink (Talal 3 Dec 09:43): within 1.5 px or 4 % (e2e/helpers/ink.ts),
//            by day (the night moves no box);
//   card     no card in a card (16 Dec §7.2): a painted box with a radius (a border, a shadow, or its own ground) at
//            least 48 high and half its parent card's width, inside another;
//   glue     no two controls less than 8 pt apart (16 Dec §7.3), each by what it paints;
//   spacing  no letter-spacing on Arabic (16 Dec §7.6);
//   latin    no Latin inside an Arabic line of the interface (§8), a link's own address and an element marked
//            dir="ltr" or another language apart.
// The home is not here: it is the same in both styles (ink-foundation-140.spec.ts 1b).
//   cd web && VITE_THEME_INK=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> [INK_RULES_OUT=<dir>] npx playwright test e2e/ink-rules-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred } from './helpers/ink'
import { letsOff, type Known } from './helpers/rules-known'
import { measure } from './helpers/rules-scan'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(1_800_000)

const OUT = process.env.INK_RULES_OUT ?? ''
const BOOKS = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'rules-screens-1225-known.json'), 'utf8')) as Known[]).filter((k) => k.has === 'button.lbp-sp')
/** INK_RULES_ONLY=times,month: these screens alone (while one of them is drawn). */
const ONLY = (process.env.INK_RULES_ONLY ?? '').split(',').filter(Boolean)
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T11:00:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SCREENS: [string, string][] = [
  ['settings', '/ask'],
  ['library', '/books'],
  ['quran', '/quran'],
  ['sura', '/quran/36'],
  ['times', '/today/times'],
  ['month', '/today/month'],
  ['qibla', '/today/qibla'],
  ['adhkar', '/today/adhkar'],
  ['situation', '/mawaqif/travel'],
  ['sources', '/sources'],
  ['about', '/#about'],
  ['selftest', '/today/selftest'],
  ['step', '/start/salah'],
  ['verify', '/verify'],
]

let seeds = 0
async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES, route: string, style: 'ink' | 'ornate') {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
    'muslim.style.v1': JSON.stringify({ style, appearance: 'auto' }),
  }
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
  await page.goto('about:blank')
  await page.goto(route)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}
const openSettings = async (page: Page) => {
  // (the build of the new screens has no button for it over the library: its button is on «اسأل», in each style its own)
  await page.locator('[data-testid=mihrab-settings], [data-testid=aq-settings], [data-testid=ak-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click({ timeout: 20_000 })
  await page.locator('dialog[open]').first().waitFor()
  await page.waitForTimeout(500)
}

const centre = async (page: Page) => {
  const frames = page.locator('dialog[open], body').last().locator('button, a[href], [role="button"], [role="switch"], [role="radio"], [role="tab"], .dt-chip, [class*="badge"]')
  // the framed ones on the first screen: a ground, a border or a shadow, not the bottom bar
  const keep = await frames.evaluateAll((all) =>
    all.map((e, i) => {
      const s = getComputedStyle(e)
      const r = e.getBoundingClientRect()
      const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
      const framed = !clear(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || (s.boxShadow !== 'none' && !/^rgba\([^)]*,\s*0\)/.test(s.boxShadow))
      return framed && !e.closest('.v2-nav') && r.height >= 20 && r.height <= 72 && r.top >= 0 && r.bottom <= innerHeight && !!e.textContent?.trim() ? i : -1
    }),
  )
  const idx = keep.filter((i) => i >= 0).slice(0, 24)
  const out: string[] = []
  for (const i of idx) {
    const r = await inkCentred(page, frames.nth(i))
    out.push(...r.bad.map((b) => `centre: ${b}`))
  }
  return out
}

// The sources' rows, each its name and line between two hairlines: no ground nor edge above, so the measure below passes them by. In
// «حبر» nothing centred them until 27 December 2026 (3.0 to 4.0 px between above and under, 2.6 allowed; the store's rows were right).
for (const lang of ['ar', 'en', 'ur', 'fr'] as const) test(`«المصادر» in «حبر»: every row's name and line in the row's middle by their ink, ${lang}`, async ({ page }) => {
  test.skip(process.platform === 'linux', "the ink is measured with the Mac's font engine (Linux draws it 1.5–2 px off)")
  await open(page, { key: 'phone', w: 390, h: 844, safe: 47, bottom: 34 }, lang, 'day', '/sources', 'ink')
  await page.locator('.sri .sr-row').first().waitFor({ timeout: 30_000 })
  await page.waitForTimeout(900)
  const r = await inkCentred(page, page.locator('.sri .sr-row'), 'y', { icons: true })
  expect(r.n).toBeGreaterThanOrEqual(10)
  expect(r.bad).toEqual([])
})

// The settings' own rows in «حبر» (.sp-row and «المظهر»), each between two hairlines as the sources' are: «المظهر» alone draws a line over it
// too, so the measure below saw that one only, and only once it stood on the first screen (52356442029: 2.4 px low in Arabic). By the Mac's
// fonts. (Not the device components' rows, .row and .v2-set-row: the vibration, the Hijri date, the alerts.)
for (const lang of ['ar', 'en', 'ur', 'fr'] as const) test(`«الإعدادات» in «حبر»: every row's words in the row's middle by their ink, ${lang}`, async ({ page }) => {
  test.skip(process.platform === 'linux', "the ink is measured with the Mac's font engine (Linux draws it 1.5–2 px off)")
  test.setTimeout(240_000)
  await open(page, { key: 'phone', w: 390, h: 844, safe: 47, bottom: 34 }, lang, 'day', '/', 'ink')
  await openSettings(page)
  await page.locator('.sp-inked .sts-look-row').waitFor({ timeout: 30_000 })
  await page.waitForTimeout(900)
  const r = await inkCentred(page, page.locator('.sp-inked .sts-look-row, .sp-inked .sp-main .sp-row'), 'y', { icons: true })
  console.log(`ROWS ${lang}: ${r.all.map((x) => `${x.label} ${x.above.toFixed(1)}/${x.under.toFixed(1)} in ${Math.round(x.h)}`).join(' | ')}`)
  expect(r.n).toBeGreaterThanOrEqual(8)
  expect(r.bad).toEqual([])
})

// The words moved by the row's padding, its arrow left in the row's middle; and the style changed in the page itself: the rows are given back
// their own padding, for the other dress has other frames (a row that kept the first one's stood out of its middle there).
test('«الإعدادات» in «حبر»: a row’s arrow stays in its middle as its words are moved, and «مزخرف» chosen there finds the rows as they were', async ({ page }) => {
  await open(page, { key: 'phone', w: 390, h: 844, safe: 47, bottom: 34 }, 'ar', 'day', '/', 'ink')
  await openSettings(page)
  const look = page.locator('.sp-inked .sts-look-row')
  await look.waitFor({ timeout: 30_000 })
  const rows = () =>
    page.locator('dialog[open]').last().evaluate((d) =>
      [...d.querySelectorAll<HTMLElement>('.sp-main .sp-row, .sts-look-row')].map((r) => {
        const b = r.getBoundingClientRect()
        const cs = getComputedStyle(r)
        const v = r.querySelector<SVGElement>(':scope > .sts-look-end svg, :scope > .sp-e svg')?.getBoundingClientRect()
        const mid = (b.top + parseFloat(cs.borderTopWidth) + b.bottom - parseFloat(cs.borderBottomWidth)) / 2
        return { name: r.textContent!.trim().slice(0, 20), own: r.style.paddingTop, pad: [cs.paddingTop, cs.paddingBottom].join(' '), arrow: v?.height ? Math.abs((v.top + v.bottom) / 2 - mid) : null, moved: [...r.children].some((c) => !!(c as HTMLElement).style.translate) }
      }),
    )
  await expect.poll(async () => (await rows()).filter((r) => r.own).length, { timeout: 15_000 }).toBeGreaterThanOrEqual(1)
  const ink = await rows()
  expect(ink.filter((r) => r.arrow !== null).length).toBeGreaterThanOrEqual(5)
  expect(ink.filter((r) => (r.arrow ?? 0) > 1)).toEqual([])
  await page.locator('[data-style-choice="ornate"]').click()
  await page.locator('.sp-ornate .sp-main .sp-row').first().waitFor({ timeout: 20_000 })
  await page.waitForTimeout(900)
  const ornate = await rows()
  expect(ornate.length).toBeGreaterThanOrEqual(8)
  expect(ornate.filter((r) => r.own || r.moved)).toEqual([])
  expect([...new Set(ornate.map((r) => r.pad))]).toHaveLength(1)
  await page.locator('[data-style-choice="ink"]').click()
  await look.waitFor({ timeout: 20_000 })
  await expect.poll(async () => (await rows()).filter((r) => r.own).length, { timeout: 15_000 }).toBe(ink.filter((r) => r.own).length)
})

// (a test for each phone and language: one of all ran out of its half hour)
for (const d of DEVICES) for (const lang of ['ar', 'en'] as const) test(`§8 on every screen «حبر» draws: a finding in «حبر» alone fails; one in both styles is the screen's own: ${d.key} ${lang}`, async ({ page }) => {
  const own: string[] = []
  const older: string[] = []
  const books: string[] = []
  const rows: string[] = []
  for (const [key, route] of SCREENS.filter(([k]) => !ONLY.length || ONLY.includes(k)))
    for (const at of ['day', 'night'] as const) {
      const found: Record<string, Set<string>> = {}
      for (const style of ['ornate', 'ink'] as const) {
        await open(page, d, lang, at, route, style)
        if (key === 'settings') await openSettings(page)
        expect(await page.evaluate(() => document.documentElement.dataset.style), `${key} ${style}`).toBe(style)
        const f = await measure(page, lang)
        if (at === 'day') f.push(...(await centre(page)))
        found[style] = new Set(f)
      }
      const name = `${d.key}-${lang}-${key}-${at}`
      // a finding is the same in both styles when its words are (the colours and grounds may differ)
      const plain = (s: string) => s.replace(/-?\d+(\.\d+)?/g, '#')
      const was = new Set([...found.ornate].map(plain))
      for (const f of found.ink) (was.has(plain(f)) ? older : BOOKS.some((k) => letsOff(k, key, 'ink', f)) ? books : own).push(`${name}: ${f}`)
      rows.push(`${name}: ${found.ink.size} in «حبر», ${found.ornate.size} in «مزخرف»`)
    }
  if (OUT) {
    fs.mkdirSync(OUT, { recursive: true })
    fs.writeFileSync(path.join(OUT, `ink-rules-${d.key}-${lang}.txt`), [`«حبر» alone (${own.length}):`, ...own, '', `both styles, the screen's own (${older.length}):`, ...older, '', `the books of a shelf, by design (${books.length}):`, ...books, '', ...rows, ''].join('\n'))
  }
  expect(own).toEqual([])
})
