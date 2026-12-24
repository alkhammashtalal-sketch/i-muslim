// The flower-arch welcome on the Android screens its author did not list (the independent review of welcome-island-140,
// 24 December 2026, relay/w1/0072-review-queue/review-welcome-island-140.md): no cutout, a hole at a corner, an unfolded
// phone, a 320 × 568 screen in Urdu, a system that never says where its cutouts are. The app is told it is Android
// (window.androidBridge), and AndroidBars.cutout() answers what each case gives; the network outside is refused.
//   BASE_URL=http://localhost:<port> npx playwright test e2e/welcome-break-1224.spec.ts --project=mobile
import { expect, test } from '@playwright/test'

type Case = { name: string; w: number; h: number; inset: number; hole: { x: number; y: number; w: number; h: number } | null | 'silent'; lang: string; top: 'chain' | 'rosette' | null }
const CASES: Case[] = [
  { name: 'a hole at a corner', w: 412, h: 915, inset: 48, hole: { x: 16, y: 12, w: 26, h: 26 }, lang: 'ar', top: 'rosette' },
  { name: 'no cutout', w: 412, h: 915, inset: 0, hole: null, lang: 'ar', top: 'rosette' },
  { name: 'a hole in the middle, in English', w: 412, h: 915, inset: 48, hole: { x: 193, y: 12, w: 26, h: 26 }, lang: 'en', top: 'chain' },
  { name: '320 x 568 in Urdu', w: 320, h: 568, inset: 0, hole: null, lang: 'ur', top: 'rosette' },
  { name: 'unfolded, the hole off the middle', w: 673, h: 841, inset: 48, hole: { x: 500, y: 12, w: 26, h: 26 }, lang: 'ar', top: 'rosette' },
  { name: 'the system never answers', w: 412, h: 915, inset: 48, hole: 'silent', lang: 'ar', top: null },
]
const SHOTS = process.env.SHOTS ?? ''
const FILE = { chain: 'welcome-flower.webp', rosette: 'welcome-flower-rosette.webp' }

test.skip(({ isMobile }) => !isMobile, 'a phone page')
test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })

for (const c of CASES) test(`the welcome on Android: ${c.name}`, async ({ page }) => {
  await page.setViewportSize({ width: c.w, height: c.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: c.inset, bottom: 0, left: 0, right: 0 } } as never)
  const art: string[] = []
  page.on('request', (r) => { const f = /\/art\/([^/?]+)/.exec(r.url())?.[1]; if (f) art.push(f) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(([hole, w, h]) => {
    const names = ['AndroidBars', 'StatusBar', 'SystemBars', 'SplashScreen', 'App', 'Preferences', 'Device', 'Haptics', 'LocalNotifications', 'Geolocation', 'Filesystem', 'Share', 'Keyboard', 'Network', 'CapacitorHttp', 'CapacitorCookies', 'WebView']
    const methods = ['cutout', 'setBehind', 'setStyle', 'hide', 'show', 'getInfo', 'get', 'set', 'remove', 'addListener', 'removeAllListeners', 'checkPermissions', 'getLanguageCode', 'getState', 'setBackgroundColor', 'setOverlaysWebView']
    const win = window as unknown as Record<string, unknown>
    win.androidBridge = { postMessage() {} }
    const cutout = () => (hole === 'silent' ? new Promise(() => undefined) : Promise.resolve({ rects: hole ? [hole] : [], width: w, height: h }))
    win.Capacitor = {
      PluginHeaders: names.map((name) => ({ name, methods: methods.map((m) => ({ name: m, rtype: 'promise' })) })),
      nativePromise: (p: string, m: string) => (p === 'AndroidBars' && m === 'cutout' ? cutout() : Promise.resolve({})),
      nativeCallback: () => '0',
    }
  }, [c.hole, c.w, c.h] as const)
  const t0 = Date.now()
  await page.goto(`/?lang=${c.lang}`)
  // the page is shown whatever the system says: its own limit is 3.5 s
  await page.locator('.wl-drawn').waitFor({ timeout: 30_000 })
  const shown = Date.now() - t0
  await page.waitForTimeout(600)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/welcome-${c.name.replace(/[^a-z0-9]+/gi, '-')}.png` })
  const box = await page.locator('.wl-art').boundingBox()
  console.log(`${c.name}: shown after ${shown} ms, top ${await page.locator('.wl').getAttribute('data-top')}, painting ${JSON.stringify(box)}, asked for ${art.filter((f) => f.startsWith('welcome')).join(' ')}`)

  if (c.top) {
    await expect(page.locator('.wl')).toHaveAttribute('data-top', c.top)
    // the painting from the screen's top edge: no band over it (CLAUDE.md §8 «حتى لا يتكرر» 4)
    expect(box?.y).toBe(0)
    // it is drawn, and the other painting is not asked for
    expect(await page.locator('.wl-paint').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(1320)
    expect(art).toContain(FILE[c.top])
    expect(art).not.toContain(FILE[c.top === 'chain' ? 'rosette' : 'chain'])
  }
  await expect(page.getByTestId('welcome-flower-cap')).toHaveCount(c.top === 'chain' ? 1 : 0)
  // nothing wider than the screen, the language's name whole, and «ابدأ» enters
  const wide = await page.evaluate(() => {
    const doc = document.documentElement
    const past = [...document.querySelectorAll('body *')].flatMap((el) => {
      const b = el.getBoundingClientRect()
      return b.width && (b.right > doc.clientWidth + 0.25 || b.left < -0.25) ? [`${el.tagName.toLowerCase()}.${el.getAttribute('class')} ${b.left.toFixed(2)}–${b.right.toFixed(2)}`] : []
    })
    return { over: doc.scrollWidth - doc.clientWidth, page: doc.clientWidth, window: window.innerWidth, past: past.slice(0, 12) }
  })
  expect(wide.over, `wider than the page: ${JSON.stringify(wide)}`).toBeLessThanOrEqual(0)
  expect(wide.page, `the page as wide as the screen: ${JSON.stringify(wide)}`).toBe(c.w)
  expect(await page.locator('.wl-lang-pill').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  await page.getByTestId('welcome-start').tap()
  await expect(page.getByTestId('welcome')).toHaveCount(0)
})
