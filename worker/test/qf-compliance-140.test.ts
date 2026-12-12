// Quran Foundation compliance for 1.4.0 (QUEUE B4ب; relay/w1/rnd/reports/RND-06.md §4, items 10, 11, 13 and 14), against
// their Developer Terms updated 2026-11-20 (relay/w1/rnd/evidence/RND-06/qf-developer-terms-2026-12-12.txt):
// - §3.1 «Content Sync is the only permitted path for obtaining and maintaining an offline copy … do not build an offline
//   copy from regular API responses», and no cache or store over a week outside it (items 10 and 11: pages.ts);
// - §3.1 «perform a next sync at least every 7 days when connectivity … permits» (item 13: packages.ts resyncAll, run
//   by App.tsx at start, when the connection returns and when the app is back on the screen);
// - §6 «Developer must promptly delete Quran Foundation Content» when access ends (item 14: our server's 404 «off»,
//   «sync_off» or «not_found» deletes the device's copy, as «gone» does).
// No font file is needed: a downloaded print is written as its saved state, which is all the sync reads.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStore, putJson, type BlobStore } from '../../web/src/quran/mushaf/blob-store'
import { createPackages, dropOldPageCopies, extrasOf, OLD_PAGES_CACHE, resyncPrints, RESYNC_MS, SYNC_SPAN, type Deps, type PrintKey } from '../../web/src/quran/mushaf/packages'
import { PAGE_MEMORY_MS, visitMemory } from '../../web/src/quran/mushaf/pages'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const DAY = 86_400_000
const CHUNKS = Math.ceil(604 / SYNC_SPAN)
const T0 = Date.parse('2026-12-12T10:00:00Z')
const word = (c: string) => ({ s: 1, a: 1, p: 1, t: 'word', c, l: 1, u: 'بِسۡمِ', q: null })

// ---- Items 10 and 11: the regular API's page answers -------------------------------------------------------------
/** Cache Storage as a browser has it, shared by the module instances of one test (a «later visit» sees what an earlier
 *  one kept, as a real device would). */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>()
  const opened: string[] = []
  const put: string[] = []
  const deleted: string[] = []
  const api = {
    async open(name: string) {
      opened.push(name)
      const m = stores.get(name) ?? new Map<string, Response>()
      stores.set(name, m)
      return {
        match: async (k: string) => m.get(String(k))?.clone(),
        put: async (k: string, r: Response) => {
          put.push(name)
          m.set(String(k), r)
        },
        delete: async (k: string) => m.delete(String(k)),
        keys: async () => [...m.keys()].map((k) => new Request(k)),
      }
    },
    async delete(name: string) {
      deleted.push(name)
      return stores.delete(name)
    },
    async has(name: string) {
      return stores.has(name)
    },
  }
  return { api, stores, opened, put, deleted }
}
type Asked = { url: string; init?: RequestInit }
function server(o: { down?: () => boolean } = {}) {
  const asked: Asked[] = []
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    asked.push({ url, init })
    if (o.down?.()) throw new TypeError('Failed to fetch')
    const m = url.match(/\/api\/qf\/page\/(\d+)(\?v=1)?$/)
    if (m) return new Response(JSON.stringify({ page: Number(m[1]), words: [word(`g${m[1]}`)], font: m[2] ? 'v1' : 'v2', source: {} }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=259200' } })
    return new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404 })
  })
  return { fetcher, asked }
}
/** pages.ts and packages.ts as a fresh launch of the app loads them (their visit's memory empty). */
async function launch() {
  vi.resetModules()
  return await import('../../web/src/quran/mushaf/pages')
}

describe('a print\'s page words from the regular API: this visit\'s memory only (RND-06 items 10 and 11)', () => {
  let caches: ReturnType<typeof fakeCaches>
  beforeEach(() => {
    caches = fakeCaches()
    vi.stubGlobal('caches', caches.api)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asked with no HTTP cache, never put in Cache Storage, held for the visit, and asked again after a day', async () => {
    const net = server()
    vi.stubGlobal('fetch', net.fetcher)
    const pages = await launch()
    expect((await pages.fetchPageWords('v2', 5, T0))?.[0].c).toBe('g5')
    expect((await pages.fetchPageWords('v2', 5, T0 + 60_000))?.[0].c).toBe('g5')
    const page5 = net.asked.filter((a) => a.url.endsWith('/api/qf/page/5'))
    expect(page5).toHaveLength(1)
    expect(page5[0].init?.cache).toBe('no-store')
    // The 1405 print's codes are their own request, also with no HTTP cache.
    expect((await pages.fetchPageWords('v1', 5, T0))?.[0].c).toBe('g5')
    expect(net.asked.find((a) => a.url.endsWith('/api/qf/page/5?v=1'))?.init?.cache).toBe('no-store')
    // A day on (an app kept suspended): forgotten, asked again.
    await pages.fetchPageWords('v2', 5, T0 + PAGE_MEMORY_MS)
    expect(net.asked.filter((a) => a.url.endsWith('/api/qf/page/5'))).toHaveLength(2)
    // Nothing of an answer went into Cache Storage, under any name: the only store opened is the downloads' own
    // («mushaf-packages», read for a synced copy), and nothing was put there.
    expect(caches.opened.filter((n) => n !== 'mushaf-packages')).toEqual([])
    expect(caches.put).toEqual([])
  })

  it('offline on a later visit: nothing from an earlier answer is used (the page shows the Complex\'s text)', async () => {
    let down = false
    const net = server({ down: () => down })
    vi.stubGlobal('fetch', net.fetcher)
    const first = await launch()
    expect(await first.fetchPageWords('v2', 50, T0)).not.toBeNull()
    down = true
    const later = await launch()
    expect(await later.fetchPageWords('v2', 50, T0 + 60_000)).toBeNull()
    // A failed answer is not held: back online, the page is asked again and comes.
    down = false
    expect((await later.fetchPageWords('v2', 50, T0 + 120_000))?.[0].c).toBe('g50')
  })

  it('a print\'s page drawn from those words is held a day at most too (drawPage and qcf.ts use visitMemory)', () => {
    const m = visitMemory<string, number>()
    m.set('v2:5', 1, T0)
    expect(m.get('v2:5', T0 + PAGE_MEMORY_MS - 1)).toBe(1)
    expect(m.get('v2:5', T0 + PAGE_MEMORY_MS)).toBeUndefined()
    expect(m.get('v2:5', T0 + 1)).toBeUndefined()
    expect(PAGE_MEMORY_MS).toBe(DAY)
    const pagesSrc = read('web/src/quran/mushaf/pages.ts')
    expect(pagesSrc).toContain('const drawn = visitMemory<string, Promise<DrawnPage>>()')
    expect(read('web/src/quran/qcf.ts')).toContain('const pages = visitMemory<number, Promise<QcfPage | null>>()')
    // No Cache Storage and no six-day keep left in pages.ts.
    expect(pagesSrc).not.toMatch(/caches\.|PAGE_KEEP_MS|x-kept/)
  })

  it('an entry never read again is gone after PAGE_MEMORY_MS too: swept by its timer (a tab left open, an app kept suspended)', () => {
    vi.useFakeTimers({ now: T0 })
    try {
      const m = visitMemory<string, number>()
      m.set('v2:5', 1)
      vi.advanceTimersByTime(60_000)
      m.set('v2:6', 2)
      expect(m.size()).toBe(2)
      // Nothing asks for either page again: a day after the first was made, the timer has swept it out alone.
      vi.advanceTimersByTime(PAGE_MEMORY_MS - 60_000 - 1)
      expect(m.size()).toBe(2)
      vi.advanceTimersByTime(1)
      expect(m.size()).toBe(1)
      // And the second a day after it was made: the memory is empty, with no timer left.
      vi.advanceTimersByTime(60_000)
      expect(m.size()).toBe(0)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('every set sweeps out what has expired, whatever its key', () => {
    const m = visitMemory<string, number>()
    m.set('v2:5', 1, T0)
    m.set('v2:7', 3, T0 + 1000)
    m.set('v2:6', 2, T0 + PAGE_MEMORY_MS)
    expect(m.size()).toBe(2)
    m.set('v2:8', 4, T0 + 1000 + PAGE_MEMORY_MS)
    expect(m.size()).toBe(2)
    expect(m.get('v2:6', T0 + 1000 + PAGE_MEMORY_MS)).toBe(2)
  })

  it('every holder of words from the regular API is a visit memory: drawn pages, qcf.ts pages, and the ayah faces (face.ts)', () => {
    const face = read('web/src/quran/mushaf-ayah/face.ts')
    expect(face).toContain('const memo = visitMemory<string, Promise<QcfFace | null>>()')
    for (const f of ['web/src/quran/mushaf/pages.ts', 'web/src/quran/qcf.ts', 'web/src/quran/mushaf-ayah/face.ts'])
      expect(read(f)).not.toMatch(/^const \w+ = new Map<[^>]*Promise<(QcfWord|DrawnPage|QcfPage|QcfFace)/m)
  })

  it('a downloaded print\'s Content Sync copy still draws with no connection, and nothing is asked', async () => {
    vi.unstubAllGlobals() // the device's store is then this process's memory (blob-store.ts deviceBlobStore)
    const net = server({ down: () => true })
    vi.stubGlobal('fetch', net.fetcher)
    vi.resetModules()
    const blob = await import('../../web/src/quran/mushaf/blob-store')
    const st = blob.deviceBlobStore()
    await blob.putJson(st, 'words-v2/meta.json', { v: 1, synced: Date.now(), seq: 1, fetched: null })
    await blob.putJson(st, 'words-v2/c1.json', { '5': [word('synced5')] })
    const pages = await import('../../web/src/quran/mushaf/pages')
    expect((await pages.fetchPageWords('v2', 5))?.[0].c).toBe('synced5')
    expect(net.asked).toEqual([])
    // A page the copy has not: offline, none (the Complex's text).
    expect(await pages.fetchPageWords('v2', 51)).toBeNull()
  })

  it('the old six-day copies of builds before 1.4.0 («mushaf-pages») are deleted at start; the downloads\' store stays', async () => {
    const old = await caches.api.open(OLD_PAGES_CACHE)
    await old.put('https://app.test/api/qf/page/5', new Response('{}'))
    const pkgs = await caches.api.open('mushaf-packages')
    await pkgs.put('https://app.test/__mushaf-packages__/v1/state.json', new Response('{}'))
    expect(OLD_PAGES_CACHE).toBe('mushaf-pages')
    await dropOldPageCopies()
    expect(caches.deleted).toEqual(['mushaf-pages'])
    expect(caches.stores.has('mushaf-pages')).toBe(false)
    expect(caches.stores.has('mushaf-packages')).toBe(true)
  })
  it('with no Cache Storage (a web view without it) the delete is a no-op', async () => {
    vi.unstubAllGlobals()
    await expect(dropOldPageCopies()).resolves.toBeUndefined()
  })
})

// ---- Items 13 and 14: a downloaded print's Content Sync copy -------------------------------------------------------
type Sync = { calls: string[]; answer?: (codes: string) => Response | 'throw' | null; down?: boolean }
function syncServer(n: Sync): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input)
    n.calls.push(url)
    if (n.down) throw new TypeError('Failed to fetch')
    const s = url.match(/\/api\/qf\/mushaf\/(v1|v2)\?from=(\d+)&to=(\d+)$/)
    if (!s) return new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })
    const a = n.answer?.(s[1])
    if (a === 'throw') throw new TypeError('Failed to fetch')
    if (a) return a
    const pages: Record<string, unknown[]> = {}
    for (let p = Number(s[2]); p <= Number(s[3]); p++) pages[String(p)] = [word(`new${p}`)]
    return new Response(JSON.stringify({ codes: s[1], resource: { group: 'mushafs', id: s[1] === 'v1' ? 2 : 1 }, sync_sequence: 9, fetched: '2026-12-12T00:00:00Z', pages }))
  }) as typeof fetch
}
/** A print downloaded whole (or, `partial`, one font since lost), as its saved state says. */
async function downloaded(store: BlobStore, key: PrintKey, o: { partial?: boolean } = {}) {
  const have = o.partial ? '0' + '1'.repeat(603) : '1'.repeat(604)
  await putJson(store, `${key}/state.json`, { v: 1, have, extras: extrasOf(key).map((x) => x.path), bytes: 1 })
}
/** Its words' copy, synced at `at`. */
async function synced(store: BlobStore, codes: 'v1' | 'v2', at: number) {
  await putJson(store, `words-${codes}/meta.json`, { v: 1, synced: at, seq: 1, fetched: null })
  for (let c = 1; c <= CHUNKS; c++) {
    const pages: Record<string, unknown[]> = {}
    for (let p = (c - 1) * SYNC_SPAN + 1; p <= Math.min(604, c * SYNC_SPAN); p++) pages[String(p)] = [word(`old${p}`)]
    await putJson(store, `words-${codes}/c${c}.json`, pages)
  }
}
function device(net: Sync, o: { store?: ReturnType<typeof memoryStore>; now?: number; online?: boolean } = {}) {
  const store = o.store ?? memoryStore()
  let t = o.now ?? T0
  const p = createPackages({ store: () => store, fetch: syncServer(net), online: () => o.online ?? !net.down, appOrigin: 'https://app.test', sleep: async () => undefined, now: () => t } satisfies Deps)
  return { p, store, at: (ms: number) => (t = ms) }
}
const wordFiles = (store: ReturnType<typeof memoryStore>, codes: string) => [...store.files.keys()].filter((k) => k.startsWith(`words-${codes}/`))

describe('a downloaded print\'s words synced again within the week, opened or not (RND-06 item 13)', () => {
  it('six days, under their seven', () => {
    expect(RESYNC_MS).toBe(6 * DAY)
    expect(RESYNC_MS).toBeLessThan(7 * DAY)
  })
  it('at start: nothing before six days; after, the whole copy anew (13 answers), without the print being opened', async () => {
    const store = memoryStore()
    await downloaded(store, 'v1')
    await synced(store, 'v1', T0)
    const early: Sync = { calls: [] }
    await device(early, { store, now: T0 + RESYNC_MS - 1 }).p.resyncAll()
    expect(early.calls).toEqual([])
    const due: Sync = { calls: [] }
    const d = device(due, { store, now: T0 + RESYNC_MS + 1 })
    await d.p.resyncAll()
    expect(due.calls.filter((u) => u.includes('/api/qf/mushaf/v1?'))).toHaveLength(CHUNKS)
    expect(d.p.view('v1')).toMatchObject({ status: 'ready', words: 'synced', syncedAt: T0 + RESYNC_MS + 1 })
    expect((await d.p.pageWords('v1', 604))?.[0].c).toBe('new604')
  })
  it('nothing downloaded: only the small state files are read, nothing is asked', async () => {
    const store = memoryStore()
    const got: string[] = []
    const spy = { ...store, get: async (k: string) => (got.push(k), store.get(k)) }
    const net: Sync = { calls: [] }
    const p = createPackages({ store: () => spy, fetch: syncServer(net), online: () => true, appOrigin: 'https://app.test', now: () => T0 })
    await p.resyncAll()
    expect(net.calls).toEqual([])
    expect(got.sort()).toEqual(['v1/state.json', 'v2/state.json', 'v4/state.json', 'words-v1/meta.json', 'words-v2/meta.json'])
  })
  it('1439 and 1422 share one copy: synced once', async () => {
    const store = memoryStore()
    await downloaded(store, 'v4')
    await downloaded(store, 'v2')
    await synced(store, 'v2', T0)
    const net: Sync = { calls: [] }
    const d = device(net, { store, now: T0 + 8 * DAY })
    await d.p.resyncAll()
    expect(net.calls).toHaveLength(CHUNKS)
    expect(d.p.view('v4').words).toBe('synced')
    expect(d.p.view('v2').words).toBe('synced')
  })
  it('a copy whose print lost a font since («partial»), still read offline, is synced too', async () => {
    const store = memoryStore()
    await downloaded(store, 'v1', { partial: true })
    await synced(store, 'v1', T0)
    const net: Sync = { calls: [] }
    const d = device(net, { store, now: T0 + 7 * DAY })
    await d.p.resyncAll()
    expect(d.p.view('v1').status).toBe('partial')
    expect(net.calls).toHaveLength(CHUNKS)
    expect((await d.p.pageWords('v1', 1))?.[0].c).toBe('new1')
  })
  it('offline past the week: nothing asked, the copy kept and still read (their «may continue using»)', async () => {
    const store = memoryStore()
    await downloaded(store, 'v1')
    await synced(store, 'v1', T0)
    const net: Sync = { calls: [], down: true }
    const d = device(net, { store, now: T0 + 30 * DAY })
    await d.p.resyncAll()
    expect(net.calls).toEqual([])
    expect((await d.p.pageWords('v1', 50))?.[0].c).toBe('old50')
  })
  it('one sync of a copy at a time: a print opened while the start\'s resync runs waits for it', async () => {
    const store = memoryStore()
    await downloaded(store, 'v1')
    await synced(store, 'v1', T0)
    const net: Sync = { calls: [] }
    const d = device(net, { store, now: T0 + 7 * DAY })
    await Promise.all([d.p.resyncAll(), d.p.resyncIfDue('v1'), d.p.syncWords('v1')])
    expect(net.calls).toHaveLength(CHUNKS)
  })
  it('a print deleted while its copy syncs: the sync writes nothing more and takes out what it wrote; no copy outlives its print', async () => {
    const store = memoryStore()
    await downloaded(store, 'v1')
    await synced(store, 'v1', T0)
    const net: Sync = { calls: [] }
    const base = syncServer(net)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    // The fifth answer waits until the print is deleted (four chunks already written anew by then).
    let asked = 0
    const fetcher = (async (input: RequestInfo | URL) => {
      if (++asked === 5) await gate
      return base(input)
    }) as typeof fetch
    const p = createPackages({ store: () => store, fetch: fetcher, online: () => true, appOrigin: 'https://app.test', sleep: async () => undefined, now: () => T0 + 7 * DAY } satisfies Deps)
    const sync = p.resyncAll()
    await vi.waitFor(() => expect(asked).toBe(5))
    expect(p.view('v1').words).toBe('syncing')
    await p.remove('v1')
    release()
    await sync
    expect(net.calls).toHaveLength(5)
    expect(wordFiles(store, 'v1')).toEqual([])
    expect(p.view('v1')).toMatchObject({ status: 'none', words: 'none' })
    expect(await p.pageWords('v1', 1)).toBeNull()
  })
  it('a copy left with no print of its own goes at the next resync, and nothing is asked for it', async () => {
    const store = memoryStore()
    await synced(store, 'v2', T0)
    const net: Sync = { calls: [] }
    const d = device(net, { store, now: T0 + 8 * DAY })
    await d.p.resyncAll()
    expect(net.calls).toEqual([])
    expect(wordFiles(store, 'v2')).toEqual([])
    expect(d.p.view('v2').words).toBe('none')
    expect(d.p.view('v4').words).toBe('none')
    expect(await d.p.resyncIfDue('v2')).toBe(false)
  })
  it('resyncPrints (App.tsx\'s call): the old page answers go first, then every print\'s resync', async () => {
    const order: string[] = []
    vi.stubGlobal('caches', { delete: async (name: string) => (order.push(`delete ${name}`), true) })
    const resyncAll = vi.fn(async () => void order.push('resyncAll'))
    await resyncPrints({ resyncAll } as unknown as Parameters<typeof resyncPrints>[0])
    vi.unstubAllGlobals()
    expect(order).toEqual(['delete mushaf-pages', 'resyncAll'])
  })
  it('App.tsx runs it at start, when the connection returns, and when the app is back on the screen', () => {
    const app = read('web/src/App.tsx')
    expect(app).toContain("void import('./quran/mushaf/packages').then((m) => m.resyncPrints()).catch(() => undefined)")
    expect(app).toContain("window.addEventListener('online', run)")
    expect(app).toContain("document.addEventListener('visibilitychange', back)")
    expect(app).toContain("const back = () => document.visibilityState === 'visible' && run()")
    // The recitations' resync is in the same run, as before.
    expect(app).toContain("void import('./quran/downloads').then((m) => m.resyncQf()).catch(() => undefined)")
  })
})

describe('our server\'s «off», «sync_off» or «not_found» deletes the device\'s copy, as «gone» does (RND-06 item 14)', () => {
  for (const error of ['off', 'sync_off', 'not_found', 'gone'])
    it(`404 «${error}»: the words go; the print stays, read online; a later sync makes a new copy with no download`, async () => {
      const store = memoryStore()
      await downloaded(store, 'v1')
      await synced(store, 'v1', T0)
      const net: Sync = { calls: [], answer: () => new Response(JSON.stringify({ ok: false, error }), { status: 404 }) }
      const d = device(net, { store, now: T0 + 7 * DAY })
      await d.p.resyncAll()
      expect(net.calls).toHaveLength(1)
      expect(wordFiles(store, 'v1')).toEqual([])
      expect(store.files.has('v1/state.json')).toBe(true)
      expect(d.p.view('v1')).toMatchObject({ status: 'ready', words: 'unavailable', syncedAt: null })
      expect(await d.p.pageWords('v1', 50)).toBeNull()
      // After a relaunch the copy is still gone.
      const again = device({ calls: [], down: true }, { store, now: T0 + 7 * DAY })
      await again.p.load()
      expect(again.p.view('v1').words).toBe('none')
      expect(await again.p.pageWords('v1', 50)).toBeNull()
      // Content Sync back on our server: the next resync (a ready print with no copy is always due) makes a new one.
      net.answer = undefined
      await d.p.resyncIfDue('v1')
      expect(d.p.view('v1').words).toBe('synced')
      expect((await d.p.pageWords('v1', 50))?.[0].c).toBe('new50')
    })
  it('the 1439 and 1422 copy goes for both prints', async () => {
    const store = memoryStore()
    await downloaded(store, 'v4')
    await downloaded(store, 'v2')
    await synced(store, 'v2', T0)
    const net: Sync = { calls: [], answer: () => new Response(JSON.stringify({ ok: false, error: 'sync_off' }), { status: 404 }) }
    const d = device(net, { store, now: T0 + 7 * DAY })
    await d.p.resyncAll()
    expect(wordFiles(store, 'v2')).toEqual([])
    expect(d.p.view('v4').words).toBe('unavailable')
    expect(d.p.view('v2').words).toBe('unavailable')
  })
  it('a print downloaded while our server has no Content Sync: «unavailable», nothing kept', async () => {
    const store = memoryStore()
    await downloaded(store, 'v1')
    const net: Sync = { calls: [], answer: () => new Response(JSON.stringify({ ok: false, error: 'sync_off' }), { status: 404 }) }
    const d = device(net, { store })
    await d.p.resyncAll()
    expect(d.p.view('v1')).toMatchObject({ status: 'ready', words: 'unavailable' })
    expect(wordFiles(store, 'v1')).toEqual([])
  })
  for (const [name, answer] of [
    ['a 503 «unavailable» (QF does not answer our server)', () => new Response(JSON.stringify({ ok: false, error: 'unavailable' }), { status: 503 })],
    ['a 503 «not_configured» (the keys missing: a fault, not «off»)', () => new Response(JSON.stringify({ ok: false, error: 'not_configured' }), { status: 503 })],
    ['a 500', () => new Response('', { status: 500 })],
    ['a 404 that is not our server\'s answer', () => new Response('<html>Not Found</html>', { status: 404, headers: { 'content-type': 'text/html' } })],
    ['no answer at all', () => 'throw' as const],
  ] as const)
    it(`${name}: a failed sync, the copy kept and still read`, async () => {
      const store = memoryStore()
      await downloaded(store, 'v1')
      await synced(store, 'v1', T0)
      const d = device({ calls: [], answer }, { store, now: T0 + 7 * DAY })
      await d.p.resyncAll()
      expect(wordFiles(store, 'v1')).toHaveLength(CHUNKS + 1)
      expect(d.p.view('v1')).toMatchObject({ words: 'synced', syncedAt: T0 })
      expect((await d.p.pageWords('v1', 50))?.[0].c).toBe('old50')
    })
  it('the reciters\' downloads already go on any 404 of ours (downloads.ts, the model followed here)', () => {
    expect(read('web/src/quran/downloads.ts')).toContain("if (r.status === 404) return 'gone'")
    expect(read('web/src/quran/mushaf/packages.ts')).toContain("j?.error === 'gone' || j?.error === 'sync_off' || j?.error === 'off' || j?.error === 'not_found'")
  })
})
