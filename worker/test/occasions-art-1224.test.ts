// «معلّقات» of the occasions (relay islamic-art-1224.md; web/src/v2/occasions-art/), behind VITE_OCC_LANTERNS:
//   - the rule that no ornament comes nearer than 8 points to a text, on 320 to 440 wide with long and short texts, and
//     its order where room is short: the outer pair shrinks, then goes, then the inner; no text is ever moved;
//   - which set the engine's keys give through a year by the fake clock (Ramadan, the last ten, the two Eids, back), the
//     server's kill switch, and the settings' «مظهر المناسبات»;
//   - the motion's limits read from the style sheet: transform and opacity alone, finite, at rest within 20 s, none with
//     reduced motion, paused off the screen and behind; and that what the watch hears is let go with it;
//   - the greeting letter for letter, the 32 languages' three lines, and the switch off: the Eids stay off, the home and
//     the Ramadan page as they were.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { activeKeys, occasionsAt, type DayTimes, type OccasionConfig, type OccasionKey } from '../../web/src/occasions/engine'
import { dayTimes, type Ymd } from '../../web/src/daily/prayer'
import { countdownAt, countdownSpan, ramadanOf } from '../../web/src/v2/daily/ramadan/ramadan-model'
import { apart, ART, artOf, edgeAt, GAP, GLITTER_MS, hangRects, homePairs, MIN_SCALE, moonLit, moonPath, place, SETS, sparks, type ArtSet, type Rect } from '../../web/src/v2/occasions-art/model'
import { PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(__dirname, '../..')
const DIR = path.join(ROOT, 'web/src/v2/occasions-art')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
}
beforeEach(() => vi.stubGlobal('localStorage', new MemStorage()))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

// ---- the arch and the texts, as the home draws them: 430 units wide, the texts centred on 215
const arch = await import('../../web/src/v2/home/mihrab/geo').then(({ Arch, ArchP }) => ({
  lobed: edgeAt(new Arch(215, 316, 176, 134, 600, 6, 10).cuspedD(false)),
  iwan: edgeAt(new ArchP(215, 354, 178, 130, 600).edgeD(false)),
  band: edgeAt(new ArchP(215, 354, 172, 136, 600).edgeD(false)),
}))
const mid = (w: number, y0: number, y1: number): Rect => ({ x0: 215 - w / 2, x1: 215 + w / 2, y0, y1 })
/** The hero's texts: the city and weather, the day, the month's name, the date, the Dhuhr and Asr labels. */
const texts = (city: number, day: number, month: number, date: number): Rect[] => [mid(city, 182, 202), mid(day, 212, 276), mid(month, 300, 336), mid(date, 356, 374), mid(110, 402, 420), { x0: 285, x1: 285 + 120, y0: 412, y1: 430 }]
const SETS3 = Object.keys(SETS) as ArtSet[]

describe('no ornament nearer than 8 points to a text (the rule 4 of islamic-art-1224.md)', () => {
  it('on every width from 320 to 440, for short and long texts, in the three sets and the three arches', () => {
    let drawn = 0
    let hidden = 0
    for (let w = 320; w <= 440; w += 5)
      for (const set of SETS3)
        for (const edge of Object.values(arch))
          for (const city of [60, 180, 290])
            for (const month of [150, 200, 260, 330, 420])
              for (const date of [150, 250, 400]) {
                const keep = texts(city, 130, month, date)
                const before = JSON.stringify(keep)
                const gap = GAP / (w / 430)
                const hangs = place(homePairs(set, edge), keep, gap)
                expect(JSON.stringify(keep)).toBe(before) // the texts are read, never moved
                for (const h of hangs) for (const r of hangRects(h.art, h.x, h.top, h.h)) for (const k of keep) expect(apart(r, k, gap)).toBe(true)
                if (hangs.length) drawn++
                else hidden++
              }
    expect(drawn).toBeGreaterThan(0)
    expect(hidden).toBeGreaterThan(0) // the longest texts leave no room: then nothing hangs
  })

  it('with room, the four hang at the boards’ size; the pairs even, each ring on the arch', () => {
    for (const set of SETS3) {
      const hangs = place(homePairs(set, arch.lobed), [mid(60, 182, 200)], 9)
      expect(hangs.map((h) => `${h.at}-${h.side}`)).toEqual(['inner-left', 'inner-right', 'outer-left', 'outer-right'])
      expect(hangs[0].top + hangs[0].h).toBeCloseTo(312.8, 1)
      expect(hangs[2].top + hangs[2].h).toBeCloseTo(354.7, 1)
      expect(Math.abs(hangs[0].h - hangs[1].h)).toBeLessThan(1.5)
      for (const h of hangs) expect(h.top).toBeCloseTo(arch.lobed(h.x) - 1, 5)
    }
  })

  it('as the room goes: the outer shrinks, then goes, then the inner; the outer never larger, never alone', () => {
    const seen: string[] = []
    for (let y = 370; y >= 240; y -= 2) {
      // a wide text under both pairs that rises toward them, as a larger one would
      const hangs = place(homePairs('ramadan', arch.lobed), [mid(300, y, y + 30)], 9)
      const size = (at: string) => {
        const h = hangs.find((x) => x.at === at)
        return h ? h.h / ((at === 'inner' ? 312.8 : 354.7) - h.top) : 0
      }
      const [i, o] = [size('inner'), size('outer')]
      expect(o).toBeLessThanOrEqual(i + 1e-9)
      for (const s of [i, o]) if (s) expect(s).toBeGreaterThanOrEqual(MIN_SCALE - 1e-9)
      const k = `${i === 0 ? '-' : 'I'}${o === 0 ? '-' : o < 0.999 ? 'o' : 'O'}`
      if (seen.at(-1) !== k) seen.push(k)
    }
    expect(seen).toEqual(['IO', 'Io', 'I-', '--'])
  })

  it('the island and the clock are kept clear of as a text is', () => {
    // a scene that begins at the screen's top on a phone with a 62-point safe area, its ornaments near it
    const at = { inner: { art: 'lamp2' as const, x: [60, 300] as const, top: [40, 40] as const, bottom: 140 }, outer: null }
    expect(place(at, [], 8)).toHaveLength(2)
    expect(place(at, [{ x0: -1000, y0: -1000, x1: 10_000, y1: 62 }], 8)).toEqual([])
  })

  it('the Eid’s gold: inside five seconds, and no spark falls over a text', () => {
    const keep = texts(200, 130, 260, 220)
    const s = sparks(arch.lobed, keep, 9, 560)
    expect(s.length).toBeGreaterThan(12)
    for (const p of s) {
      expect(p.delay + p.dur).toBeLessThanOrEqual(GLITTER_MS)
      const path1 = { x0: p.x - Math.abs(p.dx) - p.s, x1: p.x + Math.abs(p.dx) + p.s, y0: p.y - p.s, y1: p.y + p.dy + p.s }
      for (const k of keep) expect(apart(path1, k, 8)).toBe(true)
    }
    expect(sparks(arch.lobed, keep, 9, 560)).toEqual(s)
  })

  it('each picture’s outline is its file’s own size', () => {
    for (const [k, a] of Object.entries(ART)) {
      const b = fs.readFileSync(path.join(DIR, 'art', `${k}.webp`))
      expect(b.toString('ascii', 12, 16)).toBe('VP8X')
      expect([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]).toEqual([a.w, a.h])
    }
    // and the welcome page's: the painting's own crescent and sun lit, the stars in its colours (occasions-word-1225.test.ts)
    expect(fs.readdirSync(path.join(DIR, 'art')).sort()).toEqual(['adha1.webp', 'adha2.webp', 'fitr1.webp', 'fitr2.webp', 'lamp2.webp', 'lamp3.webp', 'wl-adha.webp', 'wl-fitr.webp', 'wl-moon.webp', 'wl-sun.webp'])
  })
})

// ---- the year by the fake clock, Riyadh, Umm al-Qura with offset 0 (worker/test/occasions-148.test.ts)
const TZ = 'Asia/Riyadh'
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: TZ }
const OPTS = { method: 'UmmAlQura' as const, asr: 'shafi' as const }
const ymd = (s: string): Ymd => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
const times: DayTimes = (d) => {
  const t = dayTimes(RIYADH, d, OPTS)
  return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }
}
const noon = (day: string) => new Date(`${day}T12:00:00+03:00`)

describe('the set through the year, by the engine alone', () => {
  type Engine = typeof import('../../web/src/occasions/engine')
  const setAt = (e: Engine, now: Date, config: OccasionConfig = {}, look = true) => artOf(e.activeKeys(e.occasionsAt({ now, timeZone: TZ, offset: 0, config, times })), look)
  const withFlag = async (): Promise<Engine> => {
    vi.resetModules()
    vi.stubEnv('VITE_OCC_LANTERNS', 'on')
    return import('../../web/src/occasions/engine')
  }

  /** The two Eids as the server announces them (eid-announced-1224.test.ts holds their own rules). */
  const EIDS: OccasionConfig = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }

  it('Ramadan at its eve’s Maghrib, the last ten, each Eid announced from its Fajr to its Maghrib, and back', async () => {
    const e = await withFlag()
    const maghrib = (d: string) => times(ymd(d))!.maghrib
    const fajr = (d: string) => times(ymd(d))!.fajr
    expect(setAt(e, noon('2027-01-25'), EIDS)).toBeNull()
    expect(setAt(e, new Date(maghrib('2027-02-07') - 60_000), EIDS)).toBeNull()
    expect(setAt(e, new Date(maghrib('2027-02-07')), EIDS)).toEqual({ set: 'ramadan', lastTen: false })
    expect(setAt(e, noon('2027-02-15'), EIDS)).toEqual({ set: 'ramadan', lastTen: false })
    expect(setAt(e, noon('2027-03-02'), EIDS)).toEqual({ set: 'ramadan', lastTen: true })
    // the eve of the Eid: Ramadan has ended at its Maghrib, the Eid begins at its Fajr (occasions.md §5 question 1)
    expect(setAt(e, new Date(maghrib('2027-03-08') + 60_000), EIDS)).toBeNull()
    expect(setAt(e, new Date(fajr('2027-03-09')), EIDS)).toEqual({ set: 'eidFitr', lastTen: false })
    expect(setAt(e, new Date(maghrib('2027-03-09') - 60_000), EIDS)).toEqual({ set: 'eidFitr', lastTen: false })
    expect(setAt(e, new Date(maghrib('2027-03-09')), EIDS)).toBeNull()
    // the ten, Arafah, the Tashreeq days: no ornament
    expect(setAt(e, noon('2027-05-10'), EIDS)).toBeNull()
    expect(setAt(e, noon('2027-05-15'), EIDS)).toBeNull()
    expect(setAt(e, noon('2027-05-16'), EIDS)).toEqual({ set: 'eidAdha', lastTen: false })
    expect(setAt(e, noon('2027-05-17'), EIDS)).toBeNull()
  })

  it('the server’s switch turns each off, «مظهر المناسبات» all of them', async () => {
    const e = await withFlag()
    expect(setAt(e, noon('2027-02-15'), { ramadan: { on: false } })).toBeNull()
    expect(setAt(e, noon('2027-03-02'), { lastTen: { on: false } })).toEqual({ set: 'ramadan', lastTen: false })
    expect(setAt(e, noon('2027-03-09'), { eidFitr: { on: false, date: '2027-03-09' } })).toBeNull()
    expect(setAt(e, noon('2027-05-16'), { eidAdha: { on: false, date: '2027-05-16' } })).toBeNull()
    for (const d of ['2027-02-15', '2027-03-02', '2027-03-09', '2027-05-16']) expect(setAt(e, noon(d), EIDS, false)).toBeNull()
    // the file the app carries announces no Eid: the server does, on the day
    const file = e.parseOccasionConfig(JSON.parse(read('web/public/config/hijri.json')).occasions)
    expect(setAt(e, noon('2027-03-09'), file)).toBeNull()
    expect(setAt(e, noon('2027-02-15'), file)).toEqual({ set: 'ramadan', lastTen: false })
  })

  it('without the build’s switch the Eids are off whatever the server says', () => {
    for (const d of ['2027-03-09', '2027-05-16']) expect(activeKeys(occasionsAt({ now: noon(d), timeZone: TZ, offset: 0, config: EIDS, times }))).toEqual([])
  })

  it('no season but Ramadan and the two Eids has an ornament', () => {
    for (const k of ['dhulHijjahTen', 'arafah', 'tashreeq', 'tasuaAshura'] as OccasionKey[]) expect(artOf([k], true)).toBeNull()
    expect(artOf(['lastTen'], true)).toBeNull()
  })
})

describe('«مظهر المناسبات»', () => {
  it('on until turned off, kept in the app’s storage, the default never written', async () => {
    const l = await import('../../web/src/v2/occasions-art/look')
    expect(l.occasionLook()).toBe(true)
    l.setOccasionLook(false)
    expect(l.occasionLook()).toBe(false)
    expect(localStorage.getItem(l.LOOK_KEY)).toBe('off')
    const { isUserKey } = await import('../../web/src/storage/device')
    expect(isUserKey(l.LOOK_KEY)).toBe(true) // in the backup file, as every choice of the reader
    l.setOccasionLook(true)
    expect(l.occasionLook()).toBe(true)
    expect(localStorage.getItem(l.LOOK_KEY)).toBeNull()
  })

  it('the row in the settings: a switch with its name and its line', async () => {
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { default: Row } = await import('../../web/src/v2/occasions-art/LookRow')
    const html = renderToStaticMarkup(h(Row, { lang: 'ar' }))
    expect(html).toContain('مظهر المناسبات')
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/)
  })

  it('the Eid’s gold falls once a day', async () => {
    const l = await import('../../web/src/v2/occasions-art/look')
    expect(l.firstGlitter('eidFitr:2027-3-9')).toBe(true)
    expect(l.firstGlitter('eidFitr:2027-3-9')).toBe(false)
    expect(l.firstGlitter('eidAdha:2027-5-16')).toBe(true)
  })
})

describe('the motion', () => {
  const css = fs.readFileSync(path.join(DIR, 'occ-art.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

  it('transform and opacity alone, every animation finite and at rest within 20 seconds', () => {
    const frames = [...css.matchAll(/@keyframes [\w-]+ \{([\s\S]*?)\n\}/g)].map((m) => m[1])
    expect(frames.length).toBeGreaterThan(5)
    for (const f of frames) for (const [, prop] of f.matchAll(/^\s+([a-z-]+):/gm)) expect(['transform', 'opacity']).toContain(prop)
    expect(css).not.toMatch(/infinite|filter|will-change/)
    // the longest: the sway, 1.2 s of lighting before it
    const [, dur, delay, n] = /oa-sway ([\d.]+)s calc\(([\d.]+)s - .*?\) ease-in-out (\d+)/.exec(css)!
    expect(+dur * +n + +delay).toBeLessThanOrEqual(20)
    const [, bd, bdelay, bn] = /oa-breathe ([\d.]+)s ([\d.]+)s ease-in-out (\d+)/.exec(css)!
    expect(+bd * +bn + +bdelay).toBeLessThanOrEqual(20)
    // the lighting: four lamps, one after another, the last lit at 1.2 s
    const [, ld, step] = /oa-light ([\d.]+)s calc\(var\(--i\) \* ([\d.]+)s\)/.exec(css)!
    expect(+ld + 3 * +step).toBeCloseTo(1.2, 5)
    expect(css).toContain('rotate(1.7deg)')
  })

  it('none with reduced motion; paused off the screen and behind; no canvas, no timer, no frame loop', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.oa \*,[\s\S]*?animation: none;/)
    expect(css).toMatch(/\.oa\.is-paused \*[\s\S]*?animation-play-state: paused;/)
    const src = fs.readFileSync(path.join(DIR, 'Hangings.tsx'), 'utf8')
    // reduced motion, or low power: the sky's own useStill (home/sky/full/states.tsx)
    expect(src).toContain('const still = useStill()')
    expect(css).toMatch(/\.oa\.is-still \.oa-hang,[\s\S]*?animation: none;/)
    expect(src).toContain('eid && !stillNow.current')
    expect(src.replace(/\/\/.*$/gm, '')).not.toMatch(/<canvas|setInterval|setTimeout/)
    expect(src).toContain('aria-hidden="true"')
    expect(css).toMatch(/\.oa \{[^}]*pointer-events: none/)
  })

  it('the watch: a class while hidden or off the screen, and nothing left listening after it', async () => {
    const heard = new Map<string, Set<() => void>>()
    const doc = {
      visibilityState: 'visible' as string,
      addEventListener: (k: string, f: () => void) => void (heard.get(k) ?? heard.set(k, new Set()).get(k)!).add(f),
      removeEventListener: (k: string, f: () => void) => void heard.get(k)?.delete(f),
    }
    let cb: (l: { isIntersecting: boolean }[]) => void = () => undefined
    let alive = 0
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(f: typeof cb) {
          cb = f
        }
        observe = () => void alive++
        disconnect = () => void alive--
      },
    )
    const cls = new Set<string>()
    const el = { classList: { toggle: (c: string, on: boolean) => void (on ? cls.add(c) : cls.delete(c)) } } as unknown as HTMLElement
    const { watchPaused } = await import('../../web/src/v2/occasions-art/Hangings')
    const off = watchPaused(el, doc as unknown as Document)
    expect(cls.has('is-paused')).toBe(false)
    cb([{ isIntersecting: false }])
    expect(cls.has('is-paused')).toBe(true)
    cb([{ isIntersecting: true }])
    expect(cls.has('is-paused')).toBe(false)
    doc.visibilityState = 'hidden'
    for (const f of heard.get('visibilitychange')!) f()
    expect(cls.has('is-paused')).toBe(true)
    off()
    expect(alive).toBe(0)
    expect([...heard.values()].every((s) => s.size === 0)).toBe(true)
  })
})

describe('the words and the moon', () => {
  it('the greeting is Ibn Baz’s, letter for letter, in Arabic in every language', async () => {
    const { EID_GREETING } = await import('../../web/src/v2/occasions-art/home-occasion')
    // occasions.md §3.3, fatwa 2433: «… فإذا قابله، وصافحه، وقال: تقبل الله منا ومنك، وعيدك مبارك؛ فلا نعلم به بأسًا»
    expect(EID_GREETING).toBe('تقبل الله منا ومنك')
    // its meaning under it outside Arabic: Arabic's own entry is the same words, never drawn (OccasionHead.tsx)
    const { OCC_ART } = await import('../../web/src/v2/occasions-art/strings')
    expect(OCC_ART.ar.greetMeaning).toBe(EID_GREETING)
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { default: Head } = await import('../../web/src/v2/occasions-art/OccasionHead')
    const eid = { title: 'x', big: EID_GREETING, greeting: true }
    const draw = (lang: 'ar' | 'en' | 'ur', o = eid) => renderToStaticMarkup(h(Head, { o, lang, next: { prayer: 'P', when: 'W' }, onOpen: () => undefined }))
    for (const lang of ['ar', 'en', 'ur'] as const) expect(draw(lang)).toMatch(/lang="ar" dir="rtl"[^>]*><span class="mh-fit">تقبل الله منا ومنك<\/span>/)
    expect(draw('ar')).not.toContain('occ-meaning')
    expect(draw('en')).toContain('May Allah accept from us and from you')
    expect(draw('ur')).toContain(OCC_ART.ur.greetMeaning)
    // the count of Ramadan has no such line
    expect(draw('en', { ...eid, big: '7 hours', greeting: false })).not.toContain('occ-meaning')
  })

  it('its meaning is our words: «ترجمة آلية» beside it in every language but the two reviewed ones', async () => {
    const { EID_GREETING } = await import('../../web/src/v2/occasions-art/home-occasion')
    const { OCC_ART } = await import('../../web/src/v2/occasions-art/strings')
    const { I18nContext, STRINGS } = await import('../../web/src/i18n')
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { default: Head } = await import('../../web/src/v2/occasions-art/OccasionHead')
    const text = (x: string) => x.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim()
    for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      const t = STRINGS[lang]
      const page = renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t, content: lang } }, h(Head, { o: { title: 'x', big: EID_GREETING, greeting: true }, lang, next: { prayer: 'P', when: 'W' }, onOpen: () => undefined })))
      const line = page.match(/<p class="oh-meaning"[^>]*>(.*?)<\/p>/)?.[1]
      // Arabic has no such line; English is reviewed
      expect(line && text(line), lang).toBe(lang === 'ar' ? undefined : lang === 'en' ? OCC_ART.en.greetMeaning : `${OCC_ART[lang].greetMeaning} ${t.badgeMT}`)
      // the greeting itself, the shaykh's words, has no mark
      expect(text(page.match(/<p class="oh-big[^>]*>(.*?)<\/p>/)![1])).toBe(EID_GREETING)
    }
  })

  it('the lines in every built language, the next prayer’s with its two places', async () => {
    const { OCC_ART } = await import('../../web/src/v2/occasions-art/strings')
    for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) for (const k of ['look', 'lookHint', 'nextLine', 'suhoorIftar', 'allTimes', 'greetMeaning', 'eidGuidance'] as const) expect(OCC_ART[lang][k], `${lang} ${k}`).toBeTruthy()
    for (const lang of PACK_LANGS) {
      const f = path.join(ROOT, `web/src/i18n/packs/${lang}.json`)
      if (!fs.existsSync(f)) continue
      const t = JSON.parse(fs.readFileSync(f, 'utf8'))['web/src/v2/occasions-art/strings.ts#OCC_ART']
      expect(t, lang).toBeTruthy()
      expect(t.nextLine).toMatch(/\{p\}.*\{when\}/)
      expect(t.look && t.lookHint && t.suhoorIftar && t.allTimes && t.greetMeaning).toBeTruthy()
    }
  })

  it('the count and its span on the arc: the fast by day, the Maghrib to the Fajr by night, the eve too', () => {
    const days = ramadanOf(ymd('2027-02-15'))!.days
    const day = countdownAt(RIYADH, noon('2027-02-15'), days, OPTS)!
    expect(day.kind).toBe('iftar')
    expect(countdownSpan(RIYADH, day, OPTS)).toEqual({ from: dayTimes(RIYADH, ymd('2027-02-15'), OPTS).fajr, to: dayTimes(RIYADH, ymd('2027-02-15'), OPTS).maghrib })
    for (const [now, eve, next] of [
      ['2027-02-15T21:01:00+03:00', '2027-02-15', '2027-02-16'],
      ['2027-02-16T02:00:00+03:00', '2027-02-15', '2027-02-16'],
      ['2027-02-07T21:00:00+03:00', '2027-02-07', '2027-02-08'],
    ]) {
      const c = countdownAt(RIYADH, new Date(now), days, OPTS)!
      expect(c.kind).toBe('suhoor')
      expect(countdownSpan(RIYADH, c, OPTS)).toEqual({ from: dayTimes(RIYADH, ymd(eve), OPTS).maghrib, to: dayTimes(RIYADH, ymd(next), OPTS).fajr })
    }
  })

  it('the moon by the day of the month: thin, half, full, then lit on its other side', () => {
    expect(moonLit(1)).toBeLessThan(0.02)
    expect(moonLit(8)).toBeGreaterThan(0.45)
    expect(moonLit(8)).toBeLessThan(0.6)
    expect(moonLit(15)).toBeGreaterThan(0.98)
    expect(moonLit(29)).toBeLessThan(0.05)
    // the outer limb: the right (sweep 1) while it waxes, the left (sweep 0) while it wanes
    expect(moonPath(8, 0, 0, 10)).toMatch(/A10 10 0 0 1 /)
    expect(moonPath(22, 0, 0, 10)).toMatch(/A10 10 0 0 0 /)
  })
})

describe('the air under the belt, by the lines’ ink (occ-air.ts)', () => {
  const L = (top: number, ink: number, foot: number) => ({ top, ink, foot })
  // a label, the band, a greeting whose mark reaches out of its box, the next prayer's line
  const lines = [L(2, 12, 2), L(0, 46, 0), L(-4, 44, 1), L(2, 13, 2)]

  it('one air from ink to ink, over each line, the last of them over the bar', async () => {
    const { AIR, airOf, marginsOf } = await import('../../web/src/v2/occasions-art/occ-air')
    const gap = airOf(155, lines)
    expect(gap).toBeCloseTo((155 - AIR.end - 115) / 4)
    let [box, ink] = [0, 0]
    marginsOf(gap, lines).forEach((m, i) => {
      const l = lines[i]
      expect(box + m + l.top - ink).toBeCloseTo(gap)
      ink = box + m + l.top + l.ink
      box = ink + l.foot
    })
    expect(155 - ink).toBeCloseTo(AIR.end)
  })

  it('never under 8 (the council, 24 December: 3, 4.5 and 3.5 were found), never more than 10, whatever the room', async () => {
    const { AIR, airOf } = await import('../../web/src/v2/occasions-art/occ-air')
    // the eight points, and the half that a browser with whole-point measures leaves out
    expect([AIR.least, AIR.most]).toEqual([8.5, 10])
    expect(airOf(400, lines)).toBe(AIR.most)
    for (const room of [115 + 4 * AIR.least + AIR.end, 115, 90, -40]) expect(airOf(room, lines)).toBe(AIR.least)
  })

  it('what the lines lack is asked of the hero’s foot, in its own units and as much as it has', async () => {
    const { AIR, lackOf } = await import('../../web/src/v2/occasions-art/occ-air')
    const { FOOT_MOST, footOf } = await import('../../web/src/v2/home/mihrab/foot')
    expect(lackOf(115 + 4 * AIR.least + AIR.end, lines)).toBe(0)
    expect(lackOf(130, lines)).toBe(4 * AIR.least + AIR.end - 15)
    // a short screen: the band nearer the medallion and the large line nearer the bar, never two lines nearer each other
    expect(lackOf(130, lines, true)).toBe(3 * AIR.least + AIR.short.first + AIR.short.end - 15)
    expect([footOf(-3, 0.9), footOf(0, 0.9), footOf(9, 0.9), footOf(500, 0.9)]).toEqual([0, 0, 10, FOOT_MOST])
  })

  it('then the large line gives what is still short, a fifth of its size at most', async () => {
    const { AIR, GIVE, giveOf } = await import('../../web/src/v2/occasions-art/occ-air')
    const full = 115 + 4 * AIR.least + AIR.end
    expect(giveOf(full, lines, 2)).toBe(1)
    expect(giveOf(full - 4.4, lines, 2)).toBeCloseTo(0.9)
    expect(giveOf(60, lines, 2)).toBe(GIVE)
  })
})

describe('the mihrab, as the council asked (24 December, items 9, 13, 14, 19)', () => {
  type P = [number, number]
  const points = (d: string): P[] => {
    const out: P[] = []
    let c: P = [0, 0]
    for (const m of d.matchAll(/([MLQ])([^MLQZ]*)/g)) {
      const n = (m[2].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
      if (m[1] === 'Q')
        for (let i = 1; i <= 24; i++) {
          const t = i / 24
          const u = 1 - t
          out.push([u * u * c[0] + 2 * u * t * n[0] + t * t * n[2], u * u * c[1] + 2 * u * t * n[1] + t * t * n[3]])
        }
      else for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]])
      c = out[out.length - 1]
    }
    return out
  }
  const crossings = (a: P[], b: P[]) => {
    const side = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    let n = 0
    for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) if (side(a[i - 1], a[i], b[j - 1]) * side(a[i - 1], a[i], b[j]) < 0 && side(b[j - 1], b[j], a[i - 1]) * side(b[j - 1], b[j], a[i]) < 0) n++
    return n
  }
  it('the thin line never cuts the broad one (it did four times)', async () => {
    const { Arch } = await import('../../web/src/v2/home/mihrab/geo')
    const broad = new Arch(215, 316, 176, 134, 600, 6, 10)
    expect(crossings(points(broad.cuspedD(false)), points(broad.offsetD(broad.depth + 6)))).toBe(4)
    expect(crossings(points(broad.cuspedD(false)), points(new Arch(215, 316, 182, 126, 600, 6, 10).cuspedD(false)))).toBe(0)
    expect(read('web/src/v2/home/mihrab/Hero.tsx')).toContain('const ARCH_INNER = new Arch(215, 316, 182, APEX - 8, HB, 6, 10).cuspedD(false)')
  })
  it('a short foot moves nothing over the horizon, and keeps Fajr’s and Isha’s names over the belt', async () => {
    const { heroFoot } = await import('../../web/src/v2/home/mihrab/Hero')
    const { FOOT_MOST } = await import('../../web/src/v2/home/mihrab/foot')
    const { BOX, labelsOf, xy } = await import('../../web/src/v2/home/mihrab/sunpath')
    expect(heroFoot(0)).toBe(BOX)
    for (const cut of [10, 41, 60, FOOT_MOST]) {
      for (const u of [0.14, 0.3, 0.5, 0.86]) xy(u, heroFoot(cut)).forEach((v, i) => expect(v).toBeCloseTo(xy(u)[i], 9))
      const day = Object.fromEntries((['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((k, i) => [k, new Date(Date.UTC(2027, 1, 15, 2 + i * 3))])) as never
      const at = labelsOf(day, 0.5, null, true, heroFoot(cut))
      const y = (k: string) => at.find((l) => l.k === k)!.y
      // the letters' foot, 3 under their line, 6 clear of the belt, which covers the hero's last 8 units
      for (const k of ['fajr', 'isha']) expect(y(k) + 3, `${cut} ${k}`).toBeLessThanOrEqual(600 - 8 - cut - 6 + 0.5)
      // and where the path is flat, their heads under the horizon's line, clear of Maghrib's name over it
      if (cut === FOOT_MOST) expect([y('isha') - 9 >= BOX.hy, y('isha') - y('maghrib') >= 20]).toEqual([true, true])
    }
  })
  it('the sun’s path with a short foot: from sunrise to Maghrib, no corner on the horizon; whole, as the board’s', async () => {
    const { heroFoot } = await import('../../web/src/v2/home/mihrab/Hero')
    const { BOX, pathOf, U0, U1, xy } = await import('../../web/src/v2/home/mihrab/sunpath')
    const ends = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    const short = ends(pathOf(U0, U1, heroFoot(76)).d)
    // its two ends on the horizon, at sunrise and at Maghrib, and nothing of it under
    expect([short[0], short[1]].map((v, i) => Math.abs(v - xy(0.14)[i]) < 0.1)).toEqual([true, true])
    expect(Math.abs(short.at(-1)! - BOX.hy)).toBeLessThan(0.1)
    expect(Math.max(...short.filter((_, i) => i % 2))).toBeLessThanOrEqual(BOX.hy + 0.1)
    // before sunrise nothing is behind the sun
    expect(pathOf(U0, 0.1, heroFoot(76))).toEqual({ d: '', length: 0 })
    expect(pathOf(U0, U1, heroFoot(0)).d).toBe(pathOf(U0, U1).d)
  })
  it('the Ramadan page’s arch: its two shoulders the same (the right one was straight)', async () => {
    const { archOf } = await import('../../web/src/v2/occasions-art/RamadanMihrab')
    const { edgeAt } = await import('../../web/src/v2/occasions-art/model')
    const edge = edgeAt(archOf(318))
    for (let x = 8; x <= 171; x += 1) expect(Math.abs(edge(x) - edge(342 - x)), `at ${x}`).toBeLessThan(0.6)
  })
  it('a day with the next occasion’s line: the next prayer’s line eight points over the bar on every phone; on a short one, where it cannot be, the band that names it', async () => {
    const { footFor, FOOT_MOST, WHEN_UNDER, whenSize } = await import('../../web/src/v2/home/mihrab/foot')
    // a tall phone: what the line lacks with its eight points; nothing where it has them; never more than the most
    expect(footFor({ line: 600, band: 660, next: 760 }, 728, 1, false)).toBe(40)
    expect(footFor({ line: 600, band: 660, next: 720 }, 728, 1, false)).toBe(0)
    expect(footFor({ line: 668, band: 720, next: 806 }, 728, 0.907, false)).toBe(FOOT_MOST)
    // an SE: the prayer's line where it is in reach; else the band that names it, whole; else the occasion's line
    expect(footFor({ line: 540, band: 560, next: 600 }, 587, 1, true)).toBe(21)
    expect(footFor({ line: 586, band: 634, next: 740 }, 587, 0.872, true)).toBe(Math.ceil(55 / 0.872))
    // (the band by three points where the most of the foot leaves it no eight)
    expect(footFor({ line: 570, band: 649, next: 740 }, 587, 0.872, true)).toBe(FOOT_MOST)
    expect(footFor({ line: 570, band: 652, next: 740 }, 587, 0.872, true)).toBe(0)
    expect(footFor({ line: 590, band: 700, next: 740 }, 587, 0.872, true)).toBe(Math.ceil(11 / 0.872))
    // no next prayer on the page (a city not chosen yet)
    expect(footFor({ line: 570, band: null, next: null }, 587, 1, true)).toBe(0)
    // the button that asks for a city stands in its place then, sixteen points under the band and 44 high (Arabic, 390 by 844: it was
    // from 731.8 to 775.8, behind the bar, 728 to 788); the occasion's line is under it where the phone has no room for both, and the
    // page is laid again once a city is chosen on it
    expect(footFor({ line: 657.8, band: 715.8, next: 775.8 }, 728, 390 / 430, false)).toBe(62)
    expect(read('web/src/v2/home/mihrab/foot.ts').match(/querySelector\('\.mh-next \.mh-setcity'\)|: city\(\)/g)).toHaveLength(3)
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    expect(home).toMatch(/data-testid="mihrab-set-city">[\s\S]{0,120}<\/button>\s*\{after\}/)
    // (and once another city is, by its day's Maghrib), and the line's words are fitted to their place before the foot measures them
    expect(home).toMatch(/\n  useFit\(occRef, undefined, \[occ\?\.occasion\.key, occ\?\.days, unsaid, lang, lowState\[0\], home, footOn, onItsDay, S\.next\]\)\n[^\n]*\n  const \[cut, setCut, low, said\] = useFoot\(outer, footOn, onItsDay, [^\n]* \$\{line\.today\?\.maghrib\.getTime\(\) \?\? ''\}`, lowState, now\)/)
    // «بعد ٨ ساعات و١٦ دقيقة» beside «الفجر»: a little smaller; an English one, to its own row at its own size; a longer one no
    // wider than the row, and never under the least
    expect(whenSize(342, 98, 14, 235)).toBe(0.978)
    expect(whenSize(342, 160, 14, 262)).toBe(1)
    expect(whenSize(342, 160, 14, 380)).toBe(0.9)
    expect(whenSize(342, 160, 14, 480)).toBe(0.712)
    expect(whenSize(342, 160, 14, 600)).toBe(WHEN_UNDER)
    expect(whenSize(342, 100, 14, 200)).toBe(1)
  })
  it('a day that only counts to an occasion: the medallion’s hint stands, and the line under it, or under the prayers’ table where the phone has no room for both (the coordinator, 25 December, item 18)', async () => {
    const { FOOT_MOST, staysLow, UNDER_WORD } = await import('../../web/src/v2/home/mihrab/foot')
    // the next prayer's line, its name at its least, may stand as much under its place as the foot gives at the most
    const bar = 728
    const s = 0.907
    const last = bar - 8 + FOOT_MOST * s
    expect([staysLow(last, bar, s, false), staysLow(last + 0.2, bar, s, false), staysLow(last + 0.3, bar, s, false)]).toEqual([false, false, true])
    // under the table it stays till there are three points to spare: it does not go to and fro
    expect([staysLow(last, bar, s, true), staysLow(last - 2.9, bar, s, true), staysLow(last - 3.1, bar, s, true)]).toEqual([true, true, false])
    // on a short screen the band, three points clear
    expect([staysLow(bar - 3 + FOOT_MOST * s, bar, s, false, 3), staysLow(bar - 2 + FOOT_MOST * s, bar, s, false, 3)]).toEqual([false, true])
    // two places that measure otherwise do not send it to and fro for ever: the third turn, under the table, is the last (round
    // 51995730940: the English home was gone at the phone's largest text); another page, or another window, begins anew
    const { mayTurn, TURNS, NO_TURNS } = await import('../../web/src/v2/home/mihrab/foot')
    const t = { ...NO_TURNS }
    let [low, turned] = [false, 0]
    for (let i = 0; i < 60; i++) if (mayTurn(t, 'a', !low, 5000 + i * 17)) [low, turned] = [!low, turned + 1]
    expect([low, turned]).toEqual([true, TURNS])
    // (held for as long as the page is this one)
    expect(mayTurn(t, 'a', false, 900_000)).toBe(false)
    expect(mayTurn(t, 'b', false, 900_000)).toBe(true)
    // begun under the table, it still ends there
    for (let i = 0; i < 60; i++) if (mayTurn(t, 'c', !low, 910_000 + i)) [low, turned] = [!low, turned + 1]
    expect([low, turned]).toEqual([true, TURNS + 4])
    // the page's own changes, at rest between them (its fonts come, its text made larger and small again), are never counted together
    for (let i = 0; i < 12; i++) expect(mayTurn(t, 'd', i % 2 === 0, 920_000 + i * 1500), `${i}`).toBe(true)
    // a line that came to rest over the table on its third turn too: made larger and small again, minutes later, it comes back
    const over = { ...NO_TURNS }
    for (const [i, to] of [false, true, false].entries()) expect(mayTurn(over, 'e', to, 1_000_000 + i)).toBe(true)
    expect([over.n, mayTurn(over, 'e', true, 1_100_000), mayTurn(over, 'e', false, 1_200_000)]).toEqual([TURNS, true, true])
    // and the home left for an answer begins anew: an SE's line came back under the table (run 52014634249, 320 by 640)
    expect(read('web/src/v2/home/mihrab/foot.ts')).toMatch(/if \(!on\) \{[^}]*turns\.current = \{ \.\.\.NO_TURNS \}/)
    // the app's top bar gone before the first measure
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toMatch(/useLayoutEffect\(\(\) => \{\n    if \(preview\) return\n    const root = document\.documentElement\n    root\.dataset\.homeLook/)
    const css = read('web/src/v2/home/mihrab/mihrab.css')
    // the row the line stands in is no higher than the line at the phone's largest text, in both its places
    expect(css).toMatch(/\.mh-body-top,\n\.mh-occ-low \{[^}]*font-size: 16px;\n\}/)
    // the hint leaves on an occasion's own day alone, and the air between the two is what the measure counts
    expect(css).toMatch(/\.mh-page\[data-line=''\] \.mh-qlabel\.is-off \{\s*display: none;/)
    expect(css).not.toMatch(/\[data-line\] \.mh-qlabel\.is-off \{/)
    expect(css).toContain(`.mh-page[data-line] .mh-qlabel + .mh-occ {\n  margin-top: ${UNDER_WORD}px;`)
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    // a day the announcement decides, or an occasion's eve with that line under it, keeps its place under the medallion
    expect(home).toContain('const oneLine = lined && !!occ && !unsaid && !byCalendar(occ, eids)')
    expect(home).toContain('const counts = oneLine && occ.days > 0')
    expect(home).toContain("data-line={lined ? (counts ? 'counts' : '') : undefined}")
    // the line in one of the two places and never in both
    expect(home).toMatch(/\|\| below \? null : occEl\}/)
    expect(home).toContain(': below ? <div className="mh-occ-low" ')
  })
  it('and one place all day: decided by the day’s five prayers with the longest wait for each, not by this hour’s (a French «Dhouhr» had it under the medallion and a «Maghrib» under the table)', async () => {
    const { dayLine, NAME_LEAST, WHEN_LEAST, whenLaid } = await import('../../web/src/v2/home/mihrab/foot')
    const name = (wide: number, up = 32, down = 9) => ({ wide, up, down })
    const wait = (wide: number, up = 21, down = 6) => ({ wide, up, down })
    // «when» beside the name where it fits from WHEN_LEAST of its size, and else on a row of its own, there no larger than the
    // name's own proportion, down to the name's least (at 0.78 a Russian day lacked 1.7 points at 390, on GitHub, 26 December)
    expect(whenLaid(342, 98, 14, 200, NAME_LEAST)).toEqual({ k: 1, own: false })
    expect(whenLaid(342, 98, 14, 235, NAME_LEAST)).toEqual({ k: 0.978, own: false })
    expect(whenLaid(342, 160, 14, 262, 1)).toEqual({ k: 1, own: true })
    expect(whenLaid(342, 160, 14, 262, 0.9)).toEqual({ k: 0.9, own: true })
    expect(whenLaid(342, 160, 14, 262, NAME_LEAST)).toEqual({ k: NAME_LEAST, own: true })
    expect(NAME_LEAST).toBeLessThan(WHEN_LEAST)
    // (one that must be smaller still to be no wider than the row stays so)
    expect(whenLaid(342, 160, 14, 480, 1)).toEqual({ k: 0.712, own: true })
    expect(whenLaid(342, 160, 14, 500, NAME_LEAST)).toEqual({ k: 0.684, own: true })
    // the room under the band: one row, the taller letters of the two and eight points; two rows, both and sixteen
    expect(dayLine([{ name: name(98), wait: wait(200) }], 342, 14, 1)).toBe(8 + 32 + 9)
    expect(dayLine([{ name: name(98, 20, 2), wait: wait(200) }], 342, 14, 1)).toBe(8 + 21 + 6)
    expect(dayLine([{ name: name(160), wait: wait(262) }], 342, 14, 1)).toBe(16 + 41 + 27)
    expect(dayLine([{ name: name(160), wait: wait(262) }], 342, 14, NAME_LEAST)).toBeCloseTo(16 + 41 + 27 * NAME_LEAST, 5)
    // and of the day's prayers the one that takes most, wherever it stands among them: the same at every hour
    const day = [[70, 200], [98, 235], [90, 200], [160, 262], [98, 200]].map(([n, w]) => ({ name: name(n), wait: wait(w) }))
    for (let i = 0; i < 5; i++) expect(dayLine([...day.slice(i), ...day.slice(0, i)], 342, 14, 1)).toBe(16 + 41 + 27)
    const foot = read('web/src/v2/home/mihrab/foot.ts')
    // what the home gives it to read: each prayer's name and the wait from the prayer before, in full hours and fifty-nine minutes
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    expect(home).toMatch(/const day = lined\s*\? KINDS\.map\(\(k, i\) => \{\s*const gap = times\[k\]\.getTime\(\) - \(i \? times\[KINDS\[i - 1\]\]\.getTime\(\) : times\.isha\.getTime\(\) - 86_400_000\)/)
    expect(home).toContain('* 60 + 59) * 60_000)}`')
    expect(home).toContain('<span className="mh-next-in" data-day={day}>{when}</span>')
    expect(foot).toContain("(when.dataset.day ?? '').split('\\n')")
    // decided again once the fonts are in, and when the band's title, on two lines before its face came, is on one
    expect(foot).toContain("held.current = document.fonts?.status === 'loading' ? '' : of")
    // …and so is one decided at another scale or window, as the home's first measure is
    expect(foot).toContain('!!under && held.current === of')
    expect(foot).toContain("page.querySelectorAll('.mh-next-name, .mh-next-in, .mh-next .mh-band-title')")
    // and the same with the page scrolled: Chrome moves the scroll as lines over the finger are laid, so both measures hold it still
    // (web/e2e/occasions-art-1224.spec.ts «the home scrolled»)
    // …and on a short screen no word under the medallion comes after an occasion's lines are laid, the compass's neither
    expect(read('web/src/v2/occasions-art/occasion-head.css')).toMatch(/@media \(max-height: 699px\) \{\s*\.mh-page\[data-occ\] \.mh-body-top > \.mh-qlabel \{\s*display: none;/)
    const air = read('web/src/v2/occasions-art/occ-air.ts')
    for (const f of [foot, air]) {
      expect(f).toContain(f === foot ? 'const run = () => still(page, measure)' : 'const run = (goes = false) => still(page, measure, goes)')
      // (and nothing measures without it: its own call in `still` is the only other)
      expect(f.match(/\bmeasure\)|\bmeasure\(\)|\bmeasure,/g)).toEqual(f === foot ? ['measure()', 'measure)'] : ['measure,'])
    }
  })
  it('an occasion’s large line: its size and its rows told together, the words fitted at each size it is measured at', async () => {
    const { mostOf } = await import('../../web/src/v2/occasions-art/occ-air')
    // the largest that will do, and never more; none larger will: the one there was
    const tried: number[] = []
    const k = mostOf(0.65, (x) => (tried.push(x), x <= 0.83))
    expect([k <= 0.83, 0.83 - k < 0.012, tried.length]).toEqual([true, true, 5])
    expect([mostOf(0.65, () => false), mostOf(0.8, () => true) > 0.99]).toEqual([0.65, true])
    const air = read('web/src/v2/occasions-art/occ-air.ts')
    // nothing gives that line a size but `sized`, which fits its words to it before they are read
    expect(air.match(/put\('k'/g)).toHaveLength(1)
    expect(air).toMatch(/put\('k', k === null \? null : String\(k\)\)\s*words\.forEach\(refit\)\s*return read\(\)/)
    expect(read('web/src/v2/home/mihrab/fit.ts')).toMatch(/run\(\)\s*fits\.set\(el, run\)/)
  })
  it('a minute said anew under the finger: the scroll is held from before the new words are on the page, and goes with the lines over what is seen and no more', async () => {
    const { BeforeMinute, followed } = await import('../../web/src/v2/home/mihrab/foot')
    // a row more over what is seen, a row less, a part of a point; and nothing where the line itself is on the screen
    expect([followed(true, 100, 145), followed(true, 145, 100), followed(true, 100, 100.4), followed(false, 100, 145)]).toEqual([45, -45, 0, 0])
    const stand = (scrollTop: number, lineFoot: number, knows = true, table = true) => {
      const css: Record<string, string> = {}
      const style = { setProperty: (k: string, v: string) => void (css[k] = v), ...(knows ? { overflowAnchor: '' } : {}) }
      const box = (top: number, bottom = top) => ({ getBoundingClientRect: () => ({ top, bottom }) })
      const scroller = { scrollTop, style, ...box(0) }
      // (the next prayer's line, or an occasion's; the table ninety points under it, two hundred high; its section's foot thirty lower)
      const page = { closest: () => scroller, querySelector: (q: string) => (q === '.mh-next-main, .oh-next' ? box(lineFoot - 60, lineFoot) : table ? { ...box(lineFoot + 90, lineFoot + 290), closest: () => box(lineFoot - 100, lineFoot + 320) } : null) }
      const held = { current: null as null | { over: boolean; at: number; edge: string } }
      const it = new BeforeMinute({ of: 'now', hero: { current: { closest: () => page } }, held } as never)
      return { css, held, before: (of: string) => it.getSnapshotBeforeUpdate({ of }) }
    }
    // scrolled past the line: held, its place told
    const down = stand(800, -120)
    down.before('a minute ago')
    expect([down.css, down.held.current?.over, down.held.current?.at]).toEqual([{ 'overflow-anchor': 'none' }, true, -30])
    // the table over it as well: told by the foot of its section, so a line of the occasion that goes under the table moves nothing
    const far = stand(800, -300)
    far.before('a minute ago')
    expect([far.held.current?.over, far.held.current?.at, far.held.current?.edge]).toEqual([true, 20, 'bottom'])
    // the line on the screen: held, and the scroll will not move
    const near = stand(200, 300)
    near.before('a minute ago')
    expect([near.css, near.held.current?.over]).toEqual([{ 'overflow-anchor': 'none' }, false])
    // the same minute; at the top; the iPhone, whose browser moves no scroll; another look's next prayer: nothing is held
    for (const [x, of] of [[stand(800, -120), 'now'], [stand(0, 600), 'a minute ago'], [stand(800, -120, false), 'a minute ago'], [stand(800, -120, true, false), 'a minute ago']] as const) {
      x.before(of)
      expect([x.css, x.held.current]).toEqual([{}, null])
    }
    // let go at every drawing of the page, whatever its measure did
    const foot = read('web/src/v2/home/mihrab/foot.ts')
    expect(foot).toMatch(/follow\(was\)\s*\} finally \{\s*was\.scroller\.style\.removeProperty\('overflow-anchor'\)\s*\}\s*\}\)\n/)
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain('{footOn && <BeforeMinute {...said} hero={outer} />}')
  })
  it('the occasion’s line under the prayers’ table: not on the Eid’s day, whose band names it; by its night, and in Ramadan for the occasion after, as before', async () => {
    const { saidInBand } = await import('../../web/src/v2/home/occasions')
    const line = (key: string, days: number) => ({ occasion: { key }, days }) as never
    // 1: the day of the Eid, «عيد الفطر» in the band
    expect([saidInBand('eidFitr', line('eid_fitr', 0)), saidInBand('eidAdha', line('eid_adha', 0))]).toEqual([true, true])
    // 2: its night, when the band is the next prayer's: the line stands
    expect(saidInBand(undefined, line('eid_fitr', 0))).toBe(false)
    // 3: Ramadan, whose band is the countdown: the line names the Eid to come; and on an Eid's day another occasion's line stands
    expect([saidInBand(undefined, line('eid_fitr', 22)), saidInBand('eidFitr', line('six_shawwal', 1)), saidInBand('eidFitr', null)]).toEqual([false, false, false])
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/home/mihrab/MihrabHome.tsx'), 'utf8')).toContain('after={occNow && !saidInBand(occNow.eid, occ) ?')
  })
  it('a number is never parted from its word, and the Arabic of a count stands by itself', async () => {
    const { unparted } = await import('../../web/src/v2/daily/format')
    expect(unparted('٧ ساعات و٤٧ دقيقة')).toBe('٧\u00a0ساعات و٤٧\u00a0دقيقة')
    expect(unparted('7 hours 47 minutes')).toBe('7\u00a0hours 47\u00a0minutes')
  })
})

describe('an Eid’s page and a season’s in the premium design (OccasionPremium.tsx)', () => {
  const src = (f: string) => fs.readFileSync(path.join(ROOT, 'web/src', f), 'utf8')
  it('its chunk only in a build with it, read lazily; the words are the page’s own component, one card for each hadith', () => {
    const page = src('v2/daily/reminders/OccasionPage.tsx')
    expect(page).toContain("const Premium = import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../polish/times/OccasionPremium')) : null")
    expect(page).toContain("if (import.meta.env.VITE_POLISH_TIMES === 'on' && Premium)")
    const own = src('v2/polish/times/OccasionPremium.tsx')
    expect(own).toMatch(/<section key=\{x\.id\} className="tp-card op-card">\s*<OneHadith o=\{o\} id=\{x\.id\} title=\{title\} \/>\s*<\/section>/)
    // the Ramadan premium page's own frame, ground and buttons, and no picture or style sheet of its own
    expect(own.match(/^import [^\n]*from '([^']+)'/gm)!.filter((l) => /\.(webp|png|jpg|svg)'/.test(l))).toEqual([])
    expect([...own.matchAll(/^import '([^']+)'/gm)].map((m) => m[1])).toEqual(['./times-premium.css'])
  })
  it('a hadith is read once: its title only where its words are not the text’s own, and in the share’s name for a screen reader', async () => {
    const { titleInText } = await import('../../web/src/v2/daily/reminders/title-in-text')
    // the marks, the points, the hamza's seat and the tatweel aside; whole words only
    expect(titleInText('سطر للقياس وحده', 'قال: «سَطْرٌ لِلقِياسِ، وحـدَه» ثم سكت')).toBe(true)
    expect(titleInText('إن أول السطر', 'ان اول السطر، ثم بقيته')).toBe(true)
    expect(titleInText('سطر للقيا', 'سطر للقياس')).toBe(false)
    expect(titleInText('عنوان آخر', 'سطر للقياس وحده')).toBe(false)
    expect(titleInText('A line, to measure', 'He said: “A line to measure.” Then no more')).toBe(true)
    expect([titleInText('', 'x'), titleInText(null, 'x')]).toEqual([false, false])
    const page = src('v2/daily/reminders/OccasionPage.tsx')
    expect(page.match(/<HadithTitle /g)).toHaveLength(1)
    expect(page).toContain('if (tr ? titleInText(tr.title, tr.text) : titleInText(h.title, h.text)) return null')
    expect(page).toContain('<ShareHadith h={h} title={title} trGrade which />')
    expect(src('v2/polish/times/OccasionPremium.tsx')).toContain('role="region" aria-label={title}')
  })
  it('no box in the card: the text’s own frame, ground and padding taken off; nothing cut', () => {
    const css = src('v2/polish/times/times-premium.css')
    expect(css).toMatch(/\.op-card \.tool-text \{\s*padding: 0;\s*border: 0;\s*border-radius: 0;\s*background: none;\s*\}/)
    expect(css.slice(css.indexOf('.op {'))).not.toMatch(/line-clamp|max-height|text-overflow/)
  })
  it('the two stars: an Eid’s page alone, in a build with the ornaments, while that Eid is shown; no gold falls there', () => {
    expect(src('v2/polish/times/OccasionPremium.tsx')).toContain("import.meta.env.VITE_OCC_LANTERNS === 'on' && eid && Stars && (")
    const stars = src('v2/occasions-art/PremiumStars.tsx')
    expect(stars).toContain('art?.set === eid')
    expect(stars).toContain('gold={false}')
  })
})

describe('which page «رمضان» is (ramadan-page.ts)', () => {
  it('the ornate style keeps the premium page; every other case the mihrab; one function, read by the page alone', async () => {
    const { ramadanPageOf } = await import('../../web/src/v2/occasions-art/ramadan-page')
    expect(ramadanPageOf({ premium: true, mihrab: true })).toBe('premium')
    expect(ramadanPageOf({ premium: true, mihrab: true }, 'ornate')).toBe('premium')
    expect(ramadanPageOf({ premium: true, mihrab: true }, 'ink')).toBe('mihrab')
    for (const style of ['ornate', 'ink'] as const) {
      expect(ramadanPageOf({ premium: false, mihrab: true }, style)).toBe('mihrab')
      expect(ramadanPageOf({ premium: true, mihrab: false }, style)).toBe('premium')
      expect(ramadanPageOf({ premium: false, mihrab: false }, style)).toBe('plain')
    }
    expect(read('web/src/v2/daily/ramadan/RamadanPage.tsx')).toMatch(/RamadanMihrab && ramadanPageOf\(\{ premium: !!RamadanPremium, mihrab: true \}\) === 'mihrab'/)
    // the premium page takes the two lanterns and nothing else of the occasions' layer
    const p = read('web/src/v2/polish/times/RamadanPremium.tsx')
    expect([...p.matchAll(/occasions-art\/([\w-]+)/g)].map((m) => m[1])).toEqual(['PremiumLanterns'])
  })
})

describe('the build’s switch', () => {
  it('every way in is behind VITE_OCC_LANTERNS, read where the bundler folds it, and lazy', () => {
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    expect(home).toContain("const Hangings = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(")
    expect(read('web/src/v2/daily/ramadan/RamadanPage.tsx')).toContain("const RamadanMihrab = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(")
    expect(read('web/src/v2/occasions-art/look-entry.tsx')).toContain("const Lazy = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(")
    expect(read('web/src/v2/welcome/Welcome.tsx')).toContain("const WelcomeOccasion = import.meta.env.VITE_OCC_LANTERNS === 'on' && CLOUDED ? lazy(")
    // the pictures and the style sheets are read by the lazy files alone
    for (const f of fs.readdirSync(DIR).filter((x) => /\.tsx?$/.test(x))) {
      const s = fs.readFileSync(path.join(DIR, f), 'utf8')
      if (/from '\.\/art\/|import '.*\.css'/.test(s)) expect(['Hangings.tsx', 'OccasionHead.tsx', 'RamadanMihrab.tsx', 'WelcomeOccasion.tsx']).toContain(f)
    }
  })

  it('never on the mushaf’s pages', () => {
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
    for (const f of [...walk(path.join(ROOT, 'web/src/quran')), ...walk(path.join(ROOT, 'web/src/v2/reading'))].filter((x) => /\.tsx?$/.test(x))) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/occasions-art/)
  })
})
