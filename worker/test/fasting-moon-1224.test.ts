// The calls to fast follow the moon's announcement with the app closed (web/src/native/fasting-moon.ts; the review of 24
// Dec, relay/w1/0072-review-queue/review-hijri-year-1224.md). The whole way on the three systems is the fake clock's
// (fakeclock-72h-140.test.ts, FAKECLOCK_SET=occasions, M1–M5); here the page's list, what waits without a network over a
// year, and the native sides' wiring.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { reschedule, type AlertContext, type AlertPrefs } from '../../web/src/native/notify'
import { EXTRA_DEFAULTS } from '../../web/src/native/reminders'
import { alertId, type PlannedAlert } from '../../web/src/native/bells'
import { moonPlan, type MoonNative } from '../../web/src/native/fasting-moon'
import { GLOBAL_OFFSETS } from '../../web/src/native/suhoor'

const ROOT = path.resolve(import.meta.dirname, '../..')
const code = (f: string) =>
  fs
    .readFileSync(path.join(ROOT, f), 'utf8')
    .split('\n')
    .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
    .join('\n')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض' }
const at = (y: number, m: number, d: number, h = 12) => Date.UTC(y, m - 1, d, h - 3)
const EVERY = { ...EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true }
type N = { id: number; title: string; body: string; extra: { kind: string; at: number; url: string } }

async function plan(now: number, o: { moon?: AlertContext['moon']; extra?: Partial<typeof EVERY>; occasions?: boolean; intended?: string[] } = {}) {
  let got: { notifications: N[]; moon?: MoonNative } = { notifications: [] }
  const api = { checkPermissions: async () => ({ display: 'granted' }), apply: async (x: typeof got) => void (got = x) }
  const prefs = { bells: [], ward: false, extra: { ...EVERY, ...o.extra }, ...(o.occasions === false ? {} : { occasions: { on: true, off: [] } }), ...(o.intended ? { calendar: { events: { list: [] }, intended: o.intended } } : {}) } as unknown as AlertPrefs
  const ctx = { place: RIYADH, method: 'UmmAlQura', asr: 'standard', lang: 'ar', platform: 'ios', hijriOffset: (o.moon?.user ?? 0) + (o.moon?.global ?? 0), moon: o.moon } as unknown as AlertContext
  await reschedule(api as never, prefs, ctx, new Date(now))
  return got
}
const line = (n: { body: string }) => n.body.split('\n')[0]

beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
afterAll(() => void vi.unstubAllEnvs())

describe('the page’s list', () => {
  it('nothing near an Eid: a Monday right under every offset is not in it, and the notifications are the same as without it', async () => {
    // Sat 1 Aug 2027 = 28 Safar 1449: the week has no other day of the calendar
    const now = at(2027, 7, 31)
    const only = { extra: { fastBid: false, fastArafah: false, fastAshura: false, fastShawwal: false, fastDhulHijjah: false }, occasions: false }
    const before = await plan(now, only)
    const after = await plan(now, { ...only, moon: { user: 0, global: 0, globalAt: null } })
    expect(before.notifications.length).toBeGreaterThan(3)
    expect(after).toEqual(before)
  })
  it('Arafah: read after the month began, the call stays as it was, with its one offset; read before it, or never, it waits', async () => {
    const now = at(2027, 5, 12)
    const without = await plan(now)
    // (from the second day of the month, three in the morning: the one limit, occasions/eid-rule.ts monthReadFrom)
    const read = await plan(now, { moon: { user: 0, global: 0, globalAt: at(2027, 5, 8, 4), hijriUrl: 'https://x.invalid/api/config/hijri' } })
    expect(read.notifications).toEqual(without.notifications)
    const arafah = (x: { notifications: N[] }) => x.notifications.filter((n) => /عرفة/.test(n.title + line(n)))
    expect(arafah(read)).toHaveLength(2)
    const tag = read.moon!.items.filter((i) => arafah(read).some((n) => n.id === i.id && n.extra.at === i.at && n.title === i.notification.title))
    expect(tag.map((i) => i.globals)).toEqual([[0], [0]])
    expect(tag[0].needs).toBe(at(2027, 5, 8, 3))
    expect(read.moon).toMatchObject({ global: 0, globalAt: at(2027, 5, 8, 4), hijriUrl: 'https://x.invalid/api/config/hijri' })
    for (const globalAt of [at(2027, 5, 6, 23), at(2027, 5, 7, 12), null]) {
      const w = await plan(now, { moon: { user: 0, global: 0, globalAt } })
      expect(arafah(w)).toEqual([])
      expect(w.moon!.items.filter((i) => i.globals.join() === '0' && /عرفة/.test(String(i.notification.title)))).toHaveLength(2)
      // the week's own, never near an Eid, does not wait
      expect(w.notifications.some((n) => /الخميس/.test(line(n)))).toBe(true)
    }
  })
  it('the person’s own offset is counted: with −1 of theirs, the server’s +1 makes the plan’s day', async () => {
    const x = await plan(at(2027, 5, 12), { moon: { user: -1, global: 1, globalAt: at(2027, 5, 12) } })
    const a = x.moon!.items.filter((i) => /عرفة/.test(String(i.notification.title)) && i.at < at(2027, 5, 15))
    expect(a.map((i) => i.globals.join())).toContain('1')
  })
  it('«نويتُ صيامه»: no evening for a day of Ramadan, an Eid or Tashreeq, whatever the offset', async () => {
    const { calendarAlerts } = await import('../../web/src/native/calendar-plan')
    const say = (d: number, hijriOffset: number, eids?: object) =>
      calendarAlerts({ place: RIYADH, method: 'UmmAlQura', asr: 'standard', lang: 'ar', bells: [], ward: false, now: new Date(at(2027, 3, d)), hijriOffset, eids } as never, { intended: [`2027-03-${String(d + 1).padStart(2, '0')}`] })
    expect(say(8, -1)).toEqual([]) // 30 Ramadan
    expect(say(8, 0)).toEqual([]) // the Eid
    expect(say(9, -1)).toEqual([]) // the Eid, a day later
    // the day after the calendar's first of Shawwal may be the Eid until one is announced (occasions/eid-rule.ts)
    expect(say(9, 0)).toEqual([])
    expect(say(9, 0, { fitr: { y: 2027, m: 3, d: 9 }, adha: null })).toHaveLength(1)
    expect(say(10, 0)).toHaveLength(1)
  })
  it('only what the planners gave: a planner with no line about an Eid gives none in the list, under any offset', () => {
    // the coordinator, 24 Dec 19:10: nothing is said of the Eids but by the announcement; the planner decides it, the list never brings it back
    const now = at(2027, 3, 8)
    const evening = (d: number, kind: string, title: string) => ({ id: alertId({ y: 2027, m: 3, d }, kind as never), at: at(2027, 3, d, 19), kind, title, body: title, url: '/' }) as unknown as PlannedAlert
    const planner = (eidLine: boolean) => (off: number) => {
      const eid = 9 - off // Eid al-Fitr's civil day in March under the total offset
      return [9, 10, 11, 12, 13].filter((d) => d >= eid - 1).flatMap((d) => (d === eid - 1 ? (eidLine ? [evening(d, 'fastMonThu', 'عيد')] : []) : [evening(d, 'fastSeason', 'شوال')]))
    }
    const run = (eidLine: boolean) => {
      const full = planner(eidLine)
      return { given: GLOBAL_OFFSETS.flatMap(full), ...moonPlan(full(0), { moon: { user: 0, global: 0, globalAt: now }, timeZone: RIYADH.timeZone, now, full, plain: () => [] }) }
    }
    const silent = run(false)
    expect(silent.items.length).toBeGreaterThan(0)
    expect([...silent.base, ...silent.items.map((i) => i.alert)].filter((a) => a.title === 'عيد')).toEqual([])
    for (const i of silent.items) expect(silent.given).toContainEqual(i.alert)
    // the same planner with its line on: the check above sees it
    expect(run(true).items.some((i) => i.alert.title === 'عيد')).toBe(true)
  })
})

describe('no network from before each month: what waits in a year', () => {
  // (no Eid is announced in it, so the second of Shawwal, which may be the Eid, is called to in no plan: the six of Shawwal
  // from the third, occasions/eid-rule.ts; it was 7 of 121)
  it('6 of the 120 calls of 1448 with every reminder on, and only next to the two Eids; none of «لا يُصام»', async () => {
    let all = 0
    const waits: string[] = []
    // each evening planned on its own day at noon, the offset never read
    for (let d = Date.UTC(2026, 5, 16); d < Date.UTC(2027, 5, 5); d += 86_400_000) {
      const now = d + 9 * 3_600_000
      const evening = (x: N[]) => x.filter((n) => n.extra.at < d + 21 * 3_600_000)
      const a = evening((await plan(now)).notifications)
      const b = new Set(evening((await plan(now, { moon: { user: 0, global: 0, globalAt: null } })).notifications).map((n) => n.id))
      const calls = a.filter((n) => /يُستحب/.test(line(n)) || (n.extra.kind === 'occasion' && !/رمضان|الأواخر/.test(n.title + line(n))))
      all += calls.length
      for (const n of a.filter((x) => !b.has(x.id))) {
        expect(calls).toContain(n)
        waits.push(`${new Date(d).toISOString().slice(5, 10)} ${n.extra.kind}`)
      }
    }
    expect(all).toBe(120)
    expect(waits).toEqual(['03-10 fastSeason', '03-10 occasion', '05-14 fastSeason', '05-14 occasion', '05-19 fastBid', '05-20 fastBid'])
  }, 120_000)
})

describe('the native sides', () => {
  const APP = 'web/ios/App/App'
  const PKG = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/suhoor'
  it('iPhone: kept with the plan on the one line, settled after it and after each background read; the refresh asked for them', () => {
    const p = code(`${APP}/AlertPlan.swift`)
    const apply = p.slice(p.indexOf('@objc func apply('), p.indexOf('@objc func log('))
    expect(apply.indexOf('SuhoorPlanCore.saveMoon(moon)')).toBeLessThan(apply.indexOf('await AlertPlanner.applyNow(list)'))
    expect(apply.indexOf('await AlertPlanner.applyNow(list)')).toBeLessThan(apply.indexOf('await AlertPlanner.moonNow()'))
    const s = code(`${APP}/SuhoorAlarm.swift`)
    expect(s).toContain('guard let str = (s?.on == true ? s?.hijriUrl : nil) ?? SuhoorPlanCore.loadMoon()?.hijriUrl')
    expect(s.indexOf('SuhoorPlanCore.keepGlobal(n, at: now)')).toBeLessThan(s.indexOf('await AlertSerial.run { await AlertPlanner.moonNow() }'))
    expect(code(`${APP}/MuslimBackground.swift`)).toContain('SuhoorPlanCore.moonRefreshAt(SuhoorPlanCore.loadMoon(), now:')
  })
  it('Android: the offset read for them with the suhoor off too, then settled; the refresh has its own request', () => {
    const st = code(`${PKG}/SuhoorStore.java`)
    expect(st).toContain('if (url.isEmpty()) url = FastingMoon.url(ctx);')
    const r = code(`${PKG}/SuhoorReceiver.java`)
    expect(r.indexOf('SuhoorStore.readGlobal(ctx);')).toBeLessThan(r.indexOf('FastingMoon.settle(ctx);'))
    expect(code(`${PKG}/FastingMoon.java`)).toContain('0x53480001')
    expect(code(`${PKG}/SuhoorAlarmPlugin.java`)).toContain('FastingMoon.keep(getContext(), call.getData());')
  })
})
