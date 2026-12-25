// The names under the home's circles are measured (web/src/v2/daily/shortcuts/names-fit.ts) as the grid is drawn, and again when
// a language's own words come after it: a world language's from the Worker, or one that iCloud brings (App.tsx packGen); until
// then the English stood in, and its measure is not theirs. React draws the grid here over the least of a page; how a name
// is measured is the browser's to show (web/e2e/v2-0072-shortcuts.spec.ts).
import { expect, it, vi } from 'vitest'

const node = (nodeType: number, nodeName: string) =>
  Object.assign(new EventTarget(), {
    nodeType, nodeName, tagName: nodeName, namespaceURI: 'http://www.w3.org/1999/xhtml', style: { setProperty() {}, removeProperty() {} }, dataset: {}, textContent: '',
    setAttribute() {}, removeAttribute() {}, appendChild: (c: unknown) => c, removeChild: (c: unknown) => c, insertBefore: (c: unknown) => c, getBoundingClientRect: () => ({ width: 390 }), closest: () => null,
  })
const doc = Object.assign(node(9, '#document'), { documentElement: Object.assign(node(1, 'HTML'), { hasAttribute: () => false }), body: node(1, 'BODY'), activeElement: null })
const make = (_: unknown, t?: string) => Object.assign(node(1, (t ?? String(_)).toUpperCase()), { ownerDocument: doc })
Object.assign(doc, { createElement: (t: string) => make(t), createElementNS: make, createTextNode: () => Object.assign(node(3, '#text'), { ownerDocument: doc }) })
for (const [k, v] of Object.entries({
  window: Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }), document: doc, location: { search: '', pathname: '/', href: '' }, IS_REACT_ACT_ENVIRONMENT: true,
  addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
  ResizeObserver: class { observe() {} disconnect() {} }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
})) vi.stubGlobal(k, v)

const measured = vi.hoisted(() => ({ times: 0 }))
vi.mock('../../web/src/v2/daily/shortcuts/names-fit', () => ({ fitNames: () => (measured.times++, () => undefined) }))

const { act, createElement: h } = await import('../../web/node_modules/react')
const { createRoot } = await import('../../web/node_modules/react-dom/client')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { ShortcutsSlot } = await import('../../web/src/v2/daily/shortcuts/Shortcuts')
const { shortcutPlace } = await import('../../web/src/v2/daily/shortcuts/model')

it('the names are measured as the grid is drawn, once, and again when the language’s words come', async () => {
  const root = createRoot(Object.assign(node(1, 'DIV'), { ownerDocument: doc }) as never)
  const draw = (packGen: number) =>
    act(async () => root.render(h(I18nContext.Provider, { value: { lang: 'en', t: STRINGS.en, content: 'en', packGen, world: 'fi' } }, h(ShortcutsSlot, { at: shortcutPlace('') }))))
  await draw(0)
  await draw(0)
  expect(measured.times).toBe(1)
  await draw(1)
  expect(measured.times).toBe(2)
  await act(async () => root.unmount())
})
