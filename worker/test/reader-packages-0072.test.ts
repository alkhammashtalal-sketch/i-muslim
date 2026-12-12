// The three prints as optional packages (Talal, 5 Nov 2026, relay/w1/0072-talal-final-1.2.md «القارئ ١ الحجم»):
// the worker's Content Sync route for the page words, and the app's package manager (web/src/quran/mushaf/packages.ts):
// a whole download, the integrity failure, a partial download and its resume, a stop, the delete, the room check and a
// full device, no connection, the words' sync and resync, and a kept file damaged after the download. QF is mocked
// from their documented shapes (no keys here); the fonts are the real files of web/public/qcf when present (outside
// git), byte for byte the CDN's, so the app's own manifest is what checks them.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/index'
import { resetToken } from '../src/qf'
import { handleQfExtras, MUSHAF_SYNC_SPAN, pagesOfSnapshot, SYNC_PARSE, syncWord, type ExtrasConfig } from '../src/qf-extras'
import config from '../src/config/qf-extras.json'
import { memoryStore } from '../../web/src/quran/mushaf/blob-store'
import { createPackages, deletePrint, extrasOf, isQuotaError, RESYNC_MS, type Deps } from '../../web/src/quran/mushaf/packages'
import { cdnFontUrl, CDN_NAMES } from '../../web/src/quran/mushaf/cdn'
import { getMushafPrefs, setEdition } from '../../web/src/quran/mushaf/editions'
import extras from '../../web/src/quran/mushaf/font-sha256/extras.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const KEYS = { QF_CLIENT_ID: 'id-test', QF_CLIENT_SECRET: 'secret-test', QF_EXTRAS: 'on' }
const SYNC = { ...KEYS, QF_SYNC: 'on' } as Env
const CFG = config as ExtrasConfig

/** A «mushafs» snapshot: `per` positioned words on each of the 604 pages, in the fields their guides name. */
function snapshot(codes: 'v1' | 'v2', o: { pages?: number; per?: number; shape?: 'odd' } = {}) {
  const records: Record<string, unknown>[] = []
  let id = 1
  for (let page = 1; page <= (o.pages ?? 604); page++)
    for (let i = 1; i <= (o.per ?? 2); i++)
      records.push(
        o.shape === 'odd'
          ? { record_type: 'mushaf_word', id: id++, pg: page, ln: 1, glyph: 'x' }
          : { record_type: 'mushaf_word', id: id++, word_id: id, page_number: page, line_number: i, position: i, char_type_name: i === 2 ? 'end' : 'word', verse_key: `${Math.min(114, page)}:1`, [`code_${codes}`]: `ﱁ${page}`, text: i === 2 ? '١' : 'بِسۡمِ' },
      )
  return { sync_sequence: 4242, records }
}
function fakeQf(snap: unknown, status = 200) {
  const calls: string[] = []
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }))
    if (/\/resources\/snapshots\/mushafs\/\d+$/.test(url)) return status === 200 ? new Response(JSON.stringify(snap)) : new Response('{}', { status })
    return new Response('{}', { status: 404 })
  })
  return { fetcher: fetcher as unknown as typeof fetch, calls }
}
const get = (p: string, env: Env, f: typeof fetch) => handleQfExtras(new Request(`https://w.test${p}`), env, new URL(`https://w.test${p}`), f, CFG)

describe('the worker: a print\'s page words by Content Sync (GET /api/qf/mushaf/:codes)', () => {
  beforeEach(() => {
    resetToken()
    ;(globalThis as { caches?: unknown }).caches = undefined
  })
  it('the words\' text from Content Sync\'s text mushafs (4 «Uthmani Hafs» → u, 5 «KFGQPC HAFS» → q) by ayah and position; under another name, none', async () => {
    // As next sends them (6 Nov 2026): glyph rows with the code in `text` and no text of their own; the text mushafs'
    // rows with the word's letters in `text`, keyed by verse_id (1–6236) and position_in_verse.
    const glyphs = { sync_sequence: 7, records: [] as Record<string, unknown>[] }
    for (let page = 1; page <= 604; page++) glyphs.records.push({ record_type: 'mushaf_word', mushaf_id: 1, verse_id: 6230 + (page % 7), text: '\uFC41', char_type_name: 'word', page_number: page, line_number: 1, position_in_verse: 1 })
    const textOf = (name: string, t: string) => ({ records: [{ record_type: 'mushaf', name }, ...Array.from({ length: 7 }, (_, i) => ({ record_type: 'mushaf_word', verse_id: 6230 + i, position_in_verse: 1, text: `${t}${i}` }))] })
    for (const [u4, q5, wantU, wantQ] of [['Uthmani Hafs', 'KFGQPC HAFS', 'u', 'q'], ['Uthmani Hafs', 'Something else', 'u', null]] as const) {
      resetToken()
      const calls: string[] = []
      const fetcher = (async (input: RequestInfo | URL) => {
        const url = String(input)
        calls.push(url)
        if (url.endsWith('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }))
        if (url.endsWith('/snapshots/mushafs/1')) return new Response(JSON.stringify(glyphs))
        if (url.endsWith('/snapshots/mushafs/4')) return new Response(JSON.stringify(textOf(u4, 'u')))
        if (url.endsWith('/snapshots/mushafs/5')) return new Response(JSON.stringify(textOf(q5, 'q')))
        return new Response('{}', { status: 404 })
      }) as typeof fetch
      const r = await get('/api/qf/mushaf/v2?from=1&to=7', SYNC, fetcher)
      const j = (await r.json()) as { pages: Record<string, { s: number; a: number; u: string | null; q: string | null }[]> }
      // page 1: verse 6231 = 114:... ; each page's one word takes its own ayah's text
      for (let page = 1; page <= 7; page++) {
        const w = j.pages[String(page)][0]
        const i = (6230 + (page % 7)) - 6230
        expect(w.u).toBe(wantU ? `u${i}` : null)
        expect(w.q).toBe(wantQ ? `q${i}` : null)
      }
    }
  })
  it('off without QF_SYNC: 404 sync_off, nothing asked of QF', async () => {
    const q = fakeQf(snapshot('v2'))
    const r = (await get('/api/qf/mushaf/v2?from=1&to=50', { ...KEYS } as Env, q.fetcher))!
    expect(r.status).toBe(404)
    expect(await r.json()).toEqual({ ok: false, error: 'sync_off' })
    expect(q.calls).toEqual([])
  })
  it('a range of at most 50 pages inside 1–604', async () => {
    const q = fakeQf(snapshot('v2'))
    for (const bad of ['from=0&to=10', 'from=1&to=51', 'from=600&to=605', 'from=9&to=3', 'from=a&to=b', ''])
      expect((await get(`/api/qf/mushaf/v2?${bad}`, SYNC, q.fetcher))!.status, bad).toBe(400)
    expect(MUSHAF_SYNC_SPAN).toBe(50)
    expect((await get('/api/qf/mushaf/v3?from=1&to=2', SYNC, q.fetcher))!.status).toBe(404)
  })
  it('V2 (1439, 1422): the snapshot of Mushaf 1, grouped by page, in reading order, with its sync sequence', async () => {
    const q = fakeQf(snapshot('v2'))
    const r = (await get('/api/qf/mushaf/v2?from=601&to=604', SYNC, q.fetcher))!
    expect(r.status).toBe(200)
    const j = (await r.json()) as { codes: string; resource: unknown; sync_sequence: number; pages: Record<string, unknown[]> }
    expect(j.codes).toBe('v2')
    expect(j.resource).toEqual({ group: 'mushafs', id: 1 })
    expect(j.sync_sequence).toBe(4242)
    expect(Object.keys(j.pages)).toEqual(['601', '602', '603', '604'])
    expect(j.pages['604']).toEqual([
      { s: 114, a: 1, p: 1, t: 'word', c: 'ﱁ604', l: 1, u: 'بِسۡمِ', q: null },
      { s: 114, a: 1, p: 2, t: 'end', c: 'ﱁ604', l: 2, u: '١', q: null },
    ])
    // the glyph snapshot, then Content Sync's two text mushafs for the words' text (add150 §1: «Uthmani Hafs», «KFGQPC HAFS»)
    expect(q.calls.filter((c) => c.includes('/snapshots/'))).toEqual([expect.stringMatching(/\/resources\/snapshots\/mushafs\/1$/), expect.stringMatching(/\/mushafs\/4$/), expect.stringMatching(/\/mushafs\/5$/)])
  })
  it('V1 (1405): Mushaf 2 and its code_v1', async () => {
    const q = fakeQf(snapshot('v1'))
    const j = (await (await get('/api/qf/mushaf/v1?from=1&to=1', SYNC, q.fetcher))!.json()) as { resource: unknown; pages: Record<string, { c: string }[]> }
    expect(j.resource).toEqual({ group: 'mushafs', id: 2 })
    expect(j.pages['1'][0].c).toBe('ﱁ1')
    expect(q.calls.some((c) => /\/snapshots\/mushafs\/2$/.test(c))).toBe(true)
  })
  it('rows it cannot read: 503 with the field names they had (names only, no content), never a partial copy', async () => {
    const q = fakeQf(snapshot('v2', { shape: 'odd' }))
    const r = (await get('/api/qf/mushaf/v2?from=1&to=50', SYNC, q.fetcher))!
    expect(r.status).toBe(503)
    const j = (await r.json()) as { error: string; pages: number; keys: string[]; types: Record<string, number> }
    expect(j.error).toBe('shape')
    expect(j.pages).toBe(0)
    expect(j.keys).toEqual(['record_type', 'id', 'pg', 'ln', 'glyph'])
    expect(j.types).toEqual({ mushaf_word: 1208 })
    expect(JSON.stringify(j)).not.toContain('"x"')
    // A snapshot missing pages is refused too.
    const short = (await get('/api/qf/mushaf/v2?from=1&to=50', SYNC, fakeQf(snapshot('v2', { pages: 603 })).fetcher))!
    expect(short.status).toBe(503)
  })
  it('a resource no longer public: 404 gone (the app removes its copy)', async () => {
    const r = (await get('/api/qf/mushaf/v2?from=1&to=50', SYNC, fakeQf(null, 404).fetcher))!
    expect(r.status).toBe(404)
    expect(await r.json()).toEqual({ ok: false, error: 'gone' })
  })
  it('one snapshot for the thirteen answers: the processed copy is kept at the edge under one key', async () => {
    const store = new Map<string, Response>()
    ;(globalThis as { caches?: unknown }).caches = { default: { match: async (k: Request) => store.get(k.url)?.clone(), put: async (k: Request, r: Response) => void store.set(k.url, r) } }
    const q = fakeQf(snapshot('v2'))
    for (let from = 1; from <= 604; from += 50) expect((await get(`/api/qf/mushaf/v2?from=${from}&to=${Math.min(604, from + 49)}`, SYNC, q.fetcher))!.status).toBe(200)
    expect(q.calls.filter((c) => c.includes('/snapshots/')).length).toBe(3) // one of each, for the thirteen answers
    expect([...store.keys()]).toEqual([`https://w.test/api/qf/mushaf/v2/whole?parse=${SYNC_PARSE}`])
  })
  it('the reading of a row: other record types and rows without a page, line or code are left out', () => {
    expect(syncWord({ record_type: 'mushaf', id: 1, page_number: 1 }, 'v2')).toBeNull()
    expect(syncWord({ record_type: 'mushaf_word', page_number: 1, line_number: 1, position: 1, verse_key: '1:1' }, 'v2')).toBeNull()
    expect(syncWord({ record_type: 'mushaf_word', page_number: 605, line_number: 1, position: 1, verse_key: '1:1', code_v2: 'x' }, 'v2')).toBeNull()
    expect(syncWord({ record_type: 'mushaf_word', page_number: 2, line_number: 3, position: 4, chapter_id: 2, verse_number: 5, code_v2: 'x', text_uthmani: 'ﺍ', text_qpc_hafs: 'ب' }, 'v2')).toEqual({ page: 2, s: 2, a: 5, p: 4, t: 'word', c: 'x', l: 3, u: 'ﺍ', q: 'ب' })
    const pages = pagesOfSnapshot([
      { page_number: 3, line_number: 1, position: 2, verse_key: '2:7', code_v2: 'b' },
      { page_number: 3, line_number: 1, position: 1, verse_key: '2:7', code_v2: 'a' },
      { page_number: 3, line_number: 1, position: 9, verse_key: '2:6', code_v2: 'z' },
    ], 'v2')
    expect(pages['3'].map((w) => w.c)).toEqual(['z', 'a', 'b'])
  })
  it('the route is listed in the file\'s header and the app reaches it through api()', () => {
    expect(read('worker/src/qf-extras.ts')).toContain('GET /api/qf/mushaf/:codes?from=&to=')
    expect(read('web/src/quran/mushaf/packages.ts')).toContain('api(`/api/qf/mushaf/${codes}?from=${from}&to=${to}`)')
  })
})

// ---- The app's package manager ---------------------------------------------------------------------------------------
const QCF = path.join(ROOT, 'web/public/qcf')
const HAVE = fs.existsSync(path.join(QCF, 'v1/p604.woff2')) && fs.existsSync(path.join(QCF, 'surah-names-v1.woff2'))
const buf = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
const fontFile = (v: string, p: number) => fs.readFileSync(path.join(QCF, v, `p${p}.woff2`))

type Net = { calls: string[]; broken?: (url: string) => Response | 'throw' | null; down?: boolean }
/** The CDN (from the local copies) and our server's sync route, as the app would see them. */
function network(n: Net): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input)
    n.calls.push(url)
    if (n.down) throw new TypeError('Failed to fetch')
    const b = n.broken?.(url)
    if (b === 'throw') throw new TypeError('Failed to fetch')
    if (b) return b
    const m = url.match(/\/hafs\/(v1|v2)\/woff2\/p(\d+)\.woff2$/) ?? url.match(/\/hafs\/(v4)\/colrv1\/woff2\/p(\d+)\.woff2$/)
    if (m) return new Response(fontFile(m[1], Number(m[2])), { headers: { 'content-type': 'font/woff2' } })
    if (url === CDN_NAMES) return new Response(fs.readFileSync(path.join(QCF, 'surah-names-v1.woff2')), { headers: { 'content-type': 'font/woff2' } })
    const s = url.match(/\/api\/qf\/mushaf\/(v1|v2)\?from=(\d+)&to=(\d+)$/)
    if (s) {
      const pages: Record<string, unknown[]> = {}
      for (let p = Number(s[2]); p <= Number(s[3]); p++) pages[String(p)] = [{ s: 1, a: 1, p: 1, t: 'word', c: `c${p}`, l: 1, u: 'بِسۡمِ', q: null }]
      return new Response(JSON.stringify({ codes: s[1], resource: { group: 'mushafs', id: 2 }, sync_sequence: 7, fetched: '2026-11-05T00:00:00Z', pages }))
    }
    return new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })
  }) as typeof fetch
}
function manager({ store: given, net, ...o }: Omit<Partial<Deps>, 'store'> & { net: Net; store?: ReturnType<typeof memoryStore> }) {
  const store = given ?? memoryStore()
  let t = Date.parse('2026-11-05T10:00:00Z')
  const p = createPackages({
    store: () => store,
    fetch: network(net),
    online: o.online ?? (() => !net.down),
    appOrigin: 'https://app.test',
    sleep: async () => undefined,
    now: () => t,
    ...o,
  })
  return { p, store, tick: (ms: number) => (t += ms) }
}

describe.skipIf(!HAVE)('the app\'s package manager (packages.ts), on the 1405 print\'s real fonts', () => {
  it('a whole download: 604 fonts and the names font, each checked, then the words by Content Sync; ready', async () => {
    const net: Net = { calls: [] }
    const { p, store } = manager({ net })
    await p.load()
    expect(p.view('v1')).toMatchObject({ status: 'none', files: 0, total: 605, totalBytes: 47949744 + 88560 })
    await p.download('v1')
    expect(p.view('v1')).toMatchObject({ status: 'ready', files: 605, bytes: 47949744 + 88560, error: null, words: 'synced' })
    expect(net.calls.filter((u) => u.startsWith('https://verses.quran.foundation/')).length).toBe(605)
    // The fonts from QF's documented CDN, never from our server; the words from our server, never from QF.
    expect(net.calls).toContain(cdnFontUrl('v1', 1))
    expect(net.calls.filter((u) => u.includes('/api/qf/mushaf/v1')).length).toBe(13)
    expect(net.calls.some((u) => u.includes('/api/qf/page/'))).toBe(false)
    expect(store.files.size).toBe(605 + 1 + 13 + 1) // fonts, names, state, word chunks, words meta
    expect(Buffer.from(await p.fontBytes('v1', 300) as ArrayBuffer).equals(fontFile('v1', 300))).toBe(true)
    expect((await p.pageWords('v1', 604))?.[0].c).toBe('c604')
    expect(await p.pageWords('v2', 1)).toBeNull()
  }, 60_000)
  it('a file that does not match its fingerprint: nothing of it is kept, and the download stops as failed', async () => {
    const net: Net = { calls: [], broken: (u) => (u === cdnFontUrl('v1', 77) ? new Response(fontFile('v1', 78)) : null) }
    const { p, store } = manager({ net })
    await p.download('v1')
    expect(p.view('v1')).toMatchObject({ status: 'failed', error: 'integrity' })
    expect(store.files.has('v1/p77.woff2')).toBe(false)
    expect(net.calls.some((u) => u.includes('/api/qf/mushaf/'))).toBe(false)
    // Another print's font, or a truncated one: the same.
    const { p: p2 } = manager({ net: { calls: [], broken: (u) => (u === cdnFontUrl('v1', 5) ? new Response(fontFile('v1', 5).subarray(0, 1000)) : null) } })
    await p2.download('v1')
    expect(p2.view('v1').error).toBe('integrity')
  }, 60_000)
  it('the server answers without the files (404, or its own page): «unavailable», not «network»; a 500 stays «network»', async () => {
    // next before its /mushaf files are deployed answers with the app's page: «انقطع الاتصال» misnamed it (morning-1.2 §6 item 2).
    for (const [answer, want] of [
      [() => new Response('', { status: 404 }), 'unavailable'],
      [() => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } }), 'unavailable'],
      [() => new Response('', { status: 500 }), 'network'],
    ] as const) {
      const net: Net = { calls: [], broken: (u) => (/\/p(4\d\d)\.woff2$/.test(u) ? answer() : null) }
      const { p } = manager({ net })
      await p.download('v1')
      expect(p.view('v1')).toMatchObject({ status: 'failed', error: want })
    }
  }, 60_000)
  it('a partial download (the connection drops): what came is kept, a later press fetches only the rest', async () => {
    let fail = true
    const net: Net = { calls: [], broken: (u) => (fail && /\/p(4\d\d)\.woff2$/.test(u) ? 'throw' : null) }
    const { p, store } = manager({ net })
    await p.download('v1')
    const v = p.view('v1')
    expect(v).toMatchObject({ status: 'failed', error: 'network' })
    expect(v.files).toBeGreaterThan(300)
    expect(v.files).toBeLessThan(605)
    const kept = [...store.files.keys()].filter((k) => k.endsWith('.woff2')).length
    // Each failing file was tried three times (two retries) before the stop.
    expect(net.calls.filter((u) => /\/p4\d\d\.woff2$/.test(u)).length).toBeGreaterThanOrEqual(3)
    // After a relaunch the state is read back from the device.
    const again = manager({ net: { calls: [] }, store })
    await again.p.load()
    expect(again.p.view('v1')).toMatchObject({ status: 'partial', files: kept })
    fail = false
    const n2: Net = { calls: [] }
    const resumed = manager({ net: n2, store })
    await resumed.p.download('v1')
    expect(resumed.p.view('v1').status).toBe('ready')
    expect(n2.calls.filter((u) => u.startsWith('https://verses.quran.foundation/')).length).toBe(605 - kept)
  }, 60_000)
  it('stop: the download ends as partial, nothing lost', async () => {
    const { p } = manager({ net: { calls: [] } })
    const run = p.download('v1')
    await new Promise((r) => setTimeout(r, 30))
    p.cancel()
    await run
    expect(p.view('v1').status).toBe('partial')
    expect(p.view('v1').error).toBeNull()
  }, 60_000)
  it('no connection: nothing is asked, and it says so', async () => {
    const net: Net = { calls: [], down: true }
    const { p } = manager({ net })
    await p.download('v1')
    expect(p.view('v1')).toMatchObject({ status: 'none', error: 'offline' })
    expect(net.calls).toEqual([])
  })
  it('no room: checked before anything downloads; and a full device mid-way stops as quota', async () => {
    const net: Net = { calls: [] }
    const { p } = manager({ net, estimate: async () => ({ quota: 60e6, usage: 30e6 }) })
    await p.download('v1')
    expect(p.view('v1')).toMatchObject({ status: 'failed', error: 'quota' })
    expect(net.calls).toEqual([])
    const store = memoryStore()
    let n = 0
    const full = { ...store, put: async (k: string, b: ArrayBuffer) => (++n > 40 ? Promise.reject(new DOMException('full', 'QuotaExceededError')) : store.put(k, b)) }
    const { p: p2 } = manager({ net: { calls: [] }, store: full as ReturnType<typeof memoryStore> })
    await p2.download('v1')
    expect(p2.view('v1')).toMatchObject({ status: 'failed', error: 'quota' })
    expect(isQuotaError(new Error('ENOSPC: no space left on device'))).toBe(true)
    expect(isQuotaError(new Error('Failed to fetch'))).toBe(false)
  }, 60_000)
  it('delete: the files and the words go, and a print being read goes back to «نص المصحف بلا صفحات»', async () => {
    const { p, store } = manager({ net: { calls: [] } })
    await p.download('v1')
    setEdition('v1')
    await deletePrint('v1', p)
    expect(store.files.size).toBe(0)
    expect(p.view('v1')).toMatchObject({ status: 'none', files: 0, words: 'none' })
    expect(getMushafPrefs().edition).toBe('text')
    expect(await p.fontBytes('v1', 1)).toBeNull()
  }, 60_000)
  it('a kept file damaged after the download: not used, and the print is no longer whole', async () => {
    const { p, store } = manager({ net: { calls: [] } })
    await p.download('v1')
    store.files.set('v1/p10.woff2', buf(fontFile('v1', 11)))
    expect(await p.fontBytes('v1', 10)).toBeNull()
    expect(p.view('v1')).toMatchObject({ status: 'partial', files: 604 })
  }, 60_000)
  it('the words: «unavailable» while the server has no Content Sync (the print stays readable online); synced again after six days', async () => {
    const net: Net = { calls: [], broken: (u) => (u.includes('/api/qf/mushaf/') ? new Response(JSON.stringify({ ok: false, error: 'sync_off' }), { status: 404 }) : null) }
    const { p, store, tick } = manager({ net })
    await p.download('v1')
    expect(p.view('v1')).toMatchObject({ status: 'ready', words: 'unavailable' })
    expect(await p.pageWords('v1', 1)).toBeNull()
    // Content Sync on: the next resync fills the copy; a sync within six days asks nothing.
    const n2: Net = { calls: [] }
    const on = manager({ net: n2, store })
    await on.p.resyncIfDue('v1')
    expect(on.p.view('v1').words).toBe('synced')
    const asked = n2.calls.length
    await on.p.resyncIfDue('v1')
    expect(n2.calls.length).toBe(asked)
    void tick
    on.tick(RESYNC_MS + 1)
    await on.p.resyncIfDue('v1')
    expect(n2.calls.length).toBe(asked + 13)
    // Offline past the week: the synced copy is still used (their terms), nothing asked.
    const off = manager({ net: { calls: [], down: true }, store })
    off.tick(30 * 86_400_000)
    await off.p.resyncIfDue('v1')
    expect((await off.p.pageWords('v1', 50))?.[0].c).toBe('c50')
  }, 60_000)
  it('a server without the Content Sync route at all (its generic 404 «not_found», as next was at add146): «unavailable», not «failed»; a copy already here goes (qf-compliance-140.test.ts)', async () => {
    const net: Net = { calls: [], broken: (u) => (u.includes('/api/qf/mushaf/') ? new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404 }) : null) }
    const { p } = manager({ net })
    await p.download('v1')
    expect(p.view('v1')).toMatchObject({ status: 'ready', words: 'unavailable' })
  }, 60_000)
})

describe('the packages\' files and their sources', () => {
  it('the extras manifest: full SHA-256 and bytes; 1439 carries the Complex\'s header and its «عن المصحف» pages, 1422/1405 the names font', () => {
    const all = [extras.names, ...extras.nashr, ...extras.aboutHafs.pages]
    for (const x of all) {
      expect(x.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(x.bytes).toBeGreaterThan(0)
      const local = path.join(ROOT, 'web/public', x.path)
      if (fs.existsSync(local)) expect(crypto.createHash('sha256').update(fs.readFileSync(local)).digest('hex')).toBe(x.sha256)
    }
    expect(extrasOf('v4').map((x) => x.path)).toEqual(['mushaf/nashr/hafs-souraframe.png', 'mushaf/nashr/QCF4_QBSML.ttf', ...extras.aboutHafs.pages.map((p) => p.path)])
    expect(extrasOf('v2')).toEqual([extras.names])
    expect(extrasOf('v1')).toEqual([extras.names])
  })
  it('the manifests carry each print\'s size: 1439 50.9 MB, 1422 97.7 MB, 1405 47.9 MB of fonts', () => {
    expect(JSON.parse(read('web/src/quran/mushaf/font-sha256/v4.json')).bytes).toBe(50877992)
    expect(JSON.parse(read('web/src/quran/mushaf/font-sha256/v2.json')).bytes).toBe(97748636)
    expect(JSON.parse(read('web/src/quran/mushaf/font-sha256/v1.json')).bytes).toBe(47949744)
  })
  it('the fonts from QF\'s documented CDN URLs; the CSP\'s connect-src has that one origin, font-src stays \'self\'', () => {
    expect(cdnFontUrl('v4', 50)).toBe('https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p50.woff2')
    expect(cdnFontUrl('v2', 1)).toBe('https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p1.woff2')
    expect(cdnFontUrl('v1', 604)).toBe('https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/p604.woff2')
    expect(CDN_NAMES).toBe('https://verses.quran.foundation/fonts/quran/surah-names/v1/sura_names.woff2')
    const h = read('web/public/_headers')
    expect(h).toContain("connect-src 'self' https://cdn.mp3quran.net https://download.quranicaudio.com https://verses.quran.foundation https://api.open-meteo.com https://air-quality-api.open-meteo.com;")
    expect(h).toContain("font-src 'self';")
    expect(h).toMatch(/\/mushaf\/\*\n {2}Access-Control-Allow-Origin: \*/)
  })
  it('on the phones the files live in Library/NoCloud (iOS) and the files folder that the backup rules leave out (Android); no native change', () => {
    const src = read('web/src/quran/mushaf/blob-store.ts')
    expect(src).toContain("const ROOT = 'muslim-offline/mushaf'")
    expect(src).toContain('Directory.LibraryNoCloud')
    for (const f of ['backup_rules.xml', 'data_extraction_rules.xml']) expect(read(`web/android/app/src/main/res/xml/${f}`)).toContain('path="muslim-offline/"')
  })
  it('the phone builds leave the 1439 package\'s files out of the app; no build carries page fonts', () => {
    const vite = read('web/vite.config.ts')
    expect(vite).toContain("fs.rmSync(path.resolve(outDir, 'mushaf/nashr')")
    expect(vite).toContain('/^hafs-\\d+\\.jpg$/')
    expect(vite).toContain("fs.rmSync(path.resolve(outDir, 'qcf'), { recursive: true, force: true })")
  })
})
