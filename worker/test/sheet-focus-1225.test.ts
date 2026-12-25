// A sheet that leaves the page with its owner (the ayah's panel, taken away by its «×»): what had the focus before it has
// it again. The page is a stand-in, its dialog as the HTML standard has it: close() gives the focus back, and a dialog
// removed while it is open gives it back to nothing. What an engine does is the browser's to show (review-reader-1225.md).
import { expect, it, vi } from 'vitest'

class El {
  nodeType = 1
  namespaceURI = 'http://www.w3.org/1999/xhtml'
  style = { setProperty: () => undefined }
  open = false
  was: El | null = null
  parentNode: El | null = null
  kids: El[] = []
  constructor(readonly nodeName: string) {}
  get tagName() { return this.nodeName }
  get ownerDocument() { return doc }
  addEventListener() {}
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
  focus() { doc.activeElement = this }
  showModal() { this.open = true; this.was = doc.activeElement }
  close() {
    this.open = false
    if (this.was && body.contains(this.was)) doc.activeElement = this.was
  }
}
const make = (_: unknown, name?: string) => new El((name ?? String(_)).toUpperCase())
const doc = { nodeType: 9, activeElement: null as El | null, createElement: (n: string) => make(n), createElementNS: make, createTextNode: () => make('#text'), addEventListener: () => undefined, removeEventListener: () => undefined, documentElement: null as El | null, defaultView: null as unknown }
const body = (doc.documentElement = new El('BODY'))
for (const [k, v] of Object.entries({ window: (doc.defaultView = { document: doc, HTMLIFrameElement: class {}, addEventListener: () => undefined, removeEventListener: () => undefined }), document: doc, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(k, v)

vi.mock('../../web/src/components/Ornaments', () => ({ Tashjir: () => null })) // its ornament is measured by the browser

const { act, createElement: h } = await import('../../web/node_modules/react')
const { createRoot } = await import('../../web/node_modules/react-dom/client')
const { Sheet } = await import('../../web/src/components/Sheet')

it('a sheet taken off the page while it is open gives the focus back to what opened it, and tells its owner nothing more', async () => {
  const marker = body.appendChild(new El('SPAN'))
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  const closed = vi.fn()
  marker.focus()
  await act(async () => root.render(h(Sheet, { open: true, onClose: closed, title: 'آية ٢', children: null })))
  expect(doc.activeElement?.nodeName).toBe('DIALOG')
  await act(async () => root.render(null))
  expect(doc.activeElement?.nodeName).toBe('SPAN')
  expect(closed).not.toHaveBeenCalled()
})
