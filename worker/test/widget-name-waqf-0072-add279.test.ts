// Add-on 0072-add279 §1-ب, Talal's decision of 4 Dec on the name of the day's ayah (iPhone widget, 1.3.3): keep the
// Complex's Uthmanic text in the Complex's Hafs font (the waqf marks on their words, 89c5e8b3a), but not at the cost of
// 1.3.2's size: the Hafs face draws its letters smaller than Amiri at the same point size, so at Amiri's 19 / 16 points
// the ayah read smaller and fitted on one line. Now it takes up to 1.18 times the points (never fewer than Amiri's),
// wraps over as many lines as it needs, and is never shrunk to one line; the text is the Complex's, untouched.
// The font check compiles a few lines of CoreText on the Mac and measures the two font files the widget carries.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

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
/** The body of a Swift declaration from its first line to its closing brace at the same indent. */
function body(src: string, head: string): string {
  const i = src.indexOf(head)
  expect(i, head).toBeGreaterThanOrEqual(0)
  const indent = src.slice(src.lastIndexOf('\n', i) + 1, i)
  const end = src.indexOf(`\n${indent}}`, i)
  return src.slice(i, end)
}
const hafsScale = Number(names.match(/static let hafsScale: CGFloat = ([\d.]+)/)?.[1])
const steps = (names.match(/static let steps: \[CGFloat\] = \[([^\]]+)\]/)?.[1] ?? '')
  .split(',')
  .map((x) => x.trim())
  .map((x) => (x === 'hafsScale' ? hafsScale : Number(x)))

describe('the text: the Complex’s, verbatim', () => {
  it('the app writes the Complex’s words as they are (iOS only), and the widget draws that string unchanged', () => {
    const ts = read('web/src/native/widget-names.ts')
    expect(ts).toContain('const cx = isAndroid() ? null : await complexOf(Number(m[1]), Number(m[2]))')
    expect(ts).toContain('...(cx && { uthmani: cx.text }),')
    expect(read('web/src/native/widget-complex.ts')).toContain('{ text: complexText(a), title: s?.title ?? null }')
    expect(read('web/src/quran/mushaf-ayah/glyphs.ts')).toContain("export const complexText = (a: UthmaniAyah) => (a.hizb ? '۞ ' : '') + a.words.join(' ')")
    // the page's ayah block: the Complex's string itself, else the reading text (a file from before), nothing else
    expect(paged).toContain('let uthmani = reading ? nil : p.uthmani')
    expect(paged).toContain('runs: [MWRun(text: uthmani ?? p.text ?? "")], face: uthmani != nil ? .hafs : .amiri')
    expect(names).toContain('static func text(_ p: WidgetData.NamePage) -> String { p.uthmani ?? p.text ?? "" }')
    // VoiceOver still reads the reading text
    expect(names).toContain('.accessibilityLabel(page.text ?? text)')
  })
  it('the reading text only measures 1.3.2’s pages; it is never what the page shows', () => {
    const box = body(paged, 'struct NamePagedBox: View {')
    expect(box).toContain('let nb = NameBlocks(day: day, labels: data.labels, s: s, base: base, fullColor: fullColor, hafs: k)')
    expect(box).not.toContain('reading: true')
    expect(body(names, 'enum NameAyahType {')).toContain('reading: true')
  })
})

describe('the lines: as many as the ayah needs, never forced to one', () => {
  it('the ayah’s text views have no line limit and no shrink-to-fit', () => {
    const frag = body(paging, 'struct MWFragmentText: View {')
    expect(frag).toContain('.fixedSize(horizontal: false, vertical: true)')
    expect(frag).not.toMatch(/lineLimit|minimumScaleFactor/)
    // NamePageContent's ayah (the same rules): the Text of the ayah itself
    const block = body(names, 'private func ayahBlock(')
    const ayahText = block.slice(block.indexOf('Text(text)'), block.indexOf('Text(page.ref'))
    expect(ayahText).toContain('.fixedSize(horizontal: false, vertical: true)')
    expect(ayahText).not.toMatch(/lineLimit|minimumScaleFactor/)
  })
  it('the lines are broken at words by CoreText’s typesetter over the box’s width, and the pages carry the rest', () => {
    expect(paging).toContain('var len = CTTypesetterSuggestLineBreak(ts, i, w)')
    expect(paging).toContain('return MWPaginate.pages(blocks, width: size.width - inset.leading - inset.trailing, first: first, rest: rest)')
  })
})

describe('the size: 1.3.2’s, never below it', () => {
  it('Hafs at up to 1.18 × the board’s Amiri size, the steps down to Amiri’s own size and never under it', () => {
    expect(hafsScale).toBe(1.18)
    expect(steps).toEqual([1.18, 1.12, 1.06, 1])
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1])
    expect(Math.min(...steps)).toBe(1) // the floor: 1.3.2's point size (19 large, 16 medium)
    expect(paged).toContain('let a = uthmani != nil ? base * s * hafs : base * s')
    expect(paged).toContain('hafs: CGFloat = NameAyahType.hafsScale, reading: Bool = false')
  })
  it('an ayah 1.3.2 showed whole on one page stays whole at the largest step that fits; one it divided takes the full size', () => {
    const scale = body(names, 'static func scale(')
    // the ayah alone decides (its meaning follows it on the next pages, as before)
    expect(scale).toContain('return MWPagedRegion.pages([nb.blocks[i]], size: size, top: 0, foot: foot, inset: EdgeInsets(),')
    expect(paged).toContain('if ayahBlock == nil { ayahBlock = blocks.count }')
    expect(scale).toContain('let was = pages(NameBlocks(day: day, labels: labels, s: s, base: base, fullColor: fullColor, reading: true))')
    expect(scale).toContain('guard was <= 1 else { return hafsScale }')
    expect(scale).toContain('for k in steps.dropLast() where pages(NameBlocks(day: day, labels: labels, s: s, base: base, fullColor: fullColor, hafs: k)) <= 1 {')
    expect(scale).toContain('return steps[steps.count - 1]')
    // measured with the region's own division (the same function its layout calls)
    expect(paging).toContain('MWPagedRegion.pages(blocks, size: size, top: top, foot: foot, inset: inset, firstShrink: firstShrink, onFirstLayout: onFirstLayout)')
    expect(body(paged, 'struct NamePagedBox: View {')).toContain('foot: 30 * s * rowScale + 6 * s, firstShrink: firstShrink, onFirst: onFirst)')
    expect(body(paged, 'struct NamePagedBox: View {')).toContain('footer: 30 * s * rowScale, footerAlways: true, footerGap: 6 * s,')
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
