// Item ink-webkit-140 (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43): the shared ink measure (web/src/v2/ink-centre.ts)
// under WebKit, the iPhone's engine. WebKit's canvas actualBoundingBox* leaves out the marks the font's GPOS table places
// (relay/w1/0072-review-queue/welcome/ink-fix/report.md: «الحديث كاملًا» 11.25 px up against 16.75 drawn), so the tool
// reads the letters as drawn, and keeps the canvas's own measure where the two agree (Chrome as it was). The pixels are
// e2e/ink-webkit-140.spec.ts's, in Chrome and WebKit; here: the choice between the two, and that every measure of text
// in the shared tools goes through it, cached, and nothing of it before the first screen.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { pickLetters, type Letters } from '../../web/src/v2/ink-centre'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

describe('ink-webkit-140: the letters as drawn where the measure leaves them out', () => {
  it('WebKit: «الحديث كاملًا» measured 11.25 px up and drawn 16.75: the drawn reach is taken', () => {
    const metric: Letters = { ascent: 11.25, descent: 4.1, left: 0.2, right: 96.4 }
    const seen: Letters = { ascent: 16.75, descent: 4.25, left: 0.25, right: 96.5 }
    const k = pickLetters(metric, seen)
    expect(k.ascent).toBe(16.75)
    // the sides within half a pixel: the measure kept
    expect(k.descent).toBe(4.1)
    expect(k.left).toBe(0.2)
    expect(k.right).toBe(96.4)
  })

  it('Chrome: the measure and the drawn letters agree within half a pixel, so the measure is kept as it was', () => {
    const metric: Letters = { ascent: 16.66, descent: 4.18, left: -0.1, right: 96.42 }
    const seen: Letters = { ascent: 16.75, descent: 4.25, left: 0, right: 96.5 }
    expect(pickLetters(metric, seen)).toEqual(metric)
  })

  it('a mark under the line left out too (a kasra, the dots of پ): the drawn reach down is taken', () => {
    const k = pickLetters({ ascent: 10, descent: 2, left: 0, right: 40 }, { ascent: 10.2, descent: 5.5, left: 0, right: 40 })
    expect(k.descent).toBe(5.5)
    expect(k.ascent).toBe(10)
  })

  it('nothing drawn (a font not in yet, a space): the measure as it is', () => {
    const metric: Letters = { ascent: 9, descent: 3, left: 0, right: 20 }
    expect(pickLetters(metric, null)).toEqual(metric)
  })
})

describe('ink-webkit-140: every text measure of the shared tools goes through the drawn letters', () => {
  const centre = read('web/src/v2/ink-centre.ts')
  const nudge = read('web/src/v2/ink-nudge.ts')

  it('textInk and an input’s value (ink-nudge inputInk) use lettersOf, not the canvas’s ascent alone', () => {
    const body = (src: string, name: string) => src.slice(src.indexOf(`function ${name}(`), src.indexOf('\n}\n', src.indexOf(`function ${name}(`)))
    for (const [src, fn] of [
      [centre, 'textInk'],
      [nudge, 'inputInk'],
    ] as const) {
      const b = body(src, fn)
      expect(b).toContain('lettersOf(')
      expect(b).not.toMatch(/base [-+] m\.actualBoundingBox(Ascent|Descent)/)
    }
  })

  it('drawn on a canvas out of the page, read back at four times the size, cached per font, direction and words; the cache dropped when a face comes', () => {
    expect(centre).toContain("getContext('2d', { willReadFrequently: true })")
    expect(centre).toContain('const SCALE = 4')
    expect(centre).toContain('const ALPHA = 40')
    expect(centre).toContain('const key = `${font}\\u0001${dir}\\u0001${words}`')
    expect(centre).toMatch(/document\.fonts\?\.addEventListener\?\.\('loadingdone', \(\) => \{\s*drawn\.clear\(\)\s*holds\.clear\(\)/)
    // only kept once the fonts are in (a fallback face's letters are not the page's)
    expect(centre).toContain("if (document.fonts?.status === 'loaded')")
    // bounded
    expect(centre).toMatch(/if \(drawn\.size >= DRAWN_MAX\) drawn\.clear\(\)/)
  })

  it('a wrapped label: each line its own words, its own box (a line drawn as several rects joined), the spaces at its ends left out', () => {
    expect(centre).toContain('export function linesOf(node: Text, ends = false): { rect: LineBox; words: string; tight: LineBox; middle?: boolean }[]')
    expect(centre).toContain('const k = lines.findIndex((l) => m >= l.top && m <= l.bottom)')
    expect(centre).toMatch(/while \(a < b && \/\\s\/\.test\(text\[a\]\)\) a\+\+/)
    // the letters' own sides on every line, from the left of that line's words, in the size they are drawn at (scaleOf)
    expect(centre).toContain('left: same ? t.left - k.left * s : t.left, right: same ? t.left + k.right * s : t.right')
  })

  it('cheap: a font whose canvas measure holds the marks (Chrome) is probed once and never drawn; a wrapped text draws only its first and last lines; its lines found by halving', () => {
    const body = centre.slice(centre.indexOf('export function lettersOf('), centre.indexOf('\n}\n', centre.indexOf('export function lettersOf(')))
    expect(body).toContain('if ((!edge && !MARKS.test(words)) || measureHolds(font, size)) return metric')
    // a right-to-left word whose side the engine gives as the advance's own edge is read as drawn too (WebKit: an Urdu chip stood 1.9 px
    // to one side at 135 %; the Mac, 25 December 2026)
    expect(body).toContain("const edge = dir === 'rtl' && (metric.left === 0 || Math.abs(metric.right - m.width) < 0.01)")
    expect(centre).toContain('const MARKS = /\\p{M}/u')
    expect(centre).toContain("const PROBE = 'كاملًا بِ'")
    expect(centre).toContain('for (const { rect: r, words, tight: t, middle } of linesOf(node, true)) {')
    expect(centre).toContain('if (ends && last > 1) {')
    expect(centre).toContain('const m = (lo + hi) >> 1')
  })

  it('no measure before the fonts are in: the three watches start from afterFonts', () => {
    expect(centre).toContain("if (!f || f.status === 'loaded') run()")
    for (const f of ['web/src/v2/ink-centre.ts', 'web/src/v2/ink-nudge.ts', 'web/src/v2/ink-room.ts']) {
      const src = read(f)
      expect(src).toMatch(/afterFonts\(\(\) => \{\s*ready = true\s*soon\(\)\s*\}\)/)
      expect(src).not.toMatch(/\n\s*soon\(\)\n\s*(let alive|void document\.fonts)/)
    }
  })

  it('nothing of it before the first screen: no import of the tools from the app’s entry or the first screen', () => {
    for (const f of ['web/src/main.tsx', 'web/src/v2/welcome/Welcome.tsx']) {
      const src = read(f)
      expect(src).not.toMatch(/from ['"][./]*v2\/ink-centre['"]|from ['"]\.\.\/ink-centre['"]|from ['"]\.\/ink-centre['"]/)
    }
  })
})
