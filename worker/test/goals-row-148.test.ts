// «أهدافي» in the first row of «يومك»'s tiles (Ramadan 1.4.0; topics/goals.md (د), r140 spec §6; Talal's question 1):
// off as in build 43 until he approves (the first row is inside the locked first screen), (أ) fourth or (ب) first by
// ?goalsRow= for the boards and the shots; a reader who rearranged is never reordered, but for one move of «أهدافي» into
// the first row while the choice is on.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const mem = new MemStorage()
vi.stubGlobal('localStorage', mem)
afterAll(() => vi.unstubAllGlobals())
const M = await import('../../web/src/v2/daily/shortcuts/model')
const ROOT = path.resolve(import.meta.dirname, '../..')

beforeEach(() => mem.clear())

describe('the choice', () => {
  it('first by default (Talal 12 Dec 18:00, recs-1212 no. 11): «أهدافي» opens the first row; ?goalsRow=off gives the order of build 43', () => {
    expect(M.GOALS_ROW).toBe('first')
    expect(M.goalsRow('')).toBe('first')
    expect(M.goalsRow('?goalsRow=off')).toBe('off')
    expect(M.SHORTCUT_IDS).toEqual(M.orderFor('first'))
    expect(M.SHORTCUT_IDS[0]).toBe('goals')
    expect(M.orderFor('off')).toEqual(['names', 'prayerLesson', 'wuduLesson', 'adhkar', 'qibla', 'tasbih', 'quran', 'goals', 'times', 'calendar', 'mosques', 'ask'])
  })
  it('(أ) fourth: «أهدافي» closes the first row, «الأذكار» first behind it; (ب) first', () => {
    expect(M.orderFor('fourth')).toEqual(['names', 'prayerLesson', 'wuduLesson', 'goals', 'adhkar', 'qibla', 'tasbih', 'quran', 'times', 'calendar', 'mosques', 'ask'])
    expect(M.orderFor('first')).toEqual(['goals', 'names', 'prayerLesson', 'wuduLesson', 'adhkar', 'qibla', 'tasbih', 'quran', 'times', 'calendar', 'mosques', 'ask'])
    expect(M.goalsRow('?goalsRow=fourth')).toBe('fourth')
    expect(M.goalsRow('?goalsRow=first')).toBe('first')
    expect(M.goalsRow('?goalsRow=nonsense')).toBe('first')
    for (const r of ['off', 'fourth', 'first'] as const) expect([...M.orderFor(r)].sort()).toEqual([...M.DEFAULT_ORDER].sort())
  })
})

describe('a reader who rearranged', () => {
  const mine = ['quran', 'times', 'names', 'tasbih', 'adhkar', 'goals', 'qibla', 'prayerLesson', 'wuduLesson', 'calendar', 'mosques', 'ask'] as const
  it('with the choice off: nothing moves, nothing stored', () => {
    mem.setItem(M.ORDER_KEY, JSON.stringify(mine))
    expect(M.loadOrder(M.DEFAULT_ORDER, 'off')).toEqual(mine)
    expect(mem.getItem(M.GOALS_MOVED_KEY)).toBeNull()
  })
  it('on: «أهدافي» moved once into the first row, the rest in the reader’s order; never again after', () => {
    mem.setItem(M.ORDER_KEY, JSON.stringify(mine))
    const a = M.loadOrder(M.orderFor('fourth'), 'fourth')
    expect(a.slice(0, 4)).toEqual(['quran', 'times', 'names', 'goals'])
    expect(a.filter((x) => x !== 'goals')).toEqual(mine.filter((x) => x !== 'goals'))
    expect(JSON.parse(mem.getItem(M.ORDER_KEY)!)).toEqual(a)
    // the reader puts it back at the end: it stays there
    const back = M.moveItem(a, 3, 11)
    M.saveOrder(back, M.orderFor('fourth'))
    expect(M.loadOrder(M.orderFor('fourth'), 'fourth')).toEqual(back)
  })
  it('the default (first): a rearranged reader gets «أهدافي» first, once, the rest in his order', () => {
    mem.setItem(M.ORDER_KEY, JSON.stringify(mine))
    const a = M.loadOrder()
    expect(a[0]).toBe('goals')
    expect(a.slice(1)).toEqual(mine.filter((x) => x !== 'goals'))
    expect(mem.getItem(M.GOALS_MOVED_KEY)).toBe('1')
  })
  it('already in the first row: left where it is; (ب) moves it first', () => {
    const early = ['goals', ...mine.filter((x) => x !== 'goals')]
    expect(M.goalsIntoFirstRow(early as never, 'fourth')).toBe(early)
    expect(M.goalsIntoFirstRow(mine as never, 'first')[0]).toBe('goals')
  })
  it('a reader who never rearranged has nothing stored and nothing written', () => {
    expect(M.loadOrder(M.orderFor('fourth'), 'fourth')).toEqual(M.orderFor('fourth'))
    expect(mem.getItem(M.ORDER_KEY)).toBeNull()
    expect(mem.getItem(M.GOALS_MOVED_KEY)).toBeNull()
  })
})

it('the lock untouched: no approval line for it, its images as they were', () => {
  const lock = fs.readFileSync(path.join(ROOT, 'web/e2e/first-screen-lock.json'), 'utf8')
  expect(lock).not.toMatch(/goalsRow|أهدافي في الصف الأول/)
})
