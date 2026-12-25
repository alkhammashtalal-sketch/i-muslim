// Add-on 0072-add81 §2: the site's stable link /get, the Play Store button (site/src/stores.js), and the QR code of /get
// (scripts/qr/make-site-qr.mjs → design/qr/muslim-qr-site.png and .svg).
// Since add-on 0072-add209 §3 the site has no Worker code: /get is a page (site/public/get.html) whose assets/route.js
// sends a phone to its own store (20 Dec), and site/src/get.js is kept in the repository, unused. The tests of its module
// below test the module alone; nothing deployed runs it.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain ES module without types
import { decide, deviceOf, GET_PATH, handle, langOf, SITE_HEADERS } from '../../site/src/get.js'
// @ts-expect-error a plain ES module without types
import { APP_STORE_URL, PLAY_STORE_URL, playButton } from '../../site/src/stores.js'
// @ts-expect-error a plain ES module without types
import { PLAY_TAG, STORE_PAGES } from '../../site/scripts/stores.mjs'
// @ts-expect-error a plain ES module without types
import { parseHeaders, resolve } from '../../site/scripts/serve.mjs'
// @ts-expect-error a plain ES module without types
import { FILES, IVORY, LAPIS, QR_URL, qrInfo, qrPng, qrSvg } from '../../scripts/qr/make-site-qr.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const require = createRequire(import.meta.url)
const jsQR = require('jsqr') as (data: Uint8ClampedArray, w: number, h: number) => { data: string; version: number } | null
const { PNG } = require('pngjs') as { PNG: { sync: { read(b: Buffer): { width: number; height: number; data: Buffer } } } }
const QRCode = require('qrcode') as { create(t: string, o: object): { errorCorrectionLevel: { bit: number }; version: number } }

const SITE = 'https://i-muslim-site.alkhammashtalal.workers.dev'
const PLAY = 'https://play.google.com/store/apps/details?id=sa.example.muslim'
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneCamera: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0',
}

/** env.ASSETS as Workers Static Assets gives it: the file at a path of site/public (serve.mjs resolve). */
const ASSETS = {
  fetch: async (r: Request) => {
    const f = resolve(new URL(r.url).pathname)
    if (!f.file) return new Response('not found', { status: 404 })
    return new Response(fs.readFileSync(f.file), { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })
  },
}
const get = (headers: Record<string, string>, opts: { path?: string; method?: string; play?: string | null } = {}) =>
  handle(new Request(`${SITE}${opts.path ?? '/get'}`, { method: opts.method ?? 'GET', headers }), { ASSETS }, opts.play === undefined ? null : opts.play) as Promise<Response>

describe('site/src/get.js, unused since add209: the module still decides as add-on 0072-add81 §2.1 wrote it', () => {
  it('the deployed site does not run it: no Worker code in site/wrangler.jsonc, and /get is the page get.html (assets/route.js, no _redirects rule)', () => {
    const cfg = fs.readFileSync(path.join(ROOT, 'site/wrangler.jsonc'), 'utf8')
    expect(cfg).not.toMatch(/"main"|"run_worker_first"|"binding"/)
    expect(fs.readFileSync(path.join(PUBLIC, '_redirects'), 'utf8').split('\n')).not.toContain('/get / 302')
    expect(fs.readFileSync(path.join(ROOT, 'site/src/get.js'), 'utf8').split('\n')[0]).toMatch(/^\/\/ Unused since add-on 0072-add209/)
  })

  it('iPhone and iPad: 302 to the App Store, as curl -A iPhone sees it', async () => {
    for (const ua of [UA.iphone, UA.ipad, UA.iphoneCamera, 'iPhone']) {
      const r = await get({ 'user-agent': ua })
      expect(r.status, ua).toBe(302)
      expect(r.headers.get('location')).toBe('https://apps.apple.com/app/id6822315551')
      expect(r.headers.get('cache-control')).toBe('no-store')
    }
  })

  it('Android, with no Play URL passed to the module: 200, the download page, its own Play Store link and no «قيد الاختبار»', async () => {
    // The module is tested as it decided before the Play Store opened: the Play URL passed in is null (the site's own constant is set since 20 Dec).
    expect(PLAY_STORE_URL).toBe('https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim')
    for (const ua of [UA.android, UA.samsung, 'Android']) {
      const r = await get({ 'user-agent': ua })
      expect(r.status, ua).toBe(200)
      const html = await r.text()
      expect(html).toContain(playButton('ar'))
      expect(html).not.toContain('قيد الاختبار')
    }
  })

  it('a computer, or curl with no agent: 200, the page with both buttons, App Store first', async () => {
    for (const ua of [UA.mac, UA.windows, 'curl/8.7.1', '']) {
      const r = await get(ua ? { 'user-agent': ua } : {})
      expect(r.status, ua).toBe(200)
      const html = await r.text()
      const a = html.indexOf('data-store="app-store"')
      const p = html.indexOf('data-store="google-play"')
      expect(a, ua).toBeGreaterThan(0)
      expect(p, ua).toBeGreaterThan(a)
      expect(html).toContain(`href="${APP_STORE_URL}"`)
      expect(html).not.toContain('قيد الاختبار')
    }
  })

  it('once PLAY_STORE_URL is set: Android goes to the Play Store with a 302, the rest as before', async () => {
    const android = await get({ 'user-agent': UA.android }, { play: PLAY })
    expect([android.status, android.headers.get('location')]).toEqual([302, PLAY])
    const iphone = await get({ 'user-agent': UA.iphone }, { play: PLAY })
    expect([iphone.status, iphone.headers.get('location')]).toEqual([302, APP_STORE_URL])
    expect((await get({ 'user-agent': UA.mac }, { play: PLAY })).status).toBe(200)
    expect(playButton('ar', PLAY)).toBe(`<a class="btn" data-store="google-play" href="${PLAY}" rel="noopener noreferrer">حمّله من بلاي ستور</a>`)
    expect(playButton('en', PLAY)).toBe(`<a class="btn" data-store="google-play" href="${PLAY}" rel="noopener noreferrer">Download on the Play Store</a>`)
  })

  it('the page is Arabic or English by the browser’s language, as the rest of the site; ?lang= chooses it outright', async () => {
    const page = async (h: Record<string, string>, q = '') => {
      const r = await get(h, { path: `/get${q}` })
      return { status: r.status, lang: (await r.text()).match(/<html lang="(\w+)"/)?.[1], header: r.headers.get('content-language') }
    }
    expect(await page({ 'user-agent': UA.mac })).toEqual({ status: 200, lang: 'ar', header: 'ar' })
    expect(await page({ 'user-agent': UA.mac, 'accept-language': 'ar-SA,ar;q=0.9,en;q=0.8' })).toEqual({ status: 200, lang: 'ar', header: 'ar' })
    expect(await page({ 'user-agent': UA.android, 'accept-language': 'en-GB,en;q=0.9' })).toEqual({ status: 200, lang: 'en', header: 'en' })
    expect(await page({ 'user-agent': UA.mac, 'accept-language': 'fr-FR,fr;q=0.9,ar;q=0.8' })).toEqual({ status: 200, lang: 'en', header: 'en' })
    expect(await page({ 'user-agent': UA.mac, 'accept-language': 'en;q=0.5,ar;q=0.9' })).toEqual({ status: 200, lang: 'ar', header: 'ar' })
    // The pages' own language link: a page in that language on every device, the iPhone included.
    expect(await page({ 'user-agent': UA.mac, 'accept-language': 'en' }, '?lang=ar')).toEqual({ status: 200, lang: 'ar', header: 'ar' })
    expect(await page({ 'user-agent': UA.iphone }, '?lang=en')).toEqual({ status: 200, lang: 'en', header: 'en' })
    expect(langOf(new URL(`${SITE}/get`), '*')).toBe('ar')
    expect(langOf(new URL(`${SITE}/get`), 'ar;q=0, en')).toBe('en')
    expect(langOf(new URL(`${SITE}/get?lang=xx`), 'en')).toBe('en')
  })

  it('its headers still mirror public/_headers /* (the CSP of add209 included), and its page is never cached by device', async () => {
    const rule = (parseHeaders(fs.readFileSync(path.join(PUBLIC, '_headers'), 'utf8')) as [RegExp, [string, string][]][]).find(([re]) => re.test('/get'))!
    expect(Object.fromEntries(rule[1])).toEqual(SITE_HEADERS)
    const r = await get({ 'user-agent': UA.android })
    for (const [k, v] of Object.entries(SITE_HEADERS as Record<string, string>)) expect(r.headers.get(k), k).toBe(v)
    expect(r.headers.get('vary')).toBe('User-Agent, Accept-Language')
    expect(r.headers.get('cache-control')).toBe('no-store')
    const head = await get({ 'user-agent': UA.mac }, { method: 'HEAD' })
    expect(head.status).toBe(200)
    const post = await get({ 'user-agent': UA.mac }, { method: 'POST' })
    expect([post.status, post.headers.get('allow')]).toEqual([405, 'GET, HEAD'])
  })

  it('decides on /get alone: any other path goes to the static files untouched', async () => {
    expect(GET_PATH).toBe('/get')
    const r = await get({ 'user-agent': UA.iphone }, { path: '/privacy' })
    expect(r.status).toBe(200)
    expect(await r.text()).toContain('<html lang="ar"')
    expect(deviceOf(undefined)).toBe('other')
    expect(decide(new URL(`${SITE}/get`), UA.ipad, null)).toEqual({ redirect: APP_STORE_URL })
    expect(decide(new URL(`${SITE}/get`), UA.samsung, 'en', null)).toEqual({ page: '/en/get', lang: 'en' })
  })
})

describe('the Play Store button (add-on 0072-add81 §2.2, its name add-on 0072-add179 §3)', () => {
  it('the two old download pages carry exactly playButton() of stores.js, so the one line flips them with site/scripts/stores.mjs', () => {
    // The home page of add209 has its own pill (worker/test/site.test.ts); en/index.html is gone.
    expect(STORE_PAGES.map(([f]: [string]) => f)).toEqual(['get.html', 'en/get.html'])
    for (const [file, lang] of STORE_PAGES as [string, string][]) {
      const html = fs.readFileSync(path.join(PUBLIC, file), 'utf8')
      expect(html.match(PLAY_TAG), file).toEqual([playButton(lang)])
    }
    expect(playButton('ar', null)).toContain('>بلاي ستور: قيد الاختبار<')
    expect(playButton('en', null)).toContain('>Play Store: in testing<')
  })

  it('the disabled-pill rule is gone from site.css: no Play Store pill is disabled any more (20 Dec)', () => {
    expect(fs.readFileSync(path.join(PUBLIC, 'assets/site.css'), 'utf8')).not.toMatch(/aria-disabled/)
  })
})

describe('the QR code of /get (add-on 0072-add81 §2.3)', () => {
  const png = PNG.sync.read(fs.readFileSync(path.join(ROOT, FILES.png)))

  it('design/qr/muslim-qr-site.png reads back, with jsQR, as exactly the stable link', () => {
    expect(QR_URL).toBe('https://i-muslim-site.alkhammashtalal.workers.dev/get')
    const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)
    expect(code?.data).toBe('https://i-muslim-site.alkhammashtalal.workers.dev/get')
    expect(code?.version).toBe(qrInfo().version)
  })

  it('error correction H, lapis #1E3A6B on the site’s ivory, quiet zone of four modules', () => {
    expect(QRCode.create(QR_URL, { errorCorrectionLevel: 'H' }).errorCorrectionLevel.bit).toBe(2) // H
    expect(LAPIS).toBe('#1e3a6b')
    expect(IVORY).toBe(fs.readFileSync(path.join(PUBLIC, 'assets/site.css'), 'utf8').match(/--bg: (#[0-9a-f]{6});/)![1])
    const px = (x: number, y: number) => '#' + [...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 3)].map((n) => n.toString(16).padStart(2, '0')).join('')
    const { modules } = qrInfo()
    const scale = png.width / (modules + 8)
    expect(Number.isInteger(scale)).toBe(true)
    expect(px(0, 0)).toBe(IVORY)
    expect(px(Math.floor(3.5 * scale), Math.floor(3.5 * scale))).toBe(IVORY) // inside the quiet zone
    expect(px(Math.floor(4.5 * scale), Math.floor(4.5 * scale))).toBe(LAPIS) // the finder's corner
    const colours = new Set<string>()
    for (let i = 0; i < png.data.length; i += 4) colours.add(px((i / 4) % png.width, Math.floor(i / 4 / png.width)))
    expect([...colours].sort()).toEqual([LAPIS, IVORY].sort())
  })

  it('the files are what the script makes: the SVG byte for byte, the PNG pixel for pixel', async () => {
    const svg = await qrSvg()
    expect(fs.readFileSync(path.join(ROOT, FILES.svg), 'utf8')).toBe(svg)
    expect(fs.readFileSync(path.join(ROOT, FILES.site), 'utf8')).toBe(svg)
    expect(svg).toContain(`stroke="${LAPIS}"`)
    expect(svg).toContain(`fill="${IVORY}"`)
    const again = PNG.sync.read(await qrPng())
    expect([again.width, again.height]).toEqual([png.width, png.height])
    expect(Buffer.compare(again.data, png.data)).toBe(0)
  })
})

// Talal, 20 Dec 17:07 (relay/w1/QUEUE.md «تحديث 20 ديس 17:10»): the Play Store on the site, beside the App Store.
describe('the Play Store on the site (20 Dec)', () => {
  const PLAY_LINK = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim'
  const route = require(path.join(PUBLIC, 'assets/route.js')) as { storeFor(ua: string, touch?: number): string | null; urlFor(s: string | null): string | null; APP_STORE: string; PLAY_STORE: string }
  const read = (f: string) => fs.readFileSync(path.join(PUBLIC, f), 'utf8')
  const pages = (): string[] => {
    const out: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(PUBLIC, d), { withFileTypes: true })) {
        if (e.isDirectory()) walk(path.join(d, e.name))
        else if (e.name === 'index.html' && d !== '') out.push(path.join(d, e.name))
      }
    }
    walk('')
    return ['index.html', ...out.filter((f) => /^[a-z]{2,3}\/index\.html$/.test(f))]
  }

  it('the link is the canonical listing with no hl parameter, the same in the site constants, the script, the switch and every page', () => {
    expect(PLAY_STORE_URL).toBe(PLAY_LINK)
    expect(route.PLAY_STORE).toBe(PLAY_LINK)
    expect(route.APP_STORE).toBe(APP_STORE_URL)
    expect(JSON.parse(fs.readFileSync(path.join(ROOT, 'site/src/site-config.json'), 'utf8')).playStoreUrl).toBe(PLAY_LINK)
    for (const f of ['get.html', 'en/get.html', 'app.html', ...pages()]) {
      const links = read(f).match(/https:\/\/play\.google\.com[^"]*/g) ?? []
      expect(links.length, f).toBeGreaterThan(0)
      for (const l of links) expect(l, f).toBe(PLAY_LINK)
    }
  })

  it('assets/route.js: Android to the Play Store, iPhone and iPad to the App Store, everything else stays', () => {
    for (const ua of [UA.android, UA.samsung, 'Android']) expect(route.urlFor(route.storeFor(ua)), ua).toBe(PLAY_LINK)
    for (const ua of [UA.iphone, UA.ipad, UA.iphoneCamera, 'iPhone']) expect(route.urlFor(route.storeFor(ua)), ua).toBe(APP_STORE_URL)
    // an iPad that asks for the desktop site says Macintosh but has a touch screen; a Mac has none
    expect(route.storeFor(UA.mac, 5)).toBe('app-store')
    for (const ua of [UA.mac, UA.windows, 'curl/8.7.1', '']) expect(route.urlFor(route.storeFor(ua, 0)), ua).toBeNull()
    expect(route.storeFor(undefined as unknown as string)).toBeNull()
    // crawlers stay on the page, Googlebot's phone (which says Android) included
    for (const ua of ['Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'facebookexternalhit/1.1', 'Twitterbot/1.0', 'Slackbot-LinkExpanding 1.0', 'Mozilla/5.0 (iPhone) AppleWebKit (compatible; Applebot/0.1)']) expect(route.storeFor(ua), ua).toBeNull()
  })

  it('assets/route.js in a browser: location.replace to the store for a phone; a computer to the home in its own language, or nothing where it reads Arabic', () => {
    const run = (userAgent: string, maxTouchPoints = 0, language = 'ar-SA', pathname = '/get') => {
      const calls: string[] = []
      const win = { location: { pathname, replace: (u: string) => calls.push(u) }, navigator: { userAgent, maxTouchPoints, language } }
      new Function('window', 'module', read('assets/route.js').replace(/typeof window !== 'undefined' \? window : null/, 'window'))(win, undefined)
      return calls
    }
    expect(run(UA.android)).toEqual([PLAY_LINK])
    expect(run(UA.iphone)).toEqual([APP_STORE_URL])
    expect(run(UA.ipad)).toEqual([APP_STORE_URL])
    expect(run(UA.mac)).toEqual([])
    expect(run(UA.windows)).toEqual([])
    expect(run('Mozilla/5.0 (Linux; Android 6.0.1) Mobile Safari/537.36 (compatible; Googlebot/2.1)')).toEqual([])
    // /get and /app are in Arabic and English alone: any other language goes to the home, which opens in it, as /get did before
    for (const path of ['/get', '/app']) for (const lang of ['tr', 'id-ID', 'en-US']) expect(run(UA.windows, 0, lang, path), `${path} ${lang}`).toEqual(['/'])
    expect(run(UA.windows, 0, 'tr', '/en/get')).toEqual([])
    expect(run(UA.android, 5, 'tr')).toEqual([PLAY_LINK])
    expect(run('Mozilla/5.0 (Linux; Android 6.0.1) Mobile Safari/537.36 (compatible; Googlebot/2.1)', 0, 'en-US')).toEqual([])
  })

  it('/get and /app load only that script, the file the CSP allows (script-src self, no inline), and it does nothing else', () => {
    for (const f of ['get.html', 'en/get.html', 'app.html']) expect(read(f).match(/<script\b[^>]*>/g), f).toEqual(['<script src="/assets/route.js" defer>'])
    expect(read('assets/route.js')).not.toMatch(/\beval\(|new Function|document\.write|innerHTML|XMLHttpRequest|fetch\(/)
  })

  it('no «قيد الاختبار» / testing mark and no «أندرويد» / Android / Google Play wording in what a reader sees, on any page of the site, in any script', () => {
    // the system's name as the scripts of the site's 38 languages write it (the store's old names in those scripts:
    // play-store-0072-add179.test.ts, over every file of the site)
    const SYSTEM = /Android|أندرويد|اندرويد|[اآ]ندروید|اینڈر(?:ائ|وئ|وی)|ان(?:ډر|در)ا[يیې]ډ|انډرو[يیې]ډ|ئ(?:ە|ا)ندرۆ|андроид|অ্যান্ড্র|এন্ড্র|(?:एं|ऐं|एन्|ऐन्)ड्र|ஆ[ணன]்ட்ர|ആ(?:ൻ|ന്‍)ഡ്ര|แอนดรอย|安卓|アンドロイド|አንድሮ/i
    for (const w of ['Android', 'أندرويد', 'اندروید', 'اینڈرائیڈ', 'اینڈروئیڈ', 'انډرویډ', 'اندرایډ', 'ئەندرۆید', 'Андроид', 'অ্যান্ড্রয়েড', 'एंड्रॉइड', 'ऐन्ड्रॉयड', 'ஆண்ட்ராய்டு', 'ആൻഡ്രോയ്ഡ്', 'แอนดรอยด์', '安卓', 'アンドロイド', 'አንድሮይድ']) expect(w).toMatch(SYSTEM)
    expect('خواندید').not.toMatch(SYSTEM) // Persian «you read», not the system's name
    const html = (dir = ''): string[] => fs.readdirSync(path.join(PUBLIC, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? html(`${dir}${e.name}/`) : e.name.endsWith('.html') ? [`${dir}${e.name}`] : []))
    const files = [...html(), 'facts.js', ...fs.readdirSync(path.join(PUBLIC, 'i18n')).filter((f) => f.endsWith('.json')).map((f) => `i18n/${f}`), ...fs.readdirSync(path.join(PUBLIC, 'i18n/ai')).map((f) => `i18n/ai/${f}`)]
    expect(files).toEqual(expect.arrayContaining([...pages(), 'get.html', 'en/get.html', 'app.html', 'support.html', 'en/support.html', 'privacy.html', 'bn/privacy.html', 'languages.html', 'en/languages.html', '404.html', 'en/404.html']))
    for (const f of files) {
      const t = read(f).replace(/<!--[\s\S]*?-->/g, '')
      expect(t, f).not.toMatch(/play_state|قيد الاختبار|in testing|Google Play/i)
      expect(t, f).not.toMatch(SYSTEM)
    }
  })

  it('every one of the 32 home pages shows the Play Store button and its QR code beside the App Store’s, in its own words', () => {
    const langs = pages()
    expect(langs.length).toBe(32)
    for (const f of langs) {
      const h = read(f)
      const a = h.indexOf(`<a class="store" href="${APP_STORE_URL}"`)
      const p = h.indexOf(`<a class="store" href="${PLAY_LINK}"`)
      const w = h.indexOf('<a class="store web" data-web ')
      expect(a, f).toBeGreaterThan(0)
      expect(p, f).toBeGreaterThan(a)
      expect(w, f).toBeGreaterThan(p)
      expect(h, f).toContain('<img class="qr" src="/img/qr-play.svg"')
      expect(h, f).toContain('<div class="ways three" id="ways">')
      expect(h.match(/<b data-t="play">([^<]+)<\/b>/)?.[1], f).toBeTruthy()
      expect(h, f).not.toMatch(/<b data-t="play">[^<]*(google|جوجل)/i)
    }
    expect(read('index.html')).toContain('<b data-t="play">بلاي ستور</b>')
    expect(read('en/index.html')).toContain('<b data-t="play">Play Store</b>')
  })

  it('qr-play.svg is the site’s code for the Play link and reads back as exactly that link', async () => {
    expect(read('img/qr-play.svg')).toBe(await qrSvg(PLAY_LINK))
    const png = PNG.sync.read(await qrPng(PLAY_LINK, 8))
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(PLAY_LINK)
  })
})
