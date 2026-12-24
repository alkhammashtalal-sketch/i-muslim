// CLAUDE.md §8 «حتى لا يتكرر» 4 (the coordinator, 21 Dec, after welcome-island-140's shots): on an Android phone taller
// than the painting (a Pixel 7's 412 × 915) the welcome's top is the painting's own sky, with no band and no hard edge
// under the status area. The app is told it is Android (window.androidBridge) and AndroidBars.cutout() answers a centred
// punch hole, as the welcome-island-140 shots did; the pixels are read from the page's own screenshot. And the same with
// the hole at a corner (the rosette): the system's top inset counts it though the status bar is hidden on this page
// (Capacitor's SystemBars: the bars and the cutout), so the inset is given in both, as such a phone gives it.
import { expect, test } from '@playwright/test'

const PHONES = [
  { where: 'in the middle', hole: { x: 193, y: 12, w: 26, h: 26 }, top: 'chain' },
  { where: 'at a corner', hole: { x: 16, y: 12, w: 26, h: 26 }, top: 'rosette' },
] as const
/** The top inset of a phone with such a hole, the status bar hidden (CSS px). */
const INSET = 48
const W = 412
const H = 915
/** The page's ground (welcome.css .wl): a band of it above the painting is what this keeps away. */
const GROUND = [24, 44, 87]

/** A hard horizontal edge: the share of the screen's columns whose light changes the same way (by more than 4) from one
 *  row to the next. The band's foot made 0.51 or more in the before shot; the painting's own gold and lapis stay low,
 *  their changes going both ways. */
const EDGE = 0.3

test.use({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })

for (const phone of PHONES) test(`the flower arch hangs from the top of a taller Android screen, its hole ${phone.where}: no band, no edge under the status area`, async ({ page, browser }) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: INSET, bottom: 0, left: 0, right: 0 } } as never)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(([hole, w, h]) => {
    const names = ['AndroidBars', 'StatusBar', 'SystemBars', 'SplashScreen', 'App', 'Preferences', 'Device', 'Haptics', 'LocalNotifications', 'Geolocation', 'Filesystem', 'Share', 'Keyboard', 'Network', 'CapacitorHttp', 'CapacitorCookies', 'WebView']
    const methods = ['cutout', 'setBehind', 'setStyle', 'hide', 'show', 'getInfo', 'get', 'set', 'remove', 'addListener', 'removeAllListeners', 'checkPermissions', 'getLanguageCode', 'getState', 'setBackgroundColor', 'setOverlaysWebView']
    const win = window as unknown as Record<string, unknown>
    win.androidBridge = { postMessage() {} }
    win.Capacitor = {
      PluginHeaders: names.map((name) => ({ name, methods: methods.map((m) => ({ name: m, rtype: 'promise' })) })),
      nativePromise: (p: string, m: string) => Promise.resolve(p === 'AndroidBars' && m === 'cutout' ? { rects: [hole], width: w, height: h } : {}),
      nativeCallback: () => '0',
    }
  }, [phone.hole, W, H] as const)
  await page.goto('/?lang=ar')
  await page.locator('.wl-drawn').waitFor({ timeout: 30_000 })
  await expect(page.locator('.wl')).toHaveAttribute('data-top', phone.top)
  await page.waitForTimeout(800)
  // the pixels: the top 60 rows of the screenshot, read on a blank page (no CSP there)
  const png = (await page.screenshot({ clip: { x: 0, y: 0, width: W, height: 60 }, animations: 'disabled' })).toString('base64')
  const blank = await browser.newPage()
  const m = await blank.evaluate(async ([src, w, ground]) => {
    const img = new Image()
    await new Promise((ok, no) => Object.assign(img, { onload: ok, onerror: no, src }))
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    const lum = (i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    // the most coherent change from one row to the next, over the screen's whole width
    let edge = 0
    for (let y = 0; y + 1 < img.height; y++) {
      let n = 0
      for (let x = 0; x < w; x++) {
        const dl = lum(((y + 1) * img.width + x) * 4) - lum((y * img.width + x) * 4)
        if (Math.abs(dl) > 4) n += dl > 0 ? 1 : -1
      }
      edge = Math.max(edge, Math.abs(n) / w)
    }
    // the ground's own colour in the top 12 rows (a band of it is flat; the painting's sky is not)
    let flat = 0
    for (let y = 0; y < 12; y++) for (let x = 0; x < w; x++) {
      const i = (y * img.width + x) * 4
      if (Math.abs(d[i] - ground[0]) <= 1 && Math.abs(d[i + 1] - ground[1]) <= 1 && Math.abs(d[i + 2] - ground[2]) <= 1) flat++
    }
    return { edge, flat: flat / (12 * w) }
  }, [`data:image/png;base64,${png}`, W, GROUND] as const)
  await blank.close()
  console.log(`android top, the hole ${phone.where}: hardest row-to-row edge ${m.edge.toFixed(2)}, ground-coloured share of the top 12 rows ${(m.flat * 100).toFixed(1)}%`)
  expect(m.flat).toBeLessThan(0.05)
  expect(m.edge).toBeLessThan(EDGE)
  // the painting from the screen's top edge
  expect((await page.locator('.wl-art').boundingBox())?.y).toBe(0)
})
