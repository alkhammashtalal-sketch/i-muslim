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
  it('a day intended has its alarm with the switch off; never a day «لا يُصام»; the default 45 minutes', async () => {
    const S = await import('../../web/src/native/suhoor')
    const { dayTimes } = await import('../../web/src/daily/prayer')
    expect(S.SUHOOR_DEFAULTS.minutes).toBe(45)
    expect(S.SUHOOR_DEFAULTS.days).toEqual([])
    // Wednesday 16 December 2026 (an ordinary day), 9 March 2027 (Eid al-Fitr, «لا يُصام»)
    const prefs = S.normalizeSuhoor({ on: false, days: ['2026-12-16', '2027-03-09', 'nonsense'] })
    expect(prefs.days).toEqual(['2026-12-16', '2027-03-09'])
    expect(S.suhoorActive(prefs)).toBe(true)
    const slots = S.suhoorSlots({ place: RIY, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs, now: new Date('2026-12-14T12:00:00+03:00'), days: 60 })
    expect(slots.map((x) => [x.day, x.reason])).toEqual([['2026-12-16', 'intended']])
    const fajr = dayTimes(RIY, ymdK('2026-12-16'), { method: 'UmmAlQura', asr: 'shafi' }).fajr.getTime()
    expect(slots[0].at).toBe(fajr - 45 * 60_000)
    // the switch on: Monday/Thursday and the intended day together, each once
    const both = S.suhoorSlots({ place: RIY, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs: { ...prefs, on: true, monThu: true }, now: new Date('2026-12-14T12:00:00+03:00'), days: 7 })
    expect(both.map((x) => [x.day, x.reason])).toEqual([['2026-12-16', 'intended'], ['2026-12-17', 'monThu'], ['2026-12-21', 'monThu']])
    // nothing native: the page hands the same slots to the existing SuhoorAlarm (suhoorNative), «on» while a day is intended
    expect(S.suhoorNative(slots, prefs, 'ar', RIY.timeZone, 'إيقاف').on).toBe(true)
    expect(S.suhoorActive(S.normalizeSuhoor({}))).toBe(false)
  })
  it('the evening before an intended day: one reminder in the seasons\' slot, never twice, never before a day «لا يُصام»', async () => {
    const { planAlerts, alertId } = await import('../../web/src/native/bells')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const now = new Date('2026-12-14T12:00:00+03:00')
    const base = { place: RIY, bells: [], ward: false, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now, days: 30 }
    const p = planAlerts({ ...base, intended: ['2026-12-16', '2027-03-09'] })
    expect(p.map((a) => [a.kind, a.id, a.title])).toEqual([['fastSeason', alertId(ymdK('2026-12-15'), 'fastSeason'), 'صيام نويتَه']])
    // Thursday 17 December intended with the Monday-Thursday reminder on: the reminder that evening is the one
    const q = planAlerts({ ...base, days: 5, extra: { ...EXTRA_DEFAULTS, fastMonThu: true }, intended: ['2026-12-17'] })
    expect(q.filter((a) => a.at < new Date('2026-12-17T00:00:00+03:00').getTime()).map((a) => a.kind)).toEqual(['fastMonThu'])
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
    const { planAlerts } = await import('../../web/src/native/bells')
    const { reschedule } = await import('../../web/src/native/notify')
    const { eventWords } = await import('../../web/src/native/my-calendar-strings')
    let all = C.addEvent(C.readEvents(null), { name: 'ذكرى', basis: 'gregorian', y: 2026, m: 12, d: 20, repeat: 'yearly', remind: 'dayBefore', time: '20:30' })
    all = C.addEvent(all, { name: 'موعد', basis: 'hijri', y: 1448, m: 7, d: 10, repeat: 'once', remind: 'weekBefore', time: '08:00' })
    expect(all.list.map((e) => [e.id, e.n])).toEqual([['e1', 1], ['e2', 2]])
    const now = new Date('2026-12-14T12:00:00+03:00')
    const base = { place: RIY, bells: [], ward: false, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now, days: 30, eventWords: eventWords('ar') }
    const p = planAlerts({ ...base, events: all })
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
    expect(read('web/src/native/my-calendar-strings.ts')).toContain("'مناسباتك على جوالك، ولا تصلنا.'")
    const { ACTIVITY_KEYS } = await import('../../web/src/storage/erase')
    expect(ACTIVITY_KEYS).toEqual(expect.arrayContaining([C.MY_EVENTS_KEY, C.MY_FASTS_KEY]))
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

describe('item 8: the one budget of 64, no adhan alert ever dropped for another', () => {
  it('everything on and the budget full: every prayer bell of the floor days stays, before any other alert; the rest nearest first', async () => {
    const B = await import('../../web/src/native/bells')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const { OCCASION_IDS } = await import('../../web/src/native/occasions')
    const { PRAYER_FLOOR_DAYS, budgetPlan } = await import('../../web/src/native/goal-budget')
    const C = await import('../../web/src/native/my-calendar')
    const { eventWords } = await import('../../web/src/native/my-calendar-strings')
    const BELLS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
    // forty occasions with a reminder every day of the month (monthly on each day, a reminder on the day and the day before)
    let events = C.readEvents(null)
    for (let d = 1; d <= 30; d++) events = C.addEvent(events, { name: `م${d}`, basis: 'hijri', y: 1448, m: 1, d, repeat: 'monthly', remind: d % 2 ? 'day' : 'dayBefore', time: `0${d % 9}:15` })
    const intended = Array.from({ length: 30 }, (_, k) => C.dayKey({ y: 2026, m: 12, d: 15 + (k % 17) }))
    const extra = { ...EXTRA_DEFAULTS, friday: true, fastBid: true, fastMonThu: true, nameDay: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true }
    const everything = {
      place: RIY,
      bells: BELLS,
      ward: true,
      adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
      adhkarTexts: { title: 'مسلم', morning: 'أ', evening: 'م', morningUrl: '/a', eveningUrl: '/a' },
      extra,
      pre: { on: true, min: 10 },
      iqama: { on: true, min: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } },
      occasions: { on: true, off: [] },
      wird: { on: true, prayer: 'fajr', min: 15 },
      events,
      eventWords: eventWords('ar'),
      intended,
      method: 'UmmAlQura' as const,
      asr: 'shafi' as const,
      lang: 'ar',
    } as never as Parameters<typeof B.planAlerts>[0]
    expect(OCCASION_IDS.length).toBeGreaterThan(0)
    let checked = 0
    // many moments: a week of Rajab, Dhul-Hijjah 1448 (Arafah, the Eid, Tashreeq), the eve of Ramadan
    for (const at of ['2026-12-14T12:00:00+03:00', '2026-12-17T03:00:00+03:00', '2026-12-20T23:50:00+03:00', '2027-05-12T18:00:00+03:00', '2027-02-06T21:00:00+03:00']) {
      const now = new Date(at)
      const floorEnd = now.getTime() + PRAYER_FLOOR_DAYS * 86_400_000
      const bellsOnly = B.planAlerts({ ...everything, ward: false, adhkar: undefined, extra: undefined, pre: undefined, iqama: undefined, occasions: undefined, wird: undefined, events: undefined, intended: undefined, now } as never)
      const full = B.planAlerts({ ...everything, now, bellFloorDays: PRAYER_FLOOR_DAYS })
      // the budget is full, and never more than 64
      expect(full.length, at).toBe(64)
      // every kind there is: the floor's bells and others
      expect(full.some((a) => !BELLS.includes(a.kind)), at).toBe(true)
      // 1. every prayer bell of the floor days that the bells alone would plan is planned with everything on
      const floorBells = bellsOnly.filter((a) => a.at <= floorEnd).map((a) => a.id)
      expect(floorBells.length, at).toBeGreaterThanOrEqual(PRAYER_FLOOR_DAYS * 6 - 6)
      const ids = new Set(full.map((a) => a.id))
      for (const id of floorBells) expect(ids.has(id), `${at}: bell ${id}`).toBe(true)
      // 2. no other alert is kept while a bell before it is dropped (no adhan gives way to another alert)
      const kept = full.filter((a) => !BELLS.includes(a.kind))
      const lastOther = Math.max(...kept.map((a) => a.at))
      for (const b of bellsOnly) if (b.at <= Math.min(lastOther, floorEnd)) expect(ids.has(b.id), `${at}: bell ${b.id} before ${lastOther}`).toBe(true)
      // 3. the rest nearest first: no alert outside the floor is dropped while a later one is kept
      const wide = B.planAlerts({ ...everything, now, limit: 10_000, days: 14 })
      const otherKept = full.filter((a) => !(BELLS.includes(a.kind) && a.at <= floorEnd))
      const cut = Math.max(...otherKept.map((a) => a.at))
      for (const a of wide) if (!(BELLS.includes(a.kind) && a.at <= floorEnd) && a.at < cut) expect(ids.has(a.id), `${at}: ${a.kind} ${a.id}`).toBe(true)
      // 4. in time order, unique ids
      expect(full.map((a) => a.at)).toEqual([...full.map((a) => a.at)].sort((a, b) => a - b))
      expect(ids.size).toBe(full.length)
      // 5. and through the goals' budget too (goal-budget.ts): the floor's bells before any goal
      const goals = Array.from({ length: 40 }, (_, k) => ({ id: 1_600_000_000 + k, at: now.getTime() + (k + 1) * 3_600_000, kind: 'goal' as const, title: 'g', body: '', url: '/', goal: 'g', day: '2026-12-14', style: 'notification' as const }))
      const budget = budgetPlan(full, goals as never, now.getTime())
      expect(budget.alerts.length).toBeLessThanOrEqual(64)
      const bids = new Set(budget.alerts.map((a) => a.id))
      for (const id of floorBells) expect(bids.has(id), `${at}: bell ${id} with goals`).toBe(true)
      checked += floorBells.length
    }
    expect(checked).toBeGreaterThan(200)
  })
  it('without the floor (the build without the flag) nearest first alone would drop the later days\' bells: the floor is what keeps them', async () => {
    const B = await import('../../web/src/native/bells')
    const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
    const now = new Date('2026-12-14T12:00:00+03:00')
    const input = { place: RIY, bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true, adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 }, adhkarTexts: { title: 'مسلم', morning: 'أ', evening: 'م', morningUrl: '/a', eveningUrl: '/a' }, extra: { ...EXTRA_DEFAULTS, nameDay: true, friday: true }, pre: { on: true, min: 10 }, iqama: { on: true, min: { fajr: 20, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } }, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now } as never as Parameters<typeof B.planAlerts>[0]
    const bells = (p: { kind: string }[]) => p.filter((a) => ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(a.kind)).length
    const before = B.planAlerts(input)
    const floored = B.planAlerts({ ...input, bellFloorDays: 7 })
    expect(before).toHaveLength(64)
    expect(floored).toHaveLength(64)
    expect(bells(floored)).toBeGreaterThan(bells(before))
    expect(bells(floored)).toBe(42)
    // with the bells alone the floor changes nothing
    const only = { ...input, ward: false, adhkar: undefined, extra: undefined, pre: undefined, iqama: undefined } as never as Parameters<typeof B.planAlerts>[0]
    expect(B.planAlerts({ ...only, bellFloorDays: 7 })).toEqual(B.planAlerts(only))
  })
  it('notify passes the floor with the calendar\'s prefs (the premium build), and the sound of an occasion is the reminders\' quiet one', () => {
    const n = read('web/src/native/notify.ts')
    expect(n).toContain('bellFloorDays: PRAYER_FLOOR_DAYS')
    expect(n).toContain("k === SEASON_KIND || k === 'myEvent' || isPreKind(k)")
    expect(read('web/src/native/device.ts')).toContain("const withCalendar = (p: AlertPrefs): AlertPrefs => (import.meta.env.VITE_POLISH_CALENDAR === 'on' ? {")
    // the occasions' words only in the premium build (the strings' module out of the other)
    expect(read('web/src/native/device.ts')).toContain("const eventWords = import.meta.env.VITE_POLISH_CALENDAR === 'on' ? await import('./my-calendar-strings')")
    expect(n).not.toContain('my-calendar-strings')
  })
})
