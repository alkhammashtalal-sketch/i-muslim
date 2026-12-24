// Add-on 0072-add282 (the premium Apple Watch screens, Talal's final approval 4 Dec 11:18):
//   - the numbers of the approved boards' generator (relay/w1/0072-review-queue/watch282/premium.py, build2.py), held
//     here and in the Swift, and checked against the generator itself where the relay folder is present;
//   - the approach stages and their thresholds (30 and 10 minutes before, the adhan to 15 minutes after), the focus
//     (sunrise included, as the board after Fajr), the sun on the arc, tonight's moon, the low wrist's words;
//   - the complications' timeline (an entry at every threshold of every prayer) and the card's relevance window;
//   - the slice's «هو الله» pages (the app's own texts, a cut at whole sentences, a missing page left out) and its size;
//   - every new word in the app's 32 languages; the one-colour paths; the build (files, pictures, fonts, targets).
// The Swift is compiled on the Mac as it is (WatchSun.swift, WatchWords.swift, WatchSlice.swift, PrayerPlan.swift).
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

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
const sun = read('web/ios/App/MuslimWatchWidgets/WatchSun.swift')
const art = read('web/ios/App/MuslimWatchWidgets/WatchArt.swift')
const views = read('web/ios/App/MuslimWatchWidgets/PremiumViews.swift')
const comps = read('web/ios/App/MuslimWatchWidgets/PremiumComplications.swift')
const home = read('web/ios/App/MuslimWatch/HomeScreen.swift')
const names = read('web/ios/App/MuslimWatch/NamesScreen.swift')

const { LANG_REGISTRY } = await import('../../shared/langs')
const { buildWidgetData } = await import('../../web/src/native/widget-data')
const W = await import('../../web/src/native/widget-names')

const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const swiftc = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-282-'))
const bin = path.join(dir, 'w282')
let n = 0
const put = (v: unknown) => {
  const f = path.join(dir, `f${n++}.json`)
  fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v))
  return f
}
const run = (...a: (string | number)[]) => JSON.parse(execFileSync(bin, a.map(String), { encoding: 'utf8' }))

// The compile runs asynchronously, so the test worker keeps answering vitest (a synchronous swiftc under load blocked it
// past vitest's 60 s RPC timeout, «Timeout calling onTaskUpdate», and the whole run exited 1; as budget-0072-add160).
beforeAll(async () => {
  if (!swiftc) return
  fs.mkdirSync(path.join(dir, 'main'))
  fs.copyFileSync(path.join(import.meta.dirname, 'swift/watch-282-main.swift'), path.join(dir, 'main/main.swift'))
  await promisify(execFile)(
    'xcrun',
    ['swiftc', '-o', bin, ...['Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'MuslimWatchWidgets/WatchSun.swift', 'MuslimWatchWidgets/WatchWords.swift'].map((f) => path.join(IOS, f)), path.join(dir, 'main/main.swift')],
    { maxBuffer: 16 * 1024 * 1024 },
  )
}, 300_000)
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// ------------------------------------------------------------------------------------------------- the generator's numbers

/** premium.py's values, copied from it (and checked against it below when the relay folder is here). */
const G = {
  arc: [40, 330, 164, 70, 288, 330],
  mark: { fajr: [26, 352], sunrise: [40, 330], maghrib: [288, 330], isha: [306, 352] },
  mt: { sunrise: 0, dhuhr: 0.5, asr: 0.7, maghrib: 1 },
  starOp: { night: 1, fajr: 0.75, morning: 0.35, dhuhr: 0.3, asr: 0.42, maghrib: 0.85 },
  nextStar: [9, 12, 15, 19],
  aod: { name: 'e8e8e8', count: 'cfcfcf', line: '8f8f8f', mark: '7a7a7a', sun: 'f2f2f2' },
  back: [0, 332, 34, 330, 70, 324, 112, 328, 160, 333, 204, 322, 250, 326, 276, 328, 300, 331, 328, 327],
  front: [0, 356, 52, 346, 104, 360, 160, 352, 214, 344, 262, 358, 328, 348],
  ringW: [0.012, 0.022, 0.034, 0.034],
  ringCol: ['c9a04e', 'b8862f', 'a06c1c', 'c9a04e'],
  bright: [1, 1.12, 1.22, 1.25],
  sat: [1, 1.2, 1.3, 1.3],
}

function relay(f: string): string | null {
  for (const base of [ROOT, path.resolve(ROOT, '../../..')]) {
    const p = path.join(base, 'relay/w1/0072-review-queue/watch282', f)
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8')
  }
  return null
}
const nums = (t: string) => [...t.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))

describe('the generator’s numbers', () => {
  const py = relay('premium.py')
  it.skipIf(!py)('the values held here are premium.py’s own', () => {
    const p = py!
    const arc = p.match(/P0=\((\d+),(\d+)\);P1=\((\d+),(\d+)\);P2=\((\d+),(\d+)\)/)!
    expect(arc.slice(1).map(Number)).toEqual(G.arc)
    expect(p).toContain("MARK={'fajr':(26,352),'shuruq':(40,330),'dhuhr':qpt(.5),'asr':qpt(.7),'maghrib':(288,330),'isha':(306,352)}")
    expect(p).toContain("MT={'shuruq':0,'dhuhr':.5,'asr':.7,'maghrib':1.0}")
    expect(p).toContain("STAROP={'night':1,'fajr':.75,'morning':.35,'dhuhr':.3,'asr':.42,'maghrib':.85}")
    expect(p).toContain('r={0:9,1:12,2:15,3:19}[stage]')
    expect(p).toContain("nc,cc,lc='#e8e8e8','#cfcfcf','#8f8f8f'")
    expect(p).toContain('fill="#7a7a7a"')
    expect(p).toContain('stroke="#f2f2f2" stroke-width="1.6"')
    expect(nums(p.match(/BACK="([^"]+)"/)![1])).toEqual(G.back)
    expect(nums(p.match(/FRONT="([^"]+)"/)![1]).slice(0, 14)).toEqual(G.front)
    expect(p).toContain('w=D*{0:.012,1:.022,2:.034,3:.034}[stage]')
    expect(p).toContain("cmap={0:'#c9a04e',1:'#b8862f',2:'#a06c1c',3:'#c9a04e'}")
    expect(p).toContain("fl={0:'',1:'brightness(1.12) saturate(1.2)',2:'brightness(1.22) saturate(1.3)',3:'brightness(1.25) saturate(1.3)'}[stage]")
    // the text: the adhan's line 17, the name 62 (70 at the adhan), the count 44 (52 at 10 minutes)
    expect(p).toContain('font-size:17px;font-weight:500;line-height:1.5')
    expect(p).toContain('font-size:62px;line-height:1.1')
    expect(p).toContain('cs=52 if stage==2 else 44')
    expect(p).toContain('font-size:70px;line-height:1.1;color:#f1d391')
  })

  it('the Swift draws with them', () => {
    expect(sun).toContain('static let p0 = CGPoint(x: 40, y: 330), p1 = CGPoint(x: 164, y: 70), p2 = CGPoint(x: 288, y: 330)')
    for (const [k, [x, y]] of Object.entries(G.mark)) expect(sun).toContain(`case "${k}": return CGPoint(x: ${x}, y: ${y})`)
    expect(sun).toContain('case "dhuhr": return point(0.5)')
    expect(sun).toContain('case "asr": return point(0.7)')
    for (const [k, v] of Object.entries(G.mt)) expect(sun).toContain(`case "${k}": return ${v}`)
    for (const [k, v] of Object.entries(G.starOp)) if (k !== 'night') expect(sun).toContain(`case "${k}": return ${v}`)
    expect(sun).toMatch(/default: return 1\n/)
    expect(sun).toContain(`[${G.nextStar.join(', ')}][s.rawValue]`)
    for (const [k, v] of Object.entries(G.aod)) expect(art, k).toContain(`hex(0x${v})`)
    // the dunes' curves in the generator's order: start, then each curve's two controls and its end
    const curves = (t: string) => [
      ...nums(t.match(/move\(to: CGPoint\(x: (\d+), y: (\d+)\)\)/)!.slice(1).join(',')),
      ...[...t.matchAll(/addCurve\(to: CGPoint\(x: (\d+), y: (\d+)\), control1: CGPoint\(x: (\d+), y: (\d+)\), control2: CGPoint\(x: (\d+), y: (\d+)\)\)/g)].flatMap((m) => [m[3], m[4], m[5], m[6], m[1], m[2]].map(Number)),
    ]
    expect(curves(art.slice(art.indexOf('static let back'), art.indexOf('static let front')))).toEqual(G.back)
    expect(curves(art.slice(art.indexOf('static let front'), art.indexOf('private func draw')))).toEqual(G.front)
    expect(art).toContain(`d * [${G.ringW.join(', ')}][stage.rawValue]`)
    expect(art).toContain(`[${G.ringCol.map((c) => `WA.hex(0x${c})`).join(', ')}][stage.rawValue]`)
    expect(art).toContain(`let b: Double = [${G.bright.join(', ')}][stage.rawValue]`)
    expect(art).toContain(`let s: Double = [${G.sat.join(', ')}][stage.rawValue]`)
    // the text sizes, and the 41 mm floor (name 34, count 26)
    expect(home).toContain('InkLine(text: l1, font: WT.plexName(.medium), size: 17 * k, box: 17 * 1.5 * k')
    expect(home).toContain('size: max(62 * k, 34), box: max(62 * k, 34) * 1.1')
    expect(home).toContain('let cs = max((f.stage == .near ? 52 : 44) * k, 26)')
    expect(home).toContain('size: max(70 * k, 34), box: max(70 * k, 34) * 1.1')
  })

  it('the stars are the app’s: SkyStarField and SkyStarShape from Shared/SkyArt.swift, the light SkyLight', () => {
    expect(art).toContain('SkyStarField.place(b, s: s, clear: places, seed: seed)')
    expect(art).toContain('SkyStarShape(stars: [st]).path(in: r)')
    expect(art).toContain('SkyLight(state: state, s: WatchSun.starScale * k)')
    expect(art).not.toMatch(/struct SkyStarField|struct SkyLight\b/)
  })

  it('the shamsa is the medallion cut from its blue (medallion-cut, alpha), never a drawn copy', () => {
    const png = fs.readFileSync(path.join(IOS, 'MuslimWatchWidgets/WatchArt.xcassets/medallion-cut.imageset/medallion-cut.png'))
    expect(png.readUInt32BE(16)).toBe(660) // width
    expect(png.readUInt32BE(20)).toBe(660)
    expect(png[25]).toBe(6) // RGBA
    const orig = fs.readFileSync(path.join(IOS, 'MuslimWidgets/Assets.xcassets/medallion.imageset/medallion.png'))
    expect(orig.readUInt32BE(16)).toBe(660)
    // byte for byte the board's own cut (README: the alpha from medallion.png), where the relay folder is here
    const board = [ROOT, path.resolve(ROOT, '../../..')].map((b) => path.join(b, 'relay/w1/0072-review-queue/watch282/medallion-cut.png')).find((f) => fs.existsSync(f))
    if (board) expect(png.equals(fs.readFileSync(board))).toBe(true)
    for (const n of ['sky', 'paper'])
      expect(fs.readFileSync(path.join(IOS, `MuslimWatchWidgets/WatchArt.xcassets/${n}.imageset/${n}.png`)).equals(fs.readFileSync(path.join(IOS, `MuslimWidgets/Assets.xcassets/${n}.imageset/${n}.png`))), n).toBe(true)
  })
})

// --------------------------------------------------------------------------------------------------------- the rules

const MAKKAH = { lat: 21.4266, lng: 39.8256, tz: 'Asia/Riyadh', name: 'مكة', country: 'SA' }
async function widgets(at: string, lang = 'ar') {
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(at))
  store.clear()
  store.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
  store.setItem('muslim.place.v1', JSON.stringify({ lat: MAKKAH.lat, lng: MAKKAH.lng, timeZone: MAKKAH.tz, name: MAKKAH.name, source: 'city', country: MAKKAH.country }))
  const data = await buildWidgetData(new Date(at))
  vi.useRealTimers()
  return data
}
const MIN = 60_000

describe.skipIf(!swiftc)('the approach (§ ٢) and the focus', () => {
  it('the stages: 30 and 10 minutes before the adhan, from the adhan to 15 minutes after; none for sunrise', () => {
    const at = 1_800_000_000_000
    expect(run('stage', at, at - 31 * MIN, 1)).toBe(0)
    expect(run('stage', at, at - 30 * MIN, 1)).toBe(1)
    expect(run('stage', at, at - 10 * MIN - 1, 1)).toBe(1)
    expect(run('stage', at, at - 10 * MIN, 1)).toBe(2)
    expect(run('stage', at, at - 1, 1)).toBe(2)
    expect(run('stage', at, at, 1)).toBe(3)
    expect(run('stage', at, at + 15 * MIN - 1, 1)).toBe(3)
    expect(run('stage', at, at + 15 * MIN, 1)).toBe(0)
    expect(run('stage', at, at - 5 * MIN, 0)).toBe(0) // sunrise
  })

  it('Makkah: the focus through the day, with sunrise after Fajr, stage 3 until 15 minutes after the adhan', async () => {
    const data = await widgets('2026-12-10T01:00:00Z')
    const sf = put(execFileSync(bin, ['slice', put(data), String(Date.parse('2026-12-10T01:00:00Z'))], { encoding: 'utf8' }))
    const t = Object.fromEntries(data.days[0].times.map((x: { key: string; at: number }) => [x.key, x.at]))
    const f = (now: number) => run('focus', sf, now)
    expect(f(t.fajr - 3 * 3600_000)).toMatchObject({ key: 'fajr', stage: 0, sky: 'night', sunT: null })
    expect(f(t.fajr + 5 * MIN)).toMatchObject({ key: 'fajr', stage: 3, sky: 'fajr' })
    expect(f(t.fajr + 20 * MIN)).toMatchObject({ key: 'sunrise', stage: 0, sky: 'fajr', sunT: null })
    expect(f(t.sunrise + 60 * MIN)).toMatchObject({ key: 'dhuhr', stage: 0, sky: 'morning' })
    expect(f(t.dhuhr - 25 * MIN)).toMatchObject({ key: 'dhuhr', stage: 1 })
    expect(f(t.dhuhr - 8 * MIN)).toMatchObject({ key: 'dhuhr', stage: 2 })
    expect(f(t.dhuhr + 1 * MIN)).toMatchObject({ key: 'dhuhr', stage: 3, done: 1 })
    expect(f(t.maghrib + 16 * MIN)).toMatchObject({ key: 'isha', sky: 'maghrib', sunT: null })
    // the ring: the part of the time from the one before
    const mid = f((t.dhuhr + t.asr) / 2 + 0)
    expect(mid.key).toBe('asr')
    expect(mid.done).toBeCloseTo(0.5, 2)
    // tonight's moon only at night, on the arc
    expect(f(t.isha + 120 * MIN).moonT).toBeGreaterThan(0)
    expect(f(t.dhuhr).moonT).toBeNull()
  })

  it('the sun on the arc: 0 at sunrise, 0.5 at Dhuhr, 0.7 at Asr, 1 at maghrib; no disc before sunrise nor from maghrib on', () => {
    const [a, d, s, m] = [1000, 2000, 3000, 4000]
    expect(run('sunT', a, d, s, m, a)).toBe(0)
    expect(run('sunT', a, d, s, m, d)).toBe(0.5)
    expect(run('sunT', a, d, s, m, s)).toBeCloseTo(0.7, 10)
    expect(run('sunT', a, d, s, m, 3500)).toBeCloseTo(0.85, 10)
    expect(run('sunT', a, d, s, m, a - 1)).toBeNull()
    expect(run('sunT', a, d, s, m, m)).toBeNull()
  })

  it('the moon’s phase from the date: new on 6 Jan 2000 18:14 UTC, full half a month later, waning after', () => {
    expect(run('moon', 947_182_440_000)).toMatchObject({ age: 0, lit: 0, waning: false })
    const full = run('moon', 947_182_440_000 + (29.530588 / 2) * 86_400_000)
    expect(full.lit).toBeCloseTo(1, 6)
    const late = run('moon', 947_182_440_000 + 25 * 86_400_000)
    expect(late.waning).toBe(true)
    expect(late.lit).toBeLessThan(0.3)
  })

  it('the low wrist counts hours and minutes only: «١:٥٦», «٨ د»; in the app’s digits and words', () => {
    expect(run('quiet', (1 * 3600 + 56 * 60 + 10) * 1000, 'ar', '٠١٢٣٤٥٦٧٨٩')).toBe('١:٥٦')
    expect(run('quiet', (8 * 60 + 42) * 1000, 'ar', '٠١٢٣٤٥٦٧٨٩')).toBe('٨ د')
    expect(run('quiet', (8 * 60 + 42) * 1000, 'en', '0123456789')).toBe('8 min')
    expect(run('quiet', (8 * 60 + 42) * 1000, 'ur', '۰۱۲۳۴۵۶۷۸۹')).toBe('۸ منٹ')
    expect(run('quiet', 20_000, 'en')).toBe('1 min')
  })
})

describe.skipIf(!swiftc)('the complications’ timeline and relevance (§ ٢، § ٤)', () => {
  it('an entry at every threshold of every prayer in the next day, and at each hour; asked again within a day', async () => {
    const now = Date.parse('2026-12-10T01:00:00Z')
    const data = await widgets('2026-12-10T01:00:00Z')
    const sf = put(execFileSync(bin, ['slice', put(data), String(now)], { encoding: 'utf8' }))
    const t = run('timeline', sf, now) as { entries: number[]; reload: number }
    expect(t.entries[0]).toBe(now)
    const set = new Set(t.entries)
    const prayers = data.days.flatMap((d: { times: { prayer: boolean; at: number }[] }) => d.times).filter((x: { prayer: boolean; at: number }) => x.prayer && x.at > now && x.at <= now + 86_400_000)
    expect(prayers.length).toBeGreaterThanOrEqual(5)
    for (const p of prayers) for (const m of [p.at - 30 * MIN, p.at - 10 * MIN, p.at, p.at + 15 * MIN]) if (m > now && m <= now + 86_400_000) expect(set.has(m), new Date(m).toISOString()).toBe(true)
    for (let h = Math.floor(now / 3600_000) * 3600_000 + 3600_000; h <= now + 86_400_000; h += 3600_000) expect(set.has(h)).toBe(true)
    expect(t.reload).toBeLessThanOrEqual(now + 86_400_000)
    expect([...t.entries].sort((a, b) => a - b)).toEqual(t.entries)
    // battery: no more than a few entries an hour
    expect(t.entries.length).toBeLessThan(80)
  })

  it('the card is relevant from 30 minutes before an adhan to 15 after, not otherwise', async () => {
    const data = await widgets('2026-12-10T01:00:00Z')
    const sf = put(execFileSync(bin, ['slice', put(data), String(Date.parse('2026-12-10T01:00:00Z'))], { encoding: 'utf8' }))
    const asr = data.days[0].times.find((x: { key: string }) => x.key === 'asr').at
    const sunrise = data.days[0].times.find((x: { key: string }) => x.key === 'sunrise').at
    expect(run('relevant', sf, asr - 31 * MIN, asr - 30 * MIN, asr, asr + 15 * MIN - 1, asr + 15 * MIN, sunrise - 5 * MIN)).toEqual([false, true, true, true, false, false])
    expect(comps).toContain('TimelineEntryRelevance(score: high ? WatchSun.highRelevance : WatchSun.lowRelevance')
    expect(comps).toContain('TimelineEntryRelevance(score: WatchSun.nameRelevance)')
    expect(sun).toMatch(/static let nameRelevance: Float = 0\.5/)
  })

  it('the count is the system’s live timer in every complication and on the screen; no per-second reload', () => {
    expect(views.match(/Text\(timerInterval:/g)!.length).toBeGreaterThanOrEqual(4)
    expect(home).toContain('Text(timerInterval: Date()...WatchClock.real(f.time.at), countsDown: true)')
    expect(comps).not.toMatch(/\.periodic|everyMinute|by: 1\b/)
  })
})

describe('the one-colour faces (accented and vibrant)', () => {
  it('the complications draw the same shapes in greys when the face tints them', () => {
    expect(comps).toContain('let tint = mode != .fullColor')
    expect(art).toContain('if tint { return ColorMatrix.brightness(b).times(.brightness(1.1)).times(.saturation(0)) }')
    for (const c of ['4a4a4a', '2a2a2a', '262626', 'e6e6e6', '505050']) expect(art, c).toContain(`0x${c}`)
    // the card's sky is its container background, which the system removes on a face
    expect(comps).toContain('.containerBackground(for: .widget)')
    expect(comps).toContain('.supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryCorner, .accessoryInline])')
  })
})

// --------------------------------------------------------------------------------------------------- «هو الله» (§ ٥)

const nameDay = (over: Record<string, unknown> = {}) => ({
  day: '2026-12-10',
  start: Date.parse('2026-12-09T21:00:00Z'),
  end: Date.parse('2026-12-10T21:00:00Z'),
  n: 44,
  count: 99,
  name: 'العالم',
  latin: null,
  of: '٤٤ من ٩٩',
  url: 'imuslim://today/name/44',
  shareUrl: 'imuslim://today/name/44/share',
  pages: [
    { kind: 'ayah', label: 'الشاهد', text: 'نص الآية كما في D1', uthmani: 'نص المجمع', ref: 'الحشر ✦ ٢٢', source: 'المصحف', url: 'imuslim://quran/59/22', meaning: null, inArabic: null },
    { kind: 'meaning', label: 'تفسير السعدي', paragraphs: ['الجملة الأولى. الجملة الثانية.', 'فقرة ثانية.'], source: 's', url: 'u', inArabic: null },
    { kind: 'reading', label: 'شرح', inArabic: null, partLabels: [], sentences: [], url: 'u' },
  ],
  dua: { kind: 'hadith', label: 'دعاء أو ذكر من السنة', text: 'نص الحديث من الموسوعة', grade: 'صحيح', attribution: 'رواه مسلم', source: 'موسوعة الأحاديث النبوية', url: 'u', meaning: null, inArabic: null },
  ...over,
})

describe.skipIf(!swiftc)('«هو الله» in the slice: the app’s own texts', () => {
  it('three pages for the crown, «الشاهد» ← «المعنى» ← «الدعاء», each text as the file has it', async () => {
    const now = Date.parse('2026-12-10T01:00:00Z')
    const data = { ...(await widgets('2026-12-10T01:00:00Z')), nameDays: [nameDay(), nameDay({ day: '2026-12-11', start: Date.parse('2026-12-10T21:00:00Z'), end: Date.parse('2026-12-11T21:00:00Z'), name: 'العزيز', dua: undefined })] }
    const s = JSON.parse(execFileSync(bin, ['slice', put(data), String(now)], { encoding: 'utf8' }))
    expect(s.labels.nameOfDay).toBe('هو الله')
    expect(s.names).toHaveLength(2)
    const [a, b] = s.names
    expect(a.pages.map((p: { role: string }) => p.role)).toEqual(['evidence', 'meaning', 'dua'])
    expect(a.pages[0]).toMatchObject({ kind: 'ayah', label: 'الشاهد', text: 'نص الآية كما في D1', uthmani: 'نص المجمع', ref: 'الحشر ✦ ٢٢' })
    expect(a.pages[1]).toMatchObject({ paragraphs: ['الجملة الأولى. الجملة الثانية.', 'فقرة ثانية.'], more: false })
    expect(a.pages[2]).toMatchObject({ kind: 'hadith', text: 'نص الحديث من الموسوعة', grade: 'صحيح', attribution: 'رواه مسلم' })
    // a page the data has not is not made
    expect(b.pages.map((p: { role: string }) => p.role)).toEqual(['evidence', 'meaning'])
    expect(a.of).toBe('٤٤ من ٩٩')
    // the days still ahead only, four at most
    const many = { ...data, nameDays: Array.from({ length: 7 }, (_, i) => nameDay({ day: `d${i}`, start: now - 86_400_000 + i * 86_400_000, end: now + i * 86_400_000 })) }
    const s2 = JSON.parse(execFileSync(bin, ['slice', put(many), String(now)], { encoding: 'utf8' }))
    expect(s2.names.map((x: { day: string }) => x.day)).toEqual(['d1', 'd2', 'd3', 'd4'])
  })

  it('a long meaning is cut after its last whole sentence within 700 characters, and says «التكملة في التطبيق»', () => {
    expect(run('cut', 12, 'أ ب. ج د.', 'هـ و.')).toEqual({ paragraphs: ['أ ب. ج د.'], more: true })
    expect(run('cut', 100, 'أ ب. ج د.', 'هـ و.')).toEqual({ paragraphs: ['أ ب. ج د.', 'هـ و.'], more: false })
    expect(run('cut', 3, 'أ ب. ج د.')).toEqual({ paragraphs: [], more: true })
    expect(read('web/ios/App/Shared/WatchSlice.swift')).toContain('static let meaningChars = 700')
    expect(names).toContain('if page.more == true, let c = model.labels.continueInApp { out.append(c) }')
  })

  it('the slice stays small with the names (the watch’s file)', async () => {
    const now = Date.parse('2026-12-10T01:00:00Z')
    const long = 'جملة طويلة من التفسير كما هي. '.repeat(200)
    const data = { ...(await widgets('2026-12-10T01:00:00Z')), nameDays: Array.from({ length: 7 }, (_, i) => nameDay({ day: `d${i}`, start: now + (i - 1) * 86_400_000, end: now + i * 86_400_000 + 1, pages: [nameDay().pages[0], { ...nameDay().pages[1], paragraphs: [long] }] })) }
    const slice = execFileSync(bin, ['slice', put(data), String(now)], { encoding: 'utf8' })
    expect(Buffer.byteLength(slice)).toBeLessThan(60_000)
  })

  it('the screen reader: «الفجر، بعد ٣ ساعات، ٥٥ دقيقة» in the app’s words', async () => {
    const data = await widgets('2026-12-10T01:00:00Z')
    const sf = put(execFileSync(bin, ['slice', put(data), String(Date.parse('2026-12-10T01:00:00Z'))], { encoding: 'utf8' }))
    const fajr = data.days[0].times.find((x: { key: string }) => x.key === 'fajr').at
    const said = run('spoken', sf, fajr - (3 * 3600 + 55 * 60) * 1000) as string
    expect(said.startsWith('الفجر، بعد ')).toBe(true)
    expect(said).toMatch(/٣|ثلاث|3/)
    expect(said).toMatch(/٥٥|55/)
    expect(run('spoken', sf, fajr + MIN)).toBe('حان وقت الفجر')
  })

  it('the screen reader in Kurdish and Pashto: the app’s own hour and minute (U4: the system wrote «٣ h, ٥٥ min»)', async () => {
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    const at = async (lang: string, left: number) => {
      registerPack(lang as never, JSON.parse(fs.readFileSync(path.join(__dirname, `../../web/src/i18n/packs/${lang}.json`), 'utf8')) as never)
      const data = await widgets('2026-12-10T01:00:00Z', lang)
      const sf = put(execFileSync(bin, ['slice', put(data), String(Date.parse('2026-12-10T01:00:00Z'))], { encoding: 'utf8' }))
      return run('spoken', sf, data.days[0].times.find((x: { key: string }) => x.key === 'fajr').at - left * MIN) as string
    }
    const ku = await at('ku', 235)
    expect(ku).toContain('٣ کاتژمێر، ٥٥ خولەک')
    expect(ku).not.toMatch(/[A-Za-z]/)
    const ps = await at('ps', 235)
    expect(ps).toContain('۳ ساعته')
    expect(ps).not.toMatch(/[A-Za-z]/)
    expect(await at('uz', 235)).toMatch(/3 соат,? 55 дақиқа/) // the app's Uzbek is Cyrillic
  })
})

describe('«الدعاء» in the app’s file (web/src/native/widget-names.ts nameDua): read by its id, iOS only', () => {
  const NAMES = JSON.parse(read('data/names-daily.json')) as { entries: { n: number; ayah: string | null; hadith: string | null; meaningAyah: string | null; duas: { kind: string; id: string; praise?: boolean }[]; tafsirOf: string | null }[] }
  beforeAll(() => {
    vi.stubGlobal('fetch', async (url: string) => {
      const u = new URL(url, 'https://x.test')
      const pass = u.pathname.match(/^\/api\/passage\/quran:(\d+):(\d+)$/)
      if (pass) return new Response(JSON.stringify({ id: `quran:${pass[1]}:${pass[2]}`, text: `آية ${pass[1]}:${pass[2]}`, ayah: { sura: Number(pass[1]), aya: Number(pass[2]), page: 1, suraName: 'البقرة', suraAyat: 286 }, text_en: 'Meaning' }))
      const h = u.pathname.match(/^\/api\/adhkar\/hadith\/(\d+)$/)
      if (h) return new Response(JSON.stringify({ id: h[1], title: null, text: `حديث ${h[1]}`, grade: 'صحيح', attribution: 'رواه البخاري', tier: '1', version: null }))
      return new Response('{}', { status: 404 })
    })
  })
  it('the first dua that is not the evidence nor a praise, under the page’s own label; none when there is none', async () => {
    const withAyahDua = NAMES.entries.find((e) => e.duas.some((d) => d.kind === 'ayah' && !d.praise && d.id !== e.ayah && d.id !== e.meaningAyah))!
    const day = { day: '2026-12-10', index: 0, count: 99, entry: { ...withAyahDua, quranOnly: false } }
    const first = withAyahDua.duas.find((d) => !d.praise && !(d.kind === 'ayah' && (d.id === withAyahDua.ayah || d.id === withAyahDua.meaningAyah)) && !(d.kind === 'hadith' && d.id === withAyahDua.hadith))!
    const dua = await W.nameDua(day as never, 'ar', 'ar')
    expect(dua).not.toBeNull()
    expect(dua!.kind).toBe(first.kind)
    expect(dua!.label).toBe(first.kind === 'ayah' ? 'دعاء من القرآن' : 'دعاء أو ذكر من السنة')
    expect(dua!.text).toBe(first.kind === 'ayah' ? `آية ${first.id.split(':')[1]}:${first.id.split(':')[2]}` : `حديث ${first.id}`)
    const none = await W.nameDua({ ...day, entry: { ...day.entry, duas: [] } } as never, 'ar', 'ar')
    expect(none).toBeNull()
    const praiseOnly = await W.nameDua({ ...day, entry: { ...day.entry, duas: [{ kind: 'ayah', id: 'quran:1:2', praise: true }] } } as never, 'ar', 'ar')
    expect(praiseOnly).toBeNull()
    // the evidence itself is not given again as the dua
    const same = await W.nameDua({ ...day, entry: { ...day.entry, ayah: 'quran:2:201', duas: [{ kind: 'ayah', id: 'quran:2:201' }] } } as never, 'ar', 'ar')
    expect(same).toBeNull()
  })
  it('Android’s file stays as it was (the dua only off Android)', () => {
    expect(read('web/src/native/widget-names.ts')).toContain('const dua = isAndroid() ? null : await nameDua(d, lang, content)')
  })
})

// ------------------------------------------------------------------------------------- the crown's rows (Talal 4 Dec 13:20)

describe('every row of the crown’s lists is at least 44 points high on every watch (add-on 0072-add282 rule 2)', () => {
  const times = read('web/ios/App/MuslimWatch/TimesScreen.swift')
  // the screens' widths in points (Apple's: 40, 41, 42 (Series 10/11), 44, 45, 46, 49 mm Ultra and Ultra 3)
  const WIDTHS = { '40': 162, '41': 176, '42': 187, '44': 184, '45': 198, '46': 208, '49': 205, '49u3': 211 }
  const least = Number(times.match(/static let minHeight: CGFloat = (\d+)/)![1])
  // CrownRow's height from its own source: max(<units> * k, WatchRow.minHeight), k the screen's width over the board's
  const units = Number(home.match(/static func height\(_ k: CGFloat\) -> CGFloat \{ max\((\d+) \* k, WatchRow\.minHeight\) \}/)![1])
  const board = Number(sun.match(/static let board = CGSize\(width: (\d+), height: \d+\)/)![1])
  const crownRow = (k: number) => Math.max(units * k, least)

  it('the least is 44 points; the board’s 50 units alone were 27 points on 41 mm and 32 on 49 mm', () => {
    expect(least).toBe(44)
    expect(units).toBe(50)
    expect(board).toBe(328)
    expect((50 * WIDTHS['41']) / board).toBeLessThan(28)
    expect((50 * WIDTHS['49']) / board).toBeLessThan(32)
  })

  it('the smallest watch and every other: the premium list’s rows, «هو الله» and the look, and the simple look’s', () => {
    const smallest = Math.min(...Object.values(WIDTHS))
    expect(crownRow(smallest / board)).toBeGreaterThanOrEqual(44)
    for (const [mm, w] of Object.entries(WIDTHS)) expect(crownRow(w / board), mm).toBeGreaterThanOrEqual(44)
    // LookAndNames' own scale in the simple look
    expect(home).toContain('var k: CGFloat = 0.55')
    expect(crownRow(0.55)).toBeGreaterThanOrEqual(44)
    // the row, its text's box and its band are that height (times Dynamic Type's factor, never under 1)
    const row = home.slice(home.indexOf('struct CrownRow'), home.indexOf('struct LookAndNames'))
    expect(row).toContain('let h = Self.height(k) * s')
    expect(row.match(/box: h,/g)).toHaveLength(2)
    expect(row).toContain('.frame(height: h)')
    expect(row).not.toMatch(/50 \* k\)|box: 50/)
    const timeRow = times.slice(times.indexOf('struct TimeRow'), times.indexOf('struct Quiet'))
    expect(timeRow).toContain('.frame(height: WatchRow.minHeight * s)')
    expect(timeRow).not.toMatch(/frame\(height: 30\)/)
    expect(times).toContain('static func scale(_ metric: CGFloat) -> CGFloat { max(1, metric / 100) }')
    // the look's picker: the system list, its rows no lower
    expect(home).toContain('.environment(\\.defaultMinListRowHeight, WatchRow.minHeight)')
  })

  it('Dynamic Type: the rows’ text and height grow with the watch’s text size', () => {
    const row = home.slice(home.indexOf('struct CrownRow'), home.indexOf('struct LookAndNames'))
    const timeRow = times.slice(times.indexOf('struct TimeRow'), times.indexOf('struct Quiet'))
    for (const src of [row, timeRow]) {
      expect(src).toContain('@ScaledMetric(relativeTo: .body) var typeScale: CGFloat = 100')
      expect(src).toContain('let s = WatchRow.scale(typeScale)')
    }
    expect(row).toContain('let size = 22 * k * s')
    expect(timeRow).toContain('let size: CGFloat = 15 * s')
  })

  it('the Digital Crown stops once at every row: each row a child of the list’s scroll target layout', () => {
    const list = home.slice(home.indexOf('struct CrownList'), home.indexOf('struct CrownRow'))
    expect(list).toContain('.scrollTargetLayout()')
    expect(list).toContain('.scrollTargetBehavior(.viewAligned)')
    // «هو الله» and the look are two rows of that layout, not one stack
    const look = home.slice(home.indexOf('struct LookAndNames'), home.indexOf('struct LookPicker'))
    expect(look).toMatch(/var body: some View \{[\s\S]*?\n\s+Group \{/)
    expect(look).not.toContain('VStack')
  })
})

// ------------------------------------------------------------------------------------------------- the ink (CLAUDE.md §8)

describe.skipIf(!swiftc)('every line of the premium screens in the middle of its box by its ink (CLAUDE.md §8)', () => {
  const ink = path.join(dir, 'ink282')
  beforeAll(() => {
    fs.mkdirSync(path.join(dir, 'imain'), { recursive: true })
    fs.copyFileSync(path.join(import.meta.dirname, 'swift/watch-282-ink.swift'), path.join(dir, 'imain/main.swift'))
    const files = ['Shared/SkyArt.swift', 'Shared/PrayerPlan.swift', 'Shared/WatchSlice.swift', 'MuslimWatchWidgets/WatchTheme.swift', 'MuslimWatchWidgets/WatchSun.swift', 'MuslimWatchWidgets/WatchWords.swift', 'MuslimWatchWidgets/WatchArt.swift']
    execFileSync('xcrun', ['swiftc', '-O', '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macos14.0`, '-o', ink, ...files.map((f) => path.join(IOS, f)), path.join(dir, 'imain/main.swift')], { stdio: 'pipe' })
  }, 300_000)
  for (const lang of ['ar', 'en', 'ur'])
    it(`${lang}: 41, 42 and 49 mm`, async () => {
      const data = await widgets('2026-12-10T01:00:00Z', lang)
      const words = (run('words') as Record<string, Record<string, string>>)[lang]
      const digits: string = data.tasbih.digits
      const d = (s: string) => s.replace(/\d/g, (c) => digits[Number(c)])
      const six = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
      const times = (data.days[0].times as { key: string; name: string; text: string }[]).filter((t) => six.includes(t.key))
      const huwa: string = data.labels.nameOfDay
      const P = { med: 'IBMPlexSansArabic-Medium', semi: 'IBMPlexSansArabic-SemiBold', reg: 'IBMPlexSansArabic-Regular', bold: 'IBMPlexSansArabic-Bold', amiri: 'Amiri-Bold' }
      const cases: { id: string; text: string; font: string; size: number; box: number; width: number }[] = []
      for (const [mm, wpt] of [['41', 176], ['42', 187], ['49', 205]] as const) {
        const k = wpt / 328
        const W = 328 * k
        for (const t of times) {
          cases.push({ id: `${mm} l1 ${t.key}`, text: words.adhan.replace('{t}', t.text), font: P.med, size: 17 * k, box: 17 * 1.5 * k, width: W })
          cases.push({ id: `${mm} name ${t.key}`, text: t.name, font: P.amiri, size: Math.max(62 * k, 34), box: Math.max(62 * k, 34) * 1.1, width: W })
          cases.push({ id: `${mm} name70 ${t.key}`, text: t.name, font: P.amiri, size: Math.max(70 * k, 34), box: Math.max(70 * k, 34) * 1.1, width: W })
        }
        // the crown's rows (CrownRow): 22 in Plex in a row of at least 44 points (Talal 4 Dec 13:20)
        const row = Math.max(50 * k, 44)
        for (const t of [...times, { key: 'huwa', name: huwa, text: '✦' }]) {
          cases.push({ id: `${mm} crown name ${t.key}`, text: t.name, font: P.reg, size: 22 * k, box: row, width: W / 2 - 32 * k })
          cases.push({ id: `${mm} crown time ${t.key}`, text: t.text, font: P.semi, size: 22 * k, box: row, width: W / 2 - 32 * k })
        }
        cases.push({ id: `${mm} soon`, text: words.soon, font: P.med, size: 17 * k, box: 17 * 1.5 * k, width: W })
        cases.push({ id: `${mm} itsTime`, text: words.itsTime, font: P.semi, size: 21 * k, box: 21 * 1.3 * k, width: W })
        for (const cs of [44, 52]) cases.push({ id: `${mm} count${cs}`, text: d('3:55:14'), font: P.semi, size: Math.max(cs * k, 26), box: Math.max(cs * k, 26) * 1.08, width: W })
        cases.push({ id: `${mm} quiet`, text: words.minutes.replace('{n}', d('8')), font: P.semi, size: Math.max(52 * k, 26), box: Math.max(52 * k, 26) * 1.08, width: W })
        cases.push({ id: `${mm} names line`, text: `${d('44')} ✦ ${huwa}`, font: P.reg, size: 18 * k, box: 18 * 1.5 * k, width: W })
        cases.push({ id: `${mm} medal name`, text: 'العالم', font: P.amiri, size: 48 * k, box: 280 * k * 0.36, width: 280 * k * 0.36 })
        cases.push({ id: `${mm} shamsa screen name`, text: times[0].name, font: P.amiri, size: 300 * k * (38 / 300), box: 300 * k * (38 / 300) * 1.1, width: 300 * k * 0.4 })
        cases.push({ id: `${mm} shamsa screen count`, text: d('3:55:14'), font: P.bold, size: 300 * k * 0.1, box: 300 * k * 0.1 * 1.08, width: 300 * k * 0.4 })
      }
      for (const [fam, s, h] of [['41', 44, 74], ['49', 50, 82]] as const) {
        const D = s * 1.18, kc = h / 215
        cases.push({ id: `c${fam} circle name`, text: times[0].name, font: P.amiri, size: D * 0.085, box: D * 0.085 * 1.1, width: D * 0.4 })
        cases.push({ id: `c${fam} circle count`, text: d('1:56:10'), font: P.bold, size: D * 0.1, box: D * 0.1 * 1.08, width: D * 0.4 })
        cases.push({ id: `c${fam} card count`, text: d('1:56:10'), font: P.semi, size: 58 * kc, box: 58 * 1.05 * kc, width: 190 * kc })
        cases.push({ id: `c${fam} card label`, text: words.soon, font: P.semi, size: 19 * kc, box: 19 * 1.3 * kc, width: 190 * kc })
        cases.push({ id: `c${fam} card time`, text: words.adhan.replace('{t}', times[3].text), font: P.reg, size: 20 * kc, box: 20 * 1.3 * kc, width: 190 * kc })
      }
      const out = execFileSync(ink, [path.join(IOS, 'MuslimWidgets/Fonts'), put(cases)], { encoding: 'utf8' }).trim().split('\n').map((l) => JSON.parse(l))
      expect(out).toHaveLength(cases.length)
      for (const r of out) expect(r, JSON.stringify(r)).toMatchObject({ pass: true })
      for (const [i, r] of out.entries()) expect(Math.abs(r.box - cases[i].box), JSON.stringify(r)).toBeLessThanOrEqual(1)
      if (process.env.INK_DUMP) fs.writeFileSync(process.env.INK_DUMP + '-' + lang + '.json', JSON.stringify(out, null, 1))
    }, 120_000)
})

// --------------------------------------------------------------------------------------------------------- the words

describe.skipIf(!swiftc)('every new word in the app’s 32 languages (CLAUDE.md §4)', () => {
  it('each language has every word, its placeholders, no exclamation, and nothing says the adhan sounds on the watch', () => {
    const all = run('words') as Record<string, Record<string, string>>
    expect(Object.keys(all).sort()).toEqual(LANG_REGISTRY.map((l) => l.code).sort())
    for (const [lang, w] of Object.entries(all)) {
      expect(Object.keys(w).length, lang).toBe(13)
      for (const [k, v] of Object.entries(w)) {
        expect(v.trim().length, `${lang}.${k}`).toBeGreaterThan(0)
        expect(v, `${lang}.${k}`).not.toMatch(/[!！¡]/)
      }
      expect(w.adhan, lang).toContain('{t}')
      expect(w.minutes, lang).toContain('{n}')
      expect(`${w.soon} ${w.itsTime} ${w.adhan}`.toLowerCase(), lang).not.toMatch(/sound|hear|listen|يُسمع|يسمع|صوت|音|звук/)
    }
    expect(all.ar).toMatchObject({ adhan: 'الأذان {t}', soon: 'اقترب الأذان', itsTime: 'حان وقت', now: 'الآن', minutes: '{n} د', huwa: 'هو الله' })
  })
})

// --------------------------------------------------------------------------------------------------------- the build

describe('the build (§ ٧: simulator builds only; the iPhone widgets unchanged)', () => {
  const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
  const phase = (id: string) => pbx.match(new RegExp(`${id} /\\* (?:Sources|Resources) \\*/ = \\{[\\s\\S]*?files = \\(([\\s\\S]*?)\\);`))![1]
  const watchSrc = phase('0072C2780000000000000223'), extSrc = phase('0072C2780000000000000224')
  const watchRes = phase('0072C2780000000000000225'), extRes = phase('0072C2780000000000000226')
  const widgetSrc = phase('7A1C0E852F8D4A0100C0FFEE')
  it('the shared art in the iPhone widgets and both watch targets; the screens in the app; the widgets in the extension', () => {
    for (const p of [widgetSrc, watchSrc, extSrc]) expect(p).toContain('SkyArt.swift in Sources')
    for (const f of ['WatchSun.swift', 'WatchWords.swift', 'WatchArt.swift', 'PremiumViews.swift']) {
      expect(watchSrc, f).toContain(`${f} in Sources`)
      expect(extSrc, f).toContain(`${f} in Sources`)
    }
    expect(extSrc).toContain('PremiumComplications.swift in Sources')
    expect(watchSrc).not.toContain('PremiumComplications.swift')
    for (const f of ['HomeScreen.swift', 'NamesScreen.swift']) {
      expect(watchSrc).toContain(`${f} in Sources`)
      expect(extSrc).not.toContain(f)
    }
    for (const p of [watchRes, extRes]) for (const f of ['WatchArt.xcassets', 'Amiri-Regular.ttf', 'Amiri-Bold.ttf', 'KFGQPC-Hafs-V30.ttf', 'OFL-Amiri.txt']) expect(p, f).toContain(`${f} in Resources`)
    for (const f of ['MuslimWatch/Info.plist', 'MuslimWatchWidgets/Info.plist'])
      for (const font of ['Amiri-Regular.ttf', 'Amiri-Bold.ttf', 'KFGQPC-Hafs-V30.ttf']) expect(read(`web/ios/App/${f}`), `${f} ${font}`).toContain(`<string>${font}</string>`)
  })
  it('the complications: the shamsa and the day’s name first, 1.3.3’s two kept («بسيط»); the app opens on «مسار الشمس»', () => {
    const bundle = read('web/ios/App/MuslimWatchWidgets/Complications.swift')
    expect(bundle).toMatch(/ShamsaComplication\(\)\s+NameCardComplication\(\)\s+NextPrayerComplication\(\)\s+HijriComplication\(\)/)
    expect(home).toContain('@AppStorage(WatchLook.key) private var lookRaw = WatchLook.sun.rawValue')
    expect(home).toContain('case sun, shamsa, simple')
    expect(read('web/ios/App/MuslimWatch/MuslimWatchApp.swift')).toMatch(/#else\n\s+\/\/ add-on 0072-add282[^\n]*\n\s+PremiumRoot\(data: receiver\.data\)/)
  })
  it('the low wrist: black, white and grey, hours and minutes, a white frame from stage 2, no stars nor motion', () => {
    expect(home).toContain('var quiet: Bool { luminanceReduced || forced || WatchClock.forcedQuiet }')
    expect(home).toContain('TimelineView(.everyMinute) { tl in content(tl.date, nil) }')
    expect(art).toContain('if stage >= .near { shape.strokeBorder(Color.white.opacity(0.7), lineWidth: 2) }')
    expect(home).toMatch(/if quiet \{\n\s+Color\.black/)
  })
  it('the stars breathe only with motion allowed and the wrist up', () => {
    expect(home).toContain('} else if reduceMotion {')
    expect(art).toContain('return 0.82 + 0.18 * (0.5 + 0.5 * sin(2 * .pi * t / period + phase))')
  })
  it('the crown: rows that snap (detents), and the pages of «هو الله» likewise', () => {
    expect(home).toContain('.scrollTargetBehavior(.viewAligned)')
    expect(names).toContain('.scrollTargetBehavior(.viewAligned)')
    expect(home).toContain('.tabViewStyle(.verticalPage)')
  })
  it('a light tap when the time comes with the app open; never a sound of the adhan', () => {
    expect(home).toContain('WKInterfaceDevice.current().play(.notification)')
    for (const t of [home, names, views, comps, art]) expect(t).not.toMatch(/AVAudio|\.caf"|playSound|SystemSound/)
  })
  it('web/ios/App/MuslimWidgets keeps its drawing: SkyLight and the stars only moved', () => {
    expect(read('web/ios/App/MuslimWidgets/NameViews.swift')).not.toContain('struct SkyLight')
    expect(read('web/ios/App/MuslimWidgets/Theme.swift')).not.toMatch(/struct SkyStarShape|enum SkyStarField|struct SkyClear/)
    const shared = read('web/ios/App/Shared/SkyArt.swift')
    for (const s of ['struct SkyLight: View', 'enum SkyStarField', 'struct SkyStarShape: Shape', 'struct SkyClear']) expect(shared).toContain(s)
  })
})
