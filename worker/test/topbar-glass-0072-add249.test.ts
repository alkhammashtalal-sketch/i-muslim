// The glass top bar, add-on 0072-add249 (Talal on build 31, the Names sharh scrolled: «شوف كلمة مسلم فوق كيف مقصوصة …
// المستطيل ذا اصلا مسبب لي ازمة … خليه … قزاز»): one translucent, frosted bar with a gold hairline on every page but the
// home sky at rest; lapis ink on ivory (ivory on lapis at night), AA everywhere; buttons 44 px or more; a solid ivory at
// 92 % where backdrop-filter is missing; «مسلم» never cut by the bar's foot.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const SHELL = read('web/src/styles/v2-shell.css')
const SKY = read('web/src/v2/home/sky/full/sky-full.css')

/** The body of the first rule whose selector list is exactly `sel` (no comment inside it). */
const rule = (css: string, sel: string) => {
  const at = css.startsWith(`${sel} {`) ? 0 : css.indexOf(`\n${sel} {`)
  expect(at, sel).toBeGreaterThanOrEqual(0)
  return css.slice(at, css.indexOf('}', at))
}
/** The value of a custom property in a block of CSS. */
const prop = (block: string, name: string) => {
  const m = block.match(new RegExp(`${name}:\\s*([^;]+);`))
  expect(m, name).not.toBeNull()
  return m![1].trim()
}
type RGB = [number, number, number]
const rgba = (v: string): { c: RGB; a: number } => {
  const h = v.match(/^#([0-9a-f]{6})$/i)
  if (h) return { c: [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)) as RGB, a: 1 }
  const m = v.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/)
  expect(m, v).not.toBeNull()
  return { c: [Number(m![1]), Number(m![2]), Number(m![3])], a: Number(m![4]) }
}
const over = (top: { c: RGB; a: number }, under: RGB): RGB => top.c.map((v, i) => v * top.a + under[i] * (1 - top.a)) as RGB
const lum = (c: RGB) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
}
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

// The tokens: the first :root block after the add249 heading, and its fallback.
const tokens = SHELL.slice(SHELL.indexOf('the glass top bar (add-on 0072-add249'))
const ROOTV = rule(tokens, ':root')
const FALLBACK = tokens.slice(tokens.indexOf('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'))
const FALLBACKV = rule(FALLBACK, '  :root')

const tok = (n: string) => prop(ROOTV, n)

// What may lie under the glass: white, the page's paper, the short sky's blue, a navy card, and black (the worst).
const UNDER_DAY: Record<string, RGB> = { white: [255, 255, 255], paper: [246, 244, 239], sky: [0x9f, 0xc0, 0xe8], navy: [0x13, 0x30, 0x6b], black: [0, 0, 0] }
const UNDER_NIGHT: Record<string, RGB> = { night: [0x0a, 0x10, 0x20], paper: [0xf3, 0xea, 0xd6], white: [255, 255, 255] }

describe('add249 §2.1 the glass', () => {
  it('blur(18px) saturate(1.4), a translucent ivory tint, a lapis one for dark pages, one gold hairline', () => {
    expect(tok('--bar-blur')).toBe('blur(18px) saturate(1.4)')
    const t = rgba(tok('--bar-tint'))
    expect(t.a).toBeGreaterThan(0.5)
    expect(t.a).toBeLessThan(0.9)
    expect(Math.min(...t.c)).toBeGreaterThan(235) // ivory, not grey
    expect(t.c[0]).toBeGreaterThanOrEqual(t.c[2]) // warm, never a cool grey
    const d = rgba(tok('--bar-tint-dark'))
    expect(d.a).toBeLessThan(1)
    expect(d.c[2]).toBeGreaterThan(d.c[0]) // lapis
    expect(tok('--bar-line')).toBe('rgba(167, 127, 51, 0.6)') // the bottom bar's gold line (sky-full.css .v2-nav)
    expect(SKY).toMatch(/box-shadow: inset 0 0 0 1px rgba\(167, 127, 51, 0\.6\)/)
  })
  it('the pages under the short sky: the header itself is the glass, from the top edge, with the gold line at its foot', () => {
    const r = rule(SHELL, '.v2-sky.is-short ~ .topbar.v2')
    expect(r).toMatch(/background: var\(--bar-tint\);/)
    expect(r).toMatch(/-webkit-backdrop-filter: var\(--bar-blur\);/)
    expect(r).toMatch(/\n  backdrop-filter: var\(--bar-blur\);/)
    expect(r).toMatch(/border-bottom: 1px solid var\(--bar-line\);/)
    expect(r).toMatch(/margin-top: calc\(-1 \* env\(safe-area-inset-top\)\);/)
    expect(r).toMatch(/padding-top: calc\(12px \+ env\(safe-area-inset-top\)\);/)
  })
  it('the home sky scrolled: the cap is the same glass (no opaque block), lapis at night; its fade stays opacity alone', () => {
    const cap = rule(SKY, '.column > .sf-cap.sf-cap')
    expect(cap).toMatch(/background: var\(--bar-tint\);/)
    expect(cap).toMatch(/\n  backdrop-filter: var\(--bar-blur\);/)
    expect(cap).toMatch(/border-bottom: 1px solid var\(--bar-line\);/)
    expect(cap).not.toMatch(/background: var\(--bg\)/)
    expect(rule(SKY, ':root[data-look-night] .column > .sf-cap.sf-cap')).toMatch(/background: var\(--bar-tint-dark\);/)
    expect(SKY).not.toMatch(/\.sf-cap\.sf-cap::after/) // the hard fade under the block is gone
  })
  it('§2.5 the home sky at rest keeps its own top: every new header rule there waits for data-look-capped', () => {
    const block = SKY.slice(SKY.indexOf('/* once the cap is in (add-on 0072-add249 §2)'), SKY.indexOf("/* ---- the sky's layers, inside the scrolling column")).replace(/\/\*[\s\S]*?\*\//g, '')
    let n = 0
    for (const m of block.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const body = m[2]
      for (const s of m[1].split(',').map((x) => x.trim().replace(/^@media[^{]*$/, '').trim()).filter(Boolean)) {
        n++
        // the transform's origin and its transition change nothing at rest (no transform there)
        if (!/data-look-capped/.test(s)) expect(body, s).not.toMatch(/color:|background|transform:/)
        else expect(s).toMatch(/^:root\[data-look\]\[data-look-under\]\[data-look-capped\]/)
      }
    }
    expect(n).toBeGreaterThan(8)
  })
})

describe('add249 §2.2–2.3 contrast (AA) and sizes', () => {
  const ink = rgba(tok('--bar-ink')).c
  const inkDark = rgba(tok('--bar-ink-dark')).c
  it('the ink tokens: lapis #13306b on light, ivory on dark', () => {
    expect(tok('--bar-ink')).toBe('#13306b')
    expect(tok('--bar-ink-dark')).toMatch(/^#f[0-9a-f]{5}$/i)
  })
  it('lapis on the ivory glass and on its buttons: 4.5:1 or more over anything that may lie under it', () => {
    const tint = rgba(tok('--bar-tint'))
    const btn = rgba(tok('--bar-btn'))
    for (const [k, u] of Object.entries(UNDER_DAY)) {
      const bar = over(tint, u)
      expect(contrast(ink, bar), `bar over ${k}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(ink, over(btn, bar)), `button over ${k}`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('ivory on the lapis glass and on its buttons at night: 4.5:1 or more', () => {
    const tint = rgba(tok('--bar-tint-dark'))
    const btn = rgba(tok('--bar-btn-dark'))
    for (const [k, u] of Object.entries(UNDER_NIGHT)) {
      const bar = over(tint, u)
      expect(contrast(inkDark, bar), `bar over ${k}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(inkDark, over(btn, bar)), `button over ${k}`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('the buttons’ gold edge is the bottom bar’s gold, stronger', () => {
    const e = rgba(tok('--bar-btn-edge'))
    expect(e.c).toEqual([167, 127, 51])
    expect(e.a).toBeGreaterThanOrEqual(0.6)
  })
  it('the ink and the buttons take the tokens, on both kinds of page, by day and at night', () => {
    expect(rule(SHELL, '.v2-sky.is-short ~ .topbar.v2 .v2-brand,\n.v2-sky.is-short ~ .topbar.v2 .v2-brand .wordmark')).toMatch(/color: var\(--bar-ink\);/)
    const b = rule(SHELL, '.v2-sky.is-short ~ .topbar.v2 .v2-lang-pill,\n.v2-sky.is-short ~ .topbar.v2 .v2-icon-btn')
    expect(b).toMatch(/background: var\(--bar-btn\);/)
    expect(b).toMatch(/border-color: var\(--bar-btn-edge\);/)
    expect(b).toMatch(/color: var\(--bar-ink\);/)
    const C = ':root[data-look][data-look-under][data-look-capped]'
    expect(rule(SKY, `${C} .topbar.v2 .v2-brand,\n${C} .topbar.v2 .v2-brand .wordmark`)).toMatch(/color: var\(--bar-ink\);\n  text-shadow: none;/)
    expect(rule(SKY, `${C} .topbar.v2 .v2-lang-pill,\n${C} .topbar.v2 .v2-icon-btn`)).toMatch(/color: var\(--bar-ink\);/)
    const N = ':root[data-look][data-look-under][data-look-capped][data-look-night]'
    expect(rule(SKY, `${N} .topbar.v2 .v2-brand,\n${N} .topbar.v2 .v2-brand .wordmark`)).toMatch(/color: var\(--bar-ink-dark\);/)
    expect(rule(SKY, `${N} .topbar.v2 .v2-lang-pill,\n${N} .topbar.v2 .v2-icon-btn`)).toMatch(/color: var\(--bar-ink-dark\);/)
    // weightier than the at-rest light-ink and drawn-sky rules further down the file (0,6,0): ours are (0,7,0)
    const at = SKY.indexOf(":root[data-look='sky'][data-look-ink='light'] .topbar.v2 .v2-icon-btn")
    expect(at).toBeGreaterThan(SKY.indexOf(`${C} .topbar.v2 .v2-icon-btn`))
  })
  it('the buttons are 44 px or more', () => {
    const icon = rule(SHELL, '.v2-icon-btn')
    expect(icon).toMatch(/width: 44px;/)
    expect(icon).toMatch(/height: 44px;/)
    expect(rule(SHELL, '.v2-lang-pill')).toMatch(/min-height: 44px;/)
    // nothing of add249 makes them smaller
    expect(tokens.slice(0, tokens.indexOf('.v2-lang-pill {'))).not.toMatch(/(min-)?(height|width):\s*([0-3]?\d|4[0-3])px/)
  })
  it('«مسلم» never cut: Amiri’s tail (0.66 em under a 1 em box, ink 1.40 em from its top) ends inside the bar', () => {
    // under the short sky: a 1.8 em box holds the whole glyph (0.37–1.80 em), so the bar grows with it
    expect(rule(SHELL, '.v2-sky.is-short ~ .topbar.v2 .v2-brand')).toMatch(/line-height: 1\.8;/)
    // on the home sky the header keeps its height (the first-screen lock); the name shrinks from its top once the bar is
    // in: 1.40 em × s must end above the header's foot, 1 em + 6 px under the box's top, at 34 px and at 200 % (68 px)
    const s = Number(SKY.match(/\[data-look-capped\] \.topbar\.v2 \.v2-brand \{\n  transform: scale\(([\d.]+)\);/)![1])
    for (const em of [34, 68]) expect(1.4 * em * s).toBeLessThanOrEqual(em + 6)
    expect(SKY).toMatch(/:root\[data-look-under\] \.topbar\.v2 \.v2-brand \{\n  transform-origin: right top;/)
    expect(SKY).toMatch(/:root\[data-look-under\]\[dir='ltr'\] \.topbar\.v2 \.v2-brand \{\n  transform-origin: left top;/)
  })
  it('its motion keeps to 150 ms, none with reduced motion (CLAUDE.md §11)', () => {
    expect(rule(SKY, ':root[data-look-under] .topbar.v2 .v2-brand')).toMatch(/transition: color 150ms ease, transform 150ms ease;/)
    expect(SKY).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  :root\[data-look-under\] \.topbar\.v2 \.v2-brand \{\n    transition: none;/)
  })
})

describe('add249 §2.4 the fallback without backdrop-filter', () => {
  it('a solid ivory at 92 % (lapis at night), no grey', () => {
    const t = rgba(prop(FALLBACKV, '--bar-tint'))
    expect(t.a).toBe(0.92)
    expect(t.c).toEqual([243, 234, 214]) // the bottom bar's ivory
    expect(rgba(prop(FALLBACKV, '--bar-tint-dark')).a).toBe(0.92)
    // AA on it over black, the worst case
    expect(contrast(rgba(tok('--bar-ink')).c, over(t, [0, 0, 0]))).toBeGreaterThanOrEqual(4.5)
  })
})
