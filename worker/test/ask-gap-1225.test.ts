// The question's three round buttons 8 points apart (CLAUDE.md §8 «حتى لا يتكرر» 3; the coordinator, 25 December, item 27), in every look
// that draws them inside the field's capsule, and what the gaps took given back by the frame's sides and the field's start: the words
// have the room they had, so no line of any language, with any phone's font, breaks that did not. The page itself:
// web/e2e/ask-286.spec.ts, in the 32 languages against the box as it was.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const WEB = path.resolve(import.meta.dirname, '../../web/src')
const rules = (f: string) => {
  const css = fs.readFileSync(path.join(WEB, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ of: m[1].trim().split(/,\s*/), body: m[2] }))
}
/** Every value the rules of exactly this selector give a property, in their order. */
const said = (f: string, selector: string, prop: string) => rules(f).filter((r) => r.of.includes(selector)).flatMap((r) => [...r.body.matchAll(new RegExp(`(?:^|[;\\s])${prop}:\\s*([^;]+)`, 'g'))].map((m) => m[1].trim()))

const MIHRAB = 'v2/home/mihrab/mihrab.css'
const ARC = 'v2/home/glass/arc.css'

describe('the buttons in the question’s box', () => {
  it('no gap under 8 points between two of them, in any look', () => {
    for (const [f, selectors] of [
      ['voice/voice.css', ['.voice']],
      ['v2/home/home.css', ['.ask-actions']],
      [MIHRAB, ['.mh-ask .ask-actions', '.mh-ask .voice']],
      [ARC, ['.g2-ask .ask-actions', '.g2-ask .voice']],
      ['v2/home/glass/sky1.css', ['.g1-ask .ask-actions']],
      ['v2/home/codex/codex.css', ['.cx1-ask .ask-actions']],
    ] as const)
      for (const s of selectors) {
        const gaps = said(f, s, 'gap')
        expect(gaps.length, `${f} ${s}`).toBeGreaterThan(0)
        for (const g of gaps) expect(parseFloat(g), `${f} ${s}`).toBeGreaterThanOrEqual(8)
      }
  })

  it('the words’ room is six points more than it was: the frame’s two sides and the field’s start give the 8 points, and the row’s gap six', () => {
    // the capsule under «السماء في المحراب»: from one side of the frame to the other, all that is not words
    const sides = said(MIHRAB, '.mh-ask', 'padding')[0]
    expect(sides).toBe('22px clamp(12px, calc(5vw - 2px), 20px) 20px')
    const was = 2 * 4 + 16
    const [start] = said(MIHRAB, '.mh-ask textarea', 'padding-inline-start').map(parseFloat)
    const gap = parseFloat(said(MIHRAB, '.mh-ask .voice', 'gap')[0])
    // (two points at each side of the frame, at every width: 14, 5vw and 22 before)
    expect(2 * gap + start - 2 * 2).toBe(was)
    for (const [side, dir] of [['padding-right', "[dir='rtl'] .mh-ask textarea"], ['padding-left', "[dir='ltr'] .mh-ask textarea"]] as const) expect(said(MIHRAB, dir, side)).toEqual([`${start}px`])
    // the row's gap before the buttons (home.css: 10) with the field's end: 8 points from the words to the first of them, and the box's
    // own reckoning of the room (AskCard.tsx) counts that gap
    const [end] = said(MIHRAB, "[dir='ltr'] .mh-ask textarea", 'padding-right').map(parseFloat)
    expect(said('v2/home/home.css', '.ask-card form', 'gap')).toEqual(['10px'])
    expect(parseFloat(said(MIHRAB, '.mh-ask .ask-card form', 'column-gap')[0]) + end).toBe(8)
    expect(fs.readFileSync(path.join(WEB, 'v2/home/AskCard.tsx'), 'utf8')).toMatch(/const row = short \? \(parseFloat\(getComputedStyle\(form\)\.columnGap\) \|\| 0\)[^\n]*\n\s*const room = form\.clientWidth - actions\.offsetWidth - row -/)
    // the glass arc: two points between two of its buttons, from the field's start
    expect(parseFloat(said(ARC, '.g2-ask .voice', 'gap')[0]) + parseFloat(said(ARC, '.g2-ask textarea', 'padding-inline-start')[0])).toBe(6 + 22)
  })

  it('the line of the next occasion answers a finger 44 points high', () => {
    const css = fs.readFileSync(path.join(WEB, MIHRAB), 'utf8')
    expect(css).toMatch(/\.mh-page \.mh-occ::after \{\s*content: '';[^}]*height: max\(100%, 44px\);/)
    expect(css).toMatch(/\.mh-page \.mh-occ \{\s*position: relative;/)
  })
})
