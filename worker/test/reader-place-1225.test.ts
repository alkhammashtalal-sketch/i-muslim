// Where a sura opens and what is kept of its reading, the reader's own component and hooks run by React over a page that is
// a stand-in (the review of 25 December 2026): the ayat are boxes of three lines, the column scrolls and says so.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ---- the least of a browser: a document that React mounts on, an address, a column that scrolls
class Target {
  on = new Map<string, Set<(e: unknown) => void>>()
  addEventListener(k: string, f: (e: unknown) => void) { (this.on.get(k) ?? this.on.set(k, new Set()).get(k)!).add(f) }
  removeEventListener(k: string, f: (e: unknown) => void) { this.on.get(k)?.delete(f) }
  dispatchEvent(e: { type: string }) { for (const f of [...(this.on.get(e.type) ?? [])]) f(e); return true }
  heard = () => [...this.on].reduce((n, [, s]) => n + s.size, 0)
}
const node = (nodeType: number, nodeName: string) => Object.assign(new Target(), { nodeType, nodeName, tagName: nodeName, namespaceURI: 'http://www.w3.org/1999/xhtml', textContent: '' })
const HEAD = 200 // the sura's head over its first ayah
let AYAH = 150 // three lines of fifty
const VIEW = 800
class Column extends Target {
  dataset: Record<string, string> = {}
  clientHeight = VIEW
  clientWidth = 390
  count = 0 // the ayat drawn; 0 while a sura loads
  at = 0
  firstElementChild = {}
  tell = 0 as unknown as ReturnType<typeof setTimeout>
  get scrollHeight() { return this.count ? HEAD + this.count * AYAH + 150 : 300 }
  get scrollTop() { return this.at }
  set scrollTop(y: number) {
    const to = Math.min(Math.max(0, y), Math.max(0, this.scrollHeight - VIEW))
    if (to === this.at) return
    this.at = to
    clearTimeout(this.tell)
    this.tell = setTimeout(() => this.dispatchEvent({ type: 'scroll' }), 0)
  }
  getBoundingClientRect = () => ({ top: 0 })
  /** The sura on the page changes: another height, and the column keeps no more than it has. */
  draw(count: number) { this.count = count; this.scrollTop = this.at }
  ayah(n: number) {
    if (n < 1 || n > this.count) return null
    const y = HEAD + (n - 1) * AYAH
    return {
      getClientRects: () => [{ top: y - this.at, height: 50 }],
      scrollIntoView: ({ block }: { block: string }) => void (this.scrollTop = block === 'center' ? y + AYAH / 2 - VIEW / 2 : y - 75),
      classList: { add: () => undefined, remove: () => undefined },
    }
  }
}
const col = new Column()
/** Those told when the text takes another size. */
const sized = new Set<() => void>()
/** As a browser's: the first word comes in the next frame, with the size the text has by then, and after it one word for each new size. */
class Sizes {
  was = ''
  constructor(readonly f: (e: unknown[]) => void) {}
  tell = () => {
    const now = `${win.innerWidth} ${col.scrollHeight}`
    if (!sized.has(this.tell) || now === this.was) return
    this.was = now
    this.f([{ contentRect: { width: win.innerWidth } }])
  }
  observe() { sized.add(this.tell), setTimeout(this.tell, 16) }
  disconnect() { sized.delete(this.tell) }
}
const doc = Object.assign(node(9, '#document'), { documentElement: Object.assign(node(1, 'HTML'), { style: { setProperty: () => undefined, removeProperty: () => undefined }, dataset: {}, dir: 'rtl' }), body: node(1, 'BODY'), activeElement: null, visibilityState: 'visible', querySelector: () => null, getElementById: (id: string) => (id === 'main' ? col : (col.ayah(Number(/^a-(\d+)$/.exec(id)?.[1])) as unknown)) })
const at = { href: '', pathname: '/', search: '', hash: '', origin: 'https://example.invalid' }
const hist = { state: null as unknown, pushState: (_: unknown, __: string, url: string) => go(_, url), replaceState: (_: unknown, __: string, url: string) => go(_, url) }
const go = (state: unknown, url: string) => ((hist.state = state), void Object.assign(at, { pathname: url.split('?')[0] }))
const win = Object.assign(new Target(), { innerWidth: 390, document: doc, HTMLIFrameElement: class {}, matchMedia: () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }) })
const store = new Map<string, string>()
const mem = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size } }
vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
// React's scheduler, its turns taken by hand and its clock ours: `slow` is how long a drawing takes (ms)
const turns: (() => void)[] = []
const clock = { at: 0, slow: 0 }
for (const [k, v] of Object.entries({
  ResizeObserver: Sizes, window: Object.assign(win, { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (t: never) => clearTimeout(t) }),
  document: doc, location: at, history: hist, navigator: { onLine: true, language: 'ar', userAgent: '' }, localStorage: mem, sessionStorage: mem,
  getComputedStyle: () => ({ scrollPaddingTop: '75px' }), requestAnimationFrame: (f: () => void) => setTimeout(f, 16), cancelAnimationFrame: (t: never) => clearTimeout(t), setImmediate: (f: () => void) => turns.push(f), performance: { now: () => Date.now() + clock.at }, fetch: async () => ({ ok: false, status: 404 }), __ASK_MOCK__: false, IS_REACT_ACT_ENVIRONMENT: true,
})) vi.stubGlobal(k, v)

// ---- the page's drawing stands aside: a sura that calls the reader's own hook with what Quran.tsx gives it
type Props = { sura: number; selected?: number; scrollTo?: number; last?: number; onLoaded?: (s: unknown) => void }
const seen = vi.hoisted(() => ({ place: null as unknown, props: null as unknown, close: null as null | (() => void), nav: null as null | ((aya: number) => void), wait: 0, print: false, between: false }))
vi.mock('../../web/src/quran/SuraView', async () => {
  const { useEffect, useLayoutEffect, useState } = await import('../../web/node_modules/react')
  const { usePlayer, useReadingPlace } = await import('../../web/src/quran/read/useReader')
  const { SURA_AYAT } = await import('../../web/src/v2/reading/meta')
  const AYAT = [{ aya: 1, text: 'كلمة' }]
  return {
    SuraView: ({ sura, selected, scrollTo, last = 1, onLoaded }: Props) => {
      const [shown, setShown] = useState(false)
      // its ayat leave the page as it goes, in the drawing itself (long, on a slow phone)
      useLayoutEffect(() => () => (col.draw(0), void (clock.at += clock.slow)), [])
      // a frame after the ayat are drawn and before the reader goes to its place, the column's return to its top told in it
      useLayoutEffect(() => { if (shown && seen.between) col.dispatchEvent({ type: 'scroll' }) }, [shown])
      // the text comes a moment after the page; it is on it before the hook's own effects run
      useEffect(() => {
        const t = setTimeout(() => (col.draw(SURA_AYAT[sura]), setShown(true), onLoaded?.({ n: sura, name: 'س', ayat: Array.from({ length: SURA_AYAT[sura] }) })), seen.wait)
        return () => clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [])
      const place = useReadingPlace({ sura, ayat: shown ? SURA_AYAT[sura] : 0, shown, drawn: 'x', tracked: shown, link: scrollTo, last, selected })
      usePlayer({ sura, ayat: AYAT, live: place.live })
      seen.place = place
      seen.props = { sura, scrollTo, last }
      return null
    },
  }
})
vi.mock('../../web/src/quran/AyahSheet', () => ({ AyahSheet: ({ onClose, onNav }: { onClose: () => void; onNav: (aya: number) => void }) => ((seen.close = onClose), (seen.nav = onNav), null) }))
vi.mock('../../web/src/quran/QuranIndex', () => ({ QuranIndex: () => null }))
vi.mock('../../web/src/quran/mushaf/MushafReader', () => ({ MushafReader: () => null, startPage: () => 1 }))
vi.mock('../../web/src/quran/mushaf/pages', () => ({ useEditionReady: () => seen.print, knownReady: () => false }))
vi.mock('../../web/src/quran/mushaf/indopak', () => ({ indopak: () => ({ loaded: () => true }), useIndopakPackage: () => ({ status: 'none' }) }))
for (const f of ['v2/reading/Reciters', 'v2/reading/Downloads', 'v2/reading/ReaderDisplay', 'v2/reading/Saved', 'v2/reading/Ward', 'quran/mushaf/SearchPage', 'quran/mushaf/HifzViews'])
  vi.doMock(`../../web/src/${f}`, () => ({ Reciters: () => null, DownloadsPage: () => null, ReaderDisplayPage: () => null, Saved: () => null, Ward: () => null, SearchPage: () => null, HifzPlan: () => null }))

const { act, createElement: h } = await import('../../web/node_modules/react')
const { createRoot } = await import('../../web/node_modules/react-dom/client')
const { Quran } = await import('../../web/src/quran/Quran')
const { navigate, useRoute } = await import('../../web/src/quran/route')
const { lastPlace, rememberPlace } = await import('../../web/src/quran/read/places')
const { openPlace } = await import('../../web/src/quran/read/open-place')
const { setEdition } = await import('../../web/src/quran/mushaf/editions')
const { loadPrefs, savePrefs } = await import('../../web/src/quran/prefs')
const { whereOf } = await import('../../web/src/quran/read/model')
const { SURA_AYAT } = await import('../../web/src/v2/reading/meta')

const App = () => {
  const r = useRoute()
  return r.view === 'quran' ? h(Quran, { sura: r.sura, aya: r.aya, onAsk: () => undefined, onReport: () => undefined } as never) : null
}
let before: number[]
let root: { render: (x: unknown) => void; unmount: () => void }
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const to = async (path: string, replace = false) => {
  await act(async () => navigate(path, { replace }))
  await wait(50)
}
/** The ayah whose first line stands at the top of the reading, or in the middle of the screen. */
const top = () => (col.at === 0 ? 1 : (col.at + 75 - HEAD) / AYAH + 1)
const middle = () => (col.at + VIEW / 2 - AYAH / 2 - HEAD) / AYAH + 1
const live = () => (seen.place as { live: { get: () => { aya: number } } }).live.get().aya
/** The reader's finger moves the page to an ayah. */
const read = async (n: number) => {
  await act(async () => {
    col.dispatchEvent({ type: 'touchmove' })
    col.scrollTop = HEAD + (n - 1) * AYAH - 75
  })
  await wait(100)
}

beforeEach(async () => {
  store.clear()
  at.pathname = '/quran'
  seen.wait = 0
  win.innerWidth = 390
  AYAH = 150
  col.draw(0)
  before = [col.heard(), win.heard()]
  root = createRoot(Object.assign(node(1, 'DIV'), { ownerDocument: doc }) as never) as never
  await act(async () => root.render(h(App)))
})
afterEach(async () => {
  await act(async () => root.unmount())
  expect([col.heard(), win.heard()], 'nothing listens after the page has gone').toEqual(before)
})

describe('where a sura opens', () => {
  it('at its own last place, at its start when it has none, at the ayah its link names', async () => {
    rememberPlace(3, 50, false)
    await to('/quran/3')
    expect([top(), live()]).toEqual([50, 50])
    await to('/quran')
    await to('/quran/4')
    expect([top(), live()]).toEqual([1, 1])
    await to('/quran')
    await to('/quran/2/142')
    expect([middle(), live()]).toEqual([142, 140]) // (the middle of the screen; two ayat stand over it)
  })
  it.each([
    ['a sura with a place of its own', 3, 50],
    ['a sura never opened', 4, 1],
  ])('straight from one sura to another (the recitation goes on to the next; a sura found in the phone’s search): %s', async (_, sura, want) => {
    rememberPlace(3, 50, false)
    // al-Baqara opened by a link at an ayah (a juz, the wird, a bookmark), its panel closed, and read on
    await to('/quran/2/142')
    await act(async () => seen.close!())
    await wait(50)
    expect(at.pathname).toBe('/quran/2')
    await to(`/quran/${sura}`)
    expect([top(), live()]).toEqual([want, want])
  })
})

// A slow phone tells of the page's own scroll late: 636 to 3256 ms on the iPhone's simulator (run 52338277153), where the text grew shorter as its
// font came in, most often before the telling. The scroll was taken for the reader's, and the place kept went on by itself at each opening.
// The cases of the independent review of 28 December (review-reader-place-1228.md).
describe('a phone that tells of the page’s own scroll late', () => {
  const quiet = () => clearTimeout(col.tell)
  const tell = () => col.dispatchEvent({ type: 'scroll' })
  /** The font comes: every ayah shorter (12324 px of text to 11232 there), and the browser keeps the column inside what it now has. */
  const font = () => {
    AYAH = 137
    col.at = Math.min(col.at, Math.max(0, col.scrollHeight - VIEW))
  }
  const sizes = () => { for (const f of [...sized]) f() }
  const drawn = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)))
  const barsAway = () => (seen.place as { live: { get: () => { hidden: boolean } } }).live.get().hidden

  for (const [sura, aya] of [[18, 22], [2, 142], [18, 95], [18, 105], [2, 255], [2, 270]] as const)
    it.each(['the font first, then the telling', 'the telling first, then the font'])(`${sura}:${aya} opened, nothing read: still there, and still the place kept (%s)`, async (order) => {
      rememberPlace(sura, aya, false)
      await act(async () => navigate(`/quran/${sura}`))
      await drawn()
      await drawn()
      quiet()
      clock.at += 955
      await act(async () => {
        if (order.startsWith('the font')) (font(), tell(), await vi.advanceTimersByTimeAsync(16), sizes())
        else (tell(), await vi.advanceTimersByTimeAsync(300), font(), sizes())
      })
      quiet()
      clock.at += 955
      await act(async () => tell())
      await wait(1500)
      expect(lastPlace(sura)).toBe(aya)
      // its first line at the top, or as near as the column's end lets it
      expect(top()).toBeCloseTo(Math.min(aya, (col.scrollHeight - VIEW + 75 - HEAD) / AYAH + 1), 5)
      // and what is read after it is the reader's: a few ayat back
      await read(aya - 6)
      await wait(1300)
      expect(lastPlace(sura)).toBe(aya - 6)
    })

  it('near a sura’s end, the foot of the page shorter by a little after the opening', async () => {
    rememberPlace(18, 108, false)
    await act(async () => navigate('/quran/18'))
    await drawn()
    quiet()
    clock.at += 955
    AYAH -= 0.1
    col.at = col.scrollHeight - VIEW
    await act(async () => tell())
    await wait(1500)
    expect(lastPlace(18)).toBe(108)
  })

  it('straight from a sura that was read to one whose place is on its last screen, nothing late: its place is not its start', async () => {
    await to('/quran/2')
    await read(100)
    await wait(1300)
    rememberPlace(18, 108, false)
    await to('/quran/18')
    await wait(1500)
    expect([lastPlace(18), lastPlace(2)]).toEqual([108, 100])
  })

  it.each([[18, 108], [18, 60], [2, 285]])('%i:%i, the column’s return to its top told between the drawing of the ayat and the going to the place', async (sura, aya) => {
    rememberPlace(sura, aya, false)
    seen.between = true
    await to(`/quran/${sura}`)
    await wait(1500)
    seen.between = false
    expect(lastPlace(sura)).toBe(aya)
  })

  it.each([0, 1200])('the ayah’s panel, on to the next ayat (told %i ms late): the bars stay, and the place kept is the last ayah gone to', async (late) => {
    await to('/quran/18/60')
    await wait(1300)
    clock.at += 5000
    for (const n of [61, 62, 63]) {
      await act(async () => seen.nav!(n))
      quiet()
      clock.at += late
      await act(async () => tell())
      await wait(1300)
    }
    expect([barsAway(), lastPlace(18), loadPrefs().last?.aya]).toEqual([false, 63, 63])
  })

  it('turned far into a long sura, and told of it late: the ayah that was read', async () => {
    await to('/quran/2')
    await read(250)
    await wait(1300)
    await act(async () => {
      win.innerWidth = 844
      win.dispatchEvent({ type: 'resize' })
      AYAH = 75
      col.at = Math.min(col.at, col.scrollHeight - VIEW)
      clock.at += 900
      tell()
      await vi.advanceTimersByTimeAsync(16)
      sizes()
    })
    await wait(1500)
    expect([top(), lastPlace(2)]).toEqual([250, 250])
  })

  it('a finger that goes a little and comes back, then reads on: the reader’s all the while', async () => {
    rememberPlace(18, 60, false)
    await to('/quran/18')
    clock.at += 5000
    const was = col.at
    await act(async () => (col.dispatchEvent({ type: 'touchmove' }), void (col.scrollTop = was + 40)))
    await wait(30)
    await act(async () => void (col.scrollTop = was))
    await wait(30)
    await read(62)
    await wait(1300)
    expect(lastPlace(18)).toBe(62)
  })
})

describe('a phone turned while a sura is read (Android; an iPad)', () => {
  /** The text wider, its ayat of `ayah` px. In the HTML standard's order: «resize», where the app measures its page
   *  (components/bleed.ts), so that the browser takes the column back to what it now has; that scroll; a frame; and only then
   *  the text's new size. */
  const turn = async (width: number, ayah: number) => {
    await act(async () => {
      win.innerWidth = width
      AYAH = ayah
      const was = col.at
      win.dispatchEvent({ type: 'resize' })
      col.scrollTop = was
      clearTimeout(col.tell)
      if (col.at !== was) col.dispatchEvent({ type: 'scroll' })
      await vi.advanceTimersByTimeAsync(16)
      for (const f of [...sized]) f()
    })
    await wait(100)
  }
  it.each([40, 140, 200, 250])('ayah %i of al-Baqara stays at the top, there and back, and is the place kept', async (n) => {
    await to('/quran/2')
    await read(n)
    await turn(844, 75)
    expect([top(), live()]).toEqual([n, n])
    await turn(390, 150)
    expect([top(), live()]).toEqual([n, n])
    await wait(1300)
    expect(lastPlace(2)).toBe(n)
  })
})

describe('a page of the mushaf where no print is drawn', () => {
  it('its first ayah at the top of the text, and no ayah’s panel over it: «ابدأ المراجعة», a memorised page', async () => {
    seen.close = null
    rememberPlace(4, 100, false)
    for (const [page, sura, aya] of [[78, 4, 7], [604, 112, 1], [77, 4, 1], [3, 2, 6]]) {
      await to(`/quran/page/${page}`)
      expect([page, at.pathname, top(), live()]).toEqual([page, `/quran/${sura}`, aya, aya])
      expect(seen.close, `page ${page}: no panel`).toBeNull()
      await to('/quran')
    }
    // a link to an ayah has its panel, as before
    await to('/quran/4/7')
    expect(seen.close).not.toBeNull()
  })
  it('a word found is opened at its own ayah there, on its page where a print is drawn', () => {
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/quran/mushaf/SearchPage.tsx'), 'utf8')
    expect(src).toContain('navigate(pagesHere() ? mushafPagePath(h.page) : quranPath(h.sura, h.aya))')
  })
})

describe('a place asked for: the day’s portion, a quarter of a juz, a bookmark (the coordinator, 25 December, item 16)', () => {
  const opened = async (lang: string, sura: number, aya: number) => {
    await act(async () => openPlace(lang, sura, aya))
    await wait(50)
    return [at.pathname, top(), live()]
  }
  afterEach(() => setEdition('text'))
  it('its ayah at the top of the text, no panel over it, and it is the place kept', async () => {
    rememberPlace(2, 7, false)
    seen.close = null
    expect(await opened('ar', 2, 142)).toEqual(['/quran/2', 142, 142])
    expect(seen.close, 'no panel').toBeNull()
    expect([lastPlace(2), loadPrefs().last]).toEqual([142, { sura: 2, aya: 142 }])
    await to('/quran')
    expect(await opened('en', 18, 1)).toEqual(['/quran/18', 1, 1])
    expect(seen.close, 'no panel').toBeNull()
  })
  it('a print chosen that cannot be drawn here: the very ayah in the text, not the first of its page', async () => {
    setEdition('v4')
    seen.close = null
    expect(await opened('ar', 2, 143)).toEqual(['/quran/2', 143, 143]) // (its page, 22, begins at 142)
    expect(seen.close, 'no panel').toBeNull()
    // …and the page alone, asked for after it, at its own first ayah
    await to('/quran')
    await to('/quran/page/22')
    expect([at.pathname, top(), live()]).toEqual(['/quran/2', 142, 142])
  })
  it('a print chosen and drawn: its page, by the reading mode; ayah by ayah, the text', async () => {
    setEdition('v4')
    const asked = () => [at.pathname, (hist.state as { place?: number[] } | null)?.place]
    openPlace('ar', 2, 143)
    expect(asked()).toEqual(['/quran/page/22', [2, 143]])
    savePrefs({ mode: 'ayah' })
    openPlace('ar', 2, 143)
    expect(asked()).toEqual(['/quran/2', undefined])
    savePrefs({ mode: 'mushaf' })
    openPlace('en', 2, 143)
    expect(asked()).toEqual(['/quran/page/22', [2, 143]])
    await wait(50)
  })
  it.each([
    ['«آية آية»', () => savePrefs({ mode: 'ayah' })],
    ['«نص المصحف بلا صفحات»', () => setEdition('text')],
  ])('from a print at the sura’s own address, its page not turned, by %s: the text at the page on the screen, not at a place kept before', async (_, leave) => {
    rememberPlace(2, 200, false)
    setEdition('v4')
    seen.print = true
    await to('/quran/2') // the print, at the sura's first page
    await act(async () => (leave(), openPlace('ar', 2, 1)))
    await wait(50)
    seen.print = false
    expect([at.pathname, top(), live(), lastPlace(2)]).toEqual(['/quran/2', 1, 1, 1])
  })
  it('every such button in every look goes this way; a note, whose words are in the panel, by the ayah’s link', () => {
    const src = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src', f), 'utf8')
    for (const [f, n] of [['v2/reading/Ward.tsx', 2], ['v2/wird/WirdCard.tsx', 1], ['v2/wird/WirdPlan.tsx', 1], ['v2/wird/FiveMinutes.tsx', 1], ['v2/polish/goals/WirdPlanPremium.tsx', 1], ['theme/plan/PlanInk.tsx', 1], ['v2/daily/ramadan/parts/RamadanParts.tsx', 2], ['theme/library/IndexInk.tsx', 1], ['quran/mushaf/MushafReader.tsx', 1], ['quran/mushaf/MushafSheets.tsx', 1]] as const)
      expect((src(f).match(/openPlace\(lang, /g) ?? []).length, f).toBe(n)
    for (const f of ['v2/reading/JuzIndex.tsx', 'v2/reading/Saved.tsx', 'v2/polish/ask/SavedWithAnswers.tsx']) expect((src(f).match(/<ReaderLink [^>]*place=\{\[/g) ?? []).length, f).toBe(1)
    const byLink = ['v2/reading', 'v2/wird', 'v2/polish/goals', 'v2/daily/ramadan', 'theme/plan'].flatMap((d) => (fs.readdirSync(path.resolve(import.meta.dirname, '../../web/src', d), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => src(`${d}/${f}`).match(/navigate\(quranPath\([^)]*\)\)/g) ?? []))
    // («استمع إليها مرتين» of the five minutes: to its panel, where the listening is; the coordinator, 26 December 2026 22:30, 3)
    expect(byLink.sort()).toEqual(['navigate(quranPath(2, 184))', 'navigate(quranPath(held.from[0], held.from[1]))'])
    // «محفوظاتي» of «حبر»: a place as well, whose address goes on naming its ayah (26 December 2026)
    expect((src('theme/reader/SavedInk.tsx').match(/openAyahPlace\(lang, /g) ?? []).length).toBe(1)
  })
})

describe('the recitation going on to the next sura', () => {
  const next = async (sura: number) => {
    await act(async () => void win.dispatchEvent({ type: 'recitation-next-sura', detail: { sura } } as never))
    await wait(50)
  }
  it('the page of the sura that ended follows it, to the next one’s start', async () => {
    await to('/quran/2/142')
    await act(async () => seen.close!())
    await wait(50)
    await next(3)
    expect([at.pathname, top(), live()]).toEqual(['/quran/3', 1, 1])
  })
  it('a page where another sura is being read stays', async () => {
    await to('/quran/18')
    await read(60)
    await next(3)
    expect([at.pathname, top(), live()]).toEqual(['/quran/18', 60, 60])
  })
})

describe('what is kept', () => {
  it('the ayah at the top, once at rest and at once on leaving; a sura read to its end begins again', async () => {
    await to('/quran/2')
    await read(100)
    expect(lastPlace(2)).toBe(1) // not while it moves
    await wait(1300)
    expect([lastPlace(2), loadPrefs().last]).toEqual([100, { sura: 2, aya: 100 }])
    await read(120)
    await to('/quran')
    expect(lastPlace(2)).toBe(120)
    await to('/quran/2')
    expect([top(), live()]).toEqual([120, 120])
    await read(400)
    await to('/quran')
    expect(lastPlace(2)).toBe(1)
  })
  it('a quick change of sura, before the first has come: nothing of the one in the other', async () => {
    rememberPlace(18, 60, false)
    rememberPlace(36, 40, false)
    seen.wait = 400
    await to('/quran/18')
    await to('/quran')
    await to('/quran/36')
    await wait(3000)
    expect([top(), live()]).toEqual([40, 40])
    expect([lastPlace(18), lastPlace(36)]).toEqual([60, 40])
  })
  it('a page changed from outside (an alert, a widget, the phone’s search) on a slow phone: a frame before React has cleaned up', async () => {
    await to('/quran/2')
    await read(100)
    await wait(1300)
    expect(lastPlace(2)).toBe(100)
    const g = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    g.IS_REACT_ACT_ENVIRONMENT = false
    clock.slow = 30
    try {
      navigate('/quran') // no tap of React's own: its clean-up waits for a turn of its own
      for (let i = 0; i < 5; i++) await Promise.resolve()
      expect(turns.length).toBe(1)
      turns.shift()!() // the drawing: the sura is gone from the page
      expect([col.count, turns.length]).toEqual([0, 1]) // …and the clean-up still to come
      await vi.advanceTimersByTimeAsync(40) // a frame: the column says that it has moved
      while (turns.length) turns.shift()!()
    } finally {
      clock.slow = 0
      g.IS_REACT_ACT_ENVIRONMENT = true
    }
    expect(lastPlace(2)).toBe(100)
  })
})

describe('the page and the juz said at the top', () => {
  // the Madinah mushaf's own: where each juz begins, and the page on which each juz and each sura begins
  const JUZ = '1:1 2:142 2:253 3:93 4:24 4:148 5:82 6:111 7:88 8:41 9:93 11:6 12:53 15:1 17:1 18:75 21:1 23:1 25:21 27:56 29:46 33:31 36:28 39:32 41:47 46:1 51:31 58:1 67:1 78:1'.split(' ').map((x) => x.split(':').map(Number))
  const JUZ_PAGE = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582]
  const SURA_PAGE = [1, 2, 50, 77, 106, 128, 151, 177, 187, 208, 221, 235, 249, 255, 262, 267, 282, 293, 305, 312, 322, 332, 342, 350, 359, 367, 377, 385, 396, 404, 411, 415, 418, 428, 434, 440, 446, 453, 458, 467, 477, 483, 489, 496, 499, 502, 507, 511, 515, 518, 520, 523, 526, 528, 531, 534, 537, 542, 545, 549, 551, 553, 554, 556, 558, 560, 562, 564, 566, 568, 570, 572, 574, 575, 577, 578, 580, 582, 583, 585, 586, 587, 587, 589, 590, 591, 591, 592, 593, 594, 595, 595, 596, 596, 597, 597, 598, 598, 599, 599, 600, 600, 601, 601, 601, 602, 602, 602, 603, 603, 603, 604, 604, 604]
  it('at the first and the last ayah of every juz', () => {
    JUZ.forEach(([s, a], i) => {
      expect(whereOf(s, a)).toEqual({ aya: a, page: JUZ_PAGE[i], juz: i + 1 })
      if (i) expect(whereOf(a > 1 ? s : s - 1, a > 1 ? a - 1 : SURA_AYAT[s - 1]).juz).toBe(i)
    })
    expect(whereOf(114, 6)).toEqual({ aya: 6, page: 604, juz: 30 })
  })
  it('at the first and the last ayah of every sura', () => {
    for (let s = 1; s <= 114; s++) {
      const last = SURA_AYAT[s]
      const juz = (a: number) => JUZ.filter(([js, ja]) => js < s || (js === s && ja <= a)).length
      expect([s, whereOf(s, 1)]).toEqual([s, { aya: 1, page: SURA_PAGE[s - 1], juz: juz(1) }])
      const end = whereOf(s, last)
      expect([s, end.juz]).toEqual([s, juz(last)])
      expect(end.page).toBeLessThanOrEqual(SURA_PAGE[s] ?? 604)
      expect(end.page).toBeGreaterThanOrEqual((SURA_PAGE[s] ?? 605) - 1)
    }
  })
})
