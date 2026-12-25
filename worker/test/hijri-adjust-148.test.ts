// «ضبط التاريخ الهجري» (Ramadan 1.4.0, r140 spec §5; web/src/v2/daily/hijri-adjust.ts): the one model for the calendar's
// sheet and the Settings row (±2 by a day, Q8 pending), one store, and its change re-plans the suhoor: the offset reaches
// suhoorSide through the alerts' context and the «muslim:hijri» event plans again.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
const events: string[] = []
vi.stubGlobal('window', { dispatchEvent: (e: Event) => events.push(e.type) })
afterAll(() => vi.unstubAllGlobals())

const A = await import('../../web/src/v2/daily/hijri-adjust')
const { loadHijriOffset, saveHijriOffset } = await import('../../web/src/v2/daily/store')
const S = await import('../../web/src/native/suhoor')
const { eidsOf } = await import('../../web/src/occasions/eid-rule')
const { RAMADAN_PARTS } = await import('../../web/src/v2/daily/ramadan/parts/strings')
const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('the choices', () => {
  it('±2 by one day: at the ends the step out is disabled, «بلا ضبط» pressed at 0', () => {
    expect(A.HIJRI_RANGE).toBe(2)
    expect(A.offsetChoices(0)).toEqual([
      { key: 'minus', value: -1, disabled: false },
      { key: 'reset', value: 0, disabled: false, pressed: true },
      { key: 'plus', value: 1, disabled: false },
    ])
    expect(A.offsetChoices(2).find((c) => c.key === 'plus')!.disabled).toBe(true)
    expect(A.offsetChoices(-2).find((c) => c.key === 'minus')!.disabled).toBe(true)
    expect(A.offsetChoices(1).find((c) => c.key === 'reset')!.pressed).toBe(false)
  })
  it('the row: today after both offsets, the total clamped as the calendar’s', () => {
    const now = new Date('2027-02-08T09:00:00Z')
    expect(A.hijriRow(now, 0, 0, 'ar').todayAfter).toMatch(/^١ رمضان ١٤٤٨/)
    expect(A.hijriRow(now, -1, 0, 'ar').todayAfter).toMatch(/^٣٠ شعبان ١٤٤٨|^٢٩ شعبان ١٤٤٨/)
    expect(A.hijriRow(now, 1, 0, 'en').total).toBe(1)
    expect(A.hijriRow(now, 5, 5, 'en').total).toBe(4)
  })
})

describe('one store, and the suhoor follows it', () => {
  it('the same key as the calendar’s sheet; saving it tells the widgets and the alerts', () => {
    saveHijriOffset(1)
    expect(localStorage.getItem('muslim.hijri.offset.v1')).toBe('1')
    expect(loadHijriOffset()).toBe(1)
    expect(events).toEqual(['muslim:widgets', 'muslim:hijri'])
    saveHijriOffset(9)
    expect(loadHijriOffset()).toBe(2)
  })
  it('«muslim:hijri» plans the alerts again, and the plan’s context hands the total offset to the suhoor', () => {
    expect(read('web/src/native/NativeDevice.tsx')).toMatch(/const hijri = \(\) => void rescheduleAlerts\(now\.current\.lang\)\s+window\.addEventListener\('muslim:hijri', hijri\)/)
    const dev = read('web/src/native/device.ts')
    expect(dev).toContain('const hijriOffset = totalOffset(userOffset, globalOffset)')
    expect(dev).toContain('const userOffset = loadHijriOffset()')
    expect(dev).toContain('const suhoor = await suhoorSide({ place, method: p.method as Method, asr: p.asr as AsrSchool, adjust: p.adjust, offset: hijriOffset')
  })
  it('a day’s offset moves the suhoor’s first night by a day, but not for a person of the Kingdom (native/suhoor.ts ramadanFast)', () => {
    const place = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
    const at = (offset: number, kingdom?: number) => S.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset, prefs: { ...S.SUHOOR_DEFAULTS, on: true }, now: new Date('2027-01-30T00:00:00Z'), ...(kingdom === undefined ? {} : { eids: { fitr: null, adha: null, kingdom } }) })[0].day
    expect(at(0)).toBe('2027-02-08')
    expect(at(1)).toBe('2027-02-07')
    expect(at(-1)).toBe('2027-02-09')
    expect([-1, 0, 1].map((user) => at(user, 0))).toEqual(['2027-02-08', '2027-02-08', '2027-02-08'])
  })
  it('and the sheet says so, to them alone: in Riyadh the alarm is not among what follows the adjustment, in Karachi it is', () => {
    const said = (zone: string) => RAMADAN_PARTS.ar[A.appliesTo(eidsOf({ offset: 0, occasions: {} }, [zone, zone]))]
    expect(said('Asia/Riyadh')).toBe('يُطبَّق على التقويم ورمضان والودجات. ومنبّه السحور في رمضان يتبع تقويم السعودية.')
    expect(said('Asia/Karachi')).toBe('يُطبَّق على التقويم ورمضان ومنبّه السحور والودجات.')
    expect(read('web/src/v2/daily/HijriAdjust.tsx')).toContain('const applies = P[appliesTo(useEids())]')
  })
})
