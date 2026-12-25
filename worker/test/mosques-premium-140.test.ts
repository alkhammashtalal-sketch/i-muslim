// «المساجد» in the premium design, version 2 (relay/w1/topics/mosques-premium.md B18 and its addendum 14 Dec 18:40;
// web/src/v2/polish/mosques), behind VITE_POLISH_MOSQUES:
//   - off (the switch unset, as here), the screen renders exactly as on ramadan-148 (adf51a6c7) and the alerts' plan is
//     planAlerts' own: every branch reads the switch where it is written, the premium modules only lazily;
//   - the walk at 80 m a minute; leave = adhan − walk − margin, across midnight (a late Isha, Fajr);
//   - «نبّهني وقت الخروج» in the one budget of 64: every prayer bell of the first 7 days kept; none without «مسجدي», with
//     the switch off, or far from it; their ids in the day's own slots;
//   - HadeethEnc 5436 cut by bytes between «…» from the API's own field, its SHA-256, grade and attribution as the API;
//   - «قبل الجمعة» byte for byte as the prayer lesson's step b2_jm_ready in each language;
//   - the disc's square-root rings, and the Qibla from the Qibla screen's own function;
//   - the new words in all 32 languages, the packs' block beside «أهدافي»'s; the images byte for byte and registered.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/today/mosques'))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex')

const BASE = 'adf51a6c7'
const TMP = path.join(ROOT, 'web/.mosques140-base')
fs.mkdirSync(TMP, { recursive: true })
{
  const f = 'web/src/v2/daily/Mosques.tsx'
  const dir = path.dirname(path.join(ROOT, f))
  const src = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }).replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(dir, rel)}'`)
  fs.writeFileSync(path.join(TMP, 'Mosques.tsx'), `import React from 'react'\n${src}`)
}
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { Mosques } = await import('../../web/src/v2/daily/Mosques')
const MosquesB = (await import('../../web/.mosques140-base/Mosques')).Mosques
const MosquesPremium = (await import('../../web/src/v2/polish/mosques/MosquesPremium')).default
const M = await import('../../web/src/v2/polish/mosques/mosques-model')
const LP = await import('../../web/src/v2/polish/mosques/leave-plan')
const V = await import('../../web/src/v2/polish/mosques/virtue')
const SM = await import('../../web/src/daily/saved-mosques')
const { MOSQUES_PREMIUM_TEXT } = await import('../../web/src/v2/polish/mosques/strings-mosques-premium')
const { planAlerts, ALL_KINDS, DAY_SLOTS, alertId, IOS_PENDING_LIMIT } = await import('../../web/src/native/bells')
const { isBell } = await import('../../web/src/native/goal-budget')
const { EXTRA_DEFAULTS } = await import('../../web/src/native/reminders')
const { savePlace } = await import('../../web/src/daily/location')
const { qiblaBearing } = await import('../../web/src/daily/qibla')
const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
const jumuaReady = JSON.parse(read('web/src/v2/polish/mosques/jumua-ready.json'))
const virtue = JSON.parse(read('data/mosque-virtue.json'))

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const MINE = { id: 'osm:node/1', name: 'جامع الراجحي', street: null, lat: 24.7166, lng: 46.6753 } // ~334 m north
const FAR = { id: 'osm:node/2', name: 'مسجد بعيد', street: null, lat: 24.78, lng: 46.6753 } // ~7.4 km
const NOW = new Date('2026-12-14T06:00:00Z') // 09:00 in Riyadh
const ALL = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const prefs = (p: Partial<import('../../web/src/daily/saved-mosques').MosquePrefs> = {}) => ({ mine: MINE, jumua: null, leave: { on: true, min: 10, prayers: [...SM.FIVE_PRAYERS] }, ...p })
const input = (p: Partial<import('../../web/src/native/bells').PlanInput> = {}) => ({ place: RIYADH, bells: ALL, ward: true, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', now: NOW, ...p })

beforeEach(() => store.clear())

describe('off: the screen and the alerts as they were (ramadan-148)', () => {
  it('every branch reads VITE_POLISH_MOSQUES === "on" where it is written; the premium modules only lazily', () => {
    const src = read('web/src/v2/daily/Mosques.tsx')
    expect(src).toMatch(/const Premium = import\.meta\.env\.VITE_POLISH_MOSQUES === 'on' \? lazy\(\(\) => import\('\.\.\/polish\/mosques\/MosquesPremium'\)\) : null/)
    expect(src).toMatch(/if \(import\.meta\.env\.VITE_POLISH_MOSQUES === 'on' && Premium\)/)
    expect(src).not.toMatch(/^import [^\n]*polish\/mosques/m)
    const notify = read('web/src/native/notify.ts')
    const device = read('web/src/native/device.ts')
    for (const s of [notify, device, src]) {
      const uses = s.match(/import\.meta\.env\.VITE_POLISH_MOSQUES[^\n]*/g) ?? []
      expect(uses.length).toBeGreaterThan(0)
      for (const u of uses) expect(u).toMatch(/^import\.meta\.env\.VITE_POLISH_MOSQUES === 'on'/)
    }
    expect(notify).toMatch(/import\.meta\.env\.VITE_POLISH_MOSQUES === 'on' && \(prefs\.mosque\?\.mine \|\| prefs\.mosque\?\.jumua\)\n\s*\? \(await import\('\.\.\/v2\/polish\/mosques\/leave-plan'\)\)\.planWithLeave/)
    expect(notify).not.toMatch(/^import [^\n]*polish\/mosques/m)
    expect(device).toMatch(/\.\.\.\(import\.meta\.env\.VITE_POLISH_MOSQUES === 'on' \? \{ mosque: loadMosquePrefs\(\) \} : \{\}\)/)
    // nothing else of the app reaches the premium modules
    const hits = execFileSync('git', ['grep', '-lE', "(from |import\\()'[^']*polish/mosques", '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    expect(hits.filter((f) => /\.tsx?$/.test(f) && !f.startsWith('web/src/v2/polish/mosques/')).sort()).toEqual(
      // (and the same page in «حبر», in a chunk of its own behind the switches; in-style.tsx a type alone)
      ['web/src/native/notify.ts', 'web/src/theme/mosques/MosquesInk.tsx', 'web/src/v2/daily/Mosques.tsx', 'web/src/v2/in-style.tsx'],
    )
    expect(read('web/src/v2/in-style.tsx').match(/^import (?!type )[^\n]*polish\/mosques/gm)).toBeNull()
  })
  it('the base file differs only by the branch', () => {
    const base = execFileSync('git', ['show', `${BASE}:web/src/v2/daily/Mosques.tsx`], { cwd: ROOT, encoding: 'utf8' })
    const strip = (s: string) =>
      s
        .replace("import { lazy, Suspense, useCallback, useEffect, useState } from 'react'", "import { useCallback, useEffect, useState } from 'react'")
        .replace("import { InStyle } from '../in-style'\n", '')
        .replace(/\n\/\/ «المساجد» in the premium design[\s\S]*?\nfunction MosquesScreen\(\) \{/, '\nexport function Mosques() {')
    expect(strip(read('web/src/v2/daily/Mosques.tsx'))).toBe(base)
  })
  for (const lang of ['ar', 'en', 'ur'] as Lang[])
    it(`${lang}: the screen renders the same markup as on ramadan-148, with and without a place`, () => {
      expect(render(lang, h(Mosques))).toBe(render(lang, h(MosquesB)))
      savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
      SM.saveMosquePrefs(prefs())
      expect(render(lang, h(Mosques))).toBe(render(lang, h(MosquesB)))
      expect(render(lang, h(Mosques))).not.toContain('mp-')
    })
  it('the bells and the Friday reminder: only planWithLeave adds, planAlerts is unchanged by B18', () => {
    const extra = { ...EXTRA_DEFAULTS, friday: true }
    const a = planAlerts(input({ extra }))
    expect(LP.planWithLeave(input({ extra }), undefined)).toEqual(a)
    expect(LP.planWithLeave(input({ extra }), prefs({ mine: null, leave: { ...SM.LEAVE_DEFAULTS, on: true } }))).toEqual(a)
    expect(a.some((x) => String(x.kind).startsWith('leave'))).toBe(false)
  })
})

describe('the walk and the way to the prayer', () => {
  it('the walk: round(metres / 80) minutes, one at least', () => {
    expect(M.WALK_M_PER_MIN).toBe(80)
    expect([0, 39, 40, 119, 120, 320, 800, 1000, 3000].map(M.walkMinutes)).toEqual([1, 1, 1, 1, 2, 4, 10, 13, 38])
  })
  it('leave = adhan − walk − margin; arrive = adhan − margin', () => {
    const adhan = Date.UTC(2026, 11, 14, 11, 47)
    const t = M.tripOf('asr', adhan, 4, 10)
    expect(t.arrive).toBe(adhan - 10 * 60_000)
    expect(t.leave).toBe(adhan - 14 * 60_000)
  })
  it('across midnight: Fajr after midnight is left for before it; a late Isha after midnight from yesterday', () => {
    const d = (day: number, hh: number, mm: number) => new Date(Date.UTC(2026, 5, day, hh, mm))
    const today = { fajr: d(14, 0, 20), dhuhr: d(14, 11, 0), asr: d(14, 15, 0), maghrib: d(14, 20, 50), isha: d(14, 23, 55) }
    const tomorrow = { fajr: d(15, 0, 21), dhuhr: d(15, 11, 0), asr: d(15, 15, 0), maghrib: d(15, 20, 50), isha: d(15, 23, 56) }
    // 23:40: Isha at 23:55, leave at 23:30 (already passed: the screen says so by the time)
    const late = M.nextTrip(d(14, 23, 40).getTime(), [today, tomorrow], 15, 10)!
    expect(late.prayer).toBe('isha')
    expect(new Date(late.leave).toISOString()).toBe('2026-06-14T23:30:00.000Z')
    // after Isha: tomorrow's Fajr at 00:21, left for at 23:56 of today's date
    const fajr = M.nextTrip(d(14, 23, 56).getTime(), [today, tomorrow], 15, 10)!
    expect(fajr.prayer).toBe('fajr')
    expect(new Date(fajr.leave).toISOString()).toBe('2026-06-14T23:56:00.000Z')
    expect(new Date(fajr.adhan).getUTCDate()).toBe(15)
    // the leave alerts: yesterday's Isha that falls after midnight is planned (k = -1)
    const UTC = { lat: 59.91, lng: 10.75, timeZone: 'UTC' }
    const mine = { ...MINE, lat: 59.912, lng: 10.75 }
    const times = (day: { y: number; m: number; d: number }) => {
      const at = (hh: number, mm: number, plus = 0) => new Date(Date.UTC(day.y, day.m - 1, day.d + plus, hh, mm))
      return { fajr: at(1, 30), dhuhr: at(11, 0), asr: at(15, 0), maghrib: at(21, 30), isha: at(0, 40, 1) }
    }
    const now = new Date('2026-06-15T00:05:00Z')
    const alerts = LP.leaveAlerts({ place: UTC, method: 'MuslimWorldLeague', asr: 'shafi', lang: 'ar', now, days: 2, mosque: prefs({ mine }), times })
    const isha = alerts.find((a) => a.kind === 'leaveIsha')!
    expect(new Date(isha.at).toISOString()).toBe('2026-06-15T00:27:00.000Z') // 00:40 − (3 + 10)
    expect(isha.id).toBe(LP.leaveId({ y: 2026, m: 6, d: 14 }, 'leaveIsha'))
    expect(alerts.every((a) => a.at > now.getTime())).toBe(true)
  })
  it('the margins 5, 10, 15, 20, ten by default; all five prayers by default; the switch off', () => {
    expect([...SM.LEAVE_MARGINS]).toEqual([5, 10, 15, 20])
    expect(SM.LEAVE_DEFAULTS).toEqual({ on: false, min: 10, prayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] })
    expect(SM.readMosquePrefs({ leave: { on: true, min: 7, prayers: ['asr', 'x'] } }).leave).toEqual({ on: true, min: 10, prayers: ['asr'] })
  })
})

describe('«نبّهني وقت الخروج»: the alerts and the 64', () => {
  const full = () => input({ extra: { ...EXTRA_DEFAULTS, friday: true, fastMonThu: true, fastBid: true, nameDay: true }, pre: { on: true, min: 15 }, iqama: { on: true, min: { fajr: 20, dhuhr: 15, asr: 15, maghrib: 10, isha: 15 } } as never })
  it('their words: «حان وقت الخروج إلى <المسجد> · نحو <ن> دقائق مشيًا», then the virtue (5436), its grade and attribution', () => {
    const [a] = LP.leaveAlerts({ ...input(), mosque: prefs() })
    const lines = a.body.split('\n')
    expect(lines[0]).toBe('حان وقت الخروج إلى جامع الراجحي · نحو ٤ دقائق مشيًا')
    expect(lines[1]).toBe(`«${virtue.quote.text}»`)
    expect(lines[2]).toBe('صحيح · متفق عليه')
    expect(a.url).toBe('/today/mosques')
    const en = LP.leaveAlerts({ ...input({ lang: 'en' }), mosque: prefs() })[0].body.split('\n')
    expect(en[0]).toBe('Time to leave for جامع الراجحي · about 4 minutes on foot')
    expect(en[2]).toBe(virtue.translations.en.hadeeth)
    // a language HadeethEnc lacks: the Arabic alone, never a machine translation
    expect(LP.leaveAlerts({ ...input({ lang: 'fr' }), mosque: prefs() })[0].body.split('\n')).toHaveLength(3)
  })
  it('only the prayers chosen; none with the switch off, without «مسجدي», or far from it', () => {
    const asr = LP.leaveAlerts({ ...input(), mosque: prefs({ leave: { on: true, min: 10, prayers: ['asr'] } }) })
    expect(new Set(asr.map((a) => a.kind))).toEqual(new Set(['leaveAsr']))
    expect(LP.leaveAlerts({ ...input(), mosque: prefs({ leave: { ...SM.LEAVE_DEFAULTS, on: false } }) })).toEqual([])
    expect(LP.leaveAlerts({ ...input(), mosque: prefs({ mine: null }) })).toEqual([])
    expect(LP.leaveAlerts({ ...input(), mosque: prefs({ mine: FAR }) })).toEqual([])
    expect(LP.leaveAlerts({ ...input(), mosque: prefs({ leave: { on: true, min: 10, prayers: [] } }) })).toEqual([])
  })
  it('cancelling «مسجدي» cancels them: the plan is planAlerts\' own again, and the switch is saved off', () => {
    const p = full()
    const withLeave = LP.planWithLeave(p, prefs())
    expect(withLeave.some((a) => String(a.kind).startsWith('leave'))).toBe(true)
    // MosquesPremium.tsx setMine(null): the mosque and the switch off together
    const src = read('web/src/v2/polish/mosques/MosquesPremium.tsx')
    expect(src).toMatch(/mine: m \? keepMosque\(m\) : null, leave: m \? prefs\.leave : \{ \.\.\.prefs\.leave, on: false \}/)
    const cancelled = { ...prefs(), mine: null, leave: { ...prefs().leave, on: false } }
    SM.saveMosquePrefs(cancelled)
    expect(SM.loadMosquePrefs()).toEqual(cancelled)
    expect(LP.planWithLeave(p, SM.loadMosquePrefs())).toEqual(planAlerts(p))
    // and a change of place far away
    expect(LP.planWithLeave({ ...p, place: { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh' } }, prefs())).toEqual(planAlerts({ ...p, place: { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh' } }))
  })
  // the cities, seasons and settings of the review (15 Dec): «لا يُسقط أي أذان»
  const CITIES = {
    riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' },
    london: { lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London' },
    oslo: { lat: 59.9139, lng: 10.7522, timeZone: 'Europe/Oslo' },
    jakarta: { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' },
  }
  const SEASONS = { winter: '2026-12-21T05:00:00Z', spring: '2026-03-20T05:00:00Z', summer: '2026-06-21T05:00:00Z' }
  const SETTINGS = { sixAndSunrise: ALL, five: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], fajrOnly: ['fajr'] }
  const survived: string[] = []
  afterAll(() => console.log(`leave alerts kept in the 64:\n${survived.join('\n')}`))
  for (const [city, place] of Object.entries(CITIES))
    for (const [season, at] of Object.entries(SEASONS))
      for (const [setting, bells] of Object.entries(SETTINGS))
        for (const others of ['bellsAlone', 'allReminders'] as const)
        it(`the 64, ${city} ${season} ${setting} ${others}: every adhan alert of the plan before stays unchanged; leave alerts only in the slots left, within 3 days`, () => {
          const now = new Date(at)
          const p = { ...(others === 'allReminders' ? full() : input({ ward: false })), place, bells, now, method: 'MuslimWorldLeague' as const }
          const mine = { ...MINE, lat: place.lat + 0.003, lng: place.lng }
          const before = planAlerts(p)
          const after = LP.planWithLeave(p, prefs({ mine }))
          expect(after.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
          const adhan = (xs: typeof before) => xs.filter((a) => isBell(a.kind)).map((a) => JSON.stringify(a)).sort()
          expect(adhan(after)).toEqual(adhan(before))
          const leave = after.filter((a) => LP.isLeaveKind(a.kind))
          for (const l of leave) expect(l.at).toBeLessThanOrEqual(now.getTime() + LP.LEAVE_DAYS * 86_400_000)
          // nearest first: those kept are the earliest of the window
          const all = LP.leaveAlerts({ ...p, mosque: prefs({ mine }) })
          expect(leave.map((a) => a.id)).toEqual(all.slice(0, leave.length).map((a) => a.id))
          expect(new Set(after.map((a) => a.id)).size).toBe(after.length)
          expect(after.map((a) => a.at)).toEqual([...after.map((a) => a.at)].sort((x, y) => x - y))
          survived.push(`${city} ${season} ${setting} ${others}: ${leave.length} (adhan ${adhan(before).length}, plan ${before.length})`)
        })
  it('the leave alerts\' ids: a range of their own; none equals any bell id whatever the number of kinds (27 to 32)', () => {
    expect(LP.LEAVE_ID_BASE).toBe(1_100_000_000)
    // a bell's id for a number of kinds N (bells.ts alertId: the day's number × DAY_SLOTS + the kind's index + 1)
    const dayNo = (d: { y: number; m: number; d: number }) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / 86_400_000)
    const days = Array.from({ length: 3 * 366 }, (_, i) => {
      const t = new Date(Date.UTC(2026, 0, 1 + i))
      return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
    })
    const leaveIds = new Set(days.flatMap((d) => LP.LEAVE_KINDS.map((k) => LP.leaveId(d, k))))
    expect(leaveIds.size).toBe(days.length * 5)
    for (let n = 27; n <= 32; n++)
      for (const d of days)
        for (let i = 0; i < n; i++) {
          const id = dayNo(d) * DAY_SLOTS + i + 1
          expect(leaveIds.has(id), `n=${n} ${d.y}-${d.m}-${d.d} kind ${i}`).toBe(false)
        }
    // today's kinds, by the app's own alertId
    for (const d of days.slice(0, 60)) for (const k of ALL_KINDS) expect(leaveIds.has(alertId(d, k))).toBe(false)
    // within the range, under the occasions' (1.2e9) and the goals' (1.5e9), an int32 for Android, until 2100
    for (const id of leaveIds) expect(LP.isLeaveId(id)).toBe(true)
    expect(LP.leaveId({ y: 2100, m: 12, d: 31 }, 'leaveIsha')).toBeLessThan(1_200_000_000)
    expect(dayNo({ y: 2100, m: 12, d: 31 }) * DAY_SLOTS + DAY_SLOTS).toBeLessThan(LP.LEAVE_ID_BASE)
    // the same day and prayer: the same id from one plan to the next
    expect(LP.leaveId({ y: 2026, m: 12, d: 14 }, 'leaveAsr')).toBe(LP.leaveId({ y: 2026, m: 12, d: 14 }, 'leaveAsr'))
  })
  it('the Friday reminder names «جامع الجمعة» and its walk, after its first line', () => {
    const p = input({ extra: { ...EXTRA_DEFAULTS, friday: true } })
    const fri = planAlerts(p).find((a) => a.kind === 'friday')!
    const got = LP.planWithLeave(p, prefs({ mine: null, jumua: MINE, leave: SM.LEAVE_DEFAULTS })).find((a) => a.kind === 'friday')!
    const [first, ...rest] = fri.body.split('\n')
    expect(got.body).toBe([first, 'جامع الجمعة: جامع الراجحي · نحو ٤ دقائق مشيًا', ...rest].join('\n'))
    // far: as before
    expect(LP.planWithLeave(p, prefs({ mine: null, jumua: FAR, leave: SM.LEAVE_DEFAULTS }))).toEqual(planAlerts(p))
  })
  it('a leave alert rings with the reminders\' sound, not the adhan', () => {
    expect(read('web/src/native/notify.ts')).toMatch(/\(import\.meta\.env\.VITE_POLISH_MOSQUES === 'on' && k\.startsWith\('leave'\)\) \? 'adhkar' : 'prayer'/)
  })
})

describe('«فضل الذهاب إلى المسجد»: HadeethEnc 5436 as its API gives it', () => {
  it('the quote: bytes [157, 358) of the API\'s «hadeeth» field, between « and », its SHA-256', () => {
    expect(virtue.id).toBe('5436')
    expect(virtue.url).toBe('https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5436')
    const b = Buffer.from(virtue.hadeeth, 'utf8')
    expect(sha(b)).toBe(virtue.hadeethSha256)
    const { start, end } = virtue.quote
    expect([start, end]).toEqual([157, 358])
    expect(b.subarray(start - 2, start).toString('utf8')).toBe('«')
    expect(b.subarray(end, end + 2).toString('utf8')).toBe('»')
    const q = b.subarray(start, end).toString('utf8')
    expect(q).toBe(virtue.quote.text)
    expect(sha(q)).toBe('f4e6d4c4ea9167be4ee76bb4d588c086e26d685ae19ff667044410e608b92c56')
    expect(virtue.quote.sha).toBe('f4e6d4c4ea9167be')
    expect(virtue.grade).toBe('صحيح')
    expect(virtue.attribution).toBe('متفق عليه')
  })
  it('the same bytes, grade and attribution as our HadeethEnc data (data/processed, when it is here)', () => {
    const f = path.join(ROOT, 'data/processed/hadith.jsonl')
    if (!fs.existsSync(f)) return
    const row = fs
      .readFileSync(f, 'utf8')
      .split('\n')
      .filter((l) => l.includes('"id":"5436"'))
      .map((l) => JSON.parse(l))
      .find((r) => r.lang === 'ar' && r.id === '5436')
    expect(row.hadeeth).toBe(virtue.hadeeth)
    expect(row.grade).toBe(virtue.grade)
    expect(row.attribution).toBe(virtue.attribution)
    expect(row.version).toBe(virtue.version)
  })
  it('translations HadeethEnc\'s own, whole; none machine-made: a language without one keeps the Arabic alone', () => {
    for (const [l, t] of Object.entries(virtue.translations as Record<string, { hadeeth: string; sha: string }>)) expect(sha(t.hadeeth).slice(0, 16), l).toBe(t.sha)
    expect(V.virtueTranslation('ar')).toBeNull()
    expect(V.virtueTranslation('fr')).toBeNull()
    expect(V.virtueTranslation('en')).toBe(virtue.translations.en.hadeeth)
    expect(V.MOSQUE_VIRTUE).toBe(true)
    expect(V.VIRTUE_PATH).toBe('/hadith/5436')
  })
})

describe('the screen with the switch on (MosquesPremium)', () => {
  const place = () => savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
  it('«مسجدي» and «جامع الجمعة» from the device before any answer (offline): the trip, the lesson\'s step, the virtue', () => {
    place()
    SM.saveMosquePrefs(prefs({ jumua: MINE }))
    const out = decode(render('ar', h(MosquesPremium)))
    expect(out).toContain('data-testid="mp-hero"')
    expect(out).toContain('جامع الراجحي')
    expect(out).toContain('نحو ٤ دقائق مشيًا')
    expect(out).toContain('data-testid="mp-trip"')
    expect(out).toContain(`${jumuaReady.texts.ar.title}:</b> ${jumuaReady.texts.ar.do}`)
    expect(out).toContain('href="/today/lesson/prayer?prayer=jumua&step=3"')
    expect(out).toContain(`«${virtue.quote.text}»`)
    expect(out).toContain('صحيح · متفق عليه')
    // every existing element: the place row, the attribution, the privacy line
    expect(out).toContain('حولك')
    expect(out).toContain('في حدود')
    expect(out).toContain('OpenStreetMap')
    expect(out).toContain('نرسل موقعًا تقريبيًا فقط')
  })
  it('nothing saved and no place: the place card alone', () => {
    const out = decode(render('en', h(MosquesPremium)))
    expect(out).toContain('data-testid="mp-noplace"')
    expect(out).not.toContain('data-testid="mp-hero"')
  })
  it('«قبل الجمعة» byte for byte as the prayer lesson\'s step b2_jm_ready, in every language', () => {
    const batch = JSON.parse(read('web/src/lessons/prayer/prayers-batch-2.json'))
    const step = batch.steps.find((s: { key: string }) => s.key === 'b2_jm_ready')
    expect(jumuaReady.texts.ar).toEqual({ title: step.title.ar, do: step.do.ar })
    expect(jumuaReady.texts.en).toEqual({ title: step.title.en, do: step.do.en })
    expect(Buffer.from(jumuaReady.texts.ar.do).equals(Buffer.from(step.do.ar))).toBe(true)
    for (const l of LANG_REGISTRY.map((x) => x.code).filter((c) => c !== 'ar' && c !== 'en')) {
      const f = `web/src/lessons/tr/${l}.json`
      const t = fs.existsSync(path.join(ROOT, f)) ? JSON.parse(read(f)) : {}
      expect(jumuaReady.texts[l], l).toEqual({ title: t[jumuaReady.keys.title] || step.title.en, do: t[jumuaReady.keys.do] || step.do.en })
    }
    const seq = batch.prayers.find((p: { id: string }) => p.id === 'jumua')
    expect(JSON.stringify(seq)).toContain('b2_jm_ready')
  })
})

describe('«حولك»: the disc', () => {
  it('rings at 500 m, 1, 2 and 3 km on a square-root scale', () => {
    expect([...M.RINGS]).toEqual([500, 1000, 2000, 3000])
    expect(M.ringScale(3000)).toBe(1)
    expect(M.ringScale(750)).toBeCloseTo(0.5, 12)
    expect(M.ringScale(500)).toBeCloseTo(Math.sqrt(1 / 6), 12)
    expect(M.ringScale(0)).toBe(0)
    expect(M.ringScale(9000)).toBe(1)
    expect(M.ringScale(1000) - M.ringScale(500)).toBeGreaterThan(M.ringScale(3000) - M.ringScale(2000) - 0.2)
  })
  it('bearings and the screen: north up without the compass, turned by the heading with it', () => {
    expect(M.bearingDeg(RIYADH, MINE)).toBeCloseTo(0, 6)
    expect(M.bearingDeg(RIYADH, { lat: RIYADH.lat, lng: RIYADH.lng + 0.01 })).toBeCloseTo(90, 1)
    expect(M.screenDeg(90, null)).toBe(90)
    expect(M.screenDeg(90, 90)).toBe(0)
    expect(M.screenDeg(10, 350)).toBe(20)
    const up = M.onDisc(1, 0, 0.4)
    expect(up.x).toBeCloseTo(0.5, 12)
    expect(up.y).toBeCloseTo(0.1, 12)
  })
  it('the Qibla: the Qibla screen\'s own function (adhan-js), its compass engine the same', () => {
    const disc = read('web/src/v2/polish/mosques/MosquesPremium.tsx')
    const qibla = read('web/src/v2/daily/Qibla.tsx')
    for (const s of [disc, qibla]) expect(s).toMatch(/import \{[^}]*\bqiblaBearing\b[^}]*\} from '[./]+daily\/qibla'/)
    expect(disc).toMatch(/const q = qiblaBearing\(place\)/)
    expect(qiblaBearing(RIYADH)).toBeCloseTo(243.9, 0)
    const compass = read('web/src/v2/polish/mosques/use-compass.ts')
    for (const f of ['askCompassPermission', 'headingFromNative', 'smoothHeading', 'trueFromAndroidAlpha', 'trueFromIosHeading', 'startNativeHeading']) {
      expect(compass, f).toContain(f)
      expect(qibla, f).toContain(f)
    }
  })
})

describe('the new words in every language (CLAUDE.md §4), the images, the storage', () => {
  const keys = Object.keys(MOSQUES_PREMIUM_TEXT.ar) as (keyof (typeof MOSQUES_PREMIUM_TEXT)['ar'])[]
  it('every key in all 32; the later ones from their packs, their block beside «أهدافي»\'s', () => {
    expect(LANG_REGISTRY.length).toBe(32)
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[])
      for (const k of keys) {
        expect(MOSQUES_PREMIUM_TEXT[l][k], `${l}.${k}`).toMatch(/\S/)
        for (const ph of MOSQUES_PREMIUM_TEXT.en[k].match(/\{[a-z]+\}/g) ?? []) expect(MOSQUES_PREMIUM_TEXT[l][k], `${l}.${k}`).toContain(ph)
      }
    const id = 'web/src/v2/polish/mosques/strings-mosques-premium.ts#MOSQUES_PREMIUM_TEXT'
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Record<string, Record<string, string>>
      expect(Object.keys(pack[id] ?? {}).sort(), l).toEqual([...keys].sort())
      expect(pack[id].tripTitle, l).not.toBe(MOSQUES_PREMIUM_TEXT.en.tripTitle)
      const order = Object.keys(pack)
      expect(order.indexOf(id), l).toBe(order.indexOf('web/src/v2/polish/goals/strings-goals-premium.ts#GOALS_PREMIUM_TEXT') + 1)
    }
    expect(MOSQUES_PREMIUM_TEXT.ar.notifyLeave).toBe('حان وقت الخروج إلى {m} · نحو {d} مشيًا')
  })
  it('labels only: no ayah or hadith, no exclamation', () => {
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[])
      for (const v of Object.values(MOSQUES_PREMIUM_TEXT[l])) {
        expect(v.length, `${l} ${v}`).toBeLessThan(160)
        expect(v, l).not.toMatch(/[﴿﴾ﷺ!！]/)
      }
  })
  it('the two paintings byte for byte as delivered, registered in COMPONENTS.csv; the night one only by night', () => {
    expect(sha(fs.readFileSync(path.join(ROOT, 'web/src/v2/polish/mosques/art/ms_hero.jpg')))).toMatch(/^6e30af3f/)
    expect(sha(fs.readFileSync(path.join(ROOT, 'web/src/v2/polish/mosques/art/ms_hero_night.jpg')))).toMatch(/^c94623ba/)
    const csv = read('docs/COMPONENTS.csv')
    expect(csv).toContain('Mosques premium painting (ms_hero.jpg)')
    expect(csv).toContain('Mosques premium night painting (ms_hero_night.jpg)')
    expect(read('web/src/v2/polish/mosques/MosquesPremium.tsx')).toMatch(/light === 'night' \? heroNight : hero/)
  })
  it('the saved mosques: one key, read back as written, nothing but the five fields', () => {
    expect(SM.MOSQUES_KEY).toBe('muslim.mosques.v1')
    SM.saveMosquePrefs({ mine: { ...MINE, extra: 1 } as never, jumua: null, leave: SM.LEAVE_DEFAULTS })
    expect(JSON.parse(store.getItem('muslim.mosques.v1')!).mine).toEqual(MINE)
    expect(SM.readMosquePrefs('nonsense')).toEqual({ mine: null, jumua: null, leave: SM.LEAVE_DEFAULTS })
    expect(SM.keepMosque({ ...MINE, street: undefined } as never)).toEqual({ ...MINE, street: null })
    expect(dayTimes(RIYADH, ymdIn(NOW, RIYADH.timeZone), { method: 'UmmAlQura', asr: 'shafi' }).isha).toBeInstanceOf(Date)
  })
})
