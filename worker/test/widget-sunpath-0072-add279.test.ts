// Add-on 0072-add279 §1-ب (Talal 3 Dec 13:06): at 1:05 pm his «مسار الشمس» said «الظهر بعد ٠:٠٠» on the dawn sky (Dhuhr
// 12:08 had passed), then went black when he resized it. The old timeline ran in ten-minute steps only up to six hours
// past the place's midnight (06:00) and was built again just after midnight, the largest timeline of the day (about
// 180 entries); when that build never came, its last entry, 06:00 (after Fajr, before sunrise: the dawn sky, Dhuhr
// next), stayed. The new one (SunPath.swift `timeline`, `marks`): ten-minute steps for three hours, half hours to
// twelve, and every prayer, sunrise, change of the sky and day's start for three days; built again within three hours.
// SunPath.swift is compiled here on the Mac and walked for Makkah, London in winter and Oslo in summer.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const W = 'web/ios/App/MuslimWidgets'
const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canSwift = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])

const H = 3_600_000
const DAY = 24 * H
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
type Day = { start: number; t: Record<(typeof KEYS)[number], number> }

// Makkah on Talal's day (3 Dec 2026, his screenshot's times), London in winter, Oslo in summer (Isha after midnight).
const PLACES: { name: string; tz: string; date: string; t: Record<(typeof KEYS)[number], string>; ishaNextDay?: boolean }[] = [
  { name: 'makkah', tz: '+03:00', date: '2026-12-03', t: { fajr: '05:19', sunrise: '06:40', dhuhr: '12:08', asr: '15:13', maghrib: '17:35', isha: '19:05' } },
  { name: 'london-winter', tz: '+00:00', date: '2026-12-21', t: { fajr: '06:12', sunrise: '08:04', dhuhr: '11:58', asr: '13:36', maghrib: '15:53', isha: '17:44' } },
  { name: 'oslo-summer', tz: '+02:00', date: '2027-06-21', t: { fajr: '02:45', sunrise: '03:54', dhuhr: '13:21', asr: '18:16', maghrib: '22:44', isha: '00:30' }, ishaNextDay: true },
]

/** Four days of a place from its day's times (the same times each day: what is checked is the scheduling). */
function daysOf(p: (typeof PLACES)[number]): Day[] {
  const start = new Date(`${p.date}T00:00:00${p.tz}`).getTime()
  const at = (hm: string) => new Date(`${p.date}T${hm}:00${p.tz}`).getTime()
  return [-1, 0, 1, 2, 3].map((k) => ({
    start: start + k * DAY,
    t: Object.fromEntries(KEYS.map((key) => [key, at(p.t[key]) + k * DAY + (key === 'isha' && p.ishaNextDay ? DAY : 0)])) as Day['t'],
  }))
}

const MAIN = `import Foundation
let a = CommandLine.arguments
// <now> <days: start,fajr,sunrise,dhuhr,asr,maghrib,isha;…> [old <until>]
let now = Double(a[2])!
let days = a[3].split(separator: ";").map { d -> (start: Double, times: [String: Double]) in
    let v = d.split(separator: ",").map { Double($0)! }
    return (v[0], ["fajr": v[1], "sunrise": v[2], "dhuhr": v[3], "asr": v[4], "maghrib": v[5], "isha": v[6]])
}
let out: [Double]
if a[1] == "old" {
    let prayers = days.flatMap { d in ["fajr", "dhuhr", "asr", "maghrib", "isha"].compactMap { d.times[$0] } }
    out = SunPath.entries(now: now, until: Double(a[4])!, prayers: prayers)
} else {
    out = SunPath.timeline(now: now, marks: SunPath.marks(days))
}
print(out.map { String(Int($0)) }.joined(separator: ","))
`

describe('«مسار الشمس»’s timeline (add279 §1-ب), SunPath.swift compiled on the Mac', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunpath-279-'))
  const bin = path.join(dir, 'sun')
  const spec = (days: Day[]) => days.map((d) => [d.start, ...KEYS.map((k) => d.t[k])].join(',')).join(';')
  const run = (mode: string, now: number, days: Day[], extra: string[] = []) =>
    execFileSync(bin, [mode, String(now), spec(days), ...extra], { encoding: 'utf8' }).trim().split(',').map(Number)

  beforeAll(() => {
    if (!canSwift) return
    fs.mkdirSync(path.join(dir, 'src'))
    fs.copyFileSync(path.join(ROOT, W, 'SunPath.swift'), path.join(dir, 'src/SunPath.swift'))
    fs.writeFileSync(path.join(dir, 'src/main.swift'), MAIN)
    execFileSync('xcrun', ['swiftc', '-O', '-o', bin, path.join(dir, 'src/main.swift'), path.join(dir, 'src/SunPath.swift'), path.join(ROOT, 'web/ios/App/Shared/PrayerPlan.swift')], { stdio: 'pipe' })
  }, 240_000)

  /** The next of the five after a moment, over all the days (as WidgetData.nextPrayer). */
  const nextOf = (days: Day[], x: number) => Math.min(...days.flatMap((d) => PRAYERS.map((k) => d.t[k])).filter((p) => p > x))
  /** Every moment the widget changes on its own: each prayer, sunrise, an hour before Fajr and Maghrib, each day. */
  const changes = (days: Day[]) => days.flatMap((d) => [d.start, ...KEYS.map((k) => d.t[k]), d.t.fajr - H, d.t.maghrib - H])

  for (const p of PLACES) {
    const days = daysOf(p)
    const d0 = days[1]
    // the evening before (Talal's adhkar screenshot was 23:49), just after midnight (the old largest build), noon
    for (const [label, now] of [['23:49', d0.start - 11 * 60_000], ['00:00:01', d0.start + 1000], ['13:05', d0.start + 13 * H + 5 * 60_000]] as const) {
      it.runIf(canSwift)(`${p.name}, built at ${label}: an entry at every prayer, sunrise and change of the sky for three days; the next prayer never past`, () => {
        const e = run('new', now, days)
        expect(e[0]).toBe(now)
        expect(e.length).toBeLessThanOrEqual(110)
        // every change point ahead within three days is an entry
        for (const c of changes(days)) if (c > now && c < now + 72 * H) expect(e, `${new Date(c).toISOString()}`).toContain(c)
        // between two entries no prayer begins: the next prayer an entry shows holds until the next entry, so a
        // stale entry never shows a prayer already past as the next (Talal's «الظهر بعد ٠:٠٠» at 1:05 pm)
        for (let i = 0; i + 1 < e.length; i++) expect(nextOf(days, e[i]), `${new Date(e[i]).toISOString()}`).toBe(nextOf(days, e[i + 1] - 1))
        // the sun moves every ten minutes for three hours, then every half hour to twelve hours
        for (let i = 0; i + 1 < e.length && e[i + 1] <= now + 3 * H; i++) expect(e[i + 1] - e[i]).toBeLessThanOrEqual(10 * 60_000)
        for (let i = 0; i + 1 < e.length && e[i + 1] <= now + 12 * H; i++) expect(e[i + 1] - e[i]).toBeLessThanOrEqual(30 * 60_000)
        expect(e[e.length - 1]).toBeGreaterThan(now + 60 * H)
      })
    }
  }

  it.runIf(canSwift)('the old timeline, built at 23:49 on Makkah’s day before, ended at 06:00 with Dhuhr next: Talal’s 1:05 pm screen', () => {
    const days = daysOf(PLACES[0])
    const d0 = days[1]
    const now = d0.start - 11 * 60_000
    const old = run('old', now, days, [String(d0.start + 6 * H)]) // until the place's midnight (d0.start) + 6 h
    expect(Math.max(...old)).toBe(d0.start + 6 * H - 10 * 60_000) // 05:50, after Fajr 05:19, before sunrise 06:40
    expect(nextOf(days, Math.max(...old))).toBe(d0.t.dhuhr) // «الظهر»: still shown at 13:05 when no new timeline came
    // at midnight it was asked again for the largest timeline of the day
    expect(run('old', d0.start + 1000, days, [String(d0.start + DAY + 6 * H)]).length).toBe(186)
    // the new one at the same moment: 64 (ten-minute steps, half hours, the marks of three days)
    expect(run('new', d0.start + 1000, days).length).toBe(64)
  })
})

describe('the wiring (read from the Swift)', () => {
  it('the widget builds the new timeline, built again within three hours; the countdown is the system’s live timer', () => {
    const w = read(`${W}/SunPathWidget.swift`)
    expect(w).toContain('let dates = SunPath.timeline(now: now.ms, marks: SunPath.marks(days))')
    expect(w).toContain('policy: .after(Date(ms: WidgetReload.capped(day.end + 1000, now: now.ms)))')
    expect(read(`${W}/SunPathViews.swift`)).toContain('Text(timerInterval: min(now, d.next.at)...d.next.at, countsDown: true)')
  })
  it('the name of the day’s ayah page: the Complex’s Uthmanic text in its Hafs font where the app wrote it (waqf marks on their words)', () => {
    // its size and lines since Talal's 4 Dec decision: widget-name-waqf-0072-add279.test.ts
    expect(read(`${W}/NameViews.swift`)).toContain('.font(NameAyahType.face(page).font(a))')
    expect(read(`${W}/PagedViews.swift`)).toContain('return MWBlock(part: "ayah", runs: [MWRun(text: uthmani)], face: .hafs, size: a, rtl: true, center: true,')
    const names = read('web/src/native/widget-names.ts')
    expect(names).toContain('const cx = isAndroid() ? null : await complexOf(Number(m[1]), Number(m[2]))')
    expect(names).toContain('...(cx && { uthmani: cx.text }),')
  })
})
