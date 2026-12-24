// The premium pages at the phone's largest text and by night (branch premium-night-1224; CLAUDE.md §8 «لا تلاصق ولا قص» and
// «أعلى الشاشة سماء أو ورق متصل»; the council's point 6), as the simulator's pictures of 24 December showed them wanting,
// in Chrome at the widths of the iPhone 13 mini and of a phone with Display Zoom (Playwright, not the simulator):
//   words  at 200 % (src/text-size.ts --phone-scale) no word is broken inside itself where it would fit on the screen:
//          the painted header's title big and small, the library's tiles, the reciter's name, the cards; the library's
//          search hint whole in its field; ar, en, de;
//   foot   the fade under the floating bar is the page's own ground, by day and by night, at rest and scrolled;
//   head   «القرّاء» and «التنزيلات»: the painted header alone, to the screen's edges and its top, with its back button;
//   soft   the small header's foot melts into the page: no row jumps from the sky to the paper;
//   star   «اسأل»: no half ornament at the edge of the raised box;
//   bar    the floating bar hides while a premium page is read downwards and comes back, as on the ordinary pages.
//   cd web && VITE_POLISH_G1=on VITE_POLISH_LIBRARY=on VITE_POLISH_RECITERS=on VITE_POLISH_ASK=on npx vite build --outDir <on>
//   npx vite preview --outDir <on> --port 5433; BASE_URL=http://localhost:5433 SHOTS=<dir> npx playwright test e2e/premium-words-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'
import { pastWelcome } from './past-welcome'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const TIMES = { day: '2026-12-13T12:30:00+03:00', night: '2026-12-13T22:00:00+03:00' } as const
/** Every page that has a premium design of its own (web/release-flags.json premium). */
const PAGES = [
  '/quran', '/books', '/quran/reciters', '/quran/downloads', '/ask',
  '/today/times', '/today/month', '/today/adhkar?part=morning', '/today/tasbih', '/today/qibla', '/today/mosques',
  '/today/goals', '/today/wird', '/today/newmuslim', '/today/selftest', '/today/words', '/today/salaf',
]

async function open(page: Page, url: string, o: { w?: number; h?: number; lang?: string; at?: keyof typeof TIMES; safe?: number; bottom?: number; scale?: number } = {}) {
  const { w = 375, h = 812, lang = 'ar', at = 'day', safe = 50, bottom = 34, scale = 1 } = o
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: safe, bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['sura', 'adhkar', 'starter'], { samples: true })
  await page.addInitScript(
    ([lang, place, scale]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      // the phone's Text Size as the app reads it (src/text-size.ts), at Apple's AX3: Chrome knows no -apple-system-body,
      // so the app writes 1 and this is written after it, whenever it does
      if (scale === 1) return
      const set = () => {
        const r = document.documentElement
        if (r && r.style.getPropertyValue('--phone-scale') !== String(scale)) r.style.setProperty('--phone-scale', String(scale))
      }
      new MutationObserver(set).observe(document, { attributes: true, childList: true, subtree: true, attributeFilter: ['style'] })
      set()
    },
    [lang, PLACE, scale] as const,
  )
  await pastWelcome(page)
  await go(page, url)
}
async function go(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('.pe, .dt-screen, main').first()).toBeVisible({ timeout: 90_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`), animations: 'disabled' })
}

/** The words drawn in two lines though each would fit on one line of this screen (its width less 24 a side). Not where the
 *  language's own hyphens break them (hyphens: auto), nor in a script that has no spaces. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const most = innerWidth - 48
    const range = document.createRange()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement
      if (!el || !n.nodeValue?.trim() || el.closest('svg, script, style, noscript, select, option, .sr-only, [aria-hidden="true"]')) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true } as never) || getComputedStyle(el).hyphens === 'auto') continue
      for (const m of n.nodeValue.matchAll(/[\p{L}\p{M}\p{N}\u0640'’ʼ]+/gu)) {
        range.setStart(n, m.index)
        range.setEnd(n, m.index + m[0].length)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0.5)
        if (rects.length < 2) continue
        const mid = rects.map((r) => r.top + r.height / 2)
        // one line in pieces (a mark in another font) is no break
        if (Math.max(...mid) - Math.min(...mid) < 0.6 * Math.min(...rects.map((r) => r.height))) continue
        const whole = rects.reduce((a, r) => a + r.width, 0)
        if (whole <= most) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${m[0]}» ${Math.round(whole)} px`)
      }
    }
    return [...new Set(out)]
  })

/** The hint of the library's search as it is drawn, against the room its field has for it. */
const hint = (page: Page) =>
  page.locator('.reader-search input').evaluate((el) => {
    const f = el as HTMLInputElement
    const ph = getComputedStyle(f, '::placeholder')
    const st = getComputedStyle(f)
    const g = document.createElement('canvas').getContext('2d')!
    g.font = `${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`
    return { size: parseFloat(ph.fontSize), own: parseFloat(st.fontSize), w: g.measureText(f.placeholder).width, room: f.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) }
  })

/** The mean colour of each row of a strip of the screen, as painted now. */
async function rows(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const b = await page.screenshot({ clip, animations: 'disabled' })
  return page.evaluate(async (src) => {
    const im = new Image()
    im.src = src
    await im.decode()
    const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
    const g = c.getContext('2d')!
    g.drawImage(im, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    return Array.from({ length: c.height }, (_, y) => {
      const s = [0, 0, 0]
      for (let x = 0; x < c.width; x++) for (let k = 0; k < 3; k++) s[k] += d[(y * c.width + x) * 4 + k]
      return s.map((v) => v / c.width)
    })
  }, `data:image/png;base64,${b.toString('base64')}`)
}
const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const scrollTo = async (page: Page, y: number) => {
  await page.locator('.pe').first().evaluate((el, y) => (el.scrollTop = y), y)
  await page.waitForTimeout(250)
}

for (const lang of ['ar', 'en', 'de'])
  for (const w of [375, 320])
    test(`words: none broken inside itself at 200 %, ${lang}, ${w}`, async ({ page }) => {
      const bad: string[] = []
      await open(page, PAGES[0], { w, h: w === 320 ? 568 : 812, safe: w === 320 ? 20 : 50, bottom: w === 320 ? 0 : 34, lang, scale: 2 })
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)), 'the text at 200 %').toBe(32)
      for (const [i, url] of PAGES.entries()) {
        if (i) await go(page, url)
        const name = `${url.replace(/^\//, '').replace(/[/?=]/g, '-')}-${lang}-${w}`
        await shot(page, `${name}-top`)
        for (const x of await broken(page)) bad.push(`${url} ${x}`)
        if (url === '/quran') {
          const h = await hint(page)
          expect(h.w, `the hint whole: ${JSON.stringify(h)}`).toBeLessThanOrEqual(h.room + 0.5)
          expect(h.size).toBeGreaterThanOrEqual(11)
          expect(h.size).toBeLessThanOrEqual(h.own)
        }
        // the header small: its title again
        const pe = page.locator('.pe:has(.ph)').first()
        if (await pe.count()) {
          await pe.evaluate((el) => (el.scrollTop = 400))
          await page.waitForTimeout(250)
          await shot(page, `${name}-small`)
          for (const x of await broken(page)) bad.push(`${url} (scrolled) ${x}`)
        }
      }
      expect([...new Set(bad)]).toEqual([])
    })

test('words: at the usual text the header, the tiles, the name and the hint keep their own sizes', async ({ page }) => {
  for (const lang of ['ar', 'en']) {
    await open(page, '/quran', { w: 390, h: 844, lang })
    const h = await hint(page)
    expect(h.size, lang).toBe(h.own)
    expect(await page.locator('.lbp .rd-shortcuts').evaluate((el) => el.classList.contains('is-two')), lang).toBe(false)
    expect(await page.locator('.ph-title').evaluate((el) => getComputedStyle(el).fontSize), lang).toBe('30px')
    await go(page, '/quran/reciters')
    expect(await page.locator('.rcp-cur-n').evaluate((el) => (el as HTMLElement).style.fontSize), lang).toBe('')
  }
})

for (const at of ['day', 'night'] as const)
  test(`foot: under the bar the page's own ground, ${at}`, async ({ page }) => {
    await open(page, '/quran', { at })
    for (const url of ['/quran', '/books', '/quran/reciters', '/quran/downloads', '/ask']) {
      if (url !== '/quran') await go(page, url)
      if (!(await page.locator('.v2-nav').count())) continue
      for (const y of [0, 420]) {
        await scrollTo(page, y)
        await page.locator('.v2-nav').evaluate(async (el) => {
          // the bar shown and the fade with it, as they rest after a scroll
          for (let i = 0; i < 40 && el.classList.contains('is-hidden'); i++) await new Promise((ok) => setTimeout(ok, 100))
          await new Promise((ok) => setTimeout(ok, 300))
        })
        // the page's margin, where no card stands: with the fade, and with the page's ground bare
        const clip = { x: 0, y: 812 - 110, width: 6, height: 108 }
        await shot(page, `foot-${at}-${url.replace(/\//g, '')}-${y}`)
        const on = await rows(page, clip)
        const tag = await page.addStyleTag({ content: '.polish-fade { visibility: hidden !important }' })
        const off = await rows(page, clip)
        await tag.evaluate((x) => (x as Element).remove())
        const most = Math.max(...on.map((r, i) => apart(r, off[i])))
        expect(most, `${url} at ${y}: the fade against the page`).toBeLessThanOrEqual(6)
      }
    }
  })

test('head: «القرّاء» and «التنزيلات» under the painted header alone, to the edges, with its back button', async ({ page }) => {
  await open(page, '/quran')
  for (const url of ['/quran/reciters', '/quran/downloads']) {
    await go(page, url)
    await expect(page.getByTestId('painted-header')).toHaveCount(1)
    await expect(page.locator('header')).toHaveCount(1)
    expect(await page.getByTestId('painted-header').boundingBox(), url).toMatchObject({ x: 0, y: 0, width: 375 })
    await page.locator('.ph-back').click()
    await expect(page, url).toHaveURL(/\/quran$/)
    await expect(page.getByTestId('library-premium')).toBeVisible()
  }
})

for (const at of ['day', 'night'] as const)
  test(`soft: the small header's foot melts into the page, ${at}`, async ({ page }) => {
    await open(page, '/quran', { at })
    for (const url of ['/quran', '/quran/reciters']) {
      if (url !== '/quran') await go(page, url)
      await scrollTo(page, 420)
      expect(await page.locator('.ph').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--ph-k')), url).toBe('1')
      const head = (await page.getByTestId('painted-header').boundingBox())!
      const r = await rows(page, { x: 2, y: 0, width: 4, height: Math.round(head.height) + 24 })
      await shot(page, `soft-${at}-${url.replace(/\//g, '')}`)
      const step = Math.max(...r.slice(1).map((v, i) => apart(v, r[i])))
      expect(step, `${url}: the largest step between two rows`).toBeLessThanOrEqual(30)
    }
  })

test('star: «اسأل» shows its ornament whole or not at all beside the raised box', async ({ page }) => {
  for (const lang of ['ar', 'en']) {
    await open(page, '/ask', { lang })
    for (const h of [812, 520, 460, 400, 360]) {
      await page.setViewportSize({ width: 375, height: h })
      await page.waitForTimeout(500)
      const s = await page.evaluate(() => {
        const o = document.querySelector('.ak-orn')
        const b = document.querySelector('.ak-composer')
        if (!o || !b) return null
        const a = o.getBoundingClientRect()
        const c = b.getBoundingClientRect()
        return { over: a.bottom > c.top && a.top < c.bottom, seen: Number(getComputedStyle(o).opacity), h: a.height }
      })
      if (!s || !s.h) continue
      expect(s.over ? s.seen : 0, `${lang} at ${h}: ${JSON.stringify(s)}`).toBe(0)
      if (h === 812) expect(s, `${lang}: whole at rest`).toMatchObject({ over: false, seen: 1 })
    }
  }
})

test('bar: hidden while a premium page is read downwards, back on the way up', async ({ page }) => {
  await open(page, '/quran')
  const nav = page.locator('.v2-nav')
  const by = (d: number) =>
    page.locator('.pe').first().evaluate(async (el, d) => {
      for (let i = 0; i < 6; i++) {
        el.scrollTop += d
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      }
    }, d)
  for (const url of ['/quran', '/quran/reciters']) {
    if (url !== '/quran') await go(page, url)
    await expect(nav, url).not.toHaveClass(/is-hidden/)
    await by(40)
    await expect(nav, url).toHaveClass(/is-hidden/, { timeout: 900 })
    await by(-20)
    await expect(nav, url).not.toHaveClass(/is-hidden/, { timeout: 900 })
  }
})
