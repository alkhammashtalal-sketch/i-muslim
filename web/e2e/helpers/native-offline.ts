import fs from 'node:fs'
import path from 'node:path'
import type { BrowserContext, Page } from '@playwright/test'

// «بلا إنترنت» (B11 of release 1.3, add-on 0072-add160 §ب11): the native build (npm run build:native) run as the
// iPhone app with no connection. The page's origin stands for capacitor://localhost: its files are the app's own and
// are served from web/dist here, as the phone serves them from the app; every other origin (the Worker, mp3quran, QF,
// any CDN) is refused, and Playwright's offline mode is on. Capacitor's platform is set to «ios», so the app's offline
// layer (web/src/native/boot.ts) is installed; plugins with a web implementation (Filesystem in IndexedDB, Preferences
// in localStorage, Network) run it, and the app's own native plugins answer here.
//   cd web && npm run build:native && BASE_URL=http://localhost:4141 npx playwright test e2e/offline-1.3.spec.ts --project mobile

export const DIST = path.resolve(import.meta.dirname, '../../dist')
const SILENCE = fs.readFileSync(path.resolve(import.meta.dirname, '../fixtures/silence-8s.mp3'))
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.caf': 'audio/x-caf',
  '.txt': 'text/plain',
}

export const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

/** What left the app for the network while offline: every refused request to another origin, by its path. */
export type Refused = string[]

/** What a test's own network answers. `cors` false: with no CORS header, as whatever answers in our server's place
 *  (Cloudflare's own error pages carry none): the web view gives such an answer to no page of another origin, its fetch
 *  fails. Failed here too, since Playwright writes the header by itself into every answer it stands in for. `silent`: taken
 *  and never answered. */
export type NetAnswer = { status?: number; body: string | Buffer; type?: string; cors?: false; silent?: true }

/**
 * The app's files from web/dist (as the phone has them), everything else refused, then offline. `online`: the network
 * stands (a first use with a connection, before the test goes offline); the other origins are then passed to `net`
 * (a test's own fake) or refused.
 */
export async function nativeApp(
  context: BrowserContext,
  page: Page,
  o: { lang: string; welcomed?: boolean; online?: boolean; net?: (url: URL) => NetAnswer | null } = { lang: 'ar' },
): Promise<{ refused: Refused; offline: () => Promise<void> }> {
  const refused: Refused = []
  let online = !!o.online
  await page.addInitScript(
    ([lang, welcomed, place]) => {
      if (welcomed) localStorage.setItem('muslim.welcome.v1', '1')
      if (!localStorage.getItem('imuslim.settings.v1')) localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      if (!localStorage.getItem('muslim.place.v1')) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
        RecitationStore: { prepare: () => ({ excluded: true }) },
        WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
        AlertSounds: { status: () => ({ ready: {} }), prepare: () => ({ ok: false }), channels: () => ({ ready: {} }), timeSensitive: () => ({ setting: 'notSupported' }), voices: () => ({ voices: [] }), preview: () => ({ ok: true }), stopPreview: () => ({}) },
        AdhanAlarm: { available: () => ({ supported: false, auth: 'notDetermined', scheduled: 0 }), configure: () => ({ ok: false, error: 'unsupported', scheduled: 0 }) },
        FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
        LocalNotifications: {
          checkPermissions: () => ({ display: 'prompt' }),
          requestPermissions: () => ({ display: 'denied' }),
          getPending: () => ({ notifications: [] }),
          cancel: () => ({}),
          schedule: () => ({ notifications: [] }),
        },
        QiblaHeading: { available: () => ({ available: false }) },
      }
      const w = window as unknown as Record<string, unknown>
      // The reads the app itself could not answer (after its offline layer, which replaces window.fetch at start):
      // window.__failed lists each by its path, with the status or 'failed'.
      const failed: string[] = []
      w.__failed = failed
      const orig = window.fetch.bind(window)
      let inner: typeof fetch = orig
      // A fresh wrapper at each read of window.fetch: the offline layer's own network (read before it replaces fetch)
      // is the browser's, unrecorded; the app's reads go through the layer and are recorded.
      const wrap = (f: typeof fetch) => async (input: RequestInfo | URL, init?: RequestInit) => {
        if (f === orig) return orig(input, init)
        const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        const short = href.replace(/^https?:\/\/[^/]+/, '')
        try {
          const r = await f(input, init)
          if (!r.ok && /\/api\//.test(href)) failed.push(`${short} ${r.status}`)
          return r
        } catch (e) {
          failed.push(`${short} failed`)
          throw e
        }
      }
      Object.defineProperty(window, 'fetch', {
        configurable: true,
        get: () => wrap(inner),
        set: (f: typeof fetch) => {
          inner = f
        },
      })
      w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
      w.Capacitor = {
        PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
        nativePromise: async (plugin: string, method: string, options: unknown) => answers[plugin]?.[method]?.(options) ?? {},
        nativeCallback: () => 'cb',
        // iOS serves a file of the app's folder at capacitor://localhost/_capacitor_file_<path>.
        convertFileSrc: (p: string) => `${location.origin}/_capacitor_file_${p.replace(/^file:\/\//, '')}`,
      }
    },
    [o.lang, o.welcomed ?? true, RIYADH] as const,
  )
  const origin = new URL(process.env.BASE_URL!).origin
  await context.route('**/*', async (r) => {
    const url = new URL(r.request().url())
    if (url.origin === origin) {
      // A downloaded recitation as iOS serves it from the app's folder (the silent file stands for it).
      if (url.pathname.startsWith('/_capacitor_file_')) return r.fulfill({ status: 200, contentType: 'audio/mpeg', headers: { 'accept-ranges': 'bytes' }, body: SILENCE })
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
      const f = path.join(DIST, rel)
      if (rel && f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] ?? 'application/octet-stream', body: fs.readFileSync(f) })
      // The app's page for any route of the app (a missing file of the app is a 404, as on the phone).
      if (r.request().resourceType() === 'document') return r.fulfill({ status: 200, contentType: TYPES['.html'], body: fs.readFileSync(path.join(DIST, 'index.html')) })
      return r.fulfill({ status: 404, body: '' })
    }
    if (online && o.net) {
      const a = o.net(url)
      if (a?.silent) return
      if (a?.cors === false) return r.abort('failed')
      if (a) return r.fulfill({ status: a.status ?? 200, contentType: a.type ?? 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a.body })
    }
    if (!online) refused.push(`${url.host}${url.pathname}`)
    return r.abort('internetdisconnected')
  })
  const offline = async () => {
    online = false
    await context.setOffline(true)
  }
  if (!online) await context.setOffline(true)
  return { refused, offline }
}
