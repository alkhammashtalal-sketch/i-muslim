// «العدّ إلى الإفطار» (Ramadan 1.4.0, r140/spec.md §3; web/src/native/widget-iftar.ts): which days the count runs on, their
// Fajr and Maghrib as the app has them, and the words in the 32 languages.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LANG_REGISTRY, PACK_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import { IFTAR_DAYS, IFTAR_WIDGET, widgetIftar } from '../../web/src/native/widget-iftar'

const ROOT = path.resolve(import.meta.dirname, '../..')
for (const c of PACK_LANGS) registerPack(c, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${c}.json`), 'utf8')))

const HOUR = 3_600_000
/** The widgets' days from `first`, Riyadh: Fajr 05:10, Maghrib 17:40. */
const days = (first: string, n: number, cut: string[] = []) =>
  Array.from({ length: n }, (_, i) => {
    const t = Date.parse(`${first}T00:00:00+03:00`) + i * 24 * HOUR
    const date = new Date(t + 3 * HOUR).toISOString().slice(0, 10)
    return {
      date,
      weekday: 'الاثنين',
      gregorianShort: `يوم ${date}`,
      times: [
        { key: 'fajr', at: t + 5 * HOUR + 10 * 60_000, text: '٥:١٠ ص' },
        { key: 'dhuhr', at: t + 12 * HOUR, text: '١٢:٠٠ م' },
        { key: 'maghrib', at: t + 17 * HOUR + 40 * 60_000, text: '٥:٤٠ م' },
      ].filter((x) => !cut.includes(`${date}/${x.key}`)),
    }
  })
const OFF = { on: false, monThu: false, white: false }
const fasts = (i: ReturnType<typeof widgetIftar>) => i.days.filter((d) => d.fast).map((d) => d.date)
const named = (i: ReturnType<typeof widgetIftar>) => i.days.filter((d) => !d.fast).map((d) => d.date)

afterEach(() => vi.unstubAllEnvs())

describe('the days the count runs on', () => {
  // Ramadan 1448 by Umm al-Qura: 8 February to 8 March 2027 (29 days); Eid al-Fitr on the 9th.
  it('every day of Ramadan with the suhoor alarm off, none before it nor on the Eid', () => {
    const i = widgetIftar(days('2027-02-01', 45), 0, OFF, 'ar')
    const f = fasts(i)
    expect(f[0]).toBe('2027-02-08')
    expect(f.at(-1)).toBe('2027-03-08')
    expect(f).toHaveLength(29)
    expect(i.days.map((d) => d.date)).not.toContain('2027-03-09')
  })
  it('the announcement a day later moves both ends', () => {
    const f = fasts(widgetIftar(days('2027-02-01', 45), -1, OFF, 'ar'))
    expect(f[0]).toBe('2027-02-09')
    expect(f.at(-1)).toBe('2027-03-09')
  })
  it('the server’s switch stops Ramadan’s count and leaves the calendar’s days named', () => {
    const i = widgetIftar(days('2027-02-01', 45), 0, OFF, 'ar', { ramadan: { on: false } })
    expect(fasts(i)).toEqual([])
  })
  it('an optional day counts only when the person turned it on: Monday and Thursday, the white days', () => {
    // 21 June 2027 is a Monday, in Muharram 1449 (the 16th); the white days are 18–20 June
    const from = days('2027-06-14', 14)
    expect(fasts(widgetIftar(from, 0, OFF, 'ar'))).toEqual([])
    expect(named(widgetIftar(from, 0, OFF, 'ar'))).toEqual(expect.arrayContaining(['2027-06-17', '2027-06-21']))
    expect(fasts(widgetIftar(from, 0, { on: true, monThu: true, white: false }, 'ar'))).toEqual(['2027-06-14', '2027-06-17', '2027-06-21', '2027-06-24'])
    // a choice kept while the alarm itself is off is no choice now
    expect(fasts(widgetIftar(from, 0, { on: false, monThu: true, white: true }, 'ar'))).toEqual([])
  })
  it('never an Eid, nor a day of Tashreeq, named or counted', () => {
    const i = widgetIftar(days('2027-05-10', 14), 0, { on: true, monThu: true, white: true }, 'ar')
    for (const d of ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']) expect(i.days.map((x) => x.date), d).not.toContain(d)
    expect(i.days.map((x) => x.date)).toContain('2027-05-15') // Arafah
  })
  it('a day with no Fajr or no Maghrib is left out, and the list stays within its length', () => {
    const i = widgetIftar(days('2027-02-08', 5, ['2027-02-09/fajr', '2027-02-10/maghrib']), 0, OFF, 'ar')
    expect(fasts(i)).toEqual(['2027-02-08', '2027-02-11', '2027-02-12'])
    expect(widgetIftar(days('2027-02-08', 60), 0, { on: true, monThu: true, white: true }, 'ar').days.length).toBeLessThanOrEqual(IFTAR_DAYS)
  })
})

describe('what each day carries', () => {
  it('its Fajr, its Maghrib, the time in the app’s own text and the day’s name', () => {
    const [d] = widgetIftar(days('2027-02-08', 1), 0, OFF, 'ar').days
    expect(d).toEqual({ date: '2027-02-08', from: Date.parse('2027-02-08T05:10:00+03:00'), to: Date.parse('2027-02-08T17:40:00+03:00'), at: 'الإفطار ٥:٤٠ م', day: 'يوم 2027-02-08', weekday: 'الاثنين', fast: true, url: 'imuslim://today/ramadan' })
  })
  it('the 32 languages: every word its own, the time’s place kept, no Latin letters inside an Arabic-script line', () => {
    const en = IFTAR_WIDGET.en
    for (const { code } of LANG_REGISTRY) {
      const w = IFTAR_WIDGET[code as 'ar']
      for (const k of ['name', 'desc', 'at', 'next'] as const) expect(w[k]?.trim(), `${code} ${k}`).toBeTruthy()
      expect(w.at.match(/\{time\}/g), code).toHaveLength(1)
      if (code !== 'en') for (const k of ['desc', 'next'] as const) expect(w[k], `${code} ${k}`).not.toBe(en[k])
      if (['ar', 'ur', 'fa', 'ps', 'ku'].includes(code)) expect(Object.values(w).join(' ').replace('{time}', ''), code).not.toMatch(/[A-Za-z]/)
      expect(Object.values(w).join(' '), code).not.toMatch(/[!！]/)
      expect(widgetIftar(days('2027-02-08', 1), 0, OFF, code as 'ar').title.length, code).toBeGreaterThan(3)
    }
  })
})
