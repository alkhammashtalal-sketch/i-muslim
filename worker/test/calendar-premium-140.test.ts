// B16 (relay/w1/topics/calendar-premium.md): «التقويم» in the premium design behind VITE_POLISH_CALENDAR.
//   - the flag: off by default, the gate a literal, the classic screen drawn as before, SunCalc's row on «المصادر والشكر»
//     only in the premium build;
//   - the day's evidence: each hadith of data/fasting-days.json rendered by the premium sheet byte for byte as the classic
//     sheet renders it (the quote, the grade, the takhrij, «اقرأ الحديث كاملًا»), in Arabic and with HadeethEnc's
//     English;
//   - «القادم»: the white days counted as the home's occasion line counts them (nextOccasion), Ramadan as the Ramadan
//     page counts it (ramadanState), day by day over two years;
//   - the moon: SunCalc's getMoonIllumination for known dates (the new and the full moon of December 2026), and its
//     drawing;
//   - the grid: a month of 29 days and one of 30, a month that begins on Saturday (six rows), Ramadan and Dhul-Hijjah with
//     their marks (the Eids and Tashreeq «لا يُصام», Arafah «يُستحب», no white glow on an Eid, Tashreeq or Ramadan day);
//   - the three new words in the 32 languages and SunCalc's line in the packs; SunCalc's version and licence.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getMoonIllumination } from '../../web/node_modules/suncalc/index.js'
import { INTERFACE_LANGS, PACK_LANGS } from '../../shared/langs'
import type { Lang } from '../../shared/api'

vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { monthAround, noon } = await import('../../web/src/v2/daily/calendar-model')
const { fastDayLocal, FAST_HADITHS, hadithsOf } = await import('../../web/src/v2/daily/fasting-model')
const { FastingSheet } = await import('../../web/src/v2/daily/FastingSheet')
const { Evidence } = await import('../../web/src/v2/polish/calendar/DaySheet')
const M = await import('../../web/src/v2/polish/calendar/cal-premium-model')
const { CALENDAR_PREMIUM } = await import('../../web/src/v2/polish/calendar/strings-calendar-premium')
const { nextOccasion } = await import('../../web/src/v2/home/occasions')
const { ramadanState } = await import('../../web/src/v2/daily/ramadan/ramadan-model')
const { hijriParts } = await import('../../web/src/daily/hijri')

const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const local = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12)
const addDays = (d: Date, k: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, 12)
/** The texts of the elements with a class, in order, decoded. */
const textsOf = (html: string, cls: string) =>
  [...html.matchAll(new RegExp(`<(\\w+)[^>]*class="${cls}"[^>]*>([\\s\\S]*?)</\\1>`, 'g'))].map((m) =>
    m[2].replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
  )

describe('the flag: off by default, the gate a literal', () => {
  const cal = read('web/src/v2/daily/Calendar.tsx')
  it('Calendar.tsx reads VITE_POLISH_CALENDAR itself, folded at build time, the premium chunk lazy', () => {
    expect(cal).toMatch(/const CalendarPremium = import\.meta\.env\.VITE_POLISH_CALENDAR === 'on' \? lazy\(\(\) => import\('\.\.\/polish\/calendar\/CalendarPremium'\)\) : null/)
    expect(cal).toContain('if (CalendarPremium)')
  })
  it('the build scripts and the env files do not turn it on', () => {
    expect(read('web/package.json')).not.toContain('VITE_POLISH_CALENDAR')
    for (const f of ['web/.env', 'web/.env.production', 'web/.env.native']) if (fs.existsSync(path.join(ROOT, f))) expect(read(f)).not.toContain('VITE_POLISH_CALENDAR')
  })
  it('off (the test run, as the shipped build): the classic grid, nothing of the premium one', async () => {
    const { Calendar } = await import('../../web/src/v2/daily/Calendar')
    const html = render('ar', h(Calendar))
    expect(html).toContain('dt-cal-grid')
    expect(html).toContain('dt-cal-legend')
    expect(html).not.toMatch(/class="cp-|calendar-premium/)
  })
  it('SunCalc\'s row on «المصادر والشكر» only in the premium build', () => {
    expect(read('web/src/v2/sources/Sources.tsx')).toContain("x.flag === 'calendar' ? import.meta.env.VITE_POLISH_CALENDAR === 'on'")
    const s = (JSON.parse(read('data/sources.json')) as { sources: { id: string; flag?: string }[] }).sources.find((x) => x.id === 'suncalc')
    expect(s?.flag).toBe('calendar')
  })
})

describe('the day\'s evidence, byte for byte as data/fasting-days.json and the classic sheet have it', () => {
  const reasons = Object.keys(FAST_HADITHS) as (keyof typeof FAST_HADITHS)[]
  for (const lang of ['ar', 'en', 'ur'] as const)
    it(`every reason (${lang})`, () => {
      let n = 0
      for (const r of reasons) {
        if (r === 'sighting') continue
        const kind = ['eid_fitr', 'eid_adha', 'tashreeq', 'doubt', 'before_ramadan'].includes(r) ? 'not' : r === 'friday' ? 'single' : 'recommended'
        const day = { kind, reasons: [r], sighting: false } as Parameters<typeof hadithsOf>[0]
        const premium = render(lang, h(Evidence, { day }))
        const classic = render(lang, h(FastingSheet, { open: true, onClose: () => {}, title: 't', day }))
        const hd = FAST_HADITHS[r]
        // the quote: «…» round the Arabic as it is, the same in both designs
        expect(textsOf(premium, 'cp-ev-quote'), r).toEqual([`«${hd.quote.ar}»`])
        expect(textsOf(classic, 'dt-fast-quote'), r).toEqual(textsOf(premium, 'cp-ev-quote'))
        // HadeethEnc's own translation where it has one, as the classic sheet shows it
        expect(textsOf(premium, 'cp-ev-tr'), r).toEqual(textsOf(classic, 'dt-fast-tr'))
        // the grade and the takhrij as written, the classic line «grade · takhrij» split into the badge and the takhrij
        expect(textsOf(premium, 'cp-grade'), r).toEqual([hd.gradeAr])
        expect(textsOf(premium, 'cp-attr'), r).toEqual([hd.attributionAr])
        expect(textsOf(classic, 'dt-fast-meta').filter((x) => !x.includes('ترجمة')).slice(0, 1), r).toEqual([`${hd.gradeAr} · ${hd.attributionAr}`])
        // «اقرأ الحديث كاملًا» to the hadith's page in the app
        expect(premium, r).toContain(`href="/hadith/${hd.id}"`)
        expect(textsOf(premium, 'cp-read'), r).toEqual(textsOf(classic, 'dt-fast-read'))
        n++
      }
      expect(n).toBe(reasons.length - 1)
    })
  it('Ramadan\'s first day shows the sighting hadith, as the classic sheet does', () => {
    const day = { kind: null, reasons: [], sighting: true, ramadan: 'first' } as Parameters<typeof hadithsOf>[0]
    expect(textsOf(render('ar', h(Evidence, { day })), 'cp-ev-quote')).toEqual([`«${FAST_HADITHS.sighting.quote.ar}»`])
  })
  it('the sheet\'s texts are the file\'s own: no hadith or grade written in the premium code', () => {
    const src = read('web/src/v2/polish/calendar/DaySheet.tsx') + read('web/src/v2/polish/calendar/CalendarPremium.tsx')
    for (const r of reasons) expect(src).not.toContain(FAST_HADITHS[r].quote.ar.slice(0, 20))
    expect(src).not.toMatch(/['"]صحيح['"]/)
  })
})

describe('«القادم»: the home\'s and the Ramadan page\'s own counts', () => {
  it('13 December 2026 (the board): the white days 13–15 Rajab in 9 days, Ramadan 1448 on Monday 8 February 2027 in 57 days', () => {
    const today = local(2026, 12, 13)
    const w = M.nextWhiteDays(today, 0)!
    expect(w.days).toBe(9)
    expect(hijriParts(w.from, 0)).toMatchObject({ day: 13, month: 7, year: 1448 })
    expect(hijriParts(w.to, 0)).toMatchObject({ day: 15, month: 7 })
    const r = M.nextRamadan(today, 0)!
    expect(r).toMatchObject({ year: 1448, days: 57 })
    expect([r.first.getFullYear(), r.first.getMonth() + 1, r.first.getDate(), r.first.getDay()]).toEqual([2027, 2, 8, 1])
    expect(M.upcoming(today, 0).map((u) => [u.kind, u.days])).toEqual([
      ['white', 9],
      ['ramadan', 57],
    ])
  })
  it('every day of two years, offsets −1, 0, +1: the white days equal the home\'s line whenever it names them; Ramadan the page\'s days left', () => {
    let white = 0
    let ram = 0
    for (const offset of [-1, 0, 1])
      for (let i = 0; i < 730; i++) {
        const today = addDays(local(2026, 12, 1), i)
        const home = nextOccasion(today, (d) => hijriParts(d, offset))
        const w = M.nextWhiteDays(today, offset)!
        if (home?.occasion.key === 'white_days') {
          expect(w.days, today.toDateString()).toBe(home.days)
          white++
        }
        // never later than the home's next occasion when that one is the white days
        const st = ramadanState({ y: today.getFullYear(), m: today.getMonth() + 1, d: today.getDate() }, offset)!
        const r = M.nextRamadan(today, offset)
        if (st.phase === 'ramadan') expect(r).toBeNull()
        else {
          expect(r!.days).toBe(st.daysLeft)
          expect(r!.year).toBe(st.ramadan.year)
          expect(hijriParts(r!.first, offset)).toMatchObject({ day: 1, month: 9 })
          ram++
        }
        // the third row is the home's own next occasion whenever it is neither of the two
        const u = M.upcoming(today, offset)
        const occ = u.find((x) => x.kind === 'occasion')
        if (home && home.occasion.key !== 'white_days' && home.occasion.key !== 'ramadan') expect(occ).toMatchObject({ key: home.occasion.key, days: home.days })
        else expect(occ).toBeUndefined()
      }
    expect(white).toBeGreaterThan(300)
    expect(ram).toBeGreaterThan(1900)
  })
})

describe('the moon: SunCalc\'s getMoonIllumination', () => {
  it('known dates: the new moon of 9 December 2026, the full moon of 24 December 2026, a waxing crescent on 13 December', () => {
    const at = (iso: string) => M.moonOf(new Date(iso))
    expect(at('2026-12-09T12:00:00Z').fraction).toBeLessThan(0.01)
    expect(at('2026-12-24T12:00:00Z').fraction).toBeGreaterThan(0.98)
    const d13 = at('2026-12-13T12:00:00Z')
    expect(d13.waxing).toBe(true)
    expect(d13.fraction).toBeGreaterThan(0.1)
    expect(d13.fraction).toBeLessThan(0.25)
    for (const iso of ['2026-12-09T12:00:00Z', '2026-12-13T12:00:00Z', '2026-12-24T12:00:00Z', '2027-02-08T12:00:00Z', '2027-03-01T09:00:00Z'])
      expect(M.moonOf(new Date(iso))).toEqual((({ fraction, phase, waxing }) => ({ fraction, phase, waxing }))(getMoonIllumination(new Date(iso))))
  })
  it('the white days of Rajab 1448 are near the full moon', () => {
    const w = M.nextWhiteDays(local(2026, 12, 13), 0)!
    for (let k = 0; k < 3; k++) expect(M.moonOf(addDays(w.from, k)).fraction).toBeGreaterThan(0.9)
  })
  it('the drawing: nothing for a new moon, the lit side right while waxing, a crescent bulging to its lit side', () => {
    expect(M.moonPath({ fraction: 0.001, waxing: true }, 10)).toBe('')
    expect(M.moonPath({ fraction: 0.2, waxing: true }, 10)).toBe('M0 -10A10 10 0 0 1 0 10A6 10 0 0 0 0 -10Z')
    expect(M.moonPath({ fraction: 0.8, waxing: true }, 10)).toBe('M0 -10A10 10 0 0 1 0 10A6 10 0 0 1 0 -10Z')
    expect(M.moonPath({ fraction: 0.2, waxing: false }, 10)).toBe('M0 -10A10 10 0 0 0 0 10A6 10 0 0 1 0 -10Z')
    expect(M.moonPath({ fraction: 1, waxing: false }, 10)).toBe('M0 -10A10 10 0 0 0 0 10A10 10 0 0 0 0 -10Z')
  })
})

describe('the grid', () => {
  // every Umm al-Qura month from Muharram 1447 to Dhul-Hijjah 1450, by its first day
  const months: NonNullable<ReturnType<typeof monthAround>>[] = []
  let at = local(2025, 6, 27)
  for (let i = 0; i < 48; i++) {
    const m = monthAround(at, 0)!
    months.push(m)
    at = addDays(m[m.length - 1].date, 1)
  }
  it('months of 29 and of 30 days, each in order from its first', () => {
    const lengths = new Set(months.map((m) => m.length))
    expect([...lengths].sort()).toEqual([29, 30])
    for (const m of months) {
      expect(m[0].h.day).toBe(1)
      expect(m[m.length - 1].h.day).toBe(m.length)
      expect(M.gridRows(m)).toBe(Math.ceil((m[0].weekday + m.length) / 7))
    }
    // Rajab 1448 (the board's month): 30 days from Thursday 10 December 2026, five rows
    const rajab = monthAround(local(2026, 12, 13), 0)!
    expect([rajab.length, rajab[0].weekday, rajab[0].date.getDate(), M.gridRows(rajab)]).toEqual([30, 4, 10, 5])
  })
  it('a month of 30 days that begins on Saturday takes six rows (of 29, five)', () => {
    const sat = months.filter((m) => m[0].weekday === 6)
    expect(sat.filter((m) => m.length === 30).length).toBeGreaterThan(0)
    for (const m of sat) expect(M.gridRows(m)).toBe(m.length === 30 ? 6 : 5)
  })
  it('Ramadan 1448: no fasting mark inside it, its first and last day open the sighting hadith, no white glow', () => {
    const ram = monthAround(local(2027, 2, 20), 0)!
    expect(ram[0].h.month).toBe(9)
    for (const d of ram) {
      const f = fastDayLocal(d.date, 0)
      expect(f?.kind ?? null, `${d.h.day}`).toBe(null)
      expect(M.isWhite(d)).toBe(false)
    }
    expect(fastDayLocal(ram[0].date, 0)?.ramadan).toBe('first')
    expect(fastDayLocal(ram[ram.length - 1].date, 0)?.ramadan).toBe('last')
  })
  it('Shawwal 1448: the Eid «لا يُصام», then six of Shawwal «يُستحب»', () => {
    const sh = monthAround(local(2027, 3, 20), 0)!
    expect(sh[0].h.month).toBe(10)
    expect(fastDayLocal(sh[0].date, 0)).toMatchObject({ kind: 'not', reasons: ['eid_fitr'] })
    expect(fastDayLocal(sh[2].date, 0)?.reasons).toContain('six_shawwal')
  })
  it('Dhul-Hijjah 1448: Arafah «يُستحب», the Eid and Tashreeq «لا يُصام», the 13th no white glow, the 14th and 15th glowing', () => {
    const dh = monthAround(local(2027, 5, 20), 0)!
    expect(dh[0].h.month).toBe(12)
    const on = (n: number) => dh[n - 1]
    expect(fastDayLocal(on(9).date, 0)).toMatchObject({ kind: 'recommended', reasons: ['arafah', 'dhul_hijjah_ten'] })
    expect(fastDayLocal(on(10).date, 0)).toMatchObject({ kind: 'not', reasons: ['eid_adha'] })
    for (const n of [11, 12, 13]) expect(fastDayLocal(on(n).date, 0)?.kind, `${n}`).toBe('not')
    expect(M.isWhite(on(13))).toBe(false)
    expect(M.isWhite(on(14))).toBe(true)
    expect(M.isWhite(on(15))).toBe(true)
    for (const n of [1, 9]) expect(fastDayLocal(on(n).date, 0)?.kind).toBe('recommended')
  })
  it('the 15th of Sha\'ban, never marked, has no glow; the 13th and 14th have', () => {
    const sb = monthAround(local(2027, 1, 20), 0)!
    expect(sb[0].h.month).toBe(8)
    expect([13, 14, 15].map((n) => M.isWhite(sb[n - 1]))).toEqual([true, true, false])
  })
  it('the month slides in the way the language reads: the next from the left in Arabic, from the right in English', () => {
    expect(M.slideOf('next', true)).toBeLessThan(0)
    expect(M.slideOf('prev', true)).toBeGreaterThan(0)
    expect(M.slideOf('next', false)).toBeGreaterThan(0)
    expect(M.slideOf('prev', false)).toBeLessThan(0)
    const css = read('web/src/v2/polish/calendar/calendar-premium.css')
    expect(css).toContain('animation: cp-in var(--motion-slow, 200ms)')
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.cp-slide \{\s*animation: cp-fade/)
    // no duration over 200 ms in the sheet (CLAUDE.md §11)
    for (const m of css.matchAll(/(\d+)ms/g)) expect(Number(m[1])).toBeLessThanOrEqual(200)
  })
  it('today\'s line: noon of the local date', () => {
    expect(noon(new Date(2026, 11, 13, 23, 59)).getHours()).toBe(12)
  })
})

describe('the new words in the 32 languages (CLAUDE.md §4), SunCalc\'s line and licence', () => {
  for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)))
  it('every language has its own three, {from} {to} {month} kept', () => {
    for (const lang of INTERFACE_LANGS) {
      const t = CALENDAR_PREMIUM[lang]
      for (const k of ['today', 'upcoming'] as const) {
        expect(t[k], `${lang}.${k}`).toBeTruthy()
        if (lang !== 'en') expect(t[k], `${lang}.${k} is English`).not.toBe(CALENDAR_PREMIUM.en[k])
      }
      for (const v of ['{from}', '{to}', '{month}']) expect(t.dayRange, `${lang}`).toContain(v)
    }
  })
  it('the pack block sits beside the device calendar\'s, not at the file\'s end', () => {
    for (const code of PACK_LANGS) {
      const keys = Object.keys(JSON.parse(read(`web/src/i18n/packs/${code}.json`)))
      const i = keys.indexOf('web/src/v2/polish/calendar/strings-calendar-premium.ts#CALENDAR_PREMIUM')
      expect(keys[i - 1]).toBe('web/src/v2/daily/strings-devcal.ts#DEVCAL')
    }
  })
  it('SunCalc\'s line in the ten and in every pack', () => {
    const s = (JSON.parse(read('data/sources.json')) as { sources: { id: string; take: Record<string, string> }[] }).sources.find((x) => x.id === 'suncalc')!
    for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) expect(s.take[l], l).toBeTruthy()
    for (const code of PACK_LANGS) expect((JSON.parse(read(`web/src/i18n/packs/${code}.json`))['data/sources.json'] as Record<string, string>)['sources.suncalc.take'], code).toBeTruthy()
  })
  it('the version is the one pinned in web/package.json and its lock; the licence BSD-2-Clause, its text the package\'s', () => {
    const pkg = JSON.parse(read('web/package.json')) as { dependencies: Record<string, string> }
    const lock = JSON.parse(read('web/package-lock.json')) as { packages: Record<string, { version: string; integrity: string }> }
    const s = (JSON.parse(read('data/sources.json')) as { sources: { id: string; version: string; licence: { name: string; url: string } }[] }).sources.find((x) => x.id === 'suncalc')!
    expect(pkg.dependencies.suncalc).toBe('2.1.4')
    expect(lock.packages['node_modules/suncalc'].version).toBe('2.1.4')
    expect(lock.packages['node_modules/suncalc'].integrity).toBe('sha512-V7oSdbSezigEpbqnNWKujDlZaE/QA/0w5IbP/vXX+eIF+EtiE8e9BkSapsOFZc84jJkI3QlklYTWtMqzj9tZQg==')
    expect(s.version).toBe('2.1.4')
    expect(s.licence.name).toBe('BSD-2-Clause')
    const lic = path.join(ROOT, 'web/node_modules/suncalc/LICENSE')
    if (fs.existsSync(lic)) {
      const t = fs.readFileSync(lic, 'utf8')
      expect(t).toMatch(/^Copyright \(c\) 2026, Volodymyr Agafonkin\nAll rights reserved\./)
      expect(t).toContain('1. Redistributions of source code must retain the above copyright notice')
      expect(t).toContain('2. Redistributions in binary form must reproduce the above copyright notice')
      expect(t).not.toMatch(/3\.\s/)
    }
    const csv = read('docs/COMPONENTS.csv')
    expect(csv).toContain('library,SunCalc 2.1.4 (npm suncalc)')
    expect(csv).toContain('Calendar sky by day (cal_sky.jpg)')
    expect(csv).toContain('Calendar sky by night (cal_sky_night.jpg)')
  })
  it('the sky images are the approved files byte for byte', () => {
    const src = '/Users/talal/i-muslim/relay/w1/0072-review-queue/design-audit/calendar/assets'
    for (const f of ['cal_sky.jpg', 'cal_sky_night.jpg']) {
      const ours = fs.readFileSync(path.join(ROOT, 'web/src/v2/polish/calendar/art', f))
      if (fs.existsSync(path.join(src, f))) expect(ours.equals(fs.readFileSync(path.join(src, f))), f).toBe(true)
      expect(ours.length).toBe(f === 'cal_sky.jpg' ? 110_051 : 167_441)
    }
  })
})

describe('«ذكّرني بالصيام» (add-on 19:10 §1–2): the settings\' own switches over one saved choice', () => {
  it('the sheet: Monday and Thursday, the white days, the four seasons each with «جديد», the settings\' fastNote', async () => {
    const { FastRemindSheet, fastRemindersOn } = await import('../../web/src/v2/polish/calendar/FastRemindSheet')
    const { EXTRA_DEFAULTS, SEASON_IDS } = await import('../../web/src/native/reminders')
    const { REMINDER_TEXT } = await import('../../web/src/native/reminder-strings')
    const { SEASON_REMINDER_TEXT } = await import('../../web/src/native/season-reminder-strings')
    for (const lang of ['ar', 'en', 'ur'] as const) {
      const ex = { ...EXTRA_DEFAULTS, fastMonThu: true, fastArafah: true }
      const html = render(lang, h(FastRemindSheet, { date: local(2026, 12, 13), ex, setEx: () => {}, onClose: () => {} }))
      for (const k of ['cp-remind-fastMonThu', 'cp-remind-fastBid', ...SEASON_IDS.map((x) => `alert-${x}`)]) expect(html, k).toContain(`data-testid="${k}"`)
      expect(html.match(/class="v2-set-new"/g)?.length).toBe(4)
      expect(html).toContain(SEASON_REMINDER_TEXT[lang].fresh)
      expect(textsOf(html, 'v2-set-hint').at(-1)).toBe(REMINDER_TEXT[lang].fastNote)
      const sw = (id: string) => html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))![0]
      expect(sw('cp-remind-fastMonThu')).toContain('aria-checked="true"')
      expect(sw('cp-remind-fastBid')).toContain('aria-checked="false"')
      expect(sw('alert-fastArafah')).toContain('aria-checked="true"')
      expect(sw('alert-fastAshura')).toContain('aria-checked="false"')
      expect(html).toContain('data-testid="alert-fastSeason-min"')
      expect(fastRemindersOn(ex, lang)).toEqual([REMINDER_TEXT[lang].monThuTitle, SEASON_REMINDER_TEXT[lang].title.fastArafah])
    }
  })
  it('one source of state: the settings and the sheet read alert-prefs and plan through device.applyExtraReminders; the seasons\' rows one component', () => {
    const sheet = read('web/src/v2/polish/calendar/FastRemindSheet.tsx')
    const set = read('web/src/native/AlertSettings.tsx')
    expect(sheet).toContain("import { loadExtraReminders } from '../../../native/alert-prefs'")
    expect(sheet).toContain('d.applyExtraReminders(next, lang)')
    expect(set).toContain('d.applyExtraReminders(next, lang)')
    expect(sheet).toContain('<SeasonReminderRows')
    expect(set).toContain('<SeasonReminderRows ex={ex}')
    // the settings' rows only in the premium calendar's build, the chunk lazy
    expect(set).toMatch(/const SeasonReminderRows = import\.meta\.env\.VITE_POLISH_CALENDAR === 'on' \? lazy\(/)
    // the reminder's tile in the phone's app only (the other two, «مناسباتي» and «صيامي», everywhere)
    expect(read('web/src/v2/polish/calendar/CalendarPremium.tsx')).toContain('{native && <FastRemindTile ex={ex} onOpen={() => setRemind(true)} />}')
  })
  it('the 32 languages: every season string, {n} or {min} kept', async () => {
    const { SEASON_REMINDER_TEXT } = await import('../../web/src/native/season-reminder-strings')
    const { SEASON_IDS } = await import('../../web/src/native/reminders')
    for (const lang of INTERFACE_LANGS) {
      const t = SEASON_REMINDER_TEXT[lang]
      for (const k of ['fresh', 'sheet', 'off'] as const) expect(t[k], `${lang}.${k}`).toBeTruthy()
      for (const k of SEASON_IDS) {
        expect(t.label[k], `${lang}.label.${k}`).toBeTruthy()
        expect(t.title[k], `${lang}.title.${k}`).toBeTruthy()
        expect(t.when[k], `${lang}.when.${k}`).toMatch(lang === 'ar' ? /\{min\}/ : /\{n\}/)
        if (lang !== 'en') expect(t.label[k], `${lang} is English`).not.toBe(SEASON_REMINDER_TEXT.en.label[k])
      }
    }
    for (const code of PACK_LANGS) {
      const keys = Object.keys(JSON.parse(read(`web/src/i18n/packs/${code}.json`)))
      expect(keys[keys.indexOf('web/src/native/season-reminder-strings.ts#SEASON_REMINDER_TEXT') - 1]).toBe('web/src/native/reminder-strings.ts#REMINDER_TEXT')
    }
  })
})

// ── add-on 19:10 §2–8 ──
const RIY = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ymdK = (s: string) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })

describe('item 3: «منبّه السحور» on the days intended, 45 minutes before Fajr, no native change', () => {
  beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
  afterAll(() => void vi.unstubAllEnvs())
  // inside the window: Friday 5 March 2027 at noon; Tuesday 9 March is Eid al-Fitr («لا يُصام»), Thursday 11 March
  // (3 Shawwal) an ordinary day, Monday 8 March the last of Ramadan
  const NOW = new Date('2027-03-05T12:00:00+03:00')
  it('a day intended has its alarm with the switch off and with it on; never a day «لا يُصام»; the default 45 minutes', async () => {
    const S = await import('../../web/src/native/suhoor')
    const { dayTimes } = await import('../../web/src/daily/prayer')
    expect(S.SUHOOR_DEFAULTS.minutes).toBe(45)
    expect(S.SUHOOR_DEFAULTS.days).toEqual([])
    const prefs = S.normalizeSuhoor({ on: false, days: ['2027-03-09', '2027-03-11', 'nonsense'] })
    expect(prefs.days).toEqual(['2027-03-09', '2027-03-11'])
    expect(S.suhoorActive(prefs)).toBe(true)
    const at = (p: typeof prefs) => S.suhoorSlots({ place: RIY, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs: p, now: NOW, days: 10 }).map((x) => [x.day, x.reason])
    // the switch off: the intended day alone; the Eid, intended too, never (suhoor.ts: the guard of the switch off)
    expect(at(prefs)).toEqual([['2027-03-11', 'intended']])
    // the switch on, no other day chosen: Ramadan's last nights by the switch, then the intended day; the Eid never
    // (suhoor.ts: the guard of the switch on)
    expect(at({ ...prefs, on: true })).toEqual([['2027-03-06', 'ramadan'], ['2027-03-07', 'ramadan'], ['2027-03-08', 'ramadan'], ['2027-03-11', 'intended']])
    const fajr = dayTimes(RIY, ymdK('2027-03-11'), { method: 'UmmAlQura', asr: 'shafi' }).fajr.getTime()
    expect(S.suhoorSlots({ place: RIY, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs, now: NOW, days: 10 })[0].at).toBe(fajr - 45 * 60_000)
    // the suhoorReason itself on the Eid, both ways
    expect(S.suhoorReason(ymdK('2027-03-09'), 0, { ...prefs, on: false })).toBeNull()
    expect(S.suhoorReason(ymdK('2027-03-09'), 0, { ...prefs, on: true })).toBeNull()
    // the notifications carry the intention (calendar-plan.ts places them in the room the adhan leaves)
    const slots = S.suhoorSlots({ place: RIY, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs, now: NOW, days: 10 })
    expect(S.suhoorAlerts(slots, prefs, 'ar', RIY.timeZone, () => 1).map((a) => a.intended)).toEqual([true])
    // nothing native: the page hands the same slots to the existing SuhoorAlarm (suhoorNative), «on» while a day is intended
    expect(S.suhoorNative(slots, prefs, 'ar', RIY.timeZone, 'إيقاف').on).toBe(true)
    expect(S.suhoorActive(S.normalizeSuhoor({}))).toBe(false)
  })
  it('the evening before an intended day: one reminder, never before a day «لا يُصام», never beside another fasting reminder', async () => {
    const { alertId } = await import('../../web/src/native/bells')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const { calendarAlerts } = await import('../../web/src/native/calendar-plan')
    const base = { place: RIY, bells: [], ward: false, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now: NOW }
    // the Eid intended too: only the evening of 10 March (before the 11th), never the Eid's eve (reminders.ts's guard)
    const p = calendarAlerts(base, { intended: ['2027-03-09', '2027-03-11'] })
    expect(p.map((a) => [a.kind, a.id, a.title])).toEqual([['fastSeason', alertId(ymdK('2027-03-10'), 'fastSeason'), 'صيام نويتَه']])
    // Thursday 17 December 2026 intended with the Monday-Thursday reminder on: that evening's own reminder says it
    const dec = { ...base, now: new Date('2026-12-14T12:00:00+03:00'), extra: { ...EXTRA_DEFAULTS, fastMonThu: true } }
    expect(calendarAlerts(dec, { intended: ['2026-12-17'] })).toEqual([])
    expect(calendarAlerts(dec, { intended: ['2026-12-16'] }).map((a) => a.kind)).toEqual(['fastSeason'])
  })
  it('the build without the flag reads neither the intended days nor the seasons\' switches', async () => {
    vi.stubEnv('VITE_POLISH_CALENDAR', '')
    try {
      const S = await import('../../web/src/native/suhoor')
      const R = await import('../../web/src/native/reminders')
      const prefs = S.normalizeSuhoor({ on: false, days: ['2027-03-11'] })
      expect(S.suhoorActive(prefs)).toBe(false)
      expect(S.suhoorSlots({ place: RIY, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs, now: NOW, days: 10 })).toEqual([])
      expect(S.suhoorReason(ymdK('2027-03-11'), 0, { ...prefs, on: true })).toBeNull()
      const ex = R.readExtra({ fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true })
      expect(R.SEASON_IDS.map((k) => ex[k])).toEqual([false, false, false, false])
      expect(R.anyExtraOn(ex)).toBe(false)
      // notify loads calendar-plan.ts behind the flag written out
      expect(read('web/src/native/notify.ts')).toContain("const cal = import.meta.env.VITE_POLISH_CALENDAR === 'on' && settingsOn && input ? await import('./calendar-plan') : null")
    } finally {
      vi.stubEnv('VITE_POLISH_CALENDAR', 'on')
    }
  })
})

describe('item 4: the day sheet', () => {
  it('«نويتُ صيامه» from tomorrow on, never a day «لا يُصام» nor in Ramadan; «صمتُ هذا اليوم» today and before', async () => {
    const { canIntend, canMarkFasted } = await import('../../web/src/v2/polish/calendar/MyCalendar')
    const today = local(2026, 12, 13)
    const day = (y: number, m: number, d: number) => fastDayLocal(local(y, m, d), 0)
    expect(canIntend(local(2026, 12, 14), today, day(2026, 12, 14), false)).toBe(true)
    expect(canIntend(today, today, day(2026, 12, 13), false)).toBe(false)
    expect(canIntend(local(2027, 3, 9), today, day(2027, 3, 9), false)).toBe(false) // Eid al-Fitr
    expect(canIntend(local(2027, 5, 17), today, day(2027, 5, 17), false)).toBe(false) // Tashreeq
    expect(canIntend(local(2027, 2, 20), today, day(2027, 2, 20), true)).toBe(false) // Ramadan
    expect(canMarkFasted(today, today, day(2026, 12, 13))).toBe(true)
    expect(canMarkFasted(local(2026, 12, 14), today, day(2026, 12, 14))).toBe(false)
  })
  it('the end of Sha\'ban: «نويتُ صيامه» under the card\'s own word of who fasts it, and no switch where the card says nothing (HadeethEnc 4508)', async () => {
    const { DayExtras, canIntend, ramadanOn } = await import('../../web/src/v2/polish/calendar/MyCalendar')
    const { DaySheet } = await import('../../web/src/v2/polish/calendar/DaySheet')
    const { readFasts } = await import('../../web/src/native/my-calendar')
    const { FAST } = await import('../../web/src/v2/daily/strings-fasting')
    const { capital } = await import('../../web/src/v2/daily/fasting-line')
    const { civilOf, dayWord, NO_EIDS } = await import('../../web/src/occasions/eid-rule')
    const sheet = (lang: Lang, d: Date, today: Date) => {
      const [fast, word] = [fastDayLocal(d, 0, NO_EIDS, today), dayWord(civilOf(d), 0, NO_EIDS, civilOf(today))]
      const mine = h(DayExtras, { date: d, today, fast, word, inRamadan: ramadanOn(d, 0, NO_EIDS), intended: false, fasts: readFasts(null), dayEvents: [], onIntend: () => {}, onFasts: () => {}, onNewEvent: () => {}, onEditEvent: () => {} })
      return render(lang, h(DaySheet, { date: d, title: '', sub: '', fast, events: [], onClose: () => {}, mine }))
    }
    // the 29th and the 30th of Sha'ban 1448, days ahead; the 30th on its eve, with nothing announced
    const [early, eve] = [local(2027, 2, 1), local(2027, 2, 6)]
    for (const lang of ['ar', 'en', 'ur'] as const)
      for (const [d, today, said] of [[6, early, FAST[lang].status.notHabit], [7, early, FAST[lang].status.notHabit], [7, eve, FAST[lang].sighting]] as const) {
        const html = sheet(lang, local(2027, 2, d), today)
        const at = html.indexOf(`>${capital(said)}<`)
        expect([lang, d, at > 0, html.indexOf('data-testid="cp-intend"') > at]).toEqual([lang, d, true, true])
      }
    // Ramadan's first day, an Eid and Tashreeq: no switch, on the eve or before it
    for (const [d, today] of [[local(2027, 2, 8), early], [local(2027, 2, 8), local(2027, 2, 7)], [local(2027, 3, 9), early], [local(2027, 3, 9), local(2027, 3, 8)], [local(2027, 5, 18), early], [local(2027, 5, 18), local(2027, 5, 17)]])
      expect(sheet('ar', d, today), d.toDateString()).not.toContain('data-testid="cp-intend"')
    // a day the rule keeps clear while its card says nothing of it: the switch waits with the card
    expect(canIntend(local(2027, 2, 7), eve, { kind: null, reasons: [], sighting: false }, false, dayWord(civilOf(local(2027, 2, 7)), 0, NO_EIDS, civilOf(eve)))).toBe(false)
  })
  it('the sheet\'s part: no switch to intend on an Eid; the occasion button; the times from the prayer engine when a place is saved', async () => {
    const { DayExtras } = await import('../../web/src/v2/polish/calendar/MyCalendar')
    const { readFasts } = await import('../../web/src/native/my-calendar')
    const props = (d: Date) => ({ date: d, today: local(2026, 12, 13), fast: fastDayLocal(d, 0), inRamadan: false, intended: false, fasts: readFasts(null), dayEvents: [], onIntend: () => {}, onFasts: () => {}, onNewEvent: () => {}, onEditEvent: () => {} })
    const eid = render('ar', h(DayExtras, props(local(2027, 3, 9))))
    expect(eid).not.toContain('data-testid="cp-intend"')
    expect(eid).toContain('data-testid="cp-add-event"')
    const thu = render('ar', h(DayExtras, props(local(2026, 12, 17))))
    expect(thu).toContain('data-testid="cp-intend"')
    expect(thu).not.toContain('data-testid="cp-fasted"')
    // the times use the engine's dayTimes and the saved method (no new computation): read from the source
    const src = read('web/src/v2/polish/calendar/MyCalendar.tsx')
    expect(src).toContain('dayTimes(place, ymdOfDate(date), { ...prayerOptions(loadPrayerPrefs(place))')
    expect(src).toContain('timeOf(t.fajr, lang, place.timeZone), iftar: timeOf(t.maghrib, lang, place.timeZone)')
  })
})

describe('item 5: «مناسباتي»', () => {
  beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
  afterAll(() => void vi.unstubAllEnvs())
  it('a yearly Hijri occasion on the 30th falls on the last day of a month of 29; monthly too; Gregorian 31 and 29 February', async () => {
    const C = await import('../../web/src/native/my-calendar')
    const ev = (p: Partial<import('../../web/src/native/my-calendar').MyEvent>) => C.readEvents({ list: [{ id: 'e1', n: 1, name: 'x', basis: 'hijri', y: 1447, m: 9, d: 30, repeat: 'yearly', remind: 'none', time: '09:00', ...p }] }).list[0]
    // Ramadan 1448 has 29 days (8 Feb – 8 Mar 2027): a yearly 30 Ramadan falls on 29 Ramadan, Monday 8 March 2027
    const ram = monthAround(local(2027, 2, 20), 0)!
    expect(ram.length).toBe(29)
    const y = ev({})
    const hits = ram.filter((d) => C.occursOn(y, C.ymdOfDate(d.date), 0)).map((d) => d.h.day)
    expect(hits).toEqual([29])
    expect(C.nextOccurrence(y, { y: 2027, m: 1, d: 1 }, 0)!.day).toEqual({ y: 2027, m: 3, d: 8 })
    // a month of 30 keeps its 30th: Rajab 1448
    const rajab = monthAround(local(2026, 12, 13), 0)!
    expect(rajab.filter((d) => C.occursOn(ev({ m: 7 }), C.ymdOfDate(d.date), 0)).map((d) => d.h.day)).toEqual([30])
    // monthly on the 30th: every month once, on its last day
    const m = ev({ repeat: 'monthly', m: 1 })
    for (const mo of [rajab, ram]) expect(mo.filter((d) => C.occursOn(m, C.ymdOfDate(d.date), 0)).map((d) => d.h.day)).toEqual([mo.length])
    // once: that day only, never before
    const once = ev({ repeat: 'once', y: 1448, m: 7, d: 20 })
    expect(rajab.filter((d) => C.occursOn(once, C.ymdOfDate(d.date), 0)).map((d) => d.h.day)).toEqual([20])
    expect(C.nextOccurrence(once, { y: 2027, m: 1, d: 1 }, 0)).toBeNull()
    // Gregorian: the 31st on 30 April; 29 February on the 28th in 2027
    const g = ev({ basis: 'gregorian', y: 2026, m: 1, d: 31, repeat: 'monthly' })
    expect(C.occursOn(g, { y: 2027, m: 4, d: 30 }, 0)).toBe(true)
    expect(C.occursOn(g, { y: 2027, m: 4, d: 29 }, 0)).toBe(false)
    const leap = ev({ basis: 'gregorian', y: 2024, m: 2, d: 29, repeat: 'yearly' })
    expect(C.occursOn(leap, { y: 2027, m: 2, d: 28 }, 0)).toBe(true)
    expect(C.occursOn(leap, { y: 2028, m: 2, d: 29 }, 0)).toBe(true)
    expect(C.occursOn(leap, { y: 2028, m: 2, d: 28 }, 0)).toBe(false)
  })
  it('its reminder at its time on the day, the day before or a week before; deleting it cancels its alert', async () => {
    const C = await import('../../web/src/native/my-calendar')
    const { calendarAlerts } = await import('../../web/src/native/calendar-plan')
    const { reschedule } = await import('../../web/src/native/notify')
    const { eventWords } = await import('../../web/src/native/my-calendar-strings')
    let all = C.addEvent(C.readEvents(null), { name: 'ذكرى', basis: 'gregorian', y: 2026, m: 12, d: 20, repeat: 'yearly', remind: 'dayBefore', time: '20:30' })
    all = C.addEvent(all, { name: 'موعد', basis: 'hijri', y: 1448, m: 7, d: 10, repeat: 'once', remind: 'weekBefore', time: '08:00' })
    expect(all.list.map((e) => [e.id, e.n])).toEqual([['e1', 1], ['e2', 2]])
    const now = new Date('2026-12-14T12:00:00+03:00')
    const base = { place: RIY, bells: [], ward: false, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now }
    const p = calendarAlerts(base, { events: all, eventWords: eventWords('ar') })
    // 10 Rajab 1448 is Saturday 19 December: a week before is the 12th, already past; the 20 December one the evening before
    expect(p.map((a) => [a.kind, a.title, a.body, new Date(a.at).toISOString()])).toEqual([['myEvent', 'ذكرى', 'مناسبتك غدًا', '2026-12-19T17:30:00.000Z']])
    expect(p[0].id).toBe(C.eventAlertId(1, { y: 2026, m: 12, d: 19 }))
    expect(C.isEventAlertId(p[0].id)).toBe(true)
    // through the one plan the phone keeps: on, then deleted, and its alert is gone from the pending set
    const st = { pending: [] as { id: number }[] }
    const api = {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      getPending: async () => ({ notifications: st.pending }),
      cancel: async () => void (st.pending = []),
      schedule: async ({ notifications }: { notifications: { id: number }[] }) => ((st.pending = notifications.slice(0, 64)), { notifications }),
      checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
    } as never
    const ctx = { place: { ...RIY, source: 'city' }, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: 'ios', hijriOffset: 0, eventWords: eventWords('ar') } as never
    await reschedule(api, { bells: ['fajr'], ward: false, calendar: { events: all, intended: [] } }, ctx, now)
    expect(st.pending.map((x) => x.id)).toContain(p[0].id)
    await reschedule(api, { bells: ['fajr'], ward: false, calendar: { events: C.deleteEvent(all, 'e1'), intended: [] } }, ctx, now)
    expect(st.pending.length).toBeGreaterThan(0)
    expect(st.pending.some((x) => C.isEventAlertId(x.id))).toBe(false)
    // and deleting the last occasion with nothing else on empties the set
    await reschedule(api, { bells: [], ward: false, calendar: { events: C.deleteEvent(C.deleteEvent(all, 'e1'), 'e2'), intended: [] } }, ctx, now)
    expect(st.pending).toEqual([])
    // a deleted occasion's number is never given again
    expect(C.addEvent(C.deleteEvent(all, 'e2'), { name: 'z', basis: 'gregorian', y: 2027, m: 1, d: 1, repeat: 'once', remind: 'none', time: '09:00' }).list.at(-1)!.n).toBe(3)
  })
  it('on the phone only, and in the iCloud copy with the rest: a muslim.* key, erased with the activity', async () => {
    const C = await import('../../web/src/native/my-calendar')
    expect(C.MY_EVENTS_KEY).toMatch(/^muslim\./)
    expect(C.MY_FASTS_KEY).toMatch(/^muslim\./)
    const { inBackup } = await import('../../web/src/storage/backup')
    expect(inBackup(C.MY_EVENTS_KEY)).toBe(true)
    expect(inBackup(C.MY_FASTS_KEY)).toBe(true)
    // the iCloud copy (spec §4): both keys are in the one list it copies, the latest copy whole
    const { CLOUD_KEYS, isCloudKey } = await import('../../web/src/storage/cloud')
    expect(isCloudKey(C.MY_EVENTS_KEY)).toBe(true)
    expect(isCloudKey(C.MY_FASTS_KEY)).toBe(true)
    expect([CLOUD_KEYS['muslim.myEvents.v1'], CLOUD_KEYS['muslim.myFasts.v1']]).toEqual(['newest', 'newest'])
    expect(read('web/src/native/my-calendar-strings.ts')).toContain("'مناسباتك على جهازك، ولا تصلنا.'")
    const { ACTIVITY_KEYS, partKept } = await import('../../web/src/storage/erase')
    expect(ACTIVITY_KEYS).toEqual(expect.arrayContaining([C.MY_EVENTS_KEY, C.MY_FASTS_KEY]))
    // «احذف نشاطي»: the days intended go, the suhoor alarm's own choices stay
    const kept = JSON.parse(partKept('muslim.suhoor.v1', JSON.stringify({ on: true, monThu: true, white: false, minutes: 30, sound: 'gentle', days: ['2027-03-11'] }), { withLangPlace: false })!)
    expect(kept).toEqual({ on: true, monThu: true, white: false, minutes: 30, sound: 'gentle' })
  })
})

describe('item 6: «صيامي» and «قضاء رمضان», no ruling', () => {
  it('the days fasted counted as completed days; the number owed the person\'s own; no ruling word', async () => {
    const C = await import('../../web/src/native/my-calendar')
    const f = C.readFasts({ fasted: ['2026-12-10', '2026-12-14', '2026-12-14', 'x'], owed: 5, made: ['2026-12-17'] })
    expect(f).toEqual({ fasted: ['2026-12-10', '2026-12-14'], owed: 5, made: ['2026-12-17'] })
    expect(C.fastedIn(f, ['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-17'])).toBe(3)
    expect(C.readFasts({ owed: 400 }).owed).toBe(0)
    const { FastsSheet } = await import('../../web/src/v2/polish/calendar/MyCalendar')
    for (const lang of ['ar', 'en'] as const) {
      const html = render(lang, h(FastsSheet, { fasts: f, monthKeys: ['2026-12-10'], today: local(2026, 12, 13), onFasts: () => {}, onClose: () => {} }))
      expect(html).toContain('data-testid="cp-qada"')
      expect(html).not.toMatch(/يجب|واجب|حكم|فتوى|يلزم|must|obligat|ruling|fatwa/i)
    }
    const all = read('web/src/native/my-calendar-strings.ts')
    expect(all).not.toMatch(/يجب|واجب|فتوى|يلزم|must |obligat|fatwa/i)
  })
})

describe('item 7: the key adds «مناسبتك» and «صمتَه»', () => {
  it('two entries after the white days, the cell\'s diamond and gold mark', async () => {
    const { MY_CALENDAR_TEXT } = await import('../../web/src/native/my-calendar-strings')
    expect([MY_CALENDAR_TEXT.ar.keyEvent, MY_CALENDAR_TEXT.ar.keyFasted]).toEqual(['مناسبتك', 'صمتَه'])
    const src = read('web/src/v2/polish/calendar/CalendarPremium.tsx')
    expect(src.indexOf('cp-legend-mine')).toBeGreaterThan(src.indexOf('cp-legend-white'))
    expect(src.indexOf('cp-legend-fasted')).toBeGreaterThan(src.indexOf('cp-legend-mine'))
    expect(src).toContain('{mine && <span className="cp-diamond cp-corner-mine" aria-hidden="true" />}')
    expect(src).toContain('{fasted && <span className="cp-gold-mark cp-corner-fasted" aria-hidden="true" />}')
  })
})

describe('item 8: the one budget of 64 (the coordinator\'s rule of 15 Dec for B16, B17 and B18)', () => {
  beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
  afterAll(() => void vi.unstubAllEnvs())
  const BELLS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
  const CITIES = [
    { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' },
    { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London' },
    { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' },
    { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' },
    { lat: 64.1466, lng: -21.9426, timeZone: 'Atlantic/Reykjavik' },
  ]
  // a week of Rajab, the evening before Arafah and the Eid, the eve of Ramadan, a night in Shawwal
  const MOMENTS = ['2026-12-14T09:00:00Z', '2026-12-17T00:30:00Z', '2027-05-12T15:00:00Z', '2027-02-06T19:00:00Z', '2027-03-10T03:00:00Z']
  async function inputs() {
    const B = await import('../../web/src/native/bells')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const C = await import('../../web/src/native/my-calendar')
    const { eventWords } = await import('../../web/src/native/my-calendar-strings')
    let events = C.readEvents(null)
    for (let d = 1; d <= 30; d++) events = C.addEvent(events, { name: `م${d}`, basis: 'hijri', y: 1448, m: 1, d, repeat: 'monthly', remind: d % 2 ? 'day' : 'dayBefore', time: `0${d % 9}:15` })
    const full = (place: (typeof CITIES)[number], now: Date) =>
      ({
        place,
        bells: BELLS,
        ward: true,
        adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
        adhkarTexts: { title: 'مسلم', morning: 'أ', evening: 'م', morningUrl: '/a', eveningUrl: '/a' },
        extra: { ...EXTRA_DEFAULTS, friday: true, fastBid: true, fastMonThu: true, nameDay: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true },
        pre: { on: true, min: 10 },
        iqama: { on: true, min: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } },
        occasions: { on: true, off: [] },
        wird: { on: true, prayer: 'fajr', min: 15 },
        method: 'UmmAlQura',
        asr: 'shafi',
        lang: 'ar',
        now,
      }) as never as Parameters<typeof B.planAlerts>[0]
    const intended = (now: Date) => Array.from({ length: 8 }, (_, k) => C.dayKey(C.ymdOfDate(new Date(now.getTime() + (k + 1) * 86_400_000))))
    const suhoor = (now: Date) => Array.from({ length: 6 }, (_, k) => ({ id: 1_000 + k, at: now.getTime() + (k + 1) * 86_400_000 - 3_600_000, kind: 'suhoor' as const, title: 'السحور', body: '', url: '/today/ramadan', sound: 'gentle' as const, intended: true as const }))
    return { B, full, events, eventWords: eventWords('ar'), intended, suhoor }
  }
  it('5 cities × 5 moments, everything on: every adhan alert of the base stays unchanged; only the farthest others give way; never more than 64', async () => {
    const { B, full, events, eventWords, intended, suhoor } = await inputs()
    const { planWithCalendar, calendarAlerts } = await import('../../web/src/native/calendar-plan')
    let cases = 0
    let entered = 0
    let gaveWay = 0
    for (const place of CITIES)
      for (const at of MOMENTS) {
        const now = new Date(at)
        const tag = `${place.timeZone} ${at}`
        const input = full(place, now)
        const base = B.planAlerts(input)
        const cal = { events, eventWords, intended: intended(now), suhoor: suhoor(now) }
        const out = planWithCalendar(input, cal)
        const extras = calendarAlerts(input, cal)
        // (c) never more than 64, unique ids, in time order
        expect(out.length, tag).toBeLessThanOrEqual(64)
        expect(new Set(out.map((a) => a.id)).size, tag).toBe(out.length)
        expect(out.map((a) => a.at), tag).toEqual([...out.map((a) => a.at)].sort((a, b) => a - b))
        // (a) the adhan alerts identical to the base's, every day, unchanged object by object
        expect(out.filter((a) => BELLS.includes(a.kind)), tag).toEqual(base.filter((a) => BELLS.includes(a.kind)))
        // every alert is the base's, unchanged, or a new one
        const baseById = new Map(base.map((a) => [a.id, a]))
        const extraById = new Map(extras.map((a) => [a.id, a]))
        for (const a of out) expect(baseById.get(a.id) ?? extraById.get(a.id), `${tag} ${a.kind}`).toEqual(a)
        // (b) the base's other alerts that gave way are its farthest: none kept after one dropped
        const kept = new Set(out.map((a) => a.id))
        const others = base.filter((a) => !BELLS.includes(a.kind))
        const dropped = others.filter((a) => !kept.has(a.id))
        const keptOthers = others.filter((a) => kept.has(a.id))
        // (apart from the week's or the white days' reminder on a night a season speaks: one fasting reminder an evening;
        // the six of Shawwal, not announced, now fall on the evening of the 2nd, a Wednesday before a Thursday in 1448)
        const nightOf = (id: number) => Math.floor((id - 1) / B.DAY_SLOTS)
        const seasons = new Set(out.filter((a) => a.kind === 'fastSeason').map((a) => nightOf(a.id)))
        const far = dropped.filter((a) => !((a.kind === 'fastBid' || a.kind === 'fastMonThu') && seasons.has(nightOf(a.id))))
        if (far.length && keptOthers.length) expect(Math.min(...far.map((a) => a.at)), tag).toBeGreaterThanOrEqual(Math.max(...keptOthers.map((a) => a.at)))
        // as many base alerts gave way as new ones came in, no more
        const fresh = out.filter((a) => !baseById.has(a.id))
        expect(base.length - (out.length - fresh.length), tag).toBe(dropped.length)
        expect(out.length, tag).toBe(Math.min(64, base.length + fresh.length))
        // the new ones nearest first: none left out while a later new one is in
        const freshIds = new Set(fresh.map((a) => a.id))
        const left = extras.filter((a) => !freshIds.has(a.id) && a.at <= now.getTime() + 8 * 86_400_000)
        if (left.length && fresh.length) expect(Math.min(...left.map((a) => a.at)), tag).toBeGreaterThanOrEqual(Math.max(...fresh.map((a) => a.at)))
        cases++
        entered += fresh.length
        gaveWay += dropped.length
      }
    expect(cases).toBe(25)
    // the rule was met with new alerts really coming in, and base alerts really giving way
    expect(entered).toBeGreaterThan(100)
    expect(gaveWay).toBeGreaterThan(100)
  })
  it('with no new alert (the flag on, no occasion, no intended day, the seasons off) the plan is the base, unchanged', async () => {
    const { B, full } = await inputs()
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const { planWithCalendar } = await import('../../web/src/native/calendar-plan')
    for (const place of CITIES)
      for (const at of MOMENTS) {
        const input = { ...full(place, new Date(at)), extra: { ...EXTRA_DEFAULTS, friday: true, fastBid: true, fastMonThu: true, nameDay: true } }
        expect(planWithCalendar(input, {}), `${place.timeZone} ${at}`).toEqual(B.planAlerts(input))
      }
  })
  it('the base is the same with the seasons on or off: they are new alerts, never the base\'s', async () => {
    const { B, full } = await inputs()
    const { withoutSeasons } = await import('../../web/src/native/reminders')
    for (const place of CITIES.slice(0, 2))
      for (const at of MOMENTS) {
        const input = full(place, new Date(at))
        expect(B.planAlerts(input)).toEqual(B.planAlerts({ ...input, extra: withoutSeasons(input.extra!) }))
      }
  })
  it('the arbiter is B18\'s: every bell kept even past 64 of them; only non-bells give way; with nothing new, the base', async () => {
    const { arbitrate } = await import('../../web/src/native/calendar-plan')
    const mk = (id: number, h: number, kind: string) => ({ id, at: 1e12 + h * 3_600_000, kind, title: '', body: '', url: '' }) as never
    const base = [mk(1, 1, 'fajr'), mk(2, 2, 'ward'), mk(3, 3, 'dhuhr'), mk(4, 4, 'friday')]
    expect(arbitrate(base, [], 1e12, 3)).toEqual(base)
    const out = arbitrate(base, [mk(9, 5, 'myEvent')], 1e12, 3) as { id: number }[]
    expect(out.map((a) => a.id)).toEqual([1, 3, 9])
    const bells = Array.from({ length: 3 }, (_, k) => mk(k + 1, k + 1, 'isha'))
    expect((arbitrate(bells, [mk(9, 5, 'myEvent')], 1e12, 2) as { id: number }[]).map((a) => a.id)).toEqual([1, 2, 3])
    // no bellFloorDays reordering left in the base planner
    expect(read('web/src/native/bells.ts')).not.toContain('bellFloorDays')
    expect(read('web/src/native/notify.ts')).not.toContain('bellFloorDays')
  })
  describe('the suhoor of a day intended where the adhan fills the 64 by itself (before iOS 26; the coordinator, 25 Dec)', () => {
    const DAY = 86_400_000
    const FIVE = BELLS.filter((k) => k !== 'sunrise')
    const isBell = (a: { kind: string }) => BELLS.includes(a.kind)
    /** The plan of a person with these reminders on, `days` ahead of today intended and the suhoor alarm's own switch off. */
    async function planned(place: (typeof CITIES)[number], now: Date, days: string[], more: object = {}) {
      const { B } = await inputs()
      const S = await import('../../web/src/native/suhoor')
      const { planWithCalendar } = await import('../../web/src/native/calendar-plan')
      const input = { place, bells: FIVE, ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now, ...more } as never as Parameters<typeof B.planAlerts>[0]
      const prefs = { ...S.SUHOOR_DEFAULTS, on: false, days }
      const suhoor = S.suhoorAlerts(S.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs, now } as never), prefs, 'ar', place.timeZone, (d) => B.alertId(d, 'suhoor'))
      const base = B.planAlerts(input)
      const without = planWithCalendar(input, { intended: days })
      const out = planWithCalendar(input, { intended: days, suhoor })
      const ids = new Set(out.map((a) => a.id))
      const gone = base.filter((a) => !ids.has(a.id))
      return { base, without, out, ids, gone, asked: suhoor.map((a) => a.id), nights: out.filter((a) => a.kind === 'suhoor').map((a) => a.id) }
    }
    const key = (now: Date, k: number, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(now.getTime() + k * DAY))
    /** The farthest adhans of a plan (the sunrise is none: an alert the person chose beside them). */
    const far = (base: { kind: string; at: number }[], n: number) => base.filter((a) => isBell(a) && a.kind !== 'sunrise').sort((a, b) => b.at - a.at).slice(0, n)
    it('5 cities × 5 moments, the five adhans alone or with the sunrise, the day after tomorrow intended: its suhoor is in, for the farthest adhan, a week away or more; nothing else moves', async () => {
      let met = 0
      for (const place of CITIES)
        for (const [at, bells] of MOMENTS.flatMap((m) => [[m, FIVE], [m, BELLS]] as const)) {
          const now = new Date(at)
          const r = await planned(place, now, [key(now, 2, place.timeZone)], { bells })
          const tag = `${place.timeZone} ${at} ${bells.length}`
          // (a day of Ramadan, an Eid's, or one with no Fajr has none of its own)
          expect(r.nights, tag).toEqual(r.asked)
          expect(r.gone, tag).toEqual(far(r.base, r.asked.length))
          for (const a of r.gone) expect(a.at, tag).toBeGreaterThanOrEqual(now.getTime() + 7 * DAY)
          expect(r.out.length, tag).toBe(64)
          met += r.asked.length
        }
      expect(met).toBeGreaterThan(30)
    })
    it('one place for a day, three at most, the nearest days first; the adhan of the week ahead never gives way', async () => {
      const [place, now] = [CITIES[0], new Date('2026-12-14T09:00:00Z')]
      const r = await planned(place, now, [1, 2, 3, 4, 5].map((k) => key(now, k, place.timeZone)))
      expect(r.asked).toHaveLength(5)
      expect(r.nights).toEqual(r.asked.slice(0, 3))
      expect(r.gone.sort((a, b) => b.at - a.at)).toEqual(far(r.base, 3))
      // a plan with no adhan a week away: the week's adhan and the iqama fill the 64. The farthest other alert gives way, as before
      const six = await planned(place, now, [key(now, 2, place.timeZone)], { iqama: { on: true, min: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } } })
      expect(Math.max(...six.base.map((a) => a.at)) - now.getTime()).toBeLessThan(7 * DAY)
      expect(six.nights).toEqual(six.asked)
      expect(six.gone.length).toBeGreaterThan(0)
      expect(six.gone.some(isBell)).toBe(false)
      expect(Math.min(...six.gone.map((a) => a.at))).toBeGreaterThanOrEqual(Math.max(...six.base.filter((a) => !isBell(a) && six.ids.has(a.id)).map((a) => a.at)))
    })
    it('no other alert the person chose gives way to it while an adhan a week away is there; and with a place free no adhan does', async () => {
      const [place, now] = [CITIES[0], new Date('2026-12-14T09:00:00Z')]
      const day = [key(now, 2, place.timeZone)]
      const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
      const others = (xs: { id: number; kind: string }[]) => xs.filter((a) => !isBell(a) && a.kind !== 'suhoor').map((a) => a.id)
      for (const more of [{ extra: { ...EXTRA_DEFAULTS, nameDay: true } }, { adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 }, adhkarTexts: { title: 'مسلم', morning: 'أ', evening: 'م', morningUrl: '/a', eveningUrl: '/a' } }]) {
        const r = await planned(place, now, day, more)
        expect(r.nights).toEqual(r.asked)
        // theirs are what they are without the suhoor
        expect(others(r.out)).toEqual(others(r.without))
        expect(r.gone.filter(isBell)).toEqual(far(r.base, 1))
      }
      // one adhan alone: sixty days of it, and places free
      const one = await planned(place, now, day, { bells: ['fajr'] })
      expect([one.nights, one.gone]).toEqual([one.asked, []])
      // the goals keep the places given them (notify.ts: the 64 less theirs)
      const goals = await planned(place, now, day, { limit: 58 })
      expect([goals.nights, goals.out.length, goals.gone]).toEqual([goals.asked, 58, far(goals.base, 1)])
    })
    it('the app opened again: the adhan that gave its place is back, the next day already and once the day has passed', async () => {
      const [place, now] = [CITIES[0], new Date('2026-12-14T09:00:00Z')]
      const day = [key(now, 2, place.timeZone)]
      const first = await planned(place, now, day)
      const gave = first.gone[0]
      expect([first.gone.length, first.ids.has(gave.id)]).toEqual([1, false])
      const next = await planned(place, new Date(now.getTime() + DAY), day)
      expect([next.nights, next.ids.has(gave.id), next.gone.length]).toEqual([first.nights, true, 1])
      const after = await planned(place, new Date(now.getTime() + 3 * DAY), day)
      expect([after.nights, after.ids.has(gave.id), after.out]).toEqual([[], true, after.base])
      // with ten days still before it
      expect(gave.at - (now.getTime() + 3 * DAY)).toBeGreaterThan(8 * DAY)
    })
    it('Ramadan\'s own suhoor has its places in the plan itself, for the week ahead, and gives and takes none of these', async () => {
      const { B } = await inputs()
      const S = await import('../../web/src/native/suhoor')
      const { budgetPlan } = await import('../../web/src/native/goal-budget')
      const [place, now] = [CITIES[0], new Date('2027-02-14T09:00:00Z')]
      const prefs = { ...S.SUHOOR_DEFAULTS, on: true, days: [] }
      const suhoor = S.suhoorAlerts(S.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs, now } as never), prefs, 'ar', place.timeZone, (d) => B.alertId(d, 'suhoor'))
      const base = B.planAlerts({ place, bells: FIVE, ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now } as never)
      const plan = budgetPlan([...base, ...suhoor], [], now.getTime()).alerts.map((a) => a.id)
      const week = suhoor.filter((a) => a.at <= now.getTime() + 7 * DAY)
      expect(week.length).toBe(7)
      for (const a of week) expect(plan).toContain(a.id)
    })
  })
  it('notify plans through calendar-plan.ts in the premium build, the intended suhoor among the new; an occasion rings the reminders\' quiet sound', () => {
    const n = read('web/src/native/notify.ts')
    // after the goals' budget, in the room it leaves, on the leave alerts' fit (the chain review of 15 Dec)
    expect(n).toMatch(/const budget = budgetPlan\(suhoorRest\.length \? \[\.\.\.plan, \.\.\.suhoorRest\] : plan, goalAlerts, now\.getTime\(\)\)[\s\S]*const room = \{ \.\.\.input!, limit: IOS_PENDING_LIMIT - chosen\.length \}[\s\S]*planWithLeave\(room, prefs\.mosque, undefined, budget\.base\)[\s\S]*cal\.planWithCalendar\(room, \{[\s\S]*, leaveFit\)[\s\S]*nmBudget\(calFit, chosen, ctx\.nm!\)/)
    expect(n).toContain('suhoor: suhoor.filter((a) => a.intended)')
    expect(n).toContain("k === SEASON_KIND || k === 'myEvent' || isPreKind(k)")
    expect(read('web/src/native/device.ts')).toContain("const withCalendar = (p: AlertPrefs): AlertPrefs => (import.meta.env.VITE_POLISH_CALENDAR === 'on' ? {")
    expect(read('web/src/native/device.ts')).toContain("const eventWords = import.meta.env.VITE_POLISH_CALENDAR === 'on' ? await import('./my-calendar-strings')")
    expect(n).not.toContain('my-calendar-strings')
    // the id ranges: B18's leave 1.1e9–1.2e9, the occasions 1.2e9–1.5e9, the goals 1.5e9–1.7e9, B17's plan 1.7e9–1.8e9
    expect(read('web/src/native/my-calendar.ts')).toMatch(/EVENT_ID_BASE = 1_200_000_000[\s\S]*EVENT_ID_END = 1_500_000_000/)
  })
})

describe('the settings name the days intended (review of 15 Dec, point 6)', () => {
  beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
  afterAll(() => void vi.unstubAllEnvs())
  it('a line under the fasting reminders with each day ahead, in the language; none without a day; Urdu not masculine-only', async () => {
    const { SeasonReminderRows } = await import('../../web/src/native/SeasonReminderRows')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const { MY_CALENDAR_TEXT } = await import('../../web/src/native/my-calendar-strings')
    const { gregorianText } = await import('../../web/src/v2/daily/format')
    const ahead = new Date(Date.now() + 3 * 86_400_000)
    const key = `${ahead.getFullYear()}-${String(ahead.getMonth() + 1).padStart(2, '0')}-${String(ahead.getDate()).padStart(2, '0')}`
    const row = (lang: Lang, intended: string[]) => render(lang, h(SeasonReminderRows, { ex: EXTRA_DEFAULTS, apply: () => {}, lang, intended }))
    expect(row('ar', [])).not.toContain('alert-intended-days')
    expect(row('ar', ['2020-01-01'])).not.toContain('alert-intended-days')
    {
      const ar = row('ar', ['2020-01-01', key])
      expect(ar).toContain('data-testid="alert-intended-days"')
      expect(ar).toContain('منبّه السحور وتذكير المساء في أيام نويتَ صيامها: ')
      expect(ar).toContain(gregorianText(new Date(ahead.getFullYear(), ahead.getMonth(), ahead.getDate(), 12), 'ar', { weekday: 'long', day: 'numeric', month: 'long' }))
      expect(ar).not.toContain('2020')
      expect(row('en', [key])).toContain('Suhoor alarm and evening reminder on the days you intend to fast: ')
    }
    // the settings read the saved days themselves (suhoor.ts loadSuhoorPrefs)
    expect(read('web/src/native/SeasonReminderRows.tsx')).toContain('(intended ?? loadSuhoorPrefs().days)')
    for (const l of Object.keys(MY_CALENDAR_TEXT)) expect(MY_CALENDAR_TEXT[l as Lang].intendedDays, l).toContain('{days}')
    // Urdu: «اس دن روزے کی نیت ہے» (no «رکھتا»: the reader may be a woman)
    expect(MY_CALENDAR_TEXT.ur.intend).toBe('اس دن روزے کی نیت ہے')
    expect(JSON.stringify(MY_CALENDAR_TEXT.ur)).not.toMatch(/رکھتا|رکھتی|کرتا ہوں/)
  })
})

describe('one fasting reminder an evening (review of 15 Dec, merge step 1)', () => {
  beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
  afterAll(() => void vi.unstubAllEnvs())
  it('on a season\'s night the base\'s Monday-Thursday or white days\' reminder gives way; the adhan stays; other nights keep theirs', async () => {
    const B = await import('../../web/src/native/bells')
    const R = await import('../../web/src/native/reminders')
    const { planWithCalendar } = await import('../../web/src/native/calendar-plan')
    const night = (id: number) => Math.floor((id - 1) / B.DAY_SLOTS)
    const voluntary = (k: string) => k === 'fastBid' || k === 'fastMonThu'
    let met = 0
    // every evening a season falls on, two Hijri years, in Riyadh and London, with Monday-Thursday and the white days on
    for (const place of [RIY, { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London' }])
      for (let k = 0; k < 720; k++) {
        const day = new Date(Date.UTC(2026, 5, 20 + k))
        const ymd = { y: day.getUTCFullYear(), m: day.getUTCMonth() + 1, d: day.getUTCDate() }
        if (!R.seasonFor(ymd, 0, { fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true })) continue
        const now = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d, 6))
        const input = { place, bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now, extra: { ...R.EXTRA_DEFAULTS, fastBid: true, fastMonThu: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true } } as never as Parameters<typeof B.planAlerts>[0]
        const base = B.planAlerts(input)
        const out = planWithCalendar(input, {})
        const seasonNights = new Set(out.filter((a) => a.kind === 'fastSeason').map((a) => night(a.id)))
        // never two fasting reminders on one evening
        for (const n of seasonNights) expect(out.filter((a) => voluntary(a.kind) && night(a.id) === n), `${place.timeZone} ${ymd.y}-${ymd.m}-${ymd.d}`).toEqual([])
        // the base's voluntary reminders of the other nights stay, as do all the adhan alerts
        const kept = new Set(out.map((a) => a.id))
        for (const a of base) if (voluntary(a.kind) && !seasonNights.has(night(a.id)) && a.at <= Math.max(...out.filter((x) => !B.KINDS.slice(0, 6).includes(x.kind)).map((x) => x.at))) expect(kept.has(a.id), `${place.timeZone} ${ymd.y}-${ymd.m}-${ymd.d} ${a.kind} ${new Date(a.at).toISOString()} seasons ${[...seasonNights]} n ${night(a.id)} out ${out.length} base ${base.length}`).toBe(true)
        expect(out.filter((a) => B.KINDS.slice(0, 6).includes(a.kind))).toEqual(base.filter((a) => B.KINDS.slice(0, 6).includes(a.kind)))
        expect(out.length).toBeLessThanOrEqual(64)
        if (base.some((a) => voluntary(a.kind) && seasonNights.has(night(a.id)))) met++
      }
    // the case really arose: a season's night that the base gave a Monday-Thursday or white days' reminder
    expect(met).toBeGreaterThan(3)
  })
})

describe('the four arbiters in one plan (merge with ramadan-148, then the chain review of 15 Dec)', () => {
  // The settings' plan with the suhoor and the goals is budgeted first, as every build does (goal-budget.ts budgetPlan);
  // B18's leave alerts, B16's calendar and B17's reminder then fit only into the room it leaves.
  const FLAGS = ['VITE_POLISH_MOSQUES', 'VITE_POLISH_CALENDAR', 'VITE_POLISH_NEWMUSLIM'] as const
  afterAll(() => void vi.unstubAllEnvs())
  const BELLS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
  const CITIES = [
    { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' },
    { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London' },
    { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' },
    { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' },
    { lat: 64.1466, lng: -21.9426, timeZone: 'Atlantic/Reykjavik' },
    { lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney' },
  ]
  // the reviewer's 14: Rajab, Sha'ban, the eve of Ramadan and its days, the last ten, Shawwal, Dhu al-Hijjah and Arafah,
  // Muharram and Ashura, a year on
  const MOMENTS = [
    '2026-12-15T09:00:00Z', '2026-12-17T21:30:00Z', '2027-01-20T12:00:00Z', '2027-02-02T18:00:00Z', '2027-02-05T10:00:00Z',
    '2027-02-20T02:00:00Z', '2027-03-08T16:00:00Z', '2027-03-27T23:30:00Z', '2027-05-03T08:00:00Z', '2027-05-12T15:00:00Z',
    '2027-06-10T06:00:00Z', '2027-06-14T17:00:00Z', '2028-01-22T10:00:00Z', '2028-01-24T19:00:00Z',
  ]
  const DAY = 86_400_000
  type Sent = { id: number; at: number; kind: string; json: string }
  // `far`: on Android the five prayers go on past the plan's 64, to thirty days (android/far-prayers.ts, the review of 27 Dec):
  // taken apart here, so the plan's own 64 are held to every rule below as before
  function fakeSystem(ios: boolean, far: ReadonlySet<number>) {
    const sent: Sent[] = []
    const past: Sent[] = []
    const take = (ns: { id: number; schedule: { at: Date }; extra: Record<string, unknown> }[]) => {
      for (const n of ns) {
        // (d) one id once
        if (sent.some((p) => p.id === n.id) || past.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
        ;(far.has(n.id) ? past : sent).push({ id: n.id, at: n.schedule.at.getTime(), kind: String(n.extra.kind), json: JSON.stringify(n) })
      }
      // (c) iOS keeps 64
      if (sent.length > 64) throw new Error(`${sent.length} pending`)
    }
    const api = {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      getPending: async () => ({ notifications: [] }),
      cancel: async () => undefined,
      schedule: async ({ notifications }: { notifications: never[] }) => (take(notifications), { notifications: (notifications as { id: number }[]).map((n) => ({ id: n.id })) }),
      checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
      ...(ios ? { apply: async ({ notifications }: { notifications: never[] }) => take(notifications) } : {}),
    }
    return { sent, past, api: api as never }
  }
  it('6 cities × 14 moments × 2 settings × iOS and Android × (no goals, goals, goal alarms), the suhoor as notifications: the adhan, suhoor and goal alerts exactly as with the switches off, but the adhans a week away that give their places to days intended; only the farthest others give way; ≤ 64; every id once and in its range', async () => {
    const B = await import('../../web/src/native/bells')
    const S = await import('../../web/src/native/suhoor')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const C = await import('../../web/src/native/my-calendar')
    const { ymdIn } = await import('../../web/src/daily/prayer')
    const { eventWords } = await import('../../web/src/native/my-calendar-strings')
    const { goalAlertId } = await import('../../web/src/daily/goal-reminders')
    const { nmAlertId } = await import('../../web/src/starter/new-muslim/premium/nm-reminder')
    const { reschedule } = await import('../../web/src/native/notify')
    const { farPrayers, RENEW_ID } = await import('../../web/src/native/android/far-prayers')
    let events = C.readEvents(null)
    for (let d = 1; d <= 30; d++) events = C.addEvent(events, { name: `م${d}`, basis: d % 3 ? 'hijri' : 'gregorian', y: d % 3 ? 1448 : 2026, m: 1, d, repeat: 'monthly', remind: (['day', 'dayBefore', 'weekBefore'] as const)[d % 3], time: `${String(7 + (d % 12)).padStart(2, '0')}:15` })
    const ex = { ...EXTRA_DEFAULTS, friday: true, fastBid: true, fastMonThu: true, nameDay: true }
    const seasons = { fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true }
    const SETTINGS = {
      full: { bells: BELLS, ward: true, adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 }, extra: ex, pre: { on: true, min: 10 }, iqama: { on: true, min: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } }, occasions: { on: true, off: [] }, wird: { on: true, prayer: 'fajr', min: 15 } },
      bells: { bells: BELLS, ward: false },
    }
    const KEPT = new Set([...BELLS, 'suhoor', 'goal'])
    const range = (kind: string): [number, number] =>
      kind.startsWith('leave') ? [1.1e9, 1.2e9] : kind === 'myEvent' ? [1.2e9, 1.5e9] : kind === 'goal' ? [1.5e9, 1.7e9] : kind === 'newmuslim' ? [1.7e9, 1.8e9] : [1, 1.1e9]
    const seen = new Set<string>()
    let cases = 0
    let gaveWay = 0
    let gaveBells = 0
    for (const [sn, settings] of Object.entries(SETTINGS))
      for (const place of CITIES)
        for (const at of MOMENTS)
          for (const ios of [true, false])
            for (const goalMode of ['none', 'goals', 'alarms'] as const) {
              const now = new Date(at)
              const tag = `${sn} ${place.timeZone} ${at} ${ios ? 'ios' : 'android'} ${goalMode}`
              const today = ymdIn(now, place.timeZone)
              const ctx = { place: { ...place, name: 'x', source: 'city' }, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: ios ? 'ios' : 'android', hijriOffset: 0, adhkarTexts: { title: 'مسلم', morning: 'أ', evening: 'م', morningUrl: '/a', eveningUrl: '/a' } }
              // the suhoor as notifications (no AlarmKit): Ramadan, Mondays-Thursdays and the white days; with B16, the intended days too
              const intended = [2, 3, 5, 9, 12].map((k) => C.dayKey(B.addDays(today, k)))
              const sOf = (days: string[]) => {
                const sp = { ...S.SUHOOR_DEFAULTS, on: true, monThu: true, white: true, days }
                return S.suhoorAlerts(S.suhoorSlots({ place, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs: sp, now } as never), sp, 'ar', place.timeZone, (d) => B.alertId(d, 'suhoor'))
              }
              const goals = () =>
                goalMode === 'none'
                  ? undefined
                  : {
                      alerts: [0, 1, 2].flatMap((k) => [0, 1].map((slot) => ({ id: goalAlertId(B.addDays(today, k), slot), at: now.getTime() + k * DAY + (2 + slot) * 3_600_000, kind: 'goal' as const, goal: `g${slot}`, day: C.dayKey(B.addDays(today, k)), title: 'هدف', body: 'أهدافي', url: '/today/goals', style: goalMode === 'alarms' && slot ? ('alarm' as const) : ('notification' as const), sound: 'default' as const }))),
                      ...(goalMode === 'alarms' ? { alarms: async (w: { id: number }[]) => new Set(w.map((g) => g.id)) } : {}),
                    }
              // the switches off: the settings' plan, the suhoor and the goals as every build budgets them
              for (const f of FLAGS) vi.stubEnv(f, 'off')
              const input = { ...settings, place, method: ctx.method, asr: ctx.asr, lang: ctx.lang, hijriOffset: 0, adhkarTexts: ctx.adhkarTexts, now } as never
              // and the one notice before the last of them
              const far = new Set(ios ? [] : [...farPrayers(B.planAlerts(input), input).map((a) => a.id), RENEW_ID])
              const off = fakeSystem(ios, far)
              await reschedule(off.api, settings as never, { ...ctx, suhoor: sOf([]) } as never, now, undefined, goals() as never)
              // the three on, each with something to plan
              for (const f of FLAGS) vi.stubEnv(f, 'on')
              const mosque = { id: 'm', name: 'مسجد', street: null, lat: place.lat + 0.003, lng: place.lng }
              const prefs = { ...settings, extra: { ...(('extra' in settings && settings.extra) || EXTRA_DEFAULTS), ...seasons }, mosque: { mine: mosque, jumua: mosque, leave: { on: true, min: 10, prayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] } }, calendar: { events, intended } }
              const nm = [0, 1, 2].map((k) => ({ id: nmAlertId(B.addDays(today, k)), at: now.getTime() + k * DAY + 5 * 3_600_000, kind: 'newmuslim' as const, title: 'اليوم ٤', body: '', url: '/learn' }))
              const on = fakeSystem(ios, far)
              const onSuhoor = sOf(intended)
              await reschedule(on.api, prefs as never, { ...ctx, suhoor: onSuhoor, nm, eventWords: eventWords('ar') } as never, now, undefined, goals() as never)
              for (const f of FLAGS) vi.stubEnv(f, 'off')
              for (const s of [off, on]) expect(new Set(s.past.map((p) => p.id)), tag).toEqual(far)
              cases++
              for (const p of on.sent) seen.add(p.kind.startsWith('leave') ? 'leave' : p.kind)
              // (a) the adhan, suhoor and goal alerts of the switches off, exactly, notification by notification; and
              // none of them the switches add (the intended days' suhoor being B16's own new alerts)
              const onById = new Map(on.sent.map((p) => [p.id, p]))
              const offIds = new Set(off.sent.map((p) => p.id))
              const intendedIds = new Set(onSuhoor.filter((a) => a.intended).map((a) => a.id))
              // but the farthest adhans, a week away or more, that gave their places to the suhoor of days intended: one each, three at most
              // (the coordinator, 25 December)
              const nights = on.sent.filter((p) => intendedIds.has(p.id) && !offIds.has(p.id)).length
              const adhan = (p: Sent) => BELLS.includes(p.kind) && p.kind !== 'sunrise'
              const gave = off.sent.filter((p) => adhan(p) && !onById.has(p.id))
              const gaveIds = new Set(gave.map((p) => p.id))
              expect(gave.length, `${tag} gave`).toBeLessThanOrEqual(Math.min(3, nights))
              if (gave.length) {
                expect(Math.min(...gave.map((p) => p.at)), `${tag} gave`).toBeGreaterThanOrEqual(Math.max(now.getTime() + 7 * DAY, ...on.sent.filter(adhan).map((p) => p.at)))
                gaveBells += gave.length
              }
              for (const p of off.sent.filter((p) => KEPT.has(p.kind) && !gaveIds.has(p.id))) expect(onById.get(p.id)?.json, `${tag} ${p.kind} ${new Date(p.at).toISOString()}`).toBe(p.json)
              for (const p of on.sent.filter((p) => KEPT.has(p.kind) && !offIds.has(p.id))) expect(p.kind === 'suhoor' && intendedIds.has(p.id), `${tag} added ${p.kind}`).toBe(true)
              // (b) what gave way: never kept, and farther than every other alert kept (a voluntary evening a season took
              // is a replacement: one fasting reminder an evening)
              const seasonNights = new Set(on.sent.filter((p) => p.kind === 'fastSeason').map((p) => Math.floor((p.id - 1) / B.DAY_SLOTS)))
              const dropped = off.sent.filter((p) => !onById.has(p.id) && !gaveIds.has(p.id))
              for (const p of dropped) expect(KEPT.has(p.kind), tag).toBe(false)
              const gone = dropped.filter((p) => !((p.kind === 'fastBid' || p.kind === 'fastMonThu') && seasonNights.has(Math.floor((p.id - 1) / B.DAY_SLOTS))))
              const keptOthers = off.sent.filter((p) => !KEPT.has(p.kind) && onById.has(p.id))
              if (gone.length && keptOthers.length) expect(Math.min(...gone.map((p) => p.at)), tag).toBeGreaterThanOrEqual(Math.max(...keptOthers.map((p) => p.at)))
              gaveWay += gone.length
              // (c) ≤ 64 and (d) every id once: the fake system throws otherwise; each id in its range
              for (const p of on.sent) {
                const [lo, hi] = range(p.kind)
                expect(p.id >= lo && p.id < hi, `${tag} ${p.kind} ${p.id}`).toBe(true)
              }
            }
    expect(cases).toBe(2 * 6 * 14 * 2 * 3)
    // all four planned beside the settings' own, and some of the base's farthest alerts really gave way
    for (const k of ['leave', 'myEvent', 'fastSeason', 'goal', 'newmuslim', 'suhoor', 'fajr']) expect(seen.has(k), k).toBe(true)
    expect(gaveWay).toBeGreaterThan(0)
    expect(gaveBells).toBeGreaterThan(0)
  }, 900_000)
})

describe('the flag-off build carries none of B16\'s strings (the size review of 15 Dec, budget-0072-add160)', () => {
  it('the packs keep every string; a build with VITE_POLISH_CALENDAR off drops only B16\'s three tables, one with it on keeps the pack byte for byte', async () => {
    const { FLAG_TABLES, dropFlagTables } = await import('../../web/flag-packs')
    const ids = Object.keys(FLAG_TABLES).filter((id) => FLAG_TABLES[id][0] === 'VITE_POLISH_CALENDAR')
    expect(ids.sort()).toEqual(['web/src/native/my-calendar-strings.ts#MY_CALENDAR_TEXT', 'web/src/native/season-reminder-strings.ts#SEASON_REMINDER_TEXT', 'web/src/v2/polish/calendar/strings-calendar-premium.ts#CALENDAR_PREMIUM'])
    const dir = path.join(ROOT, 'web/src/i18n/packs')
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8')
      const pack = JSON.parse(src)
      for (const id of ids) expect(Object.keys(pack[id] ?? {}).length, `${f} ${id}`).toBeGreaterThan(0)
      // switch on: the pack as it is
      expect(dropFlagTables(src, Object.fromEntries(Object.values(FLAG_TABLES))), f).toBeNull()
      // switch off: those tables gone, every other table and string the same
      const off = JSON.parse(dropFlagTables(src, {})!)
      for (const id of ids) expect(off[id], f).toBeUndefined()
      const rest = Object.fromEntries(Object.entries(pack).filter(([k]) => !(k in FLAG_TABLES)))
      expect(Object.fromEntries(Object.entries(off).filter(([k]) => !(k in FLAG_TABLES))), f).toEqual(rest)
    }
    expect(read('web/vite.config.ts')).toMatch(/flagPacks\(\{ \.\.\.process\.env, \.\.\.env \}\)/)
  })
  it('only the premium code reads the seasons\' words: the reminders module takes them as a type, B16\'s planner hands them in', () => {
    const rem = read('web/src/native/reminders.ts')
    expect(rem).not.toMatch(/^import \{[^}]*\} from '\.\/season-reminder-strings'/m)
    expect(rem).toMatch(/^import type \{ SeasonReminderText \} from '\.\/season-reminder-strings'/m)
    const plan = read('web/src/native/calendar-plan.ts')
    expect(plan).toContain("remindersOfDay(day, t, seasons, input.lang, offset, input.reminderHadiths, SEASON_REMINDER_TEXT, input.eids)")
    expect(plan).toContain('intendedReminder(day, t, input.extra, input.lang, offset, intended, SEASON_REMINDER_TEXT, input.eids)')
    // every module that imports the strings' values is behind the switch, lazily
    for (const f of ['web/src/native/SeasonReminderRows.tsx', 'web/src/v2/polish/calendar/FastRemindSheet.tsx', 'web/src/v2/polish/calendar/CalendarPremium.tsx', 'web/src/v2/polish/calendar/MyCalendar.tsx', 'web/src/native/calendar-plan.ts'])
      expect(read(f), f).toMatch(/from '[./]+(native\/)?(season-reminder|my-calendar)-strings'/)
    expect(read('web/src/native/AlertSettings.tsx')).toMatch(/const SeasonReminderRows = import\.meta\.env\.VITE_POLISH_CALENDAR === 'on' \? lazy\(/)
  })
})
