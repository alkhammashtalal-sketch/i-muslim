// The bundles of widgets (iPhone and watch): «if #available» inside a WidgetBundle's body only from iOS 16.1 and watchOS 9.1. Under
// them SwiftUI's builder takes its old buildLimitedAvailability, whose body is fatalError("Unavailable") and is compiled into the app
// (SwiftUI.swiftinterface): the extension ends as its bundle is read, and no widget of the app is left on the phone, whatever its iOS.
// One line of 24 December 2026 had it (IftarWidget, iOS 16.0); seen in the build of Xcode 27, 26 December, before any build went out.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const APP = path.resolve(import.meta.dirname, '../../web/ios/App')
const swift = (dir: string) =>
  fs
    .readdirSync(path.join(APP, dir), { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.swift'))
    .map((f) => ({ file: `${dir}/${f}`, text: fs.readFileSync(path.join(APP, dir, f), 'utf8').replace(/\/\/[^\n]*/g, '') }))

/** Each «struct X: WidgetBundle { … }», brace to brace. */
const bundles = (text: string) =>
  [...text.matchAll(/struct (\w+)\s*:\s*WidgetBundle\s*\{/g)].map((m) => {
    let depth = 0
    let i = m.index + m[0].length - 1
    const from = i
    do {
      if (text[i] === '{') depth++
      if (text[i] === '}') depth--
      i++
    } while (depth > 0 && i < text.length)
    return { name: m[1], body: text.slice(from, i) }
  })
const atLeast = (v: string, least: [number, number]) => {
  const [a, b = 0] = v.split('.').map(Number)
  return a > least[0] || (a === least[0] && b >= least[1])
}

describe('a bundle of widgets never asks for a system before «if #available» was given to bundles', () => {
  for (const [dir, system, least, count] of [
    ['MuslimWidgets', 'iOS', [16, 1], 6],
    ['MuslimWatchWidgets', 'watchOS', [9, 1], 1],
  ] as const)
    it(`${dir}: ${system} ${least.join('.')} at the least`, () => {
      const all = swift(dir).flatMap(({ file, text }) => bundles(text).map((b) => ({ ...b, file })))
      expect(all.length, all.map((b) => b.name).join(' ')).toBeGreaterThanOrEqual(count)
      for (const b of all)
        for (const m of b.body.matchAll(/#available\(([^)]*)\)/g)) {
          const v = new RegExp(`${system} ([\\d.]+)`).exec(m[1])?.[1]
          expect(v, `${b.file} ${b.name}: ${m[0]}`).toBeTruthy()
          expect(atLeast(v!, [...least] as [number, number]), `${b.file} ${b.name}: ${m[0]}`).toBe(true)
        }
    })
  it('«الإفطار» of the Lock Screen is still there', () => {
    const more = bundles(swift('MuslimWidgets').find((f) => f.file.endsWith('MoreWidgets.swift'))!.text).find((b) => b.name === 'MuslimMoreWidgets')!
    expect(more.body).toMatch(/if #available\(iOS 16\.1, \*\) \{ IftarWidget\(\) \}/)
  })
})
