// Decision 30 (relay/w1/0072-review-queue/decisions-1.3.md): a large size of the ayah and the hadith widgets on iOS and
// Android, so the Arabic and its human meaning fit together, both whole; the medium stays exactly as it is. The same
// rule as decision 17's medium: both whole, smaller step by step down to the readable sizes the widgets already use
// (the ayah 12 pt, the medium's 0.7 of 17; the hadith 12.6, the name widget's 0.7 of 18); else the Arabic alone; never
// a cut meaning or a cut ayah. Measured on 30 days × ayah and hadith × en and fr: relay/w1/0072-review-queue/widgets-1.3/d30.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const RES = 'web/android/app/src/main/res'
const block = (src: string, start: string) => {
  const b = src.slice(src.indexOf(start))
  return b.slice(0, b.indexOf('\n}\n'))
}
const nums = (s: string) => s.split(',').map((x) => Number(x.trim().replace(/f$/, '')))

describe('iOS: the ayah and hadith widgets in two sizes', () => {
  const widgets = read('web/ios/App/MuslimWidgets/Widgets.swift')
  const views = read('web/ios/App/MuslimWidgets/Views.swift')

  it('medium and large, the large its own layout and the medium the same view as before', () => {
    for (const [w, entry, medium, large] of [
      ['AyahWidget', 'AyahEntryView', 'AyahView', 'AyahLargeView'],
      ['HadithWidget', 'HadithEntryView', 'HadithView', 'HadithLargeView'],
    ]) {
      const b = block(widgets, `struct ${w}: Widget`)
      expect(b).toContain('.supportedFamilies([.systemMedium, .systemLarge])')
      expect(b).toContain(`${entry}(entry: entry)`)
      const e = block(widgets, `struct ${entry}: View`)
      expect(e).toContain(`if family == .systemLarge {\n            ${large}(data: entry.data, date: entry.date)\n        } else {\n            ${medium}(data: entry.data, date: entry.date)`)
    }
  })

  it('the large on the large board; the ayah in its frame, its meaning under it, both whole or the ayah alone', () => {
    expect(block(views, 'struct AyahLargeView: View')).toContain('MWCanvas(board: Board.large')
    expect(block(views, 'struct HadithLargeView: View')).toContain('MWCanvas(board: Board.large')
    const fit = block(views, 'struct AyahLargeFit: View')
    const withM = fit.indexOf('ForEach(MWTry.scales("lam", ayah.meaning == nil ? [] : LargeFit.ayahSteps)) { t in side(t.k, meaning: true) }')
    const alone = fit.indexOf('ForEach(MWTry.scales("la", LargeFit.ayahSteps)) { t in side(t.k, meaning: false) }')
    expect(withM).toBeGreaterThan(0)
    expect(alone).toBeGreaterThan(withM)
    expect(fit.indexOf('invitation\n', alone)).toBeGreaterThan(alone)
    expect(fit).toContain('.fixedSize(horizontal: false, vertical: true)')
    expect(fit).toContain('.strokeBorder(MW.frameOnPaper')
    expect(fit).toContain('MeaningLine(meaning: m, k: k, s: s)')
    expect(fit).not.toContain('lineLimit(nil)')
    const body = block(views, 'struct HadithLargeBody: View')
    expect(body).toContain('ForEach(MWTry.scales("lhm", hadith.meaning == nil ? [] : LargeFit.hadithSteps)) { t in block(t.k, meaning: true, whole: true) }')
    expect(body).toContain('MeaningLine(meaning: m, k: k, s: s, align: .leading)')
  })

  it('never under the readable sizes the widgets already use; the ayah larger than its meaning at every step', () => {
    const lf = block(views, 'enum LargeFit')
    const aBase = Number(lf.match(/ayahBase: CGFloat = ([\d.]+)/)![1])
    const hBase = Number(lf.match(/hadithBase: CGFloat = ([\d.]+)/)![1])
    const aSteps = nums(lf.match(/ayahSteps: \[CGFloat\] = \[([^\]]+)\]/)![1])
    const hSteps = nums(lf.match(/hadithSteps: \[CGFloat\] = \[([^\]]+)\]/)![1])
    expect(aBase * Math.min(...aSteps)).toBeGreaterThanOrEqual(17 * 0.7 - 0.01) // the medium ayah's floor
    expect(hBase * Math.min(...hSteps)).toBeGreaterThanOrEqual(18 * 0.7 - 0.01) // the name widget's large hadith floor
    for (const k of aSteps) expect(aBase * k).toBeGreaterThan(11.5 * Math.max(0.85, k)) // MeaningLine's size
    expect([...aSteps].sort((a, b) => b - a)).toEqual(aSteps)
    expect([...hSteps].sort((a, b) => b - a)).toEqual(hSteps)
  })
})

describe('Android: the same two, large, one provider a size', () => {
  const manifest = read('web/android/app/src/main/AndroidManifest.xml')
  const painter = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/WidgetPainter.java')
  const views = read('web/ios/App/MuslimWidgets/Views.swift')

  it("their providers at 4 × 4 with the medium's names and descriptions, and a large preview in Arabic and English", () => {
    for (const k of ['ayah', 'hadith']) {
      const cls = `${k[0].toUpperCase()}${k.slice(1)}Large`
      expect(manifest).toContain(`<receiver android:name=".widget.MuslimWidget$${cls}" android:exported="false" android:label="@string/widget_${k}_name">`)
      expect(manifest).toContain(`<meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_${k}_large" />`)
      const info = read(`${RES}/xml/widget_${k}_large.xml`)
      for (const a of ['android:targetCellWidth="4"', 'android:targetCellHeight="4"', `android:description="@string/widget_${k}_desc"`, `android:previewImage="@drawable/widget_preview_${k}_large"`]) expect(info).toContain(a)
      for (const d of ['drawable-nodpi', 'drawable-en-nodpi']) expect(fs.existsSync(path.join(ROOT, RES, d, `widget_preview_${k}_large.webp`)), `${d} ${k}`).toBe(true)
      expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/MuslimWidget.java')).toContain(`return "${k}Large";`)
      expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/Widgets.java')).toMatch(new RegExp(`KINDS = \\{[^}]*"${k}Large"`))
    }
    expect(painter).toMatch(/case "ayahLarge":\n\s+case "hadithLarge":\n\s+return "large";/)
  })

  it("the iPhone's steps and sizes; the meaning only whole, or the Arabic alone", () => {
    const lf = block(views, 'enum LargeFit')
    expect(nums(painter.match(/LARGE_AYAH_STEPS = \{([^}]+)\}/)![1])).toEqual(nums(lf.match(/ayahSteps: \[CGFloat\] = \[([^\]]+)\]/)![1]))
    expect(nums(painter.match(/LARGE_HADITH_STEPS = \{([^}]+)\}/)![1])).toEqual(nums(lf.match(/hadithSteps: \[CGFloat\] = \[([^\]]+)\]/)![1]))
    expect(lf).toContain('ayahBase: CGFloat = 22')
    expect(lf).toContain('hadithBase: CGFloat = 20')
    expect(painter).toContain('float as = 22 * u * k;')
    expect(painter).toContain('float hs = 20 * u * k;')
    const large = painter.slice(painter.indexOf('private void ayahLarge('), painter.indexOf('// MARK: - 6. The tasbih'))
    expect(large.match(/for \(int pass = mText\.isEmpty\(\) \? 1 : 0; pass < 2; pass\+\+\)/g)).toHaveLength(2)
    // The meaning is laid out whole (no line limit, so never cut) and drawn only on a pass where everything fits.
    expect(large.match(/layout\(mText, [^;]*, 0, 1\.1f\)/g)).toHaveLength(2)
  })
})
