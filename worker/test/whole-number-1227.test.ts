// An ayah's number in the King Fahd Complex's ring, on a web view that turns a run of Arabic digits round before the font reads it
// (HarfBuzz before 3.3: Android 10's built-in web view drew 12 as «٢١» and 255 as two rings, 27 December 2026):
// web/src/quran/whole-number.ts, and every place that writes such a number.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

/** A canvas that knows the ring (one drawing, 77.88 wide at 100 px) and a face of separate digits; `faces`: those that have come. */
const HAFS = "'KFGQPC Hafs'"
let old: boolean
let faces: Set<string>
let heard: Array<() => void>
/** The faces measured in: a canvas asks for a face it is measured in, so none may stand here before it has come. */
let measured: string[]
/** The phone's own font size, which an old web view puts on a canvas outside the page and on every computed size. */
let phone: number
const attrs = new Map<string, string>()
const page = () => ({
  createElement: (tag: string) => {
    if (tag === 'span') return { style: { cssText: '' }, remove() {} }
    const c = { font: '', getContext: () => c, measureText: (t: string) => (measured.push(c.font), { width: width(c.font, t) * phone }) }
    return c
  },
  fonts: {
    check: (font: string) => [...faces].some((f) => font.includes(f)),
    addEventListener: (_: string, f: () => void) => void heard.push(f),
    removeEventListener: (_: string, f: () => void) => void (heard = heard.filter((x) => x !== f)),
  },
  documentElement: { setAttribute: (n: string, v: string) => void attrs.set(n, v), appendChild: () => {} },
})
function width(font: string, t: string): number {
  const digits = [...t].filter((c) => c >= '٠' && c <= '٩').length
  if ([...faces].some((f) => font.includes(f) && f.includes('Hafs'))) return 77.88 * (old && digits === 3 ? 2 : 1)
  if ([...faces].some((f) => font.includes(f) && f.includes('Amiri'))) return 127.9 + (old ? 58.5 * digits : 0)
  return 60 * t.length
}
let m: typeof import('../../web/src/quran/whole-number')
beforeEach(async () => {
  old = true
  phone = 1
  faces = new Set()
  heard = []
  measured = []
  attrs.clear()
  vi.stubGlobal('document', page())
  vi.stubGlobal('getComputedStyle', (e: { style: { cssText: string } }) => ({ fontSize: `${parseFloat(/font-size:([\d.]+)px/.exec(e.style.cssText)![1]) * phone}px` }))
  vi.resetModules()
  m = await import('../../web/src/quran/whole-number')
})
afterEach(() => void vi.unstubAllGlobals())

describe('a number of the Complex’s face', () => {
  it('is asked for as a run from right to left only where the engine cuts it', () => {
    faces.add(HAFS)
    expect(m.cutsNumbers(HAFS)).toBe(true)
    expect(m.wholeNumber('١٢', HAFS)).toBe('\u202E١٢\u202C')
  })
  it('stays as it is in a current engine', () => {
    old = false
    faces.add(HAFS)
    expect(m.cutsNumbers(HAFS)).toBe(false)
    expect(m.wholeNumber('١٢', HAFS)).toBe('١٢')
  })
  it('whatever the font size of the phone, which its old web view writes on the canvas too', () => {
    faces.add(HAFS).add("'Amiri Arabic'")
    for (const [i, size] of [0.85, 1.15, 1.3, 2].entries()) {
      phone = size
      // (a family of its own each time: what is known of one is kept)
      expect(m.cutsNumbers(`${HAFS}, a${i}`), `${size}`).toBe(true)
      expect(m.ringEmpty("'Amiri Arabic'", '۝١٧'), `${size}`).toBe(true)
      old = false
      expect(m.cutsNumbers(`${HAFS}, b${i}`), `${size}, a current engine`).toBe(false)
      expect(m.ringEmpty("'Amiri Arabic'", '۝١٧'), `${size}, a current engine`).toBe(false)
      old = true
    }
  })
  it('never before the face has come: in the letters that stand in for it that run would turn the number itself round', () => {
    expect(m.cutsNumbers(HAFS)).toBe(false)
    expect(m.wholeNumber('١٢', HAFS)).toBe('١٢')
    faces.add(HAFS)
    expect(m.cutsNumbers(HAFS)).toBe(true)
  })
  it('nor is a face asked for by the question: nothing is measured in it before it has come', () => {
    m.markNumbers(HAFS)
    m.cutsNumbers(HAFS)
    m.ringEmpty("'Amiri Arabic'", '۝١٧')
    expect(measured).toEqual([])
    // the first face alone is waited for: the others of a list stand in for it
    faces.add('"Cards Hafs"')
    expect(m.cutsNumbers('"Cards Hafs", "Amiri Arabic", serif')).toBe(true)
  })
  it('marks the page once the face comes, and listens no more; a current engine is never marked', () => {
    m.markNumbers(HAFS)
    expect([attrs.has('data-number-rtl'), heard.length]).toEqual([false, 1])
    faces.add(HAFS)
    heard[0]()
    expect([attrs.has('data-number-rtl'), heard.length]).toEqual([true, 0])
  })
  it('a page with no fonts of its own to tell of (a test, an old browser) is left alone', () => {
    vi.stubGlobal('document', { ...page(), fonts: undefined })
    expect(() => m.markNumbers(HAFS)).not.toThrow()
  })
  it('Amiri’s end of an ayah: an empty ring is told only in Amiri itself', () => {
    expect(m.ringEmpty("'Amiri Arabic'", '۝١٧')).toBe(false)
    faces.add("'Amiri Arabic'")
    expect(m.ringEmpty("'Amiri Arabic'", '۝١٧')).toBe(true)
    old = false
    expect(m.ringEmpty("'Amiri Arabic'", '۝١٧')).toBe(false)
  })
})

describe('every place that writes one', () => {
  it('the welcome’s end of the ayah, where the digits stand beside the ring: laid over it, in its middle on either side', () => {
    const tsx = read('web/src/v2/welcome/AyahCloud.tsx')
    expect(tsx).toMatch(/S_END_RING: CSSProperties = \{ \.\.\.S_END, position: 'relative' \}/)
    expect(tsx).toMatch(/S_END_OVER: CSSProperties = \{ position: 'absolute', top: 0, left: 0, right: 0, textAlign: 'center', lineHeight: 'normal' \}/)
    expect(tsx).toMatch(/<span className="wl-end" style=\{S_END_RING\}>\s*\{AYAH_END\[0\]\}\s*<span style=\{S_END_OVER\}>\s*<span style=\{S_END_IN\}>\{AYAH_END\.slice\(1\)\}/)
  })
  it('the reader’s marker in «حبر», where the digits in the ring are the font’s and never the app’s own «123»', () => {
    const css = read('web/src/theme/reader/read-ink.css')
    const rule = /(:root\[data-style='ink'\]:not\(\[data-ink-home\]\)\[data-number-rtl\][^{]*)\{([^}]*)\}/.exec(css)!
    expect(rule[2].replace(/\s+/g, ' ').trim()).toBe('direction: rtl; unicode-bidi: bidi-override;')
    const [reader, others] = rule[1].split(',\n')
    // the places of the rule that names the Complex's face, and no other
    const places = (s: string) => [.../:is\(([^)]*)\)/.exec(s)![1].split(',')].map((x) => x.trim())
    const face = /\n(:root[^\n{]*\.mkp \.mkp-n) \{\n {2}font-family: 'KFGQPC Hafs'/.exec(css)![1]
    expect([...places(reader), ...places(others)].sort()).toEqual(places(face).sort())
    // «123» is written in the app's letters in these four, and there alone
    const latn = /\n(:root[^\n{]*\[data-quran-latn\][^\n{]*\.mkp \.mkp-n) \{/.exec(css)![1]
    expect(places(reader).sort()).toEqual(places(latn).sort())
    expect(reader).toContain(':not([data-quran-latn])')
    expect(read('web/src/theme/ink-styles.ts')).toContain(`markNumbers("${HAFS}")`)
  })
  it('the IndoPak print, the cards and the share image; and no other text is given the Complex’s number', () => {
    const ip = read('web/src/quran/mushaf/IndopakPage.tsx')
    expect(ip).toMatch(/x\[3\] \? wholeNumber\(x\[0\], IP_FACE\) : x\[0\]/)
    expect(ip).toMatch(/className=\{`mw-end\$\{cls\}`\} style=\{endFont\}/)
    expect(read('web/src/v2/cards/draw.ts')).toContain('const ayahEnd = (num: string) => ` ${wholeNumber(num, HAFS)}`')
    expect(read('web/src/v2/reading/share-image.ts')).toContain('`${text.trim()} ${wholeNumber(num, HAFS)}`')
    // the number stays on the line of the last word with its marks on
    for (const f of ['web/src/v2/cards/draw.ts', 'web/src/v2/reading/share-image.ts']) {
      const clings = new RegExp(/const CLINGS = \/(.*)\/\n/.exec(read(f))![1])
      for (const w of ['١٢', '\u202E١٢\u202C', 'ۖ']) expect(clings.test(w), `${f} ${w}`).toBe(true)
      expect(clings.test('قُلْ'), f).toBe(false)
    }
  })
})
