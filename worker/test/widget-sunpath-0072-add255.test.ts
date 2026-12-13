// add-on 0072-add255 §4: the widget «مسار الشمس» (board SunWidget2). Its curve is the hero's (§2.5): the maths of
// web/src/v2/home/mihrab/sunpath.ts, ported to Swift in web/ios/App/MuslimWidgets/SunPath.swift (the views in SunPathViews.swift, the widget in SunPathWidget.swift). The extension has no
// test target, so the two are compared through a fixture: this file writes the TS output for three places and every
// half hour of a day and a half (worker/test/fixtures/sunpath-add255.json, SUNPATH_FIXTURE_WRITE=1), checks that the TS
// still gives it, and web/scripts/sunpath-swift-check.swift checks the Swift gives the same (on the Mac:
// bash web/scripts/sunpath-swift-check.sh).
// Then the widget itself, read from its source: order B, the five families, the live timer, the ten-minute timeline,
// the tap to the home, the strings in Arabic and English.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { BOX, KINDS, U_ANCHOR, U_START, alt, nextOf, prayerU, skyOf, sunOf, uOf, xy, type Times } from '../../web/src/v2/home/mihrab/sunpath'
import { qiblaBearing } from '../../web/src/daily/qibla'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const FIXTURE = 'worker/test/fixtures/sunpath-add255.json'
const W = 'web/ios/App/MuslimWidgets'

// Riyadh on the board's day (20 November 2026), London in summer (21 June 2027, a long day, Isha late), Jakarta.
const DAYS: { name: string; tz: string; date: string; t: Record<keyof Times, string> }[] = [
  { name: 'riyadh', tz: '+03:00', date: '2026-11-20', t: { fajr: '04:51', sunrise: '06:11', dhuhr: '11:39', asr: '14:44', maghrib: '17:05', isha: '18:35' } },
  { name: 'london', tz: '+01:00', date: '2027-06-21', t: { fajr: '02:47', sunrise: '04:43', dhuhr: '13:02', asr: '17:25', maghrib: '21:21', isha: '22:59' } },
  { name: 'jakarta', tz: '+07:00', date: '2026-10-14', t: { fajr: '04:15', sunrise: '05:30', dhuhr: '11:37', asr: '14:43', maghrib: '17:44', isha: '18:54' } },
]
const PLACES = [
  { name: 'riyadh', lat: 24.6877, lng: 46.7219 },
  { name: 'london', lat: 51.5085, lng: -0.1257 },
  { name: 'jakarta', lat: -6.2146, lng: 106.8451 },
  { name: 'newyork', lat: 40.7143, lng: -74.006 },
  { name: 'taif', lat: 21.2703, lng: 40.4158 },
]
// The widgets' boxes (gen4 w_medium, w_small, w_large, w_lock_rect, w_lock_circle) and the hero's.
const BOXES = {
  hero: BOX,
  medium: { x0: 22, x1: 342, hy: 104, ah: 36 },
  small: { x0: 14, x1: 156, hy: 116, ah: 34 },
  large: { x0: 24, x1: 340, hy: 218, ah: 70 },
  rect: { x0: 4, x1: 54, hy: 34, ah: 22 },
  circle: { x0: 10, x1: 66, hy: 46, ah: 24 },
}

/** The widget's timeline, as SunPath.swift `entries` builds it (the TS reference for the fixture). */
function entries(now: number, until: number, prayers: number[]): number[] {
  const step = 600_000
  const out = new Set<number>([now])
  const stop = Math.max(until, now)
  for (let x = Math.floor(now / step) * step + step; x < stop; x += step) out.add(x)
  for (const p of prayers) if (p > now && p < stop) out.add(p)
  return [...out].sort((a, b) => a - b).slice(0, 200)
}
const widgetSky = (t: Times, d: Date) => (skyOf(t, d) === 'dusk' ? 'maghrib' : skyOf(t, d))

function build() {
  const days = DAYS.map((d) => {
    const at = (hm: string) => new Date(`${d.date}T${hm}:00${d.tz}`)
    const t = Object.fromEntries(Object.entries(d.t).map(([k, v]) => [k, at(v)])) as Times
    const start = at('00:00').getTime()
    const samples = Array.from({ length: 73 }, (_, i) => start - 3 * 3_600_000 + i * 1_800_000 + 7 * 60_000).map((ms) => {
      const now = new Date(ms)
      const u = uOf(t, now)
      const sun = sunOf(t, now, BOXES.medium)
      return { ms, u, alt: alt(u), next: nextOf(t, now), sky: skyOf(t, now), widgetSky: widgetSky(t, now), sun: sun ? { kind: sun.kind, x: sun.x, y: sun.y } : null }
    })
    const points = Object.fromEntries(
      Object.entries(BOXES).map(([b, box]) => [b, KINDS.map((k) => { const [x, y] = xy(prayerU(t, k), box); return { k, u: prayerU(t, k), x, y } })]),
    )
    const prayers = KINDS.map((k) => t[k].getTime())
    const timeline = [start + 9 * 3_600_000 + 123_000, start + 23 * 3_600_000 + 55 * 60_000].map((now) => ({ now, until: start + 30 * 3_600_000, out: entries(now, start + 30 * 3_600_000, prayers) }))
    return { name: d.name, times: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.getTime()])), samples, points, timeline }
  })
  const qibla = PLACES.map((p) => ({ ...p, bearing: qiblaBearing(p) }))
  return { anchors: U_ANCHOR, uStart: U_START, boxes: BOXES, days, qibla }
}

describe('the sun path of the widget equals the hero’s (§4, §2.5)', () => {
  const now = build()
  if (process.env.SUNPATH_FIXTURE_WRITE) fs.writeFileSync(path.join(ROOT, FIXTURE), JSON.stringify(now, null, 1) + '\n')
  const fixture = JSON.parse(read(FIXTURE)) as ReturnType<typeof build>

  it('the TS gives the fixture the Swift is checked against', () => {
    expect(JSON.parse(JSON.stringify(now))).toEqual(fixture)
    expect(fixture.days.reduce((n, d) => n + d.samples.length, 0)).toBe(219)
  })
  it('order B: Fajr the leftmost point, Isha the last on the right, in every box', () => {
    for (const d of fixture.days)
      for (const pts of Object.values(d.points)) {
        expect(pts.map((p) => p.k)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
        for (let i = 1; i < pts.length; i++) expect(pts[i].x).toBeGreaterThan(pts[i - 1].x)
        expect(pts[0].u).toBe(0.06)
        expect(pts[4].u).toBe(0.95)
      }
  })
  it('the anchors in SunPath.swift are §2.5’s', () => {
    const swift = read(`${W}/SunPath.swift`)
    expect(swift).toContain('static let uFajr = 0.06, uSunrise = 0.14, uDhuhr = 0.5, uMaghrib = 0.86, uIsha = 0.95')
    expect(swift).toContain('static let uStart = 0.035')
    expect(swift).toContain('sin(Double.pi * (u - 0.14) / 0.72)')
    expect(fixture.anchors).toEqual({ fajr: 0.06, sunrise: 0.14, dhuhr: 0.5, maghrib: 0.86, isha: 0.95 })
  })
  it('the timeline: every ten minutes, each prayer, nothing past the end', () => {
    for (const d of fixture.days)
      for (const tl of d.timeline) {
        expect(tl.out[0]).toBe(tl.now)
        expect(tl.out.at(-1)!).toBeLessThan(tl.until)
        const gaps = tl.out.slice(1).map((x, i) => x - tl.out[i])
        expect(Math.max(...gaps)).toBeLessThanOrEqual(600_000)
        for (const p of Object.entries(d.times).filter(([k]) => k !== 'sunrise').map(([, v]) => v)) if (p > tl.now && p < tl.until) expect(tl.out).toContain(p)
      }
  })
})

describe('the widget «مسار الشمس» (§4)', () => {
  const src = read(`${W}/SunPathWidget.swift`) + read(`${W}/SunPathViews.swift`)
  it('is in the gallery: kind MuslimSunPath, in the 1.3.1 bundle, both its files in the widget target', () => {
    expect(src).toContain('static let kind = "MuslimSunPath"')
    // after the 1.3.1 widgets in each bundle: on iOS 17+ with its looks (widget-manuscript, SunPathLook.swift), before it as it was
    const bundles = read(`${W}/Widgets.swift`)
    expect(bundles).toMatch(/MuslimMoreWidgets\(\)\.body\n\s+SunPathLookWidget\(\)/)
    expect(bundles).toMatch(/MuslimMoreWidgets\(\)\.body\n\s+SunPathWidget\(\)/)
    expect(read(`${W}/MoreWidgets.swift`)).not.toMatch(/^\s+SunPathWidget\(\)/m)
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    const phases = [...pbx.matchAll(/\/\* Sources \*\/ = \{\s*isa = PBXSourcesBuildPhase;[\s\S]*?\);/g)].map((m) => m[0])
    const ext = phases.find((p) => p.includes('MoreWidgets.swift in Sources'))!
    expect(ext).toContain('SunPath.swift in Sources')
    expect(ext).toContain('SunPathWidget.swift in Sources')
    expect(ext).toContain('SunPathViews.swift in Sources')
    expect(phases.filter((p) => p.includes('SunPath'))).toHaveLength(1)
  })
  it('small, medium, large, the lock screen’s rectangle and circle; no inline', () => {
    expect(src).toContain('[.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular]')
    expect(src).not.toContain('accessoryInline')
  })
  it('the countdown is the system’s live timer; a tap opens the home', () => {
    expect(src).toContain('Text(timerInterval: min(now, d.next.at)...d.next.at, countsDown: true)')
    expect(src).toContain('content.muslimURL("imuslim://today")')
  })
  it('the strip in the app\'s language\'s direction (order B retired by widget-manuscript.md (و), widget-rtl-140), the layout in its reading direction', () => {
    expect(src).toContain('.environment(\\.layoutDirection, d.direction)       // the app\'s language: Fajr at the reading\'s start')
    expect(src).toContain('.environment(\\.layoutDirection, rtl ? .rightToLeft : .leftToRight)')
  })
  it('the strip’s times without «ص/م», AM/PM or «صبح/سہ پہر», as the board and the hero (clockOf); the small one keeps it', () => {
    expect(src).toContain('Text(SunDay.clock(t.text))')
    expect(src).toContain('Text(verbatim: "\\(d.next.time.name) \\(d.next.time.text)")')
    // the same cut, in TS, on the app's own texts in ar, en and ur (SunDay.clock: the first run of digits and separators)
    const clock = (t: string) => /[\p{Nd}][\p{Nd}:.٫]*/u.exec(t)?.[0] ?? t
    expect(['٤:٥١ ص', '4:51 AM', '۵:۰۵ سہ پہر', '17:05'].map(clock)).toEqual(['٤:٥١', '4:51', '۵:۰۵', '17:05'])
  })
  it('the timeline: ten-minute steps up to six hours past the place’s midnight, built again just after it', () => {
    // add279 §1-ب: ten-minute steps for three hours, half hours to twelve, every prayer and change of the sky for three
    // days (SunPath.timeline; worker/test/widget-sunpath-0072-add279.test.ts); SunPath.entries stays for the fixture
    expect(src).toContain('let dates = SunPath.timeline(now: now.ms, marks: SunPath.marks(days))')
    // add279 §1: just after the place's midnight, or in three hours if that comes first (a failed render heals)
    expect(src).toContain('policy: .after(Date(ms: WidgetReload.capped(day.end + 1000, now: now.ms)))')
  })
  it('the gallery name and description: keys in the String Catalog, Arabic and English by hand, every locale of the catalog translated (stage E)', () => {
    const cat = JSON.parse(read(`${W}/Localizable.xcstrings`)) as { strings: Record<string, { localizations: Record<string, { stringUnit: { value: string } }> }> }
    expect(src).toContain('.configurationDisplayName(Text("widget.sunpath.name"))')
    expect(src).toContain('.description(Text("widget.sunpath.desc"))')
    expect(cat.strings['widget.sunpath.name'].localizations.ar.stringUnit.value).toBe('مسار الشمس')
    expect(cat.strings['widget.sunpath.name'].localizations.en.stringUnit.value).toBe('Sun path')
    // every locale the catalog carries for its other widgets has both lines, none left in English
    const locs = (k: string) => Object.keys(cat.strings[k].localizations).sort()
    expect(locs('widget.sunpath.desc')).toEqual(locs('widget.sunpath.name'))
    expect(locs('widget.sunpath.name')).toEqual(locs(Object.keys(cat.strings).find((k) => k.startsWith('widget.') && !k.startsWith('widget.sunpath'))!))
    for (const l of locs('widget.sunpath.name')) if (l !== 'en') expect(cat.strings['widget.sunpath.name'].localizations[l].stringUnit.value, l).not.toBe('Sun path')
  })
})

// SUNPATH_SAMPLES=<dir>: the file the app writes in Riyadh on the board's day (20 November 2026) in ar, en and ur, offline
// (no ayah, hadith or qudsi: the widget reads none of them), for the renders of web/scripts/sunpath-render.sh.
describe.runIf(!!process.env.SUNPATH_SAMPLES)('sun-path widget samples for the renders', () => {
  it('writes sample-ar.json, sample-en.json and sample-ur.json', async () => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() })
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
    const { buildWidgetData } = await import('../../web/src/native/widget-data')
    vi.useFakeTimers({ toFake: ['Date'] })
    const now = new Date('2026-11-20T06:00:00Z')
    vi.setSystemTime(now)
    const out = process.env.SUNPATH_SAMPLES!
    fs.mkdirSync(out, { recursive: true })
    const names = { ar: 'الرياض', en: 'Riyadh', ur: 'ریاض' } as const
    for (const lang of ['ar', 'en', 'ur'] as const) {
      m.clear()
      m.set('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
      m.set('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: names[lang], source: 'city' }))
      const data = await buildWidgetData(now)
      expect(data.days[0].times.map((t) => t.key).slice(0, 6)).toEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'])
      fs.writeFileSync(path.join(out, `sample-${lang}.json`), JSON.stringify(data, null, 1))
    }
    vi.useRealTimers()
  }, 60_000)
})
