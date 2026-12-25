// The council's fourth round over «حبر» (the coordinator's order of 25 December 2026, INK-FIXES-4.md), what a sheet or a source can say of
// it; the look itself is web/e2e/ink-screens-1224.spec.ts (39: what the day's portion opens).
//   أ is in waqf-marks-1225.test.ts (the bold's pause marks) and daily-prayer.test.ts (the four forbidden times);
//   ب what the third round had spoilt: the first dhikr's frame, the tasbih's note;
//   ج one line under a link, the grade before its takhrij, one line between two parts and none for an empty room, the mark in the middle of
//     its circle, the plan's links in words alone, the rosette with no heads, the room under a name.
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

const DATA = (d: string) => new RegExp(`data:image/svg\\+xml[^"]*viewBox='0 0 18 18'[^"]*d='${d}'`)

describe('ب. what the round before had spoilt', () => {
  it('the dhikr’s frame is 18 at its sides, so the first of the morning is in seven lines; the tasbih’s note has 20 under it', () => {
    expect(has('adhkar/adhkar-ink.css', '.af .ik-frame-in', 'padding-inline')).toBe('18px')
    expect(has('tasbih/tasbih-ink.css', '.sb-note', 'margin')).toBe('12px 0 20px')
  })
})

describe('ج. the luxury and the type', () => {
  it('a source’s link has one line under it, the gold one of its words', () => {
    for (const [f, link, words] of [
      ['hadith/forty-ink.css', '.fti .wd-forty-body .dt-source', '.fti .wd-forty-body .dt-source-text'],
      ['plan/quote-ink.css', '.wqi .wd-hadith > .dt-source', '.wqi .wd-hadith .dt-source-text'],
    ] as const) {
      expect(has(f, link, 'text-decoration'), f).toBe('none')
      expect([has(f, words, 'text-decoration'), has(f, words, 'text-decoration-color'), has(f, words, 'text-decoration-thickness')], f).toEqual(['underline', 'var(--edge)', '1px'])
    }
  })
  it('a grade is before its takhrij, and on the line of its first words however long it is: a situation’s and the iftar’s, the qudsi’s, the lessons’', () => {
    expect([has('adhkar/adhkar-ink.css', '.ai .mq-src .tool-badge', 'order'), has('hadith/qudsi-ink.css', '.qdi .grade-badge', 'order')]).toEqual(['-1', '-1'])
    expect([has('adhkar/adhkar-ink.css', '.ai .mq-src', 'flex-wrap'), has('hadith/qudsi-ink.css', '.qdi .qd-grade', 'flex-wrap')]).toEqual(['nowrap', 'nowrap'])
    // (the line of a lesson has the source and its link too: it wraps, with the takhrij never as wide as the line less the grade)
    const L = 'lessons/lessons-ink.css'
    expect([has(L, '.li #main .lsn .src > .grade', 'order'), has(L, ".li #main .lsn .src > [data-field='attribution']", 'order'), has(L, ".li #main .lsn .src > [data-field='attribution']", 'max-width')]).toEqual(['-2', '-1', 'calc(100% - 4rem)'])
    // the page is the adhkar’s own: the iftar’s dhikr on Ramadan’s
    expect(read('web/src/theme/ramadan/RamadanInk.tsx')).toMatch(/className="ri ai as"/)
  })
  it('between «تعلّم بالصورة» and the question one line, and none for an empty room in the plan; the plan’s two links are words alone', () => {
    expect([has('newmuslim/newmuslim-ink.css', '.ni-ask', 'margin-top'), has('newmuslim/newmuslim-ink.css', '.ni-ask', 'border-top'), has('newmuslim/newmuslim-ink.css', '.ni-ask', 'border-bottom')]).toEqual(['0', undefined, '1px solid var(--hair)'])
    expect(has('plan/plan-ink.css', '.pli-more', 'margin-top')).toBe('0')
    const links = /<div className="pli-links">[\s\S]*?<\/div>/.exec(read('web/src/theme/plan/PlanInk.tsx'))![0]
    expect(links.match(/<InkLink /g)).toHaveLength(2)
    expect(links).not.toMatch(/icon=|<svg|InkPause/)
  })
  it('«+» stands in the middle of its circle: drawn on a box of the circle’s own size, its two strokes through the middle; «–» once open', () => {
    const f = 'lessons/lessons-ink.css'
    const mark = '.li #main .lsn details.full summary::after'
    expect(has(f, '.li #main .lsn details.full summary::before', 'content')).toBe("''")
    expect([has(f, mark, 'width'), has(f, mark, 'height'), has(f, mark, 'margin-inline-end'), has(f, mark, 'order'), has(f, mark, 'background')]).toEqual(['18px', '18px', '-18px', '-1', 'currentColor'])
    for (const p of ['-webkit-mask', 'mask']) expect(has(f, mark, p), p).toMatch(DATA('M5\\.6 9h6\\.8M9 5\\.6v6\\.8'))
    for (const p of ['-webkit-mask-image', 'mask-image']) expect(has(f, '.li #main .lsn details.full[open] summary::after', p), p).toMatch(DATA('M5\\.6 9h6\\.8'))
  })
  it('the reader’s rosette has no head on its petals (its file is the script’s: ink-council3-1225.test.ts), 34 points on the frame’s line', () => {
    const b = ":root[data-style='ink']:not([data-ink-home]) .rdf > b"
    expect([has('reader/read-ink.css', b, 'width'), has('reader/read-ink.css', b, 'height'), has('reader/read-ink.css', b, 'margin-left'), has('reader/read-ink.css', b, 'top')]).toEqual(['34px', '34px', '-17px', '-17px'])
    // each of its eight petals ends in the point that its own two edges meet at, 62.5 from the middle; a head reached 73.5
    const py = read('scripts/art/divider-cuts.py')
    expect(py).toMatch(/^TIP = 62\.5 /m)
    expect(py).toContain('for k in range(8):')
    expect(py).toContain('tip = np.clip(TIP + 0.5 - out - side, 0, 1)')
  })
  it('Friday’s button is as far from the line over it as from the line under it; Sha’ban’s table is in the page’s column', () => {
    expect([has('occasions/occasions-ink.css', '.oi .reminder-whole + .cd-make-row', 'margin-top'), has('occasions/occasions-ink.css', '.oi .reminder-go.is-kahf', 'margin-top')]).toEqual(['16px', '16px'])
    expect(has('ramadan/ramadan-ink.css', '.ri .ri-scroll', 'margin')).toBe('16px 0 0')
  })
  it('what is said under a name is 4 under it in every row, and in the sources’ own', () => {
    expect([has('kit/kit.css', '.ik-row-t + .ik-row-s', 'margin-top'), has('about/sources-ink.css', '.sri .sr-row-sub', 'margin-top')]).toEqual(['4px', '4px'])
  })
})
