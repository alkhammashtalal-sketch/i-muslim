// The QA gate's ink failures before 1.3.4 (40) (relay/w1/0072-review-queue/r134/qa.md §4; CLAUDE.md §8, Talal 3 Dec
// 09:43): the settings' and «أهدافي»'s framed controls centred by their ink at run time (web/src/v2/ink-nudge.ts, the
// measure of names283's ink-centre.ts). The pixels are e2e/qa134-ink.spec.ts's; here: the move's arithmetic, that every
// frame the gate measures is watched, and that nothing of it is read before the first screen.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { NUDGE_FRAMES, padMove } from '../../web/src/v2/ink-nudge'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []))

describe('ink134: the move', () => {
  it('moves the content by exactly the amount: the sum kept where the padding allows, else both sides take the rest', () => {
    const cases: [[number, number, number, number], number, number][] = [
      [[0, 14, 0, 14], 1.5, 0], // .segmented button: no padding above or under
      [[0, 14, 0, 14], -2, 0.5],
      [[10, 0, 10, 0], 1, 0], // .text-link
      [[6, 10, 6, 10], -1.33, 0], // .gr-field
      [[0, 0, 0, 0], 0.92, -0.25], // «فحص الأذان»'s mark
      [[1, 6, 1, 6], 0, -0.5], // the goal's bell (only across)
    ]
    for (const [base, y, x] of cases) {
      const [t, r, b, l] = padMove(base, y, x)
      for (const v of [t, r, b, l]) expect(v).toBeGreaterThanOrEqual(0)
      // a content centred in a taller box moves by half the difference; a content that fills it by the top's gain less
      // the frame's own growth: both are the amount
      expect((t - b) / 2 - (base[0] - base[2]) / 2).toBeCloseTo(y, 9)
      expect((l - r) / 2 - (base[3] - base[1]) / 2).toBeCloseTo(x, 9)
      const grownY = t + b - base[0] - base[2]
      expect(t - base[0] - grownY / 2).toBeCloseTo(y, 9)
      // nothing grows where the padding had room
      if (Math.abs(y) <= Math.min(base[0], base[2])) expect(t + b).toBeCloseTo(base[0] + base[2], 9)
      if (Math.abs(x) <= Math.min(base[1], base[3])) expect(l + r).toBeCloseTo(base[1] + base[3], 9)
    }
    expect(padMove([4, 4, 4, 4], 0, 0)).toEqual([4, 4, 4, 4])
  })

  it('measures what the gate sees: a text button’s underline, and a time field’s words with its morning or evening mark', () => {
    // the first gate run on 46ad73280: the Latin text buttons 2 px low (the underline, under letters with no descender)
    // and the time fields as before («10:00 ص» in the browser's Arabic: the ص under the line)
    const src = read('web/src/v2/ink-nudge.ts')
    expect(src).toContain("if (!cs.textDecorationLine.includes('underline')) return null")
    expect(src).toContain("const text = el.type === 'time' && el.value ? timeText(el.value) : el.value || el.placeholder")
    expect(src).toContain('`${navigator.language}-u-nu-latn`')
  })
})

describe('ink134: what is watched', () => {
  it('every kind of frame the gate measures is centred (and the axes it measures)', () => {
    expect(NUDGE_FRAMES).toMatchObject({
      '.segmented button': 'both',
      '.adhan-check-mark': 'both',
      '.adhan-settings .btn': 'both',
      '.text-link': 'y', // «جرّب الأذان الآن», «افحص مرة أخرى», the marks' buttons, «استمع», «أضف وقتًا»
      '.sound-pick:not(.muezzin-pick)': 'y',
      'input.gr-field': 'y',
      '.gr-remove': 'both',
      '.dt-goal-tick': 'both',
      '.dt-goal-remind': 'both', // «أضف تذكيرًا» under each goal (add286 §5), in place of the bell
      '.dt-btn-wide': 'both', // as DAILY_INK's '.dt-btn' on the same page (the next test)
      '.dt-form .dt-btn': 'both',
      '.dt-textbtn': 'y',
    })
    const spec = read('web/e2e/qa134-ink.spec.ts')
    for (const sel of ['.segmented button', '.adhan-check-mark', '.adhan-check-fix', 'input.gr-field[type=time]', '.gr-remove', '.sound-pick', '.sound-listen', '.dt-goal-tick', '.dt-btn-wide', '.dt-textbtn']) expect(spec).toContain(sel)
    // the buttons the gate finds by their test id are of these kinds
    expect(read('web/src/native/AdhanSettings.tsx')).toMatch(/className="btn" data-testid="adhan-always-allow"/)
    expect(read('web/src/native/AdhanSettings.tsx')).toMatch(/className="text-link" disabled=\{trying\} data-testid="adhan-try"/)
    expect(read('web/src/native/AdhanCheck.tsx')).toMatch(/className="text-link" disabled=\{busy\} data-testid="adhan-check-again"/)
    expect(read('web/src/v2/daily/GoalReminderSheet.tsx')).toMatch(/className=\{`dt-goal-remind/)
  })

  it('a frame two lists hold is centred the same way by both: one control never stands in two places', () => {
    // «أضف هدفًا» on the goals page: both ways by the day's screens (DAILY_INK '.dt-btn') and up and down alone by the page's own
    // list ('.dt-btn-wide'): its words stood in one place or 1.5 px beside it, whichever watch ran last (26 December, seen by
    // e2e/art-kit-1224.spec.ts, two openings of one page)
    const lists = files('web/src').flatMap((p) => {
      const s = read(p)
      return /InkAxes|_FRAMES|_INK/.test(s) ? [...s.matchAll(/'([^'\n]+)': '(both|y)'/g)].map((m) => ({ p, sel: m[1], axes: m[2] })) : []
    })
    expect(lists.length).toBeGreaterThan(100)
    // two pages' own lists, for a part the settings' list names too: that list is watched on the settings and the goals alone
    const APART = ['.rp-pick .sound-pick', '.ak .how-found-link']
    const general = files('web/src').filter((p) => /import \{ useInk \} from '[./v2]*\/use-ink'/.test(read(p)) && /useInk\((?:true|false)?\)/.test(read(p)))
    expect(general.sort()).toEqual(['web/src/components/Sheets.tsx', 'web/src/v2/daily/Goals.tsx'])
    // the classes of a selector's own element (its last part), as the page's markup writes them
    const own = lists.filter((l) => !APART.includes(l.sel)).map((l) => ({ ...l, classes: [...l.sel.trim().split(/[\s>]+/).pop()!.replace(/:not\([^)]*\)|\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]) })).filter((l) => l.classes.length)
    const clash = new Set<string>()
    for (const p of files('web/src').filter((x) => x.endsWith('.tsx')))
      for (const m of read(p).matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`)/g)) {
        const has = new Set((m[1] ?? m[2].replace(/\$\{[^}]*\}/g, ' ')).split(/\s+/))
        const held = own.filter((l) => l.classes.every((c) => has.has(c)))
        const [both, y] = [held.filter((l) => l.axes === 'both'), held.filter((l) => l.axes === 'y')]
        if (both.length && y.length) clash.add(`${[...has].join('.')} (${p}): both ways by ${both.map((l) => l.sel)}, up and down by ${y.map((l) => l.sel)}`)
      }
    expect([...clash]).toEqual([])
  })

  it('the settings sheet and «أهدافي» (with its reminder sheet inside its page) watch their frames', () => {
    expect(read('web/src/components/Sheets.tsx')).toContain('<section className="v2-set-section" aria-label={t.language} ref={ink}>')
    expect(read('web/src/components/Sheets.tsx')).toContain('const ink = useInk(true)')
    const goals = read('web/src/v2/daily/Goals.tsx')
    expect(goals).toContain('<p className="dt-intro" ref={ink}>')
    expect(goals).toContain('const ink = useInk(true)')
    expect(goals.indexOf('<GoalReminderSheet')).toBeGreaterThan(goals.indexOf('<Screen'))
    // a sound's name in its own span: moved to the middle without the ring drawn beside it
    expect(read('web/src/native/SoundRows.tsx')).toContain('<span>{r.label}</span>')
  })

  it('nothing of it before the first screen: the measure is imported only lazily, and no style sheet is added', () => {
    const users = files('web/src').filter((f) => /from ['"][./]*ink-nudge['"]/.test(read(f)))
    expect(users).toEqual([])
    const lazy = files('web/src').filter((f) => /import\(['"]\.\/ink-nudge['"]\)/.test(read(f)))
    expect(lazy).toEqual(['web/src/v2/use-ink.ts'])
    expect(read('web/src/v2/ink-nudge.ts')).not.toMatch(/import ['"][^'"]+\.css['"]/)
    expect(read('web/src/v2/use-ink.ts')).not.toMatch(/\.css['"]/)
  })
})
