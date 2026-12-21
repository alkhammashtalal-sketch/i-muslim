// Ramadan 1.4.0, the rest (ramadan-rest-1221; relay/w1/0072-review-queue/r140/remaining-1221.md): the Ramadan pieces
// with no screen of their own read the occasions engine (web/src/occasions/engine.ts), never a fixed date:
//   - «ختمة رمضان»'s month (v2/ramadan/khatma.ts ramadanSpan) is the engine's Ramadan days, and the server's kill switch
//     takes the plan away;
//   - «أفطرت اليوم؟» and «قضاء الصيام» in «أهدافي» (v2/wird/Qada.tsx ramadanToday) show in Ramadan only while the engine
//     has it on;
//   - the defaults Talal settled on 12 Dec 18:00 (recs-1212 nos. 11–13) stay one constant each.
import { afterEach, describe, expect, it, vi } from 'vitest'

const server = vi.hoisted(() => ({ occasions: {} as Record<string, { on?: boolean }> }))
vi.mock('../../web/src/v2/daily/store', async (orig) => {
  const real = await orig<typeof import('../../web/src/v2/daily/store')>()
  return { ...real, lastServerHijri: () => ({ offset: 0, occasions: server.occasions, at: null }) }
})

import * as K from '../../web/src/v2/ramadan/khatma'
import { occasionOnDay } from '../../web/src/occasions/engine'
import { ramadanToday } from '../../web/src/v2/wird/Qada'
import { GOALS_ROW } from '../../web/src/v2/daily/shortcuts/model'
import { REVIEW_CAP_DAYS } from '../../web/src/native/review-rules'
import { HIJRI_RANGE } from '../../web/src/v2/daily/hijri-adjust'
import { SUHOOR_DEFAULTS, SUHOOR_DEFAULT_MINUTES } from '../../web/src/native/suhoor'

const ymd = (s: string) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) })
const next = (s: string, n = 1) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n)).toISOString().slice(0, 10)

afterEach(() => {
  server.occasions = {}
})

describe('«ختمة رمضان» reads the occasions engine', () => {
  it('its month is the engine’s Ramadan days, under every offset the server and the person may give', () => {
    for (const offset of [-2, -1, 0, 1, 2]) {
      const s = K.ramadanSpan('2027-01-20', offset)!
      expect(s.year).toBe(1448)
      // every day of the span is Ramadan to the engine, and the day before and after are not
      for (let d = s.first; d <= s.last; d = next(d)) expect(occasionOnDay('ramadan', ymd(d), offset)).toBe(true)
      expect(occasionOnDay('ramadan', ymd(next(s.first, -1)), offset)).toBe(false)
      expect(occasionOnDay('ramadan', ymd(next(s.last)), offset)).toBe(false)
    }
  })
  it('the same month as before when the server says nothing (no change outside the kill switch)', () => {
    expect(K.ramadanSpan('2027-01-20', 0, {})).toEqual(K.ramadanSpan('2027-01-20', 0))
    expect(K.ramadanSpan('2027-02-22', 0, { ramadan: { on: true } })).toEqual(K.ramadanSpan('2027-02-22', 0))
  })
  it('the server’s kill switch for «ramadan» takes the plan away, before and inside the month', () => {
    expect(K.ramadanSpan('2027-01-20', 0, { ramadan: { on: false } })).toBeNull()
    expect(K.ramadanSpan('2027-02-22', 0, { ramadan: { on: false } })).toBeNull()
  })
  it('turning off the last ten alone leaves the whole month to the plan', () => {
    expect(K.ramadanSpan('2027-02-22', 0, { lastTen: { on: false } })).toEqual(K.ramadanSpan('2027-02-22', 0))
  })
})

describe('«أفطرت اليوم؟» and «قضاء الصيام» read the occasions engine', () => {
  it('a Ramadan date shows them while the engine has Ramadan on', () => {
    expect(ramadanToday({ month: 9 })).toBe(true)
  })
  it('the server’s kill switch hides them', () => {
    server.occasions = { ramadan: { on: false } }
    expect(ramadanToday({ month: 9 })).toBe(false)
  })
  it('outside Ramadan nothing changes: never shown by the engine', () => {
    for (const month of [1, 8, 10, 12]) expect(ramadanToday({ month })).toBe(false)
    expect(ramadanToday(null)).toBe(false)
  })
})

describe('the defaults, one constant each (remaining-1221.md)', () => {
  it('Q1 «أهدافي» first, Q4 120 days, Q8 ±2: Talal approved recs-1212 nos. 11–13 on 12 Dec 18:00', () => {
    expect(GOALS_ROW).toBe('first')
    expect(REVIEW_CAP_DAYS).toBe(120)
    expect(HIJRI_RANGE).toBe(2)
  })
  it('Q2 45 minutes and Q3 off: the spec’s defaults, still waiting for Talal', () => {
    expect(SUHOOR_DEFAULT_MINUTES).toBe(45)
    expect(SUHOOR_DEFAULTS.on).toBe(false)
  })
})
