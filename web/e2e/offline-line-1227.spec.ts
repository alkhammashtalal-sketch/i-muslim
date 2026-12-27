import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'

// «No connection» on every kind of page (offline-line/own.ts; CLAUDE.md §8 «حتى لا يتكرر» 4: the top of the screen one sky or one
// paper). A page whose own head reaches the phone's top edge drew over the app's strip, and a band of another colour stood behind
// the clock. On a phone with a notch (47) and on an iPhone SE (20), in each look the build has:
//   seen    the app's words are on the screen, whole, with nothing over them, and once;
//   apart   nothing written or framed stands nearer than 8 to it (§8 «حتى لا يتكرر» 3);
//   area    the status area is, without the connection, what it was with it, pixel for pixel (the qibla's one sky is drawn to cover
//           the page's upper part, which grows by the line, and its stars move with it: there no edge stands at the area's foot);
//   home    under a clock the start's picture is locked and says nothing in it: its line is a screen reader's alone, and the status
//           area is the one with the connection; where nothing is under a clock (a browser, an older Android) the strip stands
//           whole over it, as it always did (the store's /ask, and its /today/words while that page has no source, are that same start);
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
  { name: 'browser', w: 360, h: 740, top: 0, foot: 0 },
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
  ['words', '/today/words'],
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

async function open(browser: Browser, sz: (typeof SIZES)[number], look: (typeof LOOKS)[number], appearance: 'day' | 'auto' = 'day', at = '2027-01-20T10:30:00+03:00') {
  const ctx = await browser.newContext({ viewport: { width: sz.w, height: sz.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: sz.top, bottom: sz.foot, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(at))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  await page.addInitScript(([look, appearance]) => {
    if (location.protocol === 'about:') return
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    if (look !== 'store') localStorage.setItem('muslim.style.v1', JSON.stringify({ style: look, appearance }))
  }, [look, appearance] as const)
  /** The phone's bar comes or goes: the area over the page with it. */
  const area = (top: number) => cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, bottom: sz.foot, left: 0, right: 0 } } as never)
  return { ctx, page, area }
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

/** What stands nearer than 8 to the line over it or under it: words, buttons and cards. */
const near = (page: Page) =>
  page.evaluate(([words, premium]) => {
    const line = [...document.querySelectorAll<HTMLElement>('[role="status"]')].find((e) => e.textContent?.includes(words) && e.getBoundingClientRect().height > 1)
    if (!line) return ['no line']
    // the strip is the app's own bar, edge to edge under its header, as the store has it; the others are a line in the page
    const strip = line.classList.contains('banner')
    if (strip && !premium) return []
    const l = line.getBoundingClientRect()
    const out: string[] = []
    for (const e of document.querySelectorAll<HTMLElement>('main *, header *')) {
      if (e === line || line.contains(e) || e.contains(line) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
      const c = getComputedStyle(e)
      const drawn = (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent') || parseFloat(c.borderTopWidth) > 0 || c.boxShadow !== 'none'
      const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue?.trim())
      if (!drawn && !text) continue
      const b = e.getBoundingClientRect()
      if (!b.width || !b.height || b.right <= l.left || b.left >= l.right) continue
      // a ground the line stands on
      if (b.top <= l.top && b.bottom >= l.bottom) continue
      const gap = b.top >= l.bottom ? b.top - l.bottom : b.bottom <= l.top ? l.top - b.bottom : -1
      if (strip && b.bottom <= l.top + 1) continue
      if (gap < 7.5) out.push(`${e.getAttribute('data-testid') ?? (typeof e.className === 'string' ? e.className : e.tagName)} ${gap.toFixed(1)}`)
    }
    return out
  }, [WORDS, PREMIUM] as const)

/** The most two shots of the status area differ by, out of 255: point by point, or by the mean of each of 12 across and 2 down
 *  (`patches`), or so between the upper and the lower half of the one shot (`foot`). */
const apart = (page: Page, a: Buffer, b: Buffer, how: 'points' | 'patches' | 'foot' = 'points') =>
  page.evaluate(
    async ([a, b, how]) => {
      const px = async (src: string) => {
        const im = new Image()
        im.src = src
        await im.decode()
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d', { colorSpace: 'srgb' })!
        g.drawImage(im, 0, 0)
        const all = g.getImageData(0, 0, c.width, c.height).data
        if (how === 'points') return [all, all]
        const sum = new Array(12 * 2 * 4).fill(0) as number[]
        const n = new Array(12 * 2).fill(0) as number[]
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++) {
            const k = Math.floor((y * 2) / c.height) * 12 + Math.floor((x * 12) / c.width)
            n[k]++
            for (let q = 0; q < 4; q++) sum[k * 4 + q] += all[(y * c.width + x) * 4 + q]
          }
        const mean = sum.map((v, i) => v / n[Math.floor(i / 4)])
        return how === 'foot' ? [mean.slice(0, 12 * 4), mean.slice(12 * 4)] : [mean, mean]
      }
      const [[x, low], [y]] = await Promise.all([px(a), px(b)])
      let most = 0
      for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - (how === 'foot' ? low[i] : y[i])))
      return most
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`, how] as const,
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
        const online = sz.top ? await area() : null
        // the 6 points over the area's foot and the 6 under it
        const foot = async () => {
          if (!sz.top) return 0
          const s = await page.screenshot({ clip: { x: 0, y: sz.top - 6, width: sz.w, height: 12 }, animations: 'disabled', caret: 'hide' })
          return apart(page, s, s, 'foot')
        }
        const edge = await foot()
        const before = (await lines(page)).length
        // (where the page stood, to come back to it)
        await page.evaluate(() => Object.assign(window, { stood: [...document.querySelectorAll('*')].filter((e) => e.scrollTop > 0).map((e) => [e, e.scrollTop]) }))
        await ctx.setOffline(true)
        await page.waitForTimeout(400)
        const off = sz.top ? await area() : null
        const edgeOff = await foot()
        // the app's own strip where it has always stood, on a page of the store's drawing without the app's header: its upper edge is the
        // area's foot, to the point (never in «حبر», where the line is under each page's head)
        const strip = await page.evaluate((top) => [...document.querySelectorAll('.banner-offline')].some((e) => Math.abs(e.getBoundingClientRect().top - top) < 1), sz.top)
        let got = await lines(page)
        // the month opens at its own day, further down: the line is at the page's top, where the head is
        if (key === 'month' && got.length === 1 && got[0].y < 0) {
          await page.evaluate((words) => [...document.querySelectorAll('[role="status"]')].find((e) => e.textContent?.includes(words))?.scrollIntoView({ block: 'center' }), WORDS)
          await page.waitForTimeout(300)
          got = await lines(page)
        }
        const close = await near(page)
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `offline-${look}-${sz.name}-${key}.png`), animations: 'disabled' })
        }
        said[key] = got
        const most = online && off ? await apart(page, online, off, key === 'qibla' ? 'patches' : 'points') : 0
        if (before) bad.push(`${key}: said with a connection`)
        if (got.length !== 1) bad.push(`${key}: said ${got.length} times`)
        if (strip && look === 'ink' && sz.top) bad.push(`${key}: the app's strip in «حبر»`)
        const start = await page.getByTestId('mihrab-home').isVisible()
        if (start !== (key === 'home' || (['ask', 'words'].includes(key) && look === 'store'))) bad.push(`${key}: ${start ? 'the start' : 'not the start'}`)
        if (start && sz.top) {
          if (!(await page.locator('.sr-only[role="status"]', { hasText: WORDS }).count())) bad.push(`${key}: a screen reader is not told`)
          for (const g of got) if (g.seen) bad.push(`${key}: the start's picture changed (${g.by}, at ${g.y})`)
        } else for (const g of got) if (!g.seen) bad.push(`${key}: covered (${g.by}, at ${g.y})`)
        if (close.length && !start) bad.push(`${key}: nearer than 8 to the line: ${close.join(', ')}`)
        if (!strip && edgeOff > Math.max(3, edge + 1)) bad.push(`${key}: an edge at the area's foot (${edgeOff.toFixed(1)} of 255, ${edge.toFixed(1)} with a connection)`)
        // (the band that was behind the clock stood over 60 by the mean of its patches; the qibla's stars move by 8)
        if (most > (key === 'qibla' ? 12 : 3)) bad.push(`${key}: the status area changed (${most} of 255)`)
        await ctx.setOffline(false)
        await page.waitForTimeout(300)
        await page.evaluate(() => (window as unknown as { stood: [Element, number][] }).stood.forEach(([e, y]) => (e.scrollTop = y)))
        await page.waitForTimeout(200)
        if ((await lines(page)).length) bad.push(`${key}: still said once back`)
        if (online && (await apart(page, online, await area())) > 3) bad.push(`${key}: the top is not as it was once back`)
      }
      console.log(`FOUND ${JSON.stringify({ look, size: sz.name, said })}`)
      await ctx.close()
      expect(bad, bad.join('\n')).toEqual([])
    })

// The welcome hides the phone's bar, and it comes back over the home after it, with no `resize`: on an iPhone with a home button the
// area is 0 until then. The home follows it, within the second, both ways.
for (const look of LOOKS)
  test(`no connection, ${look}: the home's line follows the phone's bar as it comes and goes`, async ({ browser }) => {
    const { ctx, page, area } = await open(browser, SIZES[1], look)
    await area(0)
    await page.goto('/')
    await expect(page.getByTestId('mihrab-home')).toBeVisible()
    await ctx.setOffline(true)
    const strip = page.locator('.banner-offline')
    const told = page.getByTestId('home-offline')
    await expect(strip).toBeVisible()
    await expect(told).toHaveCount(0)
    await area(20)
    await expect(strip).toHaveCount(0, { timeout: 1000 })
    await expect(told).toHaveCount(1)
    await area(0)
    await expect(strip).toBeVisible({ timeout: 1000 })
    await expect(told).toHaveCount(0)
    await ctx.setOffline(false)
    await expect(strip).toHaveCount(0)
    await expect(told).toHaveCount(0)
    await ctx.close()
  })

// Where no page is under a clock, «حبر»'s light comes in from the colour of the bar over it (theme/ink-components.css): the page's first
// line and the bar's colour (theme-color, which Android's own strip takes as well) are one, in each of the night's lights and by day.
for (const [name, at] of [
  ['day', '2027-01-20T10:30:00+03:00'],
  ['afternoon', '2027-01-20T16:00:00+03:00'],
  ['evening', '2027-01-20T19:30:00+03:00'],
  ['late', '2027-01-21T01:00:00+03:00'],
  ['sahar', '2027-01-21T04:30:00+03:00'],
] as const)
  test(`«حبر» under a bar of its own colour, ${name}: no edge between them`, async ({ browser }) => {
    test.skip(!PREMIUM, 'a premium look')
    const { ctx, page } = await open(browser, SIZES[2], 'ink', 'auto', at)
    const bad: string[] = []
    for (const route of ['/today/times', '/today/adhkar', '/today/calendar']) {
      await page.goto(route)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(900)
      const s = await page.screenshot({ clip: { x: 0, y: 0, width: SIZES[2].w, height: 1 }, animations: 'disabled', caret: 'hide' })
      const [bar, most] = await page.evaluate(async (src) => {
        const im = new Image()
        im.src = src
        await im.decode()
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true })!
        g.drawImage(im, 0, 0)
        const all = g.getImageData(0, 0, c.width, c.height).data
        const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content
        g.fillStyle = bar
        g.fillRect(0, 0, 1, 1)
        const want = g.getImageData(0, 0, 1, 1).data
        let most = 0
        for (let i = 0; i < all.length; i++) most = Math.max(most, Math.abs(all[i] - want[i % 4]))
        return [bar, most] as const
      }, `data:image/png;base64,${s.toString('base64')}`)
      console.log(`EDGE ${name} ${route} ${bar} ${most}`)
      if (most > 2) bad.push(`${route}: ${most} of 255 from ${bar}`)
    }
    await ctx.close()
    expect(bad).toEqual([])
  })
