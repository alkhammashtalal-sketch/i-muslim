// An open with no network, and the two widgets that name the Hijri day (review-fasting-moon-1224 §1): the server's file
// was last read on 1 March 2027, the Eid was announced on the evening of the 8th for the 10th (offset −1), and the app is
// opened at noon on the 9th, the thirtieth of Ramadan, with no network. By the calculation the 9th is 1 Shawwal: the
// widgets must wait for the announcement, never call the thirtieth «عيد الفطر» nor give the Eid as the next fast.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
const net = vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } } })
  const g = globalThis as Record<string, any>
  g.__API_BASE__ = 'https://api.test'
  g.window = Object.assign(new EventTarget(), { location: { origin: 'capacitor://localhost', href: 'capacitor://localhost/' } })
  g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  return { online: true, offset: 0 }
})
import { createOffline } from '../../web/src/native/offline'
import { totalOffset } from '../../web/src/daily/hijri'
import { widgetIftar } from '../../web/src/native/widget-iftar'
import { eidsOf } from '../../web/src/occasions/eid-rule'
import { fastingDays } from '../../web/src/native/widget-more'
import * as store from '../../web/src/v2/daily/store'

const at = (d: number, h: number) => Date.UTC(2027, 2, d, h - 3)
const days = [9, 10, 11].map((d) => ({ date: `2027-03-${String(d).padStart(2, '0')}`, start: at(d, 0), times: [{ key: 'fajr', at: at(d, 5) }, { key: 'maghrib', at: at(d, 18) }], fajr: at(d, 5), maghrib: at(d, 18) }))
const NO_FASTS = { on: false, monThu: false, white: false }
afterAll(() => void vi.useRealTimers())
beforeEach(() => {
  localStorage.clear()
  net.online = true
  vi.useFakeTimers({ toFake: ['Date'] })
  const files = new Map<string, string>()
  const o = createOffline({
    kv: { get: async (p) => files.get(p) ?? null, put: async (p, d) => void files.set(p, d), remove: async (p) => void files.delete(p), list: async () => [] },
    net: async () => {
      if (!net.online) throw new TypeError('Load failed')
      return new Response(JSON.stringify({ offset: net.offset }), { status: 200, headers: { 'content-type': 'application/json' } })
    },
    bundle: async () => null,
    appFile: async () => '{"offset":0}',
    apiBase: 'https://api.test',
    meaningLangs: [],
  })
  globalThis.fetch = (async (i: string) => (await o.answer(String(i))) ?? Promise.reject(new TypeError('Load failed'))) as never
})
/** Opens the app at `t`: the file read (or not), then what the two widgets are given. */
async function open(t: number) {
  vi.setSystemTime(t)
  store.forgetGlobalOffset()
  await store.loadServerHijri()
  await new Promise((r) => setTimeout(r, 20)) // what came is kept a turn later
  const s = store.lastServerHijri()
  type Row = { date: string; name?: string; status?: string; fast?: boolean; wait?: boolean }
  // (as widget-data.ts: the calendar's offset, and what is known of the Eids by a person of the Kingdom)
  const [offset, eids] = [totalOffset(0, s.offset), eidsOf(s, ['Asia/Riyadh'])]
  return {
    read: s.at,
    home: fastingDays(days as never, offset, 'ar', s.at, undefined, eids) as unknown as Row[],
    iftar: (widgetIftar(days as never, offset, NO_FASTS as never, 'ar', { ...s, eids } as never) as unknown as { days: Row[] }).days,
  }
}
const day = (rows: { date: string }[], date: string) => rows.find((r) => r.date === date)
describe('9 March 2027 at noon, the Eid announced the evening before for the 10th', () => {
  it('no network since 1 March: both widgets wait for the announcement', async () => {
    net.offset = 0
    await open(at(1, 12))
    net.online = false
    net.offset = -1
    const w = await open(at(9, 12))
    expect(w.read).toBe(at(1, 12))
    // «العبرة بإعلان الرؤية» beside the calendar's word, never «لا يُصام»
    expect(day(w.home, '2027-03-09')).toMatchObject({ status: 'بحسب التقويم، والعبرة بإعلان الرؤية' })
    expect(w.home.map((r) => r.status)).not.toContain('لا يُصام')
    expect(day(w.iftar, '2027-03-09')).toMatchObject({ fast: false, wait: true })
    expect(w.iftar.filter((r) => r.fast)).toEqual([])
    expect(day(w.iftar, '2027-03-10')).toBeUndefined()
  })
  it('the network there: the thirtieth is a day of fasting, its iftar counted, and the Eid is the 10th', async () => {
    net.offset = 0
    await open(at(1, 12))
    net.offset = -1
    const w = await open(at(9, 12))
    expect(w.read).toBe(at(9, 12))
    expect(day(w.home, '2027-03-09')).toMatchObject({ name: 'آخر رمضان' })
    expect(day(w.iftar, '2027-03-09')).toMatchObject({ fast: true })
    expect(w.iftar.filter((r) => r.fast).map((r) => r.date)).toEqual(['2027-03-09'])
  })
})
