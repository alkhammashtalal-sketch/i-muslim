// The daily pages' edges on a phone (CLAUDE.md §8, Talal 16 Dec 11:30, «حتى لا يتكرر» 4; relay/w1/topics/talal-1216-review.md
// §2): what passes under the clock melts over about 24 pt (soft-top.ts), nothing at rest, nothing in a browser's tab; the
// page reaches the phone's bottom edge; every daily page scrolls inside its own frame. Drawn: e2e/daily-top-1225.spec.ts.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SOFT, softTop } from '../../web/src/v2/daily/soft-top'

const root = path.resolve(__dirname, '../..')
const read = (p: string) => readFileSync(path.join(root, p), 'utf8')

/** A scroller in the shell's column, its status area `top` high; `to(y)` scrolls it and tells its listeners. */
function scroller(top: number | (() => number)) {
  const column = {}
  const style = new Map<string, string>()
  const on = new Set<() => void>()
  let reads = 0
  const sc = {
    scrollTop: 0,
    closest: (s: string) => (s === '.column' ? column : null),
    style: { setProperty: (k: string, v: string) => void (v ? style.set(k, v) : style.delete(k)) },
    addEventListener: (_: string, f: () => void) => void on.add(f),
    removeEventListener: (_: string, f: () => void) => void on.delete(f),
  }
  vi.stubGlobal('getComputedStyle', (el: unknown) => {
    expect(el).toBe(column)
    reads++
    return { paddingTop: `${typeof top === 'number' ? top : top()}px` }
  })
  const off = softTop(sc as unknown as HTMLElement)!
  return { mask: () => style.get('mask-image') ?? null, twin: () => style.get('-webkit-mask-image') ?? null, to: (y: number) => ((sc.scrollTop = y), on.forEach((f) => f())), off, on, reads: () => reads }
}
const over = (px: number) => `linear-gradient(transparent, #000 ${px}px)`

afterEach(() => void vi.unstubAllGlobals())

describe('what passes under the clock melts at the page’s top edge', () => {
  it('nothing at rest; in with the first points of the move, 24 deep from there on; gone again at rest', () => {
    const s = scroller(59)
    expect(s.mask()).toBeNull()
    s.to(1)
    expect(s.mask()).toBe(over(1))
    s.to(12)
    expect(s.mask()).toBe(over(12))
    s.to(300)
    expect(s.mask()).toBe(over(SOFT))
    expect(SOFT).toBe(24)
    // WebKit's older name for it, the same
    expect(s.twin()).toBe(s.mask())
    s.to(800)
    expect(s.mask()).toBe(over(24))
    s.to(0)
    expect(s.mask()).toBeNull()
    expect(s.twin()).toBeNull()
  })

  it('no deeper than the status area itself (20 on an SE), and none where there is none (a browser’s tab)', () => {
    const se = scroller(20)
    se.to(300)
    expect(se.mask()).toBe(over(20))
    const tab = scroller(0)
    tab.to(300)
    tab.to(800)
    expect(tab.mask()).toBeNull()
  })

  it('pulled past its top (the rubber band), as at rest', () => {
    const s = scroller(59)
    s.to(-40)
    expect(s.mask()).toBeNull()
  })

  it('reads the area as each move begins, once: the web view may give it after the page has drawn', () => {
    let top = 0
    const s = scroller(() => top)
    s.to(5)
    s.to(200)
    s.to(400)
    expect(s.reads()).toBe(1)
    expect(s.mask()).toBeNull()
    s.to(0)
    top = 62
    s.to(300)
    expect(s.reads()).toBe(2)
    expect(s.mask()).toBe(over(24))
  })

  it('lets go when the page is left', () => {
    const s = scroller(59)
    expect(s.on.size).toBe(1)
    s.off()
    expect(s.on.size).toBe(0)
    expect(softTop(null)).toBeUndefined()
  })
})

describe('the frame every daily page stands in (Screen.tsx)', () => {
  const screen = read('web/src/v2/daily/Screen.tsx')

  it('its scroller watched, and to the phone’s bottom edge, the home indicator’s inset its own room', () => {
    expect(screen).toContain("ref={softTop} className={`dt-screen${still ? '' : ' dt-page'}")
    expect(read('web/src/v2/daily/page-edges.css')).toMatch(/\.dt-page \{\s*margin-bottom: calc\(-1 \* env\(safe-area-inset-bottom\)\);\s*padding-bottom: env\(safe-area-inset-bottom\);\s*\}/)
  })

  it('the light beside the scroller, not in it: the melt would take it away with the page', () => {
    const light = screen.indexOf('className="dt-light"')
    const scroller = screen.indexOf('ref={softTop}')
    expect(light).toBeGreaterThan(0)
    expect(scroller).toBeGreaterThan(light)
    expect(screen.slice(light, scroller)).toMatch(/<TimeLayer part="paper"[^\n]*\n\s*<\/div>\n\s*\)\}\n\s*<div $/)
  })

  it('the language picker (a locked first screen) keeps the foot it was approved with; its top melts once it has moved, as every page’s', () => {
    expect(read('web/src/v2/lang/LangPicker.tsx')).toContain('<Screen title={s.title} still>')
    expect(screen).not.toContain('ref={still')
    expect(read('web/e2e/first-screen-lock.json').length).toBeGreaterThan(10)
  })

  it('a situation’s page scrolls inside its wrapper, not the whole document', () => {
    expect(read('web/src/v2/daily/mawaqif/Mawaqif.tsx')).toContain("'mq-page'} ref={page}")
    expect(read('web/src/v2/daily/mawaqif/mawaqif.css')).toMatch(/\.mq-page \{\s*display: flex;\s*flex: 1;\s*flex-direction: column;\s*min-height: 0;\s*\}/)
  })
})
