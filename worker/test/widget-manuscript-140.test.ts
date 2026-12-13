// «مسار الشمس» in the manuscript's looks (relay/w1/topics/widget-manuscript.md; boards in
// relay/w1/0072-review-queue/widget140/ and its sizes/). The extension has no test target: the widget is read from its
// source, its catalog and its pictures. The ink centring and the looks themselves are checked on the simulator's
// screenshots (relay/w1/0072-review-queue/widget140/build-plan.md).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const W = 'web/ios/App/MuslimWidgets'
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const look = read(`${W}/SunPathLook.swift`)
const ms = read(`${W}/ManuscriptSun.swift`)

/** A PNG's width and height from its IHDR. */
function pngSize(f: string): [number, number] {
  const b = fs.readFileSync(path.join(ROOT, f))
  return [b.readUInt32BE(16), b.readUInt32BE(20)]
}

describe('«المظهر»: three manuscript looks beside the sky (§ب)', () => {
  it('an AppIntentConfiguration of the same kind, A the default, the sky kept', () => {
    expect(look).toContain('AppIntentConfiguration(kind: SunPathKind.kind, intent: SunPathLookIntent.self, provider: SunPathLookProvider())')
    expect(look).toContain('case lapis, gilded, shamsa, sky')
    expect(look).toContain('default: .lapis')
    // the sky look, the lock screen and no data yet: the widget as it was
    expect(look).toContain('SunPathEntryView(entry: MuslimEntry(date: entry.date, data: entry.data))')
    expect(read(`${W}/SunPathViews.swift`)).toContain('struct SunPathMediumView')
  })
  it('the same timeline: SunPathProvider’s own entries', () => {
    expect(look).toContain('SunPathProvider().getTimeline(in: context)')
  })
  it('iOS 17+ bundles the configured widget, before it the static one', () => {
    const w = read(`${W}/Widgets.swift`)
    expect(w).toMatch(/struct MuslimWidgetsBundle17[\s\S]*?SunPathLookWidget\(\)[\s\S]*?struct MuslimHomeWidgets17/)
    expect(w).toMatch(/struct MuslimWidgetsBundle: WidgetBundle[\s\S]*?SunPathWidget\(\)[\s\S]*?struct MuslimHomeWidgets:/)
  })
  it('both files in the widget target', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    const phases = [...pbx.matchAll(/\/\* Sources \*\/ = \{\s*isa = PBXSourcesBuildPhase;[\s\S]*?\);/g)].map((m) => m[0])
    const ext = phases.find((p) => p.includes('MoreWidgets.swift in Sources'))!
    expect(ext).toContain('ManuscriptSun.swift in Sources')
    expect(ext).toContain('SunPathLook.swift in Sources')
    expect(phases.filter((p) => p.includes('ManuscriptSun.swift'))).toHaveLength(1)
  })
})

describe('the drawing (§ب, §ج)', () => {
  it('the path’s formula (the height unchanged; the x mirrored by hand from the right, widget-rtl-140)', () => {
    const sp = read(`${W}/SunPath.swift`)
    expect(sp).toContain('let s = light > 0 ? sin(Double.pi * (t - sunrise) / light) : 0')
    expect(sp).toContain('return hz - amp * s * (0.75 + 0.25 * tanh(6 * s))')
    expect(sp).toContain('rtl ? r - f * (r - l) : l + f * (r - l)')
    expect(ms).toContain('let x = SunDir.x(span > 0 ? (t - T.fajr) / span : 0, Double(g.x0), Double(g.x1), rtl: g.rtl)')
    expect(ms).toContain('let y = SunDir.arcY(t, sunrise: T.sunrise, maghrib: T.maghrib, hz: Double(g.hz), amp: Double(g.amp))')
  })
  it('day and night by the app’s sky (NameNow.sky, skyOfDay’s states)', () => {
    expect(ms).toContain('return !["morning", "dhuhr", "asr"].contains(NameNow.sky(data, date))')
  })
  it('the live countdown', () => {
    expect(ms).toContain('case .timer: return SunCountdown.timer(m.d, now: m.date, live: live)')
    expect(read(`${W}/SunPathViews.swift`)).toContain('Text(timerInterval: min(now, d.next.at)...d.next.at, countsDown: true)')
  })
  it('the tinted and clear modes: no picture, the shapes accentable, one ink', () => {
    expect(look).toContain('.containerBackground(for: .widget) { MSGround(look: look, size: size, night: m.night) }')
    expect(ms).toContain('pass: .accent)) }.mwAccentable()')
    expect(ms).toContain('let plain = !fullColor || !showsBackground')
  })
  it('the texts centred by their ink (CoreText glyph bounds)', () => {
    expect(ms).toContain('CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)')
  })
  it('the pictures in the widget’s catalog within their caps: paper ≤ 600, lapis ≤ 1200, medallion ≤ 400', () => {
    const cat = `${W}/Assets.xcassets`
    expect(Math.max(...pngSize(`${cat}/paper.imageset/paper.png`))).toBeLessThanOrEqual(600)
    expect(Math.max(...pngSize(`${cat}/sky.imageset/sky.png`))).toBeLessThanOrEqual(1200)
    expect(Math.max(...pngSize(`${cat}/ms-medal.imageset/ms-medal.png`))).toBeLessThanOrEqual(400)
    expect(ms).toContain('images.image("ms-medal")')
  })
})

describe('the strings (CLAUDE.md §4)', () => {
  const cat = JSON.parse(read(`${W}/Localizable.xcstrings`)) as { strings: Record<string, { localizations: Record<string, { stringUnit: { value: string } }> }> }
  const keys = ['widget.sunpath.look', 'widget.sunpath.look.lapis', 'widget.sunpath.look.gilded', 'widget.sunpath.look.shamsa', 'widget.sunpath.look.sky']
  const locs = (k: string) => Object.keys(cat.strings[k].localizations).sort()
  it('every look’s name in every locale of the catalog, Arabic as the topic names them', () => {
    for (const k of keys) {
      expect(locs(k), k).toEqual(locs('widget.sunpath.name'))
      expect(look, k).toContain(`"${k}"`)
    }
    expect(cat.strings['widget.sunpath.look'].localizations.ar.stringUnit.value).toBe('المظهر')
    expect(cat.strings['widget.sunpath.look.lapis'].localizations.ar.stringUnit.value).toBe('اللازورد والورق')
    expect(cat.strings['widget.sunpath.look.gilded'].localizations.ar.stringUnit.value).toBe('الورقة المذهّبة')
    expect(cat.strings['widget.sunpath.look.shamsa'].localizations.ar.stringUnit.value).toBe('الشمسة')
    expect(cat.strings['widget.sunpath.look.sky'].localizations.ar.stringUnit.value).toBe('السماء')
  })
  it('«الصلاة القادمة» and «بعد» from the app’s file, in its language', () => {
    expect(ms).toContain('var label: String { d.data.labels.nextPrayer }')
    expect(ms).toContain('d.data.labels.after.replacingOccurrences(of: "{t}", with: "")')
  })
})
