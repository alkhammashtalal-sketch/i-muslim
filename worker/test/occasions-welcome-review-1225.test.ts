// What the independent review of the welcome page in an occasion found (relay/w1/0072-review-queue/review-occ-word-1225.md):
//   - an ornament's file that cannot be read (the web, a first visit in Ramadan on a line that drops) took the whole app with it;
//   - the welcome page never took the server's word: an Eid announced last evening was not on it in the morning, and one left open from
//     Ramadan kept its lanterns on the Eid (repaired on the branch itself, b32f0e86b; its unit here);
//   - a Ramadan named last year, still in the server's file, was taken for this year's;
//   - a place whose day is still the one before the phone's (London on a phone kept at Riyadh's time) had its night of doubt ended at once;
//   - with no place the card said «يبقى على رمضان يومان» on the evening Ramadan may begin with;
//   - the lamps' waking ran under the launch screen.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hijriFileAt } from '../src/hijri-file'
import { bleedOf } from '../../web/src/components/bleed'
import { PLACE_EVENT } from '../../web/src/daily/location'
import { eidsOf } from '../../web/src/occasions/eid-rule'
import { byCalendar, cardHijri } from '../../web/src/v2/home/occasions'
import { alive } from './alive-1225'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('an ornament whose file cannot be read', () => {
  // the least of a document that React mounts on (what is drawn here draws nothing)
  const node = (nodeType: number, nodeName: string) => Object.assign(new EventTarget(), { nodeType, nodeName, tagName: nodeName, namespaceURI: 'http://www.w3.org/1999/xhtml', textContent: '' })
  const doc = Object.assign(node(9, '#document'), { documentElement: node(1, 'HTML'), body: node(1, 'BODY'), activeElement: null, visibilityState: 'visible' })
  let win: EventTarget
  beforeEach(() => {
    win = Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {}, setTimeout, clearTimeout })
    for (const [k, v] of Object.entries({ window: win, document: doc, navigator: { onLine: true }, IS_REACT_ACT_ENVIRONMENT: true })) vi.stubGlobal(k, v)
  })
  afterEach(() => vi.unstubAllGlobals())
  const LOST = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))

  /** A page's own line for its ornament (`const X = … lazy(…) : null`), its file's import given here. */
  const lineOf = async (f: string, X: string, load: () => Promise<unknown>) => {
    const line = read(f).match(new RegExp(`\\nconst ${X} = [^\\n]*? \\? (lazy\\(.*\\)) : null\\n`))![1]
    expect(line, f).toMatch(/import\('[^']+'\)/)
    const [{ lazy }, screens] = await Promise.all([import('../../web/node_modules/react'), import('../../web/src/lazy-screens')])
    const names = Object.keys(screens)
    return new Function('lazy', 'load', ...names, `return ${line.replace(/import\('[^']+'\)/, 'load()')}`)(lazy, load, ...names.map((n) => (screens as Record<string, unknown>)[n])) as never
  }
  /** A page with that ornament on it, mounted by React itself: whether the page stands, and whether the ornament was drawn. */
  const page = async (Ornament: never) => {
    const { act, createElement: h, Suspense, useEffect } = await import('../../web/node_modules/react')
    const { createRoot } = await import('../../web/node_modules/react-dom/client')
    const at = { stands: false, lost: 0 }
    const Page = () => {
      useEffect(() => {
        at.stands = true
        return () => void (at.stands = false)
      }, [])
      return h(Suspense, { fallback: null }, h(Ornament))
    }
    const root = createRoot(Object.assign(node(1, 'DIV'), { ownerDocument: doc }) as never, { onUncaughtError: () => void at.lost++ })
    await act(async () => root.render(h(Page)))
    await act(async () => new Promise((r) => setTimeout(r, 5)))
    return { at, act, end: () => act(async () => root.unmount()) }
  }

  it.each([
    ['web/src/v2/welcome/Welcome.tsx', 'WelcomeOccasion'],
    ['web/src/v2/home/mihrab/MihrabHome.tsx', 'Hangings'],
    ['web/src/theme/occasions/OccasionInk.tsx', 'Hangings'],
    ['web/src/v2/polish/times/OccasionPremium.tsx', 'Stars'],
    ['web/src/v2/polish/times/RamadanPremium.tsx', 'Lanterns'],
  ])('%s: the page stands without it', async (f, X) => {
    const p = await page(await lineOf(f, X, LOST))
    expect(p.at).toEqual({ stands: true, lost: 0 })
    await p.end()
  })
  it('one that comes is drawn, and with no connection it is waited for', async () => {
    let drawn = 0
    const file = { default: () => (drawn++, null) }
    const a = await page(await lineOf('web/src/v2/welcome/Welcome.tsx', 'WelcomeOccasion', async () => file))
    expect([a.at.stands, drawn > 0]).toEqual([true, true])
    await a.end()
    drawn = 0
    ;(navigator as { onLine: boolean }).onLine = false
    let asked = 0
    const b = await page(await lineOf('web/src/v2/welcome/Welcome.tsx', 'WelcomeOccasion', () => (asked++ ? Promise.resolve(file) : LOST())))
    expect([b.at.stands, asked, drawn]).toEqual([true, 1, 0])
    await b.act(async () => void win.dispatchEvent(new Event('online')))
    await b.act(async () => new Promise((r) => setTimeout(r, 5)))
    expect([b.at.stands, asked, drawn > 0]).toEqual([true, 2, true])
    await b.end()
  })
})

describe('the welcome page takes the server’s word (App.tsx)', () => {
  const FILE = JSON.parse(read('web/public/config/hijri.json')) as { occasions: Record<string, object> }
  const file = (fitr?: string) => JSON.stringify({ ...FILE, months: { '1448-09': 0 }, occasions: { ...FILE.occasions, ...(fitr ? { eidFitr: { on: true, date: fitr, zones: ['Asia/Riyadh'] } } : {}) } })
  // Ramadan 1448 has twenty-nine days in the calendar; its Eid announced on the evening of the twenty-ninth
  const SAID = [['2026-01-01T00:00:00Z', file()], ['2027-03-08T19:30:00+03:00', file('2027-03-09')]] as const
  const kept = new Map<string, string>()
  const ZONE = process.env.TZ
  beforeEach(() => {
    process.env.TZ = 'Asia/Riyadh'
    kept.clear()
    kept.set('muslim.place.v1', JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }))
    vi.stubEnv('VITE_OCC_LANTERNS', 'on')
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('fetch', async () => new Response(hijriFileAt(SAID.filter(([t]) => Date.parse(t) <= Date.now()).at(-1)![1], Date.now()), { headers: { 'content-type': 'application/json' } }))
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
  afterAll(() => {
    if (ZONE === undefined) delete process.env.TZ
    else process.env.TZ = ZONE
  })

  /** App.tsx's own lines that tell the store of the launch, of each screen and of each return, run as the built app runs them: once
   *  (React's StrictMode runs an effect twice in a development build alone, where the second is taken for a change of screen). */
  async function app() {
    vi.resetModules()
    const [react, store, daily] = await Promise.all([import('../../web/node_modules/react'), import('../../web/src/occasions/occasion-store'), import('../../web/src/v2/daily/store')])
    const src = read('web/src/App.tsx')
    const from = src.indexOf('  const atRest = !welcome && ')
    const back = src.indexOf("void refreshOccasions('resume'", from)
    const end = '\n  }, [])\n'
    expect([from > 0, back > from], 'App.tsx’s lines').toEqual([true, true])
    const lines = src.slice(from, src.indexOf(end, back) + end.length)
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    let word: Promise<unknown> = Promise.resolve()
    const tell = (...a: Parameters<typeof store.refreshOccasions>) => (word = store.refreshOccasions(...a))
    const run = new Function('useRef', 'useEffect', 'refreshOccasions', 'document', 'location', 'welcome', 'view', 'route', 'turns', 'draft', 'homeVoice', 'sheet', 'building', 'aboutSource', 'welcomeUp', lines)
    // and its own words for the welcome that stands, not under the language list
    const own = (name: string) => src.match(new RegExp(`\\n  const ${name} = ([^\\n]+)\\n`))![1]
    const up = new Function('welcome', 'view', 'route', `const inLang = ${own('inLang')}\nreturn ${own('welcomeUp')}`)
    const hooks = alive(react)
    const at = async (iso: string) => {
      vi.setSystemTime(new Date(iso))
      daily.forgetGlobalOffset() // (the file kept is a day old by then: the store asks again by its own clock)
    }
    const shown = async () => (await word, store.shownOccasions().join('+'))
    return {
      /** `page`: the route's; a reading is a page of its own, the language list one over the welcome. */
      draw: async (iso: string, welcome: string | null, page = 'chat') => {
        await at(iso)
        const route = { view: page }
        hooks.draw(() => run(react.useRef, react.useEffect, tell, doc, { pathname: page === 'chat' ? '/' : `/${page}` }, welcome, 'chat', route, [], null, false, null, false, null, up(welcome, 'chat', route)))
        return shown()
      },
      back: async (iso: string) => {
        await at(iso)
        doc.dispatchEvent(new Event('visibilitychange'))
        return shown()
      },
      end: hooks.end,
    }
  }

  it('an Eid announced last evening is on it at the morning’s opening', async () => {
    let a = await app()
    expect(await a.draw('2027-03-08T15:00:00+03:00', 'launch')).toBe('ramadan+lastTen')
    a.end()
    a = await app()
    expect(await a.draw('2027-03-09T08:00:00+03:00', 'launch')).toBe('eidFitr')
    a.end()
    // and on a phone that never read the file
    for (const k of ['muslim.hijri.server.v1', 'muslim.hijri.global.v1']) kept.delete(k)
    expect([...kept.keys()]).toEqual(['muslim.place.v1'])
    a = await app()
    expect(await a.draw('2027-03-09T08:00:00+03:00', 'launch')).toBe('eidFitr')
    a.end()
  })
  it('left open from Ramadan, it is the Eid’s when the person comes back to it', async () => {
    const a = await app()
    expect(await a.draw('2027-03-08T16:00:00+03:00', 'launch')).toBe('ramadan+lastTen')
    expect(await a.back('2027-03-09T08:00:00+03:00')).toBe('eidFitr')
    a.end()
  })
  it('a reading is left as it is, as before; and the language list over the welcome; and in a prayer’s quiet window the welcome too', async () => {
    for (const [welcome, page] of [[null, 'quran'], ['launch', 'lang']] as const) {
      const a = await app()
      expect(await a.draw('2027-03-08T16:00:00+03:00', welcome, page), page).toBe('ramadan+lastTen')
      expect(await a.back('2027-03-09T08:00:00+03:00'), page).toBe('ramadan+lastTen')
      a.end()
    }
    // (Dhuhr of the day is at 12:04 there)
    const a = await app()
    expect(await a.draw('2027-03-08T16:00:00+03:00', 'launch')).toBe('ramadan+lastTen')
    expect(await a.back('2027-03-09T12:06:00+03:00')).toBe('ramadan+lastTen')
    expect(await a.back('2027-03-09T13:30:00+03:00')).toBe('eidFitr')
    a.end()
  })
  it('another city chosen while an Eid stands: one the announcement is not for, and the Eid leaves at once; the first again, and it comes back', async () => {
    const riyadh = kept.get('muslim.place.v1')!
    const a = await app()
    expect(await a.draw('2027-03-09T08:00:00+03:00', 'launch')).toBe('eidFitr')
    const [react, look] = await Promise.all([import('../../web/node_modules/react'), import('../../web/src/v2/occasions-art/look')])
    const page = alive(react)
    const art = () => page.draw(() => look.useOccasionArt())?.set ?? null
    expect(art()).toBe('eidFitr')
    kept.set('muslim.place.v1', JSON.stringify({ lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' }))
    window.dispatchEvent(new Event(PLACE_EVENT))
    expect(art()).toBeNull()
    kept.set('muslim.place.v1', riyadh)
    expect(await a.back('2027-03-09T08:10:00+03:00')).toBe('eidFitr')
    page.end()
    a.end()
  })
  it('with «مظهر المناسبات» off there is no layer, on the welcome as on the home; and it goes and comes with the switch', async () => {
    const a = await app()
    await a.draw('2027-02-20T12:00:00+03:00', 'launch')
    const [react, look] = await Promise.all([import('../../web/node_modules/react'), import('../../web/src/v2/occasions-art/look')])
    const page = alive(react)
    const art = () => page.draw(() => look.useOccasionArt())?.set ?? null
    expect(art()).toBe('ramadan')
    look.setOccasionLook(false)
    expect(art()).toBeNull()
    look.setOccasionLook(true)
    expect(art()).toBe('ramadan')
    page.end()
    a.end()
  })
  it('its layer is made anew for another occasion: never the crescent where the sun is, while the sun’s picture comes', async () => {
    const { default: WelcomeOccasion } = await import('../../web/src/v2/occasions-art/WelcomeOccasion')
    const layer = (set: 'ramadan' | 'eidFitr') => {
      const hooks = alive(react)
      return hooks.draw(() => WelcomeOccasion({ art: { set, lastTen: false } as never, scene: { current: null }, u: 1, height: (440 * 2857) / 1320 })) as { key: string | null }
    }
    const react = await import('../../web/node_modules/react')
    expect(layer('ramadan').key).not.toBe(layer('eidFitr').key)
  })
})

describe('what no unit saw', () => {
  it('Ramadan’s layer is the crescent and the lamps, each Eid’s the sun and its own star, each light where the painting has its own', async () => {
    const [react, { renderToStaticMarkup }, W] = await Promise.all([import('../../web/node_modules/react'), import('../../web/node_modules/react-dom/server'), import('../../web/src/v2/occasions-art/WelcomeOccasion')])
    const name = (src: unknown) => String(src).match(/([\w-]+)\.webp/)?.[1] ?? null
    const drawn = (set: 'ramadan' | 'eidFitr' | 'eidAdha') => {
      const props = { art: { set, lastTen: false } as never, scene: { current: null }, u: 1, height: (440 * 2857) / 1320 }
      const light = renderToStaticMarkup(react.createElement(W.default, props)).match(/<img [^>]*>/)![0]
      const layer = alive(react).draw(() => W.default(props)) as unknown as { props: { children: { props: { pairs: { inner: { art: string } }; src: Record<string, string>; night?: boolean; gold?: boolean } }[] } }
      const { pairs, src, night, gold } = layer.props.children[1].props
      expect([night, gold], set).toEqual([true, false]) // the painting is a night, and no gold falls on it
      return { light: name(light), at: light.match(/left:([\d.]+)px;top:([\d.]+)px/)!.slice(1).map((n) => Math.round(Number(n) * 3)), hung: pairs.inner.art, its: name(src[pairs.inner.art]) }
    }
    // (the places measured against the painting, the edges of each drawing over its own: off by nothing)
    expect(drawn('ramadan')).toEqual({ light: 'wl-moon', at: [194, 318], hung: 'lamp2', its: null })
    expect(drawn('eidFitr')).toEqual({ light: 'wl-sun', at: [703, 285], hung: 'fitr1', its: 'wl-fitr' })
    expect(drawn('eidAdha')).toEqual({ light: 'wl-sun', at: [703, 285], hung: 'adha1', its: 'wl-adha' })
  })
  it('a light whose picture cannot be had is not drawn: never a broken picture on the painting', async () => {
    const [react, W] = await Promise.all([import('../../web/node_modules/react'), import('../../web/src/v2/occasions-art/WelcomeOccasion')])
    const layer = alive(react).draw(() => W.default({ art: { set: 'ramadan', lastTen: false } as never, scene: { current: null }, u: 1, height: (440 * 2857) / 1320 })) as unknown as { props: { children: { type: (p: object) => { props: { onError: () => void } } | null; props: object }[] } }
    const [light] = layer.props.children
    const hooks = alive(react)
    const drawn = () => hooks.draw(() => light.type(light.props))
    const img = drawn()!
    img.props.onError()
    expect(drawn()).toBeNull()
  })
  it('the layer’s file is asked for once, lazily, and in an occasion alone: an ordinary day’s first screen reads nothing of it', () => {
    const src = read('web/src/v2/welcome/Welcome.tsx')
    expect(src.split("'../occasions-art/WelcomeOccasion'").length - 1).toBe(1)
    expect(src).toMatch(/lazy\([^\n]*import\('\.\.\/occasions-art\/WelcomeOccasion'\)/)
    expect(src).toContain("{import.meta.env.VITE_OCC_LANTERNS === 'on' && WelcomeOccasion && occasion && (")
  })
  it('a phone unfolded, 673 wide: the gaps beside the column down to the whole px, never up, so the home is no wider than the screen', () => {
    expect(bleedOf(96.5, 576.5, 673)).toEqual({ l: 96, r: 96 })
  })
})

describe('a Ramadan named in another year (home/occasions.ts byCalendar)', () => {
  it('says nothing of this one: its first day goes by the calendar, and the line stands', () => {
    // the server's file keeps the months it named: 1448's here, and 1449's from its own word on
    const line = (iso: string, months: Record<string, number>) => {
      const e = eidsOf({ offset: 0, occasions: {}, at: Date.parse(iso), months }, ['Asia/Riyadh'])
      const c = cardHijri('ar', new Date(iso), 0, e)
      return { key: c.occasion?.occasion.key, days: c.occasion?.days, note: byCalendar(c.occasion, e) }
    }
    const first = '2028-01-28T12:00:00+03:00'
    expect(line(first, {})).toEqual({ key: 'ramadan', days: 0, note: true })
    expect(line(first, { '1448-09': 0 })).toEqual({ key: 'ramadan', days: 0, note: true })
    expect(line(first, { '1448-09': 0, '1449-09': 0 })).toEqual({ key: 'ramadan', days: 0, note: false })
  })
})

describe('the night of doubt at a place whose date is still the day before the phone’s (home/occasions.ts dawned)', () => {
  const ZONE = process.env.TZ
  beforeEach(() => {
    process.env.TZ = 'Asia/Riyadh'
    const place = { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', name: 'لندن', source: 'city', country: 'GB' }
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'muslim.place.v1' ? JSON.stringify(place) : null), setItem: () => undefined, removeItem: () => undefined })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    if (ZONE === undefined) delete process.env.TZ
    else process.env.TZ = ZONE
  })
  const NOBODY = eidsOf({ offset: 0, occasions: {}, at: Date.parse('2026-12-25T00:00:00Z'), months: {} }, ['Europe/London'])
  const line = (iso: string) => {
    const c = cardHijri('ar', new Date(iso), 0, NOBODY)
    return { at: c.occasion && `${c.occasion.occasion.key} ${c.occasion.days}`, unsaid: c.unsaid }
  }
  it('the day the card names is not begun before its own Fajr there: neither «غدًا» nor «اليوم»', () => {
    // 1448: nine in the evening of the 6th in London, midnight of the 7th on the phone; and its Fajr there, some eight hours on
    expect(line('2027-02-06T21:30:00Z')).toEqual({ at: null, unsaid: true })
    expect(line('2027-02-07T03:00:00Z')).toEqual({ at: null, unsaid: true })
    expect(line('2027-02-07T08:00:00Z')).toEqual({ at: 'ramadan 1', unsaid: false })
    // 1451: Sha'ban of twenty-nine by the calendar
    expect(line('2030-01-04T22:00:00Z')).toEqual({ at: null, unsaid: true })
    expect(line('2030-01-05T09:00:00Z')).toEqual({ at: 'ramadan 0', unsaid: false })
  })
})

describe('with no place, or none of its Maghribs, the evening of Sha’ban’s twenty-ninth (ramadan-model.ts eveOfDoubt)', () => {
  it('the card and the page wait the whole day, as the line under the date does: no «يومان» of a month that may begin with the evening', async () => {
    const { ramadanShownState } = await import('../../web/src/v2/daily/ramadan/ramadan-model')
    const nobody = eidsOf({ offset: 0, occasions: {}, at: Date.parse('2026-12-25T00:00:00Z'), months: {} }, ['Asia/Riyadh'])
    const said = eidsOf({ offset: 0, occasions: {}, at: Date.parse('2027-02-06T19:30:00+03:00'), months: { '1448-09': 0 } }, ['Asia/Riyadh'])
    const none = { fajr: NaN, maghrib: NaN } as never
    for (const times of [null, () => none]) {
      const at = (iso: string, eids = nobody) => {
        const s = ramadanShownState(new Date(iso), 'Asia/Riyadh', 0, false, times, 'maghrib', eids)!
        return s.waits ? 'waits' : `${s.phase} ${s.daysLeft}`
      }
      expect(at('2027-02-05T21:30:00+03:00')).toBe('shaban 3')
      for (const t of ['09:00', '18:30', '23:30']) expect(at(`2027-02-06T${t}:00+03:00`), t).toBe('waits')
      expect(cardHijri('ar', new Date('2027-02-06T21:30:00+03:00'), 0, nobody).unsaid).toBe(true)
      // the month named (Sha'ban completed), the count again; and from midnight the civil day, as the look goes with no place
      expect(at('2027-02-06T21:30:00+03:00', said)).toBe('shaban 2')
      expect(at('2027-02-07T02:00:00+03:00')).toBe('shaban 1')
    }
  })
})

describe('the lamps wake once the page is drawn (occ-art.css)', () => {
  /** A selector's weight: its classes, attributes and pseudo-classes (what `:not` holds, not `:not` itself), then its elements. */
  const weight = (sel: string) => {
    const bare = sel.replace(/:not\(([^)]*)\)/g, '$1')
    const names = bare.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g)?.length ?? 0
    return names * 100 + (bare.replace(/\.[\w-]+|\[[^\]]+\]|:{1,2}[\w-]+/g, ' ').match(/[a-z]+/g)?.length ?? 0)
  }
  it('every animation of the layer is held until then, the lamps’ own with them', () => {
    const css = read('web/src/v2/occasions-art/occ-art.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^}]*\})*\s*\}/g, '')
    const rules = [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].flatMap((m) => m[1].split(',').map((sel) => ({ sel: sel.trim(), body: m[2] })))
    const held = (last: string) => Math.max(...rules.filter((r) => r.sel.startsWith('.wl:not(.wl-drawn) ') && /animation-play-state: paused/.test(r.body) && (r.sel.endsWith(' *') || r.sel.endsWith(last))).map((r) => weight(r.sel)))
    for (const last of ['.oa-hang img', '.oa-hang', '.oa-glow', '.oa-lit']) {
      const starts = rules.filter((r) => r.sel.endsWith(last) && /\banimation(-name)?:\s*(?!none)\S/.test(r.body))
      expect(starts.length, last).toBeGreaterThan(0)
      for (const r of starts) expect(held(last), r.sel).toBeGreaterThan(weight(r.sel))
    }
  })
})
