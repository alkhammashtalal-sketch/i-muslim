// Quran Foundation compliance for 1.4.0 (QUEUE B4ب; relay/w1/rnd/reports/RND-06.md §4, items 10 and 11), against their
// Developer Terms updated 2026-11-20 (relay/w1/rnd/evidence/RND-06/qf-developer-terms-2026-12-12.txt): §3.1 «Content
// Sync is the only permitted path for obtaining and maintaining an offline copy … do not build an offline copy from
// regular API responses», and no cache or store over a week outside it (pages.ts).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dropOldPageCopies, OLD_PAGES_CACHE } from '../../web/src/quran/mushaf/packages'
import { PAGE_MEMORY_MS, visitMemory } from '../../web/src/quran/mushaf/pages'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const DAY = 86_400_000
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
