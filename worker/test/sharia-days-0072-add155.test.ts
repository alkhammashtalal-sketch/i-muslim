// The Sharia review (add-on 0072-add155 §3.2, §3.4, §4.2):
// - no voluntary fast is named on an Eid, a Tashreeq day (the 13th of Dhul-Hijjah included) or in Ramadan, in the
//   calendar (calendar-model.ts eventsOn) or in the evening reminders (native/reminders.ts); Friday is never reminded
//   as a fast;
// - a countdown to Ramadan, an Eid or Arafah carries the calendar's line on the sighting (home/occasions.ts SIGHTED,
//   DayCard.tsx; daily/ramadan/RamadanCard.tsx);
// - a saying whose chain the review found broken reads «يُروى عن فلان، ولا يثبت».
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { eventsOn, FASTING, monthAround } from '../../web/src/v2/daily/calendar-model'
import { fastingFor, noVoluntaryFast } from '../../web/src/native/reminders'
import { SIGHTED } from '../../web/src/v2/home/occasions'
import { TODAY } from '../../web/src/v2/daily/strings-today'
import { SALAF_CARDS, salafAttribution } from '../../web/src/v2/daily/salaf/salaf-model'
import { quoteAttribution } from '../../web/src/v2/daily/names/name-card-model'

const WEB = path.resolve(import.meta.dirname, '../../web')
const keys = (m: number, d: number, wd: number) => eventsOn({ month: m, day: d }, wd).map((e) => e.key).sort()

describe('no voluntary fast on an Eid, a Tashreeq day or in Ramadan (0072-add155 §3.2)', () => {
  it('the 13th of Dhul-Hijjah is Tashreeq, not a «white day»; an Eid on a Monday is not «Monday and Thursday»', () => {
    for (let wd = 0; wd < 7; wd++) {
      expect(keys(12, 13, wd), `13 Dhul-Hijjah, weekday ${wd}`).toEqual(['tashreeq'])
      expect(keys(12, 10, wd), `Eid al-Adha, weekday ${wd}`).toEqual(['eid_adha'])
      expect(keys(10, 1, wd), `Eid al-Fitr, weekday ${wd}`).toEqual(['eid_fitr'])
      for (const d of [13, 14, 15]) expect(keys(9, d, wd).filter((k) => FASTING.has(k)), `Ramadan ${d}`).toEqual([])
    }
    // the days around keep their own marks
    expect(keys(12, 9, 1)).toEqual(['arafah', 'dhul_hijjah_ten', 'mon_thu'])
    expect(keys(1, 13, 4)).toEqual(['mon_thu', 'muharram', 'white_days'])
    expect(keys(10, 2, 1)).toEqual(['mon_thu', 'six_shawwal'])
  })

  it('a whole Hijri year (1448): no day of the Eids, of Tashreeq or of Ramadan names a fast or carries the dot', () => {
    let seen = 0
    for (let k = 0; k < 13; k++) {
      const m = monthAround(new Date(2026, 5 + k, 20), 0)
      if (!m) return // no Umm al-Qura in this engine
      for (const d of m) {
        if (d.h.year !== 1448) continue
        const forbidden = d.h.month === 9 || (d.h.month === 10 && d.h.day === 1) || (d.h.month === 12 && d.h.day >= 10 && d.h.day <= 13)
        if (!forbidden) continue
        seen++
        expect(d.fasting, `${d.h.day}/${d.h.month}`).toBe(false)
        expect(d.events.filter((e) => FASTING.has(e.key)), `${d.h.day}/${d.h.month}`).toEqual([])
      }
    }
    expect(seen).toBeGreaterThanOrEqual(33)
  })

  it('the evening reminders: never for an Eid, Tashreeq (13 Dhul-Hijjah included) or Ramadan, and never for a Friday', () => {
    for (const h of [{ day: 1, month: 10 }, { day: 10, month: 12 }, { day: 11, month: 12 }, { day: 12, month: 12 }, { day: 13, month: 12 }, { day: 14, month: 9 }]) expect(noVoluntaryFast(h), `${h.day}/${h.month}`).toBe(true)
    expect(noVoluntaryFast({ day: 14, month: 12 })).toBe(false)
    const on = { fastBid: true, fastMonThu: true }
    // every evening of 2027: the reminder is for the next day, never a Friday as Monday or Thursday
    for (let i = 0; i < 365; i++) {
      const d = new Date(Date.UTC(2027, 0, 1 + i))
      const f = fastingFor({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }, 0, on)
      if (f.monThu) expect(['mon', 'thu']).toContain(f.monThu)
    }
    const src = fs.readFileSync(path.join(WEB, 'src/native/reminder-strings.ts'), 'utf8')
    expect(src).not.toMatch(/صم الجمعة|صيام الجمعة|صوم الجمعة/)
  })
})

describe('a countdown to Ramadan, an Eid or Arafah: the sighting decides (0072-add155 §3.4)', () => {
  it('the sighted occasions, and the calendar’s own line under them, in every language', () => {
    expect([...SIGHTED].sort()).toEqual(['arafah', 'eid_adha', 'eid_fitr', 'ramadan'])
    expect(TODAY.ar.courtLine).toContain('والعبرة في رمضان والعيدين بإعلان')
    for (const lang of Object.keys(TODAY) as (keyof typeof TODAY)[]) expect(TODAY[lang].courtLine.length, lang).toBeGreaterThan(20)
    const card = fs.readFileSync(path.join(WEB, 'src/v2/home/DayCard.tsx'), 'utf8')
    // (`unsaid`: the calendar's own 1 Shawwal or 10 Dhul-Hijjah with no announcement, the same line: item 4 of the same day)
    expect(card).toMatch(/\(unsaid \|\| \(occ && SIGHTED\.has\(occ\.occasion\.key\)\)\) && \(\s*<p className="dc-occ-note" data-near=[^\n]*data-testid="occasion-sighting">\s*\{courtLine\(lang\)\}/)
    const rm = fs.readFileSync(path.join(WEB, 'src/v2/daily/ramadan/RamadanCard.tsx'), 'utf8')
    expect(rm).toContain("{state.phase === 'shaban' && <small className=\"rm-card-note\">{courtLine(lang)}</small>}")
    // in the Kingdom the Supreme Court's announcement; elsewhere the reader's own country's (24 December 2026, item 5)
    expect(fs.readFileSync(path.join(WEB, 'src/v2/daily/court-line.ts'), 'utf8')).toMatch(/Asia\/Riyadh/)
    for (const lang of Object.keys(TODAY) as (keyof typeof TODAY)[]) expect(TODAY[lang].countryLine, lang).not.toBe(TODAY[lang].courtLine)
  })
})

describe('a saying whose chain is not established: «يُروى عن فلان، ولا يثبت» (0072-add155 §4.2)', () => {
  it('on the salaf card and in the names’ quotes; «قال» stays for a connected one', () => {
    // add-on 0072-add157 §5.1: the six such salaf cards were replaced by sayings with established chains, so none is
    // shown now (worker/test/salaf-0072.test.ts); the wording stays for any card the review marks so
    expect(SALAF_CARDS.filter((c) => c.attribution === 'yurwa')).toHaveLength(0)
    expect(salafAttribution({ ...SALAF_CARDS[0], attribution: 'yurwa', sayer: 'فلان' })).toBe('يُروى عن فلان، ولا يثبت')
    for (const c of SALAF_CARDS.filter((x) => x.attribution === 'qala')) expect(salafAttribution(c)).toBe(`قال ${c.sayer}`)
    expect(quoteAttribution({ attribution: 'yurwa', by: 'ابن عباس' })).toBe('يُروى عن ابن عباس، ولا يثبت')
    expect(quoteAttribution({ attribution: 'qala', by: 'الطبري' })).toBe('قال الطبري')
  })
})
