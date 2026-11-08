// «النوم على السنة» (add-on 0072-add84; batch 1.2 by add-on 0072-add96 §4): the night's plan from the device's times,
// and the six hadiths the coordinator approved for it, checked in our data (sahih, accepted tier, not mawquf).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { addDays } from '../../web/src/native/bells'
import { dayTimes, ymdIn } from '../../web/src/daily/prayer'
import { beforeIsha, NAP_AFTER_DHUHR_MS, planNight, readSleep, SLEEP_DEFAULTS, type SleepPrefs } from '../../web/src/native/sleep-plan'
import { hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const opts = { method: 'UmmAlQura' as const, asr: 'shafi' as const }
const day = ymdIn(new Date('2026-11-02T09:00:00Z'), RIYADH.timeZone)
const tonight = dayTimes(RIYADH, day, opts)
const tomorrow = dayTimes(RIYADH, addDays(day, 1), opts)
const H = 3_600_000
const p = (o: Partial<SleepPrefs>): SleepPrefs => ({ ...SLEEP_DEFAULTS, on: true, ...o })

describe('the choice', () => {
  it('off by default, 7 hours, waking at the adhan; anything unknown read as the default', () => {
    expect(SLEEP_DEFAULTS).toEqual({ on: false, hours: 7, wake: 'adhan', beforeMin: 30 })
    expect(readSleep(null)).toEqual(SLEEP_DEFAULTS)
    expect(readSleep({ on: true, hours: 7.5, wake: 'lastThird', beforeMin: 45 })).toEqual({ on: true, hours: 7.5, wake: 'lastThird', beforeMin: 45 })
    expect(readSleep({ hours: 13, wake: 'noon' as never, beforeMin: 7 })).toEqual(SLEEP_DEFAULTS)
  })
})

describe('the plan (Riyadh, the night of 2 November 2026)', () => {
  it('waking at the adhan: bed the hours before the next Fajr, no nap', () => {
    const r = planNight(p({ hours: 7 }), tonight, tomorrow)
    expect(r.wake).toBe(tomorrow.fajr.getTime())
    expect(r.wake - r.bed).toBe(7 * H)
    expect(r.bed).toBeGreaterThan(tonight.isha.getTime())
    expect(r).toMatchObject({ shortMs: 0, nap: null })
  })

  it('before Fajr by the chosen minutes', () => {
    const r = planNight(p({ wake: 'beforeFajr', beforeMin: 45 }), tonight, tomorrow)
    expect(r.wake).toBe(tomorrow.fajr.getTime() - 45 * 60_000)
  })

  it('the last third: adhan’s start of tonight’s last third (Maghrib to the next Fajr)', () => {
    const r = planNight(p({ wake: 'lastThird', hours: 6 }), tonight, tomorrow)
    expect(r.wake).toBe(tonight.lastThird.getTime())
    const night = tomorrow.fajr.getTime() - tonight.maghrib.getTime()
    expect(Math.abs(tomorrow.fajr.getTime() - night / 3 - r.wake)).toBeLessThan(60_000)
  })

  it('never to bed before Isha (6365): a night too short gives bed at Isha and the rest as a nap after Dhuhr', () => {
    const r = planNight(p({ wake: 'lastThird', hours: 10 }), tonight, tomorrow)
    expect(r.bed).toBe(tonight.isha.getTime())
    expect(r.shortMs).toBe(10 * H - (r.wake - r.bed))
    expect(r.shortMs).toBeGreaterThan(0)
    expect(r.nap).toEqual({ at: tomorrow.dhuhr.getTime() + NAP_AFTER_DHUHR_MS, ms: r.shortMs })
  })

  it('a bedtime between Maghrib and Isha is noted, before Maghrib or after Isha is not', () => {
    const m = tonight.maghrib.getTime()
    const i = tonight.isha.getTime()
    expect(beforeIsha(m + 10 * 60_000, tonight)).toBe(true)
    expect(beforeIsha(i, tonight)).toBe(false)
    expect(beforeIsha(m - 60_000, tonight)).toBe(false)
  })
})

describe.skipIf(!fs.existsSync(HADITH))('the evidence of add-on 0072-add84, in our data', () => {
  it('6365, 4538, 65911, 6967, 65888 agreed upon, 5941 sahih: accepted Arabic rows, not mawquf', () => {
    const want: Record<string, string> = { '6365': 'متفق عليه', '4538': 'متفق عليه', '65911': 'متفق عليه', '6967': 'متفق عليه', '65888': 'متفق عليه', '5941': '' }
    const rows = new Map<string, { tier: string; grade: string; attribution: string; mawquf?: boolean }>()
    for (const line of hadithLinesOf(Object.keys(want))) {
      if (!line) continue
      const r = JSON.parse(line)
      if (String(r.id) in want && (r.lang ?? 'ar') === 'ar') rows.set(String(r.id), r)
    }
    for (const [id, att] of Object.entries(want)) {
      const r = rows.get(id)
      expect(r, id).toBeTruthy()
      expect(['1', '2', '3'], id).toContain(r!.tier)
      expect(r!.grade, id).toBe('صحيح')
      expect(r!.mawquf ?? false, id).toBe(false)
      if (att) expect(r!.attribution, id).toBe(att)
    }
  })
})
