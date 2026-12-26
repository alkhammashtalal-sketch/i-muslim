import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Every daily page's edges on a phone (CLAUDE.md §8, Talal 16 Dec 11:30, «حتى لا يتكرر» 4; relay/w1/topics/talal-1216-review.md
// §2: «يتلاشى بقناع ناعم (نحو 24pt)، ولا يُغطّى بشريط صلب أبدًا»), at rest and after the page has moved 300 and 800 px, at
// 390 × 844, 320 × 568 and 440 × 956, the status area and the home indicator emulated as home-top-talal1216.spec.ts does:
//   scroll  the page moves inside its own frame, the document never (the situation pages' whole document did);
//   area    the status area is the page's own ground, pixel for pixel, at rest and moved: nothing of the page behind the
//           clock, nothing laid over it;
//   melt    what leaves the page's top edge fades over the status area's height, 24 px at the most: the page's content
//           made black for the measure, each 1 px row under the area no darker than its place in the fade, and black
//           under it (nothing hidden that should be read);
//           (with the fade taken off, the same measure must see the hard line: it is told so once a size);
//   foot    the page reaches the screen's bottom edge, its last line clear of the home indicator;
//   line    the app's offline line stands above the page, on the lit times page too, by night.
// On the line before (884da830b) it fails on: the situation page's scroll, the times page's area, every page's melt and foot.
//   cd web && npx vite --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/daily-top-1225.spec.ts --project=mobile --workers=1
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const SHOTS = process.env.SHOTS ?? ''
const SIZES = [
  { name: '390', w: 390, h: 844, top: 47, foot: 34, dpr: 2 },
  { name: '320', w: 320, h: 568, top: 20, foot: 0, dpr: 2 },
  { name: '440', w: 440, h: 956, top: 62, foot: 34, dpr: 2 },
] as const
type Size = { name: string; w: number; h: number; top: number; foot: number; dpr: number }
const DAY = '2027-02-10T16:30:00+03:00' // 3 Ramadan 1448, before Maghrib
const NIGHT = '2027-02-10T21:30:00+03:00'
/** Each daily page of the shared frame that has a page's length without the server. */
const PAGES: [key: string, route: string, time?: string][] = [
  ['ramadan', '/today/ramadan'],
  ['situation', '/mawaqif/graves'],
  ['times', '/today/times'],
  ['times-night', '/today/times', NIGHT],
  ['calendar', '/today/calendar'],
  ['goals', '/today/goals'],
  ['month', '/today/month'],
  ['name', '/today/name/5'],
  ['qibla', '/today/qibla'],
  ['sources', '/sources'],
  ['translations', '/today/translations'],
  ['wird', '/today/wird'],
  ['new-muslim', '/today/newmuslim'],
  ['lesson', '/today/lesson/prayer'],
]

async function open(browser: Browser, sz: Size, route: string, time: string, lang = 'ar', ready = '.dt-screen .dt-head h1', texts = false) {
  const ctx = await browser.newContext({ viewport: { width: sz.w, height: sz.h }, deviceScaleFactor: sz.dpr, isMobile: true, hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: sz.top, bottom: sz.foot, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(time))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  // (the texts of the pages that ask our server for them: its own answers, from the samples where the rows are not at hand)
  if (texts) await workerRoutes(page, undefined, { samples: true })
  await page.addInitScript((lang) => {
    if (location.protocol === 'about:') return
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
  }, lang)
  await page.goto(route)
  await page.locator(ready).first().waitFor({ timeout: 30_000 })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
  return { ctx, page }
}

/** Where the page stands: its scroller, the document, and how far down it goes. */
const frame = (page: Page) =>
  page.evaluate(() => {
    const all = document.querySelectorAll<HTMLElement>('.dt-screen')
    const sc = all[0]
    const r = sc.getBoundingClientRect()
    const doc = document.scrollingElement!
    const last = [...sc.querySelectorAll<HTMLElement>('main > *')].filter((e) => e.getClientRects().length).at(-1)
    return { n: all.length, top: r.top, bottom: r.bottom, y: sc.scrollTop, end: sc.scrollHeight - sc.clientHeight, doc: doc.scrollHeight - innerHeight, docY: doc.scrollTop, last: last ? last.getBoundingClientRect().bottom : 0 }
  })

/** The top `rows` px of the screen with `css` added for the shot (through the CSSOM: the app's CSP refuses a <style>). */
async function shoot(page: Page, sz: Size, rows: number, css = '') {
  if (css)
    await page.evaluate((css) => {
      const sh = new CSSStyleSheet()
      sh.replaceSync(css)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh]
    }, css)
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: sz.w, height: rows }, animations: 'disabled', caret: 'hide' })
  if (css) await page.evaluate(() => (document.adoptedStyleSheets = document.adoptedStyleSheets.slice(0, -1)))
  return png
}

/** Two shots row by row (1 px each): the mean and the most of the largest channel's difference, and `a`'s and `b`'s mean light. */
const rowsApart = (page: Page, a: Buffer, b: Buffer, dpr: number) =>
  page.evaluate(
    async ([a, b, dpr]) => {
      const load = async (src: string) => {
        const im = new Image()
        im.src = src
        await im.decode()
        return im
      }
      const [A, B] = await Promise.all([load(a), load(b)])
      const W = A.naturalWidth
      const px = (im: HTMLImageElement) => {
        const c = Object.assign(document.createElement('canvas'), { width: W, height: im.naturalHeight })
        const g = c.getContext('2d', { colorSpace: 'srgb' })!
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, W, im.naturalHeight).data
      }
      const da = px(A)
      const db = px(B)
      const out: { mean: number; most: number; a: number; b: number }[] = []
      for (let y = 0; y < Math.floor(A.naturalHeight / dpr); y++) {
        let sum = 0
        let most = 0
        let la = 0
        let lb = 0
        const n = W * dpr
        for (let i = y * dpr * W * 4, e = i + n * 4; i < e; i += 4) {
          const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]))
          sum += d
          if (d > most) most = d
          la += (da[i] + da[i + 1] + da[i + 2]) / 3
          lb += (db[i] + db[i + 1] + db[i + 2]) / 3
        }
        out.push({ mean: sum / n, most, a: la / n, b: lb / n })
      }
      return out
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`, dpr] as const,
  )

const GROUND = '.dt-screen * { visibility: hidden !important }'
/** The page's content black, over all its width, for the measure of the fade. */
const BLACK = `${GROUND}
.dt-screen > header, .dt-screen > main { visibility: visible !important; background: #000 !important }`

for (const sz of SIZES)
  test(`every daily page at ${sz.name}: its own scroll, the status area untouched, the melt under it, the foot`, async ({ browser }) => {
    test.setTimeout(PAGES.length * 45_000)
    const bad: string[] = []
    let melted = 0
    for (const [key, route, time] of PAGES) {
      const say = (x: string) => bad.push(`${key}: ${x}`)
      const opened = await open(browser, sz, route, time ?? DAY).catch((e: Error) => say(`did not open (${e.message.split('\n')[0]})`))
      if (typeof opened !== 'object') continue
      const { ctx, page } = opened
      const f0 = await frame(page)
      if (f0.n !== 1) say(`${f0.n} frames`)
      if (Math.abs(f0.top - sz.top) > 0.6) say(`the page begins at ${f0.top}, the status area is ${sz.top}`)
      if (Math.abs(f0.bottom - sz.h) > 0.6) say(`the page ends at ${f0.bottom} of ${sz.h}`)
      const deep = Math.min(24, sz.top)
      const rows = sz.top + deep + 6
      let rest: Buffer | null = null
      for (const want of [0, 300, 800]) {
        const y = await page.evaluate((y) => {
          const sc = document.querySelector<HTMLElement>('.dt-screen')!
          sc.scrollTop = y
          // a page whose document moves instead is moved too, and fails below
          document.scrollingElement!.scrollTop = y
          return sc.scrollTop
        }, want)
        await page.waitForTimeout(120)
        const f = await frame(page)
        if (f.doc > 1 || f.docY > 0) say(`the document moves (${f.doc} px longer than the screen)`)
        const at = `@${want}${y === want ? '' : ` (at its end, ${Math.round(y)})`}`
        const shown = await shoot(page, sz, rows)
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `daily-${sz.name}-${key}-${want}.png`), animations: 'disabled' })
        }
        const ground = await shoot(page, sz, rows, GROUND)
        rest ??= ground
        // the area: the page's own ground now, and the same as at rest
        for (const [what, b] of [['the page’s ground', ground], ['the area at rest', rest]] as const) {
          const d = (await rowsApart(page, shown, b, sz.dpr)).slice(0, sz.top)
          const most = Math.max(...d.map((r) => r.most))
          if (most > 3) say(`${at}: the status area is not ${what} (${most} of 255 at row ${d.findIndex((r) => r.most === most)})`)
        }
        const mask = await page.evaluate(() => getComputedStyle(document.querySelector('.dt-screen')!).maskImage)
        if (want === 0) {
          if (mask !== 'none') say(`at rest: masked (${mask})`)
          continue
        }
        if (y < 40) continue
        const black = await shoot(page, sz, rows, BLACK)
        if (!melted++) {
          // the measure itself: without the fade the first row under the area is the page's content whole
          const cut = await rowsApart(page, await shoot(page, sz, rows, `${BLACK}\n.dt-screen { -webkit-mask-image: none !important; mask-image: none !important }`), ground, sz.dpr)
          expect((cut[sz.top].b - cut[sz.top].a) / cut[sz.top].b, 'the measure sees a hard line').toBeGreaterThan(0.97)
        }
        const d = (await rowsApart(page, black, ground, sz.dpr)).slice(sz.top)
        // each row's part of the content: 1 is black, 0 the ground
        const part = d.map((r) => (r.b - r.a) / Math.max(1, r.b))
        for (let k = 0; k < deep; k++) if (part[k] > (k + 1) / deep + 0.04) say(`${at}: ${Math.round(part[k] * 100)} % of the content ${k} px under the area, ${Math.round(((k + 1) / deep) * 100)} % at the most`)
        if (part[deep + 1] < 0.97) say(`${at}: still faded ${deep + 1} px under the area (${Math.round(part[deep + 1] * 100)} %)`)
      }
      // the foot: at the page's end its last line stands clear of the home indicator
      await page.evaluate(() => {
        const sc = document.querySelector<HTMLElement>('.dt-screen')!
        sc.scrollTop = sc.scrollHeight
      })
      await page.waitForTimeout(80)
      const e = await frame(page)
      if (e.last > sz.h - sz.foot + 0.6) say(`the last line ends at ${Math.round(e.last)}, over the home indicator (${sz.h - sz.foot})`)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `daily-${sz.name}-${key}-end.png`), animations: 'disabled' })
      await ctx.close()
    }
    expect([...new Set(bad)], bad.join('\n')).toEqual([])
    // the fade was measured, not passed over: most of these pages are longer than the screen
    expect(melted).toBeGreaterThan(PAGES.length)
  })

// ---- the pages outside the daily frame
/** Every other page a reader moves through, each with its own scroller: the same rule, asked of whatever moves there. `open`
 *  waits for what the page is; the home's looks have a spec of their own (home-top-talal1216.spec.ts). */
const OTHERS: [key: string, route: string, ready: string][] = [
  ['quran', '/quran', 'main'],
  ['sura', '/quran/2', '[data-aya], .rd-ayah, main'],
  ['mushaf', '/quran/page/3', '.mp-page, main'],
  ['books', '/books', 'main'],
  ['hadith', '/hadith/4560', 'main'],
  ['adhkar', '/today/adhkar', 'main'],
  ['names', '/today/names', 'main'],
  ['forty', '/today/forty', '.dt-screen'],
  ['wudu', '/today/lesson/wudu', '.dt-screen'],
  ['mosques', '/today/mosques', '.dt-screen'],
  ['tasbih', '/today/tasbih', 'main'],
  ['arafah', '/today/reminder/arafah', '.dt-screen'],
  ['about', '/#about', '#about, main'],
  ['start', '/start/islam', '.dt-screen'],
]
/** The pages with a bar of their own at the phone's foot: the reading page's. Every other page's scroller reaches the glass. */
const OWN_FOOT = ['sura', 'mushaf']
/** What moves on the page: the widest, highest box that scrolls (marked, for the measure's rules), or the document. A page shorter than
 *  its room (a text that is not among the samples) is given a blank end, so what it shows does go up behind the clock: before it, eight
 *  pages of fourteen stood still on GitHub and passed for having moved (the third reading, 26 December 2026). */
const mover = (page: Page) =>
  page.evaluate(() => {
    document.querySelectorAll('[data-top-probe]').forEach((e) => e.removeAttribute('data-top-probe'))
    const all = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => {
      const cs = getComputedStyle(e)
      return /auto|scroll/.test(cs.overflowY) && e.clientWidth >= innerWidth * 0.9 && e.clientHeight >= innerHeight * 0.5 && e.checkVisibility()
    })
    const goes = (e: HTMLElement) => e.scrollHeight > e.clientHeight + 8
    const sc = all.sort((a, b) => Number(goes(b)) - Number(goes(a)) || b.clientHeight - a.clientHeight)[0]
    if (!sc) return { name: document.scrollingElement!.scrollHeight > innerHeight + 8 ? 'the document' : '', top: 0, end: document.scrollingElement!.scrollHeight - innerHeight, room: false, foot: 0 }
    const room = sc.scrollHeight - sc.clientHeight < 800
    if (room) {
      const end = document.createElement('div')
      end.style.cssText = `flex:none;height:${800 + sc.clientHeight}px`
      sc.append(end)
    }
    sc.setAttribute('data-top-probe', '')
    return { name: sc.className || sc.tagName, top: sc.getBoundingClientRect().top, end: sc.scrollHeight - sc.clientHeight, room, foot: innerHeight - sc.getBoundingClientRect().bottom }
  })

for (const sz of SIZES)
  test(`every other page at ${sz.name}: moved 300 and 800 px, nothing behind the phone’s clock that was not there at rest`, async ({ browser }) => {
    test.setTimeout(OTHERS.length * 45_000)
    const bad: string[] = []
    const seen: string[] = []
    const still: string[] = []
    for (const [key, route, ready] of OTHERS) {
      const opened = await open(browser, sz, route, DAY, 'ar', ready, true).catch((e: Error) => void bad.push(`${key}: did not open (${e.message.split('\n')[0]})`))
      if (!opened) continue
      const { ctx, page } = opened
      const m = await mover(page)
      const rows = sz.top + 30
      let rest: Buffer | null = null
      for (const want of [0, 300, 800]) {
        const y = await page.evaluate((y) => {
          const sc = document.querySelector<HTMLElement>('[data-top-probe]') ?? (document.scrollingElement as HTMLElement)
          sc.scrollTop = y
          return Math.round(sc.scrollTop)
        }, want)
        await page.waitForTimeout(150)
        const shown = await shoot(page, sz, rows)
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `other-${sz.name}-${key}-${want}.png`), animations: 'disabled' })
        }
        rest ??= shown
        const d = (await rowsApart(page, shown, rest, sz.dpr)).slice(0, sz.top)
        const most = Math.max(...d.map((r) => r.most))
        // the edge at the area's foot: how much darker or lighter the row under it is than the row over it, over the whole width
        const all = await rowsApart(page, shown, shown, sz.dpr)
        const step = Math.abs(all[sz.top].a - all[sz.top - 1].a)
        seen.push(`${key}@${want}${y === want ? '' : `(${y})`} ${m.name}${m.room ? ' +' : ''} top ${Math.round(m.top)} foot ${Math.round(m.foot)}: area ${most}, step ${step.toFixed(1)}`)
        if (want && y !== want) still.push(`${key}${y ? ` (${want}: ${y})` : ''}`)
        // (it was 47 of 255 on a hadith's page, whose text was cut there; every other page 1.2 at the most)
        // (the largest seen on 26 December 2026 is 1.2)
        if (step > 3) bad.push(`${key}@${want}: a hard edge at the status area's foot (${step.toFixed(1)} of 255)`)
        if (!want && m.foot > 1 && !OWN_FOOT.includes(key)) bad.push(`${key}: ends ${Math.round(m.foot)} px over the phone's foot`)
        if (most > 3) bad.push(`${key}@${want}: the status area is not as at rest (${most} of 255 at row ${d.findIndex((r) => r.most === most)})`)
      }
      await ctx.close()
    }
    console.log(`FOUND ${JSON.stringify({ size: sz.name, seen })}`)
    expect([...new Set(bad)], bad.join('\n')).toEqual([])
    expect([...new Set(still)], 'pages that did not move').toEqual([])
  })

for (const time of [DAY, NIGHT])
  test(`offline: the app's line stands above the times page, the light behind both, ${time === DAY ? 'day' : 'night'}`, async ({ browser }) => {
    const sz = SIZES[0]
    const { ctx, page } = await open(browser, sz, '/today/times', time)
    const area = await shoot(page, sz, sz.top)
    await ctx.setOffline(true)
    const line = page.locator('.banner-offline')
    await expect(line).toBeVisible()
    await page.waitForTimeout(150)
    const r = await line.evaluate((e) => {
      const b = e.getBoundingClientRect()
      const at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
      return { top: b.top, bottom: b.bottom, seen: at === e || e.contains(at), page: document.querySelector('.dt-screen')!.getBoundingClientRect().top }
    })
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: path.join(SHOTS, `daily-offline-${time === DAY ? 'day' : 'night'}.png`), animations: 'disabled' })
    }
    expect(r.seen, 'nothing of the page over the line').toBe(true)
    expect(r.top).toBeCloseTo(sz.top, 0)
    expect(r.page, 'the page begins under it').toBeCloseTo(r.bottom, 0)
    const d = await rowsApart(page, await shoot(page, sz, sz.top), area, sz.dpr)
    expect(Math.max(...d.map((x) => x.most)), 'the status area as it was').toBeLessThanOrEqual(3)
    await ctx.close()
  })

test('in a browser’s tab, no status area: nothing masked', async ({ browser }) => {
  const { ctx, page } = await open(browser, { ...SIZES[0], top: 0, foot: 0 }, '/today/ramadan', DAY)
  await page.evaluate(() => (document.querySelector<HTMLElement>('.dt-screen')!.scrollTop = 300))
  await page.waitForTimeout(120)
  expect(await page.evaluate(() => [document.querySelector('.dt-screen')!.scrollTop > 200, getComputedStyle(document.querySelector('.dt-screen')!).maskImage])).toEqual([true, 'none'])
  await ctx.close()
})

test('the language picker, a locked first screen: as approved at rest and at its foot, its top melting once it has moved', async ({ browser }) => {
  const sz = SIZES[0]
  const { ctx, page } = await open(browser, sz, '/today/times', DAY)
  await page.goto('/language')
  await page.locator('.lp-search').waitFor({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  const at = async (y: number) => {
    await page.evaluate((y) => (document.querySelector<HTMLElement>('.dt-screen')!.scrollTop = y), y)
    await page.waitForTimeout(120)
    return page.evaluate(() => {
      const sc = document.querySelector<HTMLElement>('.dt-screen')!
      return { y: sc.scrollTop, mask: getComputedStyle(sc).maskImage, bottom: sc.getBoundingClientRect().bottom }
    })
  }
  const rest = await at(0)
  expect(rest.mask, 'nothing over it at rest').toBe('none')
  const still = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  const area = await shoot(page, sz, sz.top)
  const moved = await at(300)
  expect(moved.y).toBeGreaterThan(100)
  expect(moved.mask).toMatch(/^linear-gradient\(.*24px\)$/)
  expect(moved.bottom).toBeCloseTo(sz.h - sz.foot, 0)
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true })
    await page.screenshot({ path: path.join(SHOTS, 'daily-390-language-300.png'), animations: 'disabled' })
  }
  const d = await rowsApart(page, await shoot(page, sz, sz.top), area, sz.dpr)
  expect(Math.max(...d.map((x) => x.most)), 'the status area as at rest').toBeLessThanOrEqual(3)
  expect((await at(0)).mask).toBe('none')
  expect((await page.screenshot({ animations: 'disabled', caret: 'hide' })).equals(still), 'at rest again, the same picture').toBe(true)
  await ctx.close()
})
