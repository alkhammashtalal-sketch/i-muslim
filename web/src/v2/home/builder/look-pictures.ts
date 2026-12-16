import { API_BASE } from '../../../api/base'
import { isNative } from '../../../native/platform'
import { deviceBlobStore, toBase64 } from '../../../quran/mushaf/blob-store'
import PICTURES from './pictures.json'

// The ready looks' pictures (Talal 16 Dec §1, option (c); web/scripts/looks-pictures.ts): 32 languages × the looks, 5 MB,
// more than either app's folder has room for (budget-0072-add160: the iPhone's 1.8 MB left under its 160 MB, Android's
// 10 KB under its 143 MB, never raised). So the apps carry none (vite.config.ts): the web serves them as its own files;
// the phones read the reader's language's from the device, else fetch them once from the app's server (the same files of
// the web build, as the Android riwayat and the mushaf packages, quran/mushaf/blob-store.ts) and keep them there. The
// policy lets the server in connect-src only (native-build.ts), so a picture is shown from its bytes (img-src data:).
// With no connection and none kept, Thumbs.tsx draws the look live, as before.

/** How long a picture may take from the server before the look is drawn live. */
const FETCH_MAX = 6000
const shown = new Map<string, string>()

/** The picture's URL if it is at hand now: the web's own file, or one the phones have read this session. */
export function pictureNow(path: string): string | null {
  return isNative() ? (shown.get(path) ?? null) : path
}

const asked = new Map<string, Promise<string>>()
const warmed = new Set<string>()

/** The picture's URL for an <img>: on the phones its bytes as a data URL, from the device or once from the server. The
 *  first one asked in a language brings that language's others too, in the background (the settings' card asks two
 *  before the grid of all of them shows). */
export function pictureUrl(path: string): Promise<string> {
  const now = pictureNow(path)
  if (now) return Promise.resolve(now)
  let p = asked.get(path)
  if (!p) {
    p = load(path).finally(() => asked.delete(path))
    asked.set(path, p)
  }
  const lang = path.split('/')[2]
  if (lang && !warmed.has(lang)) {
    warmed.add(lang)
    for (const id of Object.keys(PICTURES.looks)) void pictureUrl(`/looks/${lang}/${id}.webp`).catch(() => undefined)
  }
  return p
}

async function load(path: string): Promise<string> {
  const store = deviceBlobStore()
  // kept by the pictures' own fingerprint: an app with pictures drawn from other code fetches its own again
  const key = `looks-pictures/${PICTURES.sources}${path.replace(/^\/looks/, '')}`
  let bytes = await store.get(key).catch(() => null)
  if (!bytes) {
    const stop = new AbortController()
    const t = setTimeout(() => stop.abort(), FETCH_MAX)
    try {
      const r = await fetch(`${API_BASE}${path}?v=${PICTURES.sources}`, { signal: stop.signal })
      // the picture itself, not the app's page the server gives a missing path
      if (!r.ok || !/image\/webp/.test(r.headers.get('content-type') ?? '')) throw new Error(`look picture: ${r.status}`)
      bytes = await r.arrayBuffer()
    } finally {
      clearTimeout(t)
    }
    // kept for the next time, not awaited: the picture shows now
    void store.put(key, bytes).catch(() => undefined)
  }
  const url = `data:image/webp;base64,${toBase64(bytes)}`
  shown.set(path, url)
  return url
}
