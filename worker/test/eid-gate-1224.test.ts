// The server's file and the two Eids (the second review of 24 December): the server says «on» of an Eid only from 19:00 in
// Riyadh on the day before it, by its own clock, on both of the file's paths (worker/src/hijri-file.ts, app-files.ts); and on
// the phone a file whose `offset` is missing or spoilt still turns a switch off (web/src/v2/daily/store.ts).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleAppFiles } from '../src/app-files'
import { announcedFrom, hijriFileAt } from '../src/hijri-file'

const ROOT = path.resolve(__dirname, '../..')
const FILE = fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')
const withEids = (occasions: Record<string, unknown>) => JSON.stringify({ ...JSON.parse(FILE), occasions: { ...JSON.parse(FILE).occasions, ...occasions } }, null, 1)
const riyadh = (y: number, m: number, d: number, h: number, min = 0, s = 0) => Date.UTC(y, m - 1, d, h - 3, min, s)
const onOf = (text: string, k: string) => (JSON.parse(text).occasions[k] as { on?: boolean }).on

describe('the server’s own clock decides', () => {
  const announced = withEids({ eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16', zones: ['Asia/Riyadh', 'Asia/Kuwait'] } })
  it('19:00 in Riyadh on the day before, to the second; each Eid by its own day', () => {
    expect(announcedFrom('2027-03-09')).toBe(riyadh(2027, 3, 8, 19))
    expect(onOf(hijriFileAt(announced, riyadh(2027, 3, 8, 18, 59, 59)), 'eidFitr')).toBe(false)
    const at = hijriFileAt(announced, riyadh(2027, 3, 8, 19))
    expect([onOf(at, 'eidFitr'), onOf(at, 'eidAdha')]).toEqual([true, false])
    expect(onOf(hijriFileAt(announced, riyadh(2027, 5, 15, 19)), 'eidAdha')).toBe(true)
    // the first of a month and of a year
    expect(announcedFrom('2028-01-01')).toBe(riyadh(2027, 12, 31, 19))
  })
  it('held back, the rest of the file is as it was, and its day with it', () => {
    const held = JSON.parse(hijriFileAt(announced, riyadh(2027, 3, 1, 12)))
    const file = JSON.parse(announced)
    expect(held).toEqual({ ...file, occasions: { ...file.occasions, eidFitr: { ...file.occasions.eidFitr, on: false }, eidAdha: { ...file.occasions.eidAdha, on: false } } })
  })
  it('«on» with no day, or a day that is none, never leaves the server; nothing to hold back, the very same bytes', () => {
    for (const e of [{ on: true }, { on: true, date: '2027-02-30' }, { on: true, date: 20270309 }, { on: true, date: '9-3-2027' }]) expect(onOf(hijriFileAt(withEids({ eidFitr: e }), riyadh(2030, 1, 1, 0)), 'eidFitr'), JSON.stringify(e)).toBe(false)
    expect(hijriFileAt(FILE, Date.now())).toBe(FILE)
    expect(hijriFileAt('{not json', Date.now())).toBe('{not json')
    for (const x of ['null', '[]', '3', '{}', '{"occasions":null}', '{"occasions":{"eidFitr":null}}']) expect(hijriFileAt(x, 0)).toBe(x)
  })
  it('both paths: the app’s and the web page’s, by the clock of the request', async () => {
    vi.useFakeTimers()
    const env = { ASSETS: { fetch: async (r: Request) => (new URL(r.url).pathname === '/config/hijri.json' ? new Response(announced, { headers: { 'content-type': 'application/json' } }) : new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })) } }
    const get = async (p: string) => {
      const url = new URL(`https://app.test${p}`)
      return onOf(await (await handleAppFiles(new Request(url), env as never, url))!.text(), 'eidFitr')
    }
    vi.setSystemTime(riyadh(2027, 3, 8, 18, 59))
    expect([await get('/api/config/hijri'), await get('/config/hijri.json')]).toEqual([false, false])
    vi.setSystemTime(riyadh(2027, 3, 8, 19, 1))
    expect([await get('/api/config/hijri'), await get('/config/hijri.json')]).toEqual([true, true])
    vi.useRealTimers()
    // every environment sends the page's path through the Worker
    const cfg = fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')
    expect(cfg.match(/"run_worker_first": \[[^\]]*\]/g)!.every((x) => x.includes('"/config/hijri.json"') && x.includes('"/api/*"'))).toBe(true)
  })
})

describe('on the phone: a spoilt offset never keeps a switch-off from arriving', () => {
  const mem = new Map<string, string>()
  beforeEach(() => {
    mem.clear()
    vi.resetModules()
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) })
    vi.stubGlobal('window', Object.assign(new EventTarget(), { location: { origin: 'https://app.test', href: 'https://app.test/' } }))
  })
  afterEach(() => vi.unstubAllGlobals())
  const answer = (body: unknown, headers: Record<string, string> = {}) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', ...headers } }))
  const EID = { eidFitr: { on: true, date: '2027-03-09' } }
  it('missing, null, a word, a fraction: the offset stays as it was, the occasions are the file’s', async () => {
    for (const offset of [undefined, null, 'x', '', 0.5, true, [], {}]) {
      mem.clear()
      vi.resetModules()
      const store = await import('../../web/src/v2/daily/store')
      answer({ offset: 1, occasions: { ...EID, ramadan: { on: true } } })
      expect(await store.loadServerHijri()).toMatchObject({ offset: 1, occasions: { eidFitr: { on: true, date: '2027-03-09' } } })
      store.forgetGlobalOffset()
      answer({ ...(offset === undefined ? {} : { offset }), occasions: { eidFitr: { on: false }, ramadan: { on: false } } })
      expect(await store.loadServerHijri(), JSON.stringify(offset)).toMatchObject({ offset: 1, occasions: { eidFitr: { on: false }, ramadan: { on: false } } })
      expect(store.lastServerHijri()).toMatchObject({ offset: 1, occasions: { eidFitr: { on: false } } })
    }
  })
  it('no file at all in it: nothing changes; an answer the device gave itself is no fresh word of the server', async () => {
    const store = await import('../../web/src/v2/daily/store')
    answer({ offset: 1, occasions: EID })
    const first = await store.loadServerHijri()
    for (const body of [{}, { ok: false }, [], 'x']) {
      store.forgetGlobalOffset()
      answer(body)
      expect(await store.loadServerHijri()).toEqual(first)
    }
    store.forgetGlobalOffset()
    answer({ offset: 0, occasions: { eidFitr: { on: false } } }, { 'x-on-device': '1' })
    expect(await store.loadServerHijri()).toEqual(first)
  })
})
