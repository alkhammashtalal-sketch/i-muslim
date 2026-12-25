// A sheet that leaves the page with its owner (the ayah's panel, taken away by its «×»): what had the focus before it has
// it again. The page is a stand-in, its dialog as the HTML standard has it: close() gives the focus back and is told of a
// moment later (its `close` event), and a dialog removed while it is open gives the focus back to nothing. What an engine
// does is the browser's to show (review-reader-1225.md).
import { expect, it, vi } from 'vitest'

/** The `close` events the browser has yet to tell. */
let told: (() => void)[] = []
class El {
  nodeType = 1
  namespaceURI = 'http://www.w3.org/1999/xhtml'
  style: Record<string, unknown> = { setProperty: () => undefined, outlineStyle: '' }
  open = false
  /** Whether the browser would ring it now: a key's focus, and in WebKit any that a script or a closing dialog gives. */
  ring = false
  onblurred: (() => void)[] = []
  was: El | null = null
  parentNode: El | null = null
  kids: El[] = []
  onclosed: ((e: unknown) => void)[] = []
  constructor(readonly nodeName: string) {}
  get tagName() { return this.nodeName }
  get ownerDocument() { return doc }
  addEventListener(type: string, fn: (e: unknown) => void) {
    if (type === 'close') this.onclosed.push(fn)
    if (type === 'blur') this.onblurred.push(fn as () => void)
  }
  matches(sel: string) { if (sel !== ':focus-visible') throw new Error(sel); return this.ring }
  removeEventListener() {}
  setAttribute() {}
  removeAttribute() {}
  set textContent(_: string) { this.kids = [] }
  appendChild(c: El) { return this.insertBefore(c) }
  insertBefore(c: El) { return this.kids.push(c), (c.parentNode = this), c }
  removeChild(c: El) {
    if (c.contains(doc.activeElement)) doc.activeElement = body
    this.kids = this.kids.filter((x) => x !== c)
    c.parentNode = null
    return c
  }
  contains(x: El | null) { for (let p = x; p; p = p.parentNode) if (p === this) return true; return false }
  focus() { doc.activeElement?.leave(); doc.activeElement = this }
  leave() { for (const fn of this.onblurred.splice(0)) fn() }
  showModal() { this.open = true; this.was = doc.activeElement; this.was?.leave() }
  close() {
    this.open = false
    if (this.was && body.contains(this.was)) (doc.activeElement = this.was).ring = true
    told.push(() => this.onclosed.forEach((fn) => fn({ type: 'close', target: this })))
  }
}
const make = (_: unknown, name?: string) => new El((name ?? String(_)).toUpperCase())
const doc = { nodeType: 9, activeElement: null as El | null, createElement: (n: string) => make(n), createElementNS: make, createTextNode: () => make('#text'), addEventListener: () => undefined, removeEventListener: () => undefined, documentElement: null as El | null, defaultView: null as unknown }
const body = (doc.documentElement = new El('BODY'))
for (const [k, v] of Object.entries({ window: (doc.defaultView = { document: doc, HTMLIFrameElement: class {}, addEventListener: () => undefined, removeEventListener: () => undefined }), document: doc, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(k, v)

vi.mock('../../web/src/components/Ornaments', () => ({ Tashjir: () => null })) // its ornament is measured by the browser

const { act, createElement: h, lazy, StrictMode, Suspense, useState } = await import('../../web/node_modules/react')
const { createRoot } = await import('../../web/node_modules/react-dom/client')
const { Sheet } = await import('../../web/src/components/Sheet')

const later = () => act(async () => { for (const tell of told.splice(0)) tell() })

it('a sheet taken off the page while it is open gives the focus back to what opened it, and tells its owner nothing more', async () => {
  const marker = body.appendChild(new El('SPAN'))
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  const closed = vi.fn()
  marker.focus()
  await act(async () => root.render(h(Sheet, { open: true, onClose: closed, title: 'آية ٢', children: null })))
  expect(doc.activeElement?.nodeName).toBe('DIALOG')
  await act(async () => root.render(null))
  expect(doc.activeElement?.nodeName).toBe('SPAN')
  expect(told).toHaveLength(1)
  await later()
  expect(closed).not.toHaveBeenCalled()
})

// The development server (main.tsx: StrictMode) runs a new component's effects, their clean-ups and the effects again: a
// sheet that comes to the page already open is closed and opened at once, and the browser tells of that close after it is
// open. The gate's «dev» specs run there (.github/workflows/gate-web.yml).
it('a sheet that comes to the page already open stays open on the development server; Esc closes it and tells its owner once', async () => {
  told = []
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  const closed = vi.fn()
  await act(async () => root.render(h(StrictMode, null, h(Sheet, { open: true, onClose: closed, title: 'آية ٢', children: null }))))
  const sheet = doc.activeElement!
  expect(sheet.nodeName).toBe('DIALOG')
  expect(told, 'closed and opened again, as React does it there').toHaveLength(1)
  await later()
  expect(closed).not.toHaveBeenCalled()
  expect(sheet.open).toBe(true)
  sheet.close() // Esc, and Android's Back (native/android/back.ts)
  await later()
  expect(closed).toHaveBeenCalledTimes(1)
  await act(async () => root.render(null))
})

// In every build: React hides a page while a late part of it comes, and shows it again. It undoes and does again the page's
// layout effects alone.
it('a sheet open in a page that waits for a late part of it is open again when the part has come, and Esc still closes it', async () => {
  told = []
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  const closed = vi.fn()
  let come = () => undefined as void
  let ask = () => undefined as void
  const Late = lazy(() => new Promise<{ default: () => null }>((ok) => { come = () => ok({ default: () => null }) })) as never
  const Page = () => {
    const [late, setLate] = useState(false)
    ask = () => setLate(true)
    return h('div', null, h(Sheet, { open: true, onClose: closed, title: 'الإعدادات', children: null }), late ? h(Late) : null)
  }
  await act(async () => root.render(h(Suspense, { fallback: null }, h(Page))))
  const sheet = doc.activeElement!
  await act(async () => ask())
  await later()
  await act(async () => { come(); await new Promise((r) => setTimeout(r, 400)) }) // (React shows a page again after 0.3 s at the soonest)
  await later()
  expect(sheet.open).toBe(true)
  expect(closed).not.toHaveBeenCalled()
  sheet.close()
  await later()
  expect(closed).toHaveBeenCalledTimes(1)
  await act(async () => root.render(null))
})

// WebKit rings whatever a closing dialog gives the focus back to, after a finger as after a key (run in Playwright's WebKit, 25
// December 2026): the ayah's end in a mushaf's page is a span, which a press focuses there.
it('what a finger opened the sheet from has no ring when it closes, until the focus leaves it; what a key opened it from has its own', async () => {
  const end = body.appendChild(new El('SPAN'))
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  const draw = (open: boolean | null) => act(async () => root.render(open === null ? null : h(StrictMode, null, h(Sheet, { open, onClose: () => undefined, title: 'آية ٢', children: null }))))
  for (const by of ['finger', 'key'] as const)
    for (const gone of [false, null]) {
      // closed where it stands, or taken off the page with its owner
      end.focus()
      end.ring = by === 'key'
      await draw(true)
      expect(doc.activeElement?.nodeName).toBe('DIALOG')
      await draw(gone)
      expect(doc.activeElement, by).toBe(end)
      expect(end.style.outlineStyle, `${by} ${gone}`).toBe(by === 'finger' ? 'none' : '')
      body.focus()
      expect(end.style.outlineStyle).toBe('')
      await draw(null)
    }
})
