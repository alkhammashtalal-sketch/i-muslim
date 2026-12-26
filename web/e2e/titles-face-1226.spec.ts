// The titles' face (the coordinator, 26 December 2026 22:30, 6): Amiri for Arabic letters, and for a letter it has not the interface's own
// face, where a Russian title and a Turkish «ğ» were drawn in a Times. Arabic and English are to the pixel as they were: each page is
// taken twice as it is, then with the old face put back over it, and the pictures are the same. The letters alone are in them, every one
// in its place: Chrome draws a sky, or a frame's curve, a shade otherwise each time a style changes (run 51997773915: 1 to 30 of 255 in one
// tile of the sky, in no letter).
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

const WAS = `:root { --font-text: 'Amiri Arabic', 'IBM Plex Sans Arabic', serif !important }
.mh-page { --mh-amiri: 'Amiri Arabic', 'Amiri', 'IBM Plex Sans Arabic', serif !important }`
const LETTERS = `*, *::before, *::after { background: none !important; border-color: transparent !important; box-shadow: none !important; text-shadow: none !important; -webkit-text-fill-color: #111 !important }
html { background: #fff !important } img, svg, canvas, video { visibility: hidden !important } svg text { visibility: visible !important; fill: #111 !important; stroke: none !important }`
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }

async function open(page: Page, path: string, lang: string) {
  await page.clock.setFixedTime(new Date('2026-12-26T07:00:00Z'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, undefined, { samples: true })
  await page.addInitScript((p) => {
    localStorage.setItem('muslim.place.v1', JSON.stringify(p))
    localStorage.setItem('muslim.welcome.v1', '1')
  }, RIYADH)
  await page.goto(`${path}?lang=${lang}`)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
}

const PAGES = ['/ask', '/', '/today/times', '/today/calendar', '/today/names', '/today/adhkar', '/today/goals', '/today/ramadan', '/today/newmuslim', '/quran', '/quran/36', '/quran/ward', '/books', '/hadith/4709', '/sources']

for (const lang of ['ar', 'en'])
  test(`${lang}: every page to the pixel as with the old face`, async ({ page }) => {
    test.setTimeout(600_000)
    await page.setViewportSize({ width: 390, height: 2400 })
    const out: string[] = []
    for (const path of PAGES) {
      await open(page, path, lang)
      await page.addStyleTag({ content: LETTERS })
      await page.waitForTimeout(400)
      const [a, b] = [await page.screenshot(), await page.screenshot()]
      // (there are letters in it, and one of them changed is seen)
      const was = await page.locator('body').evaluate((e) => ((e as HTMLElement).style.letterSpacing = '0.02px'))
      if ((await page.screenshot()).equals(b)) out.push(`${path}: blind to ${was}`)
      await page.locator('body').evaluate((e) => (e as HTMLElement).style.removeProperty('letter-spacing'))
      if (!a.equals(b)) out.push(`${path}: not at rest`)
      const st = await page.addStyleTag({ content: WAS })
      await page.waitForTimeout(400)
      const old = await page.screenshot()
      if (!old.equals(b)) {
        out.push(`${path}: not the same`)
        if (process.env.SHOTS) for (const [n, x] of [['now', b], ['was', old]] as const) (await import('node:fs')).writeFileSync(`${process.env.SHOTS}/face-${lang}${path.replace(/\W/g, '-')}-${n}.png`, x)
      }
      await st.evaluate((e) => (e as Element).remove())
    }
    expect(out).toEqual([])
  })

test('a Russian, an Uzbek and a Turkish title in no Times', async ({ page }) => {
  test.setTimeout(300_000)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const seen: Record<string, string[]> = {}
  for (const lang of ['ru', 'uz', 'tr'])
    for (const path of ['/ask', '/today/times', '/today/names']) {
      await open(page, path, lang)
      await page.evaluate(() => {
        for (const e of document.querySelectorAll<HTMLElement>('body *')) if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && /^"?'?Amiri Arabic/.test(getComputedStyle(e).fontFamily)) e.setAttribute('data-t', '')
      })
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
      const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-t]' })
      for (const nodeId of nodeIds) for (const f of (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts) (seen[`${lang} ${path}`] ??= []).includes(f.familyName) || seen[`${lang} ${path}`].push(f.familyName)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/titles-${lang}${path.replace(/\W/g, '-')}.png` })
    }
  console.log('FACES', JSON.stringify(seen))
  expect(Object.keys(seen).length).toBeGreaterThanOrEqual(3)
  expect(Object.entries(seen).filter(([, f]) => f.some((x) => /times|serif|tinos|gelasio|georgia/i.test(x) && !/sans/i.test(x)))).toEqual([])
})

// The hadith's grade is a badge in the source's box, of two lines or more on the ward's page (the coordinator, 26 December 2026 22:30, 2).
test('the grade’s words are whole on a phone 320 wide, in the largest text too', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  for (const size of ['100%', '200%']) {
    await open(page, '/quran/ward', 'ar')
    await page.addStyleTag({ content: `html { font-size: ${size} !important }` })
    await page.locator('.dt-grade').first().waitFor()
    await page.waitForTimeout(300)
    const broken = await page.evaluate(() => {
      const out: string[] = []
      for (const g of document.querySelectorAll('.dt-grade')) {
        const w = document.createTreeWalker(g, NodeFilter.SHOW_TEXT)
        for (let n = w.nextNode(); n; n = w.nextNode())
          for (const m of n.textContent!.matchAll(/\S+/g)) {
            const r = document.createRange()
            r.setStart(n, m.index)
            r.setEnd(n, m.index + m[0].length)
            if (new Set([...r.getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top))).size > 1) out.push(m[0])
          }
      }
      return out
    })
    expect(broken, size).toEqual([])
    // its last line stands off the edge, by its line's box, and the badge is as high as it was at the app's own size
    const [high, foot] = await page.locator('.dt-grade').first().evaluate((g) => {
      const r = document.createRange()
      r.selectNodeContents(g)
      return [g.getBoundingClientRect().height, g.getBoundingClientRect().bottom - r.getBoundingClientRect().bottom]
    })
    expect(foot, `${size}: under the last line`).toBeGreaterThanOrEqual(size === '100%' ? 2 : 4)
    if (size === '100%') expect(high).toBeCloseTo(28, 1)
    if (process.env.SHOTS) await page.locator('.dt-grade').first().screenshot({ path: `${process.env.SHOTS}/grade-320-${size.replace('%', '')}.png` })
  }
})
