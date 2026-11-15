// The mushaf in two facing pages in landscape (add-on 0072-add174 #11): which screens spread, how the pages pair and
// turn, and what the reader may and may not carry (no new words: the spread's bookmarks and head line are named with
// the strings the reader already had). Pure modules and the source; the pages themselves in
// web/e2e/mushaf-spread-0072-add174.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { spreadFits, spreadOf, SPREAD_MIN_W } = await import('../../web/src/quran/mushaf/layout')
const hifz = await import('../../web/src/quran/mushaf/hifz-store')

// The reader's whole box (not the page box between the bars, so the bars never change one page into two): the screen
// in CSS px less the safe areas the app is laid inside (the side insets in landscape
// of the iPhones with a notch or the Dynamic Island, the home indicator's 21 px below).
const iphoneLandscape = (w: number, h: number, side: number) => ({ w: w - 2 * side, h: h - 21 })
const SCREENS: [string, { w: number; h: number }, boolean][] = [
  ['iPad mini, landscape', { w: 1133, h: 744 - 44 }, true],
  ['iPad 11-inch, landscape', { w: 1180, h: 820 - 44 }, true],
  ['iPad 12.9-inch, landscape', { w: 1366, h: 1024 - 44 }, true],
  ['iPhone 16 Pro Max, landscape', iphoneLandscape(956, 440, 62), true],
  ['iPhone 15 Pro Max, landscape', iphoneLandscape(932, 430, 59), true],
  ['iPhone 14 Plus, landscape', iphoneLandscape(926, 428, 47), true],
  ['Android 412 dp (Pixel 8), landscape', { w: 915 - 32, h: 412 }, true],
  ['e2e large phone 932×430', { w: 932, h: 430 }, true],
  ['iPhone 16 Pro, landscape', iphoneLandscape(874, 402, 62), false],
  ['iPhone 15, landscape', iphoneLandscape(852, 393, 59), false],
  ['iPhone 13 mini, landscape', iphoneLandscape(812, 375, 50), false],
  ['iPhone SE, landscape', { w: 667, h: 375 }, false],
  ['Android 360 dp, landscape', { w: 780 - 32, h: 360 }, false],
  ['iPad 11-inch, portrait', { w: 820, h: 1180 - 44 }, false],
  ['iPad 11-inch, half of a split view', { w: 590, h: 820 }, false],
  ['iPhone 15 Pro Max, portrait', { w: 430, h: 932 - 59 - 34 }, false],
]

describe('which screens show two pages (add174 #11): landscape, and the page box at least 780 px wide', () => {
  it('the threshold', () => expect(SPREAD_MIN_W).toBe(780))
  for (const [name, b, want] of SCREENS) it(`${name}: ${b.w}×${b.h} → ${want ? 'two pages' : 'one page'}`, () => expect(spreadFits(b.w, b.h)).toBe(want))
  it('never a portrait or square box, however wide', () => {
    expect(spreadFits(1200, 1200)).toBe(false)
    expect(spreadFits(1000, 1400)).toBe(false)
  })
})

describe('the spreads follow the printed mushaf: odd on the right, even on the left, turned two at a time', () => {
  it('every page lies on the spread of its odd page and the even page after it; 604 pages, 302 spreads', () => {
    const seen = new Set<string>()
    for (let p = 1; p <= 604; p++) {
      const [r, l] = spreadOf(p)
      expect(r % 2).toBe(1)
      expect(l).toBe(r + 1)
      expect([r, l]).toContain(p)
      seen.add(`${r}-${l}`)
    }
    expect(seen.size).toBe(302)
  })
  it('the next spread from either page of a spread is the same, and the previous too (the reader\'s next/prev)', () => {
    const next = (p: number) => Math.min(604, spreadOf(p)[0] + 2)
    const prev = (p: number) => Math.max(1, spreadOf(p)[0] - 2)
    for (let r = 1; r < 604; r += 2) {
      expect(spreadOf(next(r))).toEqual(spreadOf(next(r + 1)))
      expect(spreadOf(prev(r))).toEqual(spreadOf(prev(r + 1)))
    }
    expect(spreadOf(next(52))).toEqual([53, 54])
    expect(spreadOf(prev(52))).toEqual([49, 50])
    expect(spreadOf(next(604))).toEqual([603, 604])
    expect(spreadOf(prev(1))).toEqual([1, 2])
  })
})

describe('the reader on a spread (MushafReader.tsx)', () => {
  const src = read('web/src/quran/mushaf/MushafReader.tsx')
  it('spreads by spreadFits on its whole box less the safe areas (not the page box, which the bars shrink), never for the Indo-Pak print', () => {
    expect(src).toMatch(/const spread = !ip && spreadFits\(whole\.w, whole\.h\)/)
    expect(src).toMatch(/r\.clientWidth - px\(cs\.paddingLeft\) - px\(cs\.paddingRight\)/)
    expect(src).toMatch(/<div ref=\{root\} className=\{`mr /)
    // the pages' width and height still from the page box
    expect(src).toMatch(/const pageW = spread \? Math\.min\(Math\.floor\(size\.w \/ 2\), Math\.floor\(size\.h \* 0\.68\)\) : size\.w/)
  })
  it('from two pages to one, the page of the ayah recited, else the ayah selected (the follow re-runs on spread)', () => {
    expect(src).toMatch(/const at = reciting \?\? \(turned \? selected : null\)/)
    expect(src).toMatch(/\}, \[reciting\?\.sura, reciting\?\.aya, spread\]\)/)
  })
  it('no turn past the ends (no route rewrite at 1–2 or 603–604)', () => {
    expect(src).toMatch(/const turn = \(n: number\) => n >= 1 && n <= total && go\(n\)/)
    expect(src).toMatch(/const next = \(\) => turn\(spread \? lead \+ 2 : page \+ 1\)/)
    expect(src).toMatch(/const prev = \(\) => turn\(spread \? lead - 2 : page - 1\)/)
  })
  it('on a spread, the next and previous spreads are asked for ahead', () => {
    expect(src).toMatch(/spread \? \[lead \+ 2, lead \+ 3, lead - 2, lead - 1\] : \[page \+ 1, page - 1\]/)
  })
  it('the bookmarks keyed by their place, so the focus stays on a turn', () => {
    expect(src).toMatch(/<button key=\{i\} type="button" className="icon-btn plain mr-bm"/)
  })
  it('memorisation rates the pages shown: both of a spread', () => {
    expect(src).toMatch(/<HifzBar pages=\{ip \? \[pageOf\(\.\.\.firstOf\(page\)\)\] : pages\}/)
    expect(read('web/src/quran/mushaf/HifzViews.tsx')).toMatch(/ratePages\(pages, g\)/)
  })
  it('the right page leads: the title, «استمع», «المعلّم» and the repetition from its first ayah', () => {
    expect(src).toMatch(/const lead = pages\[0\]/)
    expect(src).toMatch(/const first = firstOf\(lead\)/)
  })
  it('the recitation and the ayah panel turn only when their ayah is on neither page', () => {
    expect(src.match(/if \(!pages\.includes\(p\)\) go\(p\)/g)?.length).toBe(2)
  })
  it('a bookmark for each page, laid right to left in any interface, named with the strings it had (no new words)', () => {
    expect(src).toMatch(/className="mr-bms" dir="rtl"/)
    expect(src).toMatch(/fmt\(on \? s\.unbookmarkPage : s\.bookmarkPage, \{ n: num\(p\) \}\)/)
  })
  it('the strings of the mushaf are those of before (#11 adds none)', () => {
    const strings = read('web/src/quran/mushaf/strings.ts')
    for (const k of ['pageN', 'bookmarkPage', 'unbookmarkPage', 'prevPage', 'nextPage']) expect(strings).toContain(`${k}:`)
    expect(strings).not.toMatch(/spread/i)
  })
  it('the spine on the left page\'s inner (right) edge', () => {
    expect(read('web/src/quran/mushaf/mushaf.css')).toContain('.mr-pages[data-spread] .mp + .mp { box-shadow: inset -1px 0 0 var(--mp-line); }')
  })
})

describe('memorisation on a spread (add174 #11): one answer rates both pages', () => {
  it('ratePages puts each page of the spread in the plan, each with its own card, the same date for the same answer', () => {
    localStorage.clear()
    hifz.reloadHifz()
    const now = new Date('2026-11-15T08:00:00Z')
    const dates = hifz.ratePages(spreadOf(50) as number[], hifz.GRADES[2], now)
    expect(dates).toHaveLength(2)
    expect(dates[0].getTime()).toBe(dates[1].getTime())
    expect(hifz.isInPlan(49)).toBe(true)
    expect(hifz.isInPlan(50)).toBe(true)
    expect(hifz.isInPlan(51)).toBe(false)
    // pages of another juz go to their own keys (49 and 50 are both in juz 3)
    expect(Object.keys(JSON.parse(localStorage.getItem('imuslim.hifz.j03.v1')!).cards).sort()).toEqual(['49', '50'])
  })
  it('a page given twice is rated once', () => {
    localStorage.clear()
    hifz.reloadHifz()
    expect(hifz.ratePages([7, 7], hifz.GRADES[0], new Date('2026-11-15T08:00:00Z'))).toHaveLength(1)
    expect(hifz.cardOf(7).reps).toBe(1)
  })
})
