// Two calls the list of the moon could lose or give too early (review-fasting-moon-1224 §2; MOVE_DAYS and Riyadh's
// midnight in web/src/native/fasting-moon.ts):
//   the plan's last alert may be the very one a new offset moves: before iOS 26 the suhoor of 30 Ramadan 1448 (9 March
//   2027, by a server's −1) never came to a person whose only alert is the suhoor;
//   east of Riyadh the place's midnight comes before the announcement: a read there on the first of the month by the
//   calculation, before the evening in Riyadh, is not a read after it.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { totalOffset } from '../../web/src/daily/hijri'
import { alertId } from '../../web/src/native/bells'
import type { MoonNative } from '../../web/src/native/fasting-moon'
import { reschedule } from '../../web/src/native/notify'
import { EXTRA_DEFAULTS } from '../../web/src/native/reminders'
import { normalizeSuhoor } from '../../web/src/native/suhoor'
import { suhoorSide } from '../../web/src/native/suhoor-device'

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const AUCKLAND = { lat: -36.85, lng: 174.76, timeZone: 'Pacific/Auckland', name: 'Auckland' }
const riyadh = (y: number, m: number, d: number, h = 12) => Date.UTC(y, m - 1, d, h - 3)
const show = (t: number) => new Date(t + 3 * 3_600_000).toISOString().slice(0, 16)
beforeAll(() => {
  vi.stubEnv('VITE_POLISH_CALENDAR', 'on')
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterAll(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})
type Sent = { notifications: { title: string; body: string; extra: { at: number } }[]; moon?: MoonNative }
/** One open of the page on an iPhone before iOS 26 (device.ts ctxOf, then reschedule): what the native side is given. `eids`: as
 *  the app knows them for a person of the Kingdom (none given: nothing known). `choice`: the suhoor alarm's other days. */
async function open(now: number, o: { place?: typeof RIYADH; suhoor?: boolean; choice?: object; extra?: Record<string, boolean>; global: number; eids?: object }) {
  vi.setSystemTime(now)
  const place = o.place ?? RIYADH
  const offset = totalOffset(0, o.global)
  const prefs = normalizeSuhoor({ on: !!o.suhoor, ...o.choice } as never)
  const side = await suhoorSide(
    { place, method: 'UmmAlQura' as never, asr: 'standard' as never, adjust: undefined, offset, server: { user: 0, global: o.global, hijriUrl: 'https://api.test/api/config/hijri', globalAt: now, occasions: undefined }, eids: o.eids, lang: 'ar', platform: 'ios', stop: 'إيقاف', idOf: (d: Parameters<typeof alertId>[0]) => alertId(d, 'suhoor') } as never,
    { load: () => prefs, now: () => new Date(now), used: () => true, markUsed: () => undefined, available: async () => ({ supported: false, auth: 'denied' }), configure: async () => undefined } as never,
  )
  let got: Sent = { notifications: [] }
  const api = { checkPermissions: async () => ({ display: 'granted' }), apply: async (x: Sent) => void (got = x) }
  const alerts = { bells: [], ward: false, extra: { ...EXTRA_DEFAULTS, ...o.extra }, ...(o.extra ? { occasions: { on: true, off: [] } } : {}) }
  const moon = { user: 0, global: o.global, globalAt: now, hijriUrl: 'https://api.test/api/config/hijri' }
  await reschedule(api as never, alerts as never, { place, method: 'UmmAlQura', asr: 'standard', lang: 'ar', platform: 'ios', hijriOffset: offset, eids: o.eids, suhoor: side.alerts, suhoorLater: side.later, moon } as never, new Date(now))
  return got
}
describe('the suhoor of 30 Ramadan, for whoever turned on the suhoor alone (before iOS 26)', () => {
  it('the list has it for the server’s −1 from the last days of the month’s plan on', async () => {
    const opened: string[] = []
    for (const d of [23, 25, 27]) {
      const x = await open(riyadh(2027, 2, d), { suhoor: true, global: 0 })
      const row = (x.moon?.items ?? []).filter((i) => i.kind === 'suhoor' && show(i.at).startsWith('2027-03-09'))
      if (row.length && row.every((i) => !i.globals.includes(0))) opened.push(`${d} Feb`)
      // and by the calculation alone the thirtieth is no fast: nothing set for it now
      expect(x.notifications.filter((n) => show(n.extra.at).startsWith('2027-03-09'))).toEqual([])
    }
    expect(opened).toEqual(['23 Feb', '25 Feb', '27 Feb'])
  })
})
describe('the same for a person of the Kingdom, who is not left asleep on it (occasions/eid-rule.ts; native/suhoor.ts ramadanFast)', () => {
  it('9 March 2027, nothing announced: set now with what to do either way; under −1, the month completed, its ordinary words are ready', async () => {
    const now = riyadh(2027, 3, 1)
    const x = await open(now, { suhoor: true, global: 0, eids: { fitr: null, adha: null, at: now, kingdom: 0 } })
    const that = (t: number) => show(t).startsWith('2027-03-09')
    expect(x.notifications.filter((n) => that(n.extra.at)).map((n) => n.body.split('\n')[0])).toEqual(['إن أُعلن العيد فلا صيام اليوم، وإلا فأكمل الثلاثين'])
    const rows = (x.moon?.items ?? []).filter((i) => i.kind === 'suhoor' && that(i.at)).map((i) => [i.globals.includes(0), i.globals.includes(-1), /^إن أُعلن العيد/.test(String(i.notification.body))])
    expect(rows).toEqual(expect.arrayContaining([[true, false, true], [false, true, false]]))
    expect(rows).toHaveLength(2)
    // and nothing on the 10th under any number: no thirty-first
    expect([...x.notifications.map((n) => n.extra.at), ...(x.moon?.items ?? []).filter((i) => i.kind === 'suhoor').map((i) => i.at)].filter((t) => show(t).startsWith('2027-03-10'))).toEqual([])
    // the Eid announced: gone
    const eid = await open(riyadh(2027, 3, 8, 20), { suhoor: true, global: 0, eids: { fitr: { y: 2027, m: 3, d: 9 }, adha: null, at: riyadh(2027, 3, 8, 20), kingdom: 0 } })
    expect([...eid.notifications.map((n) => n.extra.at), ...(eid.moon?.items ?? []).map((i) => i.at)].filter(that)).toEqual([])
  })
})
describe('the suhoor of the thirtieth of Sha’ban, for who fasts it by habit or intended it (HadeethEnc 4508; native/suhoor.ts suhoorReason)', () => {
  it('Thursday 27 January 2028: planned the day before, and no number the phone reads at night takes it away; for who chose nothing only an announcement brings it', async () => {
    const now = riyadh(2028, 1, 26)
    const eids = { fitr: null, adha: null, at: now, kingdom: 0 }
    const that = (t: number) => show(t).startsWith('2028-01-27')
    const day = async (choice: object, extra?: Record<string, boolean>) => {
      const x = await open(now, { suhoor: true, choice, global: 0, eids, ...(extra ? { extra } : {}) })
      const first = (body: unknown) => String(body).split('\n')[0].replace(/^أذان الفجر .+/, 'the Fajr')
      return [
        x.notifications.filter((n) => that(n.extra.at) && n.title === 'السحور').map((n) => first(n.body)),
        // what the phone's own read may take away or bring (SuhoorPlanCore.swift moonPlan): the numbers each is right under
        Object.fromEntries((x.moon?.items ?? []).filter((i) => i.kind === 'suhoor' && that(i.at)).map((i) => [i.globals.join(), first(i.notification.body)])),
      ]
    }
    expect(await day({ monThu: true })).toEqual([['the Fajr'], {}])
    // one intended: under every number one of the three is right, each with what the day is by it (suhoor.ts eveOf)
    const [thirtieth, before] = ['إن أُعلن رمضان فهو أوله، وإلا فلا يُصام إلا لعادة أو قضاء أو نذر.', 'لا يُصام إلا لعادة أو قضاء أو نذر.']
    const three = [[thirtieth], { '0': thirtieth, '-1': before, '-2,1,2': 'the Fajr' }]
    expect(await day({ days: ['2028-01-27'] })).toEqual(three)
    expect(await day({ on: false, days: ['2028-01-27'] })).toEqual(three)
    // the same with the reminders on, where the calendar's own planner places a day intended (calendar-plan.ts)
    expect(await day({ days: ['2028-01-27'] }, { fastMonThu: true })).toEqual(three)
    expect(await day({})).toEqual([[], { '1,2': 'the Fajr' }])
  })
})
describe('east of Riyadh', () => {
  it('Auckland, read at dawn on 9 March, before the evening of the announcement in Riyadh: the calls next to the Eid wait for the second day of Shawwal in Riyadh', async () => {
    const dawn = Date.UTC(2027, 2, 8, 17) // 06:00 on the 9th in Auckland, 20:00 on the 8th in Riyadh
    const x = await open(dawn, { place: AUCKLAND, extra: { fastShawwal: true, fastMonThu: true }, global: 0 })
    const shawwal = (x.moon?.items ?? []).filter((i) => i.globals.includes(0) && /شوال/.test(String(i.notification.title)))
    expect(shawwal.length).toBeGreaterThan(0)
    // (the one limit of the rule, occasions/eid-rule.ts monthReadFrom; it was the first day's midnight)
    for (const i of shawwal) expect(i.needs).toBe(riyadh(2027, 3, 10, 3))
    expect(x.notifications.filter((n) => /شوال/.test(n.title) && n.extra.at < Date.UTC(2027, 2, 9, 11))).toEqual([])
  })
})
