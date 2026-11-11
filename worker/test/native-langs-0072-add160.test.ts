// Add-on 0072-add160 §ج3: «الودجت والإشعارات وSiri بكل اللغات المبنية». Every string the widgets, the Lock Screen's Live
// Activity and controls, the local notifications' native parts, the App Shortcuts (Siri and Spotlight) and the icon's
// shortcuts show, in every language of shared/langs.ts:
//   - iOS: each <tag>.lproj (AppShortcuts, Countdown, InfoPlist, Localizable) holds every key of ar.lproj;
//   - Android: each values-xx (alert_strings, widget_strings, widget_names_strings) every key of values/;
//   - the words in Swift itself (Views.swift MWFallback: the gallery, the controls, «open the app» before the app writes
//     its data; PrayerCountdown.swift CountdownText) for every language, as scripts/i18n/native-swift.ts writes them from
//     the app's own strings and scripts/i18n/native-later.json (the new ones listed there as machine translation);
//   - every App Shortcut phrase carries ${applicationName} once, in every language (Apple: «You have to include your
//     app name», https://developer.apple.com/design/human-interface-guidelines/app-shortcuts), at most 10 shortcuts;
//   - nothing beyond Arabic and English is marked reviewed.
// The Swift parts are compiled on the Mac (skipped elsewhere).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { LANG_REGISTRY } from '../../shared/langs'
import { COUNTDOWN_KEYS, CONTROLS, KINDS, place, swiftTables } from '../../scripts/i18n/native-swift'
import { readPack } from '../../scripts/i18n/pack-lib'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const CODES = LANG_REGISTRY.map((l) => l.code)
const IOS_DIR: Record<string, string> = { zh: 'zh-Hans', uz: 'uz-Cyrl', ku: 'ckb', tl: 'fil' }
const AND_DIR: Record<string, string> = { ar: 'values', id: 'values-in', zh: 'values-b+zh+Hans', uz: 'values-b+uz+Cyrl', ku: 'values-b+ckb', tl: 'values-b+fil' }
const iosDir = (c: string) => `web/ios/App/App/${IOS_DIR[c] ?? c}.lproj`
const andDir = (c: string) => `web/android/app/src/main/res/${AND_DIR[c] ?? `values-${c}`}`
const iosStrings = (f: string) =>
  Object.fromEntries([...read(f).matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/gm)].map((m) => [m[1], m[2]]))
const andStrings = (f: string) => Object.fromEntries([...read(f).matchAll(/<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)].map((m) => [m[1], m[2]]))
const LATER = JSON.parse(read('scripts/i18n/native-later.json')) as Record<string, Record<string, { t: string; from: string; note?: string }>>

describe('the native string files: every language, every key', () => {
  it('32 languages in the registry, all built', () => {
    expect(CODES).toHaveLength(32)
    expect(LANG_REGISTRY.every((l) => l.status === 'built')).toBe(true)
  })
  for (const f of ['AppShortcuts.strings', 'Countdown.strings', 'InfoPlist.strings', 'Localizable.strings']) {
    it(`iOS ${f}`, () => {
      const ar = iosStrings(`${iosDir('ar')}/${f}`)
      expect(Object.keys(ar).length).toBeGreaterThan(0)
      for (const c of CODES) {
        const own = iosStrings(`${iosDir(c)}/${f}`)
        for (const k of Object.keys(ar)) expect(own[k]?.trim(), `${c} ${f} ${k}`).toBeTruthy()
      }
    })
  }
  for (const f of ['alert_strings.xml', 'widget_strings.xml', 'widget_names_strings.xml']) {
    it(`Android ${f}`, () => {
      const ar = andStrings(`${andDir('ar')}/${f}`)
      for (const c of CODES) {
        const own = andStrings(`${andDir(c)}/${f}`)
        for (const k of Object.keys(ar)) expect(own[k]?.trim(), `${c} ${f} ${k}`).toBeTruthy()
      }
    })
  }
  it('the Xcode project and the app know all 32 (knownRegions, CFBundleLocalizations), Android its per-app list', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    const plist = read('web/ios/App/App/Info.plist')
    for (const c of CODES) {
      const tag = IOS_DIR[c] ?? c
      expect(pbx, tag).toMatch(new RegExp(`knownRegions = \\([\\s\\S]*?\\b"?${tag}"?,[\\s\\S]*?\\);`))
      expect(plist, tag).toContain(`<string>${tag}</string>`)
    }
    expect(read('web/android/app/src/main/res/xml/locales_config.xml').match(/<locale /g)?.length).toBeGreaterThanOrEqual(32)
  })
})

describe('Android: the native fallbacks are resources, never English or Arabic in the code', () => {
  it('the full adhan service\'s «Stop» and channel, the widget\'s «tap to read it»', () => {
    const plugin = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanAlarmPlugin.java')
    const service = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/adhan/AdhanService.java')
    const painter = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/WidgetPainter.java')
    for (const src of [plugin, service]) {
      expect(src).not.toMatch(/"Stop"|"Adhan"/)
      expect(src).toContain('R.string.adhan_stop')
    }
    expect(painter).not.toContain('"اضغط لقراءتها"')
    expect(painter).toContain('R.string.widget_read_ayah')
  })
  it('their words are the app\'s own (ADHAN_TEXT stop and section, WIDGET_STRINGS readAyah) in the later languages', () => {
    for (const c of Object.keys(LATER).filter((k) => !k.startsWith('_'))) {
      const pack = readPack(c)!
      expect(LATER[c]['android:alert_strings.xml#adhan_stop'].t, c).toBe(pack['web/src/native/adhan-strings.ts#ADHAN_TEXT']!.stop)
      expect(LATER[c]['android:alert_strings.xml#adhan_channel'].t, c).toBe(pack['web/src/native/adhan-strings.ts#ADHAN_TEXT']!.section)
      expect(LATER[c]['android:widget_names_strings.xml#widget_read_ayah'].t, c).toBe(pack['web/src/native/widget-strings.ts#WIDGET_STRINGS']!.readAyah)
    }
  })
})

describe('the words in Swift: every language, the app\'s own', () => {
  it('scripts/i18n/native-swift.ts writes what is in the files (run it after a pack changes)', async () => {
    const { views, countdown, codes } = await swiftTables()
    expect(codes).toEqual(CODES)
    const v = read('web/ios/App/MuslimWidgets/Views.swift')
    const p = read('web/ios/App/Shared/PrayerCountdown.swift')
    expect(place(v, views, 'Views.swift')).toBe(v)
    expect(place(p, countdown, 'PrayerCountdown.swift')).toBe(p)
  }, 60_000)
  it('MWFallback.table and .controls, CountdownText: one entry per language, with every string', () => {
    const v = read('web/ios/App/MuslimWidgets/Views.swift')
    const p = read('web/ios/App/Shared/PrayerCountdown.swift')
    for (const c of CODES) {
      const t = new RegExp(`^ {8}"${c}": Strings\\(openApp: "[^"]+", names: \\[([\\s\\S]*?)\\], mawaqif: \\[([^\\]]*)\\]\\),$`, 'm').exec(v)
      expect(t, `table ${c}`).not.toBeNull()
      for (const k of KINDS) expect(t![1], `${c} ${k}`).toMatch(new RegExp(`"${k}": \\["[^"]+", "[^"]+"\\]`))
      expect(t![2].match(/"[^"]+"/g), `${c} mawaqif`).toHaveLength(8)
      const ctl = new RegExp(`^ {8}"${c}": \\[("ctlCount"[\\s\\S]*?)\\]\\],$`, 'm').exec(v)
      expect(ctl, `controls ${c}`).not.toBeNull()
      for (const k of CONTROLS) expect(ctl![1], `${c} ${k}`).toMatch(new RegExp(`"${k}": \\["[^"]+", "[^"]+"`))
      const w = new RegExp(`^ {8}"${c}": Words\\(([\\s\\S]*?)\\),$`, 'm').exec(p)
      expect(w, `countdown ${c}`).not.toBeNull()
      for (const k of COUNTDOWN_KEYS) expect(w![1], `${c} ${k}`).toMatch(new RegExp(`\\b${k}: "[^"]+"`))
      expect(w![1], c).toMatch(/now: "[^"]*\{p\}[^"]*"/)
      expect(w![1], c).toMatch(/\bon: "[^"]*\{p\}[^"]*\{t\}[^"]*"|\bon: "[^"]*\{t\}[^"]*\{p\}[^"]*"/)
    }
  })
  it('the later languages\' countdown words: each listed, new ones as machine translation, the rest the pack\'s own', () => {
    for (const c of Object.keys(LATER).filter((k) => !k.startsWith('_'))) {
      const pack = readPack(c)!
      for (const k of COUNTDOWN_KEYS) {
        const e = LATER[c][`swift:CountdownText#${k}`]
        expect(e?.t?.trim(), `${c} ${k}`).toBeTruthy()
        if (e.from === 'machine') continue
        const [file, table, key] = e.from.split('#')
        const src = String(pack[`${file}#${table}`]?.[key])
        expect(e.note ? src.replace(/[.。۔።]\s*$/u, '') : src, `${c} ${k}`).toBe(e.t)
      }
    }
  })
  it('nothing beyond Arabic and English is marked reviewed', () => {
    expect(LANG_REGISTRY.filter((l) => l.reviewed).map((l) => l.code)).toEqual(['ar', 'en'])
    for (const c of Object.keys(LATER).filter((k) => !k.startsWith('_')))
      for (const e of Object.values(LATER[c])) expect(e.from === 'machine' || /#/.test(e.from), c).toBe(true)
  })
})

describe('Siri and Spotlight: the App Shortcuts phrases', () => {
  const phrases = (c: string) => iosStrings(`${iosDir(c)}/AppShortcuts.strings`)
  it('every phrase, in every language, carries ${applicationName} exactly once', () => {
    for (const c of CODES) {
      const p = phrases(c)
      expect(Object.keys(p).length, c).toBe(13)
      for (const [k, v] of Object.entries(p)) {
        expect(k.split('${applicationName}').length - 1, `${c} key ${k}`).toBe(1)
        expect(v.split('${applicationName}').length - 1, `${c} ${k} → ${v}`).toBe(1)
      }
    }
  })
  it('the keys are the code\'s phrases, and at most 10 App Shortcuts (Apple\'s limit)', () => {
    const swift = read('web/ios/App/App/MuslimShortcuts.swift')
    const inCode = new Set([...swift.matchAll(/"([^"]*\\\(\.applicationName\)[^"]*)"/g)].map((m) => m[1].replace('\\(.applicationName)', '${applicationName}')))
    expect([...inCode].sort()).toEqual(Object.keys(phrases('en')).sort())
    for (const block of swift.split('static var appShortcuts: [AppShortcut]').slice(1)) {
      const body = block.slice(0, block.indexOf('\n    }\n'))
      expect((body.match(/AppShortcut\(intent:/g) ?? []).length).toBeLessThanOrEqual(10)
    }
  })
})

const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canSwift = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])
const swiftBlock = (src: string, head: string) => {
  const a = src.indexOf(head)
  expect(a, head).toBeGreaterThanOrEqual(0)
  return src.slice(a, src.indexOf('\n}\n', a) + 3)
}

describe('iOS: the language of an app never opened, compiled on the Mac', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'native-langs-'))
  const bin = path.join(dir, 'langs')
  const run = (...a: string[]) => execFileSync(bin, a, { encoding: 'utf8' }).trim()
  beforeAll(() => {
    if (!canSwift) return
    const src = [swiftBlock(read('web/ios/App/MuslimWidgets/Views.swift'), 'enum MWFallback {'), swiftBlock(read('web/ios/App/Shared/PrayerCountdown.swift'), 'enum CountdownText {')].join('\n')
    fs.mkdirSync(path.join(dir, 'main'))
    fs.writeFileSync(
      path.join(dir, 'main/main.swift'),
      `import Foundation
${src}
let a = CommandLine.arguments
switch a[1] {
case "code": print(MWFallback.code(a[2]) + " " + CountdownText.code(a[2]))
case "counts": print("\\(MWFallback.table.count) \\(MWFallback.controls.count) \\(CountdownText.table.count)")
case "rtl": print(MWFallback.rtlLangs.sorted().joined(separator: ","))
default: print(CountdownText.of(a[2]).now + "|" + (MWFallback.table[a[2]]?.names["next"]?.first ?? "-"))
}
`,
    )
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(dir, 'main/main.swift')], { stdio: 'pipe' })
  }, 240_000)

  it.runIf(canSwift)('the phone\'s language to the app\'s code: zh-Hans → zh, ckb → ku, fil → tl, uz-Cyrl → uz', () => {
    expect(run('code', 'zh-Hans-CN')).toBe('zh zh')
    expect(run('code', 'ckb-IQ')).toBe('ku ku')
    expect(run('code', 'fil-PH')).toBe('tl tl')
    expect(run('code', 'uz-Cyrl-UZ')).toBe('uz uz')
    expect(run('code', 'pt-BR')).toBe('pt pt')
    expect(run('code', 'ja-JP')).toBe('ja ja')
    expect(run('code', 'in-ID')).toBe('id id')
  })
  it.runIf(canSwift)('32 in each table; the five written from the right', () => {
    expect(run('counts')).toBe('32 32 32')
    expect(run('rtl')).toBe(['ar', 'ur', 'fa', 'ps', 'ku'].sort().join(','))
    expect(LANG_REGISTRY.filter((l) => l.dir === 'rtl').map((l) => l.code).sort()).toEqual(['ar', 'fa', 'ku', 'ps', 'ur'])
  })
  it.runIf(canSwift)('Japanese, Persian, Chinese: their own words, not Arabic', () => {
    expect(run('words', 'ja')).toBe('{p}の時間になりました|次の礼拝')
    expect(run('words', 'fa').split('|')[0]).toBe('وقت {p} رسید')
    expect(run('words', 'zh').split('|')[0]).toBe('{p}的时间到了')
  })
})

describe('the rest of the iPhone\'s language handling', () => {
  it('the icon\'s menu finds the four whose folder is Apple\'s tag (zh-Hans, uz-Cyrl, ckb, fil)', () => {
    const qa = read('web/ios/App/App/QuickActions.swift')
    for (const [c, t] of Object.entries(IOS_DIR)) expect(qa).toContain(`case "${c}": return "${t}"`)
    expect(qa).toContain('Bundle.main.path(forResource: lproj(l), ofType: "lproj")')
  })
  it('Siri\'s answers and the name widget\'s meaning: right to left for Persian, Pashto and Kurdish too', () => {
    expect(read('web/ios/App/App/SiriAnswers.swift')).toContain('["ar", "ur", "fa", "ps", "ku"].contains(lang)')
    expect(read('web/ios/App/MuslimWidgets/NameViews.swift')).toContain('MWFallback.rtlLangs.contains(m.lang)')
  })
})
