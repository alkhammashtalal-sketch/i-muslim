// Add-on 0072-add81 §2: the site's stable link /get, the Play Store button «قيد الاختبار» (site/src/stores.js), and the
// QR code of /get (scripts/qr/make-site-qr.mjs → design/qr/muslim-qr-site.png and .svg).
// Since add-on 0072-add209 §3 the site has no Worker code: /get is the rule «/get / 302» in site/public/_redirects
// (worker/test/site.test.ts), and site/src/get.js is kept in the repository, unused. The tests of its module below test
// the module alone; nothing deployed runs it.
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
  handle(new Request(`${SITE}${opts.path ?? '/get'}`, { method: opts.method ?? 'GET', headers }), { ASSETS }, opts.play === undefined ? PLAY_STORE_URL : opts.play) as Promise<Response>

describe('site/src/get.js, unused since add209: the module still decides as add-on 0072-add81 §2.1 wrote it', () => {
  it('the deployed site does not run it: no Worker code in site/wrangler.jsonc, and /get is a _redirects rule', () => {
    const cfg = fs.readFileSync(path.join(ROOT, 'site/wrangler.jsonc'), 'utf8')
    expect(cfg).not.toMatch(/"main"|"run_worker_first"|"binding"/)
    expect(fs.readFileSync(path.join(PUBLIC, '_redirects'), 'utf8').split('\n')).toContain('/get / 302')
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

  it('Android: 200, the download page with the Play Store disabled, «قيد الاختبار», as curl -A Android sees it', async () => {
    expect(PLAY_STORE_URL).toBeNull()
    for (const ua of [UA.android, UA.samsung, 'Android']) {
      const r = await get({ 'user-agent': ua })
      expect(r.status, ua).toBe(200)
      const html = await r.text()
      expect(html).toContain('<span class="btn" data-store="google-play" role="link" aria-disabled="true">بلاي ستور: قيد الاختبار</span>')
      expect(html).not.toMatch(/play\.google\.com/)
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
      expect(html).toContain('قيد الاختبار')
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

  it('looks disabled without opacity, so «قيد الاختبار» stays AA (CLAUDE.md §8)', () => {
    const css = fs.readFileSync(path.join(PUBLIC, 'assets/site.css'), 'utf8')
    const rule = css.match(/\n\.btn\[aria-disabled='true'\] \{([^}]*)\}/)![1]
    expect(rule).toMatch(/color: var\(--muted-strong\);/)
    expect(rule).toMatch(/background: var\(--card\);/)
    expect(rule).not.toMatch(/opacity/)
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
