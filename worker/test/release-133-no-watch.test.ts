// 1.3.3 ships without the Apple Watch app (Talal, 4 Dec 10:38 «نعم», relay/w1/go.md): the black-widget fix goes out
// now, and the watch comes in the release after (add-on 0072-add282). The watch targets and their code stay in the
// project, but the iPhone app neither builds nor embeds them, so its archive holds no Watch/ folder and needs no watch
// provisioning. The «صليت» and «ذكّرني بعد ١٠ دقائق» buttons are the iPhone's notification category (PrayerActions)
// and stay; watchOS shows them on a paired watch by itself.
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(__dirname, '../..')
const pbx = fs.readFileSync(path.join(ROOT, 'web/ios/App/App.xcodeproj/project.pbxproj'), 'utf8')

function appTarget(): string {
  const m = pbx.match(/504EC3031FED79650016851F \/\* App \*\/ = \{\n([\s\S]*?)\n\t\t\};/)
  expect(m, 'the App target').not.toBeNull()
  return m![1]
}

describe('1.3.3 without the watch app (Talal 4 Dec 10:38)', () => {
  it('the App target neither embeds the watch app nor depends on it', () => {
    const t = appTarget()
    expect(t).not.toMatch(/Embed Watch Content/)
    expect(t).not.toMatch(/0072C2780000000000000229/) // the dependency on MuslimWatch
    expect(t).toMatch(/7A1C0EA62F8D4A0100C0FFEE \/\* Embed Foundation Extensions \*\//) // the iPhone widgets stay
    expect(t).toMatch(/7A1C0EA92F8D4A0100C0FFEE \/\* PBXTargetDependency \*\//)
  })

  it('the watch targets and their code stay in the project for the next release', () => {
    expect(pbx).toMatch(/0072C2780000000000000301 \/\* MuslimWatch \*\/ = \{/)
    expect(pbx).toMatch(/0072C2780000000000000302 \/\* MuslimWatchWidgets \*\/ = \{/)
    for (const f of ['MuslimWatch/MuslimWatchApp.swift', 'MuslimWatchWidgets/Complications.swift']) expect(fs.existsSync(path.join(ROOT, 'web/ios/App', f)), f).toBe(true)
  })

  it('the iPhone notification buttons stay', () => {
    expect(pbx).toMatch(/PrayerActions\.swift in Sources/)
  })
})
