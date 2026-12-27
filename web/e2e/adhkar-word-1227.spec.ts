// The long words of the adhkar's tiles in WebKit, the iPhone's engine (theme/adhkar/tile-words.tsx): parted where we wrote the place, and only
// where wider than the column.
// (Chromium, Android's engine: ink-screens-1224.spec.ts, test 43.)
//   VITE_THEME_INK=on npx vite --port 5188, then:
//   BASE_URL=http://localhost:5188 npx playwright test e2e/adhkar-word-1227.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, webkit } from '@playwright/test'
import { WELCOMED } from '../playwright.config'
import { partedWords } from './helpers/parted'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
// (on the gate's machine there is none: a Mac runs it, scripts/gate-specs.mjs data)
test.skip(!fs.existsSync(webkit.executablePath()), 'Playwright WebKit is not installed (npx playwright install webkit)')

test('in WebKit a tile’s long word goes whole to its own line, and is parted only between two syllables and only where it is wider than its column', async ({ baseURL }) => {
  test.setTimeout(900_000)
  const browser = await webkit.launch({ channel: undefined })
  const bad: string[] = []
  const parted: Record<string, number> = {}
  try {
    for (const lang of ['ms', 'tl', 'sw', 'so', 'az', 'uz', 'en', 'de', 'fr', 'it', 'pt', 'ru', 'ku', 'ar', 'tr', 'id', 'es', 'bs', 'ha', 'yo', 'vi', 'ml', 'ta']) {
      const context = await browser.newContext({ baseURL, storageState: WELCOMED, viewport: { width: 375, height: 844 }, deviceScaleFactor: 3, serviceWorkers: 'block' })
      const page = await context.newPage()
      await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
      await page.addInitScript((l) => {
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
        localStorage.setItem('muslim.style.v1', JSON.stringify({ style: 'ink', appearance: 'day' }))
      }, lang)
      await page.goto('/today/adhkar?part=mawaqif')
      await expect(page.locator('.ai .ai-grid').first()).toBeVisible({ timeout: 60_000 })
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      for (const w of [320, 375, 390, 402, 430, 440]) {
        await page.setViewportSize({ width: w, height: 844 })
        const r = await partedWords(page)
        parted[lang] = (parted[lang] ?? 0) + r.n
        bad.push(...r.out.map((l) => `${lang} ${w}: ${l}`))
        if (process.env.SHOTS && [375, 390, 430].includes(w) && ['sw', 'uz', 'so', 'en', 'it', 'ml', 'ta'].includes(lang)) {
          fs.mkdirSync(process.env.SHOTS, { recursive: true })
          // the groups that hold a word with its place written
          const grids = page.locator('.ai .ai-grid:has(.ai-tile-w)')
          for (let k = 0; k < Math.min(3, await grids.count()); k++) await grids.nth(k).screenshot({ path: path.join(process.env.SHOTS, `tiles-${lang}-${w}-${k + 1}.png`) })
        }
      }
      // and at one and a half times the text's size, the star beside the word as it was
      await page.setViewportSize({ width: 360, height: 844 })
      await page.evaluate(() => void (document.documentElement.style.fontSize = '24px'))
      bad.push(...(await partedWords(page)).out.map((l) => `${lang} 360 large: ${l}`))
      if (process.env.SHOTS && ['sw', 'en'].includes(lang)) await page.locator('.ai .ai-grid.is-wide').first().screenshot({ path: path.join(process.env.SHOTS, `wide-${lang}-large.png`) })
      await context.close()
    }
  } finally {
    await browser.close()
  }
  console.log(`parted at their place in WebKit: ${JSON.stringify(parted)}`)
  expect(bad).toEqual([])
  for (const lang of ['sw', 'uz', 'en', 'ru']) expect(parted[lang], `${lang}: parted at their place`).toBeGreaterThan(0)
})
