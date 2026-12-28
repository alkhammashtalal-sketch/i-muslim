// The ornament bands on the iPad from the screen's edge to its edge, the content in the column (Talal's decision 4,
// 26 November 23:03: «شريط الزخرفة في الآيباد من حافة الشاشة للحافة والمحتوى في العمود»). The gaps beside the column
// (components/bleed.ts; beside the side panel, the gap to its inner edge: the coordinator's follow-up, 27 November), the
// CSS that takes the home's scroll and each band out to them, and the phone untouched (every rule under
// :root[data-bleed], set only where the column is narrower than the screen). The sheets keep their form (add252). The
// page test is web/e2e/bands-0072-add254.spec.ts (the iPad widths).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { bleedOf, watchBleed } from '../../web/src/components/bleed'
import { BAND_FILE, bandHeight } from '../../web/src/components/band-fit'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('the gaps beside the column', () => {
  it('none on a phone, where the column is the screen', () => {
    for (const w of [320, 375, 390, 430, 440, 480]) expect(bleedOf(0, w, w), `${w}`).toBeNull()
    expect(bleedOf(0.3, 389.8, 390)).toBeNull()
  })
  it('the iPad upright: the column centred, out to both screen edges', () => {
    expect(bleedOf(170, 650, 820)).toEqual({ l: 170, r: 170 })
    expect(bleedOf(144, 624, 768)).toEqual({ l: 144, r: 144 })
  })
  it('beside the side panel: out to the screen edge on the content side, to the panel inner edge on its side', () => {
    // Arabic at 1024: the column at 84–564, the panel at 620–940 on its right
    expect(bleedOf(84, 564, 1024, { left: 620, right: 940 })).toEqual({ l: 84, r: 56 })
    // English: the panel on the left
    expect(bleedOf(460, 940, 1024, { left: 84, right: 404 })).toEqual({ l: 56, r: 84 })
    // a hidden panel (no box) changes nothing
    expect(bleedOf(84, 564, 1024, { left: 0, right: 0 })).toEqual({ l: 84, r: 460 })
  })
  it('watchBleed reads the shell side panel when it shows', () => {
    const ts = read('web/src/components/bleed.ts')
    expect(ts).toMatch(/querySelector<HTMLElement>\(':scope > \.aside'\)/)
    expect(ts).toMatch(/getComputedStyle\(aside\)\.display !== 'none'/)
  })
})

// A page that behaves as the browser's does (run 52353467852): the home goes out by the gaps kept on the root, so where they are more than the
// screen has, the page is wider than the screen; a right-to-left one keeps its right edge, and every box on it stands further right by as much.
describe('a wide window made narrow: a phone folded, a tablet turned (28 December)', () => {
  afterEach(() => vi.unstubAllGlobals())
  const page = (rtl: boolean) => {
    let [w, resize] = [0, () => {}]
    const kept = new Map<string, string>()
    const px = (k: string) => parseFloat(kept.get(k) ?? '0')
    const panel = () => (w >= 1000 ? { width: 320, gap: 56 } : null)
    const at = () => {
      const p = panel()
      const col = Math.min(480, w)
      const all = col + (p ? p.width + p.gap : 0)
      const start = (w - all) / 2
      // the column first in the line of writing: on the right in Arabic, the panel after it
      const left = rtl || !p ? w - start - col : start
      const over = Math.max(0, px('--bleed-l') - left)
      const aside = p ? (rtl ? left - p.gap - p.width : left + col + p.gap) : 0
      return { shift: rtl ? over : 0, left, col, aside, p }
    }
    const box = (left: number, width: number) => ({ left, right: left + width, width })
    const attrs = new Set<string>()
    const root = {
      get clientWidth() { return w },
      clientHeight: 800,
      getBoundingClientRect: () => box(at().shift, w),
      hasAttribute: (a: string) => attrs.has(a), setAttribute: (a: string) => void attrs.add(a), removeAttribute: (a: string) => void attrs.delete(a), toggleAttribute: () => {},
      style: { setProperty: (k: string, v: string) => void kept.set(k, v), removeProperty: (k: string) => void kept.delete(k) },
    }
    const aside = { getBoundingClientRect: () => { const a = at(); return a.p ? box(a.aside + a.shift, a.p.width) : box(0, 0) } }
    const col = { getBoundingClientRect: () => { const a = at(); return box(a.left + a.shift, a.col) }, parentElement: { querySelector: () => aside } }
    vi.stubGlobal('document', { documentElement: root })
    vi.stubGlobal('navigator', { userAgent: 'Android' })
    vi.stubGlobal('getComputedStyle', () => ({ display: at().p ? 'block' : 'none' }))
    vi.stubGlobal('window', { addEventListener: (_: string, f: () => void) => (resize = f), removeEventListener: () => {}, dispatchEvent: () => true })
    vi.stubGlobal('ResizeObserver', undefined)
    return {
      open: (to: number) => { w = to; watchBleed(col as unknown as HTMLElement) },
      to: (to: number) => { w = to; resize(); resize() },
      gaps: () => (attrs.has('data-bleed') ? [px('--bleed-l'), px('--bleed-r')] : null),
    }
  }
  for (const rtl of [true, false])
    it(`${rtl ? 'Arabic' : 'English'}: the gaps are the new screen's, none on a phone`, () => {
      for (const [wide, narrow, now] of [[673, 360, null], [768, 412, null], [844, 390, null], [1280, 800, [160, 160]], [1024, 768, [144, 144]], [800, 673, [96, 96]]] as const) {
        const p = page(rtl)
        p.open(wide)
        expect(p.gaps(), `${wide}`).not.toBeNull()
        p.to(narrow)
        expect(p.gaps(), `${wide} to ${narrow}`).toEqual(now)
        p.to(wide)
        p.to(narrow)
        expect(p.gaps(), `${wide} to ${narrow}, again`).toEqual(now)
      }
    })
})

describe('a band across the iPad screen ends on whole motifs', () => {
  it('a whole number of half tiles across its width, near the phone height', () => {
    for (const w of [768, 820, 620, 704, 1024, 1180, 1366])
      for (const base of [16, 20, 22, 22 * (480 / 430)]) {
        const h = bandHeight(w, base)
        const n = w / ((h * BAND_FILE.w) / BAND_FILE.h / 2)
        expect(Math.abs(n - Math.round(n)), `${w} ${base}`).toBeLessThan(1e-9)
        expect(Math.abs(h - base) / base, `${w} ${base}`).toBeLessThanOrEqual(0.5 / Math.round(n) + 1e-9)
      }
  })
})

describe('the CSS: only where the page bleeds', () => {
  const app = read('web/src/styles/app.css')
  const mihrab = read('web/src/v2/home/mihrab/mihrab.css')
  const sky = read('web/src/v2/home/sky/full/sky-full.css')
  it('the home scroll reaches out by the gaps and keeps its content box', () => {
    expect(app).toMatch(
      /:root\[data-bleed\] \.scroll\.is-home \{\s*margin-left: calc\(-1 \* var\(--bleed-l, 0px\)\);\s*margin-right: calc\(-1 \* var\(--bleed-r, 0px\)\);\s*padding-left: calc\(10px \+ var\(--bleed-l, 0px\)\);\s*padding-right: calc\(10px \+ var\(--bleed-r, 0px\)\);/,
    )
  })
  it('the sheets keep their form: no rule of this change on them (add252)', () => {
    expect(app).not.toMatch(/data-bleed\][^{]*dialog\.sheet/)
    expect(app).not.toMatch(/--sheet-in/)
  })
  it('the bands of the add255 looks and «السماء» go out with it; the Kaaba on the column', () => {
    expect(mihrab).toMatch(/:root\[data-bleed\] \.scroll\.is-home \.mh-bandrow,\s*:root\[data-bleed\] \.scroll\.is-home \.mh-orn-band \{/)
    expect(mihrab).toMatch(/:root\[data-bleed\] \.scroll\.is-home \.mh-medal-at \{\s*left: calc\(50% \+ \(var\(--bleed-l, 0px\) - var\(--bleed-r, 0px\)\) \/ 2\);/)
    expect(sky).toMatch(/:root\[data-bleed\]\[data-look='sky'\] \.scroll\.is-home \.sc-shortcuts\.is-ringed \.sc-head::before/)
    expect(sky).toMatch(/:root\[data-bleed\] \.scroll > \.sf-back,/)
  })
  it('every new rule is under data-bleed (the phone unchanged)', () => {
    for (const css of [app, mihrab, sky])
      for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
        if (/--bleed-[lr]|--band-base/.test(m[2])) for (const sel of m[1].split(',')) expect(sel.trim()).toMatch(/^:root\[data-bleed\]/)
  })
})
