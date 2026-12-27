// «العدّ إلى الإفطار» (Ramadan 1.4.0, r140/spec.md §3) as the iPhone and the watch run it: the app's own Swift compiled on the
// Mac (skipped elsewhere), on the file the app itself writes (buildWidgetData) for Riyadh in Ramadan 1448.
//   - when the count starts, ends, and what is named between; the same on the watch from its slice;
//   - every text of the Lock Screen's two and of the watch's in the middle of its frame by its ink (CLAUDE.md §8).
import { execFile, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// the phone of a person in the Kingdom, its own zone too (occasions/eid-rule.ts eidsOf: an Eid announced here is not said to be the day of a
// phone elsewhere), wherever this runs
process.env.TZ = 'Asia/Riyadh'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)

const ROOT = path.resolve(import.meta.dirname, '../..')
const IOS = path.join(ROOT, 'web/ios/App')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const { PACK_LANGS } = await import('../../shared/langs')
const { registerPack } = await import('../../web/src/i18n/pack-core')
for (const c of PACK_LANGS) registerPack(c, JSON.parse(read(`web/src/i18n/packs/${c}.json`)))
const { buildWidgetData } = await import('../../web/src/native/widget-data')
const { suhoorSlots } = await import('../../web/src/native/suhoor')
const { forgetGlobalOffset } = await import('../../web/src/v2/daily/store')

let swiftc = true
try {
  execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
} catch {
  swiftc = false
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iftar-140-'))
const [phone, watch, slicer] = ['phone', 'watch', 'slicer'].map((n) => path.join(dir, n))
const fonts = path.join(IOS, 'MuslimWidgets/Fonts')
let n = 0
const put = (v: unknown) => {
  const f = path.join(dir, `f${n++}.json`)
  fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v))
  return f
}
const lines = (bin: string, ...a: (string | number)[]) =>
  execFileSync(bin, a.map(String), { encoding: 'utf8' }).trim().split('\n').map((l) => JSON.parse(l))

beforeAll(async () => {
  if (!swiftc) return
  const build = (out: string, main: string, files: string[]) => {
    fs.mkdirSync(`${out}-main`)
    fs.copyFileSync(path.join(import.meta.dirname, 'swift', main), path.join(`${out}-main`, 'main.swift'))
    return promisify(execFile)('xcrun', ['swiftc', '-o', out, ...files.map((f) => path.join(IOS, f)), path.join(`${out}-main`, 'main.swift')], { maxBuffer: 16 * 1024 * 1024 })
  }
  const W = 'MuslimWidgets'
  await build(phone, 'iftar-140-main.swift', [`${W}/Theme.swift`, 'Shared/SkyArt.swift', 'Shared/PrayerPlan.swift', ...['Views', 'WidgetData', 'NameViews', 'MoreViews', 'WeatherFetch', 'CountdownViews', 'Paging', 'PagedViews', 'NameAyahFit', 'AdhkarNav'].map((f) => `${W}/${f}.swift`)])
  await build(slicer, 'watch-278-main.swift', ['Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'App/PrayerActionsCore.swift'])
  await build(watch, 'watch-render-main.swift', ['Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'MuslimWatchWidgets/WatchTheme.swift', 'MuslimWatchWidgets/ComplicationViews.swift', 'MuslimWatch/TimesScreen.swift'])
}, 400_000)
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' as const, country: 'SA' }
const ms = (s: string) => Date.parse(`${s}+03:00`)
/** widgets.json as the app writes it at `at` (Riyadh), the server's calendar read then, with the suhoor alarm's choices and
 *  the Eids the server has announced (none unless given). */
async function file(at: string, lang = 'ar', suhoor?: { on: boolean; monThu: boolean; white: boolean }, occasions: Record<string, { on: boolean; date: string }> = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(ms(at)))
  store.clear()
  store.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
  store.setItem('muslim.place.v1', JSON.stringify(RIYADH))
  store.setItem('muslim.hijri.server.v1', JSON.stringify({ at: ms(at), occasions }))
  // the app opened again: what it read of the server five minutes ago is not taken for this read
  forgetGlobalOffset()
  if (suhoor) store.setItem('muslim.suhoor.v1', JSON.stringify({ before: 45, ...suhoor }))
  const data = await buildWidgetData(new Date(ms(at)))
  vi.useRealTimers()
  return data
}

describe('the file the app writes', () => {
  it('Ramadan’s days with the adhan’s own Fajr and Maghrib, the page a tap opens, and the gallery’s name', async () => {
    const d = await file('2027-02-08T12:00:00')
    const i = d.more!.iftar
    const today = d.days[0].times
    expect(i.days[0]).toMatchObject({ date: '2027-02-08', from: today.find((t) => t.key === 'fajr')!.at, to: today.find((t) => t.key === 'maghrib')!.at, fast: true, url: 'imuslim://today/ramadan', weekday: 'الاثنين' })
    expect(i.days[0].at).toBe(`الإفطار ${today.find((t) => t.key === 'maghrib')!.text}`)
    expect(i.title).toBe('يبقى على الإفطار')
    expect(d.more!.names.iftar).toEqual({ name: 'الإفطار', desc: 'العدّ إلى الإفطار في أيام الصيام.' })
    // the same days as the suhoor alarm rings for in Ramadan
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(ms('2027-02-08T00:30:00')))
    const rings = suhoorSlots({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', offset: 0, prefs: { on: true, before: 45, monThu: false, white: false }, now: new Date() } as unknown as Parameters<typeof suhoorSlots>[0])
    vi.useRealTimers()
    const counted = i.days.filter((x) => x.fast).map((x) => x.date)
    expect(rings.length).toBeGreaterThan(5)
    for (const r of rings) expect(counted, r.day).toContain(r.day)
  })
  it('a Monday counts only for whoever turned it on in the suhoor alarm, and opens the calendar', async () => {
    const off = (await file('2027-06-21T12:00:00')).more!.iftar.days[0]
    const on = (await file('2027-06-21T12:00:00', 'ar', { on: true, monThu: true, white: false })).more!.iftar.days[0]
    expect(off).toMatchObject({ date: '2027-06-21', fast: false, url: 'imuslim://today/calendar' })
    expect(on).toMatchObject({ date: '2027-06-21', fast: true, url: 'imuslim://today/calendar' })
  })
})

describe.skipIf(!swiftc)('which is shown, on the iPhone and on the watch', () => {
  it('from the Fajr to the Maghrib of a fasting day the count, else the next fasting day; it changes by itself then', async () => {
    const d = await file('2027-02-07T12:00:00')
    const f = put(d)
    const [first, second] = d.more!.iftar.days.filter((x) => x.fast)
    const moments = [first.from - 1, first.from, first.to - 1, first.to, second.from, ms('2027-02-20T12:00:00'), ms('2027-09-01T12:00:00')]
    expect(lines(phone, 'state', f, ...moments)).toEqual([
      { kind: 'next', date: '2027-02-08' },
      { kind: 'counting', date: '2027-02-08' },
      { kind: 'counting', date: '2027-02-08' },
      { kind: 'next', date: '2027-02-09' },
      { kind: 'counting', date: '2027-02-09' },
      { kind: 'counting', date: '2027-02-20' },
      { kind: 'none' },
    ])
    expect(lines(phone, 'moments', f, first.from - 1)[0].slice(0, 3)).toEqual([first.from, first.to, second.from])
    // the watch: its slice carries the same days, and its timeline already has their Fajr and Maghrib
    const slice = execFileSync(slicer, ['slice', f, String(ms('2027-02-07T12:00:00'))], { encoding: 'utf8' })
    const s = JSON.parse(slice)
    expect(Buffer.byteLength(slice)).toBeLessThan(40_000)
    const kept = s.days.map((x: { date: string }) => x.date)
    expect(s.iftar.days).toEqual(d.more!.iftar.days.filter((x) => kept.includes(x.date)))
    const changes = lines(slicer, 'changes', put(slice), first.from - 1)[0] as number[]
    expect(changes).toEqual(expect.arrayContaining([first.from, first.to, second.from]))
  })
  it('the day after the 29th of Ramadan: neither counted nor passed over until the app read the calendar on it; the watch the same', async () => {
    // the app last opened on the evening of the 29th, before it could know: the Eid or the thirtieth (9 March 2027)
    const d = await file('2027-03-08T19:00:00')
    const f = put(d)
    const day = d.more!.iftar.days.find((x) => x.date === '2027-03-09')!
    expect(day).toMatchObject({ fast: false, wait: true })
    const moments = [ms('2027-03-08T19:30:00'), day.from, ms('2027-03-09T12:00:00'), day.to - 1, day.to]
    const said = lines(phone, 'state', f, ...moments)
    expect(said.slice(0, 4)).toEqual(Array(4).fill({ kind: 'none' }))
    expect(said[4]).toEqual({ kind: 'next', date: '2027-03-12' })
    expect(lines(phone, 'moments', f, moments[0])[0]).toContain(day.to)
    const slice = JSON.parse(execFileSync(slicer, ['slice', f, String(moments[0])], { encoding: 'utf8' }))
    expect(slice.iftar.days.find((x: { date: string }) => x.date === '2027-03-09')).toMatchObject({ fast: false, wait: true })
    // opened again after midnight with no word from the server: still neither, for the calendar alone never says that an Eid
    // is today; the Eid announced: the next fast at once
    const still = put(await file('2027-03-09T03:00:00'))
    expect(lines(phone, 'state', still, ms('2027-03-09T12:00:00'))[0].kind).toBe('none')
    const eid = put(await file('2027-03-09T03:00:00', 'ar', undefined, { eidFitr: { on: true, date: '2027-03-09' } }))
    expect(lines(phone, 'state', eid, ms('2027-03-09T12:00:00'))[0].kind).toBe('next')
  })
  it('the slice that wakes the watch’s face stays under Apple’s 65,536 bytes in the longest script: the iftar’s last weeks give way, not its first days', async () => {
    const d = await file('2027-02-08T12:00:00', 'ml')
    const cut = (v: unknown) => execFileSync(slicer, ['slice', put(v), String(ms('2027-02-08T12:00:00'))], { encoding: 'utf8' })
    const whole = JSON.parse(cut(d))
    expect(whole.iftar.days.length).toBeGreaterThan(28)
    // the names of the days add some twenty kilobytes in the app; here longer names of the prayers stand in for them
    const long = { ...d, days: d.days.map((x) => ({ ...x, times: x.times.map((t) => ({ ...t, name: t.name + 'മ'.repeat(36) })) })) }
    const kept = cut(long)
    expect(Buffer.byteLength(kept) + Buffer.byteLength(JSON.stringify(whole.iftar.days.slice(JSON.parse(kept).iftar.days.length)))).toBeGreaterThan(62_000) // it would have passed it
    expect(Buffer.byteLength(kept)).toBeLessThanOrEqual(62_000)
    const days = JSON.parse(kept).iftar.days
    expect(days.length).toBeLessThan(whole.iftar.days.length)
    expect(days.length).toBeGreaterThanOrEqual(7)
    expect(days).toEqual(whole.iftar.days.slice(0, days.length))
    expect(JSON.parse(kept).days).toHaveLength(whole.days.length)
  })
  it('a file written before 1.4.0 has no such days: the older slice is as it was, and nothing is counted', async () => {
    const d = await file('2027-02-08T12:00:00')
    const { iftar: _i, ...more } = d.more!
    const f = put({ ...d, more })
    expect(lines(phone, 'state', f, ms('2027-02-08T12:00:00'))).toEqual([{ kind: 'none' }])
    expect(JSON.parse(execFileSync(slicer, ['slice', f, String(ms('2027-02-08T12:00:00'))], { encoding: 'utf8' })).iftar).toBeUndefined()
  })
})

describe.skipIf(!swiftc)('every text in the middle of its frame by its ink (CLAUDE.md §8)', () => {
  const OUT = process.env.IFTAR_OUT
  for (const lang of ['ar', 'en', 'ur', 'de', 'ml'])
    it(`${lang}: the Lock Screen’s two, the fasting widget and the watch’s`, async () => {
      const f = put(await file('2027-02-07T12:00:00', lang))
      const out = OUT ? path.join(OUT, lang) : fs.mkdtempSync(path.join(dir, `ink-${lang}-`))
      fs.mkdirSync(out, { recursive: true })
      const all: { name: string; pass?: boolean }[] = []
      for (const [name, at] of [['count', '2027-02-08T12:16:48'], ['next', '2027-02-08T20:00:00']] as const) {
        all.push(...lines(phone, 'draw', fonts, f, ms(at), out, name))
        const sf = put(execFileSync(slicer, ['slice', f, String(ms(at))], { encoding: 'utf8' }))
        const w = path.join(out, `watch-${name}`)
        fs.mkdirSync(w, { recursive: true })
        all.push(...lines(watch, fonts, sf, ms(at), w).filter((l) => /^iftar/.test(l.name)).map((l) => ({ ...l, name: `watch-${name} ${l.name}` })))
      }
      if (OUT) fs.writeFileSync(path.join(out, 'ink.json'), JSON.stringify(all, null, 1))
      const measured = all.filter((l) => /rectangular|circular-ink|watch-.*iftar-circular/.test(l.name))
      expect(measured).toHaveLength(8)
      for (const l of measured) expect(l, JSON.stringify(l)).toMatchObject({ pass: true })
    }, 120_000)
})

describe('what the build carries', () => {
  it('the widget in both bundles through MuslimMoreWidgets, the complication after the four, no new file in the project', () => {
    const more = read('web/ios/App/MuslimWidgets/MoreWidgets.swift')
    expect(more).toContain('if #available(iOS 16.1, *) { IftarWidget() }')
    expect(more).toContain('.supportedFamilies([.accessoryRectangular, .accessoryCircular])')
    expect(read('web/ios/App/MuslimWatchWidgets/Complications.swift')).toMatch(/HijriComplication\(\)\n\s+IftarComplication\(\)/)
    // the watch's first screen, approved, is as it was
    expect(read('web/ios/App/MuslimWatch/HomeScreen.swift')).not.toMatch(/iftar/i)
  })
})
