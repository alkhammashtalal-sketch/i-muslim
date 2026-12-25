// The tour's screens from the app itself (add-on 0072-add277 §1.1, proposal م1): the built app (web/dist of the
// release line, the iPhone's own build: `vite build --mode native`) opened in Chrome at the phone's size, as the
// iPhone app (Capacitor's platform «ios», every native call answered here as web/e2e/adhan-273.spec.ts does), in each
// of the 32 languages. Its requests to i-muslim-next are fetched from next by Playwright (read only); nothing is drawn:
// each picture is the page as the browser paints it, scaled by nothing (430 px at 2x = 860 px wide), WebP 0.86.
// The finger's places (BOX in app.js) are the real buttons' boxes read from the page.
//   node site/scripts/tour-shots.mjs <web/dist> [lang,lang…] [--only look,…] [--debug <dir>]
// Playwright's Chrome runs: it takes a web slot (CLAUDE.md §12, skill heavy-locks).
// Writes site/public/img/s/<lang>-{welcome,home,nav,muezzins,library,look,adhkar,ramadan}.webp and the BOX and META
// lines of site/public/app.js (entries of other screens kept). «رمضان» (/today/ramadan) is taken at its own clock, an
// evening of Ramadan 1448 before Maghrib; `--only ramadan` takes it alone. Run site-build.mjs after it: the tour shows
// that step only in the languages whose picture facts.js lists.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { appServer } from './app-serve.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const require = createRequire(path.join(ROOT, 'web/package.json'))
const { chromium } = require('playwright')
const NEXT = 'https://i-muslim-next.alkhammashtalal.workers.dev'
const PORT = Number(process.env.PORT ?? 8861)
const ORIGIN = `http://127.0.0.1:${PORT}`
const W = 430
const FULL_H = 932
const VIEW_H = 932 - 54 // the site's phone shows the page under its own status bar

const args = process.argv.slice(2)
const dist = path.resolve(args[0])
const dbg = args.includes('--debug') ? args[args.indexOf('--debug') + 1] : null
const facts = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'facts.js'), 'utf8').replace(/^[\s\S]*?window\.MUSLIM_FACTS = /, '').replace(/;\s*$/, ''))
const LANGS = args[1] && !args[1].startsWith('--') ? args[1].split(',') : facts.langs

/** The iPhone app's native side, answered here (web/e2e/adhan-273.spec.ts asIosApp, with the plugins the home asks). */
function iosInit({ lang, welcome }) {
  if (!welcome) localStorage.setItem('muslim.welcome.v1', '1')
  localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
  // Riyadh, named as the app names a city outside Arabic (its English name, as the store pictures of 1.3.1)
  localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: lang === 'ar' ? 'الرياض' : 'Riyadh', source: 'city' }))
  localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: 'system', asked: true }))
  if (!localStorage.getItem('muslim.push.v1')) localStorage.setItem('muslim.push.v1', JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }))
  const answers = {
    AlertSounds: { status: () => ({ ready: {}, bundled: {} }), prepare: () => ({ ok: false }), channels: () => ({ ready: {} }), timeSensitive: () => ({ setting: 'notSupported' }), voices: () => ({ voices: [] }), preview: () => ({ ok: true, seconds: 20 }), stopPreview: () => ({}), diagnose: () => ({ sound: 'enabled' }) },
    AdhanAlarm: { available: () => ({ supported: false, auth: 'notDetermined', scheduled: 0 }), configure: () => ({ ok: false, error: 'unsupported', scheduled: 0 }) },
    FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
    LocalNotifications: { checkPermissions: () => ({ display: 'granted' }), requestPermissions: () => ({ display: 'granted' }), getPending: () => ({ notifications: [] }), cancel: () => ({}), schedule: (o) => ({ notifications: o.notifications.map((n) => ({ id: n.id })) }), checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }) },
    WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
    Network: { getStatus: () => ({ connected: true, connectionType: 'wifi' }) },
    Preferences: { get: () => ({ value: null }), set: () => ({}), remove: () => ({}), keys: () => ({ keys: [] }) },
    App: { getInfo: () => ({ name: 'مسلم', id: 'app', build: '46', version: '1.4.0' }), getState: () => ({ isActive: true }), getLaunchUrl: () => ({}) },
    Device: { getLanguageCode: () => ({ value: lang }), getInfo: () => ({ platform: 'ios', operatingSystem: 'ios', osVersion: '26.1' }) },
  }
  window.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
  window.Capacitor = {
    PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
    nativePromise: async (plugin, method, options) => answers[plugin]?.[method]?.(options) ?? {},
    nativeCallback: () => 'cb',
  }
}

const browser = await chromium.launch({ channel: 'chrome' })
const server = appServer(dist).listen(PORT, '127.0.0.1')
const encoder = await (await browser.newContext()).newPage()
/** A PNG to WebP 0.86 in Chrome (createImageBitmap, OffscreenCanvas), with its height cropped to `h` device px. */
async function webp(png, h) {
  const b64 = await encoder.evaluate(
    async ({ png, h }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const H = Math.min(h ?? bmp.height, bmp.height)
      const c = new OffscreenCanvas(bmp.width, H)
      c.getContext('2d').drawImage(bmp, 0, 0)
      const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.86 })
      const buf = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
      return btoa(s)
    },
    { png: png.toString('base64'), h },
  )
  return Buffer.from(b64, 'base64')
}
/** The top colour of a picture (the site's status bar takes it). */
async function topColour(png) {
  return encoder.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const c = new OffscreenCanvas(bmp.width, 4)
    const x = c.getContext('2d')
    x.drawImage(bmp, 0, 0)
    const d = x.getImageData(Math.floor(bmp.width / 2), 1, 1, 1).data
    return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
  }, png.toString('base64'))
}
/** Several viewport pictures of a scrolled page stacked into one (each placed at its own scroll offset, CSS px × 2). */
async function stitch(parts, height) {
  const b64 = await encoder.evaluate(
    async ({ parts, height }) => {
      const out = new OffscreenCanvas(860, height * 2)
      const x = out.getContext('2d')
      for (const p of parts) {
        const bytes = Uint8Array.from(atob(p.png), (c) => c.charCodeAt(0))
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        x.drawImage(bmp, 0, p.y * 2)
      }
      const blob = await out.convertToBlob({ type: 'image/png' })
      const buf = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
      return btoa(s)
    },
    { parts: parts.map((p) => ({ y: p.y, png: p.png.toString('base64') })), height },
  )
  return Buffer.from(b64, 'base64')
}

const BOX = {}
const META = {}
/** --only look[,…]: write those screens alone (their pictures and META entries), nothing else of the run. */
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
const out = (lang, name, buf, h, top, more = {}) => {
  if (dbg) fs.mkdirSync(dbg, { recursive: true })
  if (ONLY && !ONLY.includes(name)) return
  fs.writeFileSync(path.join(PUBLIC, 'img/s', `${lang}-${name}.webp`), buf)
  META[`${lang}-${name}`] = { h, top, ...more }
}
/** Waits until every look preview (.bd-thumb) on screen is drawn and every <img> on screen decoded, then returns the
 *  boxes of `sel` on screen in CSS px of the picture ([x, y, w, h], y from the picture's top). Throws if not in time.
 *  Since 1.4.0 a ready look's preview is its ground, a picture (.bd-thumb-img), with its words over it; only a design of
 *  the reader's own is still drawn live (.bd-thumb-in): builder/Thumbs.tsx. */
async function shown(page, sel, timeout) {
  await page.waitForFunction(
    () => {
      const vh = innerHeight
      const on = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < vh }
      const thumbs = [...document.querySelectorAll('.bd-thumb')].filter(on)
      const imgs = [...document.querySelectorAll('img')].filter(on)
      const drawn = (t) => t.dataset.thumb === 'ready' && (t.querySelector('.bd-thumb-in')?.childElementCount > 0 || (t.querySelector('img.bd-thumb-img') && t.querySelector('.bd-thumb-words')?.childElementCount > 0))
      return thumbs.every(drawn) && imgs.every((i) => i.complete && i.naturalWidth > 0)
    },
    null,
    { timeout, polling: 200 },
  )
  await page.waitForTimeout(400) // the drawings' own fonts and pictures painted
  return page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.bottom > 0 && r.top < innerHeight).map((r) => [r.x, r.y, r.width, Math.min(r.height, innerHeight - r.y)].map(Math.round)), sel)
}
const settle = (page, ms = 900) => page.evaluate(() => document.fonts.ready).then(() => page.waitForTimeout(ms))
/** The page's own scroller (the app scrolls a <main>, not the document). */
const scroller = (page) =>
  page.evaluateHandle(() => [...document.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 20 && e.getBoundingClientRect().height > 300).sort((a, b) => b.clientHeight - a.clientHeight)[0] ?? document.scrollingElement)

/** The scroller's content from its top to `upTo` CSS px, the fixed bar hidden, one picture. */
async function tall(page, upTo, hide = '') {
  const sc = await scroller(page)
  if (hide) await page.addStyleTag({ content: `${hide}{visibility:hidden!important}` })
  const total = await sc.evaluate((e) => e.scrollHeight)
  const H = Math.min(total, upTo)
  const vh = page.viewportSize().height
  const parts = []
  for (let y = 0; ; y += vh - 120) {
    const at = await sc.evaluate((e, y) => ((e.scrollTop = y), e.scrollTop), Math.min(y, H - vh))
    await page.waitForTimeout(260)
    parts.push({ y: at, png: await page.screenshot({ animations: 'disabled', caret: 'hide' }) })
    if (at + vh >= H) break
  }
  await sc.evaluate((e) => (e.scrollTop = 0))
  if (hide) await page.addStyleTag({ content: `${hide}{visibility:visible!important}` })
  return { png: parts.length === 1 ? parts[0].png : await stitch(parts, H), h: H }
}

async function oneLanguage(lang) {
  const ctx = await browser.newContext({ viewport: { width: W, height: FULL_H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: lang, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', colorScheme: 'light', reducedMotion: 'reduce', bypassCSP: true })
  await ctx.route(`${NEXT}/**`, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': ORIGIN, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
    // never a question to the model, nothing written: the screens read only
    if (r.request().method() !== 'GET') return r.abort()
    try {
      const resp = await r.fetch({ timeout: 20_000 })
      await r.fulfill({ response: resp, headers: { ...resp.headers(), 'access-control-allow-origin': ORIGIN } })
    } catch {
      await r.abort()
    }
  })
  await ctx.route(/open-meteo\.com/, (r) => r.abort())
  const page = await ctx.newPage()
  await page.clock.install({ time: new Date('2026-12-03T15:40:00+03:00') })
  await page.addInitScript(iosInit, { lang, welcome: true })
  BOX[lang] = {}
  const box = async (key, loc, fixed = false) => {
    const el = typeof loc === 'string' ? page.locator(loc).first() : loc
    if (!(await el.count())) return
    const b = await el.boundingBox()
    if (!b) return
    const sc = await scroller(page)
    const y0 = fixed ? 0 : await sc.evaluate((e) => e.scrollTop)
    BOX[lang][key] = [Math.round(b.x), Math.round(b.y + y0), Math.round(b.width), Math.round(b.height), ...(fixed ? [1] : [])]
  }

  // 1. the welcome, the whole screen
  await page.goto(`${ORIGIN}/`)
  const start = page.getByTestId('welcome-start')
  await start.waitFor({ timeout: 30_000 })
  await settle(page, 1500)
  const wpng = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  out(lang, 'welcome', await webp(wpng), FULL_H, await topColour(wpng))
  if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-welcome.png`), wpng)
  {
    const b = await start.boundingBox()
    BOX[lang].start = [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]
  }

  // 2. «يومك», the home under the site's status bar: the sky to the qudsi hadith of the day
  await start.click()
  await page.setViewportSize({ width: W, height: VIEW_H })
  await page.locator('.mh-set').first().waitFor({ timeout: 30_000 })
  await settle(page, 2500)
  const nav = await page.evaluate(() => {
    const bar = document.querySelector('nav.v2-nav')
    if (bar) bar.setAttribute('data-site-nav', '')
    return !!bar
  })
  await box('ask', '.mh-chip')
  await box('lesson', 'a.sc-tile[href="/today/lesson/prayer"]')
  await box('names', 'a.sc-tile[href="/today/names"]')
  await box('wudu', 'a.sc-tile[href="/today/lesson/wudu"]')
  await box('adhkar', 'a.sc-tile[href="/today/adhkar"]')
  await box('calendar', 'a.sc-tile[href="/today/calendar"]:visible')
  await box('times', '.mh-next-main')
  await box('qudsi', '.wc-qudsicard')
  await box('muezzins', '.mh-set')
  await box('look', '.mh-set')
  await box('lang', '.mh-lang')
  const qb = BOX[lang].qudsi
  const upTo = qb ? qb[1] + qb[3] + 28 : 2400
  const home = await tall(page, upTo, nav ? '[data-site-nav]' : '')
  out(lang, 'home', await webp(home.png), home.h, await topColour(home.png))
  if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-home.png`), home.png)
  if (nav) {
    // the bar alone over nothing, the home's bottom layer (the site lays it over each home picture)
    await page.addStyleTag({ content: 'body *:not([data-site-nav]):not([data-site-nav] *){visibility:hidden!important} html,body{background:transparent!important}' })
    await page.locator('[data-site-nav]').evaluate((e) => (e.style.visibility = 'visible'))
    const npng = await page.screenshot({ omitBackground: true, animations: 'disabled' })
    out(lang, 'nav', await webp(npng), VIEW_H, '#00000000')
    await box('quran', '[data-site-nav] a[href="/quran"]', true)
    await page.reload()
    await start.click().catch(() => {})
    await page.locator('.mh-set').first().waitFor({ timeout: 30_000 })
    await settle(page, 1500)
  }

  // 3. the muezzins: the settings, at «الأذان من»
  await page.locator('.mh-set').first().click()
  const list = page.getByTestId('adhan-muezzins')
  await list.waitFor({ timeout: 20_000 })
  await list.evaluate((e) => e.scrollIntoView({ block: 'start' }))
  await page.evaluate(() => {
    const sc = [...document.querySelectorAll('*')].find((e) => e.contains(document.querySelector('[data-testid=adhan-muezzins]')) && /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight)
    if (sc) sc.scrollTop -= 70
  })
  await settle(page, 700)
  const mpng = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  out(lang, 'muezzins', await webp(mpng), VIEW_H, await topColour(mpng))
  if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-muezzins.png`), mpng)

  // 4. «مظهر يومك»: the same settings, at its section
  const lookTitle = page.locator('section h3').filter({ hasText: (facts.lookTitles ?? {})[lang] ?? /./ })
  const lookSec = page.locator('section:has(.lk-grid), section:has([data-testid^=look-]), section[aria-labelledby*=look]').first()
  const lk = (await lookSec.count()) ? lookSec : lookTitle.first()
  if (await lk.count()) {
    await lk.evaluate((e) => e.scrollIntoView({ block: 'start' }))
    await settle(page, 700)
    // add281 (Talal 5 Dec 06:23): the looks' previews are drawn live, one at a time (builder/Thumbs.tsx), and a fixed
    // wait took the picture with half of them still blank paper. Wait for every preview on screen to be drawn and
    // every picture on screen to be decoded; the cards' boxes go with the picture, so the site's test can check them.
    const cards = await shown(page, '.v2-look-pic', 45_000)
    const lpng = await page.screenshot({ animations: 'disabled', caret: 'hide' })
    out(lang, 'look', await webp(lpng), VIEW_H, await topColour(lpng), { cards })
    if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-look.png`), lpng)
  }
  if (ONLY && ONLY.every((n) => n === 'look')) return void (await ctx.close())
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)

  // 5. the library («المكتبة», /books: the 42 books), opened from the home as the reader opens it
  await page.locator('a[href="/books"]').first().click()
  await page.waitForURL(/\/books/)
  await settle(page, 2000)
  // one screen: its bar stays at the top (stacking scrolled pictures would repeat it)
  const lib = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  out(lang, 'library', await webp(lib), VIEW_H, await topColour(lib))
  if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-library.png`), lib)

  // 6. the adhkar (the hour's: the evening's at 15:40): the text, and under it its pronunciation and its meaning
  await page.goBack()
  await page.locator('a.sc-tile[href="/today/adhkar"]').first().click()
  await page.waitForURL(/\/today\/adhkar/)
  await settle(page, 2500)
  // one screen, scrolled so the first dhikr's text, pronunciation, meaning and source are in it (its source link near
  // the bottom); the bar hidden, as on the phone's home
  const sc = await scroller(page)
  await sc.evaluate((e, vh) => {
    const link = [...e.querySelectorAll('a[href^="http"]')][0]
    if (link) e.scrollTop += link.getBoundingClientRect().bottom - (vh - 150)
  }, VIEW_H)
  await page.addStyleTag({ content: 'nav.v2-nav{visibility:hidden!important}' })
  await settle(page, 600)
  const adh = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  out(lang, 'adhkar', await webp(adh), VIEW_H, await topColour(adh))
  if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-adhkar.png`), adh)

  await ctx.close()
}

/** The other screens of the tour, from the same home (`--extra`): «هو الله», the two lessons, the calendar, the
 *  starting path and the language list, each one screen as the reader first sees it. The finger's places stay. */
async function extraScreens(lang) {
  const ctx = await browser.newContext({ viewport: { width: W, height: VIEW_H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: lang, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', colorScheme: 'light', reducedMotion: 'reduce', bypassCSP: true })
  await ctx.route(`${NEXT}/**`, async (r) => {
    if (r.request().method() !== 'GET') return r.abort()
    try {
      const resp = await r.fetch({ timeout: 20_000 })
      await r.fulfill({ response: resp, headers: { ...resp.headers(), 'access-control-allow-origin': ORIGIN } })
    } catch {
      await r.abort()
    }
  })
  await ctx.route(/open-meteo\.com/, (r) => r.abort())
  const page = await ctx.newPage()
  await page.clock.install({ time: new Date('2026-12-03T15:40:00+03:00') })
  await page.addInitScript(iosInit, { lang, welcome: true })
  const home = async () => {
    await page.goto(`${ORIGIN}/`)
    await page.getByTestId('welcome-start').click({ timeout: 30_000 })
    await page.locator('.mh-set').first().waitFor({ timeout: 30_000 })
    await settle(page, 1500)
  }
  const shot = async (name, open, wait = 2000) => {
    await home()
    await open()
    await settle(page, wait)
    await page.addStyleTag({ content: 'nav.v2-nav{visibility:hidden!important}' })
    const png = await page.screenshot({ animations: 'disabled', caret: 'hide' })
    out(lang, name, await webp(png), VIEW_H, await topColour(png))
    if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-${name}.png`), png)
  }
  const go = (href) => page.evaluate((h) => {
    const a = document.querySelector(`a[href="${h}"]`)
    if (a) a.click()
    else history.pushState(null, '', h), dispatchEvent(new PopStateEvent('popstate'))
  }, href)
  for (const [name, open, wait] of [
    ['names', () => go('/today/names'), 2500],
    ['lesson', () => go('/today/lesson/prayer'), 4000],
    ['wudu', () => go('/today/lesson/wudu'), 3000],
    ['calendar', () => go('/today/calendar'), 2500],
    ['path', () => page.locator('.wc-starter').first().click(), 2500],
    ['lang', () => page.locator('.mh-lang').first().click(), 1500],
  ])
    try {
      await shot(name, open, wait)
    } catch (e) {
      console.log(`${lang} ${name}: ${String(e).split('\n')[0]}`)
      process.exitCode = 1
    }
  await ctx.close()
}

/** «رمضان» (/today/ramadan) on 15 February 2027 at 17:20 in Riyadh: a day of Ramadan 1448 between Asr and Maghrib, so
 *  the head counts to iftar and «عند الإفطار» is open; the default look, as the other steps. A page that is not in
 *  Ramadan, or whose iftar section is shut, is not pictured. */
const RAMADAN_AT = '2027-02-15T17:20:00+03:00'
async function ramadanScreen(lang) {
  const ctx = await browser.newContext({ viewport: { width: W, height: VIEW_H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: lang, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', colorScheme: 'light', reducedMotion: 'reduce', bypassCSP: true })
  await ctx.route(`${NEXT}/**`, async (r) => {
    if (r.request().method() !== 'GET') return r.abort()
    try {
      const resp = await r.fetch({ timeout: 20_000 })
      await r.fulfill({ response: resp, headers: { ...resp.headers(), 'access-control-allow-origin': ORIGIN } })
    } catch {
      await r.abort()
    }
  })
  await ctx.route(/open-meteo\.com/, (r) => r.abort())
  const page = await ctx.newPage()
  await page.clock.install({ time: new Date(RAMADAN_AT) })
  await page.addInitScript(iosInit, { lang, welcome: true })
  await page.goto(`${ORIGIN}/`)
  await page.getByTestId('welcome-start').click({ timeout: 30_000 })
  await page.locator('.mh-set').first().waitFor({ timeout: 30_000 })
  await page.evaluate(() => (history.pushState(null, '', '/today/ramadan'), dispatchEvent(new PopStateEvent('popstate'))))
  await page.locator('[data-testid=ramadan-head][data-phase=ramadan]').waitFor({ timeout: 20_000 })
  await page.locator('[data-testid=ramadan-iftar][data-open=true]').waitFor({ timeout: 20_000 })
  await settle(page, 2500)
  await page.addStyleTag({ content: 'nav.v2-nav{visibility:hidden!important}' })
  const png = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  out(lang, 'ramadan', await webp(png), VIEW_H, await topColour(png))
  if (dbg) fs.writeFileSync(path.join(dbg, `${lang}-ramadan.png`), png)
  await ctx.close()
}

/** app.js's BOX and META lines, this run's entries over the old ones. */
function writeApp() {
  const p = path.join(PUBLIC, 'app.js')
  const lines = fs.readFileSync(p, 'utf8').split('\n')
  const at = (pre) => lines.findIndex((l) => l.startsWith(pre))
  const read = (i, pre) => JSON.parse(lines[i].slice(pre.length).replace(/;\s*$/, ''))
  const bi = at('var BOX = ')
  const mi = at('var META = ')
  const box = read(bi, 'var BOX = ')
  if (!ONLY) for (const [l, b] of Object.entries(BOX)) box[l] = b // a language's boxes are all of its new home
  const meta = { ...read(mi, 'var META = '), ...META }
  lines[bi] = 'var BOX = ' + JSON.stringify(box) + ';'
  lines[mi] = 'var META = ' + JSON.stringify(meta) + ';'
  fs.writeFileSync(p, lines.join('\n'))
}

try {
  for (const lang of LANGS) {
    const t0 = Date.now()
    try {
      if (args.includes('--extra')) await extraScreens(lang)
      else {
        if (!ONLY || ONLY.some((n) => n !== 'ramadan')) await oneLanguage(lang)
        if (!ONLY || ONLY.includes('ramadan')) await ramadanScreen(lang)
      }
      console.log(`${lang}: ${Object.keys(BOX[lang] ?? {}).join(' ')} (${Math.round((Date.now() - t0) / 1000)} s)`)
    } catch (e) {
      console.log(`${lang}: FAILED ${String(e).split('\n')[0]}`)
      process.exitCode = 1 // its other pictures are the last run's: not a set to publish
    }
    writeApp()
  }
} finally {
  await browser.close()
  server.close()
}
