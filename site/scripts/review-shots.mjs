// The site's pictures for review (add-on 0072-add277 §3.1): each section of the real page, as served by
// site/scripts/serve.mjs with its real headers, in Arabic, English, Urdu and French, at 390 and 1440 (and 320 and 768,
// ج15), named as phase 0's before/ pictures (<lang>-<width>-<section>.png), and a short video of the tour and its
// motion at 390 and 1440 (Arabic).
//   node site/scripts/review-shots.mjs <out dir> [--video]
// Playwright's Chrome: a web slot (CLAUDE.md §12).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createServer } from './serve.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(path.join(ROOT, 'web/package.json'))
const { chromium } = require('playwright')
const OUT = path.resolve(process.argv[2])
const PORT = Number(process.env.PORT ?? 8865)
const BASE = `http://127.0.0.1:${PORT}`
const open = (l) => (l === 'ar' ? '/?lang=ar' : `/${l}/`)
const SIZES = { 320: [320, 700], 390: [390, 844], 768: [768, 1024], 1440: [1440, 1000] }
const SECTIONS = [['features', '#features'], ['listen', '#listen'], ['share', '#share'], ['sources', '#sources'], ['langs', '#langs'], ['get', '#get'], ['footer', 'footer']]

const server = createServer().listen(PORT, '127.0.0.1')
const browser = await chromium.launch({ channel: 'chrome' })
fs.mkdirSync(OUT, { recursive: true })
try {
  for (const l of ['ar', 'en', 'ur', 'fr'])
    for (const [w, [vw, vh]] of Object.entries(SIZES)) {
      const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: vw < 800, hasTouch: vw < 800 })
      const page = await ctx.newPage()
      const name = (s) => path.join(OUT, `${l}-${w}-${s}.png`)
      await page.goto(BASE + open(l))
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(1800)
      await page.screenshot({ path: name('hero-viewport') })
      await page.locator('#hero').screenshot({ path: name('hero') })
      for (const [s, sel] of SECTIONS) {
        await page.locator(sel).scrollIntoViewIfNeeded()
        await page.waitForTimeout(700)
        await page.locator(sel).screenshot({ path: name(s) })
      }
      await page.evaluate(() => scrollTo(0, 0))
      await page.waitForTimeout(400)
      await page.screenshot({ path: name('fullpage'), fullPage: true })
      // the tour: the home, then «اسأل», then the new steps (the muezzins, the widgets)
      await page.locator('#startTour').click()
      await page.waitForTimeout(2600)
      await page.evaluate(() => scrollTo(0, 0))
      if (vw < 920) await page.locator('#mStep').evaluate((e) => e.scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(500)
      await page.screenshot({ path: name('hero-tour-home') })
      for (const [step, s] of [['ask', 'hero-tour-ask'], ['muezzins', 'hero-tour-muezzins'], ['widgets', 'hero-tour-widgets'], ['library', 'hero-tour-library']]) {
        const k = await page.evaluate((id) => [...document.querySelectorAll('#chaps button')].length && id, step)
        void k
        await page.evaluate((id) => {
          const f = document.querySelector(`#feats [data-step="${id}"]`)
          if (f) f.click()
        }, step)
        await page.waitForTimeout(4200)
        await page.evaluate(() => scrollTo(0, 0))
        if (vw < 920) await page.locator('#mStep').evaluate((e) => e.scrollIntoView({ block: 'start' }))
        await page.waitForTimeout(600)
        await page.screenshot({ path: name(s) })
      }
      await ctx.close()
      console.log(l, w)
    }
  if (process.argv.includes('--video'))
    for (const [w, [vw, vh]] of [['390', [390, 844]], ['1440', [1440, 1000]]]) {
      const dir = path.join(OUT, 'video', `tmp-${w}`)
      const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: vw, height: vh } } })
      const page = await ctx.newPage()
      await page.goto(BASE + '/?lang=ar')
      await page.waitForTimeout(2500)
      await page.locator('#startTour').click()
      if (vw < 920) await page.waitForTimeout(800)
      await page.locator('#play').click()
      await page.waitForTimeout(48_000)
      await page.locator('#listen').scrollIntoViewIfNeeded()
      await page.waitForTimeout(2500)
      await page.locator('#share').scrollIntoViewIfNeeded()
      await page.waitForTimeout(4000)
      await page.locator('#bigFan').click()
      await page.waitForTimeout(2500)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(1000)
      const v = page.video()
      await ctx.close()
      fs.renameSync(await v.path(), path.join(OUT, 'video', `ar-${w}-tour-effects.webm`))
      fs.rmSync(dir, { recursive: true, force: true })
      console.log('video', w)
    }
} finally {
  await browser.close()
  server.close()
}
