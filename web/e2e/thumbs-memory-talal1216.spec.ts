import { expect, test, type Page } from '@playwright/test'

// Talal 16 Dec (relay/w1/topics/talal-1216-review.md §1, P0): scrolling «التصاميم الجاهزة» in the settings killed the
// web content process on his iPhone (Capacitor's «WebView process terminated», the app started again on the home page).
// Measured cause: every preview held a whole copy of the home page (its full height, thousands of nodes, its moving
// parts), so a grid of them held a dozen pages at once (on the simulator: 910 MB of layers with a picture, against 166).
// Now a ready look is its ground (one picture per reading direction with no word in it, drawn when the app is built and
// shipped in it) and its words set over it live in the reader's language (builder/thumb-text.tsx): a few boxes each,
// nothing fetched (the coordinator's decision of 16 Dec 18:07).
// This test holds the grid to a measured budget after scrolling it end to end, in Chrome's own measures (its DOM and its
// compositor's layers, over DevTools): it failed on c8f3c5830.
// The device's own gate is scripts/ios-memory-gate.sh. Run on the app's own build (vite preview), the mobile project:
//   BASE_URL=http://localhost:<port> npx playwright test e2e/thumbs-memory-talal1216.spec.ts --project=mobile

test.skip(({ isMobile }) => !isMobile, 'phone layouts (the mobile project)')
test.use({ viewport: { width: 390, height: 844 } })

const DAY = '2026-12-16'
// the budget (measured 16 Dec, ar: c8f3c5830 8,067 nodes and 2,670 MB of layers; with the pictures 9 nodes and 91 MB;
// the cut stills of (a), drawn live where no picture comes, about 1,100 nodes). The nodes of every preview together, and the compositor's layers' area
// in device pixels (each 4 bytes), with the whole grid drawn once; and a ready look's preview (its picture and its
// words) under 60 nodes.
const MAX_THUMB_NODES = 1500
const MAX_LAYER_MB = 120
const MAX_PIC_NODES = 60

async function open(page: Page, lang: string) {
  await page.clock.install({ time: new Date(`${DAY}T09:10:00+03:00`) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  const place = { lat: 21.27, lng: 40.42, timeZone: 'Asia/Riyadh', source: 'city', name: lang === 'ar' ? 'الطائف' : 'Taif' }
  await page.addInitScript(
    ([lang, place]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
    },
    [lang, place] as const,
  )
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 20_000 })
  await page.clock.runFor(4500)
  await page.locator('[data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 20_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.locator('[data-testid=mihrab-settings]').first().click()
  const card = page.locator('[data-testid=sp-look-current]')
  if (await card.count()) await card.click()
  await page.locator('[data-testid=home-look-settings]').waitFor()
}

/** Each preview of the grid scrolled into view in turn and drawn (the clock runs the drawing's own waits). */
async function drawAll(page: Page) {
  const thumbs = page.locator('[data-testid=home-look-settings] .bd-thumb')
  const n = await thumbs.count()
  for (let i = 0; i < n; i++) {
    const t = thumbs.nth(i)
    await t.scrollIntoViewIfNeeded()
    for (let k = 0; k < 40 && (await t.getAttribute('data-thumb')) !== 'ready'; k++) await page.clock.runFor(250)
  }
  return n
}

const stats = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('.bd-thumb')]
    let nodes = 0
    let max = 0
    for (const t of all) {
      const c = t.getElementsByTagName('*').length
      nodes += c
      max = Math.max(max, c)
    }
    const pic = Math.max(0, ...all.filter((t) => t.classList.contains('is-pic')).map((t) => t.getElementsByTagName('*').length))
    return { thumbs: all.length, ready: all.filter((t) => t.dataset.thumb === 'ready').length, nodes, max, pic, doc: document.getElementsByTagName('*').length }
  })

/** The compositor's layers that draw, their area in device pixels as MB (4 bytes a pixel). */
async function layerMB(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  let layers: { drawsContent: boolean; width: number; height: number }[] = []
  cdp.on('LayerTree.layerTreeDidChange', (e) => {
    if (e.layers) layers = e.layers as typeof layers
  })
  await cdp.send('LayerTree.enable')
  await page.clock.runFor(300)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await page.waitForTimeout(300)
  await cdp.send('LayerTree.disable')
  const dpr = await page.evaluate(() => devicePixelRatio)
  const px = layers.filter((l) => l.drawsContent).reduce((s, l) => s + l.width * l.height * dpr * dpr, 0)
  return { count: layers.length, mb: Math.round((px * 4) / 1048576) }
}

for (const lang of ['ar', 'en']) {
  test(`${lang}: the looks' grid scrolled end to end stays within its memory budget`, async ({ page }) => {
    test.setTimeout(180_000)
    await open(page, lang)
    const n = await drawAll(page)
    // and back to the top, then once more down: what was drawn stays drawn
    await page.locator('[data-testid=home-look-settings] .bd-thumb').first().scrollIntoViewIfNeeded()
    await page.clock.runFor(500)
    const s = await stats(page)
    const l = await layerMB(page)
    console.log(`thumbs-memory ${lang}: ${n} previews, ${s.ready} drawn, ${s.nodes} nodes in them (largest ${s.max}, largest ready look ${s.pic}), ${s.doc} in the page; ${l.count} layers, ${l.mb} MB`)
    expect(s.ready, 'every preview drawn').toBe(s.thumbs)
    expect(s.nodes, 'the previews’ nodes together').toBeLessThanOrEqual(MAX_THUMB_NODES)
    expect(l.mb, 'the compositor’s layers (MB)').toBeLessThanOrEqual(MAX_LAYER_MB)
    expect(s.pic, 'a ready look’s preview: its picture and its words').toBeLessThan(MAX_PIC_NODES)
    // the text of a preview in the reader's language (add256 §4): the look's ground, and its words set live in that language
    const dir = lang === 'ar' ? 'rtl' : 'ltr'
    await expect(page.locator('[data-testid=home-look-mihrab] img.bd-thumb-img')).toHaveAttribute('src', `/looks/mihrab-${dir}-day.webp`)
    await expect(page.locator('[data-testid=home-look-mihrab] .bd-thumb-words')).toContainText(lang === 'ar' ? 'الطائف' : 'Taif')
  })
}
