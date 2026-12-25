// The floating bar hides while a page is read downwards (add-on 0072-add152 §2): web/src/v2/nav/bar-hide.ts, and its
// place in the app (App.tsx, v2-shell.css): never aria-hidden, the reduced-motion rule without a slide, ≤ 200 ms.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BAR, BAR_START, barStep, type BarEvent, type BarState } from '../../web/src/v2/nav/bar-hide'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const run = (events: BarEvent[], s: BarState = BAR_START) => events.reduce(barStep, s)
const scroll = (y: number, max = 2000): BarEvent => ({ kind: 'scroll', y, max })
const down = (from: number, to: number, step = 5, max = 2000) => {
  const out: BarEvent[] = []
  for (let y = from; from < to ? y <= to : y >= to; y += from < to ? step : -step) out.push(scroll(y, max))
  return out
}

describe('the scroll logic', () => {
  it('hides on scrolling down past the travel, not on a small shake', () => {
    expect(run(down(0, 100)).hidden).toBe(true)
    expect(run([scroll(300), scroll(305), scroll(300), scroll(306)], { hidden: false, lastY: 300, travel: 0 }).hidden).toBe(false)
  })

  it('comes back on scrolling up past the travel', () => {
    const hidden = run(down(0, 600))
    expect(hidden.hidden).toBe(true)
    expect(run([scroll(595), scroll(590)], hidden).hidden).toBe(true)
    expect(run(down(600, 580), hidden).hidden).toBe(false)
  })

  it('comes back after a pause, at the end of the page, at its top, on a tap in the top strip, on focus', () => {
    const hidden = run(down(0, 600))
    for (const e of [{ kind: 'idle' }, { kind: 'top-tap' }, { kind: 'focus' }, { kind: 'reset' }] as BarEvent[]) expect(barStep(hidden, e).hidden, e.kind).toBe(false)
    expect(run([...down(600, 1992, 50), scroll(1995)], hidden).hidden).toBe(false)
    expect(run([scroll(4)], hidden).hidden).toBe(false)
    expect(BAR.idleMs).toBe(1000)
  })

  it('never hides on a page with little or no scrolling', () => {
    expect(run(down(0, 0, 1, 0)).hidden).toBe(false)
    expect(run(down(0, 150, 5, BAR.minScroll - 1)).hidden).toBe(false)
    expect(run(down(0, 150, 5, BAR.minScroll + 200)).hidden).toBe(true)
  })

  it('a reset starts afresh', () => {
    expect(barStep(run(down(0, 600)), { kind: 'reset' })).toEqual(BAR_START)
  })
})

describe('in the app', () => {
  const app = read('web/src/App.tsx')
  const hook = read('web/src/v2/nav/useBarAutoHide.ts')
  const css = read('web/src/styles/v2-shell.css')
  it('the bar takes is-hidden, never aria-hidden nor inert, and keeps its measured room', () => {
    expect(app).toMatch(/className=\{`v2-nav\$\{barHidden \? ' is-hidden' : ''\}`\}/)
    const nav = app.slice(app.indexOf('<nav className={`v2-nav'), app.indexOf('</nav>'))
    expect(nav).not.toMatch(/aria-hidden|inert/)
    expect(app).toContain("shell.style.setProperty('--v2-nav-h'")
    expect(css).toMatch(/\.has-v2-nav \.scroll \{\s*padding-bottom: calc\(var\(--v2-nav-h, 60px\) \+ 44px\);/)
  })
  it('the page’s own column only, a pause, the top strip and the focus', async () => {
    const { isPageColumn } = await import('../../web/src/v2/nav/useBarAutoHide')
    const el = (id: string, ...c: string[]) => ({ id, classList: { contains: (x: string) => c.includes(x) } })
    // main#main.scroll, or a premium page (.pe), which scrolls itself (premium-night-1224)
    expect([el('main', 'scroll'), el('', 'pe', 'lbp'), el('', 'pe', 'rcp')].map(isPageColumn)).toEqual([true, true, true])
    // not a sheet, a list or another column, not main without its scroller, not «اسأل»'s start screen, not the document
    expect([el('', 'scroll'), el('main'), el('', 'sheet'), el('', 'pe', 'ak'), null, { id: 'main' }].map((x) => isPageColumn(x))).toEqual([false, false, false, false, false, false])
    expect(hook).toContain('if (!el || !isPageColumn(el)) return')
    expect(hook).toContain("addEventListener('focusin'")
    expect(hook).toContain("addEventListener('pointerdown'")
    expect(hook).toContain('BAR.idleMs')
  })
  it('the hidden bar: off the screen in 200 ms, never visibility hidden; with reduce motion a fade, no slide', () => {
    const rule = css.slice(css.indexOf('.v2-nav.is-hidden {'), css.indexOf('}', css.indexOf('.v2-nav.is-hidden {')))
    expect(rule).toMatch(/translateY\(calc\(100% \+ 46px \+ env\(safe-area-inset-bottom\)\)\)/)
    expect(css).not.toMatch(/\.v2-nav\.is-hidden \{[^}]*visibility/)
    expect(css).toMatch(/\.v2-nav \{\s*transition: transform 200ms ease-out;/)
    const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce) {\n  .v2-nav {'))
    expect(rm).toMatch(/^@media \(prefers-reduced-motion: reduce\) \{\s*\.v2-nav \{\s*transition: opacity 150ms linear;\s*\}\s*\.v2-nav\.is-hidden \{\s*transform: translateX\(-50%\);\s*opacity: 0;/)
  })
})

describe('the night page: the bar steps aside from the circles’ labels (decision 265 (أ) §9)', () => {
  it('a label that meets the bar’s place counts; one beside or above it does not', async () => {
    const { overlaps, COVER_AVOID } = await import('../../web/src/v2/nav/useBarAutoHide')
    const bar = { top: 880, bottom: 940, left: 70, right: 370 }
    expect(overlaps({ top: 900, bottom: 920, left: 20, right: 90 }, bar)).toBe(true)
    expect(overlaps({ top: 800, bottom: 879, left: 100, right: 200 }, bar)).toBe(false)
    expect(overlaps({ top: 900, bottom: 920, left: 371, right: 420 }, bar)).toBe(false)
    expect(COVER_AVOID).toContain('.sc-label')
    expect(COVER_AVOID).toContain('.yd-alltiles')
  })
})
