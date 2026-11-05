// Every page font is checked before it is shown (packaging assessment §4 «Integrity»): its bytes are fetched, hashed
// with SHA-256 on the device, and compared with the app's own manifest (font-sha256/<v>.json, written by
// scripts/qf/mushaf-assets.mjs, inside the app's code, so a server cannot change it). Only bytes that match become a
// FontFace (`new FontFace(family, bytes)`). A mismatch, a missing entry, a missing manifest, or a device without
// `crypto.subtle` (it exists only in secure contexts) all give null: the page then shows the Complex's text (the
// existing fallback), never the glyphs. Nothing is logged or sent about the reader. A wrong-but-valid font (another
// page's) would pass qcf-match.ts, which checks QF's text, not the glyphs; only this check catches it.

export type FontKey = 'v1' | 'v2' | 'v4'
export const PAGES = 604
const DIGEST = 32

type ManifestFile = { font: string; pages: number; sha256: string; bytes?: number }
const loaders: Record<FontKey, () => Promise<{ default: ManifestFile }>> = {
  v1: () => import('./font-sha256/v1.json'),
  v2: () => import('./font-sha256/v2.json'),
  v4: () => import('./font-sha256/v4.json'),
}

function fromBase64(s: string): Uint8Array | null {
  try {
    const bin = atob(s)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

/** The 604 digests of a print, or null when its manifest is missing or malformed (then nothing of it is drawn). */
export function parseManifest(m: ManifestFile | null | undefined, font: FontKey): Uint8Array | null {
  if (!m || m.font !== font || m.pages !== PAGES || typeof m.sha256 !== 'string') return null
  const b = fromBase64(m.sha256)
  return b && b.length === PAGES * DIGEST ? b : null
}

const manifests = new Map<FontKey, Promise<Uint8Array | null>>()
export function fontManifest(font: FontKey): Promise<Uint8Array | null> {
  let p = manifests.get(font)
  if (!p) {
    const load = loaders[font]
    p = load ? load().then((m) => parseManifest(m.default, font), () => null) : Promise.resolve(null)
    manifests.set(font, p)
  }
  return p
}

const totals = new Map<FontKey, Promise<number | null>>()
/** The print's 604 files' total bytes, from the same manifest (the size shown before a download), or null. */
export function fontManifestBytes(font: FontKey): Promise<number | null> {
  let p = totals.get(font)
  if (!p) {
    const load = loaders[font]
    p = load ? load().then((m) => (parseManifest(m.default, font) && Number.isInteger(m.default.bytes) && m.default.bytes! > 0 ? m.default.bytes! : null), () => null) : Promise.resolve(null)
    totals.set(font, p)
  }
  return p
}

/** Hex SHA-256 → bytes (the extras' manifest), or null. */
export function fromHex(h: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/.test(h)) return null
  const out = new Uint8Array(DIGEST)
  for (let i = 0; i < DIGEST; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16)
  return out
}

/** Page `page`'s expected digest, or null when the manifest has no entry for it. */
export function expectedDigest(manifest: Uint8Array | null, page: number): Uint8Array | null {
  if (!manifest || !Number.isInteger(page) || page < 1 || page > PAGES) return null
  const d = manifest.subarray(DIGEST * (page - 1), DIGEST * page)
  // An all-zero entry is no entry.
  return d.length === DIGEST && d.some((x) => x !== 0) ? d : null
}

/** SHA-256 of the bytes, or null where `crypto.subtle` is missing (an insecure context, an old WebView). */
export async function sha256(bytes: ArrayBuffer): Promise<Uint8Array | null> {
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined
  if (!subtle || typeof subtle.digest !== 'function') return null
  try {
    return new Uint8Array(await subtle.digest('SHA-256', bytes))
  } catch {
    return null
  }
}

export const sameDigest = (a: Uint8Array | null, b: Uint8Array | null) => !!a && !!b && a.length === DIGEST && b.length === DIGEST && a.every((x, i) => x === b[i])

/** The bytes, when they are this page's font exactly; else null. */
export async function checkFontBytes(font: FontKey, page: number, bytes: ArrayBuffer | null): Promise<ArrayBuffer | null> {
  if (!bytes) return null
  const want = expectedDigest(await fontManifest(font), page)
  if (!want) return null
  return sameDigest(await sha256(bytes), want) ? bytes : null
}

/** The page font's bytes from `url` (on the web, through the service worker's «qcf-fonts» cache when kept there),
 *  checked; null on any failure. A kept copy that fails the check is taken out of that cache, so the next visit asks
 *  again instead of failing on it for ever. */
export async function verifiedFontBytes(font: FontKey, page: number, url: string, fetcher: typeof fetch = fetch): Promise<ArrayBuffer | null> {
  // The manifest first: with no entry, nothing is fetched.
  if (!expectedDigest(await fontManifest(font), page)) return null
  const r = await fetcher(url).catch(() => null)
  if (!r?.ok) return null
  const bytes = await r.arrayBuffer().catch(() => null)
  const ok = await checkFontBytes(font, page, bytes)
  if (!ok && bytes) await dropKept(url)
  return ok
}

export const FONT_CACHE = 'qcf-fonts'
async function dropKept(url: string) {
  try {
    if (typeof caches !== 'undefined') await (await caches.open(FONT_CACHE)).delete(url)
  } catch {
    // no cache here
  }
}

/** For tests. */
export const resetFontManifests = () => {
  manifests.clear()
  totals.clear()
}
