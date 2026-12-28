import { expect, test, type Page } from '@playwright/test'

// A phone folded, or taken out of a split screen or turned back: from a wide window, where the page is a column with gaps beside it and the bands go
// out over them (components/bleed.ts), to a narrow one. The page must be as wide as the screen again. In run 52349195846 every size after a tablet's
// was drawn on a page 144 px wider than the screen, the very gap of a 480 px column at 768: the page's own margins had made it wide, and the gap was
// measured from that width.
//   npx vite build --outDir <d> && npx vite preview --outDir <d> --port <p>   (web/)
//   BASE_URL=http://localhost:<p> npx playwright test e2e/fold-1228.spec.ts --project=mobile
// SHOTS=<dir> keeps the pictures.

test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'a phone page')
const SHOTS = process.env.SHOTS ?? ''
const FOLDS = [
  ['unfolded, then folded', 673, 841, 360, 800],
  ['a split screen, then whole', 768, 1024, 412, 915],
  ['on its side, then up', 844, 390, 390, 844],
  ['a tablet turned upright', 1280, 800, 800, 1280],
  ['a small tablet turned upright', 1024, 600, 600, 1024],
] as const

const seen = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    const home = document.querySelector('.scroll.is-home')?.getBoundingClientRect()
    return {
      left: Math.round(root.getBoundingClientRect().left), inner: innerWidth, client: root.clientWidth, box: Math.round(root.getBoundingClientRect().width), scroll: root.scrollWidth, shown: Math.round(visualViewport!.width),
      bleed: root.hasAttribute('data-bleed') ? `${root.style.getPropertyValue('--bleed-l')} ${root.style.getPropertyValue('--bleed-r')}` : '',
      home: home ? [Math.round(home.left), Math.round(home.right)] : null,
    }
  })

for (const style of ['ornate', 'ink'] as const)
  for (const lang of ['ar', 'en'] as const)
    test(`${style}, ${lang}: the page is the screen's width again after a wide window`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      await page.addInitScript((style) => {
        localStorage.setItem('muslim.style.v1', JSON.stringify({ style, appearance: 'auto' }))
        localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }))
      }, style)
      const bad: string[] = []
      for (const path of ['/', '/today/times', '/quran/2'])
        for (const [name, W, H, w, h] of FOLDS) {
          await page.setViewportSize({ width: W, height: H })
          await page.goto(`${path}?lang=${lang}`)
          await page.locator('main').waitFor()
          await page.waitForTimeout(1200)
          const wide = await seen(page)
          await page.setViewportSize({ width: w, height: h })
          await page.waitForTimeout(900)
          const now = await seen(page)
          console.log(`${path} ${name}: at ${W} ${JSON.stringify(wide)}; at ${w} ${JSON.stringify(now)}`)
          if (SHOTS && path === '/') await page.screenshot({ path: `${SHOTS}/fold-${style}-${lang}-${w}.png` })
          const at = `${path} ${name}, ${w}`
          if (now.inner !== w || now.scroll > w) bad.push(`${at}: the page is ${Math.max(now.inner, now.scroll)} wide`)
          // (the column is 480 px: beside it as much as the screen has, the same on both sides)
          const gap = Math.max(0, Math.floor((w - 480) / 2))
          if (now.bleed !== (gap ? `${gap}px ${gap}px` : '')) bad.push(`${at}: gaps kept beside the column, ${now.bleed || 'none'}`)
        }
      expect(bad).toEqual([])
    })

// The welcome and the page of the languages, folded and unfolded while they stand open (the review of fold-1228: they read the window's width, and
// no check opened them across a fold). The painting is a new install's: nothing is kept.
test.describe('a new phone', () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  for (const lang of ['ar', 'en'] as const)
    test(`${lang}: the welcome and the languages stand whole after each turn, as they do when opened there`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      const bad: string[] = []
      const boxes = () =>
        page.evaluate(() => {
          const at = (q: string) => {
            const r = document.querySelector(q)?.getBoundingClientRect()
            return r ? [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n)) : null
          }
          return { inner: innerWidth, scroll: document.documentElement.scrollWidth, page: at('[data-testid=welcome]'), art: at('.wl-art'), pill: at('[data-testid=welcome-lang]'), start: at('[data-testid=welcome] .wl-start') }
        })
      for (const [name, W, H, w, h] of FOLDS)
        for (const [from, to, way] of [[[W, H], [w, h], 'made narrow'], [[w, h], [W, H], 'made wide']] as const) {
          await page.setViewportSize({ width: to[0], height: to[1] })
          await page.goto(`/?lang=${lang}`)
          await page.getByTestId('welcome').waitFor()
          await page.waitForTimeout(1200)
          const opened = await boxes()
          await page.setViewportSize({ width: from[0], height: from[1] })
          await page.goto(`/?lang=${lang}`)
          await page.getByTestId('welcome').waitFor()
          await page.waitForTimeout(1200)
          await page.setViewportSize({ width: to[0], height: to[1] })
          await page.waitForTimeout(900)
          const now = await boxes()
          console.log(`welcome ${name}, ${way} to ${to[0]}: ${JSON.stringify(now)}; opened there ${JSON.stringify(opened)}`)
          if (SHOTS) await page.screenshot({ path: `${SHOTS}/welcome-${lang}-${from[0]}-to-${to[0]}.png` })
          if (now.inner !== to[0] || now.scroll > to[0]) bad.push(`${name}, ${way}: the page is ${Math.max(now.inner, now.scroll)} wide on ${to[0]}`)
          for (const k of ['page', 'art', 'pill', 'start'] as const)
            if (!opened[k] || !now[k] || opened[k]!.some((v, i) => Math.abs(v - now[k]![i]!) > 1)) bad.push(`${name}, ${way} to ${to[0]}: ${k} at ${now[k]}, opened there at ${opened[k]}`)
        }
      await page.setViewportSize({ width: 673, height: 841 })
      await page.goto(`/language?lang=${lang}`)
      await page.waitForTimeout(1500)
      await page.setViewportSize({ width: 360, height: 800 })
      await page.waitForTimeout(900)
      const l = await seen(page)
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/language-${lang}-360.png` })
      if (l.inner !== 360 || l.scroll > 360) bad.push(`the languages, folded: ${Math.max(l.inner, l.scroll)} wide on 360`)
      expect(bad).toEqual([])
    })
})
