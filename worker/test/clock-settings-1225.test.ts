// The phone's clock (web/src/native/status-bar.ts) over a page React keeps (the review of 25 December 2026): «الإعدادات» stay
// mounted once they have been opened (App.tsx's OnceOpened), so they speak for the clock while they are open, and closed they
// say nothing over the page. Drawn by React itself; what the hook is called with is read.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const hooks = vi.hoisted(() => [] as unknown[][])
vi.mock('../../web/src/native/platform', () => ({ platform: () => 'ios', isNative: () => true, isAndroid: () => false }))
vi.mock('../../web/node_modules/@capacitor/status-bar/dist/plugin.cjs.js', () => ({ Style: { Dark: 'DARK', Light: 'LIGHT' }, Animation: { None: 'NONE' }, StatusBar: { setStyle: async () => undefined } }))
// the hook as it is, and what it is called with
vi.mock('../../web/src/native/status-bar', async (real) => {
  const m = await real<typeof import('../../web/src/native/status-bar')>()
  return { ...m, useClockOver: (...a: Parameters<typeof m.useClockOver>) => (hooks.push(a), m.useClockOver(...a)) }
})

// the least of a page's window that the settings' modules read as they load
const none = () => undefined
const store = { getItem: () => null, setItem: none, removeItem: none, clear: none, key: () => null, length: 0 }
const media = () => ({ matches: false, addEventListener: none, removeEventListener: none })
const win = Object.assign(new EventTarget(), { location: new URL('https://example.invalid/'), localStorage: store, matchMedia: media, setTimeout, clearTimeout })
for (const [k, v] of Object.entries({ window: win, location: win.location, localStorage: store, matchMedia: media, __APP_VERSION__: '1.4.0', __API_BASE__: '', __ASK_MOCK__: false, __ROOTS_DATA__: ['qul'] })) vi.stubGlobal(k, v)

const { createElement: h } = await import('../../web/node_modules/react')
const { OVER } = await import('../../web/src/native/status-bar')
beforeEach(() => void (hooks.length = 0))

describe('a page kept once it has been opened', () => {
  it('«الإعدادات» in the new design: the clock is theirs while they are open, and closed they say nothing over the page', async () => {
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { SettingsPremium } = await import('../../web/src/v2/polish/settings/SettingsPremium')
    const props = { settings: { lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look: 'mihrab' }, ...Object.fromEntries(['onClose', 'update', 'onClear', 'onSources', 'onAbout', 'onInstall', 'onLanguage', 'onReciters', 'onDownloads', 'onDemo', 'onBuild'].map((k) => [k, none])) }
    const words = (open: boolean) => {
      hooks.length = 0
      renderToStaticMarkup(h(SettingsPremium as never, { ...props, open } as never))
      return hooks.filter(([ground, rank]) => ground && rank === OVER.layer).map(([ground]) => ground)
    }
    expect(words(true)).toEqual(['night'])
    expect(words(false)).toEqual([])
  })
})
