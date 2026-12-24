// The time of the read, in the four ways the app's offline layer answers for /api/config/hijri.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
const net = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } } })
  const g = globalThis as Record<string, any>
  g.__API_BASE__ = 'https://api.test'
  g.window = Object.assign(new EventTarget(), { location: { origin: 'capacitor://localhost', href: 'capacitor://localhost/' } })
  g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  return { mode: 'on' as 'on' | 'off' | 'slow', offset: 0, late: null as null | (() => void), app: '{"offset":1}' }
})
import { createOffline } from '../../web/src/native/offline'
import * as store from '../../web/src/v2/daily/store'
const at = (d: number, h = 12) => Date.UTC(2027, 2, d, h - 3)
const settle = () => new Promise((r) => setTimeout(r, 30))
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  const files = new Map<string, string>()
  const answer = () => new Response(JSON.stringify({ offset: net.offset }), { status: 200, headers: { 'content-type': 'application/json' } })
  const o = createOffline({
    kv: { get: async (p) => files.get(p) ?? null, put: async (p, d) => void files.set(p, d), remove: async (p) => void files.delete(p), list: async () => [] },
    net: async () => {
      if (net.mode === 'off') throw new TypeError('Load failed')
      if (net.mode === 'slow') return new Promise<Response>((r) => void (net.late = () => r(answer())))
      return answer()
    },
    bundle: async () => null,
    appFile: async (rel) => (rel === 'config/hijri.json' ? net.app : null),
    apiBase: 'https://api.test',
    meaningLangs: [],
    timeoutMs: 40,
  })
  globalThis.fetch = (async (input: string) => (await o.answer(String(input))) ?? Promise.reject(new TypeError('Load failed'))) as never
  store.forgetGlobalOffset()
})
afterAll(() => void vi.useRealTimers())
const load = async (t: number) => { vi.setSystemTime(t); store.forgetGlobalOffset(); const r = await store.loadServerHijri(); await settle(); return { offset: r.offset, at: r.at } }
describe('the time of the read', () => {
  it('with the network: now', async () => {
    net.mode = 'on'; net.offset = -1
    expect(await load(at(1))).toEqual({ offset: -1, at: at(1) })
    expect(store.lastServerHijri()).toMatchObject({ offset: -1, at: at(1) })
  })
  it('no network after a read: the value with its own time', async () => {
    net.mode = 'on'; net.offset = 0; await load(at(1))
    net.mode = 'off'; net.offset = -1
    expect(await load(at(9))).toEqual({ offset: 0, at: at(1) })
  })
  it('a slow answer that came after the page gave up: used on the next open with no network, with the time it came', async () => {
    net.mode = 'on'; net.offset = 0; await load(at(1))
    net.mode = 'slow'; net.offset = -1
    expect(await load(at(8, 22))).toEqual({ offset: 0, at: at(1) })
    vi.setSystemTime(at(8, 23)); net.late!(); await settle()
    net.mode = 'off'
    expect(await load(at(9))).toEqual({ offset: -1, at: at(8, 23) })
  })
  it('the first open ever, no network: the app’s own copy, never read', async () => {
    net.mode = 'off'
    expect(await load(at(9))).toEqual({ offset: 1, at: null })
    expect(store.lastServerHijri().at).toBe(null)
    net.mode = 'on'; net.offset = 0
    expect(await load(at(10))).toEqual({ offset: 0, at: at(10) })
  })
  it('after sixty days with no network what was kept is dropped: the last good read stands over the app’s copy', async () => {
    net.mode = 'on'; net.offset = -1; await load(at(1))
    net.mode = 'off'
    expect(await load(at(1) + 61 * 86_400_000)).toEqual({ offset: -1, at: at(1) })
  })
  it('an answer that is not the file (a broken one): the last good read', async () => {
    net.mode = 'on'; net.offset = 0; await load(at(1))
    net.offset = 'x' as never
    expect(await load(at(2))).toEqual({ offset: 0, at: at(1) })
  })
})
