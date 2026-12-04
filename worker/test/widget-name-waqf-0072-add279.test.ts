// Add-on 0072-add279 §1-ب, the name of the day's ayah on the iPhone widget (1.3.3). Talal 4 Dec: keep the Complex's
// Uthmanic text in the Complex's Hafs font (the waqf marks on their words, 89c5e8b3a) without losing 1.3.2's size; 02:10:
// one size, the ayah whole on one page whenever it can be: space first (the room around the ayah's ink and between its
// lines, never closer than `clear` of ink), then smaller sizes two hundredths at a time down to Amiri's own (1.3.2's),
// else more pages, each line ending at a space, never between a word and its marks; the text verbatim.
// NameAyahFit.swift is pure CoreText: it is compiled here on the Mac and run (the break rule, the order, the stack).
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

const names = read(`${W}/NameViews.swift`)
const paged = read(`${W}/PagedViews.swift`)
const paging = read(`${W}/Paging.swift`)
const fit = read(`${W}/NameAyahFit.swift`)
/** The body of a Swift declaration from its first line to its closing brace at the same indent. */
function body(src: string, head: string): string {
  const i = src.indexOf(head)
  expect(i, head).toBeGreaterThanOrEqual(0)
  const indent = src.slice(src.lastIndexOf('\n', i) + 1, i)
  const end = src.indexOf(`\n${indent}}`, i)
  return src.slice(i, end)
}
const hafsScale = Number(names.match(/static let hafsScale: CGFloat = ([\d.]+)/)?.[1])

describe('the text: the Complex’s, verbatim', () => {
  it('the app writes the Complex’s words as they are (iOS only), and the widget draws that string unchanged', () => {
    const ts = read('web/src/native/widget-names.ts')
    expect(ts).toContain('const cx = isAndroid() ? null : await complexOf(Number(m[1]), Number(m[2]))')
    expect(ts).toContain('...(cx && { uthmani: cx.text }),')
    expect(read('web/src/native/widget-complex.ts')).toContain('{ text: complexText(a), title: s?.title ?? null }')
    expect(read('web/src/quran/mushaf-ayah/glyphs.ts')).toContain("export const complexText = (a: UthmaniAyah) => (a.hizb ? '۞ ' : '') + a.words.join(' ')")
    // the ayah block: the Complex's string itself in Hafs; else (a file from before) the reading text in Amiri
    const block = body(paged, 'static func ayahBlock(')
    expect(block).toContain('return MWBlock(part: "ayah", runs: [MWRun(text: uthmani)], face: .hafs, size: a, rtl: true, center: true,')
    expect(block).toContain('return MWBlock(part: "ayah", runs: [MWRun(text: p.text ?? "")], face: .amiri, size: a,')
    // each drawn line is a slice of it (MWPaginate.text trims the spaces at the line's ends, nothing else)
    expect(paging).toContain('let lines = fragment.lines.map { MWPaginate.text(block, $0) }')
    expect(paging).toContain('.accessibilityLabel(Text(verbatim: lines.joined(separator: " ")))')
  })
})

describe('the lines: whole lines at word breaks, never forced into one', () => {
  it('no line limit and no shrink-to-fit on the ayah; each stacked line is drawn whole as CoreText broke it', () => {
    const frag = body(paging, 'struct MWFragmentText: View {')
    expect(frag).not.toMatch(/lineLimit|minimumScaleFactor/)
    expect(frag).toContain('if let st = block.stack, !fragment.lines.isEmpty { stacked(st) } else { flowing }')
    expect(frag).toContain('.offset(y: st.top + CGFloat(i) * st.pitch - st.ascent)')
    expect(frag).toContain('.frame(height: st.height(lines.count), alignment: .top)')
  })
  it('a stacked block breaks only where MWBreak allows, and is divided by its own heights', () => {
    expect(paging).toContain('if b.stack != nil { len = MWBreak.safe(ns, start: i, suggested: i + len) - i }')
    expect(paging).toContain('if let st = b.stack { return st.height(n) }')
    expect(paging).toContain('if let st = b.stack { return st.lines(in: room) }')
    expect(paging).toContain('lines: b.stack != nil ? Array(ls[i..<(i + n)]) : []))')
  })
})

describe('the order: one size; space, then smaller sizes, then pages', () => {
  it('the widget asks NameAyahFit for the first rung at which the ayah is whole on one page of its own box', () => {
    expect(hafsScale).toBe(1.18)
    const f = body(names, 'static func fit(')
    expect(f).toContain('let r = NameAyahFit.choose(selected: hafsScale) { r in')
    expect(f).toContain('onFirstLayout: onFirst).count <= 1')
    expect(f).toContain('b.stack = NameAyahFit.stack(MWPaginate.attributed(b), lines: ls, font: MWPaginate.ctFont(.hafs, b.size), t: r.t)')
    expect(paged).toContain('let fit = NameAyahType.fit(day: day, s: s, base: base, size: size, foot: 30 * s * rowScale + 6 * s,')
    // the label's and the reference's lines drawn in with the space, the medallion, frame and buttons untouched
    expect(body(paged, 'static func ayahBlock(')).toContain('head: headHeight(p, s: s, grade: false, line: 1.75 - 0.3 * rung.t), tail: 11 * s * (1.7 - 0.3 * rung.t),')
    expect(paged).toContain('footer: 30 * s * rowScale, footerAlways: true, footerGap: 6 * s,')
  })
  it('NameAyahFit.swift is in the widget target', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    expect(pbx).toContain('0072A27900000000000000A1 /* NameAyahFit.swift in Sources */,')
    expect(fit).not.toMatch(/import (SwiftUI|UIKit|WidgetKit)/)
  })
})

describe('NameAyahFit.swift, compiled and run on the Mac', () => {
  let out: Record<string, unknown> = {}
  beforeAll(() => {
    if (!canSwift) return
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waqf-fit-'))
    const main = path.join(dir, 'main.swift')
    fs.writeFileSync(
      main,
      `import CoreText
import Foundation
for f in ["KFGQPC-Hafs-V30.ttf"] { CTFontManagerRegisterFontsForURL(URL(fileURLWithPath: CommandLine.arguments[1] + "/" + f) as CFURL, .process, nil) }
var o: [String: Any] = [:]
let r = NameAyahFit.rungs(selected: 1.18)
o["rungs"] = r.map { [Double($0.k), Double($0.t)] }
o["continuation"] = { let c = NameAyahFit.continuation(selected: 1.18); return [Double(c.k), Double(c.t)] }()
func pick(_ f: (NameAyahFit.Rung) -> Bool) -> [Double] { let c = NameAyahFit.choose(selected: 1.18, whole: f); return [Double(c.k), Double(c.t)] }
o["asSet"] = pick { _ in true }
o["spaceHalf"] = pick { $0.t >= 0.5 }
o["size110"] = pick { $0.k <= 1.10 + 1e-9 }
o["never"] = pick { _ in false }
// the break rule on the Complex's own spelling: «وَٱلۡأَرۡضِۚ وَٱللَّهُ» (the mark on its word), and one written apart
let a = "وَٱلۡأَرۡضِۚ وَٱللَّهُ" as NSString, apart = "وَٱلۡأَرۡضِ ۚ وَٱللَّهُ" as NSString
let sp = a.range(of: " ", options: .literal).location
o["afterSpace"] = MWBreak.allowed(a, sp + 1)
o["inWord"] = MWBreak.allowed(a, sp - 1)
let sp2 = apart.range(of: " ", options: .literal).location // the space before the mark written apart
o["beforeApartMark"] = MWBreak.allowed(apart, sp2 + 1)
o["afterApartMark"] = MWBreak.allowed(apart, sp2 + 3)
o["safeFromWord"] = MWBreak.safe(a, start: 0, suggested: sp - 2) == sp + 1
o["safeFromMark"] = MWBreak.safe(apart, start: 0, suggested: sp2 + 1) == sp2 + 3 || MWBreak.safe(apart, start: 0, suggested: sp2 + 1) < sp2
// the stack of a real ayah (al-Baqara 235's opening words, twice, broken at 180 pt): never closer than clear
let text = "وَلَا جُنَاحَ عَلَيۡكُمۡ فِيمَا عَرَّضۡتُم بِهِۦ مِنۡ خِطۡبَةِ ٱلنِّسَآءِ أَوۡ أَكۡنَنتُمۡ فِيٓ أَنفُسِكُمۡۚ عَلِمَ ٱللَّهُ أَنَّكُمۡ سَتَذۡكُرُونَهُنَّ"
let font = CTFontCreateWithName("KFGQPCHAFSUthmanicScript-Regula" as CFString, 20, nil)
let at = NSAttributedString(string: text, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
let ts = CTTypesetterCreateWithAttributedString(at), ns = text as NSString
var lines: [NSRange] = []; var i = 0
while i < ns.length { let l = CTTypesetterSuggestLineBreak(ts, i, 180); let e = MWBreak.safe(ns, start: i, suggested: i + l); lines.append(NSRange(location: i, length: e - i)); i = e }
o["lines"] = lines.count
o["joined"] = lines.map { ns.substring(with: $0) }.joined() == text
for t in [0.0, 0.5, 1.0] {
  let st = NameAyahFit.stack(at, lines: lines, font: font, t: CGFloat(t))
  o["gap\\(t)"] = Double(NameAyahFit.leastGap(at, lines: lines, pitch: st.pitch) ?? 0)
  o["pitch\\(t)"] = Double(st.pitch)
}
o["line"] = Double(CTFontGetAscent(font) + CTFontGetDescent(font))
o["clear"] = Double(NameAyahFit.clear * 20)
print(String(data: try! JSONSerialization.data(withJSONObject: o), encoding: .utf8)!)
`,
    )
    const bin = path.join(dir, 'fit')
    execFileSync('xcrun', ['swiftc', '-O', '-o', bin, path.join(ROOT, W, 'NameAyahFit.swift'), main], { stdio: 'pipe' })
    out = JSON.parse(execFileSync(bin, [path.join(ROOT, W, 'Fonts')], { encoding: 'utf8' }))
    if (process.env.WAQF_DEBUG) console.log(JSON.stringify(out))
    fs.rmSync(dir, { recursive: true, force: true })
  }, 180_000)

  it.runIf(canSwift)('the order: 1.18 with its space drawn in a quarter at a time, then 1.16 … 1.00, never below; else 1.18 over pages', () => {
    const r = out.rungs as number[][]
    expect(r.slice(0, 5)).toEqual([[1.18, 0], [1.18, 0.25], [1.18, 0.5], [1.18, 0.75], [1.18, 1]])
    expect(r.slice(5).map(([k]) => Math.round(k * 100))).toEqual([116, 114, 112, 110, 108, 106, 104, 102, 100])
    expect(r.slice(5).every(([, t]) => t === 1)).toBe(true)
    expect(Math.min(...r.map(([k]) => k))).toBe(1)
    expect(out.continuation).toEqual([1.18, 1])
    expect(out.asSet).toEqual([1.18, 0])
    expect(out.spaceHalf).toEqual([1.18, 0.5]) // space is drawn in before any smaller size
    expect((out.size110 as number[]).map((x) => Math.round(x * 100))).toEqual([110, 100])
    expect(out.never).toEqual([1.18, 1])
  })
  it.runIf(canSwift)('the break rule: at a space only, never inside a word, never before a mark written apart', () => {
    expect(out.afterSpace).toBe(true)
    expect(out.inWord).toBe(false)
    expect(out.beforeApartMark).toBe(false)
    expect(out.afterApartMark).toBe(true)
    expect(out.safeFromWord).toBe(true)
    expect(out.safeFromMark).toBe(true)
  })
  it.runIf(canSwift)('the stack: the text unchanged; lines never closer than clear of ink, at the font’s own line or more when not drawn in', () => {
    expect(out.lines as number).toBeGreaterThan(1)
    expect(out.joined).toBe(true)
    for (const t of ['0.0', '0.5', '1.0']) expect(out[`gap${t}`] as number, t).toBeGreaterThanOrEqual((out.clear as number) - 1e-6)
    expect(out['pitch0.0'] as number).toBeGreaterThanOrEqual((out.line as number) - 1e-6)
    expect(out['pitch1.0'] as number).toBeLessThanOrEqual(out['pitch0.0'] as number)
    expect(out['pitch0.5'] as number).toBeLessThanOrEqual(out['pitch0.0'] as number)
  })
  it.runIf(canSwift)('measured on the font files: Hafs letters are 1.1–1.25 × smaller than Amiri’s at one size, so 1.18 restores them', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waqf-'))
    const main = path.join(dir, 'main.swift')
    fs.writeFileSync(
      main,
      `import CoreText
import Foundation
let F = CommandLine.arguments[1]
for f in ["Amiri-Regular.ttf", "KFGQPC-Hafs-V30.ttf"] { CTFontManagerRegisterFontsForURL(URL(fileURLWithPath: F + "/" + f) as CFURL, .process, nil) }
let key = NSAttributedString.Key(kCTFontAttributeName as String)
let am = CTFontCreateWithName("Amiri-Regular" as CFString, 100, nil), hf = CTFontCreateWithName("KFGQPCHAFSUthmanicScript-Regula" as CFString, 100, nil)
func h(_ s: String, _ f: CTFont) -> CGFloat { CTLineGetBoundsWithOptions(CTLineCreateWithAttributedString(NSAttributedString(string: s, attributes: [key: f])), .useGlyphPathBounds).height }
var r: [CGFloat] = []
for u in "ابتثجحخدذرزسشصضطظعغفقكلمنهوي".unicodeScalars { r.append(h(String(u), am) / h(String(u), hf)) }
r.sort()
print(r[r.count / 2], CTFontGetAscent(am) + CTFontGetDescent(am), CTFontGetAscent(hf) + CTFontGetDescent(hf))
`,
    )
    const bin = path.join(dir, 'm')
    execFileSync('xcrun', ['swiftc', '-O', '-o', bin, main], { stdio: 'pipe' })
    const [median, amLine, hfLine] = execFileSync(bin, [path.join(ROOT, W, 'Fonts')], { encoding: 'utf8' }).trim().split(' ').map(Number)
    expect(median).toBeGreaterThan(1.1)
    expect(median).toBeLessThan(1.25)
    expect(hafsScale).toBeGreaterThanOrEqual(median) // at least Amiri's letters
    expect(hafsScale).toBeLessThan(median * 1.1) // and not much larger
    // one line of either font is 1.758 em: the larger Hafs keeps its own room above and below for the marks
    expect(Math.abs(amLine - hfLine)).toBeLessThan(1)
    fs.rmSync(dir, { recursive: true, force: true })
  }, 120_000)
})

describe('the scope: the name widget on iOS only', () => {
  it('the other widgets keep their sizes: the ayah of the day still draws the Complex’s text at the board’s size', () => {
    expect(paged).toContain('var blocks = [MWBlock(part: "ayah", runs: [MWRun(text: ayah.shown)], face: ayah.uthmani != nil ? .hafs : .amiri, size: a,')
    expect(read(`${W}/Theme.swift`)).not.toContain('hafsScale')
  })
})
