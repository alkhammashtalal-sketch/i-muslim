import { isNative } from '../../native/platform'

// Where a downloaded print's files live on this device (Talal, 5 Nov 2026: «after the package and its data are
// downloaded it works with no internet»), so the app reads them back as bytes and turns them into FontFaces
// (`new FontFace(family, bytes)`): no font URL, so no CSP font-src, no CORS and no service worker on the phones.
// - The iOS and Android apps: @capacitor/filesystem (already in both apps; no new plugin, nothing under web/ios or
//   web/android), Directory.LibraryNoCloud, folder `muslim-offline/mushaf/`, beside the app's other downloadable copy
//   (src/native/boot.ts): on iOS Library/NoCloud, kept like the app's own data, never purged by the system, never copied
//   to iCloud (the plugin's NoCloud folder); on Android the app's files folder, whose `muslim-offline/` both backup rule
//   files already leave out (android/app/src/main/res/xml). Not the web view's storage: WebKit's quota and eviction
//   (Safari 17 / iOS 17: «For other apps, the origin quota is up to 15% of the total disk space», and eviction «when the
//   system is under storage pressure») do not apply to these files; only the device's free space does.
// - The browser: the site's Cache Storage «mushaf-packages», under made-up URLs of this origin that nothing fetches; the
//   package manager asks navigator.storage.persist() before a download.
// Nothing here goes to a server.

export type BlobStore = {
  get(path: string): Promise<ArrayBuffer | null>
  put(path: string, bytes: ArrayBuffer): Promise<void>
  /** Removes `path` and everything under it. */
  remove(path: string): Promise<void>
}

const enc = new TextEncoder()
const dec = new TextDecoder()
export const putJson = (s: BlobStore, path: string, v: unknown) => s.put(path, enc.encode(JSON.stringify(v)).buffer as ArrayBuffer)
export async function getJson<T>(s: BlobStore, path: string): Promise<T | null> {
  const b = await s.get(path).catch(() => null)
  if (!b) return null
  try {
    return JSON.parse(dec.decode(b)) as T
  } catch {
    return null
  }
}

export function toBase64(b: ArrayBuffer): string {
  const u = new Uint8Array(b)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}
export function fromBase64(s: string): ArrayBuffer {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out.buffer
}

const CACHE = 'mushaf-packages'
const keyUrl = (path: string) => `${typeof location !== 'undefined' ? location.origin : 'https://app.invalid'}/__mushaf-packages__/${path}`

/** Cache Storage (the web). */
export function cacheStore(name = CACHE): BlobStore {
  const open = () => caches.open(name)
  return {
    async get(path) {
      const hit = await (await open()).match(keyUrl(path))
      return hit ? await hit.arrayBuffer() : null
    },
    async put(path, bytes) {
      await (await open()).put(keyUrl(path), new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }))
    },
    async remove(path) {
      const c = await open()
      const base = keyUrl(path)
      for (const k of await c.keys()) if (k.url === base || k.url.startsWith(`${base}/`)) await c.delete(k)
    },
  }
}

const ROOT = 'muslim-offline/mushaf'
/** @capacitor/filesystem (the phones). Loaded only there. */
export function fileStore(): BlobStore {
  const fs = () => import('@capacitor/filesystem')
  return {
    async get(path) {
      const { Directory, Filesystem } = await fs()
      try {
        const r = await Filesystem.readFile({ path: `${ROOT}/${path}`, directory: Directory.LibraryNoCloud })
        return typeof r.data === 'string' ? fromBase64(r.data) : await r.data.arrayBuffer()
      } catch {
        return null
      }
    },
    async put(path, bytes) {
      const { Directory, Filesystem } = await fs()
      await Filesystem.writeFile({ path: `${ROOT}/${path}`, data: toBase64(bytes), directory: Directory.LibraryNoCloud, recursive: true })
    },
    async remove(path) {
      const { Directory, Filesystem } = await fs()
      const full = `${ROOT}/${path}`
      await Filesystem.rmdir({ path: full, directory: Directory.LibraryNoCloud, recursive: true }).catch(() => Filesystem.deleteFile({ path: full, directory: Directory.LibraryNoCloud }).catch(() => undefined))
    },
  }
}

/** A store in memory (tests; and a browser with no Cache Storage, where nothing can be kept past the visit). */
export function memoryStore(): BlobStore & { files: Map<string, ArrayBuffer> } {
  const files = new Map<string, ArrayBuffer>()
  return {
    files,
    async get(path) {
      return files.get(path) ?? null
    },
    async put(path, bytes) {
      files.set(path, bytes.slice(0))
    },
    async remove(path) {
      for (const k of [...files.keys()]) if (k === path || k.startsWith(`${path}/`)) files.delete(k)
    },
  }
}

let store: BlobStore | null = null
/** This device's store. */
export function deviceBlobStore(): BlobStore {
  store ??= isNative() ? fileStore() : typeof caches !== 'undefined' ? cacheStore() : memoryStore()
  return store
}
