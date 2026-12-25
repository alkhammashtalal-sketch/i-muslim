// A screen whose file cannot be had, or that fails while it is drawn, never leaves an empty page (web/src/components/PageStands.tsx; the
// independent review of occ-store-1225, finding 1: nothing in the app caught an import that failed). React itself mounts it here, on the
// least of a document; the built app in a browser: web/e2e/page-stands-1225.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { INTERFACE_LANGS } from '../../shared/langs'
import { STRINGS } from '../../web/src/i18n'

vi.hoisted(() => void ((globalThis as { __ASK_MOCK__?: boolean }).__ASK_MOCK__ = false))
import { lostFile, PageStands } from '../../web/src/components/PageStands'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('the app’s last stand', () => {
  it('is round the whole app, at its root', () => {
    expect(read('web/src/main.tsx')).toMatch(/<PageStands>\s*<App \/>\s*<\/PageStands>/)
  })
  it('knows a file that could not be had, by each browser’s words, from any other fault', () => {
    for (const s of [
      'Failed to fetch dynamically imported module: https://x/assets/Books-1.js',
      'Importing a module script failed.',
      'error loading dynamically imported module: https://x/assets/Books-1.js',
      'Unable to preload CSS for /assets/Books-1.css',
      'Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of "text/html".',
    ])
      expect(lostFile(new TypeError(s)), s).toBe(true)
    for (const e of [new TypeError("Cannot read properties of undefined (reading 'x')"), new RangeError('Invalid time value'), 'x', null, undefined]) expect(lostFile(e), String(e)).toBe(false)
  })

  let saved: string | null = null
  beforeEach(() => {
    saved = null
    vi.stubGlobal('location', { search: '', pathname: '/books' })
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'imuslim.settings.v1' ? saved : null), setItem: () => undefined, removeItem: () => undefined })
  })
  afterEach(() => vi.unstubAllGlobals())

  const card = async (why: unknown) => {
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const p = new PageStands({ children: 'the app' })
    p.state = PageStands.getDerivedStateFromError(why)
    return renderToStaticMarkup(p.render() as never)
  }
  it('says so in the language in use, in every language, and opens the page again', async () => {
    const lost = new TypeError('Importing a module script failed.')
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/'/g, '&#x27;').replace(/"/g, '&quot;')
    for (const lang of INTERFACE_LANGS) {
      saved = JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false })
      const t = STRINGS[lang]
      const a = await card(lost)
      expect(a, lang).toContain('role="alert"')
      expect(a, lang).toContain(esc(t.errConnection))
      expect(a, lang).toContain(`<button type="button" class="btn">${esc(t.retry)}</button>`)
      expect(await card(new RangeError('Invalid time value')), lang).toContain(esc(t.errServer))
    }
  })
  it('with nothing fallen it is the app alone', () => {
    expect(new PageStands({ children: 'the app' }).render()).toBe('the app')
  })

  it('React puts it in the page’s place when an import fails', async () => {
    // the least of a document that React mounts on
    const made: { tag: string; text: string }[] = []
    const node = (nodeType: number, nodeName: string): Record<string, unknown> => {
      const n: Record<string, unknown> = Object.assign(new EventTarget(), {
        nodeType, nodeName, tagName: nodeName, namespaceURI: 'http://www.w3.org/1999/xhtml', style: {}, childNodes: [] as unknown[],
        setAttribute() {}, removeAttribute() {}, appendChild(c: unknown) { return ((n.childNodes as unknown[]).push(c), c) }, removeChild(c: unknown) { return c }, insertBefore(c: unknown) { return ((n.childNodes as unknown[]).push(c), c) },
      })
      let text = ''
      Object.defineProperty(n, 'textContent', { get: () => text, set: (v: string) => void ((text = v), v && made.push({ tag: nodeName, text: v })) })
      return n
    }
    const doc = Object.assign(node(9, '#document'), { documentElement: node(1, 'HTML'), body: node(1, 'BODY'), activeElement: null, visibilityState: 'visible' })
    doc.createElement = (t: string) => Object.assign(node(1, t.toUpperCase()), { ownerDocument: doc })
    doc.createTextNode = (t: string) => (made.push({ tag: '#text', text: t }), Object.assign(node(3, '#text'), { nodeValue: t, ownerDocument: doc }))
    const win = Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {}, setTimeout, clearTimeout })
    for (const [k, v] of Object.entries({ window: win, document: doc, navigator: { onLine: true, userAgent: 'a browser' }, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(k, v)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    saved = JSON.stringify({ lang: 'fr', content: 'fr', fontSize: 'md', simple: false })
    const { act, createElement: h, lazy, Suspense } = await import('../../web/node_modules/react')
    const { createRoot } = await import('../../web/node_modules/react-dom/client')
    const Books = lazy(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/Books-1.js')))
    let uncaught = 0
    const root = createRoot(Object.assign(node(1, 'DIV'), { ownerDocument: doc }) as never, { onUncaughtError: () => void uncaught++ })
    await act(async () => root.render(h(PageStands, null, h(Suspense, { fallback: null }, h(Books)))))
    await act(async () => new Promise((r) => setTimeout(r, 5)))
    expect(uncaught).toBe(0)
    expect(made.map((m) => m.text)).toEqual(expect.arrayContaining([STRINGS.fr.errConnection, STRINGS.fr.retry]))
    vi.restoreAllMocks()
  })
})
