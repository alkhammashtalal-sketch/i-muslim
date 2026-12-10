// The rating request in Ramadan 1.4.0 (relay/w1/topics/rating.md (ب); r140 spec §7; web/src/native/review-rules.ts):
// two new moments (a goal's day done, the five prayers of a day), every moment after the seventh day of use and five
// opens on different days, the cap one constant (120, Q4 pending), and Ramadan's quiet: from a suhoor alarm to 40
// minutes after its Fajr, half an hour after an alarm was stopped; Maghrib's window is the prayer's.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import * as R from '../../web/src/native/review-rules'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const at = (day: string, hm = '12:00') => Date.parse(`${day}T${hm}:00`)
const ctx = (day: string, o: Partial<R.ReviewContext> = {}): R.ReviewContext => ({ now: at(day), today: day, native: true, firstRun: false, prayerTimes: [], ...o })
const used = (days: string[], o: Partial<R.ReviewState> = {}): R.ReviewState => days.reduce(R.noteDay, { ...R.EMPTY_REVIEW, ...o })
const five = ['2027-02-01', '2027-02-02', '2027-02-04', '2027-02-06', '2027-02-07']

describe('the moments and the wait', () => {
  it('a goal’s day done and the five prayers of a day are moments, as the lesson and the portion are', () => {
    for (const m of ['goal', 'five', 'lesson', 'ward'] as const) expect(R.reviewDecision(used(five), m, ctx('2027-02-07'))).toEqual({ ask: true })
  })
  it('the seventh day of use and five opens on different days, whatever the moment', () => {
    // six days of use
    expect(R.reviewDecision(used(five.slice(0, 4).concat('2027-02-06')), 'goal', ctx('2027-02-06'))).toEqual({ ask: false, why: 'settling' })
    // the seventh day, four opens
    expect(R.reviewDecision(used(['2027-02-01', '2027-02-03', '2027-02-05', '2027-02-07']), 'five', ctx('2027-02-07'))).toEqual({ ask: false, why: 'settling' })
    // opens counted since the first use, not only in the kept fourteen
    const long = used(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'])
    const later = R.noteDay({ ...long, days: [] }, '2027-03-01')
    expect(later.opens).toBe(5)
    expect(R.reviewDecision(later, 'goal', ctx('2027-03-01'))).toEqual({ ask: true })
    // the same day opened again counts once
    expect(R.noteDay(R.noteDay(R.EMPTY_REVIEW, '2027-02-01'), '2027-02-01').opens).toBe(1)
  })
  it('one constant for the cap: 120 days (rating.md says 90, Talal’s question 4)', () => {
    expect(R.REVIEW_CAP_DAYS).toBe(120)
    expect(R.REVIEW_CAP_MS).toBe(R.REVIEW_CAP_DAYS * 86_400_000)
    // the number in code once: the constant (the rest are comments)
    const code = (read('web/src/native/review-rules.ts') + read('web/src/native/review.ts')).split('\n').filter((l) => !/^\s*(\/\/|\/\*\*|\*)/.test(l))
    expect(code.filter((l) => /\b120\b/.test(l))).toEqual(['export const REVIEW_CAP_DAYS = 120'])
  })
})

describe('Ramadan’s quiet', () => {
  const s = used(five)
  const day = '2027-02-07'
  const fajr = at(day, '05:20')
  const suhoor = [{ at: fajr - 45 * 60_000, fajr }]
  it('from the suhoor alarm to 40 minutes after its Fajr', () => {
    for (const t of [suhoor[0].at, fajr - 60_000, fajr + 20 * 60_000, fajr + R.SUHOOR_AFTER_FAJR_MS]) expect(R.reviewDecision(s, 'five', ctx(day, { now: t, suhoor }))).toEqual({ ask: false, why: 'suhoor' })
    for (const t of [suhoor[0].at - 60_000, fajr + R.SUHOOR_AFTER_FAJR_MS + 60_000]) expect(R.reviewDecision(s, 'five', ctx(day, { now: t, suhoor }))).toEqual({ ask: true })
    expect(R.inSuhoorWindow(fajr, [])).toBe(false)
  })
  it('half an hour after an alarm was stopped', () => {
    const now = at(day, '21:00')
    expect(R.reviewDecision({ ...s, alarmStop: now - 10 * 60_000 }, 'goal', ctx(day, { now }))).toEqual({ ask: false, why: 'alarm' })
    expect(R.reviewDecision({ ...s, alarmStop: now - R.ALARM_STOP_MS }, 'goal', ctx(day, { now }))).toEqual({ ask: true })
  })
  it('Maghrib from 10 minutes before to 40 after: the prayer’s own window', () => {
    const maghrib = at(day, '18:05')
    expect(R.reviewDecision(s, 'goal', ctx(day, { now: maghrib - 10 * 60_000, prayerTimes: [maghrib] }))).toEqual({ ask: false, why: 'prayer' })
    expect(R.reviewDecision(s, 'goal', ctx(day, { now: maghrib + 40 * 60_000, prayerTimes: [maghrib] }))).toEqual({ ask: false, why: 'prayer' })
  })
  it('the record keeps the opens and the last stop; an old record reads its opens from its days', () => {
    const x = used(five, { alarmStop: 9 })
    expect(R.parseReview(JSON.stringify(x))).toEqual(x)
    expect(R.parseReview(JSON.stringify({ days: five })).opens).toBe(5)
  })
})

describe('wired', () => {
  it('a goal ticked done, the fifth prayer marked; the suhoor’s alarms in the decision, loaded only when asked', () => {
    expect(read('web/src/v2/daily/Goals.tsx')).toContain("if (!done) reviewMoment('goal')")
    expect(read('web/src/v2/daily/Prayed.tsx')).toContain("if (!done && next.full.includes(day) && !log.full.includes(day)) reviewMoment('five')")
    const r = read('web/src/native/review.ts')
    expect(r).toContain("await import('./suhoor')")
    expect(r).not.toMatch(/^import .* from '\.\/suhoor'/m)
    expect(r).toContain('suhoor: await suhoorTimes(now)')
    expect(r).toContain('export function noteAlarmStop(')
    // the native stop brought in before each decision (the coordinator's risk 1)
    expect(r).toContain('await syncAlarmStop()\n    const d = await decideNow(moment)')
    expect(r).toContain("m.SuhoorAlarm.lastStop()")
    expect(read('web/src/native/suhoor-device.ts')).toContain('lastStop(): Promise<{ at: number | null }>')
  })
})
