import { expect, test, type Page } from '@playwright/test'
import { RIYADH } from './helpers/audit-screens'

// The floating bar hides while a page is read downwards (add-on 0072-add152 §2; src/v2/nav/bar-hide.ts), at the seven
// sizes of the audit: shown at first; hidden after scrolling down; back after a pause of a second, on scrolling up, at
// the end of the page, on a tap in the top strip and when the focus moves into it; never hidden on a page that does not
// scroll; with «reduce motion» it fades, never slides; always in the accessibility tree; and every new page starts with
// it shown. BASE_URL=http://localhost:<port> npx playwright test e2e/v2-0072-bar-hide.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })

// The page read downwards is the library's list of the 114 suras: a sura's own page has no floating bar since its new
// screen (approved by Talal 24 December, reader-1224), which has its own two bars (reader-1224.spec.ts «the bars»).
const LONG = '/quran'

const SIZES: [number, number][] = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [1180, 820],
]

async function open(page: Page, url: string, lang = 'ar') {
  await page.addInitScript(
    ([p, l]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    },
    [RIYADH, lang] as const,
  )
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.goto(url)
  await page.locator('nav.v2-nav').waitFor({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}

/** The bar's state: its class, and whether it is drawn on the screen (its top above the window's foot, not faded). */
const bar = (page: Page) =>
  page.evaluate(() => {
    const n = document.querySelector<HTMLElement>('nav.v2-nav')!
    const r = n.getBoundingClientRect()
    const cs = getComputedStyle(n)
    return { hidden: n.classList.contains('is-hidden'), onScreen: r.top < innerHeight && r.bottom > 0 && cs.opacity !== '0', transform: cs.transform, opacity: cs.opacity, ariaHidden: n.closest('[aria-hidden="true"], [inert]') !== null }
  })
const max = (page: Page) => page.evaluate(() => { const m = document.querySelector('main#main')!; return m.scrollHeight - m.clientHeight })
/** Scrolls the page's column to y in small steps, as a finger does (a long way: a jump to 240 px before it first). */
async function scrollTo(page: Page, y: number) {
  let from = await page.evaluate(() => document.querySelector('main#main')!.scrollTop)
  if (Math.abs(y - from) > 600) {
    from = y - Math.sign(y - from) * 240
    await page.evaluate((v) => (document.querySelector('main#main')!.scrollTop = v), from)
    await page.waitForTimeout(30)
  }
  const steps = Math.max(1, Math.ceil(Math.abs(y - from) / 40))
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((v) => (document.querySelector('main#main')!.scrollTop = v), Math.round(from + ((y - from) * i) / steps))
    await page.waitForTimeout(20)
  }
  await page.waitForTimeout(260)
}

for (const [w, h] of SIZES)
  test(`the bar at ${w}×${h}: hides going down, comes back as asked`, async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'one project: the sizes are set here')
    test.setTimeout(120_000)
    await page.setViewportSize({ width: w, height: h })
    await open(page, LONG)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true, ariaHidden: false })
    // the suras arrive after the page (a cold server takes a few seconds): it scrolls once they are in
    await expect.poll(() => max(page), { timeout: 30000, message: 'the list scrolls' }).toBeGreaterThan(1000)
    const m = await max(page)

    // down: hidden, off the screen, still in the accessibility tree
    await scrollTo(page, 600)
    expect(await bar(page)).toMatchObject({ hidden: true, onScreen: false, ariaHidden: false })
    // (the bar's own links, as a screen reader finds them: the library has a second navigation, «وردي» and the rest)
    await expect(page.locator('nav.v2-nav').getByRole('link')).toHaveCount(3)
    // a pause of a second: back
    await page.waitForTimeout(1100)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
    // down again, then up: back at once
    await scrollTo(page, 1000)
    expect((await bar(page)).hidden).toBe(true)
    await scrollTo(page, 940)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
    // down, then a tap in the top strip: back
    await scrollTo(page, 1400)
    expect((await bar(page)).hidden).toBe(true)
    await page.mouse.click(Math.round(w / 2), 6)
    await page.waitForTimeout(260)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
    // down, then a tap on the header away from its buttons (its title): back
    await scrollTo(page, 1600)
    expect((await bar(page)).hidden).toBe(true)
    await page.locator('header.topbar h1').first().click()
    await page.waitForTimeout(260)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
    // down, then the keyboard's focus into it: back
    await scrollTo(page, 1800)
    expect((await bar(page)).hidden).toBe(true)
    await page.locator('nav.v2-nav a').first().focus()
    await page.waitForTimeout(260)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
    // the end of the page: back, and the last thing on it stays above the bar
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await scrollTo(page, 2200)
    expect((await bar(page)).hidden).toBe(true)
    await scrollTo(page, m)
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
    // a new page: shown
    await scrollTo(page, Math.round(m / 2))
    await scrollTo(page, Math.round(m / 2) + 300)
    expect((await bar(page)).hidden).toBe(true)
    await page.goto('/today')
    await page.locator('nav.v2-nav').waitFor()
    expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
  })

test('a page that does not scroll keeps the bar; a short scroll does not hide it', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'one project')
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/quran/saved')
  const m = await max(page)
  expect(m).toBeLessThan(160)
  await scrollTo(page, m)
  await scrollTo(page, 0)
  await scrollTo(page, m)
  expect(await bar(page)).toMatchObject({ hidden: false, onScreen: true })
})

test('reduce motion: it fades where it stands, no slide', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'one project')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, LONG)
  const before = await bar(page)
  await scrollTo(page, 600)
  const after = await bar(page)
  expect(after.hidden).toBe(true)
  expect(after.opacity).toBe('0')
  expect(after.transform, 'no move down').toBe(before.transform)
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('nav.v2-nav')!).transitionProperty)).toBe('opacity')
})

test('the motion takes 200 ms at most', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'one project')
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, LONG)
  const t = await page.evaluate(() => getComputedStyle(document.querySelector('nav.v2-nav')!).transitionDuration)
  for (const d of t.split(',')) expect(parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000)).toBeLessThanOrEqual(200)
})

test('the home page in Urdu and Bengali: the same', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'one project')
  await page.setViewportSize({ width: 390, height: 844 })
  for (const lang of ['ur', 'bn']) {
    await open(page, `/?lang=${lang}`, lang)
    if ((await max(page)) < 400) continue
    await scrollTo(page, 400)
    expect((await bar(page)).hidden, lang).toBe(true)
    await scrollTo(page, 330)
    expect((await bar(page)).hidden, lang).toBe(false)
  }
})
