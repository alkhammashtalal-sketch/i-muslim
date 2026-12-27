// «مسار الشمس» from the right (relay/w1/topics/widget-manuscript.md (و) 13 Dec 21:40 and (ز) 22:30, Talal: «كل شيء من
// اليسار لليمين، وهو المفروض أنه من اليمين لليسار، مسار الشمس وأسامي الصلوات وكل شيء»). SunPath.swift (its SunDir) is
// compiled here on the Mac and asked directly, with CoreText measuring the heading's real words in the widget's own fonts;
// the views are read from their source and drawn on the simulator (web/scripts/widget-rtl-render.sh,
// relay/w1/0072-review-queue/widget140/sim-rtl/).
//   1. The direction is the app's language's (the language the app saved in the App Group), never the phone's.
//   2. The path is mirrored by hand in a language written from the right: x = R − f·(R − L).
//   3. The five slots: Fajr in the first on the reading's start side.
//   4. The path's height: neither it, nor the sun, nor the next prayer's ring passes under the heading's words.
//   5. The night's fine stars: none under «الصلاة القادمة».
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { INTERFACE_LANGS, langEntry } from '../../shared/langs'

const ROOT = path.resolve(__dirname, '../..')
const W = 'web/ios/App/MuslimWidgets'
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canSwift = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])

const MAIN = `import CoreText
import Foundation
let a = CommandLine.arguments
switch a[1] {
case "rtl":
    for l in a[2...] { print(SunDir.rtl(String(l)) ? "rtl" : "ltr") }
case "x":
    // x <L> <R> <f>…: the left-to-right and the right-to-left x of each f
    let l = Double(a[2])!, r = Double(a[3])!
    for f in a[4...] { let v = Double(f)!; print(String(format: "%.4f,%.4f", SunDir.x(v, l, r, rtl: false), SunDir.x(v, l, r, rtl: true))) }
case "xy":
    // xy <rtl 0|1> <u>…: the sky look's curve point in the medium's box
    let b = SunPath.Box(x0: 22, x1: 342, hy: 104, ah: 36, rtl: a[2] == "1")
    for u in a[3...] { let (x, y) = SunPath.xy(Double(u)!, b); print(String(format: "%.4f,%.4f", x, y)) }
case "slot":
    for r in ["0", "1"] { print((0..<5).map { String(SunDir.slot($0, rtl: r == "1")) }.joined(separator: ",")) }
case "geom":
    // geom <look> <size> <rtl 0|1>: the path's box and the heading's
    let g = SunDir.geom(a[2], a[3], rtl: a[4] == "1")
    print([g.W, g.H, g.x0, g.x1, g.hz, g.amp, g.top, g.side, g.big, g.label, g.labelOnly ? 1 : 0].map { String($0) }.joined(separator: ","))
case "path":
    // path <look> <size> <rtl> <fajr> <sunrise> <maghrib> <isha> <t>…: the manuscript path's point at each moment
    let g = SunDir.geom(a[2], a[3], rtl: a[4] == "1")
    let f = Double(a[5])!, sr = Double(a[6])!, mg = Double(a[7])!, i = Double(a[8])!
    for t in a[9...] {
        let v = Double(t)!
        let x = SunDir.x((v - f) / (i - f), g.x0, g.x1, rtl: a[4] == "1")
        print(String(format: "%.3f,%.3f", x, SunDir.arcY(v, sunrise: sr, maghrib: mg, hz: g.hz, amp: g.amp)))
    }
case "dots":
    // dots <seed> <n> <box x0,y0,x1,y1> <avoid x0,y0,x1,y1>…
    func rect(_ s: String) -> SunDir.Rect { let v = s.split(separator: ",").map { Double($0)! }; return SunDir.Rect(x0: v[0], y0: v[1], x1: v[2], y1: v[3]) }
    for d in SunDir.dots(seed: UInt32(a[2])!, n: Int(a[3])!, box: rect(a[4]), avoid: a[5...].map { rect(String($0)) }) {
        print(String(format: "%.3f,%.3f,%.2f", d.x, d.y, d.r))
    }
case "ink":
    // ink <fonts dir> then font|size|text lines on stdin: MSInk.of's measure (the ink about the line box's centre)
    for f in try! FileManager.default.contentsOfDirectory(atPath: a[2]) where f.hasSuffix(".ttf") {
        CTFontManagerRegisterFontsForURL(URL(fileURLWithPath: a[2] + "/" + f) as CFURL, .process, nil)
    }
    while let line = readLine() {
        let p = line.components(separatedBy: "|")
        let font = CTFontCreateWithName(p[0] as CFString, CGFloat(Double(p[1])!), nil)
        let asc = CTFontGetAscent(font), dsc = CTFontGetDescent(font)
        let ct = CTLineCreateWithAttributedString(NSAttributedString(string: p[2], attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font]))
        let ink = CTLineGetBoundsWithOptions(ct, .useGlyphPathBounds)
        let adv = CTLineGetTypographicBounds(ct, nil, nil, nil)
        let base = (asc - dsc) / 2
        print(String(format: "%.3f,%.3f,%.3f,%.3f,%.3f", base - ink.maxY, base - ink.minY, adv, asc, dsc))
    }
default:
    exit(2)
}
`

type Rect = { x0: number; y0: number; x1: number; y1: number }
const SAMPLES = (lang: string) => {
  // the app's file for Riyadh on 20 November 2026 (widget-sunpath-0072-add255.test.ts SUNPATH_SAMPLES), its names
  const names: Record<string, Record<string, string>> = {
    ar: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء', label: 'الصلاة القادمة', after: 'بعد {t}' },
    en: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', label: 'Next prayer', after: 'in {t}' },
    ur: { fajr: 'فجر', dhuhr: 'ظہر', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء', label: 'اگلی نماز', after: 'باقی {t}' },
  }
  return names[lang]
}
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const H = 3_600_000
const at = (d: string, hm: string) => new Date(`${d}T${hm}:00+03:00`).getTime()
/** Three days: Riyadh on the boards' day, a long summer day, and a short winter one far north (the curve widest and narrowest). */
const DAYS = [
  { name: 'Riyadh 20 Nov', fajr: at('2026-11-20', '04:51'), sunrise: at('2026-11-20', '06:13'), dhuhr: at('2026-11-20', '11:39'), asr: at('2026-11-20', '14:43'), maghrib: at('2026-11-20', '17:05'), isha: at('2026-11-20', '18:35') },
  { name: 'summer', fajr: at('2026-06-21', '03:35'), sunrise: at('2026-06-21', '05:05'), dhuhr: at('2026-06-21', '11:55'), asr: at('2026-06-21', '15:20'), maghrib: at('2026-06-21', '18:45'), isha: at('2026-06-21', '20:15') },
  { name: 'north winter', fajr: at('2026-12-21', '06:10'), sunrise: at('2026-12-21', '08:05'), dhuhr: at('2026-12-21', '12:00'), asr: at('2026-12-21', '13:35'), maghrib: at('2026-12-21', '15:55'), isha: at('2026-12-21', '17:50') },
]
const KINDS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

describe('the sun path widget from the right (widget-rtl-140), SunPath.swift compiled on the Mac', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-rtl-'))
  const bin = path.join(dir, 'wrtl')
  beforeAll(() => {
    if (!canSwift) return
    fs.copyFileSync(path.join(ROOT, W, 'SunPath.swift'), path.join(dir, 'SunPath.swift'))
    fs.writeFileSync(path.join(dir, 'main.swift'), MAIN)
    execFileSync('xcrun', ['swiftc', '-O', '-o', bin, path.join(dir, 'main.swift'), path.join(dir, 'SunPath.swift'), path.join(ROOT, 'web/ios/App/Shared/PrayerPlan.swift')], { stdio: 'pipe' })
  }, 240_000)
  const run = (args: string[], input?: string) => execFileSync(bin, args, { encoding: 'utf8', input }).trim().split('\n')

  // ---- 1. the direction ----
  it.runIf(canSwift)('1. each of the 32 languages: from the right exactly where the app writes it from the right (shared/langs.ts dir)', () => {
    expect(INTERFACE_LANGS.length).toBe(32)
    const got = run(['rtl', ...INTERFACE_LANGS])
    INTERFACE_LANGS.forEach((l, i) => expect(got[i], l).toBe(langEntry(l)!.dir))
    expect(run(['rtl', 'ar', 'ur', 'en', 'fr', 'id'])).toEqual(['rtl', 'rtl', 'ltr', 'ltr', 'ltr'])
  })

  it('1. the widget\'s own list is the fallback\'s (Views.swift MWFallback.rtlLangs)', () => {
    const set = (src: string, re: RegExp) => [...(src.match(re)?.[1] ?? '').matchAll(/"([a-z]+)"/g)].map((m) => m[1]).sort()
    expect(set(read(`${W}/SunPath.swift`), /static let rtlLangs: Set<String> = \[([^\]]*)\]/)).toEqual(['ar', 'fa', 'ku', 'ps', 'ur'])
    expect(set(read(`${W}/Views.swift`), /static let rtlLangs: Set<String> = \[([^\]]*)\]/)).toEqual(['ar', 'fa', 'ku', 'ps', 'ur'])
  })

  it('1. the direction is set at the root of every size, look and the lock screen, from the app\'s saved language, not the phone\'s', () => {
    const widget = read(`${W}/SunPathWidget.swift`)
    expect(widget).toContain('environment(\\.layoutDirection, SunDir.rtl(data?.lang ?? MWFallback.lang) ? .rightToLeft : .leftToRight)')
    expect(widget).toContain('content.muslimURL("imuslim://today").sunPathDirection(entry.data)')
    expect(read(`${W}/SunPathLook.swift`)).toContain('.sunPathDirection(entry.data)')
    const views = read(`${W}/SunPathViews.swift`)
    // every board of the sky look (small, medium, large, the lock's rectangle and circle) by the app's language
    expect(views.match(/SunBoard\(CGSize\([^)]*\), rtl: d\.rtl, lang: d\.data\.lang\)/g)?.length).toBe(5)
    expect(views).not.toContain('d.data.rtl')
    expect(views).toContain('var rtl: Bool { SunDir.rtl(data.lang) }')
    // the manuscript looks: the model's direction from the language
    expect(read(`${W}/ManuscriptSun.swift`)).toContain('rtl: SunDir.rtl(d.data.lang)')
    // (ز) 1: the crescent at the end side in every look (A and B mirrored on the board, C on its path)
    const msrc = read(`${W}/ManuscriptSun.swift`)
    expect(msrc.match(/MSArt\.moonPic\(p, ltr \? W - cr\.0 : cr\.0, cr\.1, cr\.2\)/g)?.length).toBe(2)
    expect(msrc).toContain('let cr = (m.rtl ? c0.0 : g.x0 + g.x1 - c0.0, c0.1, c0.2)')
    // no fixed order B left
    expect(views).not.toMatch(/order B: Fajr on the left in every language/)
  })

  // ---- 2. the mirrored path ----
  it.runIf(canSwift)('2. x = R − f·(R − L) from the right, L + f·(R − L) from the left: Fajr (f 0) on the right, Isha (f 1) on the left', () => {
    const rows = run(['x', '124', '684', '0', '0.25', '0.5', '1']).map((r) => r.split(',').map(Number))
    expect(rows[0]).toEqual([124, 684])
    expect(rows[3]).toEqual([684, 124])
    for (const [i, f] of [0, 0.25, 0.5, 1].entries()) {
      expect(rows[i][1]).toBeCloseTo(684 - f * (684 - 124), 6)
      expect(rows[i][0] + rows[i][1]).toBeCloseTo(124 + 684, 6) // mirror images
    }
  })

  it.runIf(canSwift)('2. the sky look\'s curve: the same height, its x mirrored in the box (Fajr\'s u .06 near the right)', () => {
    const us = ['0.06', '0.14', '0.5', '0.86', '0.95']
    const l = run(['xy', '0', ...us]).map((r) => r.split(',').map(Number))
    const r = run(['xy', '1', ...us]).map((r) => r.split(',').map(Number))
    us.forEach((_, i) => {
      expect(r[i][1]).toBeCloseTo(l[i][1], 6)
      expect(r[i][0]).toBeCloseTo(22 + 342 - l[i][0], 6)
    })
    expect(r[0][0]).toBeGreaterThan(300) // Fajr on the right
    expect(r[4][0]).toBeLessThan(60) // Isha on the left
  })

  it.runIf(canSwift)('2. the manuscript path from the right on the boards\' day: Fajr\'s point on the right, Isha\'s on the left, the sun rising from the right', () => {
    const d = DAYS[0]
    const pts = run(['path', 'lapis', 'medium', '1', ...[d.fajr, d.sunrise, d.maghrib, d.isha, d.fajr, d.sunrise + H, d.dhuhr, d.isha].map(String)]).map((r) => r.split(',').map(Number))
    expect(pts[0][0]).toBe(684)
    expect(pts[3][0]).toBe(124)
    expect(pts[1][0]).toBeGreaterThan(pts[2][0]) // an hour after sunrise the sun is left of… no: right of noon
    expect(pts[1][1]).toBeLessThan(178) // risen
  })

  // ---- 3. the slots ----
  it.runIf(canSwift)('3. the five slots: Fajr in the first on the reading\'s start side (the right in Arabic), Isha in the last', () => {
    const [ltr, rtl] = run(['slot'])
    expect(ltr).toBe('0,1,2,3,4')
    expect(rtl).toBe('4,3,2,1,0') // Fajr in the rightmost slot
  })

  it('3. the cells use the slots, and the sky look\'s strip takes the app\'s direction', () => {
    const ms = read(`${W}/ManuscriptSun.swift`)
    expect(ms).toContain('let at = { (i: Int) -> CGFloat in CGFloat(SunDir.slot(i, rtl: m.rtl)) }')
    expect(ms).toContain('MSArt.rectPlate(p, x0 + cw * at(nxt) + 4, y0 + 4, cw - 8, y1 - y0 - 8)')
    expect(ms).toContain('let cx = x0 + cw * (at(i) + 0.5), on = i == nxt')
    expect(read(`${W}/SunPathViews.swift`)).toContain('.environment(\\.layoutDirection, d.direction)       // the app\'s language: Fajr at the reading\'s start')
  })

  // ---- 4. the path's height against the heading's words ----
  /** The heading as MSParts.head lays it out (the label, the name and «بعد …» on its baseline), each box its real ink. */
  const headings = new Map<string, ReturnType<typeof layHeading>>()
  const heading = (lang: string, look: string, size: string, nextKind: string) => {
    const key = [lang, look, size, nextKind].join('|')
    if (!headings.has(key)) headings.set(key, layHeading(lang, look, size, nextKind))
    return headings.get(key)!
  }
  function layHeading(lang: string, look: string, size: string, nextKind: string) {
    const rtl = lang !== 'en'
    const g = run(['geom', look, size, rtl ? '1' : '0'])[0].split(',').map(Number)
    const [Wd, , , , , , top, side, big, labelSize, labelOnly] = g
    const n = SAMPLES(lang)
    const cd = n.after.replace('{t}', lang === 'en' ? '8:48:48' : '٨:٤٨:٤٨'.replace(/\d/g, (c) => AR_DIGITS[+c]))
    const fonts = path.join(ROOT, W, 'Fonts')
    const q = [`IBMPlexSansArabic-Medium|${labelOnly ? 18 : labelSize}|${n.label}`, `Amiri-Bold|${big || 1}|${n[nextKind]}`, `IBMPlexSansArabic-SemiBold|${size === 'large' ? 28 : 26}|${cd}`]
    const [lab, nm, cdm] = run(['ink', fonts], q.join('\n') + '\n').map((r) => r.split(',').map(Number))
    const from = (start: number, w: number): [number, number] => (rtl ? [Wd - start - w, Wd - start] : [start, start + w])
    const boxes: Rect[] = []
    const labelCY = labelOnly ? top + 18 / 2 : top + labelSize / 2
    const [lx0, lx1] = from(side, lab[2])
    boxes.push({ x0: lx0, x1: lx1, y0: labelCY + lab[0], y1: labelCY + lab[1] })
    if (!labelOnly) {
      // MSInk.fit to 55% of the width; the name's line centred at top + 28 + big/2, «بعد …» on its baseline 14 px after it
      const scale = Math.min(1, Math.max(0.6, ((Wd - 2 * side) * 0.55) / nm[2]))
      const nameCY = top + 28 + big / 2
      const nameW = nm[2] * scale + 2
      const [nx0, nx1] = from(side - 2, nameW)
      boxes.push({ x0: nx0, x1: nx1, y0: nameCY + nm[0] * scale, y1: nameCY + nm[1] * scale })
      const baseline = nameCY + ((nm[3] - nm[4]) * scale) / 2
      const cdCY = baseline - (cdm[3] - cdm[4]) / 2
      const [cx0, cx1] = from(side - 2 + nameW + 14, cdm[2])
      boxes.push({ x0: cx0, x1: cx1, y0: cdCY + cdm[0], y1: cdCY + cdm[1] })
    }
    return { boxes, g: { W: Wd, top, side, big, hz: g[4], amp: g[5] } }
  }
  /** How far a disc (or the line, r 0) stays under the boxes it shares a column with; Infinity where none. */
  const clearance = (pts: number[][], boxes: Rect[], r: number) => {
    let worst = Infinity
    for (const [x, y] of pts) for (const b of boxes) if (x + r >= b.x0 && x - r <= b.x1) worst = Math.min(worst, y - r - b.y1)
    return worst
  }

  for (const look of ['lapis', 'gilded'])
    for (const size of ['small', 'medium', 'large'])
      it.runIf(canSwift)(`4. ${look} ${size}: the path, the sun and the next prayer's ring stay under the heading's words at every hour (ar, ur, en; three days)`, () => {
        const worst: string[] = []
        for (const lang of ['ar', 'ur', 'en'])
          for (const d of DAYS) {
            const ts: number[] = []
            for (let t = d.fajr; t <= d.isha; t += 10 * 60_000) ts.push(t)
            const rtl = lang !== 'en' ? '1' : '0'
            const pts = run(['path', look, size, rtl, String(d.fajr), String(d.sunrise), String(d.maghrib), String(d.isha), ...ts.map(String)]).map((r) => r.split(',').map(Number))
            const marks = run(['path', look, size, rtl, String(d.fajr), String(d.sunrise), String(d.maghrib), String(d.isha), ...KINDS.map((k) => String(d[k]))]).map((r) => r.split(',').map(Number))
            const k = size === 'small' ? 0.8 : size === 'medium' ? 1 : 1.15
            const mk = size === 'small' ? 0.85 : size === 'medium' ? 1 : 1.1
            ts.forEach((t, i) => {
              const next = KINDS.find((kk) => t < d[kk]) ?? 'fajr'
              const { boxes } = heading(lang, look, size, next)
              const line = clearance(pts, boxes, 0)
              // the sun: its gilded disc (the picture's 42 px: the disc 25, its rays fainter) where it is now, by day
              const sun = t > d.sunrise && t < d.maghrib ? clearance([pts[i]], boxes, 12.5 * k) : Infinity
              const ring = clearance([marks[KINDS.indexOf(next)]], boxes, 9 * mk)
              if (line < 4 || sun < 0 || ring < 0) worst.push(`${lang} ${d.name} ${new Date(t).toISOString()} line ${line.toFixed(1)} sun ${sun.toFixed(1)} ring ${ring.toFixed(1)}`)
            })
          }
        expect(worst.slice(0, 5)).toEqual([])
      }, 120_000)

  it.runIf(canSwift)('4. the medium A as the reference: horizon 178, height 50, the path from 124 to 684 in either direction', () => {
    for (const rtl of ['1', '0']) {
      const g = run(['geom', 'lapis', 'medium', rtl])[0].split(',').map(Number)
      expect(g.slice(2, 6)).toEqual([124, 684, 178, 50])
    }
    expect(run(['geom', 'lapis', 'medium', '1'])[0].split(',').map(Number)[8]).toBe(56)
    expect(run(['geom', 'lapis', 'medium', '0'])[0].split(',').map(Number)[8]).toBe(52)
  })

  // ---- 5. the stars ----
  it.runIf(canSwift)('5. the fine dots: in their box, and none under the heading', () => {
    const keep = { x0: 372, y0: 18, x1: 704, y1: 122 }
    const dots = run(['dots', '7', '200', '24,18,704,165', `${keep.x0},${keep.y0},${keep.x1},${keep.y1}`]).map((r) => r.split(',').map(Number))
    expect(dots.length).toBe(200) // n placed, not n tries (the reference's ~55 visible on the medium)
    for (const [x, y, r] of dots) {
      expect(x >= 24 && x <= 704 && y >= 18 && y <= 165).toBe(true)
      expect(x >= keep.x0 - r - 2 && x <= keep.x1 + r + 2 && y >= keep.y0 - r - 2 && y <= keep.y1 + r + 2, `${x},${y}`).toBe(false)
    }
    // the board's four-pointed stars keep off the heading too (ManuscriptSun MSArt.stars with `keep`)
    const ms = read(`${W}/ManuscriptSun.swift`)
    expect(ms).toContain('if let k = keep, k.holds(Double(x), Double(s.1), pad: Double(s.2) + 2) { continue }')
    // A and B: the four-pointed stars placed as the reference places them, by the same generator and the same avoided boxes
    expect(ms.match(/sparks: size == \.small \? list\.count : size == \.medium \? 22 : 34, headingEnd: MSParts\.headingEnd\(b, geo, cd: size == \.large \? 28 : 26\), avoid: b\.hung\)/g)?.length).toBe(2)
    expect(ms).toContain('radii: [3, 3.5, 4, 5, 6.5], ops: [0.55, 0.7, 0.9])')
    expect(ms).toContain('n: sparks, box: starBox, avoid: keep + [moonBox, horizon] + avoid')
    // the heading's column reaches the frame at its start: no star before the first word, where it read as a full stop
    expect(ms).toContain('if rtl { column.x1 = Double(W) } else { column.x0 = 0 }')
    // and past the words where they are longer than the column (Russian, Uzbek): both looks give the measured end
    expect(ms).toContain('if rtl { column.x0 = min(column.x0, Double(W) - end) } else { column.x1 = max(column.x1, end) }')
  })

  // ---- prayer times untouched ----
  it('no prayer time is computed differently: the widget\'s times come from the app\'s file as before', () => {
    const sp = read(`${W}/SunPath.swift`)
    for (const s of ['static func next(_ t: Times, _ x: Double) -> String {', 'static func cells<T>(today: [T], next: [T]?, todayIsha: Double, now: Double) -> [T] {',
      'static func u(_ t: Times, _ x: Double) -> Double {', 'static func timeline(now: Double, marks: [Double]'])
      expect(sp).toContain(s)
  })
})
