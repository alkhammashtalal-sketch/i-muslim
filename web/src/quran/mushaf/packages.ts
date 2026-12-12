import { useSyncExternalStore } from 'react'
import { api, API_BASE } from '../../api/base'
import type { QcfWord } from '../qcf-match'
import { deviceBlobStore, getJson, putJson, type BlobStore } from './blob-store'
import { checkFontBytes, fontManifest, fontManifestBytes, fromHex, sameDigest, sha256, PAGES } from './font-verify'
import extras from './font-sha256/extras.json'
import { cdnFontUrl, CDN_NAMES } from './cdn'
import { getMushafPrefs, setEdition } from './editions'
import { numberLocale } from '../../i18n/digits'

// The three prints as optional packages (Talal's decision, 5 Nov 2026, relay/w1/0072-talal-final-1.2.md, «القارئ ١
// الحجم»): nothing is downloaded unless the person asks; the size is shown before; after the package and its data are
// downloaded the print works with no connection; switch between downloaded prints, delete a package (back to «نص المصحف
// بلا صفحات»). Every file is checked against the app's own SHA-256 manifest (font-sha256/) before it is kept and again
// when it is used; a print is ready only at 604 of 604 (and its other files).
//
// Where each file comes from (the official source under its terms, the same decision):
// - The 604 page fonts and QF's surah-name font: Quran Foundation's documented CDN URLs (keyless; cdn.ts). A documented
//   technical exception to source ك's «from the server only», for font files alone (docs/DECISIONS.md, 5 Nov 2026):
//   their Developer Terms §3.1 «A Developer may cache or bundle font files and Mushaf images obtained through QF APIs or
//   documented CDN URLs for use in an Application …» and «They may not be offered separately to others—for example,
//   through the Developer's own API, asset package, or standalone download.», so the fonts never pass through our
//   server, and they are kept only inside the app.
// - The 1439 print's header (the Complex's frame and QCF4_QBSML) and its «عن المصحف» pages: the app's own server, as
//   the web app already serves them (inside the 1439 package, not in the base app: same decision).
// - The page words (QF Content): through our worker by Content Sync only (GET /api/qf/mushaf/:codes, worker
//   qf-extras.ts), synced again when older than six days and online (their «next sync at least every 7 days when
//   connectivity to QF permits»): when a downloaded print opens, and at start and when the connection returns
//   (resyncPrints, App.tsx, beside the recitations' resyncQf), whether or not the print is opened. Still used with no
//   connection («the Application may continue using its previously synced Content Sync copy»). When our server says it
//   no longer keeps the copy in sync (404 «off», «sync_off» or «not_found»), or QF no longer offers it («gone»), the
//   copy is deleted from the device (their §3.1 and §6; QUEUE B4ب, RND-06 item 14): turning QF_SYNC off is how we end
//   the copies when QF asks or our access ends. Without a copy a downloaded print reads its words online only, in the
//   visit's memory (pages.ts), and says so.
// Nothing about the person is sent: the requests are the files' own URLs.

export type PrintKey = 'v4' | 'v2' | 'v1'
const KEYS: PrintKey[] = ['v4', 'v2', 'v1']
export type Codes = 'v1' | 'v2'
export const CODES: Record<PrintKey, Codes> = { v4: 'v2', v2: 'v2', v1: 'v1' }
// 'unavailable': the server answered every try, but not with the file (404, or the app's own page from a single-page
// server): the file is not there yet, which «انقطع الاتصال» misnamed (add-on 0072-add148, morning-1.2 §6 item 2).
export type PkgError = 'integrity' | 'network' | 'offline' | 'quota' | 'storage' | 'manifest' | 'unavailable'
/** The error a download that got no file ends with: the server answered without it, or no answer came. */
export const missingOr = (e: unknown, online: boolean): PkgError => ((e as { name?: string })?.name === 'Missing' ? 'unavailable' : online ? 'network' : 'offline')
export type PkgStatus = 'none' | 'downloading' | 'partial' | 'failed' | 'ready'
export type WordsState = 'none' | 'syncing' | 'synced' | 'unavailable' | 'failed'
export type PkgView = {
  status: PkgStatus
  /** Files kept and checked, of `total` (604 fonts and the print's other files). */
  files: number
  total: number
  bytes: number
  totalBytes: number | null
  error: PkgError | null
  words: WordsState
  /** When the words were last synced (ms), or null. */
  syncedAt: number | null
}

type Item = { path: string; url: string; bytes: number; page?: number; sha?: string }
type Saved = { v: 1; have: string; extras: string[]; bytes: number }
type WordsMeta = { v: 1; synced: number; seq: number | null; fetched: string | null }
type Extra = { path: string; bytes: number; sha256: string }

/** The six days of source ك's other content, under their week. */
export const RESYNC_MS = 6 * 86_400_000
export const SYNC_SPAN = 50
const CONCURRENCY = 4
const RETRIES = 2
const SAVE_EVERY = 25

const NAMES = extras.names as Extra
const NASHR = extras.nashr as Extra[]
export const ABOUT_HAFS = extras.aboutHafs as { pdf: string; pages: (Extra & { pdfPage: number })[] }
/** The print's files other than its page fonts. */
export const extrasOf = (key: PrintKey): Extra[] => (key === 'v4' ? [...NASHR, ...ABOUT_HAFS.pages] : [NAMES])
export const QBSML_PATH = 'mushaf/nashr/QCF4_QBSML.ttf'
export const FRAME_PATH = 'mushaf/nashr/hafs-souraframe.png'
export const NAMES_PATH = NAMES.path

export type Deps = {
  store: () => BlobStore
  fetch: typeof fetch
  online: () => boolean
  /** The app's own server for the Complex's files: '' on the web (this origin), the API's origin in the phone apps. */
  appOrigin: string
  estimate?: () => Promise<{ quota?: number; usage?: number } | null>
  persist?: () => Promise<boolean>
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}

export const isQuotaError = (e: unknown) => {
  const name = (e as { name?: string } | null)?.name ?? ''
  const msg = String((e as { message?: string } | null)?.message ?? e ?? '')
  return name === 'QuotaExceededError' || /quota|no space|ENOSPC|disk full|storage full|not enough space/i.test(msg)
}

const blank = (): PkgView => ({ status: 'none', files: 0, total: PAGES, bytes: 0, totalBytes: null, error: null, words: 'none', syncedAt: null })

export function createPackages(d: Deps) {
  const now = d.now ?? Date.now
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const views: Record<PrintKey, PkgView> = { v4: blank(), v2: blank(), v1: blank() }
  const saved: Partial<Record<PrintKey, Saved>> = {}
  const words: Partial<Record<Codes, WordsMeta | null>> = {}
  const chunks = new Map<string, Promise<Record<string, QcfWord[]> | null>>()
  const listeners = new Set<() => void>()
  let job: { key: PrintKey; abort: AbortController } | null = null
  let loaded: Promise<void> | null = null
  const emit = () => {
    for (const f of listeners) f()
  }
  const set = (key: PrintKey, v: Partial<PkgView>) => {
    views[key] = { ...views[key], ...v }
    emit()
  }

  async function itemsOf(key: PrintKey): Promise<Item[] | null> {
    const m = await fontManifest(key)
    if (!m) return null
    const fonts: Item[] = []
    for (let p = 1; p <= PAGES; p++) fonts.push({ path: `${key}/p${p}.woff2`, url: cdnFontUrl(key, p), bytes: 0, page: p })
    const ex = extrasOf(key).map((x): Item => ({ path: `${key}/${x.path}`, url: x.path === NAMES.path ? CDN_NAMES : `${d.appOrigin}/${x.path}`, bytes: x.bytes, sha: x.sha256 }))
    // The other files first: small, and a server without them is known at once, not after 600 fonts.
    return [...ex, ...fonts]
  }
  async function totalBytes(key: PrintKey): Promise<number | null> {
    const f = await fontManifestBytes(key)
    return f === null ? null : f + extrasOf(key).reduce((a, x) => a + x.bytes, 0)
  }
  const haveCount = (s: Saved | undefined) => (s ? [...s.have].filter((c) => c === '1').length + s.extras.length : 0)
  const complete = (key: PrintKey, s: Saved | undefined) => !!s && !s.have.includes('0') && s.have.length === PAGES && extrasOf(key).every((x) => s.extras.includes(x.path))

  /** Reads what is on this device, once. */
  function load(): Promise<void> {
    loaded ??= (async () => {
      const st = d.store()
      for (const key of ['v4', 'v2', 'v1'] as PrintKey[]) {
        const s = await getJson<Saved>(st, `${key}/state.json`)
        const tb = await totalBytes(key)
        const total = PAGES + extrasOf(key).length
        if (s && s.v === 1 && typeof s.have === 'string' && s.have.length === PAGES && Array.isArray(s.extras)) {
          saved[key] = s
          views[key] = { ...views[key], status: complete(key, s) ? 'ready' : haveCount(s) ? 'partial' : 'none', files: haveCount(s), total, bytes: s.bytes, totalBytes: tb }
        } else views[key] = { ...views[key], total, totalBytes: tb }
      }
      for (const c of ['v2', 'v1'] as Codes[]) {
        const m = await getJson<WordsMeta>(st, `words-${c}/meta.json`)
        words[c] = m && m.v === 1 && typeof m.synced === 'number' ? m : null
      }
      for (const key of ['v4', 'v2', 'v1'] as PrintKey[]) {
        const m = words[CODES[key]]
        views[key] = { ...views[key], words: m ? 'synced' : 'none', syncedAt: m?.synced ?? null }
      }
      emit()
    })()
    return loaded
  }

  async function save(key: PrintKey) {
    const s = saved[key]
    if (s) await putJson(d.store(), `${key}/state.json`, s)
  }

  async function fetchChecked(it: Item, key: PrintKey, signal: AbortSignal): Promise<ArrayBuffer | 'integrity'> {
    let last: unknown = null
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      if (signal.aborted) throw new DOMException('stopped', 'AbortError')
      if (attempt) await sleep(500 * 3 ** (attempt - 1))
      try {
        const r = await d.fetch(it.url, { signal })
        // A missing file on a single-page server comes back as its page (200 text/html): not the file, so not kept.
        if (!r.ok || /text\/html/.test(r.headers.get('content-type') ?? '')) {
          last = Object.assign(new Error(`HTTP ${r.status}`), { name: r.status === 404 || r.ok ? 'Missing' : 'Error' })
          continue
        }
        const b = await r.arrayBuffer()
        if (it.page) return (await checkFontBytes(key, it.page, b)) ? b : 'integrity'
        const want = it.sha ? fromHex(it.sha) : null
        return want && sameDigest(await sha256(b), want) ? b : 'integrity'
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') throw e
        last = e
      }
    }
    throw last ?? new Error('network')
  }

  /** Downloads the print's missing files (resuming a stopped or failed one), then its words. */
  async function download(key: PrintKey): Promise<void> {
    await load()
    if (job) return
    if (!d.online()) return set(key, { status: views[key].files ? 'partial' : 'none', error: 'offline' })
    const items = await itemsOf(key)
    const tb = await totalBytes(key)
    if (!items || tb === null) return set(key, { status: 'failed', error: 'manifest' })
    const s: Saved = saved[key] ?? { v: 1, have: '0'.repeat(PAGES), extras: [], bytes: 0 }
    saved[key] = s
    const have = s.have.split('')
    const todo = items.filter((it) => (it.page ? have[it.page - 1] !== '1' : !s.extras.includes(it.path.slice(key.length + 1))))
    // Room first: the files still to come must fit in what the browser or the device leaves this app.
    const left = tb - s.bytes
    const est = await d.estimate?.().catch(() => null)
    if (est && typeof est.quota === 'number' && typeof est.usage === 'number' && est.quota - est.usage < left * 1.05) return set(key, { status: views[key].files ? 'partial' : 'failed', error: 'quota' })
    await d.persist?.().catch(() => false)
    const abort = new AbortController()
    job = { key, abort }
    set(key, { status: 'downloading', error: null, totalBytes: tb })
    let error: PkgError | null = null
    let since = 0
    const st = d.store()
    const queue = [...todo]
    const worker = async () => {
      while (!error && !abort.signal.aborted) {
        const it = queue.shift()
        if (!it) return
        let b: ArrayBuffer | 'integrity'
        try {
          b = await fetchChecked(it, key, abort.signal)
        } catch (e) {
          if ((e as { name?: string })?.name === 'AbortError') return
          error = missingOr(e, d.online())
          return
        }
        // A file whose SHA-256 is not the app's entry is never kept, and the download stops: nothing else is trusted
        // from an answer that sent a wrong file.
        if (b === 'integrity') {
          error = 'integrity'
          abort.abort()
          return
        }
        try {
          await st.put(it.path, b)
        } catch (e) {
          error = isQuotaError(e) ? 'quota' : 'storage'
          abort.abort()
          return
        }
        if (it.page) have[it.page - 1] = '1'
        else s.extras = [...s.extras, it.path.slice(key.length + 1)]
        s.have = have.join('')
        s.bytes += b.byteLength
        set(key, { files: haveCount(s), bytes: s.bytes })
        if (++since >= SAVE_EVERY) {
          since = 0
          await save(key).catch(() => undefined)
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    await save(key).catch((e) => {
      if (!error) error = isQuotaError(e) ? 'quota' : 'storage'
    })
    const stopped = abort.signal.aborted && !error
    job = null
    if (error) return set(key, { status: 'failed', error })
    if (stopped || !complete(key, s)) return set(key, { status: 'partial', error: null })
    set(key, { status: 'ready', error: null })
    await syncWords(key)
  }

  /** Stops the download; what is kept stays, and a later press resumes it. */
  function cancel() {
    job?.abort.abort()
  }

  /** The print's page words by Content Sync, into the package (shared by 1439 and 1422, which take the same codes). One
   *  sync of a copy at a time: a second call while one runs (a print opened as the start's resync runs) waits for it. */
  const running = new Map<Codes, Promise<WordsState>>()
  // Moved on when the device's last print of a copy is deleted (remove): a sync running then writes nothing more, and
  // takes out what it wrote after it, so a copy never outlives its print.
  const gen: Record<Codes, number> = { v1: 0, v2: 0 }
  function syncWords(key: PrintKey): Promise<WordsState> {
    const codes = CODES[key]
    let p = running.get(codes)
    if (!p) {
      p = syncWordsNow(key).finally(() => running.delete(codes))
      running.set(codes, p)
    }
    return p
  }
  async function syncWordsNow(key: PrintKey): Promise<WordsState> {
    const codes = CODES[key]
    const keys = (Object.keys(CODES) as PrintKey[]).filter((k) => CODES[k] === codes)
    const mark = (w: WordsState, at?: number | null) => {
      for (const k of keys) set(k, { words: w, ...(at !== undefined ? { syncedAt: at } : {}) })
    }
    if (!d.online()) return views[key].words
    const was = views[key].words
    mark('syncing')
    const st = d.store()
    const g = gen[codes]
    const gone = () => gen[codes] !== g
    const drop = async (): Promise<WordsState> => {
      await st.remove(`words-${codes}`).catch(() => undefined)
      words[codes] = null
      clearChunks(codes)
      mark('none', null)
      return 'none'
    }
    let seq: number | null = null
    let fetched: string | null = null
    try {
      for (let from = 1, c = 1; from <= PAGES; from += SYNC_SPAN, c++) {
        const to = Math.min(PAGES, from + SYNC_SPAN - 1)
        const r = await d.fetch(api(`/api/qf/mushaf/${codes}?from=${from}&to=${to}`))
        if (!r.ok) {
          const j = (await r.json().catch(() => null)) as { error?: string } | null
          // The copy can no longer be kept in sync, so it goes (their §3.1: an offline copy only through Content Sync,
          // synced again within the week; §6: deleted when access ends), as downloads.ts does for the reciters:
          // - «gone»: the resource is no longer public (their «Unavailable Resources»);
          // - «sync_off» or «off»: our server's Content Sync or all of QF is turned off (our way to end the copies);
          // - «not_found»: a server of ours without the route at all (the worker's generic 404). No fault answers it
          //   (those are 5xx, or not our JSON), and a server that cannot sync cannot keep a copy current. When next
          //   had no route yet (add146) no device had a copy, so nothing changes there.
          // The print stays (its fonts are the app's to keep, §3.1) and reads its words online; the next sync, once
          // the server has Content Sync again, makes a new copy with no new download.
          if (r.status === 404 && (j?.error === 'gone' || j?.error === 'sync_off' || j?.error === 'off' || j?.error === 'not_found')) {
            await st.remove(`words-${codes}`).catch(() => undefined)
            words[codes] = null
            clearChunks(codes)
            mark('unavailable', null)
            return 'unavailable'
          }
          throw new Error(`sync ${r.status}`)
        }
        const j = (await r.json()) as { codes?: string; pages?: Record<string, QcfWord[]>; sync_sequence?: number | null; fetched?: string }
        if (j.codes !== codes || !j.pages) throw new Error('sync shape')
        for (let n = from; n <= to; n++) {
          const ws = j.pages[String(n)]
          if (!Array.isArray(ws) || !ws.length || !ws.every(goodWord)) throw new Error(`sync page ${n}`)
        }
        seq = j.sync_sequence ?? null
        fetched = j.fetched ?? null
        if (gone()) return await drop()
        await st.put(`words-${codes}/c${c}.json`, new TextEncoder().encode(JSON.stringify(j.pages)).buffer as ArrayBuffer)
        if (gone()) return await drop()
      }
      const meta: WordsMeta = { v: 1, synced: now(), seq, fetched }
      await putJson(st, `words-${codes}/meta.json`, meta)
      if (gone()) return await drop()
      words[codes] = meta
      clearChunks(codes)
      mark('synced', meta.synced)
      return 'synced'
    } catch {
      if (gone()) return await drop()
      // A failed sync keeps the copy it had (still used offline, as their terms allow).
      mark(words[codes] ? 'synced' : was === 'unavailable' ? 'unavailable' : 'failed', words[codes]?.synced ?? null)
      return views[key].words
    }
  }
  const clearChunks = (codes: Codes) => {
    for (const k of [...chunks.keys()]) if (k.startsWith(`${codes}:`)) chunks.delete(k)
  }

  /** Syncs the words again when older than six days and online (when a downloaded print opens, and resyncAll): a ready
   *  print's, and the copy of a print that lost a file since («partial»): it is still read offline. True when the print
   *  holds the copy (due or not); never for a copy whose print is gone (resyncAll deletes that). */
  async function resyncIfDue(key: PrintKey): Promise<boolean> {
    await load()
    const m = words[CODES[key]]
    const holds = views[key].status === 'ready' || (!!m && !!saved[key])
    if (!holds || job || !d.online()) return holds
    if (m && now() - m.synced < RESYNC_MS) return true
    await syncWords(key)
    return true
  }
  /** Every print's words synced again when due (resyncIfDue), each copy once (1439 and 1422 share theirs). Reads only
   *  the prints' and the copies' small state files when nothing was ever downloaded here, and asks nothing. */
  async function resyncAll(): Promise<void> {
    if (!loaded) {
      const st = d.store()
      const files = [...KEYS.map((k) => `${k}/state.json`), ...(['v2', 'v1'] as Codes[]).map((c) => `words-${c}/meta.json`)]
      const kept = await Promise.all(files.map((f) => getJson<unknown>(st, f)))
      if (!kept.some(Boolean)) return
    }
    await load()
    // A copy left with no print of its own (its print deleted as an older build synced) goes.
    for (const c of ['v2', 'v1'] as Codes[]) {
      if (!words[c] || KEYS.some((k) => CODES[k] === c && saved[k])) continue
      await d.store().remove(`words-${c}`).catch(() => undefined)
      words[c] = null
      clearChunks(c)
      for (const k of KEYS) if (CODES[k] === c) set(k, { words: 'none', syncedAt: null })
    }
    const done = new Set<Codes>()
    for (const key of KEYS) {
      if (done.has(CODES[key])) continue
      if (await resyncIfDue(key)) done.add(CODES[key])
    }
  }

  /** The page's words from the package's synced copy, or null. */
  async function pageWords(codes: Codes, page: number): Promise<QcfWord[] | null> {
    await load()
    if (!words[codes] || page < 1 || page > PAGES) return null
    const c = Math.floor((page - 1) / SYNC_SPAN) + 1
    const k = `${codes}:${c}`
    let p = chunks.get(k)
    if (!p) {
      p = getJson<Record<string, QcfWord[]>>(d.store(), `words-${codes}/c${c}.json`)
      chunks.set(k, p)
    }
    const ws = (await p)?.[String(page)]
    return Array.isArray(ws) && ws.length ? ws : null
  }

  /** A page font from the package, checked again; null when it is not here or fails (it is then marked missing). */
  async function fontBytes(key: PrintKey, page: number): Promise<ArrayBuffer | null> {
    await load()
    const s = saved[key]
    if (!s || s.have[page - 1] !== '1') return null
    const b = await d.store().get(`${key}/p${page}.woff2`).catch(() => null)
    const ok = await checkFontBytes(key, page, b)
    if (!ok) await forget(key, page)
    return ok
  }
  /** Another file of the package (header, names font, about page), checked again; null when not here or failing. */
  async function extraBytes(key: PrintKey, path: string): Promise<ArrayBuffer | null> {
    await load()
    const s = saved[key]
    const x = extrasOf(key).find((e) => e.path === path)
    if (!s || !x || !s.extras.includes(path)) return null
    const b = await d.store().get(`${key}/${path}`).catch(() => null)
    const want = fromHex(x.sha256)
    if (b && want && sameDigest(await sha256(b), want)) return b
    s.extras = s.extras.filter((e) => e !== path)
    await save(key).catch(() => undefined)
    set(key, { status: 'partial', files: haveCount(s) })
    return null
  }
  /** A page font fetched again and checked (pages.ts, online) put back into its package: the print is whole again. */
  async function repair(key: PrintKey, page: number, bytes: ArrayBuffer) {
    const s = saved[key]
    if (!s || s.have[page - 1] === '1' || job?.key === key || !(await checkFontBytes(key, page, bytes))) return
    try {
      await d.store().put(`${key}/p${page}.woff2`, bytes)
    } catch {
      return
    }
    const h = s.have.split('')
    h[page - 1] = '1'
    s.have = h.join('')
    await save(key).catch(() => undefined)
    set(key, { status: complete(key, s) ? 'ready' : 'partial', files: haveCount(s) })
  }
  async function forget(key: PrintKey, page: number) {
    const s = saved[key]
    if (!s) return
    const h = s.have.split('')
    h[page - 1] = '0'
    s.have = h.join('')
    await save(key).catch(() => undefined)
    set(key, { status: 'partial', files: haveCount(s) })
  }

  /** Removes the package (and its words when no other kept print takes them). */
  async function remove(key: PrintKey): Promise<void> {
    await load()
    if (job?.key === key) {
      job.abort.abort()
      job = null
    }
    const st = d.store()
    await st.remove(key).catch(() => undefined)
    delete saved[key]
    const codes = CODES[key]
    const others = (Object.keys(CODES) as PrintKey[]).filter((k) => k !== key && CODES[k] === codes && saved[k])
    if (!others.length) {
      gen[codes]++
      await st.remove(`words-${codes}`).catch(() => undefined)
      words[codes] = null
      clearChunks(codes)
    }
    views[key] = { ...blank(), total: views[key].total, totalBytes: views[key].totalBytes, words: words[codes] ? 'synced' : 'none', syncedAt: words[codes]?.synced ?? null }
    emit()
  }

  return {
    load,
    download,
    cancel,
    remove,
    syncWords,
    resyncIfDue,
    resyncAll,
    pageWords,
    fontBytes,
    extraBytes,
    repair,
    view: (k: PrintKey) => views[k],
    busy: () => job?.key ?? null,
    subscribe: (f: () => void) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
  }
}
export type Packages = ReturnType<typeof createPackages>

const goodWord = (w: QcfWord) =>
  !!w && Number.isInteger(w.s) && Number.isInteger(w.a) && Number.isInteger(w.p) && Number.isInteger(w.l) && typeof w.c === 'string' && typeof w.t === 'string'

// ---- This device's packages ------------------------------------------------------------------------------------------
let device: Packages | null = null
export function packages(): Packages {
  if (!device) {
    device = createPackages({
      store: deviceBlobStore,
      fetch: (i, init) => fetch(i, init),
      online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
      appOrigin: API_BASE,
      estimate: async () => (typeof navigator !== 'undefined' && navigator.storage?.estimate ? await navigator.storage.estimate() : null),
      persist: async () => (typeof navigator !== 'undefined' && navigator.storage?.persist ? await navigator.storage.persist() : false),
    })
  }
  return device
}

export function usePackage(key: PrintKey): PkgView {
  const p = packages()
  void p.load()
  return useSyncExternalStore(p.subscribe, () => p.view(key), () => p.view(key))
}
export function useBusyPackage(): PrintKey | null {
  const p = packages()
  return useSyncExternalStore(p.subscribe, p.busy, p.busy)
}
export const isReady = (key: PrintKey) => packages().view(key).status === 'ready'

/** The Cache Storage where builds before 1.4.0 kept the regular API's page answers for six days (pages.ts then):
 *  never written now (QF's §3.1: no offline copy from regular API responses). Not «mushaf-packages», the downloads'. */
export const OLD_PAGES_CACHE = 'mushaf-pages'
/** Deletes that old copy, so nothing of it outlives their week after an update. */
export async function dropOldPageCopies(): Promise<void> {
  if (typeof caches === 'undefined') return
  await caches.delete(OLD_PAGES_CACHE).catch(() => false)
}
/** At start, when the connection returns and when the app is back on the screen (App.tsx, beside the recitations'
 *  resyncQf): the old page answers go, and each downloaded print's words are synced again when due, opened or not
 *  (QUEUE B4ب, RND-06 items 10, 11 and 13). */
export async function resyncPrints(p: Packages = packages()): Promise<void> {
  await dropOldPageCopies()
  await p.resyncAll()
}
/** Deletes a print from this device; reading it, the reader goes back to «نص المصحف بلا صفحات» (Talal, 5 Nov 2026). */
export async function deletePrint(key: PrintKey, p: Packages = packages()): Promise<void> {
  await p.remove(key)
  if (getMushafPrefs().edition === key) setEdition('text')
}

/** A size in MB, one decimal, in the interface's digits (through Intl.NumberFormat, where the polyfill of
 *  web/src/i18n/intl-polyfill.ts writes the languages the engine lacks; toLocaleString would bypass it). */
export const mb = (bytes: number, lang: string) =>
  `${new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(bytes / 1e6)} ${lang === 'ar' ? 'م.ب' : 'MB'}`
