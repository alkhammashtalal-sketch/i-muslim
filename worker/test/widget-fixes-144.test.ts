// Build 44's widget fixes (relay/w1/topics/widget-manuscript.md (و), widget134's open notes on build 43; NOW.md agent A
// item 4). SunPath.swift is compiled here on the Mac and asked directly; the views are read from their source, and drawn
// before and after on the simulator (web/scripts/widget144-render.sh; relay/w1/0072-review-queue/widget-144/).
//   1. The night cells against the countdown: after Isha the cells showed today's Fajr (Riyadh, 20 Nov: ٤:٥١) while the
//      countdown ran to the next day's (٤:٥٢). From Isha on, the cells are the next day's five.
//   2. The small sky widget's third line (the prayer's line, f81885421) lay over the sun at its height.
//   3. VoiceOver read the live countdown in Latin digits: the label is now written in the app's language and digits.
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

const MAIN = `import Foundation
let a = CommandLine.arguments
switch a[1] {
case "cells":
    // cells <isha> <today: five,…> <next: five,… or -> <now>…
    let isha = Double(a[2])!
    let today = a[3].split(separator: ",").map { Double($0)! }
    let next: [Double]? = a[4] == "-" ? nil : a[4].split(separator: ",").map { Double($0)! }
    for n in a[5...] {
        print(SunPath.cells(today: today, next: next, todayIsha: isha, now: Double(n)!).map { String(Int($0)) }.joined(separator: ","))
    }
case "spoken":
    // spoken <seconds> <digits> <after> <lang>…
    for l in a[5...] { print(SunPath.spokenLeft(seconds: Double(a[2])!, lang: String(l), digits: a[3], after: a[4])) }
default:
    exit(2)
}
`

// Riyadh on 20 and 21 November 2026, the renders' file (widget-sunpath-0072-add255.test.ts SUNPATH_SAMPLES)
const H = 3_600_000
const at = (d: string, hm: string) => new Date(`2026-11-${d}T${hm}:00+03:00`).getTime()
const DAY20 = ['04:51', '11:39', '14:43', '17:05', '18:35'].map((t) => at('20', t))
const DAY21 = ['04:52', '11:39', '14:43', '17:04', '18:34'].map((t) => at('21', t))
const DAY22 = ['04:53', '11:40', '14:43', '17:04', '18:34'].map((t) => at('22', t))

/** The app's digits for a language (widget-data.ts digitsOf, by shared/langs.ts `numbering`). */
const DIGITS: Record<string, string> = { latn: '0123456789', arab: '٠١٢٣٤٥٦٧٨٩', arabext: '۰۱۲۳۴۵۶۷۸۹', beng: '০১২৩৪৫৬৭৮৯', deva: '०१२३४५६७८९' }
const ANY_DIGIT = /\p{Nd}/gu

describe('build 44 widget fixes, SunPath.swift compiled on the Mac', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-144-'))
  const bin = path.join(dir, 'w144')
  beforeAll(() => {
    if (!canSwift) return
    fs.copyFileSync(path.join(ROOT, W, 'SunPath.swift'), path.join(dir, 'SunPath.swift'))
    fs.writeFileSync(path.join(dir, 'main.swift'), MAIN)
    execFileSync('xcrun', ['swiftc', '-O', '-o', bin, path.join(dir, 'main.swift'), path.join(dir, 'SunPath.swift')], { stdio: 'pipe' })
  }, 240_000)
  const cells = (isha: number, today: number[], next: number[] | null, nows: number[]) =>
    execFileSync(bin, ['cells', String(isha), today.join(','), next ? next.join(',') : '-', ...nows.map(String)], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .map((l) => l.split(',').map(Number))

  it.runIf(canSwift)('1. at 21:00 on the 20th the cells are the 21st’s, the Fajr cell the very Fajr the countdown runs to', () => {
    const [c] = cells(DAY20[4], DAY20, DAY21, [at('20', '21:00')])
    expect(c).toEqual(DAY21)
    // build 43 showed today's: ٤:٥١ against the countdown's ٤:٥٢
    expect(DAY20[0]).not.toBe(DAY21[0])
  })

  it.runIf(canSwift)('1. every five minutes of the day: the highlighted cell holds the countdown’s own time', () => {
    const PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
    const all = [...DAY20, ...DAY21, ...DAY22]
    const nows: number[] = []
    for (let t = at('20', '00:00'); t < at('21', '00:00'); t += 5 * 60_000) nows.push(t)
    const out = cells(DAY20[4], DAY20, DAY21, nows)
    nows.forEach((now, i) => {
      const next = Math.min(...all.filter((p) => p > now)) // WidgetData.nextPrayer
      const key = PR.findIndex((_, k) => now < DAY20[k]) // SunPath.next: after Isha, Fajr
      const cell = out[i][key < 0 ? 0 : key]
      expect(cell, new Date(now).toISOString()).toBe(next)
    })
  })

  it.runIf(canSwift)('1. before Isha today’s cells stay (Maghrib, the day), and without the next day’s times too', () => {
    const [day, maghrib, late] = cells(DAY20[4], DAY20, DAY21, [at('20', '13:00'), at('20', '17:30'), at('20', '23:59')])
    expect(day).toEqual(DAY20)
    expect(maghrib).toEqual(DAY20)
    expect(late).toEqual(DAY21)
    expect(cells(DAY20[4], DAY20, null, [at('20', '21:00')])[0]).toEqual(DAY20)
  })

  const spoken = (secs: number, digits: string, after: string, langs: readonly string[]) =>
    execFileSync(bin, ['spoken', String(secs), digits, after, ...langs], { encoding: 'utf8' }).trim().split('\n')

  it.runIf(canSwift)('3. the countdown’s label: Arabic words and Arabic-Indic digits, never Latin ones', () => {
    const [ar] = spoken(1 * 3600 + 49 * 60 + 38, DIGITS.arab, 'بعد {t}', ['ar'])
    expect(ar.startsWith('بعد ')).toBe(true)
    expect(ar).toMatch(/ساعة/)
    expect(ar).toContain('٥٠') // 1:49:38 rounded up: an hour and fifty minutes
    expect(ar).not.toMatch(/[0-9]/)
    const [en] = spoken(1 * 3600 + 49 * 60 + 38, DIGITS.latn, 'in {t}', ['en'])
    expect(en).toBe('in 1 hour, 50 minutes')
    const [short] = spoken(20, DIGITS.arab, '{t}', ['ar'])
    expect(short).not.toMatch(/[0-9]/)
    expect(short).toMatch(/دقيقة/)
  })

  it.runIf(canSwift)('3. in each of the 32 languages the label’s digits are the language’s own, and it has words', () => {
    expect(INTERFACE_LANGS.length).toBe(32)
    for (const lang of INTERFACE_LANGS) {
      const digits = DIGITS[langEntry(lang)!.numbering as string]
      const [s] = spoken(2 * 3600 + 5 * 60, digits, '{t}', [lang])
      const ds = s.match(ANY_DIGIT) ?? []
      expect(ds.length, `${lang}: ${s}`).toBeGreaterThan(0)
      for (const d of ds) expect(digits, `${lang}: ${s}`).toContain(d)
      expect(s.replace(ANY_DIGIT, '').trim().length, `${lang}: ${s}`).toBeGreaterThan(2)
    }
  })
})

describe('build 44 widget fixes in the views', () => {
  const views = read(`${W}/SunPathViews.swift`)
  it('1. SunDay takes its five cells through SunPath.cells, the next day’s from the app’s own days', () => {
    expect(views).toContain('let five = SunPath.cells(today: [f, d, a, m, i], next: tomorrow, todayIsha: i.at, now: date.ms)')
    expect(views).toContain('data.day(at: Date(ms: day.end + 1))')
    // the manuscript looks read the same cells
    expect(read(`${W}/ManuscriptSun.swift`)).toContain('clocks: d.five.map { SunDay.clock($0.text) }')
  })
  it('3. both countdowns carry the written label; the live timer itself unchanged', () => {
    expect(views).toContain('.accessibilityLabel(Text(verbatim: spoken(d, now: now, after: d.data.labels.after)))')
    expect(views).toContain('bare(d, now: now, live: live).accessibilityLabel(Text(verbatim: spoken(d, now: now)))')
    expect(views).toContain('Text(timerInterval: min(now, d.next.at)...d.next.at, countsDown: true)')
  })
})
