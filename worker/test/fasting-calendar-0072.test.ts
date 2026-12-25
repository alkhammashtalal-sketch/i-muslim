// The fasting calendar (add-on 0072-add156 §2): every kind of day over the whole Hijri year 1448 (Umm al-Qura, as the
// app reads it), the offset moving the marks, the «غدًا» line and the evening notice, the words in ten languages, and
// data/fasting-days.json letter for letter against our HadeethEnc copy (that part skipped without data/processed).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import fasting from '../../data/fasting-days.json'
import reminders from '../../data/reminders.json'
import { hijriParts } from '../../web/src/daily/hijri'
import { dayTimes } from '../../web/src/daily/prayer'
import { EXTRA_DEFAULTS, fastNotice, remindersOfDay, type ExtraReminders, type ReminderHadiths } from '../../web/src/native/reminders'
import { capital, nameOf, statusOf, tomorrowLine } from '../../web/src/v2/daily/fasting-line'
import { fastDay, fastDayLocal, fastDayYmd, hadithsOf, type FastDay } from '../../web/src/v2/daily/fasting-model'
import { FAST } from '../../web/src/v2/daily/strings-fasting'
import { SUHOOR_TEXT } from '../../web/src/native/suhoor-strings'
import { eidsOf, NO_EIDS } from '../../web/src/occasions/eid-rule'
import { hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const JSONL = path.join(ROOT, 'data/processed/hadith.jsonl')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const

type Row = { iso: string; y: number; m: number; d: number; wd: number; h: { day: number; month: number; year: number }; f: FastDay }
/** The year seen from before it, as the calendar's page counts down to an Eid: from the day before an Eid by the calendar to
 *  the day after, unannounced, nothing is said of it (occasions/eid-rule.ts; worker/test/eid-guard-1224.test.ts). */
const AHEAD = { y: 2026, m: 6, d: 1 }
/** Every day of 1448 (1 Muharram is 16 June 2026, 1 Muharram 1449 is 6 June 2027), read in UTC. */
function year(offset = 0): Row[] {
  const out: Row[] = []
  for (let k = -3; k < 360; k++) {
    const t = new Date(Date.UTC(2026, 5, 16 + k, 12))
    const h = hijriParts(t, offset, 'UTC')!
    if (h.year !== 1448) continue
    const ymd = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
    out.push({ iso: t.toISOString().slice(0, 10), ...ymd, wd: t.getUTCDay(), h, f: fastDayYmd(ymd, offset, NO_EIDS, AHEAD)! })
  }
  return out
}
const Y = year()
const at = (month: number, day: number, rows = Y) => rows.find((r) => r.h.month === month && r.h.day === day)!
const kinds = (rows: Row[]) => [...new Set(rows.map((r) => r.f.kind))]

describe('the year 1448, day by day', () => {
  it('the calendar is the one the app reads: 1448 from 16 June 2026, 355 days', () => {
    expect(Y[0].iso).toBe('2026-06-16')
    expect(Y.length).toBe(355)
    expect(at(9, 1).iso).toBe('2027-02-08')
    expect(at(12, 13).iso).toBe('2027-05-19')
  })

  it('the four days never marked carry no mark, not even the Friday hint (1 Muharram, 12 Rabi‘ I, 27 Rajab, 15 Sha‘ban)', () => {
    for (const [m, d] of [
      [1, 1],
      [3, 12],
      [7, 27],
      [8, 15],
    ])
      expect(at(m, d).f, `${d}/${m}`).toEqual({ kind: null, reasons: [], sighting: false })
  })

  it('Muharram: Tasu‘a, ‘Ashura, the month; the 9th and 10th named first', () => {
    expect(at(1, 9).f).toMatchObject({ kind: 'recommended', reasons: ['tasua', 'muharram'] })
    expect(at(1, 10).f.kind).toBe('recommended')
    expect(at(1, 10).f.reasons[0]).toBe('ashura')
    // Thursday 25 June 2026 is ‘Ashura: the weekly reason is there too, after the day's own.
    expect(at(1, 10).wd).toBe(4)
    expect(at(1, 10).f.reasons).toEqual(['ashura', 'muharram', 'mon_thu'])
    for (const r of Y.filter((r) => r.h.month === 1 && r.h.day >= 2)) expect(r.f.reasons, r.iso).toContain('muharram')
  })

  it('Monday and Thursday: recommended everywhere but Ramadan, the days not fasted and the four unmarked', () => {
    const monThu = Y.filter((r) => r.wd === 1 || r.wd === 4)
    for (const r of monThu) {
      // (the 2nd of Shawwal, unannounced, may be the Eid itself: no fast is named on it)
      const out = r.h.month === 9 || (r.h.month === 10 && r.h.day === 2) || r.f.kind === 'not' || (r.h.month === 1 && r.h.day === 1) || (r.h.month === 3 && r.h.day === 12) || (r.h.month === 7 && r.h.day === 27) || (r.h.month === 8 && r.h.day === 15)
      if (out) expect(r.f.reasons, r.iso).not.toContain('mon_thu')
      else expect(r.f, r.iso).toMatchObject({ kind: 'recommended' })
      if (!out) expect(r.f.reasons, r.iso).toContain('mon_thu')
    }
    // Monday 17 May 2027 is 11 Dhul-Hijjah: a day of Tashreeq, not a Monday fast.
    expect(at(12, 11)).toMatchObject({ iso: '2027-05-17', wd: 1, f: { kind: 'not', reasons: ['tashreeq'] } })
  })

  it('the white days 13–15 of every month but Ramadan; the 13th of Dhul-Hijjah is Tashreeq, the 14th and 15th are white days', () => {
    for (let m = 1; m <= 12; m++)
      for (const d of [13, 14, 15]) {
        const r = at(m, d)
        if (m === 9) expect(r.f.kind, `${d}/${m}`).toBe(null)
        else if (m === 12 && d === 13) expect(r.f, `${d}/${m}`).toMatchObject({ kind: 'not', reasons: ['tashreeq'] })
        else if (m === 8 && d === 15) expect(r.f.kind, `${d}/${m}`).toBe(null)
        else expect(r.f.reasons, `${d}/${m}`).toContain('white_days')
      }
    expect(at(12, 14).f.reasons[0]).toBe('white_days')
    expect(at(12, 15).f.reasons[0]).toBe('white_days')
  })

  it('Sha‘ban, then the day or two before Ramadan («إلا من وافق عادته») and the 30th, the day of doubt', () => {
    for (let d = 1; d <= 28; d++) if (d !== 15) expect(at(8, d).f.reasons, `${d}`).toContain('shaban')
    // Sha'ban 1448 has thirty days: the 29th is two days before 1 Ramadan, the 30th the day before and the day of doubt.
    expect(at(8, 30).iso).toBe('2027-02-07')
    expect(at(8, 29).f).toEqual({ kind: 'not', reasons: ['before_ramadan'], sighting: true, beforeRamadan: 2 })
    expect(at(8, 30).f).toEqual({ kind: 'not', reasons: ['doubt', 'before_ramadan'], sighting: true, beforeRamadan: 1 })
    expect(statusOf(at(8, 29).f)).toBe('notHabit')
    expect(statusOf(at(8, 30).f)).toBe('notHabit')
  })

  it('Ramadan: no mark on any day (its fast is the obligation); its first and last day say «بحسب التقويم، والعبرة بإعلان الرؤية»', () => {
    const ram = Y.filter((r) => r.h.month === 9)
    expect(ram.length).toBe(29)
    expect(kinds(ram)).toEqual([null])
    expect(ram.every((r) => r.f.reasons.length === 0)).toBe(true)
    expect(ram[0].f).toEqual({ kind: null, reasons: [], sighting: true, ramadan: 'first' })
    expect(ram[28].f).toEqual({ kind: null, reasons: [], sighting: true, ramadan: 'last' })
    expect(ram.slice(1, 28).every((r) => !r.f.sighting && !r.f.ramadan)).toBe(true)
    // Its Fridays too: no Friday hint in Ramadan.
    expect(ram.filter((r) => r.wd === 5).length).toBeGreaterThan(0)
    expect(ram.filter((r) => r.wd === 5).every((r) => r.f.kind === null)).toBe(true)
    expect(hadithsOf(ram[0].f).map((x) => x.h.id)).toEqual(['65492'])
  })

  it('Shawwal: the Eid not fasted (with the sighting line), then the six; the 2nd only once the Eid is announced, for it may be the Eid', () => {
    expect(at(10, 1).f).toEqual({ kind: 'not', reasons: ['eid_fitr'], sighting: true })
    for (let d = 3; d <= 29; d++) expect(at(10, d).f.reasons, `${d}`).toContain('six_shawwal')
    expect(at(10, 3).f.reasons[0]).toBe('six_shawwal')
    expect(at(10, 2).f).toEqual({ kind: null, reasons: [], sighting: false })
    const { y, m, d } = at(10, 1)
    expect(fastDayYmd({ y, m, d: d + 1 }, 0, { fitr: { y, m, d }, adha: null })!.reasons[0]).toBe('six_shawwal')
    // announced: «لا يُصام» with no «بحسب التقويم»
    expect(fastDayYmd({ y, m, d }, 0, { fitr: { y, m, d }, adha: null })).toEqual({ kind: 'not', reasons: ['eid_fitr'], sighting: false })
  })

  it('Dhul-Hijjah: the ten days, Arafah, the Eid and the three days of Tashreeq', () => {
    for (let d = 1; d <= 8; d++) expect(at(12, d).f.reasons[0], `${d}`).toBe('dhul_hijjah_ten')
    // Arafah 1448 is a Saturday: recommended all the same (Saturday alone is not marked either way).
    expect(at(12, 9)).toMatchObject({ wd: 6, f: { kind: 'recommended', reasons: ['arafah', 'dhul_hijjah_ten'] } })
    expect(at(12, 10).f).toEqual({ kind: 'not', reasons: ['eid_adha'], sighting: true })
    for (const d of [11, 12, 13]) expect(at(12, d).f, `${d}`).toEqual({ kind: 'not', reasons: ['tashreeq'], sighting: false })
  })

  it('Friday alone: «يُكره إفراده»; never on Thursday or Saturday; a Friday fasted with its Thursday or Saturday of the same season is not flagged', () => {
    for (const r of Y) {
      if (r.wd !== 5) expect(r.f.kind, r.iso).not.toBe('single')
      if (r.wd !== 5) expect(r.f.reasons, r.iso).not.toContain('friday')
    }
    // A plain Friday: 17 July 2026, 3 Safar.
    expect(at(2, 3)).toMatchObject({ iso: '2026-07-17', wd: 5, f: { kind: 'single', reasons: ['friday'] } })
    // Friday 21 May 2027, 15 Dhul-Hijjah, with Thursday the 14th, a white day: not flagged.
    expect(at(12, 15)).toMatchObject({ iso: '2027-05-21', wd: 5, f: { kind: 'recommended', reasons: ['white_days'] } })
    // Friday 7 May 2027, 1 Dhul-Hijjah, with Saturday the 2nd: not flagged.
    expect(at(12, 1)).toMatchObject({ wd: 5, f: { kind: 'recommended', reasons: ['dhul_hijjah_ten'] } })
    // Fridays of Muharram, Sha‘ban and Shawwal sit among days of their season: recommended, not flagged.
    for (const r of Y.filter((r) => r.wd === 5 && [1, 8, 10].includes(r.h.month) && r.f.kind === 'recommended')) expect(r.f.reasons, r.iso).not.toContain('friday')
    // The rest of the year's Fridays outside Ramadan and the seasons: each flagged.
    const plain = Y.filter((r) => r.wd === 5 && ![1, 8, 9, 10, 12].includes(r.h.month) && ![13, 14, 15].includes(r.h.day) && !(r.h.month === 3 && r.h.day === 12) && !(r.h.month === 7 && r.h.day === 27))
    expect(plain.length).toBeGreaterThan(20)
    for (const r of plain) expect(r.f, r.iso).toEqual({ kind: 'single', reasons: ['friday'], sighting: false })
  })
  it('nor is one disliked alone beside a day left without a mark for the announcement alone: the fifteenth of Dhul-Hijjah, before its word and after', () => {
    // Friday 21 May 2027 is a white day; Thursday the fourteenth may still be Tashreeq while nobody has read the month's word
    const fri = { y: 2027, m: 5, d: 21 }
    const of = (at: number | null) => fastDayYmd(fri, 0, eidsOf({ offset: 0, occasions: {}, at }, ['Asia/Riyadh', 'Asia/Riyadh']), { y: 2027, m: 5, d: 12 })
    for (const at of [null, Date.UTC(2027, 4, 11)]) expect(of(at), `${at}`).toEqual({ kind: 'recommended', reasons: ['white_days'], sighting: false })
    // and a Friday alone, of no season, is still said to be disliked alone
    expect(fastDayYmd({ y: 2027, m: 5, d: 28 }, 0, eidsOf({ offset: 0, occasions: {}, at: null }, ['Asia/Riyadh', 'Asia/Riyadh']), { y: 2027, m: 5, d: 12 })).toMatchObject({ kind: 'single', reasons: ['friday'] })
  })

  it('Saturday is never marked for being Saturday', () => {
    for (const r of Y.filter((r) => r.wd === 6)) {
      expect(r.f.kind, r.iso).not.toBe('single')
      if (r.f.kind === 'recommended') expect(r.f.reasons.length, r.iso).toBeGreaterThan(0)
    }
    // A Saturday with nothing of its own: 18 July 2026, 4 Safar.
    expect(at(2, 4)).toMatchObject({ wd: 6, f: { kind: null, reasons: [] } })
  })

  it('every kind of day is in the year', () => {
    const reasons = new Set(Y.flatMap((r) => r.f.reasons))
    for (const k of ['mon_thu', 'white_days', 'arafah', 'dhul_hijjah_ten', 'tasua', 'ashura', 'six_shawwal', 'muharram', 'shaban', 'eid_fitr', 'eid_adha', 'tashreeq', 'before_ramadan', 'doubt', 'friday'])
      expect(reasons, k).toContain(k)
    expect(Y.filter((r) => r.f.ramadan).map((r) => r.f.ramadan)).toEqual(['first', 'last'])
  })

  it('the local reading (the calendar and the date card) is the same day as the UTC one (the reminders)', () => {
    for (const r of Y.filter((_, i) => i % 7 === 0)) expect(fastDayLocal(new Date(r.y, r.m - 1, r.d, 12), 0, NO_EIDS, new Date(2026, 5, 1, 12)), r.iso).toEqual(r.f)
  })
})

describe('the offset moves the marks with the Hijri date', () => {
  // The user's ±1 (with the global one, hijri.ts totalOffset): the date of each Hijri day moves, and its mark with it.
  for (const offset of [1, -1, 2])
    it(`offset ${offset > 0 ? '+' : ''}${offset}`, () => {
      const Z = year(offset)
      for (const [m, d] of [
        [10, 1],
        [12, 9],
        [12, 10],
        [12, 13],
        [1, 10],
        [8, 30],
        [9, 1],
      ]) {
        const a = at(m, d)
        const b = at(m, d, Z)
        // A day earlier with +1, a day later with −1.
        expect(Date.parse(b.iso) - Date.parse(a.iso), `${d}/${m}`).toBe(-offset * 86_400_000)
        if (b.wd === a.wd || (m !== 12 && m !== 1)) expect(b.f.kind, `${d}/${m}`).toBe(a.f.kind)
      }
      // The Eid is not fasted on its shifted date, and the day it left is no longer the Eid.
      expect(at(10, 1, Z).f.reasons).toEqual(['eid_fitr'])
      const left = Z.find((r) => r.iso === at(10, 1).iso)!
      expect(left.f.reasons).not.toContain('eid_fitr')
    })
})

describe('the «غدًا» line: never an order, never blame', () => {
  const line = (f: FastDay, wd: number, l: (typeof LANGS)[number] = 'ar') => tomorrowLine(f, wd, l)
  it('the coordinator’s examples, letter for letter', () => {
    const monday = Y.find((r) => r.wd === 1 && r.f.reasons.length === 1 && r.f.reasons[0] === 'mon_thu')!
    expect(line(monday.f, 1)).toEqual({ text: 'غدًا الاثنين: يُستحب صيامه' })
    expect(line(at(10, 1).f, at(10, 1).wd)).toEqual({ text: 'غدًا عيد الفطر: لا يُصام', sighting: 'بحسب التقويم، والعبرة بإعلان الرؤية' })
    expect(line(monday.f, 1, 'en')).toEqual({ text: 'Tomorrow is Monday: fasting it is recommended' })
    expect(line(at(10, 1).f, at(10, 1).wd, 'en')).toEqual({ text: 'Tomorrow is Eid al-Fitr: it is not a day of fasting', sighting: 'By the calendar; the sighting’s announcement is what counts' })
  })
  it('each kind of day, in Arabic', () => {
    expect(line(at(12, 9).f, 6)!.text).toBe('غدًا يوم عرفة: يُستحب صيامه')
    expect(line(at(1, 10).f, 4)!.text).toBe('غدًا عاشوراء: يُستحب صيامه')
    expect(line(at(1, 9).f, 3)!.text).toBe('غدًا تاسوعاء: يُستحب صيامه')
    expect(line(at(5, 14).f, at(5, 14).wd)!.text).toBe('غدًا من الأيام البيض: يُستحب صيامه')
    expect(line(at(10, 5).f, at(10, 5).wd)!.text).toBe('غدًا من شوال: يُستحب صيام ستة أيام منه')
    expect(line(at(8, 3).f, at(8, 3).wd)!.text).toBe('غدًا من شعبان: يُستحب الإكثار من الصيام فيه')
    expect(line(at(1, 20).f, at(1, 20).wd)!.text).toBe('غدًا من شهر الله المحرم: يُستحب الإكثار من الصيام فيه')
    expect(line(at(12, 3).f, at(12, 3).wd)!.text).toBe('غدًا من عشر ذي الحجة: يُستحب صيامه')
    expect(line(at(12, 10).f, 0)!.text).toBe('غدًا عيد الأضحى: لا يُصام')
    expect(line(at(12, 13).f, 3)).toEqual({ text: 'غدًا من أيام التشريق: لا يُصام' })
    expect(line(at(8, 29).f, 6)!.text).toBe('غدًا قبل رمضان بيومين: لا يُصام إلا لعادة أو قضاء أو نذر')
    // (the council's Sharia critic, 25 December; the suhoor alarm says the same of a day intended, suhoor-strings.ts `before`)
    expect(`${FAST.ar.status.notHabit}.`).toBe(SUHOOR_TEXT.ar.before)
    // the thirtieth of Sha'ban, once Ramadan is announced: the same ruling and the same sentence (HadeethEnc 4508)
    expect(line(at(8, 30).f, 0)!.text).toBe('غدًا الثلاثون من شعبان: لا يُصام إلا لعادة أو قضاء أو نذر')
    expect(line(at(9, 1).f, 1)).toEqual({ text: 'غدًا أول رمضان: بحسب التقويم، والعبرة بإعلان الرؤية' })
    expect(line(at(9, 29).f, 1)).toEqual({ text: 'غدًا آخر رمضان: بحسب التقويم، والعبرة بإعلان الرؤية' })
    expect(line(at(2, 3).f, 5)!.text).toBe('غدًا الجمعة: يُكره إفراده بالصيام، إلا مع يوم قبله أو بعده')
    // An ordinary day: nothing.
    expect(line(at(2, 4).f, 6)).toBe(null)
    expect(line(at(9, 10).f, at(9, 10).wd)).toBe(null)
  })
  it('in every language every day of the year: the placeholders filled, no order to fast, no exclamation, no blame words', () => {
    for (const l of LANGS)
      for (const r of Y) {
        const x = line(r.f, r.wd, l)
        if (!x) continue
        expect(x.text, `${l} ${r.iso}`).not.toMatch(/[{}!¡！]/)
        if (l === 'ar') {
          expect(x.text, r.iso).toMatch(/^غدًا /)
          // «صُم» or «صوموا» would be an order; «لا تصم» a prohibition addressed to the reader.
          expect(x.text, r.iso).not.toMatch(/صُم|صم |صوموا|لا تصم|يجب|حرام|إثم/)
        }
      }
    // Nothing about travellers, the sick or women in their periods.
    for (const l of LANGS) expect(JSON.stringify(FAST[l]), l).not.toMatch(/مسافر|سفر|مريض|مرض|حائض|حيض|travel|sick|menstru/i)
  })
  it('names and statuses for every day kind', () => {
    expect(nameOf(at(8, 30).f, 0)).toBe('doubt')
    expect(nameOf(at(8, 29).f, 6)).toBe('before2')
    expect(nameOf({ kind: 'not', reasons: ['before_ramadan'], sighting: true, beforeRamadan: 1 }, 1)).toBe('before1')
    expect(nameOf(at(12, 15).f, 5)).toBe('white_days')
    expect(capital('by the calendar')).toBe('By the calendar')
  })
})

describe('the evening notice of a day not fasted (reminders.ts)', () => {
  const ymd = (iso: string) => ({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)), d: Number(iso.slice(8, 10)) })
  const eve = (m: number, d: number) => ymd(new Date(Date.parse(at(m, d).iso) - 86_400_000).toISOString().slice(0, 10))
  const said = (m: number, d: number, rows = Y) => ({ y: at(m, d, rows).y, m: at(m, d, rows).m, d: at(m, d, rows).d })
  it('the eve of either Eid once the server has announced it, with a fasting reminder on, and never by the calendar; the eve of a Tashreeq day the reminder would name', () => {
    // by the calendar tomorrow may be the thirtieth of Ramadan, whose fast is due: nothing is said
    expect(fastNotice(eve(10, 1), 0, { fastBid: false, fastMonThu: true }, 'ar')).toBe(null)
    expect(fastNotice(eve(12, 10), 0, { fastBid: true, fastMonThu: false }, 'en')).toBe(null)
    expect(fastNotice(eve(10, 1), 0, { fastBid: false, fastMonThu: true }, 'ar', { fitr: said(10, 1), adha: null })).toEqual({ kind: 'fastMonThu', lines: ['غدًا عيد الفطر: لا يُصام'] })
    expect(fastNotice(eve(12, 10), 0, { fastBid: true, fastMonThu: false }, 'en', { fitr: null, adha: said(12, 10) })).toEqual({ kind: 'fastBid', lines: ['Tomorrow is Eid al-Adha: it is not a day of fasting'] })
    // 11 Dhul-Hijjah is a Monday: named by the Monday-Thursday reminder; 13 Dhul-Hijjah by the white days'.
    expect(fastNotice(eve(12, 11), 0, { fastBid: false, fastMonThu: true }, 'ar')!.lines).toEqual(['غدًا من أيام التشريق: لا يُصام'])
    expect(fastNotice(eve(12, 11), 0, { fastBid: true, fastMonThu: false }, 'ar')).toBe(null)
    expect(fastNotice(eve(12, 13), 0, { fastBid: true, fastMonThu: false }, 'ar')!.lines).toEqual(['غدًا من أيام التشريق: لا يُصام'])
    // With both off, nothing; on an ordinary evening, nothing.
    expect(fastNotice(eve(10, 1), 0, { fastBid: false, fastMonThu: false }, 'ar')).toBe(null)
    expect(fastNotice(eve(2, 4), 0, { fastBid: true, fastMonThu: true }, 'ar')).toBe(null)
  })
  it('no offset moves an Eid announced, and none makes one', () => {
    const e = ymd(new Date(Date.parse(at(10, 1, year(1)).iso) - 86_400_000).toISOString().slice(0, 10))
    for (const offset of [-2, -1, 0, 1, 2]) {
      expect(fastNotice(eve(10, 1), offset, { fastBid: false, fastMonThu: true }, 'ar')).toBe(null)
      expect(fastNotice(e, offset, { fastBid: false, fastMonThu: true }, 'ar')).toBe(null)
      expect(fastNotice(eve(10, 1), offset, { fastBid: false, fastMonThu: true }, 'ar', { fitr: said(10, 1), adha: null })!.lines).toEqual(['غدًا عيد الفطر: لا يُصام'])
    }
  })
  it('a pure function of the Hijri days around it (fastDay)', () => {
    const days = [{ day: 30, month: 8 }, { day: 1, month: 9 }]
    expect(fastDay((k) => days[k] ?? { day: 2, month: 9 }, 0)).toEqual({ kind: 'not', reasons: ['doubt', 'before_ramadan'], sighting: true, beforeRamadan: 1 })
    expect(fastDay(() => null, 0)).toBe(null)
  })
})

describe('the words: ten languages', () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [k] : keys(v).map((x) => `${k}.${x}`)))
  const values = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : values(v)))
  it('every language has every text; no exclamation, no digits; the Arabic has no Latin letters', () => {
    const want = keys(FAST.ar).sort()
    for (const l of LANGS) {
      expect(keys(FAST[l]).sort(), l).toEqual(want)
      const all = values(FAST[l]).join(' ')
      expect(all, l).not.toMatch(/[!¡！]/)
      expect(all.replace(/\{\w+\}/g, ''), l).not.toMatch(/[0-9\u0660-\u0669\u06F0-\u06F9\u09E6-\u09EF\u0966-\u096F]/)
      expect(FAST[l].tomorrow, l).toContain('{day}')
      expect(FAST[l].tomorrow, l).toContain('{status}')
    }
    expect(values(FAST.ar).join(' ').replace(/\{\w+\}/g, '')).not.toMatch(/[A-Za-z]/)
  })
})

describe('data/fasting-days.json', () => {
  const R = fasting.reasons as Record<string, { kind: string; id: string; version: string; quote: Record<string, string>; gradeAr: string; attributionAr: string }>
  it('one hadith for each kind of day, the coordinator’s list where our data has it', () => {
    expect(Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.id]))).toEqual({
      mon_thu: '5908',
      white_days: '10108',
      arafah: '65874',
      dhul_hijjah_ten: '6255',
      tasua: '6217',
      ashura: '65874',
      six_shawwal: '65523',
      muharram: '11261',
      shaban: '6213',
      eid_fitr: '4527',
      eid_adha: '4527',
      tashreeq: '65519',
      before_ramadan: '4508',
      doubt: '65509',
      friday: '4449',
      sighting: '65492',
    })
    // Monday's «ذاك يوم وُلدت فيه» is not in our copy: written as not found, and nothing shows it.
    expect(fasting.not_found.map((x) => x.what).join(' ')).toContain('ذاك يوم وُلدت فيه')
    expect(JSON.stringify(R)).not.toMatch(/ولدت فيه|وُلِدْتُ فِيهِ/)
  })
  it('the reminders’ two approved quotes, copied unchanged', () => {
    for (const [k, r] of [
      ['mon_thu', 'fastMonThu'],
      ['white_days', 'fastBid'],
    ] as const) {
      const h = reminders.hadiths[r]
      expect(R[k].quote, k).toEqual(h.quote)
      expect([R[k].gradeAr, R[k].attributionAr], k).toEqual([h.gradeAr, h.attributionAr])
    }
  })
  it.skipIf(!fs.existsSync(JSONL))('every quote a verbatim part of HadeethEnc’s own row; grades and takhrij as written; sahih or hasan; a translation only where HadeethEnc has one', () => {
    const rows = new Map<string, { hadeeth: string; title: string; grade: string; attribution: string; tier?: string; version: string }>()
    for (const l of hadithLinesOf(Object.values(R).map((x) => x.id))) {
      if (!l) continue
      const r = JSON.parse(l)
      if (Object.values(R).some((x) => x.id === r.id)) rows.set(`${r.id}|${r.lang}`, r)
    }
    for (const [k, x] of Object.entries(R)) {
      const ar = rows.get(`${x.id}|ar`)!
      expect(ar, k).toBeDefined()
      expect(ar.hadeeth, k).toContain(x.quote.ar)
      expect(ar.grade, k).toContain(x.gradeAr)
      expect(ar.attribution, k).toContain(x.attributionAr)
      expect(['1', '2', '3'], k).toContain(ar.tier)
      expect(x.version, k).toBe(ar.version)
      for (const [l, q] of Object.entries(x.quote)) {
        if (l === 'ar') continue
        const t = rows.get(`${x.id}|${l}`)
        expect(t, `${k} ${l}`).toBeDefined()
        expect(t!.title.includes(q) || t!.hadeeth.includes(q), `${k} ${l}`).toBe(true)
      }
      // Every interface language HadeethEnc has the hadith in is quoted.
      for (const l of LANGS) if (l !== 'ar' && rows.get(`${x.id}|${l}`)) expect(Object.keys(x.quote), `${k} ${l}`).toContain(l)
    }
  })
})

// The evening reminder's texts for the review pictures (e2e/v2-0072-fast-cal-156.spec.ts draws them), as the planner gives
// them, written where FAST_REMINDER_TEXTS says (nothing is written otherwise).
describe.skipIf(!process.env.FAST_REMINDER_TEXTS)('the reminder texts for the review', () => {
  it('writes them', () => {
    const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
    const ymd = (s: string) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
    const evening = (iso: string, on: Partial<ExtraReminders>, lang: string) => {
      const d = ymd(iso)
      return remindersOfDay(d, dayTimes(RIYADH, d, { method: 'UmmAlQura', asr: 'shafi' }), { ...EXTRA_DEFAULTS, ...on }, lang, 0, reminders.hadiths as ReminderHadiths)
    }
    const out: Record<string, { title: string; body: string; url: string }[]> = {}
    // Sunday 29 November 2026: Monday's reminder; Saturday 15 May 2027: the eve of the Eid of al-Adha.
    for (const l of LANGS) out[l] = [...evening('2026-11-29', { fastMonThu: true }, l), ...evening('2027-05-15', { fastMonThu: true }, l)].map(({ title, body, url }) => ({ title, body, url }))
    fs.mkdirSync(path.dirname(process.env.FAST_REMINDER_TEXTS!), { recursive: true })
    fs.writeFileSync(process.env.FAST_REMINDER_TEXTS!, JSON.stringify(out, null, 1))
  })
})
