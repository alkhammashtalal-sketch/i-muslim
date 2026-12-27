// The independent review of the whole of 1.4.0 (9.1, 27 December 2026), its web part: what a phone could not have been
// given from the server. Each case fails on f23436f23.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBackup, parseBackup } from '../../web/src/storage/backup'
import * as K from '../../web/src/v2/ramadan/khatma'
import { khatmaCard, khatmaSaved, planShown } from '../../web/src/v2/daily/ramadan/parts/model'
import { ramadanShownState } from '../../web/src/v2/daily/ramadan/ramadan-model'
import { upcoming } from '../../web/src/v2/polish/calendar/cal-premium-model'
import { pageOf, portions } from '../../web/src/v2/reading/meta'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

describe('the backup file is taken back with every value the app itself writes', () => {
  it('a value kept as a plain word no longer makes the whole file «not a backup»: the app\'s own keys, there and back', () => {
    // where each is written: the Eid day its gold fell and the look turned off (occasions-art/look.ts), a share card's
    // design, size and face (cards/CardsSheet.tsx)
    for (const [f, k] of [['v2/occasions-art/look.ts', 'muslim.occasions.glitter.v1'], ['v2/occasions-art/look.ts', 'muslim.occasions.look.v1'], ['v2/cards/CardsSheet.tsx', 'muslim.cards.style.v1']]) expect(read(`web/src/${f}`), k).toContain(k)
    const kept = new Map([['muslim.occasions.glitter.v1', 'eidFitr:2027-3-9'], ['muslim.occasions.look.v1', 'off'], ['muslim.cards.style.v1', 'manuscript'], ['muslim.goals.v1', '[]']])
    expect(parseBackup(JSON.stringify(makeBackup(kept)))).toMatchObject({ ok: true, keys: 4, data: Object.fromEntries(kept) })
  })
  it('a broken value is still refused', () => {
    for (const v of ['{"a":', 'two words', '<b>x</b>', 'x'.repeat(65)]) expect(parseBackup(JSON.stringify({ format: 'muslim-backup', v: 1, created: '2027-03-09T08:00:00.000Z', data: { 'muslim.goals.v1': v } })), v).toEqual({ ok: false, reason: 'value' })
  })
})

describe('the Hijri day set in the settings moves the home under them', () => {
  it('one hook, listening; the home\'s card and the Name\'s card take it and keep no copy', () => {
    const hook = read('web/src/v2/daily/hijri-offset.ts')
    expect(hook).toContain("window.addEventListener('muslim:hijri', again)")
    expect(hook).toContain('setUser(loadHijriOffset())')
    for (const f of ['web/src/v2/home/DayCard.tsx', 'web/src/v2/daily/names/NameCard.tsx']) {
      expect(read(f), f).not.toContain('function useHijriOffset')
      expect(read(f), f).toMatch(/import \{ useHijriOffset \} from '[./a-z]*hijri-offset'/)
    }
  })
})

describe('iOS 15.0 to 15.3: what the engine lacks is there before the app', () => {
  it('at, findLast and findLastIndex where they are missing, as the engine\'s own; nothing replaced where they are', async () => {
    const { oldEngine } = await import('../../web/src/old-engine')
    const array = {} as Record<string, (...a: unknown[]) => unknown>
    const string = {} as Record<string, (...a: unknown[]) => unknown>
    oldEngine(array, string)
    const a = [3, 8, 5, 8, 1]
    for (const n of [0, 2, -1, -5, -6, 9, 1.7]) expect(array.at.call(a, n), String(n)).toBe(a.at(n))
    expect(string.at.call('مسلم', -1)).toBe('م')
    expect(array.findLastIndex.call(a, (x: number) => x === 8)).toBe(3)
    expect(array.findLast.call(a, (x: number) => x > 9)).toBeUndefined()
    expect(array.findLastIndex.call([], () => true)).toBe(-1)
    const own = () => 'own'
    const has = { at: own }
    oldEngine(has, {})
    expect(has.at).toBe(own)
  })
  it('first in the app\'s entry, and the Ramadan page needs none of them', () => {
    const entry = read('web/src/main-native.tsx')
    expect(entry.match(/^import .*$/m)![0]).toBe("import './old-engine'")
    expect(read('web/src/v2/ramadan/khatma.ts')).not.toContain('findLast')
    for (let i = 0; i < 30; i++) expect(K.todayPortion({ days: 30, done: i })!.page).toBe(pageOf(...portions(30)[i].from))
  })
})

describe('a page left open past midnight writes on the new day', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  it('no screen of the goals, the fasts to make up or the plan reads its day once', () => {
    for (const f of ['v2/daily/Goals.tsx', 'v2/polish/goals/use-goals.tsx', 'v2/wird/Qada.tsx', 'v2/wird/WirdCard.tsx', 'v2/wird/FiveMinutes.tsx', 'v2/wird/WirdPlan.tsx', 'v2/polish/goals/WirdPlanPremium.tsx', 'theme/plan/PlanInk.tsx']) {
      const s = read(`web/src/${f}`)
      expect(s, f).toContain('const today = useToday()')
      expect(s, f).not.toMatch(/^ {2}const today = localDay\(\)$/m)
    }
    expect(read('web/src/v2/wird/WirdCard.tsx')).toContain('duePages() : []), [plan, today])')
    expect(read('web/src/v2/wird/FiveMinutes.tsx')).toContain('duePages(), [today])')
    const h = read('web/src/v2/daily/use-today.ts')
    for (const w of ["'visibilitychange'", "'resume'", "'pageshow'", 'setInterval(tick, 30_000)']) expect(h).toContain(w)
  })
  it('in the two Ramadan cards the hook stands before every return', () => {
    const s = read('web/src/v2/wird/Qada.tsx')
    for (const part of s.split('export function ').filter((x) => x.includes('useToday()'))) expect(part.indexOf('useToday()')).toBeLessThan(part.indexOf('return null'))
  })
})

describe('«أكمل من حيث وقفت» goes on from the place, and ends with the month', () => {
  const span = (left: number) => ({ year: 1448, first: '2027-02-08', last: '2027-03-09', days: 30, left })
  const today = (left: number) => new Date(Date.UTC(2027, 2, 9) - (left - 1) * 86_400_000).toISOString().slice(0, 10)
  const none = { kind: 'none' } as never
  it('half the Mushaf read and ten days left: from page 302, about 32 a day, done on the last', () => {
    const ward = { days: 30, done: 15, reminder: false }
    const plan = planShown(none, span(10), { count: 1, fresh: false }, ward)
    expect(plan.every).toBe(10)
    expect(plan.pages).toBeLessThanOrEqual(32)
    const w = { ...ward, ...khatmaSaved({ ward, goals: [], span: span(10), state: none, choice: { count: 1, fresh: false }, title: 'ختمة رمضان', today: today(10), at: '21:30', rings: false }).ward! }
    const at = pageOf(...K.placeOf(ward))
    // it opened at page 243 and asked 61 a day
    expect(K.todayPortion(w)!.page).toBeGreaterThanOrEqual(287)
    expect(K.todayPortion(w)!.page).toBeLessThanOrEqual(at)
    expect(portions(w.days).length - w.done).toBeLessThanOrEqual(10)
  })
  it('for every place and every number of days: never ahead of the place, near behind it, done in time', () => {
    let worst = 0
    let sum = 0
    let n = 0
    for (const days of [7, 15, 30, 60]) for (let done = 1; done < portions(days).length; done++) for (let left = 3; left <= 30; left++) {
      const ward = { days, done, reminder: false }
      const plan = K.goOnPlan(ward, left)
      const w = K.startKhatma(ward, plan, false)
      const from = K.todayPortion(w)!.page
      const at = pageOf(...K.placeOf(ward))
      expect(from <= at && at - from <= plan.pagesPerDay, `${days} ${done} ${left}: ${from} ${at}`).toBe(true)
      expect(portions(w.days).length - w.done, `${days} ${done} ${left}`).toBeLessThanOrEqual(left)
      worst = Math.max(worst, (at - from) / plan.pagesPerDay)
      sum += at - from
      n++
    }
    // never a whole day behind, eight pages on the whole
    expect(worst).toBeLessThan(1)
    expect(K.goOnPlan({ days: 30, done: 29, reminder: false }, 10).every).toBeLessThanOrEqual(60)
    expect(sum / n).toBeLessThan(9)
  })
  it('the running plan is said in the days it has, and an edit of its reminder leaves it as it stands', () => {
    const ward = { days: 30, done: 15, reminder: false }
    const saved = khatmaSaved({ ward, goals: [], span: span(10), state: none, choice: { count: 1, fresh: false }, title: 'ختمة رمضان', today: today(10), at: '21:30', rings: true })
    const state = khatmaCard(span(10), saved.goals, { ...ward, ...saved.ward! }) as { kind: string; count: number; every: number }
    expect(state).toMatchObject({ kind: 'running', count: 1, every: 10 })
  })
})

describe('a day nobody has spoken of yet', () => {
  it('the twenty-ninth of Sha\'ban: the card waits from its morning, not from Maghrib; the day before and the day after count', () => {
    const times = (d: { y: number; m: number; d: number }) => ({ fajr: Date.UTC(d.y, d.m - 1, d.d, 2, 15), sunrise: Date.UTC(d.y, d.m - 1, d.d, 3, 35), dhuhr: Date.UTC(d.y, d.m - 1, d.d, 9, 7), asr: Date.UTC(d.y, d.m - 1, d.d, 12, 19), maghrib: Date.UTC(d.y, d.m - 1, d.d, 14, 42), isha: Date.UTC(d.y, d.m - 1, d.d, 16, 12) }) as never
    const at = (iso: string) => ramadanShownState(new Date(iso), 'Asia/Riyadh', 0, false, times as never)
    for (const t of ['2027-02-06T09:00:00+03:00', '2027-02-06T16:00:00+03:00', '2027-02-06T21:00:00+03:00']) {
      expect(at(t), t).toMatchObject({ waits: true })
      expect(at(t)!.daysLeft, t).toBeUndefined()
    }
    expect(at('2027-02-05T16:00:00+03:00')).toMatchObject({ phase: 'shaban', daysLeft: 3 })
    expect(at('2027-02-07T16:00:00+03:00')).toMatchObject({ daysLeft: 1 })
  })
  it('the calendar\'s «القادم» counts nothing while the day may be the month\'s last or the Eid', () => {
    const d = new Date(2027, 2, 9, 12)
    expect(upcoming(d, 0).length).toBeGreaterThan(0)
    expect(upcoming(d, 0, undefined, true)).toEqual([])
    expect(read('web/src/v2/polish/calendar/CalendarPremium.tsx')).toContain('upcoming(today, offset, eids, unsaid)')
  })
})

describe('what the person wrote in the calendar is kept whatever the notifications answer', () => {
  it('an occasion is saved when its reminder is refused or no place is chosen; a day intended without a place too', () => {
    const dev = read('web/src/native/device.ts')
    const f = dev.slice(dev.indexOf('export function applyMyEvents'), dev.indexOf('/** A tap on the alert before the prayers'))
    expect(f).toContain("if (r !== 'ok') saveMyEvents(next)")
    expect(read('web/src/v2/polish/calendar/CalendarPremium.tsx')).toContain("then((r) => r === 'no_place' && saveSuhoorPrefs(next))")
  })
  it('«قضاء رمضان» has one count, the goals\' own', () => {
    const c = read('web/src/v2/polish/calendar/MyCalendar.tsx')
    expect(c).toContain('qadaStore.use()')
    expect(c).not.toMatch(/fasts\.owed/)
    // today's mark is «أهدافي»'s own, and a fast marked there has its day here: none is counted or taken back twice
    expect(c).toContain('const made = isToday ? day.made === key : fasts.made.includes(key)')
    expect(read('web/src/v2/wird/Qada.tsx').match(/markMade\(today, (true|false)\)/g)).toEqual(['markMade(today, false)', 'markMade(today, true)'])
  })
})
