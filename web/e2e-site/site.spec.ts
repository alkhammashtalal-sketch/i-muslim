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
const PAGES = [
  { path: '/', lang: 'ar', other: '/en/' },
  { path: '/privacy', lang: 'ar', other: '/en/privacy' },
  { path: '/support', lang: 'ar', other: '/en/support' },
  { path: '/en/', lang: 'en', other: '/' },
  { path: '/en/privacy', lang: 'en', other: '/privacy' },
  { path: '/en/support', lang: 'en', other: '/support' },
]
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
    await page.locator('a.lang').click()
    await expect(page).toHaveURL(new RegExp(`${p.other.replace(/\//g, '\\/')}$`))
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      const name = p.path.replace(/^\/$/, '/home').replace(/\/$/, '/home').replace(/\//g, '-').replace(/^-/, '')
      for (const scheme of ['light'] as const) {
        await page.emulateMedia({ colorScheme: scheme })
        await page.goto(p.path)
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: path.join(SHOTS, `${name}-${scheme}-${test.info().project.name}.png`), fullPage: true })
      }
    }
  })
}

/** The store buttons of a home or download page: App Store first, a link; the Play Store after it, disabled «in testing»
 *  (its name «بلاي ستور» / «Play Store», add-on 0072-add179 §3). */
async function expectStores(page: Page, lang: string) {
  const stores = page.locator('[data-store]')
  await expect(stores).toHaveCount(2)
  await expect(stores.nth(0)).toHaveAttribute('data-store', 'app-store')
  await expect(stores.nth(0)).toBeVisible()
  await expect(stores.nth(0)).toHaveAttribute('href', 'https://apps.apple.com/app/id6822315551')
  await expect(stores.nth(1)).toHaveAttribute('data-store', 'google-play')
  await expect(stores.nth(1)).toBeVisible()
  await expect(stores.nth(1)).toHaveAttribute('aria-disabled', 'true')
  expect(await stores.nth(1).getAttribute('href')).toBeNull()
  await expect(stores.nth(1)).toHaveText(lang === 'ar' ? 'بلاي ستور: قيد الاختبار' : 'Play Store: in testing')
  await expect(page.locator('[data-web]')).toBeVisible()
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
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      const range = document.createRange()
      range.selectNodeContents(n)
      // The shamsa's day (the live date card): its glyph box in Amiri is taller than its line, so it reaches the
      // disc's lapis ring, whose blue is the day's own ink; measured on its line box, as the app measures it
      // (web/e2e/v2-0071-sky.spec.ts T6, the element's box).
      const boxes = el.matches('.day-date .dc-day') ? [el.getBoundingClientRect()] : [...range.getClientRects()]
      const rects = boxes.filter((r) => r.width > 1 && r.height > 1).map((r) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }))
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

test('every link inside the site leads to a page; App Store a link, the Play Store disabled «in testing» until it exists', async ({ page, request, baseURL }) => {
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
    // Add-on 0072-add61 §3 and add-on 0072-add81 §2.2: on the two home pages the App Store button shows, with
    // «افتح على الويب», and the Play Store shows disabled, with no link, «قيد الاختبار», until Android is published. The
    // other pages carry no store button.
    if (p.path === '/' || p.path === '/en/') await expectStores(page, p.lang)
    else await expect(page.locator('[data-store]')).toHaveCount(0)
  }
  expect((await request.get('/nope')).status()).toBe(404)
  expect((await request.get('/_headers')).status()).toBe(404)
})

test('/get, the link of every QR code (add-on 0072-add81 §2): iPhone to the App Store, the download page elsewhere', async ({ browser, request, baseURL }) => {
  const iphone = await request.get('/get', { headers: { 'user-agent': 'iPhone' }, maxRedirects: 0 })
  expect([iphone.status(), iphone.headers().location]).toEqual([302, 'https://apps.apple.com/app/id6822315551'])
  const android = await request.get('/get', { headers: { 'user-agent': 'Android' }, maxRedirects: 0 })
  expect(android.status()).toBe(200)
  expect(await android.text()).toContain('قيد الاختبار')
  const origin = new URL(baseURL!).origin
  for (const [ua, lang, other] of [
    ['Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36', 'ar-SA', '/en/get'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36', 'en-US', '/get?lang=ar'],
  ] as const) {
    const ctx = await browser.newContext({ userAgent: ua, locale: lang, baseURL })
    const page = await ctx.newPage()
    const { requests, problems } = await watch(page)
    expect((await page.goto('/get'))?.status()).toBe(200)
    expect(await page.locator('html').getAttribute('lang')).toBe(lang.slice(0, 2))
    await expectStores(page, lang.slice(0, 2))
    expect(requests.map((r) => r.url()).filter((u) => !u.startsWith(origin) && !u.startsWith('data:'))).toEqual([])
    expect(problems).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.locator('a.lang').click()
    await expect(page).toHaveURL(`${origin}${other}`)
    expect(await page.locator('html').getAttribute('lang')).toBe(lang.startsWith('ar') ? 'en' : 'ar')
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

test('the home pages: the QR code, the live B4 date card and the three screens from the app load from this site, nothing scrolls sideways', async ({ page }) => {
  for (const p of ['/', '/en/']) {
    await page.goto(p)
    await expect(page.locator('.get img')).toBeVisible()
    // The live card (add-on 0072-add89 §1): the approved painting at its own ratio, the Umm al-Qura date on the shamsa,
    // the sky's four layers, and the occasion line under it.
    const card = page.locator('.day-date')
    await card.scrollIntoViewIfNeeded()
    await expect(card.locator('.dc-day')).not.toBeEmpty()
    await expect(card.locator('.dc-disc')).toBeVisible()
    expect(await card.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/\/art\/card-date-B4\.webp/)
    const box = (await card.boundingBox())!
    expect(Math.abs(box.width / box.height - 1200 / 865)).toBeLessThan(0.01)
    await expect(page.locator('.dc-occasion')).toHaveAttribute('href', /^https:\/\/i-muslim-next\.alkhammashtalal\.workers\.dev\/hadith\/\d+$/)
    const shots = page.locator('ul.shots img')
    await expect(shots).toHaveCount(3)
    // The five feature sections, in add-on 0072-add93's order, each a real screen of the app.
    await expect(page.locator('section.feature h2')).toHaveCount(7)
    expect(await page.locator('section.feature h2').evaluateAll((hs) => hs.map((h) => h.id))).toEqual(['f-date', 'f-name', 'f-lesson', 'f-mushaf', 'f-adhkar', 'f-ask', 'f-times'])
    await expect(page.locator('figure.feature-shot img')).toHaveCount(5)
    for (const img of [...(await page.locator('figure.feature-shot img').all()), ...(await shots.all())]) {
      await img.scrollIntoViewIfNeeded()
      await expect.poll(() => img.evaluate((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth)).toBe(600)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p).toBe(true)
  }
})

test.describe('the live date card in Riyadh', () => {
  test.use({ timezoneId: 'Asia/Riyadh' })
  test('its sky turns from Asr to Maghrib at the bound, with no location asked for (add-on 0072-add89 §1)', async ({ page, context }) => {
    let asked = false
    await page.exposeFunction('__asked', () => (asked = true))
    await page.addInitScript(() => {
      const geo = navigator.geolocation
      if (geo) geo.getCurrentPosition = geo.watchPosition = (() => (window as unknown as { __asked: () => void }).__asked()) as never
    })
    // 2 November 2026: Maghrib in Riyadh at 17:13 by Umm al-Qura (worker/test/site-live-0072.test.ts).
    await page.clock.install({ time: new Date('2026-11-02T17:12:00+03:00') })
    await page.goto('/')
    const card = page.locator('.day-date')
    await expect(card).toHaveAttribute('data-sky', 'asr')
    await expect(card.locator('.sky-l')).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.dataset.sky)).toBe('asr')
    await expect(card.locator('.dc-day')).toHaveText('٢٢')
    await expect(card).toHaveAttribute('aria-label', 'بطاقة التاريخ: الاثنين · ٢٢ جمادى الأولى ١٤٤٨ هـ · ٢ نوفمبر ٢٠٢٦')
    await page.clock.fastForward(90_000)
    await expect(card).toHaveAttribute('data-sky', 'maghrib')
    await expect(card.locator('.sky-l:not(.is-leaving)')).toHaveCount(4)
    expect(asked).toBe(false)
    expect((await context.cookies()).length).toBe(0)
  })
})

test('«هو الله»: the app’s card from its server, near the screen; nothing at all when the server fails (add-on 0072-add89 §2)', async ({ page }) => {
  await page.goto('/')
  const card = page.locator('.live-name .nc')
  await page.locator('#f-date').scrollIntoViewIfNeeded()
  await expect(card).toBeVisible()
  await expect(card.locator('.nc-name')).toHaveText('الأعلى')
  await expect(card).toHaveAttribute('aria-label', 'هو الله: الأعلى')
  await expect(card.locator('.nc-line')).toContainText('١٢ من ٩٦')
  // Letter for letter as the server sent it.
  await expect(card.locator('[data-sec="evidence"] .nd-ayah')).toHaveText(`﴿${fixture('passage-87-1.json').text}﴾`)
  await expect(card.locator('[data-sec="meaning"] .nc-sayer')).toHaveText('قال عبد الرحمن بن ناصر السعدي')
  await expect(card.locator('.nc-more')).toHaveAttribute('href', 'https://i-muslim-next.alkhammashtalal.workers.dev/today/name/12')
  // No duas on the site (add-on 0072-add80 §3 is the app's rule for them).
  await expect(card.locator('[data-sec="dua"]')).toHaveCount(0)
  await expect.poll(() => card.locator('.nc-stars').getAttribute('data-count')).not.toBe('0')

  await page.unroute(NAMES)
  await page.route(NAMES, (r) => r.fulfill({ status: 500, json: { ok: false }, headers: siteCors() }))
  await page.goto('/en/')
  await page.locator('#f-date').scrollIntoViewIfNeeded()
  await expect(page.locator('.day-date .dc-day')).not.toBeEmpty()
  await page.waitForTimeout(500)
  await expect(page.locator('section[aria-labelledby="f-name"]')).toBeHidden()
  await expect(page.locator('.live-name')).toBeEmpty()
})

test.describe('the home page under each of the six skies', () => {
  test.use({ timezoneId: 'Asia/Riyadh' })
  // The page's own sky follows the card's state (sky.css :root[data-sky]); every text over it stays AA in each.
  for (const [state, t] of [['night', '03:30'], ['fajr', '05:00'], ['morning', '09:00'], ['dhuhr', '12:30'], ['asr', '16:00'], ['maghrib', '17:45']] as const) {
    test(`${state}: every text is at least WCAG AA`, async ({ page }) => {
      await page.clock.install({ time: new Date(`2026-11-02T${t}:00+03:00`) })
      const bad: string[] = []
      for (const p of ['/', '/en/']) {
        await page.goto(p)
        await expect(page.locator('.day-date')).toHaveAttribute('data-sky', state)
        for (const b of await lowContrast(page)) bad.push(`${p} ${b}`)
      }
      expect(bad).toEqual([])
    })
  }
})

test('a device set to dark still gets the light page (no dark mode, add-on 0072-add64 §1)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const p of ['/', '/en/', '/privacy', '/support']) {
    await page.goto(p)
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), p).toBe('rgb(246, 244, 239)')
  }
})
