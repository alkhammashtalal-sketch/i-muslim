// The Quran reading screen (approved by Talal 24 December 11:36, final-review-1224/reader-ink; relay
// brief-reader-1224.md and reader-1224-table.md): the state behind it, with nothing drawn.
//   - the ayat are the same: the markup of every ayah as the base commit drew it, letter for letter and mark for mark;
//   - the ayah at the top of the screen, its page and juz; the last place of each sura;
//   - the bars; the player's line; the options' rows, their order and values, each in the 32 languages;
//   - the new sheet loads with the reader and holds to §8 (no letter-spacing, 200 ms at most, reduced motion).
// What only a browser can tell (where things stand, the ink, the scroll) is web/e2e/reader-1224.spec.ts.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/'))
vi.stubGlobal('__ASK_MOCK__', false) // the build's constant (vite.config.ts define)

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

// The reader as it was and as it is, side by side, each with the sura given to it instead of fetched (an effect the
// server renderer does not run): the one line of its state replaced, the rest of the file as it stands. Written outside
// web/src, so no other test that reads the source meets them, and removed after.
const BASE = '096841215'
const TMP = path.join(ROOT, 'web/.reader1224')
fs.mkdirSync(TMP, { recursive: true })
const STATE = "useState<{ key: string; s: SuraResponse | null } | 'error' | null>(null)"
const copy = (src: string, as: string) => {
  expect(src.split(STATE)).toHaveLength(2)
  const dir = path.join(ROOT, 'web/src/quran')
  const out = src.replace(STATE, 'useState<any>((globalThis as any).__SURA)').replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(dir, rel)}'`)
  fs.writeFileSync(path.join(TMP, as), `import React from 'react'\n${out}`)
}
// the base's reader reads the bar that is no longer in Listen.tsx: nothing in its place (it is above the ayat)
copy(execFileSync('git', ['show', `${BASE}:web/src/quran/SuraView.tsx`], { cwd: ROOT, encoding: 'utf8' }).replace("import { ListenBar } from './Listen'", 'const ListenBar = (_: any) => null'), 'Before.tsx')
copy(read('web/src/quran/SuraView.tsx'), 'After.tsx')
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { registerPack } = await import('../../web/src/i18n/pack-core')
for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)))
const M = await import('../../web/src/quran/read/model')
const P = await import('../../web/src/quran/read/places')
const { READ } = await import('../../web/src/quran/read/strings')
const { OptionsSheet, ModeSheet, AboutReadingSheet } = await import('../../web/src/quran/read/ReaderParts')
const { loadPrefs, savePrefs } = await import('../../web/src/quran/prefs')
const { uthmaniSura, setMushaf } = await import('../../web/src/quran/uthmani')
const { SURA_AYAT, pageOf, juzOf } = await import('../../web/src/v2/reading/meta')
const Before = (await import('../../web/.reader1224/Before')).SuraView
const After = (await import('../../web/.reader1224/After')).SuraView

type Lang = keyof typeof STRINGS
const LANGS = INTERFACE_LANGS as readonly Lang[]
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))

describe('the ayat are the same', () => {
  // The full text is on a developer's machine only (CLAUDE.md §7: never in the repository). Without it the same is asked
  // of made-up words, which the same code draws.
  const SOURCE = path.join(ROOT, 'data/processed/quran.jsonl')
  const COMPLEX = (k: string) => path.join(ROOT, `web/public/uthmani/${k}.json`)
  const full = fs.existsSync(SOURCE) && ['hafs', 'warsh'].every((k) => fs.existsSync(COMPLEX(k)))
  const rows = full
    ? fs
        .readFileSync(SOURCE, 'utf8')
        .split('\n')
        .filter((l) => /"sura":(1|2|9),/.test(l))
        .map((l) => JSON.parse(l) as { sura: number; aya: number; page: number; id: string; text: string; text_en: string })
    : []
  const sura = (n: number, upTo = 999) => ({
    n,
    name: 'السورة',
    basmala: n === 1 || n === 9 ? null : 'البسملة',
    ayat: full
      ? rows.filter((r) => r.sura === n && r.aya <= upTo).map(({ aya, id, text, page, text_en }) => ({ aya, id, text, page, text_en }))
      : Array.from({ length: 12 }, (_, i) => ({ aya: i + 1, id: `quran:${n}:${i + 1}`, text: `كَلِمَةٌ ${i} أُخْرَى ۖ وَآخِرُ`, page: 1 + (i >> 2), text_en: `words ${i}` })),
  })
  // from the first thing of the text to the last of its ayat, the source lines around it apart (they are the table's)
  const text = (html: string) => {
    const at = [html.indexOf('<p class="basmala'), html.indexOf('<div class="mushaf'), html.indexOf('<ol class="ayah-list"')].filter((i) => i >= 0)
    expect(at.length).toBeGreaterThan(0)
    const list = html.indexOf('<ol class="ayah-list"')
    const basmala = /<p class="basmala[^>]*>.*?<\/p>/.exec(html)?.[0] ?? ''
    const start = list >= 0 ? list : html.indexOf('<div class="mushaf')
    const close = list >= 0 ? '</ol>' : '</section></div>'
    const own = html.indexOf('</p></div>', start)
    const end = list >= 0 || html.includes('<section', start) ? html.indexOf(close, start) + close.length : own + 10
    return basmala + html.slice(start, end)
  }
  const both = async (n: number, lang: Lang, mode: 'mushaf' | 'ayah', key: 'hafs' | 'warsh', upTo?: number) => {
    store.clear()
    savePrefs({ mode })
    vi.stubGlobal('fetch', async (url: string) => {
      const k = /uthmani\/([a-z]+)\.json/.exec(String(url))?.[1]
      if (!full || !k) return new Response('', { status: 404 })
      return new Response(fs.readFileSync(COMPLEX(k), 'utf8'), { headers: { 'content-type': 'application/json' } })
    })
    await uthmaniSura(n, key).catch(() => undefined)
    setMushaf(key)
    const s = sura(n, upTo)
    vi.stubGlobal('__SURA', { key: `${n}|${mode === 'ayah' && lang !== 'ar'}|${lang}`, s })
    const props = { sura: n, onOpen: () => undefined }
    const [was, is] = [render(lang, h(Before, props)), render(lang, h(After, props))].map(text)
    return { was, is, ayat: s.ayat.length }
  }
  const CASES: [name: string, n: number, lang: Lang, mode: 'mushaf' | 'ayah', key: 'hafs' | 'warsh', upTo?: number][] = [
    ['al-Fatiha, the page', 1, 'ar', 'mushaf', 'hafs'],
    ['al-Fatiha, the ayat with their meaning', 1, 'en', 'ayah', 'hafs'],
    ['al-Baqara 1–20, the page', 2, 'ar', 'mushaf', 'hafs', 20],
    ['al-Baqara 1–20, the ayat', 2, 'ar', 'ayah', 'hafs', 20],
    ['at-Tawba, no basmala', 9, 'ar', 'mushaf', 'hafs'],
    ['at-Tawba, the ayat', 9, 'en', 'ayah', 'hafs'],
    ['al-Fatiha in Warsh', 1, 'ar', 'mushaf', 'warsh'],
    ['al-Baqara in Warsh', 2, 'ar', 'mushaf', 'warsh'],
  ]
  it.each(CASES)('%s: the same markup as before, letter for letter', async (_, n, lang, mode, key, upTo) => {
    const { was, is, ayat } = await both(n, lang, mode, key, upTo)
    expect(is).toBe(was)
    // and it is the text, not nothing beside nothing
    expect((is.match(/class="(?:ayah|ayah-own)"/g) ?? []).length).toBeGreaterThanOrEqual(Math.min(ayat, 7))
    if (full && mode === 'mushaf') expect(is).toContain(`data-mushaf="${key}"`)
    if (n === 9) expect(is).not.toContain('basmala')
  })
})

describe('the ayah at the top of the screen', () => {
  // ayat of 3 lines of 50 px each, the first at `from`
  const lay = (from: number, lines = 3) => (i: number) => ({ top: from + i * lines * 50, height: 50 })
  it('the first ayah that begins at the top; between two beginnings, the one going on', () => {
    expect(M.topAyah(7, lay(100), 100)).toBe(1)
    expect(M.topAyah(7, lay(-50), 100)).toBe(2) // the second begins exactly there
    expect(M.topAyah(7, lay(-60), 100)).toBe(2) // a little over the line: still read from its start
    expect(M.topAyah(7, lay(-110), 100)).toBe(2) // the third begins two lines under it: the second is going on
    expect(M.topAyah(7, lay(300), 100)).toBe(1) // the sura's head over the ayat
    expect(M.topAyah(7, lay(-5000), 100)).toBe(7) // past the last beginning
    expect(M.topAyah(0, () => null, 100)).toBe(1)
  })
  it('286 ayat are found in a handful of reads', () => {
    let reads = 0
    const at = lay(-150 * 199, 3)
    expect(M.topAyah(286, (i) => (reads++, at(i)), 0)).toBe(200)
    expect(reads).toBeLessThanOrEqual(11)
  })
  it('its page and its juz are the Madinah mushaf’s', () => {
    expect(M.whereOf(1, 1)).toEqual({ aya: 1, page: 1, juz: 1 })
    expect(M.whereOf(2, 6)).toEqual({ aya: 6, page: 3, juz: 1 })
    expect(M.whereOf(2, 142)).toEqual({ aya: 142, page: 22, juz: 2 })
    expect(M.whereOf(114, 6)).toEqual({ aya: 6, page: 604, juz: 30 })
    for (const [s, a] of [[2, 255], [9, 1], [18, 75]]) expect(M.whereOf(s, a)).toEqual({ aya: a, page: pageOf(s, a), juz: juzOf(s, a) })
  })
})

describe('the last place', () => {
  beforeEach(() => store.clear())
  it('a sura opens where it was left, each at its own; one never read at its start', () => {
    expect(P.lastPlace(2)).toBe(1)
    P.rememberPlace(2, 142, false)
    P.rememberPlace(18, 60, false)
    expect([P.lastPlace(2), P.lastPlace(18), P.lastPlace(3)]).toEqual([142, 60, 1])
    expect(loadPrefs().last).toEqual({ sura: 18, aya: 60 }) // the reader's one last place, for «تابع من حيث وقفت» and iCloud
  })
  it('one read to its end opens from its start the next time; the last ayah stays the reader’s last place', () => {
    P.rememberPlace(36, 80, false)
    P.rememberPlace(36, 83, true)
    expect(P.lastPlace(36)).toBe(1)
    expect(loadPrefs().last).toEqual({ sura: 36, aya: 83 })
  })
  it('the place kept before this screen, and another phone’s newer one through iCloud, are followed', () => {
    savePrefs({ last: { sura: 2, aya: 30 } })
    expect(P.lastPlace(2)).toBe(30)
    P.rememberPlace(2, 50, false)
    const later = new Date(Date.now() + 60_000).toISOString()
    const prefs = JSON.parse(store.getItem('imuslim.reader.v1')!)
    store.setItem('imuslim.reader.v1', JSON.stringify({ ...prefs, last: { sura: 2, aya: 200 }, at: { ...prefs.at, last: later } }))
    expect(P.lastPlace(2)).toBe(200)
  })
  it('written once for a place, not again', () => {
    P.rememberPlace(2, 7, false)
    const writes = vi.spyOn(store, 'setItem')
    P.rememberPlace(2, 7, false)
    expect(writes).not.toHaveBeenCalled()
    writes.mockRestore()
  })
  it('anything else stored is not believed', () => {
    expect(M.cleanPlaces({ '2': [286, 5], '3': [201, 5], '115': [1, 5], '0': [1, 5], x: [1, 5], '4': 7, '5': [0, 5], '6': ['1', 5], '7': [3, 'x'] })).toEqual({ '2': [286, 5], '7': [3, 0] })
    for (const v of [null, 'x', 5, []]) expect(M.cleanPlaces(v)).toEqual({})
    store.setItem('muslim.reader.places.v1', '{broken')
    expect(P.lastPlace(2)).toBe(1)
    expect(SURA_AYAT[2]).toBe(286)
  })
})

describe('the bars', () => {
  const run = (...e: Parameters<typeof M.readBarStep>[1][]) => e.reduce(M.readBarStep, { hidden: false, lastY: 0, travel: 0 })
  const down = { kind: 'scroll', y: 400, max: 5000 } as const
  it('go on reading down, come on scrolling up, on a tap on the paper, on the keyboard’s focus, at the top and the end', () => {
    expect(run(down).hidden).toBe(true)
    expect(run({ ...down, y: 10 }).hidden).toBe(false) // a finger's small shake
    expect(run(down, { ...down, y: 380 }).hidden).toBe(false)
    expect(run(down, { kind: 'tap' }).hidden).toBe(false)
    expect(run(down, { kind: 'focus' }).hidden).toBe(false)
    expect(run(down, { ...down, y: 0 }).hidden).toBe(false)
    expect(run(down, { ...down, y: 5000 }).hidden).toBe(false)
  })
  it('a tap puts them away too; a second brings them back; a focus never puts them away', () => {
    expect(run({ kind: 'tap' }).hidden).toBe(true)
    expect(run({ kind: 'tap' }, { kind: 'tap' }).hidden).toBe(false)
    expect(run({ kind: 'focus' }).hidden).toBe(false)
  })
  it('a move the reader did not make changes nothing, and is not counted as reading down', () => {
    expect(run({ kind: 'jump', y: 3000 }).hidden).toBe(false)
    expect(run(down, { kind: 'jump', y: 3000 }).hidden).toBe(true)
    expect(run({ kind: 'jump', y: 3000 }, { kind: 'scroll', y: 3005, max: 5000 }).hidden).toBe(false)
  })
  it('a move of the page’s own is its own until it comes to rest, however late it begins and however slow it goes', () => {
    // a smooth scroll of 150 px as an old phone takes it: begun 1.4 s after it was told, a step each 0.3 s
    const steps = Array.from({ length: 11 }, (_, i) => ({ at: 1400 + i * 300, y: 15 * i }))
    const run = (ownAt: (t: number) => boolean) => {
      const b = M.readBars(() => undefined)
      for (const s of steps) b.step(ownAt(s.at) ? { kind: 'jump', y: s.y } : { kind: 'scroll', y: s.y, max: 5000 })
      return b.hidden
    }
    let t = 0
    const own = M.ownMoves(() => t)
    own.begin(M.OWN.late)
    expect(run((at) => ((t = at), own.step())), 'the bars stay').toBe(false)
    expect(run((at) => at < 1000), 'counted by one second, as it was, they went').toBe(true)
    // at rest: what comes after is the reader's, as a screen reader's scroll, which no finger tells of
    t += M.OWN.step + 1
    expect(own.step()).toBe(false)
  })
  it('the reader’s finger or wheel ends it at once; a shorter one never cuts a longer', () => {
    let t = 0
    const own = M.ownMoves(() => t)
    expect(own.step()).toBe(false)
    own.begin(M.OWN.late)
    own.begin(100)
    t = 2000
    expect(own.step()).toBe(true)
    own.end()
    expect(own.step()).toBe(false)
    own.begin(100)
    t += 101
    expect(own.step(), 'one that never came').toBe(false)
  })
  it('only a change is told', () => {
    const told: boolean[] = []
    const b = M.readBars((x) => told.push(x))
    for (let y = 40; y < 1000; y += 40) b.step({ kind: 'scroll', y, max: 5000 })
    b.step({ kind: 'tap' })
    b.step({ kind: 'focus' })
    expect(told).toEqual([true, false])
  })
})

describe('the player', () => {
  const idle = { sura: 2, ayat: 286, top: 6, has: true, whole: false, offline: false, rec: { status: 'idle' } } as const
  const rec = (status: 'loading' | 'playing' | 'paused', aya = 9, sura = 2) => ({ status, sura, from: 1, to: 286, aya })
  it('at rest: «استمع» from the ayah at the top, and says which', () => {
    expect(M.playerState(idle)).toEqual({ action: 'play', on: false, busy: false, disabled: false, at: 6, line: { kind: 'from', aya: 6 } })
    // another sura's recitation is not this one's
    expect(M.playerState({ ...idle, rec: rec('playing', 3, 18) }).line).toEqual({ kind: 'from', aya: 6 })
  })
  it('while it recites: pause, then resume, and «الآية ٩ من ٢٨٦»', () => {
    expect(M.playerState({ ...idle, rec: rec('playing') })).toMatchObject({ action: 'pause', on: true, busy: false, line: { kind: 'now', n: 9, of: 286 } })
    expect(M.playerState({ ...idle, rec: rec('loading') })).toMatchObject({ action: 'pause', on: true, busy: true })
    expect(M.playerState({ ...idle, rec: rec('paused') })).toMatchObject({ action: 'resume', on: true })
  })
  it('no connection, a failure, a sura this voice has whole only, one it has not', () => {
    expect(M.playerState({ ...idle, offline: true })).toMatchObject({ disabled: true, line: { kind: 'offline' } })
    expect(M.playerState({ ...idle, offline: true, rec: rec('playing') })).toMatchObject({ disabled: false, action: 'pause' })
    expect(M.playerState({ ...idle, rec: { status: 'error', sura: 2 } })).toMatchObject({ action: 'play', on: false, line: { kind: 'failed' } })
    expect(M.playerState({ ...idle, whole: true })).toMatchObject({ at: 1, line: { kind: 'whole' } })
    expect(M.playerState({ ...idle, has: false })).toMatchObject({ disabled: true, line: { kind: 'none' } })
  })
  // The page's move is told when the ayah is lit, not when it is pressed: a recording two seconds in coming moved the page
  // after the time that was counted from the press, as if the reader had, and the player went away.
  it('no ayah is lit while its recording is on its way; the one who moves the page and the one who is told ask the same', async () => {
    const { litAyah } = await import('../../web/src/quran/recitation')
    const s = { sura: 2, from: 1, to: 286, aya: 7 }
    expect(litAyah({ ...s, status: 'loading' }, 2)).toBe(0)
    expect(litAyah({ ...s, status: 'playing' }, 2)).toBe(7)
    expect(litAyah({ ...s, status: 'paused' }, 2)).toBe(7)
    expect(litAyah({ ...s, status: 'playing' }, 3)).toBe(0)
    expect(litAyah({ sura: 2, from: 1, to: 286, status: 'error' }, 2)).toBe(0)
    expect(litAyah({ status: 'idle' }, 2)).toBe(0)
    expect(read('web/src/quran/recitation.ts')).toContain('const aya = ready ? litAyah(s, sura) : 0')
    expect(read('web/src/quran/read/useReader.ts')).toContain('const aya = tracked ? litAyah(rec, sura) : 0')
    const view = read('web/src/quran/SuraView.tsx') // and both of the same ayat
    expect(view).toContain('useRecitationHighlight(sura, shown && !otherRiwaya)')
    expect(view).toContain('tracked: shown && !otherRiwaya,')
  })
  // The app's own engine (recitation.ts) over an audio element made here. The ayah's start goes to the element in
  // seconds and is read back in ms: 1.005 s is 1004.9999999999999 ms, before the ayah's own start (so for 1,423 of the
  // 585,355 ayat in the reciters' timing files), and a file may be entered up to a quarter of a second early (start()
  // seeks again only past that). In both the ayah before was lit, and scrolled to, until the start had passed.
  it('the ayah a press names is the first lit, and no other before it; so is the next one’s in the sheet', async () => {
    const R = await import('../../web/src/quran/recitation')
    const frames: (() => void)[] = []
    let el: FakeAudio | null = null
    let early = 0 // how long before the ayah asked for the file is entered, in seconds
    class FakeAudio extends EventTarget {
      #src = ''
      get src() {
        return this.#src
      }
      set src(v: string) {
        this.#src = v
        this.readyState = 0
        this.currentTime = early ? Number(/#t=([\d.]+)/.exec(v)?.[1] ?? 0) - early : 0
      }
      preload = ''
      currentTime = 0
      readyState = 0
      playbackRate = 1
      defaultPlaybackRate = 1
      constructor() {
        super()
        el = this
      }
      play() {
        this.readyState = 1
        this.dispatchEvent(new Event('loadedmetadata'))
        return Promise.resolve()
      }
      pause() {}
    }
    const starts = [0, 0, 150, 300, 450, 600, 800, 1005, 2006, 2600, 3000]
    expect((1005 / 1000) * 1000).toBeLessThan(1005) // what the test is about
    expect((2006 / 1000) * 1000).toBeLessThan(2006)
    const g = globalThis as Record<string, unknown>
    const was = Object.fromEntries(['window', 'Audio', 'requestAnimationFrame', 'cancelAnimationFrame', 'fetch'].map((k) => [k, g[k]]))
    Object.assign(g, {
      window: Object.assign(new EventTarget(), { clearTimeout, setTimeout }),
      Audio: FakeAudio,
      requestAnimationFrame: (f: () => void) => frames.push(f),
      cancelAnimationFrame: () => void (frames.length = 0),
      fetch: async () => ({ ok: true, json: async () => ({ sura: 2, read: 1, audio: '', ayat: Array.from({ length: 286 }, (_, i) => [i + 1, starts[i + 1] ?? 4000 + i * 100, starts[i + 2] ?? 4100 + i * 100]) }) }),
    })
    const lit: number[] = []
    const off = R.onRecitation(() => {
      const s = R.getRecitation()
      if (s.status === 'playing' && lit.at(-1) !== s.aya) lit.push(s.aya)
    })
    const frame = () => frames.splice(0).forEach((f) => f())
    try {
      R.play(2, 1, 286, false, 7)
      await vi.waitFor(() => expect(R.getRecitation().status).toBe('playing'))
      expect(el!.currentTime).toBe(1.005)
      frame()
      expect(lit).toEqual([7])
      R.stepAyah(1)
      await vi.waitFor(() => expect(R.getRecitation()).toMatchObject({ status: 'playing', aya: 8 }))
      expect(el!.currentTime).toBe(2.006)
      frame()
      expect(lit).toEqual([7, 8])
      // on it goes with the voice, and back to the ayah before when it is asked for
      el!.currentTime = 2.7
      frame()
      expect(R.getRecitation()).toMatchObject({ aya: 9 })
      R.stepAyah(-1)
      await vi.waitFor(() => expect(R.getRecitation()).toMatchObject({ status: 'playing', aya: 8 }))
      frame()
      expect(lit).toEqual([7, 8, 9, 8])
      // another recording, entered a fifth of a second early
      early = 0.2
      R.play(3, 1, 200, false, 7)
      await vi.waitFor(() => expect(R.getRecitation()).toMatchObject({ status: 'playing', sura: 3 }))
      expect(el!.currentTime).toBeCloseTo(0.805)
      frame()
      expect(lit).toEqual([7, 8, 9, 8, 7])
    } finally {
      off()
      R.stop()
      Object.assign(g, was)
    }
  })
})

describe('the options', () => {
  const base = {
    mode: 'mushaf',
    recitation: true,
    byAyah: true,
    download: true,
    translit: false,
    words: { reciter: 'القارئ', mode: 'طريقة القراءة', translit: 'النطق', masahif: 'المصاحف', qiraat: 'القراءات', display: 'الخط والحجم', repeat: 'تكرار الآيات', download: 'تنزيل السورة', start: 'من أول السورة', about: 'عن هذه الطبعة والتلاوة' },
    values: { reciter: 'قارئ', mode: 'صفحة', masahif: 'نص', qiraat: 'حفص عن عاصم', display: '١٠٠٪', repeat: 'بلا تكرار' },
    subs: { download: 'للاستماع بلا إنترنت' },
  } as const
  const ids = (o: object) => M.optionRows({ ...base, ...o } as never).map((r) => r.id)
  it('one row to an option, in one order; the transliteration in «آيات» alone', () => {
    expect(ids({})).toEqual(['reciter', 'mode', 'masahif', 'qiraat', 'display', 'repeat', 'download', 'start', 'about'])
    expect(ids({ mode: 'ayah' })).toEqual(['reciter', 'mode', 'translit', 'masahif', 'qiraat', 'display', 'repeat', 'download', 'start', 'about'])
  })
  it('another riwaya has no recitation; a sura heard whole only has no options of its ayat; a reciter heard by streaming only has no download', () => {
    expect(ids({ recitation: false })).toEqual(['mode', 'masahif', 'qiraat', 'display', 'start', 'about'])
    expect(ids({ byAyah: false })).not.toContain('repeat')
    expect(ids({ download: false })).not.toContain('download')
  })
  it('each row says its present value', () => {
    const rows = M.optionRows(base as never)
    for (const r of rows) expect(r.value).toBe((base.values as Record<string, string>)[r.id])
    expect(rows.find((r) => r.id === 'download')).toMatchObject({ kind: 'own', sub: 'للاستماع بلا إنترنت' })
    const html = render('ar', h(OptionsSheet, { open: true, onClose: () => undefined, sura: 2, rows: rows.filter((r) => r.kind !== 'own'), onPick: () => undefined, onSwitch: () => undefined }))
    for (const id of ['reciter', 'mode', 'masahif', 'qiraat', 'display', 'repeat', 'start', 'about']) expect(html).toContain(`data-testid="open-${id}"`)
    expect(html).toContain('حفص عن عاصم')
  })
  it('its sheets open in every language', () => {
    for (const lang of LANGS) {
      expect(render(lang, h(ModeSheet, { open: true, onClose: () => undefined, mode: 'ayah', onChoose: () => undefined }))).toMatch(/aria-checked="true"[^>]*data-testid="mode-ayah"/)
      expect(render(lang, h(AboutReadingSheet, { open: true, onClose: () => undefined, recitation: true }))).toContain('listen-credit')
    }
  })
})

describe('the new words', () => {
  it('in all 32 languages, each its own, with the ayah’s number in its place and no exclamation mark', () => {
    expect(LANGS).toHaveLength(32)
    for (const lang of LANGS) {
      const s = READ[lang]
      for (const [k, v] of Object.entries(s)) {
        expect(v.trim(), `${lang} ${k}`).not.toBe('')
        expect(v, `${lang} ${k}`).not.toMatch(/[!！¡]/)
        if (lang !== 'en') expect(v, `${lang} ${k}`).not.toBe((READ.en as Record<string, string>)[k])
      }
      expect(s.fromAyah.split('{n}'), lang).toHaveLength(2)
    }
  })
})

describe('the look holds to the rules', () => {
  const css = read('web/src/quran/read/read.css').replace(/\/\*[\s\S]*?\*\//g, '')
  it('read with the reader, never before the first screen', () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/styles')).filter((x) => x.startsWith('boot-css'))) expect(read(`web/src/styles/${f}`)).not.toContain('read/read.css')
    expect(read('web/src/quran/read/ReaderParts.tsx')).toContain("import './read.css'")
    expect(read('web/src/App.tsx')).not.toMatch(/quran\/read\//)
  })
  it('no letter-spacing, nothing slower than 200 ms, and still with «reduce motion»', () => {
    expect(css).not.toMatch(/letter-spacing/)
    for (const m of css.matchAll(/([\d.]+)(ms|s)\s+ease/g)) expect(Number(m[1]) * (m[2] === 's' ? 1000 : 1)).toBeLessThanOrEqual(200)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*?transition: none;/)
  })
  it('the night’s colours reach an old web view (no :is() in their selector, which would drop the rule whole)', () => {
    const night = /([^{}]*)\{\s*--text: #f3ead6;/.exec(css)?.[1] ?? ''
    expect(night).toContain(".sura[data-light='night']")
    expect(night).not.toContain(':is(')
  })
  it('AA for every word it draws by night, on the sky and on the player; and the play button’s own', () => {
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    const lum = (h: string) => hex(h).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
    const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
    const night = /\{\s*(--text: #f3ead6;[^}]*)\}/.exec(css)![1]
    const sky = /\.rdr-ground\[data-light='night'\] \{\s*background: (#[0-9a-f]{6})/.exec(css)![1]
    const pill = /\[data-light='night'\] \.rdr-pill \{[^}]*?background: (#[0-9a-f]{6})/.exec(css)![1]
    for (const k of ['text', 'muted', 'gold-dark', 'primary', 'azure']) {
      const c = new RegExp(`--${k}: (#[0-9a-f]{6})`).exec(night)![1]
      for (const ground of [sky, pill]) expect(contrast(c, ground), `${k} on ${ground}`).toBeGreaterThanOrEqual(4.5)
    }
    const plays = [...css.matchAll(/\.rdr-play \{[^}]*?background: (#[0-9a-f]{6});\s*color: (#[0-9a-f]{6})/g)]
    expect(plays).toHaveLength(2)
    for (const m of plays) expect(contrast(m[1], m[2])).toBeGreaterThanOrEqual(4.5)
  })
  it('«no connection» stands under the reading’s own bar, never over it at the clock', () => {
    expect(read('web/src/App.tsx')).toContain('{!online && !premiumAsk && !inReading && (')
    const parts = read('web/src/quran/read/ReaderParts.tsx')
    const bar = parts.slice(parts.indexOf('export function ReadingTop('), parts.indexOf('export function ReadingPlayer('))
    expect(bar.split('className="banner banner-offline" role="status"')).toHaveLength(2)
    expect(bar.indexOf('banner-offline')).toBeGreaterThan(bar.indexOf('className="rdr-acts"'))
    expect(css).toMatch(/\.rdr-top > \.banner \{\s*grid-column: 1 \/ -1;/)
  })
  it('the fade leaves the bar’s line clear, and the sura’s head is whole at rest', () => {
    const fades = [...css.matchAll(/transparent calc\(var\(--rdr-over\) \+ (\d+)px\), #000 calc\(var\(--rdr-over\) \+ (\d+)px\)/g)]
    expect(fades).toHaveLength(2) // the prefixed one and its own
    const rest = Number(/padding-top: calc\(var\(--rdr-bar, 57px\) \+ (\d+)px\)/.exec(css)![1])
    for (const [, clear, whole] of fades) {
      expect(Number(clear)).toBeGreaterThanOrEqual(3)
      expect(Number(whole)).toBeLessThanOrEqual(rest)
    }
  })
  it('a page coloured by the tajweed stays on the paper by night', () => {
    expect(read('web/src/quran/SuraView.tsx')).toContain("const light = sky === 'night' && uthHafs && colors ? 'dhuhr' : sky")
  })
})
