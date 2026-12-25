// The council's fourth round over «حبر» (the coordinator's order of 25 December 2026, INK-FIXES-4.md), what a sheet or a source can say of
// it; the look itself is web/e2e/ink-screens-1224.spec.ts (39: what the day's portion opens).
//   أ is in waqf-marks-1225.test.ts (the bold's pause marks) and daily-prayer.test.ts (the four forbidden times);
//   ب what the third round had spoilt: the first dhikr's frame, the tasbih's note.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
/** The rules of a sheet, each selector with its declarations in one line, as the third round's test reads them. */
const rulesOf = (f: string) =>
  [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, decl]) =>
    sel
      .replace(/\s+/g, ' ')
      .split(/,(?![^(]*\))/)
      .map((x) => ({ sel: x.trim(), decl: decl.replace(/\s+/g, ' ').trim() })),
  )
/** What a selector's rules say of a property, the last said last. */
const has = (f: string, sel: string, prop: string) =>
  rulesOf(`web/src/theme/${f}`)
    .filter((r) => r.sel === sel)
    .flatMap((r) => r.decl.split(';').map((d) => d.trim()))
    .filter((d) => d.startsWith(`${prop}:`))
    .map((d) => d.slice(prop.length + 1).trim())
    .at(-1)

describe('ب. what the round before had spoilt', () => {
  it('the dhikr’s frame is 18 at its sides, so the first of the morning is in seven lines; the tasbih’s note has 20 under it', () => {
    expect(has('adhkar/adhkar-ink.css', '.af .ik-frame-in', 'padding-inline')).toBe('18px')
    expect(has('tasbih/tasbih-ink.css', '.sb-note', 'margin')).toBe('12px 0 20px')
  })
})
