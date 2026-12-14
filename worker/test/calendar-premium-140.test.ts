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
import { describe, expect, it, vi } from 'vitest'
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
    // the tile in the phone's app only
    expect(read('web/src/v2/polish/calendar/CalendarPremium.tsx')).toMatch(/\{native && \(\s*<div className="cp-tiles"/)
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
