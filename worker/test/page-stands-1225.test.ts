// A screen whose file cannot be had, or that fails while it is drawn, never leaves an empty page (web/src/components/PageStands.tsx; the
// independent review of occ-store-1225, finding 1: nothing in the app caught an import that failed). React itself mounts it here, on the
// least of a document; the built app in a browser: web/e2e/page-stands-1225.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { INTERFACE_LANGS, PACK_LANGS } from '../../shared/langs'
import { STRINGS } from '../../web/src/i18n'
import { registerPack } from '../../web/src/i18n/pack-core'

const phone = vi.hoisted(() => {
  ;(globalThis as { __ASK_MOCK__?: boolean }).__ASK_MOCK__ = false
  return { on: false, launched: 0 }
})
vi.mock('../../web/src/native/platform', async (own) => ({ ...(await own<object>()), isNative: () => phone.on }))
vi.mock('../../web/src/native/launch', () => ({ launchReady: () => void phone.launched++ }))
import { lostFile, PageStands } from '../../web/src/components/PageStands'
import { EVENT } from '../../web/src/quran/route'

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
  afterEach(() => (vi.unstubAllGlobals(), vi.restoreAllMocks(), void (phone.on = false)))

  const card = async (why: unknown) => {
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const p = new PageStands({ children: 'the app' })
    p.state = PageStands.getDerivedStateFromError(why)
    return renderToStaticMarkup(p.render() as never)
  }
  it('says so in the language in use, in every language, and opens the page again', async () => {
    const lost = new TypeError('Importing a module script failed.')
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/'/g, '&#x27;').replace(/"/g, '&quot;')
    // (the later languages' words are in their files, which the app reads before its first drawing: pack-load.ts)
    for (const lang of PACK_LANGS) registerPack(lang, JSON.parse(read(`web/src/i18n/packs/${lang}.json`)))
    expect(INTERFACE_LANGS.filter((l) => l !== 'en' && [STRINGS.en.errConnection, STRINGS.en.errServer].some((x) => [STRINGS[l].errConnection, STRINGS[l].errServer].includes(x)))).toEqual([])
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
  it('its button opens the same page anew', () => {
    const reload = vi.fn()
    vi.stubGlobal('window', { location: { reload } })
    const p = new PageStands({ children: 'the app' })
    p.state = PageStands.getDerivedStateFromError(new RangeError('Invalid time value'))
    type El = { props: { children: El; onRetry: () => void } }
    ;(p.render() as unknown as El).props.children.props.children.props.onRetry()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  /** `screen` drawn by React itself inside the card, on the least of a document that React mounts on; `kept` the settings saved. */
  async function mount(screen: () => unknown, kept: string) {
    const made: string[] = []
    const node = (nodeType: number, nodeName: string): Record<string, unknown> => {
      const n: Record<string, unknown> = Object.assign(new EventTarget(), {
        nodeType, nodeName, tagName: nodeName, namespaceURI: 'http://www.w3.org/1999/xhtml', style: {}, dataset: {}, childNodes: [] as unknown[],
        setAttribute() {}, removeAttribute() {}, appendChild(c: unknown) { return ((n.childNodes as unknown[]).push(c), c) }, removeChild(c: unknown) { return c }, insertBefore(c: unknown) { return ((n.childNodes as unknown[]).push(c), c) },
      })
      let text = ''
      Object.defineProperty(n, 'textContent', { get: () => text, set: (v: string) => void ((text = v), v && made.push(v)) })
      return n
    }
    // (index.html's root: Arabic, right to left, until the app has drawn)
    const html = Object.assign(node(1, 'HTML'), { lang: 'ar', dir: 'rtl' }) as { lang: string; dir: string; dataset: Record<string, string> }
    const doc = Object.assign(node(9, '#document'), { documentElement: html, body: node(1, 'BODY'), activeElement: null, visibilityState: 'visible' })
    doc.createElement = (t: string) => Object.assign(node(1, t.toUpperCase()), { ownerDocument: doc })
    doc.createTextNode = (t: string) => (made.push(t), Object.assign(node(3, '#text'), { nodeValue: t, ownerDocument: doc }))
    const win = Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {}, setTimeout, clearTimeout }) as EventTarget & Record<string, unknown>
    const told: unknown[] = []
    for (const [k, v] of Object.entries({ window: win, document: doc, navigator: { onLine: true, userAgent: 'a browser' }, IS_REACT_ACT_ENVIRONMENT: true, reportError: (e: unknown) => void told.push(e), requestAnimationFrame: (f: () => void) => setTimeout(f, 0) })) vi.stubGlobal(k, v)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    saved = JSON.stringify({ lang: kept, content: kept, fontSize: 'md', simple: false })
    const { act, createElement: h, Suspense } = await import('../../web/node_modules/react')
    const { createRoot } = await import('../../web/node_modules/react-dom/client')
    let uncaught = 0
    const root = createRoot(Object.assign(node(1, 'DIV'), { ownerDocument: doc }) as never, { onUncaughtError: () => void uncaught++ })
    const settle = () => act(async () => new Promise<void>((r) => setTimeout(r, 5)))
    return {
      html, win, told, settle,
      /** What was written since it was last asked. */
      wrote: () => made.splice(0),
      uncaught: () => uncaught,
      draw: async () => (await act(async () => root.render(h(PageStands, null, h(Suspense, { fallback: null }, h(screen as never))))), await settle()),
      come: async (event: string) => (await act(async () => void win.dispatchEvent(new Event(event))), await settle()),
      leave: () => act(async () => root.unmount()),
    }
  }
  const LOST = new TypeError('Failed to fetch dynamically imported module: https://x/assets/Books-1.js')
  const lost = async () => {
    const { lazy } = await import('../../web/node_modules/react')
    return lazy(() => Promise.reject(LOST)) as never
  }
  const broken = () => {
    throw new RangeError('Invalid time value')
  }

  it('React puts it in the page’s place when an import fails', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    const p = await mount(await lost(), 'fr')
    await p.draw()
    expect(p.uncaught()).toBe(0)
    expect(p.wrote()).toEqual(expect.arrayContaining([STRINGS.fr.errConnection, STRINGS.fr.retry]))
  })

  it('«تعذّر الاتصال» only where the line dropped: a file that a release took away is a fault of ours', async () => {
    const asked: unknown[][] = []
    const answers = (type: string | null) => (...a: unknown[]) => (asked.push(a), type === null ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(new Response('', { headers: { 'content-type': type } })))
    // no answer; the file itself after all; the app's page in its place (worker/wrangler.jsonc, single-page-application)
    for (const [type, words] of [[null, STRINGS.en.errConnection], ['text/javascript', STRINGS.en.errConnection], ['text/html; charset=utf-8', STRINGS.en.errServer]] as const) {
      vi.stubGlobal('fetch', answers(type))
      const p = await mount(await lost(), 'en')
      await p.draw()
      expect(p.wrote(), String(type)).toContain(words)
      await p.leave()
    }
    // its headers alone, past every cache
    expect(asked).toEqual(Array(3).fill(['https://x/assets/Books-1.js', { method: 'HEAD', cache: 'no-store' }]))
    // the phones read their own copy: no network to check there, and nothing asked of one
    phone.on = true
    const p = await mount(await lost(), 'en')
    await p.draw()
    expect(p.wrote()).toContain(STRINGS.en.errServer)
    expect(asked).toHaveLength(3)
  })

  it('a line that answers nothing at all: the card stands after two seconds, not an empty page', async () => {
    vi.stubGlobal('fetch', () => new Promise(() => undefined))
    const p = await mount(await lost(), 'en')
    await p.draw()
    expect(p.wrote()).toEqual([])
    const { act } = await import('../../web/node_modules/react')
    await act(() => new Promise<void>((r) => setTimeout(r, 2100)))
    expect(p.wrote()).toContain(STRINGS.en.errConnection)
  })

  it('any way to another page opens that one: Back, a changed address, a notification’s press', async () => {
    for (const way of ['popstate', 'hashchange', EVENT]) {
      let bad = true
      const p = await mount(() => (bad ? broken() : 'the page before'), 'en')
      await p.draw()
      expect(p.wrote(), way).toContain(STRINGS.en.errServer)
      bad = false
      await p.come(way)
      expect(p.wrote(), way).toEqual(['the page before'])
      // and once it stands, no such move draws the app anew
      await p.come(way)
      expect(p.wrote(), way).toEqual([])
      await p.leave()
      await p.come(way)
      expect(p.wrote(), way).toEqual([])
    }
  })

  it('in the language in use, where a link’s ?lang= stays in the address, and in its direction, where nothing was drawn before', async () => {
    vi.stubGlobal('location', { search: '?lang=fr', pathname: '/books' })
    const p = await mount(broken, 'fr')
    Object.assign(p.html, { lang: 'fa', dir: 'rtl', dataset: { font: 'md' } }) // App.tsx wrote it: Persian chosen since
    registerPack('fa', JSON.parse(read('web/src/i18n/packs/fa.json')))
    await p.draw()
    expect(p.wrote()).toContain(STRINGS.fa.errServer)
    expect([p.html.lang, p.html.dir]).toEqual(['fa', 'rtl'])
    await p.leave()
    vi.stubGlobal('location', { search: '', pathname: '/' })
    const first = await mount(broken, 'tr')
    await first.draw()
    expect(first.wrote()).toContain(STRINGS.tr.errServer)
    expect([first.html.lang, first.html.dir]).toEqual(['tr', 'ltr'])
  })

  it('the launch screen and an ended page’s cover give way to it, and the page is told of the fault as before it', async () => {
    Object.assign(phone, { on: true, launched: 0 })
    const p = await mount(broken, 'en')
    await p.draw()
    await p.settle()
    expect([phone.launched, p.win.__muslimDrawn]).toEqual([1, true])
    expect(p.told.map(String)).toEqual(['RangeError: Invalid time value'])
  })
})
