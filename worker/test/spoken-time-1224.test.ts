// The time left in words, by the app's Swift (DELIVERY-1.4 1.24, U4: «h/min» in Kurdish): SpokenTime in
// web/ios/App/Shared/PrayerPlan.swift, compiled here on the Mac as it is and asked in the 32 languages. Siri's answer,
// the sun path widget's label and the watch's all say it from there. The web's own is minutesText (suhoor-148.test.ts).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { INTERFACE_LANGS, langEntry } from '../../shared/langs'
import { DIGITS } from '../../web/src/i18n/digits'

const ROOT = path.resolve(__dirname, '../..')
const IOS = path.join(ROOT, 'web/ios/App')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const canSwift = process.platform === 'darwin' && (() => { try { execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'pipe' }); return true } catch { return false } })()

const MAIN = `import Foundation
// spoken <minutes> <lang/numbers[/after]…>
let a = CommandLine.arguments
for x in a.dropFirst(2) {
    let p = x.split(separator: "/").map(String.init)
    let w = SpokenTime.words(minutes: Int(a[1])!, lang: p[0], numbers: p.count > 1 ? p[1] : nil)
    print(p.count > 2 ? SpokenTime.afterWord(w, lang: p[0]) : w)
}
`

describe('the time left in words (SpokenTime)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spoken-1224-'))
  const bin = path.join(dir, 'spoken')
  beforeAll(() => {
    if (!canSwift) return
    fs.writeFileSync(path.join(dir, 'main.swift'), MAIN)
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(IOS, 'Shared/PrayerPlan.swift'), path.join(dir, 'main.swift')], { stdio: 'pipe' })
  }, 240_000)
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))
  const say = (minutes: number, ...langs: string[]) => execFileSync(bin, [String(minutes), ...langs], { encoding: 'utf8' }).trim().split('\n')

  it('Kurdish’s and Pashto’s words are the ones the app writes (their packs)', () => {
    const swift = read('web/ios/App/Shared/PrayerPlan.swift')
    for (const l of ['ku', 'ps']) {
      const t = JSON.parse(read(`web/src/i18n/packs/${l}.json`))['web/src/v2/daily/strings-today.ts#TODAY']
      const [, hour, minute] = swift.match(new RegExp(`"${l}": \\(hour: "([^"]+)", minute: "([^"]+)"`))!
      expect(`{n} ${hour}`, l).toBe(t['hours.other'])
      expect(`{n} ${minute}`, l).toBe(t['minutes.other'])
    }
  })

  it.runIf(canSwift)('each of the 32 languages: its own words, digits and script, never «h» or «min»', () => {
    expect(INTERFACE_LANGS.length).toBe(32)
    for (const m of [1, 5, 60, 61, 120, 165, 600]) {
      const said = say(m, ...INTERFACE_LANGS.map((l) => `${l}/${langEntry(l)!.numbering}`))
      INTERFACE_LANGS.forEach((l, i) => {
        const at = `${l} ${m}: ${said[i]}`
        expect(said[i].replace(/[\p{Nd}\s]/gu, '').length, at).toBeGreaterThan(0)
        expect(said[i], at).not.toMatch(/(^|[^\p{L}])(h|hrs?|mins?)([^\p{L}]|$)/u)
        if (langEntry(l)!.dir === 'rtl' || l === 'uz') expect(said[i], at).not.toMatch(/[A-Za-z]/)
        for (const d of said[i].match(/\p{Nd}/gu) ?? []) expect(DIGITS[langEntry(l)!.numbering as keyof typeof DIGITS], at).toContain(d)
      })
    }
  })

  it.runIf(canSwift)('the two the system has no words for, and the ones it has stay as they were', () => {
    expect(say(165, 'ku/arab')).toEqual(['٢ کاتژمێر و ٤٥ خولەک'])
    expect(say(45, 'ku/arab')).toEqual(['٤٥ خولەک'])
    expect(say(165, 'ps/arabext')).toEqual(['۲ ساعته او ۴۵ دقیقې'])
    expect(say(165, 'ar/arab', 'en/latn')).toEqual(['ساعتان و٤٥ دقيقة', '2 hours, 45 minutes'])
  })

  it.runIf(canSwift)('after «بعد» the Arabic dual is in the genitive; other words and languages stay', () => {
    expect(say(165, 'ar/arab/after', 'en/latn/after')).toEqual(['ساعتين و٤٥ دقيقة', '2 hours, 45 minutes'])
    expect(say(122, 'ar/arab/after')).toEqual(['ساعتين ودقيقتين'])
    expect(say(60, 'ar/arab/after')).toEqual(say(60, 'ar/arab'))
  })

  it('Siri, the widget and the watch all say it from here', () => {
    for (const f of ['App/SiriAnswers.swift', 'MuslimWidgets/SunPath.swift', 'MuslimWatchWidgets/WatchSun.swift']) {
      const s = read(`web/ios/App/${f}`)
      expect(s, f).toContain('SpokenTime.words(')
      // each sets it inside the app's «بعد {t}»
      expect(s, f).toContain('SpokenTime.afterWord(')
      expect(s, f).not.toContain('ساعتين")')
      expect(s.replace(/\/\/.*$/gm, ''), f).not.toContain('DateComponentsFormatter')
    }
  })
})
