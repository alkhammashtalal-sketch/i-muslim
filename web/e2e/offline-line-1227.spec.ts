import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'

// «No connection» on every kind of page (offline-line/own.ts; CLAUDE.md §8 «حتى لا يتكرر» 4: the top of the screen one sky or one
// paper). A page whose own head reaches the phone's top edge drew over the app's strip, and a band of another colour stood behind
// the clock. On a phone with a notch (47) and on an iPhone SE (20), in each look the build has:
//   seen    the app's words are on the screen, whole, with nothing over them, and once;
//   area    the status area is, without the connection, what it was with it, pixel for pixel;
//   back    with the connection again the line is gone and the page stands where it stood.
//   cd web && npx vite --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/offline-line-1227.spec.ts --project=mobile --workers=1
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const SHOTS = process.env.SHOTS ?? ''
const PREMIUM = process.env.RELEASE_FLAGS === 'premium'
const SIZES = [
  { name: 'notch', w: 390, h: 844, top: 47, foot: 34 },
  { name: 'se', w: 375, h: 667, top: 20, foot: 0 },
] as const
const LOOKS = PREMIUM ? (['ink', 'ornate'] as const) : (['store'] as const)
const PAGES: [key: string, route: string][] = [
  ['home', '/'],
  ['times', '/today/times'],
  ['month', '/today/month'],
  ['calendar', '/today/calendar'],
  ['goals', '/today/goals'],
  ['qibla', '/today/qibla'],
  ['names', '/today/names'],
  ['name', '/today/name/5'],
  ['tasbih', '/today/tasbih'],
  ['adhkar', '/today/adhkar'],
  ['ramadan', '/today/ramadan'],
  ['newmuslim', '/today/newmuslim'],
  ['books', '/books'],
  ['ask', '/ask'],
  ['reading', '/quran/112'],
  ['reciters', '/quran/reciters'],
  ['downloads', '/quran/downloads'],
  ['ward', '/quran/ward'],
  ['verify', '/verify'],
  ['sources', '/sources'],
]
const WORDS = 'أنت غير متصل بالإنترنت'

async function open(browser: Browser, sz: (typeof SIZES)[number], look: (typeof LOOKS)[number]) {
  const ctx = await browser.newContext({ viewport: { width: sz.w, height: sz.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: sz.top, bottom: sz.foot, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date('2027-01-20T10:30:00+03:00'))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  await page.addInitScript((look) => {
    if (location.protocol === 'about:') return
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    if (look !== 'store') localStorage.setItem('muslim.style.v1', JSON.stringify({ style: look, appearance: 'day' }))
  }, look)
  return { ctx, page }
}

/** Every place the words are drawn: seen whole at its middle and near its two ends, or covered. */
const lines = (page: Page) =>
  page.evaluate((words) => {
    const out: { y: number; seen: boolean; by: string }[] = []
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue?.includes(words) || !n.parentElement?.checkVisibility()) continue
      const g = document.createRange()
      g.selectNodeContents(n)
      const b = g.getBoundingClientRect()
      if (!b.width) continue
      const e = n.parentElement
      const over = [0.05, 0.5, 0.95].flatMap((x) => [0.15, 0.85].map((y) => document.elementFromPoint(b.left + b.width * x, b.top + b.height * y)))
      const bad = over.find((o) => !o || !(o === e || e.contains(o) || o.contains(e)))
      out.push({ y: Math.round(b.top), seen: bad === undefined, by: e.closest('[data-testid]')?.getAttribute('data-testid') ?? e.className })
    }
    return out
  }, WORDS)

/** The most two shots of the status area differ by, out of 255. */
const apart = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async ([a, b]) => {
      const px = async (src: string) => {
        const im = new Image()
        im.src = src
        await im.decode()
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d', { colorSpace: 'srgb' })!
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const [x, y] = await Promise.all([px(a), px(b)])
      let most = 0
      for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - y[i]))
      return most
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
  )

for (const look of LOOKS)
  for (const sz of SIZES)
    test(`no connection, ${look}, ${sz.name}: said once and whole, the status area as it was`, async ({ browser }) => {
      test.setTimeout(PAGES.length * 40_000)
      const { ctx, page } = await open(browser, sz, look)
      const bad: string[] = []
      const said: Record<string, unknown> = {}
      for (const [key, route] of PAGES) {
        await page.goto(route)
        await page.waitForLoadState('networkidle').catch(() => undefined)
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(1200)
        const area = () => page.screenshot({ clip: { x: 0, y: 0, width: sz.w, height: sz.top }, animations: 'disabled', caret: 'hide' })
        const online = await area()
        const before = (await lines(page)).length
        await ctx.setOffline(true)
        await page.waitForTimeout(400)
        const got = await lines(page)
        const off = await area()
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `offline-${look}-${sz.name}-${key}.png`), animations: 'disabled' })
        }
        said[key] = got
        const most = await apart(page, online, off)
        if (before) bad.push(`${key}: said with a connection`)
        if (got.length !== 1) bad.push(`${key}: said ${got.length} times`)
        for (const g of got) if (!g.seen) bad.push(`${key}: covered (${g.by}, at ${g.y})`)
        if (most > 3) bad.push(`${key}: the status area changed (${most} of 255)`)
        await ctx.setOffline(false)
        await page.waitForTimeout(300)
        if ((await lines(page)).length) bad.push(`${key}: still said once back`)
        if ((await apart(page, online, await area())) > 3) bad.push(`${key}: the top is not as it was once back`)
      }
      console.log(`FOUND ${JSON.stringify({ look, size: sz.name, said })}`)
      await ctx.close()
      expect(bad, bad.join('\n')).toEqual([])
    })
