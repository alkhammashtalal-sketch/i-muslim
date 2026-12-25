// Unused since add-on 0072-add209: public/_redirects («/get / 302») replaced it, and site/wrangler.jsonc has no Worker code.
// The site's one piece of Worker code: the stable link printed in every QR code (add-on 0072-add40 §2, «the redirect in
// the Worker, on one path»; add-on 0072-add81 §2.1):
//   https://i-muslim-site.alkhammashtalal.workers.dev/get
// site/wrangler.jsonc ran it first for /get alone (assets.run_worker_first) until add209; every other path was the
// static files and never reached this code.
//   - iPhone, iPad, iPod: 302 to the App Store.
//   - Android: 302 to the Play Store once PLAY_STORE_URL (site/src/stores.js) is set; until then the download page, 200,
//     whose Play Store button is disabled and reads «بلاي ستور: قيد الاختبار».
//   - Anything else (a computer): the download page, 200, App Store first, then the Play Store.
// The page is get.html in Arabic and en/get.html in English, as the rest of the site: Arabic when the browser's first
// language is Arabic, or when it sends none; English for every other language (web/src/v2/site/links.ts sitePage does
// the same for the app's links). ?lang=ar or ?lang=en, the pages' own language link, chooses the page outright and shows
// it on every device. Nothing about the visitor is kept or logged.
// Its module is still tested by worker/test/site-get-0072.test.ts.
import { APP_STORE_URL, PLAY_STORE_URL } from './stores.js'

export const GET_PATH = '/get'

/** public/_headers' rule for /* (the test checks they agree): a response made here does not pass through that file. */
export const SITE_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self' blob:; connect-src 'self' https://i-muslim-next.alkhammashtalal.workers.dev; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
}

/** 'ios' | 'android' | 'other', from the User-Agent header. An iPad on iPadOS 13 or later that asks for the desktop site
 *  says «Macintosh» and gets the computer's page, App Store first. */
export function deviceOf(ua) {
  const s = ua || ''
  if (/\b(iPhone|iPad|iPod)\b/i.test(s)) return 'ios'
  if (/\bAndroid\b/i.test(s)) return 'android'
  return 'other'
}

/** 'ar' | 'en': ?lang= first, then the Accept-Language tag with the highest weight (Arabic when there is none). */
export function langOf(url, acceptLanguage) {
  const asked = url.searchParams.get('lang')
  if (asked === 'ar' || asked === 'en') return asked
  let best = ''
  let bestQ = 0
  for (const part of (acceptLanguage || '').split(',')) {
    const [tag, ...params] = part.trim().split(';')
    if (!tag || tag === '*') continue
    let q = 1
    for (const p of params) {
      const m = p.trim().match(/^q=([0-9.]+)$/i)
      if (m) q = Number(m[1])
    }
    if (q > bestQ) {
      best = tag.trim().toLowerCase()
      bestQ = q
    }
  }
  if (!best) return 'ar'
  return best.split('-')[0] === 'ar' ? 'ar' : 'en'
}

/** What /get answers: { redirect } to a store, or { page, lang } with the static page's path. */
export function decide(url, ua, acceptLanguage, play = PLAY_STORE_URL) {
  const explicit = url.searchParams.has('lang')
  const device = deviceOf(ua)
  if (!explicit && device === 'ios') return { redirect: APP_STORE_URL }
  if (!explicit && device === 'android' && play) return { redirect: play }
  const lang = langOf(url, acceptLanguage)
  return { page: lang === 'ar' ? '/get' : '/en/get', lang }
}

/** The answer for a request: the decision as a Response. `env.ASSETS` is the static files (assets.binding). */
export async function handle(request, env, play = PLAY_STORE_URL) {
  const url = new URL(request.url)
  if (url.pathname !== GET_PATH) return env.ASSETS.fetch(request)
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { ...SITE_HEADERS, Allow: 'GET, HEAD' } })
  // The answer depends on the device and the language, and the store link may change: never kept by a cache.
  const vary = { 'Cache-Control': 'no-store', Vary: 'User-Agent, Accept-Language' }
  const d = decide(url, request.headers.get('user-agent'), request.headers.get('accept-language'), play)
  if (d.redirect) return new Response(null, { status: 302, headers: { ...SITE_HEADERS, ...vary, Location: d.redirect } })
  const asset = await env.ASSETS.fetch(new Request(new URL(d.page, url.origin), { method: request.method }))
  const res = new Response(asset.body, asset)
  for (const [k, v] of Object.entries({ ...SITE_HEADERS, ...vary, 'Content-Language': d.lang })) res.headers.set(k, v)
  return res
}

export default {
  fetch: (request, env) => handle(request, env),
}
