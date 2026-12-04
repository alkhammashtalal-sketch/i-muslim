// 1.3.4 brings the Apple Watch app back (add-on 0072-add282 §٨): 1.3.3 went to Apple without it (8d24bb08a, Talal 4
// Dec 10:38), and from 1.3.4 the iPhone app builds and embeds MuslimWatch again, as it did before that commit: the
// «Embed Watch Content» phase (0072C278…0220) and the dependency on the watch app (0072C278…0229) are back in the App
// target, and the watch app embeds its complications. The iPhone widgets stay as they are.
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(__dirname, '../..')
const pbx = fs.readFileSync(path.join(ROOT, 'web/ios/App/App.xcodeproj/project.pbxproj'), 'utf8')

function target(id: string, name: string): string {
  const m = pbx.match(new RegExp(`${id} /\\* ${name} \\*/ = \\{\\n([\\s\\S]*?)\\n\\t\\t\\};`))
  expect(m, name).not.toBeNull()
  return m![1]
}

describe('1.3.4 with the watch app (add-on 0072-add282)', () => {
  it('the App target embeds the watch app and depends on it again', () => {
    const t = target('504EC3031FED79650016851F', 'App')
    expect(t).toMatch(/0072C2780000000000000220 \/\* Embed Watch Content \*\//)
    expect(t).toMatch(/0072C2780000000000000229 \/\* PBXTargetDependency \*\//)
    expect(t).toMatch(/7A1C0EA62F8D4A0100C0FFEE \/\* Embed Foundation Extensions \*\//) // the iPhone widgets stay
    expect(t).toMatch(/7A1C0EA92F8D4A0100C0FFEE \/\* PBXTargetDependency \*\//)
  })

  it('the phase copies MuslimWatch.app into Watch/, and the dependency is on MuslimWatch', () => {
    const phase = pbx.match(/0072C2780000000000000220 \/\* Embed Watch Content \*\/ = \{\n([\s\S]*?)\n\t\t\};/)![1]
    expect(phase).toMatch(/dstPath = "\$\(CONTENTS_FOLDER_PATH\)\/Watch";/)
    expect(phase).toMatch(/0072C278000000000000021C \/\* MuslimWatch\.app in Embed Watch Content \*\//)
    const dep = pbx.match(/0072C2780000000000000229 \/\* PBXTargetDependency \*\/ = \{\n([\s\S]*?)\n\t\t\};/)![1]
    expect(dep).toMatch(/target = 0072C2780000000000000301 \/\* MuslimWatch \*\//)
  })

  it('the watch app embeds its complications', () => {
    const w = target('0072C2780000000000000301', 'MuslimWatch')
    expect(w).toMatch(/0072C278000000000000021F \/\* Embed Foundation Extensions \*\//)
    expect(w).toMatch(/0072C278000000000000022A \/\* PBXTargetDependency \*\//)
  })

  it('the iPhone notification buttons stay', () => {
    expect(pbx).toMatch(/PrayerActions\.swift in Sources/)
  })
})
