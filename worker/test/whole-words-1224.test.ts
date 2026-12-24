// The words of the premium pages whole at the phone's larger text (web/src/v2/whole-words.ts; CLAUDE.md §8): its arithmetic,
// and its place in every premium frame. What it does on the screen: web/e2e/premium-words-1224.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { leastOf, linesOf, sizeFor } from '../../web/src/v2/whole-words'

const SRC = path.resolve(import.meta.dirname, '../../web/src')
const read = (p: string) => fs.readFileSync(path.join(SRC, p), 'utf8')
const box = (top: number, height = 40, width = 100) => ({ top, height, width })

describe('on how many lines a word stands', () => {
  it('one line in pieces (a mark drawn in another font, a little higher or taller) is one', () => {
    expect(linesOf([box(100), box(104, 34), box(96, 48)])).toBe(1)
  })
  it('two lines, however near, are two; an empty piece is none', () => {
    expect(linesOf([box(100), box(140)])).toBe(2)
    expect(linesOf([box(100), box(126)])).toBe(2)
    expect(linesOf([box(100), box(200, 40, 0)])).toBe(1)
    expect(linesOf([])).toBe(0)
  })
})

describe('the size a word needs', () => {
  it('as much smaller as its line is narrower than it, in quarters of a pixel, never as large as it was', () => {
    expect(sizeFor(30, 300, 200)).toBe(20)
    expect(sizeFor(30, 301, 200)).toBe(19.75)
    expect(sizeFor(30, 200, 200)).toBeLessThan(30)
    for (const wide of [201, 230, 277, 400]) expect((wide * sizeFor(30, wide, 200)) / 30, String(wide)).toBeLessThanOrEqual(200)
  })
  it('never under the text at the phone’s usual size, nor under 13; a smaller text keeps its own', () => {
    expect(leastOf(40, 2)).toBe(20)
    expect(leastOf(24, 2)).toBe(13)
    expect(leastOf(26, 1)).toBe(26)
    expect(leastOf(12, 2)).toBe(12)
  })
})

describe('every premium frame keeps its words whole', () => {
  it('the shared page, «اسأل» and the qibla, which have frames of their own', () => {
    for (const f of ['v2/polish/empty/PremiumPage.tsx', 'v2/polish/ask/AskPremium.tsx', 'v2/polish/qibla/QiblaPremium.tsx']) expect(read(f), f).toContain('useWholeWords(root)')
  })
  it('no premium page has a frame it does not know (.dt-screen with .pe outside these three)', () => {
    const own: string[] = []
    const walk = (dir: string) => {
      for (const f of fs.readdirSync(path.join(SRC, dir), { withFileTypes: true })) {
        const p = path.join(dir, f.name)
        if (f.isDirectory()) walk(p)
        else if (f.name.endsWith('.tsx') && /className=[^\n]*\bdt-screen pe\b/.test(read(p))) own.push(p)
      }
    }
    walk('.')
    expect(own.sort()).toEqual(['v2/polish/ask/AskPremium.tsx', 'v2/polish/empty/PremiumPage.tsx', 'v2/polish/qibla/QiblaPremium.tsx'])
  })
  it('at the usual text nothing is measured but the cartouche and the header’s bar', () => {
    expect(read('v2/whole-words.ts')).toContain('if (scale > 1.02) fit(root, scale, own, kinds)')
  })
})
