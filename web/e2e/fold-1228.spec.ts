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
