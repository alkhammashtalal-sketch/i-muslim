// QUEUE F1 (approved by Talal, 12 Dec 2026): Quran Foundation's Mushaf pages off on next until 1.4.0, the reciters and
// their Content Sync exactly as they are (relay/w1/rnd/reports/RND-06.md items 10 and 11: page words kept past QF's
// week). The switch is QF_PAGES, read per request like QF_SYNC: 'off' says `pages: false` in /api/qf/extras and answers
// /api/qf/page, /api/qf/mushaf and /api/qf/mushaf-probe 404 «off» before the edge cache; unset or any other value
// changes nothing. QF is a stub fetcher here (no keys, no network).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/index'
import { resetToken } from '../src/qf'
import { handleQfExtras, SYNC_PARSE, type ExtrasConfig } from '../src/qf-extras'
import config from '../src/config/qf-extras.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const KEYS = { QF_CLIENT_ID: 'id-test', QF_CLIENT_SECRET: 'secret-test', QF_EXTRAS: 'on', QF_SYNC: 'on' }
const UNSET = { ...KEYS } as Env
const OFF = { ...KEYS, QF_PAGES: 'off' } as Env
const CFG = { ...(config as ExtrasConfig), passed: [10] } as ExtrasConfig

const RECITERS = [{ id: 10, name: 'Saud Al-Shuraim', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } }]
const fatiha = () => Array.from({ length: 7 }, (_, i) => ({ verse_key: `1:${i + 1}`, verse_number: i + 1, timestamp_from: i * 5000, timestamp_to: i * 5000 + 4990, segments: [[1, i * 5000, i * 5000 + 900]] }))
const AUDIO = 'https://download.quranicaudio.com/qdc/shuraim/murattal/1.mp3'

/** QF's documented shapes, enough for every route of src/qf-extras.ts to answer 200. */
function stubQf() {
  const calls: string[] = []
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }))
    if (url.includes('/resources/chapter_reciters')) return new Response(JSON.stringify({ reciters: RECITERS }))
    if (/\/chapter_recitations\/10\/1\?segments=true$/.test(url)) return new Response(JSON.stringify({ audio_file: { audio_url: AUDIO, file_size: 710784, timestamps: fatiha() } }))
    if (url.includes('/resources/snapshots/chapter_recitations/10'))
      return new Response(
        JSON.stringify({
          sync_sequence: 98234,
          records: [{ record_type: 'chapter_audio_file', id: 2001, chapter_id: 1, audio_url: AUDIO, file_size: 710784 }, ...fatiha().map((t, i) => ({ record_type: 'audio_segment', id: 3001 + i, chapter_id: 1, ...t }))],
        }),
      )
    if (url.includes('/verses/by_page/1?')) {
      const code = url.includes('code_v1') ? 'code_v1' : 'code_v2'
      return new Response(JSON.stringify({ verses: [{ verse_key: '1:1', words: [{ position: 1, char_type_name: 'word', [code]: 'ﱁ', line_number: 2, page_number: 1, text_uthmani: 'بِسۡمِ', text_qpc_hafs: 'بِسۡمِ' }] }], pagination: { next_page: null } }))
    }
    const m = url.match(/\/resources\/snapshots\/mushafs\/(\d+)$/)
    if (m) {
      const id = Number(m[1])
      if (id === 4 || id === 5) return new Response(JSON.stringify({ records: [{ record_type: 'mushaf', name: id === 4 ? 'Uthmani Hafs' : 'KFGQPC HAFS' }, { record_type: 'mushaf_word', verse_id: 1, position_in_verse: 1, text: 'بِسۡمِ' }] }))
      const records: Record<string, unknown>[] = [{ record_type: 'mushaf', name: `QCF ${id}` }]
      for (let page = 1; page <= 604; page++) records.push({ record_type: 'mushaf_word', verse_id: 1, text: 'ﱁ', char_type_name: 'word', page_number: page, line_number: 1, position_in_verse: 1 })
      return new Response(JSON.stringify({ sync_sequence: 4242, records }))
    }
    return new Response('{}', { status: 404 })
  })
  return { fetcher: fetcher as unknown as typeof fetch, calls }
}

const get = (p: string, env: Env, f: typeof fetch) => handleQfExtras(new Request(`https://w.test${p}`), env, new URL(`https://w.test${p}`), f, CFG)
/** Status, headers and body bytes: what the app receives. */
async function seen(p: string, env: Env, f = stubQf().fetcher) {
  const r = (await get(p, env, f))!
  const body = (await r.text()).replace(/"fetched":"[^"]+"/g, '"fetched":"…"')
  return { status: r.status, headers: [...r.headers.entries()], body }
}

const PAGES = ['/api/qf/page/1', '/api/qf/page/1?v=1', '/api/qf/page/605', '/api/qf/page', '/api/qf/mushaf/v2?from=1&to=50', '/api/qf/mushaf/v1?from=551&to=600', '/api/qf/mushaf/v3', '/api/qf/mushaf-probe/1']
const OTHERS = ['/api/qf/reciters', '/api/qf/recitation/10/1', '/api/qf/sync/10?suras=1']

beforeEach(() => {
  resetToken()
  ;(globalThis as { caches?: unknown }).caches = undefined
})
afterEach(() => void ((globalThis as { caches?: unknown }).caches = undefined))

describe('QF_PAGES unset: the answers of today', () => {
  it('/api/qf/extras: the same bytes as before the switch', async () => {
    const a = await seen('/api/qf/extras', UNSET)
    expect(a.status).toBe(200)
    expect(a.body).toBe('{"reciters":true,"pages":true,"sync":true}')
    expect((await seen('/api/qf/extras', { ...KEYS, QF_SYNC: undefined } as Env)).body).toBe('{"reciters":true,"pages":true,"sync":false}')
  })

  it('a page and a print\'s Content Sync still come from QF', async () => {
    const q = stubQf()
    const pg = (await get('/api/qf/page/1', UNSET, q.fetcher))!
    expect(pg.status).toBe(200)
    expect(await pg.json()).toMatchObject({ page: 1, font: 'v2', words: [{ s: 1, a: 1, p: 1, c: 'ﱁ', l: 2 }] })
    const ms = (await get('/api/qf/mushaf/v2?from=1&to=50', UNSET, q.fetcher))!
    expect(ms.status).toBe(200)
    expect(Object.keys(((await ms.json()) as { pages: object }).pages)).toHaveLength(50)
    expect(q.calls.some((u) => u.includes('/verses/by_page/1?'))).toBe(true)
    expect(q.calls.some((u) => u.endsWith('/resources/snapshots/mushafs/1'))).toBe(true)
  })

  it('any value but "off" is unset: every route, byte for byte', async () => {
    for (const v of ['on', 'OFF', 'Off', ' off', 'off\n', '', 'false', '0'])
      for (const p of ['/api/qf/extras', ...PAGES, ...OTHERS]) expect(await seen(p, { ...KEYS, QF_PAGES: v } as Env), `${JSON.stringify(v)} ${p}`).toEqual(await seen(p, UNSET))
  })

  it('a page cached at the edge is served from there, as before', async () => {
    const store = new Map([[`https://w.test/api/qf/page/1`, new Response('{"cached":true}', { headers: { 'content-type': 'application/json; charset=utf-8' } })]])
    ;(globalThis as { caches?: unknown }).caches = { default: { match: async (k: Request) => store.get(k.url)?.clone(), put: async () => undefined } }
    const q = stubQf()
    expect(await (await get('/api/qf/page/1', UNSET, q.fetcher))!.text()).toBe('{"cached":true}')
    expect(q.calls).toEqual([])
  })
})

describe('QF_PAGES "off": the pages alone off', () => {
  it('/api/qf/extras says pages: false; reciters and sync as they were', async () => {
    const a = await seen('/api/qf/extras', OFF)
    expect(a.status).toBe(200)
    expect(a.body).toBe('{"reciters":true,"pages":false,"sync":true}')
    expect(a.headers).toEqual((await seen('/api/qf/extras', UNSET)).headers)
    expect((await seen('/api/qf/extras', { ...OFF, QF_SYNC: undefined } as Env)).body).toBe('{"reciters":true,"pages":false,"sync":false}')
  })

  it('the reciters, a sura\'s recitation and its Content Sync: byte for byte as with the switch unset', async () => {
    for (const p of OTHERS) {
      const off = await seen(p, OFF)
      expect(off.status, p).toBe(200)
      expect(off, p).toEqual(await seen(p, UNSET))
    }
  })

  it('page, mushaf and mushaf-probe: 404 «off», no-store, and QF is never asked', async () => {
    const q = stubQf()
    for (const p of PAGES) {
      const r = (await get(p, OFF, q.fetcher))!
      expect(r.status, p).toBe(404)
      expect(await r.text(), p).toBe('{"ok":false,"error":"off"}')
      expect(r.headers.get('cache-control'), p).toBe('no-store')
    }
    expect(q.calls).toEqual([])
    expect(q.fetcher).not.toHaveBeenCalled()
  })

  it('before the edge cache: a page or a print cached while they were on is not served, and the cache is not even read', async () => {
    const store = new Map<string, Response>()
    for (const k of ['/api/qf/page/1', '/api/qf/page/1?font=v1', `/api/qf/mushaf/v2/whole?parse=${SYNC_PARSE}`, `/api/qf/mushaf/v1/whole?parse=${SYNC_PARSE}`])
      store.set(`https://w.test${k}`, new Response('{"cached":true}', { headers: { 'content-type': 'application/json; charset=utf-8' } }))
    const match = vi.fn(async (k: Request) => store.get(k.url)?.clone())
    const put = vi.fn(async () => undefined)
    ;(globalThis as { caches?: unknown }).caches = { default: { match, put } }
    const q = stubQf()
    for (const p of PAGES) {
      const r = (await get(p, OFF, q.fetcher))!
      expect(r.status, p).toBe(404)
      expect(await r.text(), p).toBe('{"ok":false,"error":"off"}')
    }
    expect(match).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
    expect(q.calls).toEqual([])
  })

  it('whatever the other flags: QF_EXTRAS off stays off everywhere; on without the keys, the pages say «off», the rest as before', async () => {
    const q = stubQf()
    for (const p of ['/api/qf/extras', ...PAGES, ...OTHERS]) expect(await seen(p, { ...OFF, QF_EXTRAS: undefined } as Env, q.fetcher), p).toEqual(await seen(p, { ...KEYS, QF_EXTRAS: undefined } as Env, q.fetcher))
    const bare = { QF_EXTRAS: 'on', QF_PAGES: 'off' } as Env
    for (const p of PAGES) expect((await seen(p, bare, q.fetcher)).body, p).toBe('{"ok":false,"error":"off"}')
    for (const p of ['/api/qf/extras', ...OTHERS]) expect((await seen(p, bare, q.fetcher)).status, p).toBe(503)
    expect(q.calls).toEqual([])
  })

  it('other paths are left to the routes after it, as before (transliteration, Ibn Kathir, word by word)', async () => {
    for (const p of ['/api/qf/translit/1', '/api/qf/katheer-en/1/1', '/api/qf/wbw/1', '/api/qf/pages/1']) expect(await get(p, OFF, stubQf().fetcher), p).toBeNull()
  })

  it('settable with `secret put QF_PAGES --env next`: never a var in wrangler.jsonc (it would clash with the secret)', () => {
    expect(fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')).not.toMatch(/QF_PAGES/)
  })
})
