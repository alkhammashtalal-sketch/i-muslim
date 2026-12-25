// A late part (React's lazy) that comes while a sheet stands open is waited for by itself. With no boundary of its own the
// whole page round it waits: React hides it for 0.3 s at the least, the sheet in it closed in the reader's hand.
//   - «أهدافي», in the phones' apps: the first reminder of an adhkar goal brings the question which of two reminders stays;
//   - the settings: a look's picture that is drawn live brings the home's own page.
// The page is a stand-in (as in sheet-focus-1225.test.ts); the goals page, its sheet and the picture's maker are the app's.
import { expect, it, vi } from 'vitest'

class El {
  [k: string]: unknown
  nodeType = 1
  namespaceURI = 'http://www.w3.org/1999/xhtml'
  style = { setProperty: () => undefined }
  open = false
  closes = 0
  parentNode: El | null = null
  kids: El[] = []
  at: Record<string, string> = {}
  constructor(readonly nodeName: string) {}
  get tagName() { return this.nodeName }
  get ownerDocument() { return doc }
  addEventListener() {}
  removeEventListener() {}
  setAttribute(k: string, v: unknown) { this.at[k] = String(v) }
  removeAttribute(k: string) { delete this.at[k] }
  hasAttribute(k: string) { return k in this.at }
  set textContent(_: string) { this.kids = [] }
  appendChild(c: El) { return this.insertBefore(c, null) }
  insertBefore(c: El, b: El | null) {
    const i = b ? this.kids.indexOf(b) : -1
    this.kids.splice(i < 0 ? this.kids.length : i, 0, c)
    return (c.parentNode = this), c
  }
  removeChild(c: El) { return (this.kids = this.kids.filter((x) => x !== c)), (c.parentNode = null), c }
  all(): El[] { return [this, ...this.kids.flatMap((k) => k.all())] }
  focus() {}
  showModal() { this.open = true }
  close() { this.open = false; this.closes++ }
  querySelector() { return null }
  getBoundingClientRect() { return { top: 0 } }
}
const make = (_: unknown, name?: string) => new El((name ?? String(_)).toUpperCase())
const none = () => undefined
const doc: Record<string, unknown> = { nodeType: 9, createElement: (n: string) => make(n), createElementNS: make, createTextNode: () => make('#text'), addEventListener: none, removeEventListener: none }
const body = (doc.body = doc.documentElement = new El('BODY'))
const kept = new Map<string, string>()
const localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k), key: () => null, length: 0 }
const window = (doc.defaultView = { document: doc, localStorage, HTMLIFrameElement: class {}, addEventListener: none, removeEventListener: none, dispatchEvent: () => true })
class Seen {
  constructor(readonly tell: (l: { isIntersecting: boolean }[]) => void) {}
  observe() { queueMicrotask(() => this.tell([{ isIntersecting: true }])) }
  disconnect() {}
}
for (const [k, v] of Object.entries({ window, document: doc, localStorage, IntersectionObserver: Seen, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(k, v)

const nothing = () => null
vi.mock('../../web/src/native/platform', async (real) => ({ ...(await real<object>()), platform: () => 'ios', isNative: () => true, isAndroid: () => false }))
vi.mock('../../web/src/native/device', () => ({ applyGoalReminders: async () => 'ok', applyAdhkarReminders: async () => 'ok', rescheduleAlerts: async () => undefined }))
vi.mock('../../web/src/native/goal-device', () => ({ GoalReminders: { alarmStatus: async () => ({ supported: false }) } }))
vi.mock('../../web/src/components/Ornaments', () => ({ Tashjir: () => null }))
vi.mock('../../web/src/v2/use-ink', () => ({ useInk: () => () => undefined }))
vi.mock('../../web/src/v2/daily/Screen', () => ({ Screen: (p: { children: unknown }) => p.children, Privacy: () => null }))
vi.mock('../../web/src/v2/daily/Prayed', () => ({ PrayedCard: () => null }))
vi.mock('../../web/src/v2/wird/Qada', () => ({ QadaCard: () => null, RamadanFastCard: () => null }))
vi.mock('../../web/src/v2/wird/HifzLinks', () => ({ HifzLinks: () => null }))
vi.mock('../../web/src/native/SoundRows', () => ({ SoundRows: () => null }))
vi.mock('../../web/src/v2/home/builder/thumb-text', () => ({ ThumbWords: () => null, useThumbWords: () => ({ words: {}, phase: 'day' }), useWidth: (_: unknown, w: number) => w }))

const { act, createElement: h, lazy, Suspense } = await import('../../web/node_modules/react')
const { createRoot } = await import('../../web/node_modules/react-dom/client')
const { loadGoals, saveGoals } = await import('../../web/src/daily/goals')
const { Goals } = await import('../../web/src/v2/daily/Goals')
const { Thumb, ThumbFactory } = await import('../../web/src/v2/home/builder/Thumbs')
const { lookOf } = await import('../../web/src/v2/home/sections/registry')

const wait = (ms: number) => act(async () => new Promise<void>((r) => setTimeout(r, ms)))
const by = (id: string) => body.all().find((e) => e.at['data-testid'] === id)!
const press = (id: string) => act(async () => { const e = by(id); (e[Object.keys(e).find((k) => k.startsWith('__reactProps$'))!] as { onClick: () => void }).onClick() })

it('the first reminder of «أذكار الصباح», turned on in its sheet: the sheet stays open in the hand', async () => {
  saveGoals([{ id: 'g1', title: 'أذكار الصباح', createdAt: '2026-12-25', doneDays: [], target: 30, adhkar: 'morning' }])
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  await act(async () => root.render(h(Goals)))
  await vi.waitFor(async () => (await wait(50), expect(!!by('goal-remind')).toBe(true)), 15000)
  await press('goal-remind')
  const sheet = () => body.all().find((e) => e.nodeName === 'DIALOG' && e.open)
  const opened = sheet()!
  expect(!!opened).toBe(true)
  await press('goal-reminder-on')
  await wait(400)
  expect(loadGoals()[0].reminder?.on, 'the reminder is on').toBe(true)
  expect([opened.open, opened.closes]).toEqual([true, 0])
  await act(async () => root.render(null))
}, 20000)

it('a look’s picture drawn live waits for the home’s own file by itself, and what it is drawn for stands', async () => {
  const Home = lazy(() => new Promise<{ default: () => null }>((ok) => setTimeout(() => ok({ default: nothing }), 60))) as never
  const root = createRoot(body.appendChild(new El('DIV')) as never)
  const def = lookOf('mihrab', { hero: 'mihrab-iwan' }) // an arch the reader changed: no ready picture of it
  const drawn = vi.fn(() => h(Home))
  await act(async () => root.render(h(Suspense, { fallback: h('i') }, h('b'), h(Thumb, { def, section: 'page', lang: 'ar', w: 144, h: 208 }), h(ThumbFactory, { page: drawn }))))
  await wait(20)
  expect(drawn).toHaveBeenCalledWith(def)
  expect(body.all().some((e) => e.nodeName === 'I'), 'the settings hidden while it waits').toBe(false)
  await act(async () => root.render(null))
})
