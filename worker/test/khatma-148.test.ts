// «ختمة رمضان» (Ramadan 1.4.0, r140 spec §4; web/src/v2/ramadan/khatma.ts): the month after both offsets, the counts,
// the split (29 and 30 days × 1–3 khatmas, never under three days), starting mid-month, keeping the place, today's
// portion, and the one goal «ختمة رمضان» with its reminder to the month's last day.
import { describe, expect, it } from 'vitest'
import * as K from '../../web/src/v2/ramadan/khatma'
import { portions } from '../../web/src/v2/reading/meta'
import { reminderOf } from '../../web/src/daily/goal-reminders'
import type { Goal } from '../../web/src/daily/goals'

describe('the month', () => {
  it('Ramadan 1448 by Umm al-Qura: 8 Feb – 9 Mar 2027 (30 days), the whole month left before it', () => {
    const s = K.ramadanSpan('2027-01-20', 0, {})!
    expect(s).toMatchObject({ year: 1448, first: '2027-02-08' })
    expect(s.days === 29 || s.days === 30).toBe(true)
    expect(s.left).toBe(s.days)
  })
  it('the offsets move it by a day; the days left count today', () => {
    expect(K.ramadanSpan('2027-01-20', 1, {})!.first).toBe('2027-02-07')
    expect(K.ramadanSpan('2027-01-20', -1, {})!.first).toBe('2027-02-09')
    const s = K.ramadanSpan('2027-02-08', 0, {})!
    expect(K.ramadanSpan('2027-02-22', 0, {})!.left).toBe(s.days - 14)
    expect(K.ramadanSpan(s.last, 0, {})!.left).toBe(1)
  })
  it('none when Ramadan is beyond 60 days', () => {
    expect(K.ramadanSpan('2026-11-01', 0, {})).toBeNull()
  })
})

describe('the plan', () => {
  it('29 and 30 days × 1–3 khatmas: one every ⌊days ÷ n⌋ days, pages to cover the Mushaf', () => {
    const want: Record<number, number[]> = { 29: [29, 14, 9], 30: [30, 15, 10] }
    for (const days of [29, 30])
      for (const n of [1, 2, 3]) {
        const p = K.khatmaPlan(days, n)
        expect(p).toMatchObject({ count: n, every: want[days][n - 1] })
        expect(p.pagesPerDay * p.every).toBeGreaterThanOrEqual(604)
        expect(p.every * n).toBeLessThanOrEqual(days)
      }
  })
  it('never under three days: the counts stop there, and a count beyond them is brought down', () => {
    expect(K.khatmaCounts(30)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(K.khatmaCounts(7)).toEqual([1, 2])
    expect(K.khatmaCounts(2)).toEqual([1])
    expect(K.khatmaPlan(7, 3)).toMatchObject({ count: 2, every: 3 })
    expect(K.khatmaPlan(2, 1)).toMatchObject({ count: 1, every: 3 })
    for (let left = 1; left <= 30; left++) for (const n of K.khatmaCounts(left)) expect(K.khatmaPlan(left, n).every).toBeGreaterThanOrEqual(3)
  })
  it('mid-month: 16 days left, two khatmas, eight days each', () => {
    const left = K.ramadanSpan('2027-02-22', 0, {})!.left
    expect(K.khatmaPlan(left, 2).every).toBe(Math.floor(left / 2))
  })
})

describe('the place', () => {
  it('«من أول المصحف»: the first portion', () => {
    expect(K.startKhatma({ days: 30, done: 12, reminder: false }, K.khatmaPlan(30, 2), true)).toEqual({ days: 15, done: 0 })
  })
  it('«أكمل من حيث وقفت»: the new portion holds the next ayah to read, never ahead of it', () => {
    for (const [days, done] of [[30, 12], [7, 3], [60, 41], [30, 1]] as const)
      for (const n of [1, 2, 3]) {
        const plan = K.khatmaPlan(30, n)
        const w = K.startKhatma({ days, done, reminder: false }, plan, false)
        const ps = portions(plan.every)
        const at = K.placeOf({ days, done })
        const cmp = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1]
        expect(w.days).toBe(plan.every)
        expect(cmp(ps[w.done].from, at)).toBeLessThanOrEqual(0)
        if (w.done + 1 < ps.length) expect(cmp(ps[w.done + 1].from, at)).toBeGreaterThan(0)
      }
  })
  it('a khatma read to its end, or not begun, starts from the beginning', () => {
    expect(K.startKhatma({ days: 30, done: 30, reminder: false }, K.khatmaPlan(30, 1), false).done).toBe(0)
    expect(K.startKhatma({ days: 30, done: 0, reminder: false }, K.khatmaPlan(30, 1), false).done).toBe(0)
  })
  it('today’s portion: from the first ayah to the ayah before the next portion; none after the last', () => {
    expect(K.todayPortion({ days: 30, done: 0 })).toMatchObject({ from: [1, 1], to: [2, 141], page: 1 })
    expect(K.todayPortion({ days: 15, done: 14 })!.to).toEqual([114, 6])
    expect(K.todayPortion({ days: 15, done: 15 })).toBeNull()
  })
})

describe('the goal «ختمة رمضان»', () => {
  const span = K.ramadanSpan('2027-02-08', 0, {})!
  it('one goal a Ramadan, its daily reminder from today to the last day, its target the month', () => {
    const g = K.withKhatmaGoal([], span, 'ختمة رمضان', '2027-02-10', '20:30', new Date('2027-02-10T10:00:00Z'))
    expect(g).toHaveLength(1)
    expect(g[0]).toMatchObject({ id: 'ramadan-khatma-1448', title: 'ختمة رمضان', target: span.days, doneDays: [] })
    expect(reminderOf(g[0])).toMatchObject({ on: true, times: ['20:30'], repeat: 'daily', start: '2027-02-10', span: { kind: 'range', from: '2027-02-10', to: span.last } })
  })
  it('again: the same goal updated, its marks and its time kept, another goal untouched, a free slot', () => {
    const other: Goal = { id: 'g1', title: 'x', createdAt: '2027-01-01', doneDays: [], reminder: { on: true, times: ['09:00'], repeat: 'daily', weekdays: [], start: '2027-01-01', span: { kind: 'none' }, style: 'alarm', sound: 'calm', message: '', slot: 0 } }
    const a = K.withKhatmaGoal([other], span, 'ختمة رمضان', '2027-02-08', '20:30')
    expect(reminderOf(a[1])!.slot).toBe(1)
    const marked = a.map((g) => (g.id === 'ramadan-khatma-1448' ? { ...g, doneDays: ['2027-02-08'] } : g))
    const b = K.withKhatmaGoal(marked, span, 'Ramadan khatma', '2027-02-12', '05:00')
    expect(b).toHaveLength(2)
    expect(b[0]).toBe(other)
    expect(b[1]).toMatchObject({ title: 'Ramadan khatma', doneDays: ['2027-02-08'] })
    expect(reminderOf(b[1])).toMatchObject({ times: ['20:30'], slot: 1, start: '2027-02-12' })
  })
})
