import { useEffect, useState, useSyncExternalStore } from 'react'
import { API_BASE } from '../../api/base'
import { deviceBlobStore, getJson, putJson, type BlobStore } from './blob-store'
import { fromHex, sameDigest, sha256 } from './font-verify'
import { isQuotaError, type PkgError, type PkgView } from './packages'
import { getMushafPrefs, setEdition } from './editions'
import manifest from './indopak-manifest.json'

// The Indo-Pak mushaf (add-on 0072-add147 §4; Talal's decisions add122 §1, add123 §3, add127 §7), an optional package
// like the three Madinah prints (Talal, 5 Nov 2026, «القارئ ١ الحجم»): nothing is downloaded unless the person asks;
// the size is shown before; it works with no connection once downloaded; it is deleted with one button.
// - Its text and its font are the King Fahd Complex's «رواية حفص نستعليق» 0.10 (source أ٢,
//   https://fonts.qurancomplex.gov.sa/nastaleeq-reading): the Word file's own words, and «HafsNastaleeq Ver10.otf» byte
//   for byte (its licence, in the font: «the rights to Use, Copy, Distribute … cannot be Sold, Modified, Altered …»).
// - Its pages are QUL's «KFGQPC Nastaleeq 15 lines layout» (resource 8): 610 pages of 15 lines, the pages of the
//   Complex's own file. Which of the file's words go on which line; nothing of QUL's text is shown.
// - Both files come from the app's own server (as the 1439 print's header), and each is used only when its SHA-256 is
//   the app's own entry (indopak-manifest.json, written by scripts/ingest/indopak-build.mjs): before it is kept, and
//   again when it is read. Every one of the 6,236 ayat in the data file was matched by the build to the Complex's file
//   by its fingerprint (data/indopak-fingerprints.json; worker/test/indopak-0072.test.ts).
// Nothing about the person is sent: the requests are the files' own URLs.

export const INDOPAK = 'indopak' as const

/** Can this device draw the Indo-Pak mushaf's ayah numbers in their order? (Talal's rule «إخفاء ما لا يُظهره الجهاز»,
 *  decision 8 of relay/w1/0072-talal-final-1.2.md, ledger row 251: the rule that hides 1439 on Android 10.) On Android
 *  10's WebView 74 (im29) the Complex's Nastaleeq font composes each ayah's medallion with its digits reversed (48 drawn
 *  «٨٤», 51 «١٥»), whatever the CSS direction; iOS 18.1's WebKit draws them in order (add-on 0072-add148).
 *  The check: CSS `font-palette` (Chrome 101, Safari 15.4), the same feature 1439's check starts with (colour-fonts.ts).
 *  It is a marker of the engine's generation, not of the bug itself, chosen because a real probe needs the font, and
 *  the font is in the package only: nothing is downloaded unless the person asks (Talal, 5 Nov 2026), and the app
 *  carries no subset of it. Such a probe was run on both devices with the package's font (ink of «٤٨» against «٨٤»,
 *  left half against right): reversed on im29, in order on the SE 2, so the marker agrees with the drawing on both.
 *  Where it fails, the card is not offered at all, as with 1439. */
export function ipNumbersDrawn(): boolean {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('font-palette', 'dark')
}
export const IP_PAGES = manifest.pages
export const IP_FAMILY = 'KFGQPC Nastaleeq'
type Entry = { path: string; bytes: number; sha256: string }
export const IP_FILES: Entry[] = [manifest.font, manifest.data]
export const IP_BYTES = IP_FILES.reduce((t, f) => t + f.bytes, 0)

/** A word as the Complex's file has it, its sura and ayah, and 1 for the ayah's number (its last word). */
export type IpWord = [string, number, number] | [string, number, number, 1]
export type IpLine = { k: 'h'; s: number; t: string } | { k: 'b'; s: number; t: string } | { k: 'hb'; s: number; t: string; b: string } | { k: '-' } | { k: 'a'; c?: 1; w: IpWord[] }
export type IpData = { v: 1; pages: IpLine[][] }

/** The data file as read, or null when its shape is not the build's. */
export function parseIpData(j: unknown): IpData | null {
  const d = j as IpData | null
  if (!d || d.v !== 1 || !Array.isArray(d.pages) || d.pages.length !== IP_PAGES) return null
  for (const pg of d.pages) {
    if (!Array.isArray(pg) || pg.length !== 15) return null
    for (const L of pg) {
      if (!L || typeof L !== 'object') return null
      if (L.k === 'a' && !(Array.isArray(L.w) && L.w.length && L.w.every((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isInteger(x[1]) && Number.isInteger(x[2])))) return null
      if ((L.k === 'h' || L.k === 'b' || L.k === 'hb') && typeof L.t !== 'string') return null
    }
  }
  return d
}

/** The ayat whose words on the Indo-Pak pages are not as many as the Complex's Hafs words (the Nastaleeq file splits
 *  or joins a word otherwise): their words have no place-for-place word sheet. After the corrections from the
 *  Complex's print (add-on 0072-add149 §1: 6:111, 10:32 and 11:6 now as Hafs), the eleven that worker/test/
 *  indopak-0072.test.ts counts on the built pages: three of the 42 (4:78, 23:44, 26:92), 72:16 («وَّاَنْ لَّوِ»), and
 *  seven whose split was hidden by an alif spelling. */
export const SPLIT_AYAT = new Set(['3:165', '4:78', '4:91', '23:44', '26:92', '37:17', '41:47', '41:51', '56:48', '59:2', '72:16'])

/** The page index: each page's first ayah, each ayah's page (where its first word is), and each word's place in its
 *  ayah (from 1, the ayah's number not counted), by page, line and place on the line. */
export type IpIndex = { first: [number, number][]; pageOf: (s: number, a: number) => number; place: (page: number, line: number, j: number) => number }
export function indexOf(d: IpData): IpIndex {
  const at = new Map<string, number>()
  const first: [number, number][] = []
  const places = new Map<string, number>()
  const count = new Map<string, number>()
  d.pages.forEach((pg, i) => {
    let f: [number, number] | null = null
    pg.forEach((L, li) => {
      if (!f && (L.k === 'h' || L.k === 'hb')) f = [L.s, 1]
      if (L.k === 'a')
        L.w.forEach((w, j) => {
          const k = `${w[1]}:${w[2]}`
          if (!at.has(k)) at.set(k, i + 1)
          f ??= [w[1], w[2]]
          if (w[3]) return
          const n = (count.get(k) ?? 0) + 1
          count.set(k, n)
          places.set(`${i + 1}:${li}:${j}`, n)
        })
    })
    first.push(f ?? first[i - 1] ?? [1, 1])
  })
  return { first, pageOf: (s, a) => at.get(`${s}:${a}`) ?? at.get(`${s}:1`) ?? 1, place: (page, line, j) => places.get(`${page}:${line}:${j}`) ?? 0 }
}

/** The page's words for memorisation, by «s:a:line:j» (the ayah's number not hidden). */
export function ipWordKeys(lines: IpLine[]): string[] {
  const out: string[] = []
  lines.forEach((L, li) => {
    if (L.k === 'a') L.w.forEach((w, j) => !w[3] && out.push(`${w[1]}:${w[2]}:${li}:${j}`))
  })
  return out
}

// ---- the package ---------------------------------------------------------------------------------------------------
export type IpDeps = {
  store: () => BlobStore
  fetch: typeof fetch
  online: () => boolean
  /** The app's own server: '' on the web, the API's origin in the phone apps. */
  appOrigin: string
  estimate?: () => Promise<{ quota?: number; usage?: number } | null>
  persist?: () => Promise<boolean>
  files?: Entry[]
}
type Saved = { v: 1; have: string[]; bytes: number }
const DIR = 'indopak'

export function createIndopak(d: IpDeps) {
  const files = d.files ?? IP_FILES
  const total = files.reduce((t, f) => t + f.bytes, 0)
  let view: PkgView = { status: 'none', files: 0, total: files.length, bytes: 0, totalBytes: total, error: null, words: 'synced', syncedAt: null }
  let saved: Saved | null = null
  let abort: AbortController | null = null
  let loaded: Promise<void> | null = null
  let isLoaded = false
  let data: Promise<IpData | null> | null = null
  const listeners = new Set<() => void>()
  const set = (v: Partial<PkgView>) => {
    view = { ...view, ...v }
    for (const f of listeners) f()
  }
  const complete = (s: Saved | null) => !!s && files.every((f) => s.have.includes(f.path))

  function load(): Promise<void> {
    loaded ??= (async () => {
      const s = await getJson<Saved>(d.store(), `${DIR}/state.json`)
      if (s && s.v === 1 && Array.isArray(s.have)) {
        saved = { ...s, have: s.have.filter((p) => files.some((f) => f.path === p)) }
        view = { ...view, status: complete(saved) ? 'ready' : saved.have.length ? 'partial' : 'none', files: saved.have.length, bytes: saved.bytes }
      }
      isLoaded = true
      set({})
    })()
    return loaded
  }
  const save = () => (saved ? putJson(d.store(), `${DIR}/state.json`, saved) : Promise.resolve())

  /** A file's bytes when their SHA-256 is the app's entry; 'integrity' when not. */
  async function checked(f: Entry, b: ArrayBuffer | null): Promise<ArrayBuffer | 'integrity' | null> {
    if (!b) return null
    const want = fromHex(f.sha256)
    return want && b.byteLength === f.bytes && sameDigest(await sha256(b), want) ? b : 'integrity'
  }

  async function download(): Promise<void> {
    await load()
    if (abort) return
    if (!d.online()) return set({ status: view.files ? 'partial' : 'none', error: 'offline' })
    const s: Saved = saved ?? { v: 1, have: [], bytes: 0 }
    saved = s
    const todo = files.filter((f) => !s.have.includes(f.path))
    const est = await d.estimate?.().catch(() => null)
    if (est && typeof est.quota === 'number' && typeof est.usage === 'number' && est.quota - est.usage < (total - s.bytes) * 1.05) return set({ status: view.files ? 'partial' : 'failed', error: 'quota' })
    await d.persist?.().catch(() => false)
    abort = new AbortController()
    const signal = abort.signal
    set({ status: 'downloading', error: null })
    let error: PkgError | null = null
    for (const f of todo) {
      let b: ArrayBuffer | 'integrity' | null = null
      let missing = false
      try {
        const r = await d.fetch(`${d.appOrigin}/${f.path}`, { signal })
        // A missing file on a single-page server comes back as its page (200 text/html): not the file.
        const file = r.ok && !/text\/html/.test(r.headers.get('content-type') ?? '')
        missing = !file && (r.ok || r.status === 404)
        b = file ? await checked(f, await r.arrayBuffer()) : null
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') break
        b = null
      }
      if (b === 'integrity') {
        error = 'integrity'
        break
      }
      if (!b) {
        error = missing ? 'unavailable' : d.online() ? 'network' : 'offline'
        break
      }
      try {
        await d.store().put(`${DIR}/${f.path}`, b)
      } catch (e) {
        error = isQuotaError(e) ? 'quota' : 'storage'
        break
      }
      s.have = [...s.have, f.path]
      s.bytes += b.byteLength
      set({ files: s.have.length, bytes: s.bytes })
    }
    await save().catch((e) => {
      if (!error) error = isQuotaError(e) ? 'quota' : 'storage'
    })
    const stopped = signal.aborted && !error
    abort = null
    if (error) return set({ status: 'failed', error })
    if (stopped || !complete(s)) return set({ status: 'partial', error: null })
    set({ status: 'ready', error: null })
  }

  function cancel() {
    abort?.abort()
  }

  /** A kept file's bytes, checked again; null when it is not here or fails (then it is marked missing). */
  async function fileBytes(path: string): Promise<ArrayBuffer | null> {
    await load()
    const f = files.find((x) => x.path === path)
    if (!f || !saved?.have.includes(path)) return null
    const b = await checked(f, await d.store().get(`${DIR}/${path}`).catch(() => null))
    if (b && b !== 'integrity') return b
    saved.have = saved.have.filter((p) => p !== path)
    await save().catch(() => undefined)
    set({ status: 'partial', files: saved.have.length })
    return null
  }

  /** The pages, from the package on this device (checked), or null. */
  function pages(): Promise<IpData | null> {
    data ??= fileBytes(manifest.data.path).then((b) => {
      if (!b) return null
      try {
        return parseIpData(JSON.parse(new TextDecoder().decode(b)))
      } catch {
        return null
      }
    })
    void data.then((x) => {
      if (!x) data = null
    })
    return data
  }

  /** The pages for a preview, from the app's server, checked, not kept. */
  async function previewPages(): Promise<IpData | null> {
    const f = files.find((x) => x.path === manifest.data.path)!
    const r = await d.fetch(`${d.appOrigin}/${f.path}`).catch(() => null)
    const b = r?.ok ? await checked(f, await r.arrayBuffer().catch(() => null)) : null
    if (!b || b === 'integrity') return null
    try {
      return parseIpData(JSON.parse(new TextDecoder().decode(b)))
    } catch {
      return null
    }
  }
  async function previewFont(): Promise<ArrayBuffer | null> {
    const f = files.find((x) => x.path === manifest.font.path)!
    const r = await d.fetch(`${d.appOrigin}/${f.path}`).catch(() => null)
    const b = r?.ok ? await checked(f, await r.arrayBuffer().catch(() => null)) : null
    return b && b !== 'integrity' ? b : null
  }

  async function remove(): Promise<void> {
    await load()
    abort?.abort()
    abort = null
    await d.store().remove(DIR).catch(() => undefined)
    saved = null
    data = null
    set({ status: 'none', files: 0, bytes: 0, error: null })
  }

  return {
    load,
    download,
    cancel,
    remove,
    fileBytes,
    pages,
    previewPages,
    previewFont,
    view: () => view,
    /** The device's state has been read (before it, «not downloaded» is not known yet). */
    loaded: () => isLoaded,
    busy: () => !!abort,
    subscribe: (f: () => void) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
  }
}
export type Indopak = ReturnType<typeof createIndopak>

let device: Indopak | null = null
export function indopak(): Indopak {
  device ??= createIndopak({
    store: deviceBlobStore,
    fetch: (i, init) => fetch(i, init),
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    appOrigin: API_BASE,
    estimate: async () => (typeof navigator !== 'undefined' && navigator.storage?.estimate ? await navigator.storage.estimate() : null),
    persist: async () => (typeof navigator !== 'undefined' && navigator.storage?.persist ? await navigator.storage.persist() : false),
  })
  return device
}
export const setIndopakForTest = (p: Indopak | null) => {
  device = p
  face = null
}

export function useIndopakPackage(): PkgView {
  const p = indopak()
  void p.load()
  return useSyncExternalStore(p.subscribe, p.view, p.view)
}
export function useIndopakBusy(): boolean {
  const p = indopak()
  return useSyncExternalStore(p.subscribe, p.busy, p.busy)
}
/** Deletes it from this device; reading it, the reader goes back to «نص المصحف بلا صفحات». */
export async function deleteIndopak(p: Indopak = indopak()): Promise<void> {
  await p.remove()
  face = null
  if (getMushafPrefs().edition === INDOPAK) setEdition('text')
}

// ---- the font and the pages, for drawing ---------------------------------------------------------------------------
let face: Promise<boolean> | null = null
/** The Complex's font, from the package (checked), or for a preview from the server (checked, not kept). */
export function loadIpFont(preview = false): Promise<boolean> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') return Promise.resolve(false)
  face ??= (async () => {
    const p = indopak()
    const b = (await p.fileBytes(manifest.font.path)) ?? (preview ? await p.previewFont() : null)
    if (!b) return false
    const f = new FontFace(IP_FAMILY, b, { display: 'block' })
    document.fonts.add(f)
    await f.load()
    return true
  })().catch(() => false)
  void face.then((ok) => {
    if (!ok) face = null
  })
  return face
}

/** The pages and their index (undefined while reading; null when they cannot be read or fail their check). `on`
 *  false reads nothing; `preview`: from the app's server when the package is not here (checked, not kept). */
export function useIpPages(on: boolean, preview = false): { data: IpData; index: IpIndex } | null | undefined {
  const [v, setV] = useState<{ data: IpData; index: IpIndex } | null | undefined>(undefined)
  const status = useIndopakPackage().status
  useEffect(() => {
    if (!on) return
    let alive = true
    const p = indopak()
    const kept = status === 'ready'
    void Promise.all([kept ? p.pages() : preview ? p.previewPages() : Promise.resolve(null), loadIpFont(preview && !kept)]).then(([d, ok]) => {
      if (alive) setV(d && ok ? { data: d, index: indexOf(d) } : null)
    })
    return () => {
      alive = false
    }
  }, [on, status, preview])
  return on ? v : undefined
}
