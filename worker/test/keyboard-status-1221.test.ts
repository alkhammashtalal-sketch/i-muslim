// CLAUDE.md §8 «حتى لا يتكرر» 4 with the keyboard up (fix-f4-kb-1221; found on «اسأل», relay/w1/0072-review-queue/
// ask-tabbar-fix-140/base-ramadan-148-dc4b5647c/kb-se-en-day-largest-typed-sim.png): iOS lifted the whole document for
// the keyboard and the page's text ran under the clock. web/src/components/keyboard-viewport.ts holds the document at its
// top and makes the column as high as the visual viewport, only while a field in the column's flow is typed in with the
// keyboard up. Here on a fake window (no DOM in the worker's tests); the simulator's shots and their pixel check of the
// status area are scripts/ios-uitest/ask-tabbar-140 (AskUITests statusDiff).
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

class FakeEl {
  parentElement: FakeEl | null = null
  classList: { contains: (c: string) => boolean }
  position = 'static'
  paddingBottom = '0px'
  fontSize = '16px'
  /** A label's field. */
  control: FakeEl | null = null
  scrolled = 0
  offsetHeight = 667
  styles = new Map<string, string>()
  style = { setProperty: (k: string, v: string) => void this.styles.set(k, v), removeProperty: (k: string) => void this.styles.delete(k), fontSize: '' }
  isContentEditable = false
  constructor(public cls: string[] = []) {
    this.classList = { contains: (c: string) => this.cls.includes(c) }
  }
  closest(sel: string): FakeEl | null {
    const c = sel.replace(/^\./, '')
    for (let e: FakeEl | null = this; e; e = e.parentElement) if (e.cls.includes(c)) return e
    return null
  }
  scrollIntoView() {
    this.scrolled++
  }
}
class FakeInput extends FakeEl {
  type = 'text'
}
class FakeArea extends FakeEl {}
class FakeSelect extends FakeEl {}

type Listener = (e?: unknown) => void
const target = () => {
  const ls = new Map<string, Listener[]>()
  return {
    addEventListener: (t: string, f: Listener) => void ls.set(t, [...(ls.get(t) ?? []), f]),
    removeEventListener: (t: string, f: Listener) => void ls.set(t, (ls.get(t) ?? []).filter((x) => x !== f)),
    fire: (t: string, e?: unknown) => (ls.get(t) ?? []).forEach((f) => f(e)),
    heard: () => [...ls.values()].reduce((n, x) => n + x.length, 0),
  }
}

let watch: (win: Window) => () => void
beforeAll(async () => {
  Object.assign(globalThis, { HTMLElement: FakeEl, HTMLInputElement: FakeInput, HTMLTextAreaElement: FakeArea, HTMLSelectElement: FakeSelect, getComputedStyle: (e: FakeEl) => ({ position: e.position, paddingBottom: e.paddingBottom, fontSize: e.styles.get('font-size') ?? e.fontSize }) })
  watch = (await import('../../web/src/components/keyboard-viewport')).watchKeyboardViewport as never
})

function world() {
  const attrs = new Map<string, string>()
  const vv = { ...target(), height: 667, offsetTop: 0 }
  const doc = { ...target(), activeElement: null as FakeEl | null, documentElement: { setAttribute: (k: string, v: string) => void attrs.set(k, v), removeAttribute: (k: string) => void attrs.delete(k) } }
  const win = { ...target(), visualViewport: vv, document: doc, innerHeight: 667, scrollY: 0, scrolls: 0, scrollTo() {
    this.scrollY = 0
    this.scrolls++
  }, requestAnimationFrame: (f: () => void) => f(), setTimeout: (f: () => void) => (f(), 0) }
  const column = new FakeEl(['column'])
  const page = new FakeEl(['ak'])
  page.parentElement = column
  return { attrs, vv, doc, win, column, page }
}

describe('the keyboard up: the column follows the visual viewport and the document is never lifted', () => {
  it('a field in the column typed in: data-kb, the column as high as what is left, the document held at its top', () => {
    const w = world()
    watch(w.win as never)
    const box = new FakeArea()
    box.parentElement = w.page
    w.doc.activeElement = box
    // WKWebView (measured in the simulator, SE): the window and its visual viewport shrink to what the keyboard leaves,
    // the column (100dvh) does not, and the document is scrolled up to the field
    w.vv.height = 363
    w.win.innerHeight = 363
    w.win.scrollY = 304
    w.vv.fire('resize')
    expect(w.attrs.has('data-kb')).toBe(true)
    expect(w.column.styles.get('height')).toBe('363px')
    expect(w.column.styles.get('padding-bottom')).toBe('var(--folio)')
    expect(w.win.scrollY).toBe(0)
    expect(box.scrolled).toBe(1)
    // typing lifts it again: held again
    w.win.scrollY = 40
    w.win.fire('scroll')
    expect(w.win.scrollY).toBe(0)
    // the keyboard down: every trace gone, the layout as before
    w.vv.height = 667
    w.win.innerHeight = 667
    w.vv.fire('resize')
    expect(w.attrs.has('data-kb')).toBe(false)
    expect(w.column.styles.size).toBe(0)
  })
  it('a field in a sheet (a fixed ancestor), a button, or no keyboard: nothing set, the system’s own lift kept', () => {
    const w = world()
    watch(w.win as never)
    const sheet = new FakeEl(['sheet'])
    sheet.position = 'fixed'
    sheet.parentElement = w.column
    const f = new FakeInput()
    f.parentElement = sheet
    w.doc.activeElement = f
    w.vv.height = 400
    w.win.scrollY = 120
    w.vv.fire('resize')
    expect(w.attrs.has('data-kb')).toBe(false)
    expect(w.column.styles.size).toBe(0)
    expect(w.win.scrolls).toBe(0)
    const b = new FakeInput()
    b.type = 'checkbox'
    b.parentElement = w.page
    w.doc.activeElement = b
    w.vv.fire('resize')
    expect(w.attrs.has('data-kb')).toBe(false)
    // a field focused with a hardware keyboard (the viewport whole): nothing
    const g = new FakeInput()
    g.parentElement = w.page
    w.doc.activeElement = g
    w.vv.height = 667
    w.vv.fire('resize')
    expect(w.attrs.has('data-kb')).toBe(false)
  })
  it('the page enlarged (16/15, as WebKit does by itself for a field under 16px) with the keyboard up: the column is still held', () => {
    const w = world()
    watch(w.win as never)
    const f = new FakeInput()
    f.parentElement = w.page
    w.doc.activeElement = f
    // 363 pt left by the keyboard, in the zoomed page's own px
    const scale = 16 / 15
    Object.assign(w.vv, { scale, height: 363 / scale })
    w.win.innerHeight = 363
    w.win.scrollY = 304
    w.vv.fire('resize')
    expect(w.attrs.has('data-kb')).toBe(true)
    expect(w.column.styles.get('height')).toBe('340px')
    expect(w.win.scrollY).toBe(0)
  })
  it('the bar\u2019s room at the page\u2019s end goes while typing and comes back; the field shown again at the zoomed height', () => {
    const w = world()
    watch(w.win as never)
    const scroll = new FakeEl(['scroll'])
    scroll.parentElement = w.column
    scroll.paddingBottom = '104px'
    w.page.parentElement = scroll
    const f = new FakeInput()
    f.parentElement = w.page
    w.doc.activeElement = f
    w.vv.height = 363
    w.vv.fire('resize')
    expect(scroll.styles.get('padding-bottom')).toBe('12px')
    expect(f.scrolled).toBe(1)
    Object.assign(w.vv, { scale: 16 / 15, height: 363 / (16 / 15) })
    w.vv.fire('resize')
    expect(f.scrolled).toBe(2)
    expect(f.styles.size).toBe(0)
    Object.assign(w.vv, { scale: 1, height: 667 })
    w.vv.fire('resize')
    expect(scroll.styles.size).toBe(0)
    expect(w.column.styles.size).toBe(0)
  })
  it('iOS 26: the keyboard\u2019s glass bar lies over the page\u2019s last 24 pt, and the field ends over it', () => {
    Object.assign(globalThis, { CSS: { supports: (k: string) => k === '-webkit-touch-callout' || k === 'anchor-name' } })
    const w = world()
    watch(w.win as never)
    const scroll = new FakeEl(['scroll'])
    scroll.parentElement = w.column
    scroll.paddingBottom = '104px'
    w.page.parentElement = scroll
    const f = new FakeInput()
    let margin = ''
    f.scrollIntoView = () => void (margin = f.styles.get('scroll-margin-bottom') ?? '')
    f.parentElement = w.page
    w.doc.activeElement = f
    w.vv.height = 363
    w.vv.fire('resize')
    expect(scroll.styles.get('padding-bottom')).toBe('36px')
    expect(margin).toBe('36px')
    Reflect.deleteProperty(globalThis, 'CSS')
  })
  it('a two-finger zoom (1.3 and 2) on a focused field with no keyboard: the column stays whole', () => {
    for (const scale of [1.3, 2]) {
      const w = world()
      watch(w.win as never)
      const f = new FakeInput()
      f.parentElement = w.page
      w.doc.activeElement = f
      Object.assign(w.vv, { scale, height: 667 / scale })
      w.vv.fire('resize')
      expect(w.attrs.has('data-kb')).toBe(false)
      expect(w.column.styles.size).toBe(0)
      expect(w.win.scrolls).toBe(0)
    }
  })
  it('the iPhone: a field under 16px has 16px letters from the press (WebKit would enlarge the page and cut its edge), and its own again when left', () => {
    Object.assign(globalThis, { CSS: { supports: (k: string, v: string) => k === '-webkit-touch-callout' && v === 'none' } })
    const w = world()
    const off = watch(w.win as never)
    const size = (e: FakeEl) => e.styles.get('font-size')
    const a = new FakeInput(), b = new FakeArea(), big = new FakeInput(), tick = new FakeInput(), label = new FakeEl(['label'])
    a.fontSize = b.fontSize = tick.fontSize = '15px'
    big.fontSize = '16px'
    tick.type = 'checkbox'
    label.control = b
    // the press comes before the focus: WebKit reads the size with the focus
    w.doc.fire('mousedown', { target: a })
    expect(size(a)).toBe('16px')
    w.doc.fire('focus', { target: a })
    expect(size(a)).toBe('16px')
    // the next field pressed by its label: raised at its press, and still when the first is left just after
    w.doc.fire('mousedown', { target: label })
    expect(size(a)).toBeUndefined()
    expect(size(b)).toBe('16px')
    w.doc.fire('focusout', { target: a })
    expect(size(b)).toBe('16px')
    w.doc.fire('focus', { target: b })
    w.doc.fire('focusout', { target: b })
    expect(size(b)).toBeUndefined()
    // large enough, not a field for letters, or a size set in the page itself: as they are
    for (const e of [big, tick, w.page]) {
      w.doc.fire('mousedown', { target: e })
      w.doc.fire('focus', { target: e })
      expect(size(e)).toBeUndefined()
    }
    // a list to choose from enlarges the page as a field does
    const list = new FakeSelect()
    list.fontSize = '14.5px'
    w.doc.fire('mousedown', { target: list })
    expect(size(list)).toBe('16px')
    w.doc.fire('focusout', { target: list })
    expect(size(list)).toBeUndefined()
    // reached without a press (the keyboard's arrows, the page itself): raised at «focus»; «focusin» is after the reading
    w.doc.fire('focusin', { target: a })
    expect(size(a)).toBeUndefined()
    w.doc.fire('focus', { target: a })
    expect(size(a)).toBe('16px')
    off()
    expect(size(a)).toBeUndefined()
    expect(w.doc.heard() + w.vv.heard() + w.win.heard()).toBe(0)
    Reflect.deleteProperty(globalThis, 'CSS')
  })
  it('no other engine enlarges the page by itself: a small field keeps its letters there', () => {
    for (const css of [undefined, { supports: () => false }]) {
      if (css) Object.assign(globalThis, { CSS: css })
      const w = world()
      watch(w.win as never)
      const a = new FakeInput()
      a.fontSize = '15px'
      w.doc.fire('mousedown', { target: a })
      w.doc.fire('focus', { target: a })
      expect(a.styles.size).toBe(0)
      Reflect.deleteProperty(globalThis, 'CSS')
    }
  })
  it('no style sheet touched (the first screen\u2019s CSS as it was, budget-0072-add160); the watcher installed once at the start', () => {
    expect(read('web/src/styles/app.css')).not.toContain('data-kb')
    // on the iPhone, in its app and its browser, and in Android's browser; Android's app has the phone's own shorter window, and its
    // newer web views count the keyboard twice for a moment (25 December 2026; on the phone: scripts/android-emu, `field`)
    expect(read('web/src/main.tsx').match(/^.*watchKeyboardViewport\(.*$/gm)).toEqual(['if (!isAndroid()) watchKeyboardViewport()'])
    // nothing drawn: no new element, no colour (CLAUDE.md §8 «حتى لا يتكرر» 1)
    const src = read('web/src/components/keyboard-viewport.ts')
    expect(src).not.toMatch(/createElement|style\.(background|color)|insertBefore|append\(/)
  })
})
