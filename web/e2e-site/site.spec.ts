import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page, type Request } from '@playwright/test'

// The privacy and support site (site/, reply 0033 §ج and add-on 0033-add1 §5), served locally by site/scripts/serve.mjs
// with its real headers (so the page's CSP is enforced); the app's /api/report is stubbed, nothing is sent anywhere.
//   cd web && BASE_URL=http://localhost:8852 npx playwright test -c playwright.site.config.ts
const API = 'https://i-muslim-next.alkhammashtalal.workers.dev/api/report'
/** The live date card's one request (site/live/date-card.ts): the global Hijri offset, stubbed here with the site's CORS. */
const HIJRI = 'https://i-muslim-next.alkhammashtalal.workers.dev/api/config/hijri'
/** The live name card's requests (site/live/name-card.ts), answered from two small copies of next's answers for
 *  2 November 2026 (e2e-site/fixtures/), whatever the day asked. */
const NAMES = 'https://i-muslim-next.alkhammashtalal.workers.dev/api/names/day?*'
const PASSAGE = 'https://i-muslim-next.alkhammashtalal.workers.dev/api/passage/*'
const fixture = (f: string) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures', f), 'utf8'))
const siteCors = () => ({ 'access-control-allow-origin': new URL(process.env.BASE_URL!).origin })
test.beforeEach(async ({ page }) => {
  await page.route(HIJRI, (r) => r.fulfill({ json: { offset: 0 }, headers: siteCors() }))
  await page.route(NAMES, (r) => r.fulfill({ json: fixture('name-day-2026-11-02.json'), headers: siteCors() }))
  await page.route(PASSAGE, (r) => r.fulfill({ json: fixture('passage-87-1.json'), headers: siteCors() }))
})
const SHOTS = process.env.SHOTS
// The home pages (add-on 0072-add209's tour page, raised by add-on 0072-add277 into a page per language) have no «other
// language» link but the language list; e2e-site/site277.spec.ts tests them. «/» follows the device's language, so the
// Arabic home is opened as /?lang=ar.
const PAGES = [
  { path: '/?lang=ar', lang: 'ar', other: null },
  { path: '/privacy', lang: 'ar', other: '/en/privacy' },
  { path: '/support', lang: 'ar', other: '/en/support' },
  { path: '/en/', lang: 'en', other: null },
  { path: '/en/privacy', lang: 'en', other: '/privacy' },
  { path: '/en/support', lang: 'en', other: '/support' },
]
const HOME = (p: string) => p === '/?lang=ar' || p === '/en/'
const AR = { send: 'أرسل', sent: 'وصلت رسالتك، شكرًا لك.', failed: 'لم تصل الرسالة. تحقق من الاتصال وحاول مرة ثانية.', limited: 'وصلنا منك اليوم ما يكفي من الرسائل، شكرًا لك. يمكنك أن تكتب غدًا.' }
const EN = { send: 'Send', sent: 'Your message arrived, thank you.' }

/** Every request the page makes, and every CSP violation or console error, while `run` goes. */
async function watch(page: Page) {
  const requests: Request[] = []
  const problems: string[] = []
  page.on('request', (r) => requests.push(r))
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`))
  })
  return { requests, problems }
}

/** The stubbed report endpoint: answers `status`, keeps each body; CORS as the app's server will give it to the site. */
async function stubReport(page: Page, status = 200) {
  const bodies: unknown[] = []
  const meta: { headers: Record<string, string>; url: string }[] = []
  const cors = { 'access-control-allow-origin': new URL(page.url() === 'about:blank' ? process.env.BASE_URL! : page.url()).origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' }
  await page.route(API, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    bodies.push(r.request().postDataJSON())
    meta.push({ headers: await r.request().allHeaders(), url: r.request().url() })
    await r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: status === 200 ? '{"ok":true}' : '{"ok":false,"error":"rate_limited"}' })
  })
  return { bodies, meta }
}

for (const p of PAGES) {
  test(`${p.path}: loads from this site alone, under its CSP, in ${p.lang}`, async ({ page, baseURL }) => {
    const { requests, problems } = await watch(page)
    const res = await page.goto(p.path)
    expect(res?.status()).toBe(200)
    await page.evaluate(() => document.fonts.ready)
    expect(await page.locator('html').getAttribute('lang')).toBe(p.lang)
    expect(await page.locator('html').getAttribute('dir')).toBe(p.lang === 'ar' ? 'rtl' : 'ltr')
    // Only this origin: no third-party script, style, font or image.
    const origin = new URL(baseURL!).origin
    expect(requests.map((r) => r.url()).filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && u !== HIJRI && !/^https:\/\/i-muslim-next\.alkhammashtalal\.workers\.dev\/api\/(names\/day\?|passage\/)/.test(u))).toEqual([])
    expect(problems).toEqual([])
    // The interface font is the self-hosted one, and it loaded.
    const sample = p.lang === 'ar' ? 'سياسة' : 'Privacy'
    expect(await page.evaluate((t) => document.fonts.check('16px "IBM Plex Sans Arabic"', t), sample)).toBe(true)
    expect(requests.some((r) => /\/fonts\/ibm-plex-sans-arabic-/.test(r.url()))).toBe(true)
    // No horizontal scroll at phone width.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    // The other language's page is one tap away.
    if (p.other) {
      await page.locator('a.lang').click()
      await expect(page).toHaveURL(new RegExp(`${p.other.replace(/\//g, '\\/')}$`))
    }
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      const name = p.path.replace(/\?lang=ar$/, 'home').replace(/\/$/, '/home').replace(/\//g, '-').replace(/^-/, '')
      for (const scheme of ['light'] as const) {
        await page.emulateMedia({ colorScheme: scheme })
        await page.goto(p.path)
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: path.join(SHOTS, `${name}-${scheme}-${test.info().project.name}.png`), fullPage: true })
      }
    }
  })
}

type Run = { text: string; color: string; large: boolean; rects: { x: number; y: number; w: number; h: number }[] }

/** Every text on the page whose contrast with the pixels behind it is below WCAG AA (CLAUDE.md §8): 4.5:1, or 3:1 for
 *  large text (24 px, or 18.66 px bold). The texts are listed with their colours and boxes, then made transparent, and
 *  the page's own pixels behind each line are measured, so the sky's gradient counts where it lies under the text. */
async function lowContrast(page: Page): Promise<string[]> {
  // The home page's name card is built when it comes near the screen: build it first, so nothing moves while measuring.
  if (await page.locator('.live-name').count()) {
    await page.locator('#f-date').scrollIntoViewIfNeeded()
    await page.locator('.live-name .nc').waitFor()
    await page.locator('.nc-shamsa-art').evaluate((i) => (i as HTMLImageElement).decode().catch(() => undefined))
  }
  await page.evaluate(() => document.fonts.ready)
  const runs: Run[] = await page.evaluate(() => {
    // All that the page can show: every answer open, and every message of the form.
    for (const d of document.querySelectorAll('details')) d.open = true
    for (const m of document.querySelectorAll<HTMLElement>('.msg')) m.hidden = false
    const out: Run[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!
      // A disabled control is exempt (WCAG 1.4.3); the screen-reader name is not drawn.
      if (!n.textContent!.trim() || el.closest('.sr-only, [disabled], noscript, [hidden]')) continue
      // The live name card is the app's card with the app's own stylesheet (name-card.css, imported whole); the app
      // measures every text of it against its declared ground, by day and night (web/e2e/v2-0072-names-luxury.spec.ts).
      if (el.closest('.live-name .nc')) continue
      // The tour page (add209, add277): inside the phone are the app's own pictures and their status bar, measured in
      // the app; «مسلم» in the header is the logotype (WCAG 1.4.3 exempts a logo's text).
      if (el.closest('.screen, .mark')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      const range = document.createRange()
      range.selectNodeContents(n)
      // The shamsa's day (the live date card): its glyph box in Amiri is taller than its line, so it reaches the
      // disc's lapis ring, whose blue is the day's own ink; measured on its line box, as the app measures it
      // (web/e2e/v2-0071-sky.spec.ts T6, the element's box).
      const boxes = el.matches('.day-date .dc-day') ? [el.getBoundingClientRect()] : [...range.getClientRects()]
      // a text scrolled out of its box (the designs' strip) is not drawn there: only what its scroller shows is measured
      let clip: DOMRect | null = null
      for (let a = el.parentElement; a; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible' && a !== document.body && a !== document.documentElement) { clip = a.getBoundingClientRect(); break }
      const rects = boxes.filter((r) => r.width > 1 && r.height > 1 && (!clip || (r.left >= clip.left - 1 && r.right <= clip.right + 1))).map((r) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }))
      if (!rects.length) continue
      const size = parseFloat(cs.fontSize)
      const weight = parseInt(cs.fontWeight, 10)
      out.push({ text: n.textContent!.trim().slice(0, 30), color: cs.color, large: size >= 24 || (size >= 18.66 && weight >= 700), rects })
    }
    // CSSOM, which the page's CSP allows: the text goes, its background stays.
    for (const el of [document.body, ...document.querySelectorAll<HTMLElement>('body *')]) {
      el.style.setProperty('color', 'transparent', 'important')
      el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important')
    }
    return out
  })
  const png = (await page.screenshot({ fullPage: true, scale: 'css', animations: 'disabled' })).toString('base64')
  // The pixels are read on a blank page of the same browser (the site's CSP would rightly refuse a data: image).
  const blank = await page.context().newPage()
  try {
    return await blank.evaluate(
      async ({ png, runs }) => {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        const cx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true })!
        cx.drawImage(bmp, 0, 0)
        const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
        const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        const bad: string[] = []
        for (const run of runs) {
          const [r, g, b] = run.color.match(/[\d.]+/g)!.map(Number)
          const lt = lum(r, g, b)
          let worst = Infinity
          for (const rc of run.rects) {
            const x = Math.max(0, Math.floor(rc.x))
            const y = Math.max(0, Math.floor(rc.y))
            const w = Math.min(bmp.width - x, Math.ceil(rc.w))
            const h = Math.min(bmp.height - y, Math.ceil(rc.h))
            if (w < 1 || h < 1) continue
            const d = cx.getImageData(x, y, w, h).data
            for (let i = 0; i < d.length; i += 4) worst = Math.min(worst, ratio(lt, lum(d[i], d[i + 1], d[i + 2])))
          }
          if (worst < (run.large ? 3 : 4.5)) bad.push(`«${run.text}» ${run.color}: ${worst.toFixed(2)}:1`)
        }
        return bad
      },
      { png, runs },
    )
  } finally {
    await blank.close()
  }
}

// Light only (add-on 0072-add64 §1: no dark mode, ever); the dark emulation is measured too, to show it changes nothing.
for (const scheme of ['light', 'dark'] as const) {
  test(`every text is at least WCAG AA against what lies behind it, ${scheme} emulation`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    const bad: string[] = []
    for (const p of [...PAGES.map((x) => x.path), '/get', '/en/get', '/nope', '/en/nope']) {
      await page.goto(p)
      for (const b of await lowContrast(page)) bad.push(`${p} ${b}`)
    }
    expect(bad).toEqual([])
  })
}

test('every link inside the site leads to a page; the App Store and the Play Store both links', async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL!).origin
  for (const p of PAGES) {
    await page.goto(p.path)
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))
    for (const href of hrefs.filter((h) => h.startsWith(origin))) {
      const r = await request.get(href)
      expect(r.status(), `${p.path} → ${href}`).toBe(200)
    }
    // External links open without a referrer.
    for (const a of await page.locator('a[href^="http"]').all()) {
      const href = (await a.getAttribute('href'))!
      if (!href.startsWith(origin)) expect(await a.getAttribute('rel'), href).toContain('noreferrer')
    }
    // Add-on 0072-add61 §3 and the update of 20 Dec: on the two home pages the App Store, the Play Store and «افتحه على
    // الويب» are links. The other pages carry no store button.
    if (HOME(p.path)) {
      await expect(page.locator('a.store[href="https://apps.apple.com/app/id6822315551"]')).toBeVisible()
      await expect(page.locator('a.store[data-web]')).toBeVisible()
      // the Play Store beside it, a link (20 Dec): no «قيد الاختبار» mark, no disabled pill
      await expect(page.locator('a.store[href="https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim"]')).toBeVisible()
      await expect(page.locator('.store.off, .playrow')).toHaveCount(0)
    } else await expect(page.locator('[data-store]')).toHaveCount(0)
  }
  expect((await request.get('/nope')).status()).toBe(404)
  expect((await request.get('/_headers')).status()).toBe(404)
})

test('/get and /app, the links of every QR code: a page for every device, and assets/route.js sends a phone to its store (20 Dec)', async ({ browser, baseURL, request }) => {
  for (const path of ['/get', '/app']) {
    for (const ua of ['iPhone', 'Android', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', '']) {
      const r = await request.get(path, { headers: ua ? { 'user-agent': ua } : {}, maxRedirects: 0 })
      expect(r.status(), `${path} ${ua}`).toBe(200)
    }
    const stores: Record<string, string | null> = {
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36': 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1': 'https://apps.apple.com/app/id6822315551',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36': null,
    }
    for (const [userAgent, store] of Object.entries(stores)) {
      const ctx = await browser.newContext({ userAgent, baseURL, locale: 'ar-SA' })
      const page = await ctx.newPage()
      const left: string[] = []
      await page.route(/^https:\/\/(play\.google\.com|apps\.apple\.com)\//, (r) => { left.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: '<title>store</title>' }) })
      await page.goto(path)
      if (store) await expect.poll(() => left[0] ?? '', { message: `${path} ${userAgent}` }).toBe(store)
      else {
        await expect(page.locator('a[data-store="app-store"]')).toBeVisible()
        await expect(page.locator('a[data-store="google-play"]')).toBeVisible()
        expect(left).toEqual([])
      }
      await ctx.close()
    }
    // the same computer in Turkish: the home, which opens in its language with both stores on it, as /get did before 20 Dec
    const ctx = await browser.newContext({ userAgent: Object.keys(stores)[2], baseURL, locale: 'tr-TR' })
    const page = await ctx.newPage()
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
    await expect(page.locator('a.store[href^="https://play.google.com/"]')).toBeVisible()
    await ctx.close()
  }
})

test('support: the form sends {kind: "support", note} to the app server and thanks', async ({ page }) => {
  const { requests, problems } = await watch(page)
  await page.goto('/support')
  const { bodies, meta } = await stubReport(page)
  const box = page.getByLabel('رسالتك')
  const send = page.getByRole('button', { name: AR.send })
  await expect(send).toBeDisabled()
  await box.fill('   ')
  await expect(send).toBeDisabled()
  const typed = '  أقترح أن تضيفوا تذكيرًا لقراءة سورة الكهف يوم الجمعة.  '
  await box.fill(typed)
  await expect(page.locator('#note-count')).toHaveText(`${[...typed].length.toLocaleString('ar-u-nu-arab')} من ٥٠٠`)
  await expect(send).toBeEnabled()
  await send.click()
  await expect(page.getByRole('status')).toHaveText(AR.sent)
  await expect(page.locator('#contact')).toBeHidden()
  expect(bodies).toEqual([{ kind: 'support', note: 'أقترح أن تضيفوا تذكيرًا لقراءة سورة الكهف يوم الجمعة.' }])
  expect(meta[0].url).toBe(API)
  expect(meta[0].headers['content-type']).toBe('application/json')
  expect(meta[0].headers.cookie).toBeUndefined()
  expect(meta[0].headers.referer).toBeUndefined()
  expect(requests.filter((r) => r.url() === API && r.method() === 'POST')).toHaveLength(1)
  expect(problems).toEqual([])
})

test('support: 500 characters at most, counted as the server counts them', async ({ page }) => {
  await page.goto('/en/support')
  const box = page.getByLabel('Your message')
  await box.fill('ب'.repeat(620))
  expect((await box.inputValue()).length).toBe(500)
  await expect(page.locator('#note-count')).toHaveText('500 of 500')
  await expect(page.getByRole('button', { name: EN.send })).toBeEnabled()
})

test('support: the daily limit and a failed connection are said kindly, and the note stays', async ({ page }) => {
  await page.goto('/support')
  await stubReport(page, 429)
  const box = page.getByLabel('رسالتك')
  await box.fill('سؤال عن التطبيق')
  await page.getByRole('button', { name: AR.send }).click()
  await expect(page.getByRole('status')).toHaveText(AR.limited)
  await expect(box).toHaveValue('سؤال عن التطبيق')

  await page.unroute(API)
  await page.route(API, (r) => r.abort('internetdisconnected'))
  await page.getByRole('button', { name: AR.send }).click()
  await expect(page.getByRole('alert')).toHaveText(AR.failed)
  await expect(page.locator('#contact')).toBeVisible()
})

test('support in English sends the same shape', async ({ page }) => {
  await page.goto('/en/support')
  const { bodies } = await stubReport(page)
  await page.getByLabel('Your message').fill('Thank you for the app.')
  await page.getByRole('button', { name: EN.send }).click()
  await expect(page.getByRole('status')).toHaveText(EN.sent)
  expect(bodies).toEqual([{ kind: 'support', note: 'Thank you for the app.' }])
})

// The pre-add209 home page's tests (its live B4 date card, its «هو الله» card, its six skies, its three screens) went
// with that page: since add-on 0072-add209 the home is the tour page, and none of those is on it (site/live is kept,
// unit-tested by worker/test/site-live-0072.test.ts). The tour page's tests: e2e-site/site277.spec.ts.

test('a device set to dark still gets the light page (no dark mode, add-on 0072-add64 §1)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const p of ['/?lang=ar', '/en/', '/privacy', '/support']) {
    await page.goto(p)
    // the tour page's paper (#EDE4CE, tour.css), the other pages' ivory (site.css)
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), p).toBe(p.includes('privacy') || p.includes('support') ? 'rgb(246, 244, 239)' : 'rgb(237, 228, 206)')
  }
})
