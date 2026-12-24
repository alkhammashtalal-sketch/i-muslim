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
  scrolled = 0
  offsetHeight = 667
  styles = new Map<string, string>()
  style = { setProperty: (k: string, v: string) => void this.styles.set(k, v), removeProperty: (k: string) => void this.styles.delete(k) }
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

type Listener = () => void
const target = () => {
  const ls = new Map<string, Listener[]>()
  return {
    addEventListener: (t: string, f: Listener) => void ls.set(t, [...(ls.get(t) ?? []), f]),
    removeEventListener: (t: string, f: Listener) => void ls.set(t, (ls.get(t) ?? []).filter((x) => x !== f)),
    fire: (t: string) => (ls.get(t) ?? []).forEach((f) => f()),
  }
}

let watch: (win: Window) => () => void
beforeAll(async () => {
  Object.assign(globalThis, { HTMLElement: FakeEl, HTMLInputElement: FakeInput, HTMLTextAreaElement: FakeArea, getComputedStyle: (e: FakeEl) => ({ position: e.position, paddingBottom: e.paddingBottom }) })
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
  it('a 15px field: WebKit zooms the page to it by itself (16/15) with the keyboard up, and the column is still held', () => {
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
  it('no style sheet touched (the first screen\u2019s CSS as it was, budget-0072-add160); the watcher installed once at the start', () => {
    expect(read('web/src/styles/app.css')).not.toContain('data-kb')
    expect(read('web/src/main.tsx')).toContain('watchKeyboardViewport()')
    // nothing drawn: no new element, no colour (CLAUDE.md §8 «حتى لا يتكرر» 1)
    const src = read('web/src/components/keyboard-viewport.ts')
    expect(src).not.toMatch(/createElement|style\.(background|color)|insertBefore|append\(/)
  })
})
