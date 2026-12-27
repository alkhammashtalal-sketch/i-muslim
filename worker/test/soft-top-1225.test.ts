// The daily pages' edges on a phone (CLAUDE.md §8, Talal 16 Dec 11:30, «حتى لا يتكرر» 4; relay/w1/topics/talal-1216-review.md
// §2): what passes under the clock melts over about 24 pt (soft-top.ts), nothing at rest, nothing in a browser's tab; the
// page reaches the phone's bottom edge; every daily page scrolls inside its own frame. Drawn: e2e/daily-top-1225.spec.ts.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SOFT, inShell, softTop } from '../../web/src/v2/daily/soft-top'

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
    closest: (s: string) => (s === '.column, .jr' ? column : null),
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

  it('a hadith’s page, in the shell’s own scroller: the same melt and the same foot, and the scroller as it was when it is left', () => {
    const style = new Map<string, string>()
    const cls = new Set(['scroll'])
    const on = new Set<() => void>()
    const sc = {
      scrollTop: 0,
      closest: () => sc,
      classList: { add: (c: string) => void cls.add(c), remove: (c: string) => void cls.delete(c) },
      style: { setProperty: (k: string, v: string) => void (v ? style.set(k, v) : style.delete(k)), removeProperty: (k: string) => void style.delete(k) },
      addEventListener: (_: string, f: () => void) => void on.add(f),
      removeEventListener: (_: string, f: () => void) => void on.delete(f),
    }
    vi.stubGlobal('getComputedStyle', () => ({ paddingTop: '59px' }))
    const off = inShell({ closest: (s: string) => (s === '.scroll' ? sc : null) } as unknown as HTMLElement)!
    sc.scrollTop = 300
    on.forEach((f) => f())
    expect(style.get('mask-image')).toBe(over(24))
    expect([...cls]).toEqual(['scroll', 'dt-page'])
    off()
    expect([...cls]).toEqual(['scroll'])
    expect(style.size).toBe(0)
    expect(on.size).toBe(0)
    // not in the shell's scroller: nothing
    expect(inShell({ closest: () => null } as unknown as HTMLElement)).toBeUndefined()
    // both of the page's states: while it comes, and come
    expect(read('web/src/v2/hadith/HadithPage.tsx').match(/<div ref=\{inShell\} className=[^>]*hd-page/g)).toHaveLength(2)
  })

  it('the grade under a hadith’s frame keeps its own room: the answer’s card sets only its own line', () => {
    expect(read('web/src/v2/answer/hadith-box.css')).toMatch(/^\.hd-grade-line \{\n  margin: 0;/m)
    expect(read('web/src/v2/hadith/hadith.css')).toMatch(/^\.hd-part > \.hd-grade-line \{\n  margin: 10px 0 8px;/m)
  })
})

describe('the page of the first opening (v2/journey, 27 December 2026): its words ran through the iPhone’s clock', () => {
  const page = read('web/src/v2/journey/Journey.tsx')
  const css = read('web/src/v2/journey/journey.css')

  it('its scroller watched, the light beside it and not in it, and the scroller from the status area’s foot down', () => {
    const light = page.indexOf('<TimeLayer part="paper"')
    const scroller = page.indexOf('<div className="jr-sc" ref={softTop}>')
    expect(light).toBeGreaterThan(0)
    expect(scroller).toBeGreaterThan(light)
    expect(css).toMatch(/\n\.jr \{[^}]*\n  padding-top: env\(safe-area-inset-top, 0px\);/)
    expect(css).toMatch(/\n\.jr-sc \{[^}]*\n  overflow-y: auto;/)
    expect(css.match(/\n\.jr \{[^}]*\}/)![0]).not.toContain('overflow')
  })

  it('the melt knows the page’s own status area, where no shell’s column is about it', () => {
    expect(read('web/src/v2/daily/soft-top.ts')).toContain("sc.closest('.column, .jr') ?? sc")
  })

  it('«حبر»’s own page of it says when it has moved, as every page of its kit', () => {
    expect(read('web/src/theme/journey/JourneyInk.tsx')).toContain('className="ik-scroll ji-scroll" data-foot="" onScroll={(e) => e.currentTarget.toggleAttribute(\'data-scrolled\', e.currentTarget.scrollTop > 1)}')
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
