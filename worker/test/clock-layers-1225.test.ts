// What a page or a layer says of the phone's clock (web/src/native/status-bar.ts useClockOver) may change under a layer that
// was opened after it, and never comes over that one's word (the review of 25 December 2026). Mounted by React itself; the
// phone is a stand-in.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => ({ said: [] as string[] }))
vi.mock('../../web/src/native/platform', () => ({ platform: () => 'ios', isNative: () => true, isAndroid: () => false }))
vi.mock('../../web/node_modules/@capacitor/status-bar/dist/plugin.cjs.js', () => ({ Style: { Dark: 'DARK', Light: 'LIGHT' }, Animation: { None: 'NONE' }, StatusBar: { setStyle: async (o: { style: string }) => void phone.said.push(o.style) } }))

// the least of a document that React mounts on (the parts here draw nothing)
const node = (nodeType: number, nodeName: string) => Object.assign(new EventTarget(), { nodeType, nodeName, tagName: nodeName, namespaceURI: 'http://www.w3.org/1999/xhtml', textContent: '' })
const doc = Object.assign(node(9, '#document'), { documentElement: node(1, 'HTML'), body: node(1, 'BODY'), activeElement: null, visibilityState: 'visible' })
const win = Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {}, setTimeout, clearTimeout })
for (const [k, v] of Object.entries({ window: win, document: doc, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(k, v)

const { act, createElement: h, StrictMode } = await import('../../web/node_modules/react')
const { ClockOver, OVER } = await import('../../web/src/native/status-bar')
type Ground = import('../../web/src/native/status-bar').Ground
// (the plugin is asked for at the first word: read here first, so that a word reaches it in the same turn however busy the machine)
await import('../../web/node_modules/@capacitor/status-bar/dist/plugin.cjs.js')
/** Until the phone has been told nothing new for a while. */
const settled = async () => {
  for (let still = 0, n = -1; still < 4; still = phone.said.length === n ? still + 1 : 0) {
    n = phone.said.length
    await new Promise((r) => setTimeout(r, 10))
  }
}

describe('what is said under a layer that came after it', () => {
  let root: { render: (x: unknown) => void; unmount: () => void }
  beforeEach(async () => {
    phone.said.length = 0
    const { createRoot } = await import('../../web/node_modules/react-dom/client')
    root = createRoot(Object.assign(node(1, 'DIV'), { ownerDocument: doc }) as never) as never
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    await settled()
  })
  /** The adhkar's reading mode by its light, and a card opened from it (its viewer's own dark ground). */
  const show = async (light: Ground, card: boolean, strict: boolean) => {
    const tree = [h(ClockOver, { key: 'adhkar', ground: light, rank: OVER.layer }), card ? h(ClockOver, { key: 'card', ground: 'night', rank: OVER.layer }) : null]
    await act(async () => root.render(strict ? h(StrictMode, null, tree) : tree))
    await settled()
  }
  it.each([false, true])('the hour turns under an open card: the clock stays the card’s, and is the page’s new one once it closes (strict: %s)', async (strict) => {
    await show('night', false, strict)
    await show('night', true, strict)
    await show('paper', true, strict)
    expect(phone.said.at(-1)).toBe('DARK')
    await show('paper', false, strict)
    expect(phone.said.at(-1)).toBe('LIGHT')
    expect(phone.said).toEqual(['DARK', 'LIGHT'])
  })
})
